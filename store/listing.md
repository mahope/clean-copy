# Chrome Web Store listing

Everything to paste into the [developer dashboard](https://chrome.google.com/webstore/devconsole).
The texts describe version 1.5.5.

## Before you submit

Do these in order. The reviewer and the first buyers follow the links in the listing.

1. **Payment Link active.** Open the buy link from the extension's settings page and check that Stripe shows the checkout for Clean Copy Pro at $19/year.
2. **https://cleancopy.tools/ reopened.** It is the homepage URL below. On 2026-12-22 it still said "Clean Copy Pro is no longer sold", which contradicts this listing. The site is in the hermes-passiv repo.
3. **Privacy policy updated** with [`privacy-additions.html`](privacy-additions.html), see [Privacy policy URL](#privacy-policy-url).
4. Build the zip with `tools/build_zip.sh`, then upload and submit it.

When the item is live, replace the text on cleancopy.tools that says the extension is not in the Chrome Web Store.

## Store listing tab

| Field | Value |
|---|---|
| Name | Clean Copy (from `manifest.json`) |
| Summary | From `_locales/*/messages.json`, limit 132 characters |
| Category | Tools |
| Languages | English (default), Danish |
| Homepage URL | https://cleancopy.tools/ |
| Support URL | https://github.com/mahope/clean-copy/issues |
| Store icon | `assets/icon-128.png` |
| Screenshots (1280x800) | `assets/screenshot-1-markdown.png`, `-2-popup.png`, `-3-paste.png`, `-4-pro-rules.png` |
| Small promo tile (440x280) | `assets/promo-small-440x280.png` |
| Mature content | No |

### Summary, English

Copy text from any web page as clean Markdown or plain text. Right-click, copy, and paste without the messy formatting.

### Summary, Danish

Kopiér tekst fra enhver webside som ren Markdown eller ren tekst. Højreklik, kopiér, og indsæt uden rodet formatering.

### Description, English

```text
Clean Copy copies the text you select on a web page and leaves the mess behind.

Select some text, right-click and choose:

• Copy as Markdown: headings, bold, italics, links, lists, tables, quotes and code blocks become proper Markdown.
• Copy as Clean Text: plain text without styling, smart quotes or stray spaces.

You can also press Ctrl+Shift+C (Cmd+Shift+C on Mac) to copy as Markdown, or open the popup.

ALREADY COPIED SOMETHING MESSY?
Paste HTML or untidy text into the popup. Clean Copy cleans it and puts the result on your clipboard.

GOOD FOR
• Notes in Obsidian, Notion or any other editor that reads Markdown
• Documentation, README files and issues
• Emails and documents where the web page's fonts and colours should not come along

PRIVATE BY DESIGN
The text is converted on your own computer and is never uploaded. There is no account, no analytics and no tracking. Clean Copy only reads a page when you ask it to.

FREE AND PRO
Every copy and paste feature above is free, with no limit on length.
Clean Copy Pro ($19 per year, 5 devices) adds your own cleanup rules: find and replace, with or without regular expressions, applied to every copy. Pro is bought on an external Stripe checkout page and activated with a license key.

If you use Pro, the extension sends your license key, a random device ID and the product name to our license service on mahope.tools to check the license. The free version sends nothing.

Clean Copy is open source: https://github.com/mahope/clean-copy
Made by Mahope, Denmark (CVR 39413892).
```

### Description, Danish

```text
Clean Copy kopierer den tekst, du markerer på en webside, og lader rodet blive tilbage.

Markér noget tekst, højreklik, og vælg:

• Copy as Markdown: overskrifter, fed, kursiv, links, lister, tabeller, citater og kodeblokke bliver til korrekt Markdown.
• Copy as Clean Text: ren tekst uden formatering, krøllede anførselstegn og overflødige mellemrum.

Du kan også trykke Ctrl+Shift+C (Cmd+Shift+C på Mac) for at kopiere som Markdown, eller åbne popup-vinduet.

HAR DU ALLEREDE KOPIERET NOGET RODET?
Indsæt HTML eller rodet tekst i popup-vinduet. Clean Copy renser det og lægger resultatet i udklipsholderen.

GOD TIL
• Noter i Obsidian, Notion og andre programmer, der læser Markdown
• Dokumentation, README-filer og issues
• Mails og dokumenter, hvor websidens skrifttyper og farver ikke skal følge med

DIN TEKST BLIVER HOS DIG
Teksten omdannes på din egen computer og bliver aldrig uploadet. Der er ingen konto, ingen statistik og ingen sporing. Clean Copy læser kun en side, når du beder om det.

GRATIS OG PRO
Alle kopierings- og indsætningsfunktioner ovenfor er gratis, uden grænse for længden.
Clean Copy Pro (19 USD om året, 5 enheder) tilføjer dine egne renseregler: søg og erstat, med eller uden regulære udtryk, ved hver kopiering. Pro købes på en ekstern betalingsside hos Stripe og aktiveres med en licensnøgle.

Bruger du Pro, sender udvidelsen din licensnøgle, et tilfældigt enheds-id og produktnavnet til vores licenstjeneste på mahope.tools for at kontrollere licensen. Gratisudgaven sender ingenting.

Udvidelsens menuer er på engelsk.

Clean Copy er open source: https://github.com/mahope/clean-copy
Lavet af Mahope, Danmark (CVR 39413892).
```

## Privacy practices tab

### Single purpose

Clean Copy converts text that the user selects on a web page, or pastes into the popup, to clean Markdown or plain text and puts the result on the clipboard.

### Permission justifications

| Permission | Justification |
|---|---|
| `activeTab` | Reads the user's current selection in the active tab, only after the user clicks the context menu item, presses the shortcut or clicks the popup button. It avoids asking for access to all websites. |
| `scripting` | Runs a small function bundled with the extension in the active tab. It reads the selected text and HTML, and shows a short "Copied" message on the page. |
| `clipboardWrite` | Writes the converted text to the clipboard. This is the result the user asked for. The extension never reads the clipboard. |
| `contextMenus` | Adds the two right-click items "Copy as Clean Text" and "Copy as Markdown" for selected text. |
| `offscreen` | A service worker has no access to the clipboard. An offscreen document (reason: CLIPBOARD) writes the text after a right-click or the shortcut. |
| `storage` | Saves the chosen mode, custom cleanup rules, license key, license status and a random device ID locally on the device. |

There are no host permissions.

### Remote code

No, I am not using remote code. All scripts are in the package. The license service returns JSON data only.

### Data usage

What the extension sends, and only if the user has entered a Pro license key:

| Data | Where | When | Why |
|---|---|---|---|
| License key | `https://mahope.tools/api/license/activate`, `validate`, `deactivate` | On activation and removal, when the settings page opens, and otherwise when the extension starts working and the last successful check is more than a day old | Check that the license is valid |
| Random device ID (a UUID made by the extension, not derived from hardware) | Same | Same | Enforce the 5-device limit |
| Product name `clean-copy-pro` | Same | Same | A license key is valid for one product |

Tick these types:

- **Personally identifiable information**: the random device ID is a persistent identifier tied to a license.
- **Authentication information**: the license key unlocks the paid feature.

Leave the rest unticked. Selected and pasted text (website content) is processed on the device only and is never sent.

Tick all three certifications. They are true for this version:

- Data is not sold or transferred to third parties outside the approved use cases.
- Data is not used or transferred for purposes unrelated to the single purpose.
- Data is not used or transferred to determine creditworthiness or for lending.

### Privacy policy URL

https://mahope.tools/privacy/

Checked 2026-12-22: the page is live, names the Chrome extension, says that copied text is not uploaded, and describes the license key and device identifier. It lacks two things: the company details with CVR, and the Limited Use statement Google asks for. Both are ready in [`privacy-additions.html`](privacy-additions.html). Add them before submitting.

## Distribution tab

- Visibility: Public, all regions.
- Payments: declare that the item contains in-app purchases (Pro, sold outside the store).

## Notes for the reviewer

```text
All free features work without an account or key: select text on any page, right-click and choose "Copy as Markdown".
Custom cleanup rules on the options page require a Clean Copy Pro license key. The extension contacts https://mahope.tools only when a key has been entered.
```

If the reviewer should be able to test Pro, add a test license key here in the dashboard. Do not commit it.
