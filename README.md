<p align="center">
  <img src="./assets/logo.svg" alt="DDM — DontDoxMe Logo" width="170" />
</p>

<h1 align="center">DontDoxMe (DDM)</h1>

<p align="center">
  <strong>Anti-Flash PII Redactor for Streamers</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.6.1-blue" alt="Version 2.6.1" />
  <img src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Firefox-MV3-00485B" alt="Chrome, Edge, and Firefox MV3 Extension" />
  <img src="https://img.shields.io/badge/0ms-anti--flash-brightgreen" alt="0ms Anti-Flash" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" />
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/scaredofpoo/DDM/main/ddm.user.js">
    <img src="https://img.shields.io/badge/Install%20in%20Tampermonkey-00e5b0?style=for-the-badge&logo=tampermonkey&logoColor=09090b" alt="Install in Tampermonkey" />
  </a>
  &nbsp;
  <a href="https://scaredofpoo.github.io/DDM/examples/test-page.html">
    <img src="https://img.shields.io/badge/Try%20Live%20Test%20Page-1e293b?style=for-the-badge" alt="Try Live Test Page" />
  </a>
</p>

A fast, privacy-focused Tampermonkey userscript for **streamers and screen-sharers** that redacts personal information (emails, addresses, cities, zip codes, phone numbers, and custom phrases) across websites **without flashing** sensitive text on screen.

> **New to userscripts?** Jump straight to the step-by-step **[User Guide](./USER_GUIDE.md)**.

---

## Features

| Feature | What it does |
| :--- | :--- |
| **Anti-flash (`document-start`)** | Redacts text, attributes, and nodes as the page builds via `MutationObserver` before paint. |
| **Persistent external word list** | Import a `.txt` or `.json` file into Tampermonkey storage (**merge or replace**), with `#` comments and optional `re:` custom regex lines. |
| **Cross-tab live sync** | Importing words or toggling settings in one tab updates every other open tab immediately. |
| **Smart regex matching** | Escapes special characters (`.`, `+`, `(`, `)`, `@`), matches longest phrases first, and handles `&nbsp;` / double spaces / line breaks. |
| **Optional auto-redaction presets** | Toggle built-in rules for **emails**, **IPv4 addresses**, and **phone numbers** right from the menu. |
| **Input & autofill blurring** | CSS-blurs `email`, `tel`, address `autocomplete`, and `:autofill` fields **without breaking logins or form submissions**. |
| **`contenteditable` safety** | Blurs matching rich-text editors (Gmail, Notion, Discord web) instead of mutating text nodes, keeping drafts and cursors intact. |
| **Open Shadow DOM coverage** | Patches `attachShadow` so web components and modern widgets are observed too. |
| **Two replacement styles** | Switch between `[REDACTED]` and same-length `████` blocks (capped at 40 characters) to reduce layout shifts. |
| **Per-site allowlist** | Quickly disable/re-enable redaction for specific domains from the Tampermonkey menu. |
| **Panic blur hotkey** | Press **`Alt + Shift + P`** (or use the menu item) at any time to blur the entire viewport instantly. |
| **Auto-updates & self-check** | Supports Tampermonkey auto-updates (`@updateURL`/`@downloadURL`), displays the DDM icon, and includes a stream-safe **Run Self-Check** menu dialog. |
| **Stream-safe UI** | Menu actions never display your saved words — only the entry count — and exports default to a generic `config.json` filename. |
| **Empty-list warning** | Displays a small dismissible warning pill if 0 custom words and 0 presets are active, preventing false confidence. |

---

## Quick Start

### Option A: Browser Extension — Chrome, Edge, Brave & Firefox *(Recommended for true 0ms anti-flash)*

Uses a static `manifest.json` `blur.css` + `document_start` content script so fields blur **before the first pixel paints** — no Tampermonkey service-worker delay, and no default blacklist blocking PayPal/Stripe.

- **Chrome / Edge / Brave:** Open `chrome://extensions` → enable **Developer mode** → click **Load unpacked** → select the [`extension/`](./extension) folder.
- **Firefox (109+):** Open `about:debugging#/runtime/this-firefox` → click **Load Temporary Add-on...** → select [`extension/manifest.json`](./extension/manifest.json).

