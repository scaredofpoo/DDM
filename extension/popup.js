(() => {
    'use strict';

    const ext = globalThis.browser || globalThis.chrome;
    const STORAGE_KEYS = {
        words: 'pii_censor_words_v1',
        blur: 'pii_censor_blur_sensitive_fields',
        presets: 'pii_censor_presets_v1',
        allowlist: 'pii_censor_allowlist_v1',
        blockMode: 'pii_censor_block_mode_v1'
    };
    const DEFAULT_PRESETS = { emails: false, ipv4: true, phones: false };

    const entryCountEl = document.getElementById('entry-count');
    const bootInfoEl = document.getElementById('boot-info');
    const msgEl = document.getElementById('msg');
    const importBtn = document.getElementById('import-btn');
    const exportBtn = document.getElementById('export-btn');
    const fileInput = document.getElementById('file-input');
    const optBlur = document.getElementById('opt-blur');
    const optBlock = document.getElementById('opt-block');
    const optIpv4 = document.getElementById('opt-ipv4');
    const optEmails = document.getElementById('opt-emails');
    const optPhones = document.getElementById('opt-phones');
    const allowlistBtn = document.getElementById('allowlist-btn');
    const panicBtn = document.getElementById('panic-btn');

    let currentState = {
        words: [],
        allowlist: [],
        blur: true,
        blockMode: false,
        presets: { ...DEFAULT_PRESETS }
    };
    let activeHost = '';
    let activeTabId = null;

    function setMsg(text) {
        msgEl.textContent = text;
    }

    function isHostAllowlisted(host) {
        if (!host) return false;
        return currentState.allowlist.some((entry) => {
            const clean = String(entry).trim().toLowerCase();
            return clean && (host === clean || host.endsWith('.' + clean));
        });
    }

    function render() {
        entryCountEl.textContent = String(currentState.words.length);
        optBlur.checked = currentState.blur;
        optBlock.checked = currentState.blockMode;
        optIpv4.checked = !!currentState.presets.ipv4;
        optEmails.checked = !!currentState.presets.emails;
        optPhones.checked = !!currentState.presets.phones;

        if (activeHost) {
            allowlistBtn.disabled = false;
            allowlistBtn.textContent = isHostAllowlisted(activeHost)
                ? `Re-enable on ${activeHost}`
                : `Allowlist ${activeHost}`;
        } else {
            allowlistBtn.disabled = true;
            allowlistBtn.textContent = 'Allowlist (unavailable on this tab)';
        }
    }

    function loadState() {
        ext.storage.local.get(Object.values(STORAGE_KEYS), (items) => {
            currentState = {
                words: Array.isArray(items[STORAGE_KEYS.words]) ? items[STORAGE_KEYS.words] : [],
                allowlist: Array.isArray(items[STORAGE_KEYS.allowlist]) ? items[STORAGE_KEYS.allowlist] : [],
                blur: items[STORAGE_KEYS.blur] !== false,
                blockMode: items[STORAGE_KEYS.blockMode] === true,
                presets: { ...DEFAULT_PRESETS, ...(items[STORAGE_KEYS.presets] || {}) }
            };
            render();
        });
    }

    function queryActiveTab() {
        ext.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const tab = tabs && tabs[0];
            if (!tab) return;
            activeTabId = tab.id;
            try {
                activeHost = new URL(tab.url || '').hostname.toLowerCase();
            } catch (_) {
                activeHost = '';
            }
            render();
            if (activeTabId !== null) {
                ext.tabs.sendMessage(activeTabId, { type: 'DDM_GET_STATUS' }, (res) => {
                    if (ext.runtime.lastError || !res) {
                        bootInfoEl.textContent = 'n/a on this page';
                        return;
                    }
                    const ms = res.bootTimingMs !== null ? ` (${res.bootTimingMs}ms)` : '';
                    bootInfoEl.textContent = `${res.bootReadyState}${ms}`;
                });
            }
        });
    }

    importBtn.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        fileInput.value = '';
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const raw = String(reader.result || '').trim();
            let parsedWords = [];
            if (file.name.toLowerCase().endsWith('.json')) {
                try {
                    const parsed = JSON.parse(raw);
                    if (!Array.isArray(parsed)) throw new Error('JSON must be an array.');
                    parsedWords = parsed.map((w) => String(w).trim()).filter(Boolean);
                } catch (err) {
                    setMsg('Invalid JSON: ' + err.message);
                    return;
                }
            } else {
                parsedWords = raw
                    .split(/\r?\n/)
                    .map((line) => line.trim())
                    .filter((line) => line && !line.startsWith('#'));
            }

            let skipped = 0;
            const cleaned = parsedWords.filter((entry) => {
                if (!entry.startsWith('re:')) return true;
                const pat = entry.slice(3).trim();
                if (!pat) return false;
                try {
                    new RegExp(pat, 'i');
                    return true;
                } catch (_) {
                    skipped += 1;
                    return false;
                }
            });

            let finalWords = cleaned;
            let mode = 'replaced';
            if (currentState.words.length > 0) {
                const merge = confirm(
                    `You already have ${currentState.words.length} saved entries.\n\n` +
                    `• OK = MERGE (keep existing + add new)\n` +
                    `• Cancel = REPLACE`
                );
                if (merge) {
                    const seen = new Set(currentState.words.map((w) => String(w).trim().toLowerCase()));
                    const merged = [...currentState.words];
                    for (const entry of cleaned) {
                        const key = entry.toLowerCase();
                        if (!seen.has(key)) {
                            seen.add(key);
                            merged.push(entry);
                        }
                    }
                    finalWords = merged;
                    mode = 'merged';
                }
            }

            ext.storage.local.set({ [STORAGE_KEYS.words]: finalWords }, () => {
                currentState.words = finalWords;
                render();
                setMsg(`Saved ${finalWords.length} entries (${mode})${skipped ? `, skipped ${skipped} bad re:` : ''}.`);
            });
        };
        reader.readAsText(file);
    });

    exportBtn.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(currentState.words, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'config.json';
        a.click();
        URL.revokeObjectURL(url);
        setMsg('Exported config.json.');
    });

    optBlur.addEventListener('change', () => {
        currentState.blur = optBlur.checked;
        ext.storage.local.set({ [STORAGE_KEYS.blur]: currentState.blur });
        setMsg(`Sensitive field blur: ${currentState.blur ? 'ON' : 'OFF'}`);
    });

    optBlock.addEventListener('change', () => {
        currentState.blockMode = optBlock.checked;
        ext.storage.local.set({ [STORAGE_KEYS.blockMode]: currentState.blockMode });
        setMsg(`Style: ${currentState.blockMode ? '████ Blocks' : '[REDACTED]'}`);
    });

    const savePresets = () => {
        currentState.presets = {
            ipv4: optIpv4.checked,
            emails: optEmails.checked,
            phones: optPhones.checked
        };
        ext.storage.local.set({ [STORAGE_KEYS.presets]: currentState.presets });
        setMsg('Presets updated across all tabs.');
    };
    optIpv4.addEventListener('change', savePresets);
    optEmails.addEventListener('change', savePresets);
    optPhones.addEventListener('change', savePresets);

    allowlistBtn.addEventListener('click', () => {
        if (!activeHost) return;
        const list = currentState.allowlist.map((h) => String(h).trim().toLowerCase()).filter(Boolean);
        const idx = list.indexOf(activeHost);
        if (idx >= 0) {
            list.splice(idx, 1);
            setMsg(`Re-enabled on ${activeHost}.`);
        } else {
            list.push(activeHost);
            setMsg(`Allowlisted ${activeHost} (reload to restore text).`);
        }
        currentState.allowlist = list;
        ext.storage.local.set({ [STORAGE_KEYS.allowlist]: list });
        render();
    });

    panicBtn.addEventListener('click', () => {
        if (activeTabId === null) return;
        ext.tabs.sendMessage(activeTabId, { type: 'DDM_TOGGLE_PANIC' }, (res) => {
            if (ext.runtime.lastError || !res) {
                setMsg('Unavailable on this tab.');
                return;
            }
            setMsg(`Panic Blur: ${res.panicActive ? 'ON' : 'OFF'}`);
        });
    });

    loadState();
    queryActiveTab();
})();
