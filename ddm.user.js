// ==UserScript==
// @name         DontDoxMe (DDM) — Anti-Flash PII Redactor
// @namespace    https://github.com/scaredofpoo/DDM
// @version      2.5.2
// @description  Anti-flash PII redaction with persistent storage, cross-tab sync, regex presets, autofill/input blur, contenteditable safety, allowlist, self-check, and panic blur hotkey.
// @author       scaredofpoo
// @homepageURL  https://github.com/scaredofpoo/DDM
// @supportURL   https://github.com/scaredofpoo/DDM/issues
// @updateURL    https://raw.githubusercontent.com/scaredofpoo/DDM/main/ddm.user.js
// @downloadURL  https://raw.githubusercontent.com/scaredofpoo/DDM/main/ddm.user.js
// @icon         https://raw.githubusercontent.com/scaredofpoo/DDM/main/assets/logo.svg
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_addValueChangeListener
// @grant        GM_addStyle
// @grant        unsafeWindow
// ==/UserScript==

(function () {
    'use strict';

    const BOOT_READY_STATE = document.readyState;
    const BOOT_TIMING_MS = typeof performance !== 'undefined' ? Math.round(performance.now()) : null;

    // Storage keys (kept separate from script code so updates preserve your data)
    const STORAGE_KEY = 'pii_censor_words_v1';
    const BLUR_KEY = 'pii_censor_blur_sensitive_fields';
    const PRESETS_KEY = 'pii_censor_presets_v1';
    const ALLOWLIST_KEY = 'pii_censor_allowlist_v1';
    const BLOCK_MODE_KEY = 'pii_censor_block_mode_v1';

    const DEFAULT_TEXT_REPLACEMENT = '[REDACTED]';
    const MAX_BLOCK_LENGTH = 40;
    const PANIC_OVERLAY_ID = 'pii-censor-panic-overlay';
    const EMPTY_BANNER_ID = 'pii-censor-empty-banner';
    const BLUR_STYLE_ID = 'pii-censor-blur-style';
    const IMPORT_MODAL_ID = 'pii-censor-import-modal';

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
            label: 'Auto-Redact Emails',
            source: '\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b'
        },
        ipv4: {
            label: 'Auto-Redact IPv4',
            source: '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b'
        },
        phones: {
            label: 'Auto-Redact Phones',
            source: '(?<!\\w)(?:\\+?\\d{1,3}[\\s.-]?)?\\(?\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}(?!\\w)'
        }
    };

    const DEFAULT_PRESETS = { emails: false, ipv4: true, phones: false };

    const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const getHost = () => (location.hostname || '').toLowerCase();

    // Runtime state
    let replaceRegex = null;
    let testRegex = null;
    let blurSensitiveFields = GM_getValue(BLUR_KEY, true);
    let blockMode = GM_getValue(BLOCK_MODE_KEY, false);
    let presets = { ...DEFAULT_PRESETS, ...(GM_getValue(PRESETS_KEY, {}) || {}) };
    let observerActive = false;
    let panicActive = false;
    let bannerDismissed = false;
    let menuIds = [];
    const observedShadowRoots = new WeakSet();

    function getSavedWords() {
        const saved = GM_getValue(STORAGE_KEY, []);
        return Array.isArray(saved) ? saved : [];
    }

    function getAllowlist() {
        const list = GM_getValue(ALLOWLIST_KEY, []);
        return Array.isArray(list) ? list : [];
    }

    function isSiteAllowlisted() {
        const host = getHost();
        if (!host) return false;
        return getAllowlist().some((entry) => {
            const clean = String(entry).trim().toLowerCase();
            return clean && (host === clean || host.endsWith('.' + clean));
        });
    }

    function isOwnUI(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
        return (
            node.id === PANIC_OVERLAY_ID ||
            node.id === EMPTY_BANNER_ID ||
            node.id === IMPORT_MODAL_ID
        );
    }

    function formatReplacement(match) {
        if (blockMode) {
            return '█'.repeat(Math.min(match.length, MAX_BLOCK_LENGTH));
        }
        return DEFAULT_TEXT_REPLACEMENT;
    }

    function compilePatterns() {
        const parts = getSavedWords()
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
                        // Skip invalid custom regex so the rest of the rules stay active
                    }
                    return acc;
                }
                // Handle spaces, &nbsp;, double spaces, and line breaks between words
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

    function hasAnyActiveRule() {
        return replaceRegex !== null;
    }

    function applySensitiveFieldCSS() {
        const existing = document.getElementById(BLUR_STYLE_ID);
        if (!blurSensitiveFields || isSiteAllowlisted()) {
            if (existing) existing.remove();
            return;
        }
        if (existing) return;

        const css = `
            html[data-ddm-loading="1"] body {
                visibility: hidden !important;
            }
            input[type="email" i],
            input[type="tel" i],
            input[autocomplete="email" i],
            input[autocomplete="tel" i],
            input[autocomplete="street-address" i],
            input[autocomplete^="address-" i],
            input[autocomplete="postal-code" i],
            input[autocomplete="name" i],
            input:autofill,
            input:-webkit-autofill {
                filter: blur(6px) !important;
            }
        `;
        const target = document.head || document.documentElement;
        if (target) {
            const style = document.createElement('style');
            style.id = BLUR_STYLE_ID;
            style.textContent = css;
            target.appendChild(style);
            return;
        }
        if (typeof GM_addStyle === 'function') {
            const styleEl = GM_addStyle(css);
            if (styleEl && styleEl.setAttribute) styleEl.id = BLUR_STYLE_ID;
        }
    }

    function updateEmptyWarningBanner() {
        if (window.top !== window.self) return;
        const existing = document.getElementById(EMPTY_BANNER_ID);
        const shouldShow = !bannerDismissed && !isSiteAllowlisted() && !hasAnyActiveRule();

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
        label.textContent = 'DDM: 0 rules active (import list or enable presets)';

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
            (parent.closest(`#${EMPTY_BANNER_ID}`) ||
                parent.closest(`#${PANIC_OVERLAY_ID}`) ||
                parent.closest(`#${IMPORT_MODAL_ID}`))
        ) {
            return;
        }
        // Keep contenteditable drafts intact by blurring instead of rewriting text nodes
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
        if (!root || isSiteAllowlisted() || !hasAnyActiveRule()) return;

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
        if (isSiteAllowlisted()) return;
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

    function reapplyAll() {
        blurSensitiveFields = GM_getValue(BLUR_KEY, true);
        blockMode = GM_getValue(BLOCK_MODE_KEY, false);
        presets = { ...DEFAULT_PRESETS, ...(GM_getValue(PRESETS_KEY, {}) || {}) };
        compilePatterns();
        applySensitiveFieldCSS();

        if (isSiteAllowlisted()) {
            stopObserving();
            clearInlineBlurs();
        } else {
            startObserving();
            if (document.documentElement) {
                walkAndCensor(document.documentElement);
                sweepInputs(document);
            }
        }

        updateEmptyWarningBanner();
        refreshMenu();
    }

    // Patch page's attachShadow (requires unsafeWindow when @grant is used)
    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    if (pageWin && pageWin.Element && pageWin.Element.prototype.attachShadow) {
        const origAttachShadow = pageWin.Element.prototype.attachShadow;
        pageWin.Element.prototype.attachShadow = function (init) {
            const shadowRoot = origAttachShadow.call(this, init);
            if (init && init.mode === 'open' && !observedShadowRoots.has(shadowRoot)) {
                observedShadowRoots.add(shadowRoot);
                if (!isSiteAllowlisted()) {
                    observer.observe(shadowRoot, OBSERVER_CONFIG);
                    walkAndCensor(shadowRoot);
                }
            }
            return shadowRoot;
        };
    }

    // Menu commands (safe for stream: never displays saved secret words)
    function processImportedFile(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const raw = String(reader.result || '').trim();
            let words = [];
            if (file.name.toLowerCase().endsWith('.json')) {
                try {
                    const parsed = JSON.parse(raw);
                    if (!Array.isArray(parsed)) {
                        throw new Error('JSON must be an array of strings.');
                    }
                    words = parsed.map((w) => String(w).trim()).filter(Boolean);
                } catch (err) {
                    alert('Could not parse JSON file: ' + err.message);
                    return;
                }
            } else {
                words = raw
                    .split(/\r?\n/)
                    .map((line) => line.trim())
                    .filter((line) => line && !line.startsWith('#'));
            }
            let invalidRegexCount = 0;
            const cleaned = words.filter((entry) => {
                if (!entry.startsWith('re:')) return true;
                const pat = entry.slice(3).trim();
                if (!pat) return false;
                try {
                    new RegExp(pat, 'i');
                    return true;
                } catch (_) {
                    invalidRegexCount += 1;
                    return false;
                }
            });

            const existing = getSavedWords();
            let finalWords = cleaned;
            let modeLabel = 'replaced list';

            if (existing.length > 0) {
                const merge = confirm(
                    `You already have ${existing.length} saved entries.\n\n` +
                    `• Click OK to MERGE (keep existing + add new)\n` +
                    `• Click Cancel to REPLACE the list`
                );
                if (merge) {
                    const seen = new Set(existing.map((w) => String(w).trim().toLowerCase()));
                    const merged = [...existing];
                    for (const entry of cleaned) {
                        const key = entry.toLowerCase();
                        if (!seen.has(key)) {
                            seen.add(key);
                            merged.push(entry);
                        }
                    }
                    finalWords = merged;
                    modeLabel = 'merged with existing list';
                }
            }

            bannerDismissed = false;
            GM_setValue(STORAGE_KEY, finalWords);
            reapplyAll();

            const invalidNote = invalidRegexCount > 0
                ? `\nSkipped ${invalidRegexCount} invalid re: regex line(s).`
                : '';
            alert(`Saved ${finalWords.length} redacted entries (${modeLabel}, synced to all tabs).${invalidNote}`);
        };
        reader.readAsText(file);
    }

    function importWordFile() {
        const existingModal = document.getElementById(IMPORT_MODAL_ID);
        if (existingModal) existingModal.remove();
        if (!document.body) return;

        const backdrop = document.createElement('div');
        backdrop.id = IMPORT_MODAL_ID;
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        backdrop.setAttribute('aria-label', 'DDM Import Word List');
        backdrop.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:2147483647',
            'background:rgba(9,9,11,0.72)',
            'display:flex',
            'align-items:center',
            'justify-content:center',
            'padding:16px',
            'font:14px/1.45 system-ui,-apple-system,sans-serif'
        ].join(';');

        const card = document.createElement('div');
        card.style.cssText = [
            'width:100%',
            'max-width:360px',
            'background:#111827',
            'color:#f1f5f9',
            'border:1px solid #334155',
            'border-radius:12px',
            'padding:18px 20px',
            'box-shadow:0 12px 32px rgba(0,0,0,0.55)',
            'text-align:center'
        ].join(';');

        const title = document.createElement('div');
        title.textContent = 'DDM — Import Word List';
        title.style.cssText = 'font-weight:800;font-size:15px;margin-bottom:6px;color:#00e5b0;';

        const desc = document.createElement('div');
        desc.textContent = 'Choose a .txt (one phrase per line) or .json array file. Existing words are never displayed here.';
        desc.style.cssText = 'font-size:12.5px;color:#94a3b8;margin-bottom:14px;';

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.json,.txt';
        fileInput.style.cssText = 'display:none;';

        const close = () => {
            document.removeEventListener('keydown', onKeyDown, true);
            backdrop.remove();
        };

        const onKeyDown = (e) => {
            if (e.key === 'Escape') close();
        };

        fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files[0];
            close();
            processImportedFile(file);
        });

        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;gap:8px;justify-content:center;';

        const chooseBtn = document.createElement('button');
        chooseBtn.type = 'button';
        chooseBtn.textContent = 'Choose File';
        chooseBtn.style.cssText = [
            'background:#00e5b0',
            'color:#09090b',
            'border:none',
            'border-radius:8px',
            'padding:8px 14px',
            'font-weight:700',
            'font-size:13px',
            'cursor:pointer'
        ].join(';');
        chooseBtn.addEventListener('click', () => fileInput.click());

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.style.cssText = [
            'background:transparent',
            'color:#cbd5e1',
            'border:1px solid #475569',
            'border-radius:8px',
            'padding:8px 14px',
            'font-weight:600',
            'font-size:13px',
            'cursor:pointer'
        ].join(';');
        cancelBtn.addEventListener('click', close);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) close();
        });
        document.addEventListener('keydown', onKeyDown, true);

        btnRow.append(chooseBtn, cancelBtn);
        card.append(title, desc, fileInput, btnRow);
        backdrop.appendChild(card);
        document.body.appendChild(backdrop);
        chooseBtn.focus();
    }

    function exportWordFile() {
        const words = getSavedWords();
        const blob = new Blob([JSON.stringify(words, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'config.json'; // Generic filename for stream safety
        a.click();
        URL.revokeObjectURL(url);
    }

    function toggleCurrentSiteAllowlist() {
        const host = getHost();
        if (!host) return;
        const list = getAllowlist().map((h) => String(h).trim().toLowerCase()).filter(Boolean);
        const idx = list.indexOf(host);
        if (idx >= 0) {
            list.splice(idx, 1);
            GM_setValue(ALLOWLIST_KEY, list);
            reapplyAll();
        } else {
            list.push(host);
            GM_setValue(ALLOWLIST_KEY, list);
            reapplyAll();
            alert(`Allowlisted ${host}. Reload the tab to restore any text already redacted on this page.`);
        }
    }

    function runSelfCheck() {
        const host = getHost() || '(local page)';
        const activePresets = Object.entries(PRESET_DEFS)
            .filter(([key]) => presets[key])
            .map(([, def]) => def.label.replace('Auto-Redact ', ''));
        const statusLines = [
            `DDM v2.5.2 Self-Check`,
            `──────────────────────────`,
            `Injected at: ${BOOT_READY_STATE}${BOOT_TIMING_MS !== null ? ` (${BOOT_TIMING_MS}ms)` : ''}`,
            `Custom entries saved: ${getSavedWords().length}`,
            `Auto-redact presets: ${activePresets.length ? activePresets.join(', ') : 'None'}`,
            `Replacement style: ${blockMode ? '████ Blocks' : '[REDACTED]'}`,
            `Sensitive field blur: ${blurSensitiveFields ? 'ON' : 'OFF'}`,
            `Current site (${host}): ${isSiteAllowlisted() ? 'ALLOWLISTED (paused)' : 'PROTECTED'}`,
            `Observer active: ${observerActive ? 'YES' : 'NO'}`,
            `Panic blur: ${panicActive ? 'ON' : 'OFF'} [Alt+Shift+P]`
        ];
        alert(statusLines.join('\n'));
    }

    function refreshMenu() {
        if (typeof GM_registerMenuCommand !== 'function') return;
        if (typeof GM_unregisterMenuCommand === 'function') {
            for (const id of menuIds) {
                try { GM_unregisterMenuCommand(id); } catch (_) { /* ignore */ }
            }
            menuIds = [];
        } else if (menuIds.length > 0) {
            return;
        }

        const register = (label, fn) => {
            const id = GM_registerMenuCommand(label, fn);
            if (id !== undefined) menuIds.push(id);
        };

        register('Import Word List (.json / .txt)', importWordFile);
        register('Export Word List (config.json)', exportWordFile);
        register(`Saved Entries: ${getSavedWords().length}`, () => {
            alert(`${getSavedWords().length} custom entries currently saved.`);
        });

        register(
            `Replacement Style: ${blockMode ? '████ Blocks' : '[REDACTED]'}`,
            () => {
                GM_setValue(BLOCK_MODE_KEY, !blockMode);
                reapplyAll();
            }
        );

        register(
            `Sensitive Field Blur: ${blurSensitiveFields ? 'ON' : 'OFF'}`,
            () => {
                GM_setValue(BLUR_KEY, !blurSensitiveFields);
                reapplyAll();
            }
        );

        for (const [key, def] of Object.entries(PRESET_DEFS)) {
            register(`${def.label}: ${presets[key] ? 'ON' : 'OFF'}`, () => {
                const next = { ...presets, [key]: !presets[key] };
                GM_setValue(PRESETS_KEY, next);
                reapplyAll();
            });
        }

        const host = getHost();
        if (host) {
            register(
                isSiteAllowlisted() ? `Re-enable on ${host}` : `Allowlist ${host}`,
                toggleCurrentSiteAllowlist
            );
        }

        register(`Panic Blur (${panicActive ? 'ON' : 'OFF'}) [Alt+Shift+P]`, togglePanicBlur);
        register('Run Self-Check', runSelfCheck);
    }

    // Cross-tab live sync
    if (typeof GM_addValueChangeListener === 'function') {
        const watchedKeys = [STORAGE_KEY, BLUR_KEY, PRESETS_KEY, ALLOWLIST_KEY, BLOCK_MODE_KEY];
        for (const key of watchedKeys) {
            GM_addValueChangeListener(key, (_name, _oldVal, _newVal, remote) => {
                if (remote) reapplyAll();
            });
        }
    }

    // Global listeners
    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.shiftKey && e.code === 'KeyP') {
            e.preventDefault();
            e.stopPropagation();
            togglePanicBlur();
            refreshMenu();
        }
    }, true);

    document.addEventListener('input', (e) => {
        if (!isSiteAllowlisted()) checkInputField(e.target);
    }, true);
    document.addEventListener('change', (e) => {
        if (!isSiteAllowlisted()) checkInputField(e.target);
    }, true);
    document.addEventListener('focusin', (e) => {
        if (!isSiteAllowlisted()) checkInputField(e.target);
    }, true);

    // Anti-flash curtain: hides body briefly until the initial redaction/blur pass finishes
    let curtainTimer = null;
    function raiseCurtain() {
        if (!document.documentElement || isSiteAllowlisted()) return;
        document.documentElement.setAttribute('data-ddm-loading', '1');
        if (curtainTimer) clearTimeout(curtainTimer);
        // Failsafe: never leave a page hidden if DOMContentLoaded stalls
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

    // Boot (protect DOM immediately before menu IPC calls)
    compilePatterns();

    function start() {
        if (!document.documentElement) {
            const bootObserver = new MutationObserver(() => {
                if (document.documentElement) {
                    bootObserver.disconnect();
                    start();
                }
            });
            bootObserver.observe(document, { childList: true });
            return;
        }
        applySensitiveFieldCSS();
        if (!isSiteAllowlisted()) {
            if (document.readyState === 'loading') {
                raiseCurtain();
            }
            startObserving();
            walkAndCensor(document.documentElement);
            sweepInputs(document);
        }
        updateEmptyWarningBanner();
    }

    start();
    refreshMenu();

    document.addEventListener('DOMContentLoaded', () => {
        applySensitiveFieldCSS();
        if (!isSiteAllowlisted()) {
            walkAndCensor(document.documentElement);
            sweepInputs(document);
        }
        lowerCurtain();
        updateEmptyWarningBanner();
    }, { once: true });

    window.addEventListener('load', () => {
        if (!isSiteAllowlisted()) {
            sweepInputs(document);
        }
        lowerCurtain();
    }, { once: true });

    // Re-check if restored from browser back/forward cache
    window.addEventListener('pageshow', (e) => {
        if (e.persisted && !isSiteAllowlisted()) {
            walkAndCensor(document.documentElement);
            sweepInputs(document);
        }
    });
})();
