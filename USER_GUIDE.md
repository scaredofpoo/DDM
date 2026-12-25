# User Guide — DontDoxMe (DDM)

This guide walks through installing, configuring, and safely using **DontDoxMe (DDM) v2.4** for live streaming or screen sharing.

---

## Table of Contents

1. [Before You Start](#before-you-start)
2. [Installation](#installation)
3. [Creating Your Word List](#creating-your-word-list)
4. [Importing & Exporting (Preserving Data Across Updates)](#importing--exporting-preserving-data-across-updates)
5. [Every Menu Option Explained](#every-menu-option-explained)
6. [Using the Panic Blur Hotkey](#using-the-panic-blur-hotkey)
7. [Built-in Presets & When to Use Them](#built-in-presets--when-to-use-them)
8. [Per-Site Allowlist](#per-site-allowlist)
9. [Pre-Stream Safety Checklist](#pre-stream-safety-checklist)
10. [Troubleshooting & FAQ](#troubleshooting--faq)

---

## Before You Start

**Always set up and import your word list off-stream.** The OS file picker and your text editor will briefly display filenames and contents while you configure them.

For maximum safety, consider creating a **dedicated streaming browser profile** with:
- Saved addresses, emails, and payment methods **turned off**
- Browser notifications **muted / disabled**
- Bookmarks bar **hidden** (good habit before going live)

---

## Installation

1. Install **[Tampermonkey](https://www.tampermonkey.net/)** for your browser (Chrome, Edge, Brave, Firefox, etc.).
   - On Chromium browsers (Chrome/Edge/Brave), make sure **Developer Mode** is enabled in `chrome://extensions` if Tampermonkey prompts you to enable userscript execution.
2. Open the Tampermonkey dashboard → click **`+` (Create a new script)**.
3. Delete the placeholder template and paste the entire contents of [`ddm.user.js`](./ddm.user.js).
4. Press **`Ctrl + S`** (or `Cmd + S`) to save.
5. Make sure the script toggle is **Enabled**.

---

## Creating Your Word List

You can use either a plain text file (`.txt`) or a JSON file (`.json`).

### Option A: Plain Text (`.txt`) — Easiest

Create a file named `config.txt` (generic name recommended so it doesn't stand out in Recent Files). Put **one word or phrase per line**:

```text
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

## Importing & Exporting (Preserving Data Across Updates)

Your word list is stored inside **Tampermonkey's extension storage**, completely separate from the script code.

- **Updating the script will NOT wipe your saved words or settings.**
- You do **not** need to enable "Allow access to file URLs" in your browser.
- Every change syncs live to **all open tabs**.

### To Import

1. Open any regular website tab (not `chrome://` or the browser's New Tab page — Tampermonkey cannot run scripts there).
2. Click the **Tampermonkey icon** in your browser toolbar.
3. Click **Import Word List (.json / .txt)**.
4. Select your `config.txt` or `config.json` file.
5. If you already have saved entries, DDM asks whether to **OK = Merge** (keep existing + add new, skipping duplicates) or **Cancel = Replace** the list.
6. You'll see a confirmation pop-up showing only the **number of saved entries** (never the actual text).

### To Export / Back Up

1. Click the **Tampermonkey icon → Export Word List (config.json)**.
2. Store the downloaded `config.json` somewhere safe (and never commit it to a public repo).

---

## Every Menu Option Explained

| Menu Item | Description |
| :--- | :--- |
| **Import Word List (.json / .txt)** | Replaces your saved custom word list with the contents of a local file. |
| **Export Word List (config.json)** | Downloads your current custom word list as a JSON file. |
| **Saved Entries: N** | Shows how many custom entries are currently saved. Safe to click on stream. |
| **Replacement Style: `[REDACTED]` / `████ Blocks`** | Switches between literal `[REDACTED]` text and same-length solid block characters (capped at 40 chars). Block mode reduces page layout jumping. |
| **Sensitive Field Blur: ON / OFF** | When `ON`, automatically blurs `input[type="email"]`, `type="tel"`, address `autocomplete` fields, and browser-autofilled inputs (`:autofill`). Does **not** break login or form submission. |
| **Auto-Redact Emails: ON / OFF** | Built-in regex preset that redacts any email address on any page. |
| **Auto-Redact IPv4: ON / OFF** | Built-in regex preset that redacts IPv4 addresses (e.g., `203.0.113.42`). |
| **Auto-Redact Phones: ON / OFF** | Built-in regex preset that redacts common formatted phone numbers. |
| **Allowlist \<domain\> / Re-enable on \<domain\>** | Skips redaction and blurring on the current site. Reload after allowlisting to restore already-redacted text. |
| **Panic Blur (ON/OFF) [Alt+Shift+P]** | Toggles a full-page blur overlay. Can also be triggered via **`Alt + Shift + P`**. |
| **Run Self-Check** | Opens a stream-safe status summary (rule count, active presets, allowlist state, observer status — never prints saved words). |

---

## Using the Panic Blur Hotkey

Press **`Alt + Shift + P`** at any time — or click **Panic Blur** in the Tampermonkey menu — to immediately blur the entire webpage viewport. Trigger it again to clear the blur.

Use this whenever something appears that text redaction **cannot** catch — like a Google Map, shipping label PDF, screenshot/image, or unexpected popup.

> **Customizing the hotkey:** `Alt + Shift + P` avoids common browser shortcuts like `Ctrl + Shift + B` (bookmarks bar). If you prefer another key combination, change the `e.altKey && e.shiftKey && e.code === 'KeyP'` check near the bottom of `ddm.user.js`.

---

## Built-in Presets & When to Use Them

**Auto-Redact IPv4** starts **ON** by default to help prevent accidental IP leaks on stream; **Emails** and **Phones** start **OFF** so they don't unexpectedly alter normal browsing on first install:

- **Auto-Redact Emails** — Great to leave **ON** while streaming. Catches recovery emails and secondary accounts you forgot to list.
- **Auto-Redact IPv4** — Great when opening router settings, game server dashboards, or speed tests. May occasionally redact 4-part software version numbers (e.g., `1.2.3.4`).
- **Auto-Redact Phones** — Matches formatted phone numbers (with spaces, dots, dashes, or parentheses) while avoiding random 10-digit order IDs.

---

## Per-Site Allowlist

If a trusted site (like a local dev server) looks odd because of `Sensitive Field Blur` or a regex preset:

1. Visit that site.
2. Click the **Tampermonkey icon → Allowlist \<domain\>**.
3. Reload the tab to restore any text that was already replaced.

Allowlisting a parent domain (like `example.com`) also covers subdomains (like `app.example.com`). You can re-enable it from the same menu item at any time.

---

## Pre-Stream Safety Checklist

- [ ] Verify the Tampermonkey menu shows **`Saved Entries: N`** (with `N > 0`) or that presets are **ON**.
- [ ] Confirm **no yellow "0 rules active" warning pill** is visible at the bottom-right.
- [ ] Test safely using the **[live test page](https://scaredofpoo.github.io/DDM/examples/test-page.html)** (or local [`examples/test-page.html`](./examples/test-page.html)) before opening real accounts on stream.
- [ ] Keep **browser autofill disabled** on your streaming profile (scripts cannot hide native browser autofill dropdowns).
- [ ] Watch out for **URLs / address bar** parameters when clicking links from emails or checkout pages.
- [ ] Keep **`Alt + Shift + P`** (or the **Panic Blur** menu item) in mind for images, maps, and PDFs.

---

## Troubleshooting & FAQ

### Why do I see a yellow "DDM: 0 rules active" badge?
You haven't imported a word list yet and all built-in regex presets are turned off. Import your `config.txt`/`config.json` or enable a preset from the Tampermonkey menu, and the badge disappears automatically.

### The script didn't run on a page!
- Tampermonkey cannot run on internal browser pages (`chrome://`, `about:`, New Tab, or the Chrome Web Store).
- Check whether the site is in your **Allowlist**.
- Reload the page once after installing the script for the first time.

### A site updated a field via JavaScript and it flashed or wasn't blurred!
- Open the field or click into it — the script re-checks inputs on `DOMContentLoaded`, `load`, `input`, `change`, and `focusin`.
- If the field is a standard email/tel/address field, make sure **Sensitive Field Blur** is **ON**.

### Why didn't the menu update on older userscript managers?
If you use a manager other than Tampermonkey that doesn't support `GM_unregisterMenuCommand`, the menu labels may not refresh until you reload the tab. The underlying settings still save and apply immediately.

### Can this script hide my password or autofill dropdown?
- **Password inputs (`type="password"`):** Already masked as dots by the browser, so the script leaves them alone.
- **Native autofill dropdown popups:** No userscript or extension can touch these because browsers render them outside the webpage DOM for security. Disable autofill or use a separate streaming browser profile to prevent leaks.
