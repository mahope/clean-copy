# Changelog

## 1.5.5 (2026-12-22)

Versions 1.5.3 and 1.5.4 were used by other Clean Copy builds and are skipped here.

### Fixed

- Right-click and the keyboard shortcut put the result on the clipboard again. The browser blocked the script that did the copying.
- Two copies in quick succession both succeed, also right after the browser has been idle.
- Pro licenses can be activated again. The extension now uses the license service on mahope.tools.
- A license server outage no longer costs you Pro: it keeps working for seven days after the last successful check, and resumes by itself after a longer outage.
- Custom rules apply to the first copy after the browser has been idle.
- The popup shows the keyboard shortcut only for Markdown, which is the mode it runs.

### Added

- Link to buy Clean Copy Pro on the settings page.
- Removing a license also frees the seat for another device.

## Earlier versions

- **1.5.2**: Image-only and fragment links are unwrapped, U+FEFF is stripped everywhere.
- **1.5.1**: Invisible characters U+2060 to U+2064 are stripped.
- **1.5.0** — Paste-and-clean now actually in the popup: paste dirty HTML or messy text, get clean Markdown/plain text back, copied to your clipboard. (Was documented since 1.2.0 but missing from the UI.)
- **1.4.1** — Table column alignment preserved in Markdown output; animated demo GIF.
- **1.3.0** — Full entity decoder (named + numeric HTML entities), table conversion hardening, shared core with Firefox/CLI/Obsidian builds. Download: [v1.3.0 release](https://github.com/mahope/clean-copy/releases/tag/v1.3.0) or the [site](https://mahope.tools/downloads).
- **1.2.2** — Tables → Markdown tables, entity decoding for common cases.
- **1.2.0** — Paste-and-clean popup, options page.
