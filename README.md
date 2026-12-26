<p align="center">
  <img src="./assets/logo.svg" alt="DDM — DontDoxMe Logo" width="170" />
</p>

<h1 align="center">DontDoxMe (DDM)</h1>

<p align="center">
  <strong>0ms Anti-Flash PII Redactor Extension for Streamers</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.6.2-blue" alt="Version 2.6.2" />
  <img src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Firefox-MV3-00485B" alt="Chrome, Edge, and Firefox MV3 Extension" />
  <img src="https://img.shields.io/badge/0ms-anti--flash-brightgreen" alt="0ms Anti-Flash" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" />
</p>

<p align="center">
  <a href="https://github.com/scaredofpoo/DDM/releases/latest/download/ddm-firefox.xpi">
    <img src="https://img.shields.io/badge/Install%20for%20Firefox%20(.xpi)-FF7139?style=for-the-badge&logo=firefox&logoColor=white" alt="Install for Firefox (.xpi)" />
  </a>
  &nbsp;
  <a href="https://github.com/scaredofpoo/DDM/releases/latest/download/ddm-extension.zip">
    <img src="https://img.shields.io/badge/Download%20Extension%20(.zip)-00e5b0?style=for-the-badge" alt="Download Extension (.zip)" />
  </a>
  &nbsp;
  <a href="https://scaredofpoo.github.io/DDM/examples/test-page.html">
    <img src="https://img.shields.io/badge/Try%20Live%20Test%20Page-1e293b?style=for-the-badge" alt="Try Live Test Page" />
  </a>
</p>

A fast, privacy-focused **Chrome, Edge, Brave, and Firefox** extension for **streamers and screen-sharers** that redacts personal information (emails, addresses, cities, zip codes, phone numbers, IPv4 addresses, and custom phrases) across websites **with zero flash** before the first pixel paints.

> **New here?** Jump to the step-by-step **[User Guide](./USER_GUIDE.md)** or visit the **[Project Website](https://scaredofpoo.github.io/DDM/)**.

---

## Features

| Feature | What it does |
| :--- | :--- |
| **True 0ms anti-flash** | Static `blur.css` hides `<body>` *before first paint* until `content.js` finishes redacting and blurring (with a 1500ms safety timeout). |
| **Persistent word list** | Import a `.txt` or `.json` file into local extension storage (**merge or replace**), with `#` comments and optional `re:` custom regex lines. |
| **Cross-tab live sync** | Importing words or toggling settings in one tab updates every other open tab immediately via `storage.onChanged`. |
| **Smart regex matching** | Escapes special characters (`.`, `+`, `(`, `)`, `@`), matches longest phrases first, and handles `&nbsp;` / double spaces / line breaks. |
| **Built-in auto-redaction presets** | Toggle rules for **IPv4** (`ON` by default), **Emails**, and **Phones** right from the toolbar popup. |
| **Input & autofill blurring** | CSS-blurs `email`, `tel`, address `autocomplete`, and `:autofill` fields **without breaking logins or form submissions**. |
| **`contenteditable` safety** | Blurs matching rich-text editors (Gmail, Notion, Discord web) instead of mutating text nodes, keeping drafts and cursors intact. |
| **Two replacement styles** | Switch between `[REDACTED]` and same-length `████` blocks (capped at 40 characters) to reduce layout shifts. |
| **Per-site allowlist** | Quickly disable or re-enable redaction for specific domains from the popup. |
| **Panic blur hotkey** | Press **`Alt + Shift + P`** (or click the button in the popup) at any time to blur the entire viewport instantly. |
| **Stream-safe UI** | Never displays your saved words — only the entry count — and exports default to a generic `config.json` filename. |
| **Empty-list warning** | Displays a small dismissible warning pill if 0 custom words and 0 presets are active. |

---

## Quick Start

1. Download **[`ddm-extension.zip`](https://github.com/scaredofpoo/DDM/releases/latest/download/ddm-extension.zip)** and unzip it into a permanent folder (e.g. `ddm-extension`).
2. Load it into your browser:
   - **Chrome / Edge / Brave:** Open `chrome://extensions` → enable **Developer mode** → click **Load unpacked** → select your unzipped folder.
   - **Firefox (140+):** Click **[Install for Firefox (`.xpi`)](https://github.com/scaredofpoo/DDM/releases/latest/download/ddm-firefox.xpi)** for a permanent signed install (no reset on restart!).
3. Copy [`examples/config.example.txt`](./examples/config.example.txt) to `config.txt` and add your sensitive words/phrases (one per line).
4. Click the **DDM toolbar icon → Import List** and select your file off-stream.
5. Verify everything on the **[Live Test Page](https://scaredofpoo.github.io/DDM/examples/test-page.html)** (100% fake data).

> **Updating without losing your config:** Unzip future `ddm-extension.zip` releases **over the exact same folder**, then click **Reload (↻)** in `chrome://extensions`. Do **not** click *Remove* or move the folder.

> **Tip:** Never commit your real `config.txt` or `config.json` to Git. Both filenames are already excluded in [`.gitignore`](./.gitignore).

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
│   └── icons/                     # 16/48/128 PNG icons
├── examples/
│   ├── config.example.txt         # Sample newline-separated word list
│   ├── config.example.json        # Sample JSON array word list
│   └── test-page.html             # Live test page with fake PII (GitHub Pages)
├── index.html                     # Dark-mode GitHub Pages landing site
├── README.md                      # Project overview & quick start
├── USER_GUIDE.md                  # Full setup guide, tips, & troubleshooting
├── CHANGELOG.md                   # Release history
├── LICENSE                        # MIT License
└── .gitignore                     # Keeps personal config files & zips out of Git
```

---

## Known Limitations (Important for Streamers)

Because this extension runs inside the webpage DOM, it **cannot** hide:

- **Native browser autofill popups** (rendered outside the webpage DOM by the browser)
- **Address bar / URLs** (e.g., query parameters like `?email=...`)
- **Images, PDFs, `<canvas>`, or maps** (use `Alt + Shift + P` panic blur!)
- **Closed Shadow DOM** components (`mode: "closed"`)
- **OS desktop notifications**
- **The OS file picker** (always import your word list off-stream)

See the **[Pre-Stream Safety Checklist](./USER_GUIDE.md#pre-stream-safety-checklist)** in the User Guide for recommended browser settings.

---

## Privacy

- **100% local:** No data is ever sent to external servers. All rules live in your browser's local extension storage (`storage.local`).
- **No console leaks:** The extension never prints or alerts your saved words.
- **Zero external dependencies:** Uses only standard Web APIs and native browser extension APIs.

---

## License

Released under the [MIT License](./LICENSE). See [CHANGELOG.md](./CHANGELOG.md) for release notes.
