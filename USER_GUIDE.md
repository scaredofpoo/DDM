# User Guide — DontDoxMe (DDM)

This guide walks through installing, configuring, and safely using **DontDoxMe (DDM) v2.6.1** (Chrome, Edge, Brave & Firefox extension) for live streaming or screen sharing.

---

## Table of Contents

1. [Before You Start](#before-you-start)
2. [Installation](#installation)
3. [Updating Without Losing Your Config](#updating-without-losing-your-config)
4. [Creating Your Word List](#creating-your-word-list)
5. [Importing & Exporting](#importing--exporting)
6. [Toolbar Popup Options](#toolbar-popup-options)
7. [Using the Panic Blur Hotkey](#using-the-panic-blur-hotkey)
8. [Built-in Presets](#built-in-presets)
9. [Per-Site Allowlist](#per-site-allowlist)
10. [Pre-Stream Safety Checklist](#pre-stream-safety-checklist)
11. [Troubleshooting & FAQ](#troubleshooting--faq)

---

## Before You Start

**Always set up and import your word list off-stream.** The OS file picker and your text editor will briefly display filenames and contents while you configure them.

For maximum safety, consider creating a **dedicated streaming browser profile** with:
- Saved addresses, emails, and payment methods **turned off**
- Browser notifications **muted / disabled**
- Bookmarks bar **hidden** (good habit before going live)

---

## Installation

1. Download **[`ddm-extension.zip`](https://github.com/scaredofpoo/DDM/releases/latest/download/ddm-extension.zip)** and unzip it into a **permanent folder** (for example: `Documents/ddm-extension`).
2. Load it into your browser:
   - **Chrome / Edge / Brave:**
     1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
     2. Turn on **Developer mode** (top-right toggle).
     3. Click **Load unpacked** and select your unzipped `ddm-extension` folder.
   - **Firefox (109+):**
     1. Open `about:debugging#/runtime/this-firefox`.
     2. Click **Load Temporary Add-on...** and select `manifest.json` inside your unzipped folder.
     *(Note: Firefox resets temporary add-ons on restart until signed via addons.mozilla.org.)*
3. Pin the **DDM** icon to your browser toolbar so it's always one click away.

---

## Updating Without Losing Your Config

Chrome gives each unpacked extension its own storage ID based on the **folder path**.

To update DDM while keeping your saved word list, presets, and allowlist:
1. Download the new **`ddm-extension.zip`**.
2. Unzip it **over the exact same folder**, replacing the old files.
3. Open `chrome://extensions` and click **Reload (↻)** on **DontDoxMe (DDM)**.

Do **not** click *Remove* or rename/move the folder, or Chrome will treat it as a brand-new extension with empty storage.

---

## Creating Your Word List

You can use either a plain text file (`.txt`) or a JSON file (`.json`).

### Option A: Plain Text (`.txt`) — Easiest

Create a file named `config.txt` (generic name recommended so it doesn't stand out in Recent Files). Put **one word or phrase per line**:

```text
# Lines starting with # are ignored as comments
yourtown
12345
your city name
123 Main St
123 Main Street
Main St
you@example.com
(555) 123-4567
```

### Option B: JSON (`.json`)

```json
[
  "yourtown",
  "12345",
  "your city name",
  "123 Main St",
  "you@example.com"
]
```

### Formatting Tips

- **Case doesn't matter:** `"YourTown"` and `"yourtown"` both match automatically.
- **Include common variations:** Sites format addresses differently (e.g., `"123 Main St"`, `"123 Main Street"`, `"Main St"`, and your zip code separately).
- **Special characters are safe:** Emails (`john.doe+1@gmail.com`), periods (`St. Louis`), and phone punctuation (`+1 (555) 123-4567`) are automatically escaped.
- **Spaces are flexible:** Multi-word phrases automatically match regular spaces, double spaces, `&nbsp;`, and line breaks.
- **Comments are supported:** Lines starting with `#` in `.txt` files are automatically ignored when importing.
- **Custom regex lines (`re:`):** Power users can prefix a line with `re:` to match a pattern (e.g., `re:APT\s*#?\d+`). Invalid regexes are safely skipped without breaking other rules.
- **Watch out for short/common words:** Avoid adding very short strings (like `"12"` or `"St"`) on their own — they could redact unrelated text across every website.

---

## Importing & Exporting

All rules are stored locally inside your browser (`storage.local`) and sync live across **all open tabs**.

### To Import
1. Click the **DDM toolbar icon → Import List**.
2. Select your `config.txt` or `config.json` file.
3. If you already have saved entries, DDM asks whether to **OK = Merge** (keep existing + add new, skipping duplicates) or **Cancel = Replace** the list.
4. The popup displays only the **count of saved entries** — never the words themselves.

### To Export / Back Up
1. Click the **DDM toolbar icon → Export JSON**.
2. Store the downloaded `config.json` somewhere safe (and never commit it to a public repo).

---

## Toolbar Popup Options

| Control | Description |
| :--- | :--- |
| **Saved entries / Injected at** | Shows how many custom entries are saved and confirms injection timing (`loading` = 0ms `document_start`). |
| **Import List / Export JSON** | Import a `.txt`/`.json` word list or download a backup as `config.json`. |
| **Sensitive Field Blur** | Blurs `input[type="email"]`, `type="tel"`, address `autocomplete` fields, and browser-autofilled inputs (`:autofill`) at 0ms without breaking forms. |
| **Use `████` Block Mode** | Switches between literal `[REDACTED]` text and same-length solid block characters (capped at 40 chars). |
| **Auto-Redact IPv4 / Emails / Phones** | Built-in regex presets. **IPv4** starts **ON** by default; **Emails** and **Phones** start **OFF**. |
| **Allowlist \<domain\>** | Skips redaction and blurring on the current site. Reload after allowlisting to restore already-redacted text. |
| **Toggle Panic Blur (Alt+Shift+P)** | Toggles a full-page blur overlay. |

---

## Using the Panic Blur Hotkey

Press **`Alt + Shift + P`** at any time — or click **Toggle Panic Blur** in the DDM popup — to immediately blur the entire webpage viewport. Trigger it again to clear the blur.

Use this whenever something appears that text redaction **cannot** catch — like a Google Map, shipping label PDF, screenshot/image, or unexpected popup.

> **Customizing the hotkey:** Edit `e.altKey && e.shiftKey && e.code === 'KeyP'` near the bottom of `extension/content.js`, then click **Reload (↻)** in `chrome://extensions`.

---

## Built-in Presets

- **Auto-Redact IPv4 (`ON` by default)** — Helps prevent accidental IP leaks on router settings, game server dashboards, or speed tests. May occasionally redact 4-part software version numbers (e.g., `1.2.3.4`).
- **Auto-Redact Emails (`OFF` by default)** — Great to turn **ON** while streaming to catch recovery emails and secondary accounts you forgot to list.
- **Auto-Redact Phones (`OFF` by default)** — Matches formatted phone numbers (with spaces, dots, dashes, or parentheses) while avoiding random 10-digit order IDs.

---

## Per-Site Allowlist

If a trusted site (like a local dev server) looks odd because of `Sensitive Field Blur` or a regex preset:

1. Visit that site.
2. Click the **DDM toolbar icon → Allowlist \<domain\>**.
3. Reload the tab to restore any text that was already replaced.

Allowlisting a parent domain (like `example.com`) also covers subdomains (like `app.example.com`). You can re-enable it from the same button at any time.

---

## Pre-Stream Safety Checklist

- [ ] Open the DDM popup and confirm **`Saved entries`** is `> 0` (or that presets are **ON**).
- [ ] Confirm **no yellow "0 rules active" warning pill** is visible at the bottom-right.
- [ ] Test safely using the **[live test page](https://scaredofpoo.github.io/DDM/examples/test-page.html)** (100% fake data) before opening real accounts on stream.
- [ ] Keep **browser autofill disabled** on your streaming profile (extensions cannot hide native browser autofill dropdowns).
- [ ] Watch out for **URLs / address bar** parameters when clicking links from emails or checkout pages.
- [ ] Keep **`Alt + Shift + P`** (or the **Panic Blur** button) in mind for images, maps, and PDFs.

---

## Troubleshooting & FAQ

### Why do I see a yellow "DDM: 0 rules active" badge?
You haven't imported a word list yet and all built-in regex presets are turned off. Open the DDM toolbar popup to import your `config.txt`/`config.json` or enable a preset, and the badge disappears automatically.

### The extension didn't run on a page!
- Browsers block extensions on internal pages (`chrome://`, `about:`, New Tab, Chrome Web Store, and Mozilla Add-ons).
- Check whether the site is in your **Allowlist**.
- Reload the page once after installing or reloading the extension.

### Can this extension hide my password or autofill dropdown?
- **Password inputs (`type="password"`):** Already masked as dots by the browser, so DDM leaves them alone.
- **Native autofill dropdown popups:** No browser extension can touch these because browsers render them outside the webpage DOM for security. Disable autofill or use a separate streaming browser profile to prevent leaks.
