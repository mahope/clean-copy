# Clean Copy

Copy any selected text as **clean, formatted Markdown** — right from your browser's right-click menu. No more messy pastes with broken styling, inline CSS junk, or lost formatting.

![Version](https://img.shields.io/badge/version-1.5.5-blue) ![Chrome](https://img.shields.io/badge/Chrome%20%7C%20Firefox-MV3-green) ![License](https://img.shields.io/badge/license-MIT-lightgrey)

## What it does

Select text on any webpage → right-click → **Clean Copy**:

- Converts headings, bold, italic, links, lists (nested too), code blocks, blockquotes and tables to proper Markdown
- Strips ads, scripts, hidden elements and inline styling
- Unescapes HTML entities so `&amp;` becomes `&`
- Copies straight to your clipboard as clean Markdown

Keyboard shortcut: <kbd>Ctrl+Shift+C</kbd> (Windows/Linux) / <kbd>Cmd+Shift+C</kbd> (Mac)

The popup also lets you paste-and-clean: drop in dirty HTML or messy text and get clean Markdown out.

## Install (from source, ~30 seconds)

No build step. No dependencies. Plain JavaScript. Also available for **Firefox** ([repo](https://github.com/mahope/clean-copy-firefox)), as an [Obsidian plugin](https://github.com/mahope/clean-copy-obsidian), and as a [CLI](https://github.com/mahope/clean-copy-cli) (`brew install mahope/tap/clean-copy` or `npx @mahope/clean-copy`).

1. Download or clone this repository:
   ```bash
   git clone https://github.com/mahope/clean-copy.git
   ```
2. Open Chrome and go to `chrome://extensions`
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select the cloned folder
5. Done — select some text, right-click, choose **Clean Copy**

## Privacy

Clean Copy does exactly one thing on the page you're looking at, when you ask it to. There is:

- **No analytics, no tracking, no telemetry**
- **Nothing you copy leaves your browser**, and the free version makes no network requests at all
- One exception for Pro: if you enter a license key, the extension sends the key, a random device ID and the product name to `https://mahope.tools/api/license/` when you activate or remove the license, when you open the settings page, and otherwise when the extension starts working and the last successful check is more than a day old
- No background content scripts running on every page (uses `activeTab` only)

Permissions explained: `activeTab` + `scripting` (read selection when you click), `clipboardWrite` (copy result), `contextMenus` (the right-click item), `offscreen` (reach the clipboard after a right-click), `storage` (your mode, rules and license, on this device only).

Privacy policy: https://mahope.tools/privacy/

## Clean Copy Pro

Pro ($19/year, 5 devices) adds custom cleanup rules that run on every copy. Buy and activate it from the extension's settings page. If the license server cannot be reached, Pro keeps working for seven days after the last successful check, and resumes by itself afterwards.

## Running tests

```bash
node tools/test_clean_copy.js   # conversion
node tools/test_license.js      # license handling, no network
node tools/e2e_chrome.js        # real Chrome, license API mocked
```

Tests cover text cleaning, HTML→Markdown conversion (headings, nested lists, code blocks, entities) and edge cases.

## Publishing (maintainers)

Releases are published to the Chrome Web Store automatically by
[`.github/workflows/publish-chrome.yml`](.github/workflows/publish-chrome.yml)
when a `vX.Y.Z` tag is pushed. The tag must equal the `version` in `manifest.json`.

```bash
# bump "version" in manifest.json, commit, then:
git tag vX.Y.Z && git push origin main vX.Y.Z
```

`tools/build_zip.sh` builds the upload to `dist/`. Listing texts, privacy answers and images are in
[`store/`](store/listing.md); `node tools/make_store_assets.js` renders the images from the real UI.

**The first upload must be done manually** in the
[Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole)
(one-time $5 registration fee). The API can only update an existing listing.

One-time setup of the four repository secrets (Settings -> Secrets and variables -> Actions):

| Secret | Where it comes from |
|---|---|
| `CWS_EXTENSION_ID` | The 32-character ID shown in the dashboard after the first manual upload |
| `CWS_CLIENT_ID` | Google Cloud Console -> APIs & Services -> Credentials -> OAuth client ID (type: Desktop app). Enable the "Chrome Web Store API" in the same project first |
| `CWS_CLIENT_SECRET` | Same OAuth client |
| `CWS_REFRESH_TOKEN` | Run `npx chrome-webstore-upload-cli@4 auth --client-id ... --client-secret ...` locally and follow the browser prompt; it prints the refresh token |

The step-by-step guide is at https://github.com/fregante/chrome-webstore-upload-keys.
Tokens are only needed once; the refresh token does not expire unless revoked.

## Links

- Landing page & download: https://cleancopy.tools/

## License

MIT

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Author

Built by Mads Holst Jensen — developer and technical partner for small businesses, Odense, Denmark. https://mahoje.dk
