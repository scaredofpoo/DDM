(() => {
    'use strict';

    const ext = globalThis.browser || globalThis.chrome;
    const BOOT_READY_STATE = document.readyState;
    const BOOT_TIMING_MS = typeof performance !== 'undefined' ? Math.round(performance.now()) : null;

    // Immediately raise the anti-flash curtain synchronously before storage resolves
    let curtainTimer = null;
    function raiseCurtain() {
        if (!document.documentElement) return;
        document.documentElement.setAttribute('data-ddm-loading', '1');
        if (curtainTimer) clearTimeout(curtainTimer);
        curtainTimer = setTimeout(lowerCurtain, 1500);
    }

    function lowerCurtain() {
        if (curtainTimer) {
            clearTimeout(curtainTimer);
            curtainTimer = null;
        }
        if (document.documentElement) {
            document.documentElement.removeAttribute('data-ddm-loading');
        }
    }

    if (document.readyState === 'loading') {
        raiseCurtain();
    }

    // Storage keys
    const STORAGE_KEYS = {
        words: 'pii_censor_words_v1',
        blur: 'pii_censor_blur_sensitive_fields',
        presets: 'pii_censor_presets_v1',
        allowlist: 'pii_censor_allowlist_v1',
        blockMode: 'pii_censor_block_mode_v1'
    };

    const DEFAULT_TEXT_REPLACEMENT = '[REDACTED]';
    const MAX_BLOCK_LENGTH = 40;
    const PANIC_OVERLAY_ID = 'pii-censor-panic-overlay';
    const EMPTY_BANNER_ID = 'pii-censor-empty-banner';

    const SKIP_SUBTREE_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);
    const REDACTED_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
    const IGNORED_INPUT_TYPES = new Set([
        'password', 'hidden', 'checkbox', 'radio', 'submit', 'button', 'reset', 'file'
    ]);

    const OBSERVER_CONFIG = {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...REDACTED_ATTRS, 'value']
    };

    const PRESET_DEFS = {
        emails: {
            source: '\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b'
        },
        ipv4: {
            source: '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b'
        },
        phones: {
            source: '(?<!\\w)(?:\\+?\\d{1,3}[\\s.-]?)?\\(?\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}(?!\\w)'
        }
    };

    const DEFAULT_PRESETS = { emails: false, ipv4: true, phones: false };

    const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const getHost = () => (location.hostname || '').toLowerCase();

    // Runtime state
    let words = [];
    let allowlist = [];
    let blurSensitiveFields = true;
    let blockMode = false;
    let presets = { ...DEFAULT_PRESETS };
    let replaceRegex = null;
    let testRegex = null;
    let observerActive = false;
    let panicActive = false;
    let bannerDismissed = false;
    let configLoaded = false;

    function isSiteAllowlisted() {
        const host = getHost();
        if (!host) return false;
        return allowlist.some((entry) => {
            const clean = String(entry).trim().toLowerCase();
            return clean && (host === clean || host.endsWith('.' + clean));
        });
    }

    function isOwnUI(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
        return node.id === PANIC_OVERLAY_ID || node.id === EMPTY_BANNER_ID;
    }

    function formatReplacement(match) {
        if (blockMode) {
            return '█'.repeat(Math.min(match.length, MAX_BLOCK_LENGTH));
        }
        return DEFAULT_TEXT_REPLACEMENT;
    }

    function compilePatterns() {
        const parts = words
            .map((w) => String(w).trim())
            .filter(Boolean)
            .sort((a, b) => b.length - a.length)
            .reduce((acc, word) => {
                if (word.startsWith('re:')) {
                    const rawPattern = word.slice(3).trim();
                    if (!rawPattern) return acc;
                    try {
                        new RegExp(rawPattern, 'i');
                        acc.push(`(?:${rawPattern})`);
                    } catch (_) {
                        // Skip invalid custom regex
                    }
                    return acc;
                }
                const escaped = escapeRegExp(word).replace(/\s+/g, '\\s+');
                const prefix = /^\w/.test(word) ? '\\b' : '';
                const suffix = /\w$/.test(word) ? '\\b' : '';
                acc.push(`${prefix}${escaped}${suffix}`);
                return acc;
            }, []);

        for (const [key, def] of Object.entries(PRESET_DEFS)) {
            if (presets[key]) {
                parts.push(def.source);
            }
        }

        if (parts.length === 0) {
            replaceRegex = null;
            testRegex = null;
            return;
        }

        const combined = parts.join('|');
        replaceRegex = new RegExp(combined, 'gi');
        testRegex = new RegExp(combined, 'i');
    }

    function updateBlurFlag() {
        if (!document.documentElement) return;
        if (!blurSensitiveFields || isSiteAllowlisted()) {
            document.documentElement.setAttribute('data-ddm-blur-off', '1');
        } else {
            document.documentElement.removeAttribute('data-ddm-blur-off');
        }
    }

    function updateEmptyWarningBanner() {
        if (window.top !== window.self || !configLoaded) return;
        const existing = document.getElementById(EMPTY_BANNER_ID);
        const shouldShow = !bannerDismissed && !isSiteAllowlisted() && replaceRegex === null;

        if (!shouldShow) {
            if (existing) existing.remove();
            return;
        }
        if (existing || !document.body) return;

        const banner = document.createElement('div');
        banner.id = EMPTY_BANNER_ID;
        banner.setAttribute('role', 'status');
        banner.style.cssText = [
            'position:fixed',
            'right:14px',
            'bottom:14px',
            'z-index:2147483646',
            'display:flex',
            'align-items:center',
            'gap:10px',
            'padding:8px 12px',
            'border-radius:8px',
            'background:#2b2100',
            'color:#ffe082',
            'border:1px solid #f5b400',
            'font:600 12px/1.3 system-ui,-apple-system,sans-serif',
            'box-shadow:0 4px 16px rgba(0,0,0,0.4)'
        ].join(';');

        const label = document.createElement('span');
        label.textContent = 'DDM: 0 rules active (open toolbar popup to configure)';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Dismiss';
        btn.style.cssText = [
            'background:transparent',
            'color:#ffe082',
            'border:1px solid #f5b400',
            'border-radius:5px',
            'padding:2px 7px',
            'font:600 11px system-ui,sans-serif',
            'cursor:pointer'
        ].join(';');
        btn.addEventListener('click', () => {
            bannerDismissed = true;
            banner.remove();
        });

        banner.append(label, btn);
        document.body.appendChild(banner);
    }

    function togglePanicBlur() {
        panicActive = !panicActive;
        const existing = document.getElementById(PANIC_OVERLAY_ID);
        if (!panicActive) {
            if (existing) existing.remove();
            return;
        }
        if (existing || !document.documentElement) return;

        const overlay = document.createElement('div');
        overlay.id = PANIC_OVERLAY_ID;
        overlay.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:2147483647',
            'backdrop-filter:blur(24px)',
            '-webkit-backdrop-filter:blur(24px)',
            'background:rgba(15,15,20,0.35)',
            'pointer-events:none',
            'display:flex',
            'align-items:flex-start',
            'justify-content:flex-end',
            'padding:14px'
        ].join(';');

        const pill = document.createElement('div');
        pill.textContent = 'PANIC BLUR ON (Alt+Shift+P to clear)';
        pill.style.cssText = [
            'background:#1a1a22',
            'color:#fff',
            'border:1px solid rgba(255,255,255,0.25)',
            'border-radius:999px',
            'padding:6px 12px',
            'font:600 12px system-ui,-apple-system,sans-serif',
            'box-shadow:0 4px 14px rgba(0,0,0,0.4)'
        ].join(';');

        overlay.appendChild(pill);
        document.documentElement.appendChild(overlay);
    }

    function getEditableRoot(el) {
        let cur = el;
        while (cur && cur.parentElement && cur.parentElement.isContentEditable) {
            cur = cur.parentElement;
        }
        return cur;
    }

    function checkContentEditable(el) {
        if (!el || el.nodeType !== Node.ELEMENT_NODE || !el.isContentEditable) return;
        const root = getEditableRoot(el);
        if (!root || isOwnUI(root)) return;

        if (testRegex && testRegex.test(root.textContent || '')) {
            root.style.setProperty('filter', 'blur(6px)', 'important');
            root.dataset.piiBlurred = '1';
        } else if (root.dataset.piiBlurred === '1') {
            root.style.removeProperty('filter');
            delete root.dataset.piiBlurred;
        }
    }

    function checkInputField(el) {
        if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
        if (el.isContentEditable) {
            checkContentEditable(el);
            return;
        }

        const isTextarea = el.tagName === 'TEXTAREA';
        const isTextInput =
            el.tagName === 'INPUT' &&
            !IGNORED_INPUT_TYPES.has((el.type || 'text').toLowerCase());
        if (!isTextarea && !isTextInput) return;

        if (testRegex && testRegex.test(el.value || '')) {
            el.style.setProperty('filter', 'blur(6px)', 'important');
            el.dataset.piiBlurred = '1';
        } else if (el.dataset.piiBlurred === '1') {
            el.style.removeProperty('filter');
            delete el.dataset.piiBlurred;
        }
    }

    function sweepInputs(root = document) {
        if (isSiteAllowlisted() || !testRegex || !root || !root.querySelectorAll) return;
        const fields = root.querySelectorAll('input, textarea, [contenteditable="true"], [contenteditable=""]');
        for (const el of fields) {
            checkInputField(el);
        }
    }

    function censorText(node) {
        if (!replaceRegex || !node || !node.nodeValue || isSiteAllowlisted()) return;
        const parent = node.parentElement;
        if (!parent) return;
        if (SKIP_SUBTREE_TAGS.has(parent.tagName) || parent.tagName === 'TEXTAREA') return;
        if (
            parent.closest &&
            (parent.closest(`#${EMPTY_BANNER_ID}`) || parent.closest(`#${PANIC_OVERLAY_ID}`))
        ) {
            return;
        }
        if (parent.isContentEditable) {
            checkContentEditable(parent);
            return;
        }

        const original = node.nodeValue;
        const replaced = original.replace(replaceRegex, formatReplacement);
        if (replaced !== original) {
            node.nodeValue = replaced;
        }
    }

    function censorElementAttributes(el) {
        if (!el || el.nodeType !== Node.ELEMENT_NODE || isSiteAllowlisted() || isOwnUI(el)) return;

        if (replaceRegex) {
            for (const attr of REDACTED_ATTRS) {
                if (el.hasAttribute(attr)) {
                    const original = el.getAttribute(attr);
                    if (original) {
                        const replaced = original.replace(replaceRegex, formatReplacement);
                        if (replaced !== original) {
                            el.setAttribute(attr, replaced);
                        }
                    }
                }
            }
        }
        checkInputField(el);
    }

    function walkAndCensor(root) {
        if (!root || isSiteAllowlisted() || !replaceRegex) return;

        if (root.nodeType === Node.TEXT_NODE) {
            censorText(root);
            return;
        }
        if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
            return;
        }

        if (root.nodeType === Node.ELEMENT_NODE) {
            if (SKIP_SUBTREE_TAGS.has(root.tagName) || isOwnUI(root)) return;
            censorElementAttributes(root);
        }

        const walker = document.createTreeWalker(
            root,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
            {
                acceptNode(node) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (SKIP_SUBTREE_TAGS.has(node.tagName) || isOwnUI(node)) {
                            return NodeFilter.FILTER_REJECT;
                        }
                    }
                    return NodeFilter.FILTER_ACCEPT;
                }
            }
        );

        let node;
        while ((node = walker.nextNode())) {
            if (node.nodeType === Node.TEXT_NODE) {
                censorText(node);
            } else {
                censorElementAttributes(node);
            }
        }
    }

    const observer = new MutationObserver((mutations) => {
        if (!configLoaded || isSiteAllowlisted()) return;
        for (const mutation of mutations) {
            if (mutation.type === 'characterData') {
                censorText(mutation.target);
            } else if (mutation.type === 'attributes') {
                censorElementAttributes(mutation.target);
            } else if (mutation.type === 'childList') {
                for (const addedNode of mutation.addedNodes) {
                    walkAndCensor(addedNode);
                }
            }
        }
    });

    function startObserving() {
        if (observerActive || isSiteAllowlisted() || !document.documentElement) return;
        observer.observe(document.documentElement, OBSERVER_CONFIG);
        observerActive = true;
    }

    function stopObserving() {
        if (!observerActive) return;
        observer.disconnect();
        observerActive = false;
    }

    function clearInlineBlurs() {
        document.querySelectorAll('[data-pii-blurred="1"]').forEach((el) => {
            el.style.removeProperty('filter');
            delete el.dataset.piiBlurred;
        });
    }

    function applyConfig(items) {
        words = Array.isArray(items[STORAGE_KEYS.words]) ? items[STORAGE_KEYS.words] : [];
        allowlist = Array.isArray(items[STORAGE_KEYS.allowlist]) ? items[STORAGE_KEYS.allowlist] : [];
        blurSensitiveFields = items[STORAGE_KEYS.blur] !== false;
        blockMode = items[STORAGE_KEYS.blockMode] === true;
        presets = { ...DEFAULT_PRESETS, ...(items[STORAGE_KEYS.presets] || {}) };
        configLoaded = true;

        compilePatterns();
        updateBlurFlag();

        if (isSiteAllowlisted()) {
            stopObserving();
            clearInlineBlurs();
            lowerCurtain();
        } else {
            startObserving();
            if (document.documentElement) {
                walkAndCensor(document.documentElement);
                sweepInputs(document);
            }
            if (document.readyState !== 'loading') {
                lowerCurtain();
            }
        }

        updateEmptyWarningBanner();
    }

    function loadAllConfig() {
        const keys = Object.values(STORAGE_KEYS);
        ext.storage.local.get(keys, (items) => {
            applyConfig(items || {});
        });
    }

    // Cross-tab live sync
    ext.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        const touched = Object.values(STORAGE_KEYS).some((k) => k in changes);
        if (touched) loadAllConfig();
    });

    // Messages from popup
    ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (!msg) return;
        if (msg.type === 'DDM_TOGGLE_PANIC') {
            togglePanicBlur();
            sendResponse({ panicActive });
        } else if (msg.type === 'DDM_GET_STATUS') {
            sendResponse({
                host: getHost(),
                allowlisted: isSiteAllowlisted(),
                observerActive,
                panicActive,
                bootReadyState: BOOT_READY_STATE,
                bootTimingMs: BOOT_TIMING_MS
            });
        }
    });

    // Global listeners
    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.shiftKey && e.code === 'KeyP') {
            e.preventDefault();
            e.stopPropagation();
            togglePanicBlur();
        }
    }, true);

    document.addEventListener('input', (e) => {
        if (configLoaded && !isSiteAllowlisted()) checkInputField(e.target);
    }, true);
    document.addEventListener('change', (e) => {
        if (configLoaded && !isSiteAllowlisted()) checkInputField(e.target);
    }, true);
    document.addEventListener('focusin', (e) => {
        if (configLoaded && !isSiteAllowlisted()) checkInputField(e.target);
    }, true);

    // Boot
    loadAllConfig();

    document.addEventListener('DOMContentLoaded', () => {
        updateBlurFlag();
        if (configLoaded && !isSiteAllowlisted()) {
            walkAndCensor(document.documentElement);
            sweepInputs(document);
            lowerCurtain();
        } else if (configLoaded && isSiteAllowlisted()) {
            lowerCurtain();
        }
        updateEmptyWarningBanner();
    }, { once: true });

    window.addEventListener('load', () => {
        if (configLoaded && !isSiteAllowlisted()) {
            sweepInputs(document);
        }
        lowerCurtain();
    }, { once: true });

    window.addEventListener('pageshow', (e) => {
        if (e.persisted && configLoaded && !isSiteAllowlisted()) {
            walkAndCensor(document.documentElement);
            sweepInputs(document);
        }
    });
})();
