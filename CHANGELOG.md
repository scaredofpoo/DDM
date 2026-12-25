# Changelog

All notable changes to **DontDoxMe (DDM)** are documented here.

## [2.6.2] — 2026-12-25

### Fixed
- **Firefox AMO validation:** Added `browser_specific_settings.gecko.data_collection_permissions` (`required: ["none"]`) and updated `strict_min_version` to `140.0`.
- **ZIP archive paths:** Packaged `ddm-extension.zip` with POSIX forward slashes (`/`) instead of Windows backslashes (`\`).

## [2.6.1] — 2026-12-25

### Fixed
- **Zero-millisecond default-hidden anti-flash curtain (`extension/blur.css`):** Inverted the curtain rule to `html:not([data-ddm-ready="1"]) body { visibility: hidden !important; }`. Because static `blur.css` applies before first paint without waiting for `content.js`, unredacted text can never flash even for a single millisecond.

## [2.6.0] — 2026-12-25

### Added
- **Cross-browser MV3 Extension (`extension/`):** Works in **Chrome, Edge, Brave, and Firefox 109+**.
  - Static `blur.css` injected before the first pixel paints (**true 0ms anti-flash**, no Tampermonkey MV3 service-worker delay).
  - Synchronous anti-flash curtain at `document_start` while `chrome.storage.local` loads.
  - Dark-mode toolbar popup (`popup.html` / `popup.js`) with Import (merge/replace, `#` comments, `re:` regex), Export, live preset toggles, replacement style toggle, per-site allowlist, Panic Blur button, and injection timing readout.
  - Custom generated PNG icons (`16`, `48`, `128`).

## [2.5.2] — 2026-12-25

### Added
- **Injection timing diagnostic in Self-Check:** Displays `Injected at: <readyState> (<ms>)` so you can verify whether Tampermonkey injected the script at `loading` (true `document-start`) or late (`interactive` / `complete`).

## [2.5.1] — 2026-12-25

### Changed
- **Auto-Redact IPv4 is now `ON` by default** (still toggleable from the Tampermonkey menu).

## [2.5] — 2026-12-25

### Improved
- **True Anti-Flash Curtain:** Briefly hides `<body>` (`visibility: hidden !important`) at `document-start` until the first `DOMContentLoaded` redaction + input-blur sweep completes (with a 1500ms safety timeout so pages can never stay hidden).
- **Faster Boot Order:** Starts the observer, injects blur CSS, and runs the initial pass *before* registering Tampermonkey menu commands.
- **Back/Forward Cache (`bfcache`) Support:** Re-checks text and input fields on `pageshow` when restored from browser history.

## [2.4.2] — 2026-12-25

### Fixed
- **Reliable Import File Picker:** Replaced the detached `input.click()` call (which Chromium can block on repeat attempts after canceling) with an accessible in-page **Import Word List** dialog so the **Choose File** button always opens the file picker reliably.

## [2.4.1] — 2026-12-25

### Fixed
- **Eliminated email/sensitive input blur flash:** Injects the sensitive-field `<style>` element synchronously into `document.documentElement` as soon as it exists (instead of waiting on `GM_addStyle`), re-verifies on `start()` and `DOMContentLoaded`, uses case-insensitive CSS attribute selectors, and sets inline blur with `!important`.

## [2.4] — 2026-12-25

### Added
- **Merge vs. Replace on import:** Importing a file when rules are already saved prompts to **OK = Merge** (deduplicated) or **Cancel = Replace**.
- **Custom regex lines (`re:`):** Lines prefixed with `re:` in `.txt`/`.json` imports are validated and compiled as custom regex rules; invalid patterns are safely skipped with a count warning (never printing the pattern).
- **Safe local test page (`examples/test-page.html`):** Test plain text, presets, inputs, `contenteditable`, tooltips, dynamic JS injection, open Shadow DOM, and Panic Blur using 100% fake data.
- **One-click "Install in Tampermonkey" button** at the top of `README.md`.

## [2.3] — 2026-12-25

### Added
- **Tampermonkey auto-update headers** (`@updateURL`, `@downloadURL`, `@homepageURL`, `@supportURL`) and **DDM Lock Buddy `@icon`**.
- **Run Self-Check** menu item showing stream-safe diagnostics (entry count, active presets, replacement style, allowlist state, observer status, panic blur state) without ever revealing saved words.
- **Changelog** (`CHANGELOG.md`).

### Changed
- Changed default **Panic Blur** hotkey from `Ctrl + Shift + B` (conflicts with Chrome/Edge bookmarks bar) to **`Alt + Shift + P`**. Still available directly from the Tampermonkey menu.

### Fixed
- **`.txt` import bug:** Lines starting with `#` are now properly ignored as comments instead of being imported as redaction rules.

## [2.2] — 2026-12-25

### Added
- Rebranded to **DontDoxMe (DDM)** with custom SVG Lock Buddy logo (`assets/logo.svg`).
- Persistent word-list storage via `GM_getValue` / `GM_setValue` with `.json` and `.txt` import/export.
- Cross-tab live sync via `GM_addValueChangeListener`.
- Toggleable auto-redaction presets for **Emails**, **IPv4**, and **Phone numbers**.
- Automatic CSS blurring for `email`, `tel`, address `autocomplete`, and `:autofill` inputs without breaking form submission.
- `contenteditable` protection (blurs instead of mutating text nodes).
- Replacement style toggle (`[REDACTED]` vs. `████` blocks).
- Per-site allowlist and empty-list warning pill.
- Panic blur overlay and synced menu labels (`GM_unregisterMenuCommand`).
- Full `README.md`, `USER_GUIDE.md`, and example config files.
