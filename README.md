[English](README.md) · [日本語](README.ja.md) · [中文](README.zh-CN.md)

# Leaflight

A local-first English/Japanese fiction reader, story studio and writing practice tool.

[Desktop 0.14.0](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.14.0) · [Android preview.13](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13) · [Web](https://jayson-sheyue.github.io/Leaflight/)

## New in 0.14.0 · Reading notebook & PDF

Select a passage to highlight or comment, save words and sentences, or keep a book/chapter note. Find everything in **Book notebook** and export a **reading PDF** (full prose and chapter-end comments) or a **notebook PDF** (review material with current filters). Available on desktop and Android; no model key is needed.

<img src="docs/assets/current/en/notebook-tour.gif" alt="Highlights and selection tools · Vocabulary, sentences and book notes" width="100%" />

Real desktop 0.14.0 UI states in English; Android still from preview.13. Rose theme, synthetic books/notes, no model requests. PDF images show actual app exports.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/notebook-highlight.webp" alt="Highlights and selection tools" /><p>Highlights and selection tools</p></td>
    <td width="50%"><img src="docs/assets/current/en/notebook-collections.webp" alt="Vocabulary, sentences and book notes" /><p>Vocabulary, sentences and book notes</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/notebook-android.webp" alt="Android book notebook" /><p>Android book notebook</p></td>
    <td width="50%"><img src="docs/assets/current/en/notebook-pdf.webp" alt="Reading PDF (left) and notebook PDF (right)" /><p>Reading PDF (left) and notebook PDF (right)</p></td>
  </tr>
</table>

## Current interface

<img src="docs/assets/current/en/desktop-tour.gif" alt="Desktop navigation and page turning — English UI" width="100%" />

Overview media captured from desktop 0.13.1 on macOS and Android preview.12; the current notebook captures appear above. Captures use synthetic data, with the app interface set to English. Stories keep their English/Japanese text. Books, reviews and task history are synthetic examples; no live model request was made for these captures.

**Rose** is now the first-run default on desktop 0.14.0, Android preview.13 and Web. Existing saved theme choices are retained. The main visuals use Rose, with Night as a dark-theme comparison.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/desktop-library.webp" alt="Story library · Rose theme" /><p>Story library · Rose theme</p></td>
    <td width="50%"><img src="docs/assets/current/en/desktop-night.webp" alt="Story library · night theme" /><p>Story library · night theme</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/desktop-reader.webp" alt="English reading and paper texture" /><p>English reading and paper texture</p></td>
    <td width="50%"><img src="docs/assets/current/en/desktop-japanese.webp" alt="Japanese reading with furigana" /><p>Japanese reading with furigana</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/desktop-ai-settings.webp" alt="Four official AI services and editable models" /><p>Four official AI services and editable models</p></td>
    <td width="50%"><img src="docs/assets/current/en/desktop-inbox.webp" alt="Inbox · progress, errors and manual continuation" /><p>Inbox · progress, errors and manual continuation</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/desktop-writing.webp" alt="Writing desk and localized feedback" /><p>Writing desk and localized feedback</p></td>
    <td width="50%"><img src="docs/assets/current/en/desktop-science.webp" alt="Curated science notebook" /><p>Curated science notebook</p></td>
  </tr>
</table>

<details>
<summary>Story creation and theme settings</summary>

<img src="docs/assets/current/en/desktop-create.webp" alt="Preview-first story setup" width="100%" />

<img src="docs/assets/current/en/desktop-theme-settings.webp" alt="All ten themes, with separate structural and action colors" width="100%" />

</details>

### Android reading and AI settings

<img src="docs/assets/current/en/android-tour.gif" alt="Android navigation and real page turning — English UI" width="380" />

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/android-library.webp" alt="Android library" /><p>Android library</p></td>
    <td width="50%"><img src="docs/assets/current/en/android-ai-settings.webp" alt="Android AI settings" /><p>Android AI settings</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/en/android-japanese.webp" alt="Japanese ruby and paper material" /><p>Japanese ruby and paper material</p></td>
    <td width="50%"><img src="docs/assets/current/en/android-night.webp" alt="Night reading" /><p>Night reading</p></td>
  </tr>
</table>


## What you can do

- **Read locally.** Import TXT/EPUB novels, adjust font, spacing and width, choose paged or scrolling mode, bookmark passages and resume your place. Eight animated page effects plus an off option; press-and-drag or long-press to select text without turning pages.
- **Create level-targeted stories.** English CEFR A2–C1 or Japanese JLPT N5–N1, with your topic, genre and chapter length. Preview and outline first, then save chapters individually or in a sequential batch. These are learning targets, not certified proficiency ratings.
- **Choose your official AI service.** Google AI Studio, Vertex AI Express, DeepSeek or OpenAI. Each keeps its own encrypted key and editable model ID. Connection testing uses the unsaved form; running tasks retain their submitted configuration, while explicit retries use current saved settings.
- **Complete Japanese readings.** Every level requests furigana for all kanji in the preview and chapter titles/prose. Missing readings trigger at most one additional, potentially billable request. Incomplete completion preserves the prose with a notice. Repair existing passages without rewriting them; a complete coverage check does not guarantee correct pronunciation.
- **Practice writing on desktop.** Independent English/Japanese drafts, local autosave, task materials and qualitative feedback on grammar, vocabulary, logic and fluency. Reviews include optional expression improvements and a complete reference revision; save it as a new draft to retain your original.
- **Connect science and fiction.** Desktop provides 24 curated science units, bilingual story presets, local reference notes and science-writing exercises. Reference material stays separate from generated fiction; it does not certify the story's factual accuracy.
- **Borrow and share.** The community pool needs no model key to read. Borrowed works remain readable offline. Sharing prepares a ZIP for explicit submission to GitHub; backups and sharing packages exclude API keys.

### Reading notebook on desktop and Android

Select text in an archived chapter to highlight, comment, or save vocabulary and sentences. **Book notebook** also supports book/chapter notes, search, type/tag/chapter/current starting-page filters, grouping, and navigation back to the source. Screen page numbers change with window size and typography; source ranges remain stable.

Export a **reading PDF** with the full text, highlights and numbered chapter notes, or a **notebook PDF** for review. Exporting from the notebook applies its current filters and grouping. Japanese furigana is optional. PDFs have independent white-paper pagination and visible, flattened notes rather than editable PDF annotation objects.

Notes stay local, are included in desktop JSON backups and the book trash, and are excluded from public story packages. Available in desktop 0.14.0 and Android preview.13. Android uses the system Save-as-PDF dialog and can import annotations from desktop backups. Existing Android annotations remain authoritative; notes are not automatically merged or synced between platforms. Desktop restore rules for existing book IDs are unchanged. See the [acceptance guide](docs/reading-notebook.md) and [Android preview guide](docs/android-notebook-local.md).

## Platform scope

| Capability | macOS / Windows 0.14.0 | Android preview.13 | Web / iPhone / iPad |
| --- | --- | --- | --- |
| Local reading, themes, ruby and bookmarks | Yes | Yes | Browser storage |
| Official four-service story generation | Yes | Yes | No model keys or API generation |
| Automatic / manual reading completion | Yes | Yes | Display existing readings |
| Paper grain, gradients and theme accents | Yes | Yes, mobile layout | Shared reading appearance |
| Writing desk, AI review and science notebook | Yes | Not ported | Native desktop recommended |
| Highlights, vocabulary/sentences and book notes | Yes | Yes | Browser storage |
| Reading / notebook PDF | Yes | System Save as PDF | Not available |
| Cross-device automatic sync / OTA | No | No | No |

The desktop screenshots above are from macOS. The Windows x64 installer shares the desktop source but has not been launched on Windows in this environment. Android captures use a dedicated Android 16 ARM64 emulator, not a physical tablet.

## Install and start

- **macOS:** [Leaflight 0.14.0](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.14.0), Apple Silicon DMG; declared minimum macOS 12. Ad-hoc signed, without Developer ID or Apple notarization. See [macOS installation](docs/macos-installation.md).
- **Windows:** the same release contains an unsigned x64 NSIS installer. See [Windows installation](docs/windows-installation.md); do not disable system protection to install it.
- **Android:** [preview.13 APK](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13), versionCode 19, Android 10+ (API 29), target 36. Debug-signed preview; newer Android System WebView required. Export a reader backup, then install over preview.10 or local acceptance builds. **Do not uninstall first.** See [Android setup](android-reader/README.md).
- **iPhone / iPad:** use the [web preview](https://jayson-sheyue.github.io/Leaflight/); no iOS installer. Browser storage is smaller than native storage, so prefer native apps for long novels.

No key is required for imported books, the offline sample or downloaded community stories. Start with **Import TXT / EPUB** (Android: **Import TXT / EPUB / backup**) or the offline sample.

Full-window/full-screen reading hides the standing controls. Tap the page to briefly show Inbox and Exit; Esc or Android Back restores the previous layout. In paged mode, swipe, use the page buttons or arrow keys to turn; hold and drag to select text. Reduced motion turns the page without animation.

## Configure AI and readings

Desktop: **System settings → AI service**. Android: **Create story → AI settings**. Select the service that issued your key, enter its key and supported model ID, test if desired, then save. The test may incur a small API charge and does not save the form. A suggested model can be replaced manually; the account determines availability. Custom compatible URLs are not supported.

Generation sends the relevant story text directly to the selected official service. Keys are protected by the OS credential facility / Android Keystore and excluded from backups. There is no automatic provider fallback or automatic paid retry. Changing or clearing settings does not change already submitted task snapshots.

Japanese generation can add one reading request per preview or chapter. For older content, use the desktop reader's **Complete readings for this passage**, or Android **Contents & bookmarks → Complete this chapter's readings**. The repair button appears only when readings are missing. Each manual repair may be billed; failed completion retains valid prose.

[Step-by-step guide](docs/user-guide.en.md) · [API contracts and official references](docs/api-references.md) · [Community pool](docs/community-pool.md)

## Limits, privacy and backups

| Input or operation | Limit |
| --- | --- |
| Local imported book | 5,000 chapters/parts; 32 million text characters |
| TXT / EPUB file | 50 MiB |
| EPUB expanded resources | 128 MiB total; 64 MiB text; 20,000 entries |
| JSON backup | 128 MiB |
| AI-generated series | 100 planned chapters |
| Community story | 100 chapters; ZIP 25 MiB; expanded JSON 30 MiB |

Reading, generation and sharing limits differ. Import preserves text and available ruby, not original page design, images, fonts or complex interactive content. Encrypted EPUBs are unsupported. See [long-book import](docs/long-book-import.md).

Desktop backups include novels, writing drafts/reviews, bookmarks and progress. Android imports the novels and exports a reader backup; that is not a desktop full-library backup. Backups exclude API keys and are not encrypted by default. Progress does not sync automatically. Before updating, save drafts and wait for jobs, export a backup, quit and replace the app at its existing location. Updates are manual; there is no OTA.

## Build, checks and release records

```sh
npm ci
npm test
node --test android-reader/tests/*.test.cjs
npm run build
npm start
```

Use Node.js 22+. For an isolated desktop acceptance profile, run `npm run start:preview`; normal `npm start` uses the normal profile. Mac packaging: `npm run package:dmg`; Windows: `npm run package:win`. Android needs JDK 21, SDK platform 36 and build-tools 36.1.0: `JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs`.

[Desktop 0.14.0](docs/releases/v0.14.0.md) · [Android preview.13](docs/releases/android-v0.3.0-preview.13.md) · [Capture provenance and reproduction](docs/visual-assets.md)

Automated model checks use controlled responses. Release notes identify actual source commits, hashes and upgrade checks; they do not imply physical-tablet, minimum-OS or clean-machine validation. Documentation-only updates do not rebuild client installers.

License: [MIT](LICENSE).