Click the **DDM toolbar icon** to import your word list, toggle presets (**IPv4** is `ON` by default), or check injection timing.

### Option B: Tampermonkey Userscript

1. Install **[Tampermonkey](https://www.tampermonkey.net/)** (or **[Violentmonkey](https://violentmonkey.github.io/)**).
2. Install [`ddm.user.js`](https://raw.githubusercontent.com/scaredofpoo/DDM/main/ddm.user.js) (or copy the contents of [`ddm.user.js`](./ddm.user.js) into a new script).
3. Copy [`examples/config.example.txt`](./examples/config.example.txt) to `config.txt` and add your sensitive words/phrases (one per line).
4. Click the **Tampermonkey icon → Import Word List (.json / .txt)** and select your file.
5. Verify the menu shows your saved entry count (e.g., `Saved Entries: 7`).

> **Tip:** Never commit your real `config.txt` or `config.json` to Git. Both filenames are already excluded in [`.gitignore`](./.gitignore).

---

## Menu Controls

Click the **Tampermonkey toolbar icon** on any webpage to access all controls:

- **Import Word List (.json / .txt)** — Load words into persistent extension storage.
- **Export Word List (config.json)** — Save a backup of your current list.
- **Saved Entries: N** — Shows how many custom entries are stored (never reveals them).
- **Replacement Style** — Toggle between `[REDACTED]` and `████ Blocks`.
- **Sensitive Field Blur** — Toggle automatic CSS blurring of `email`/`tel`/address/autofill inputs.
- **Auto-Redact Emails / IPv4 / Phones** — Optional built-in regex presets (**IPv4** is `ON` by default; Emails and Phones start `OFF`).
- **Allowlist \<domain\>** — Exclude or re-enable the current site.
- **Panic Blur [Alt+Shift+P]** — Toggle a full-viewport blur overlay (also bound to `Alt + Shift + P`).
- **Run Self-Check** — Stream-safe status dialog confirming rule count, presets, allowlist state, and observer status.

---

## Repository Structure

```text
DDM/
├── assets/
│   └── logo.svg                   # DDM Lock Buddy logo
├── extension/                     # Cross-browser MV3 Extension (Chrome/Edge/Firefox)
│   ├── manifest.json
│   ├── blur.css                   # Static 0ms first-paint blur & anti-flash curtain
│   ├── content.js                 # Document-start redaction engine
│   ├── popup.html / popup.js      # Dark-mode toolbar popup UI
│   └── icons/                     # Generated 16/48/128 PNG icons
├── ddm.user.js                    # Standalone Tampermonkey userscript (v2.5.2)
├── README.md                      # Project overview & quick start
├── USER_GUIDE.md                  # Full setup guide, tips, & troubleshooting
├── CHANGELOG.md                   # Release history
├── examples/
│   ├── config.example.txt         # Sample newline-separated word list
│   ├── config.example.json        # Sample JSON array word list
│   └── test-page.html             # Live test page with fake PII (GitHub Pages)
├── LICENSE                        # MIT License
└── .gitignore                     # Keeps personal config files out of Git
```

---

## Known Limitations (Important for Streamers)

Because this script runs inside the webpage DOM, it **cannot** hide:

- **Native browser autofill popups** (rendered outside the webpage DOM by the browser)
- **Address bar / URLs** (e.g., query parameters like `?email=...`)
- **Images, PDFs, `<canvas>`, or maps** (use `Alt + Shift + P` panic blur or the menu toggle!)
- **Closed Shadow DOM** components (`mode: "closed"`)
- **OS desktop notifications**
- **The Tampermonkey code editor or OS file picker** (always configure off-stream)

See the **[Pre-Stream Safety Checklist](./USER_GUIDE.md#pre-stream-safety-checklist)** in the User Guide for recommended browser settings.

---

## Privacy

- **100% local:** No data is ever sent to external servers. All rules live in your browser's Tampermonkey storage.
- **No console leaks:** The script never prints or alerts your saved words.
- **Zero external dependencies:** Uses only standard Web APIs and built-in Tampermonkey `GM_*` APIs.

---

## License

Released under the [MIT License](./LICENSE). See [CHANGELOG.md](./CHANGELOG.md) for release notes.

