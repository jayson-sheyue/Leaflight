[English](README.md) · [日本語](README.ja.md) · [中文](README.zh-CN.md)

**Android 0.3.0-preview.11:** four official AI services with separate encrypted keys and models, unsaved connection testing, N5–N1 automatic/manual reading completion, and desktop-style paper grain, gradients and theme accents. See [release scope and verification](docs/releases/android-v0.3.0-preview.11.md). Desktop remains 0.13.0.

# Leaflight

A local-first English and Japanese fiction reader, AI story studio, and writing practice tool.

[Mac v0.13.0](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.13.0) · [Android 0.3.0-preview.11](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.11) · [Web reading preview](https://jayson-sheyue.github.io/Leaflight/)

## Read and learn

- Read imported TXT/EPUB novels offline, with themes, fonts, spacing, page effects, bookmarks, and saved reading positions. In paged mode, a horizontal touch swipe, two-finger trackpad scroll, the page buttons, or the arrow keys turn one page and play the selected effect; press and drag with a mouse or trackpad, or long-press and drag on a touchscreen, to select strings for copy and paste. Reduced motion still turns the page without the effect. On Mac, Windows, and the web preview, **full window** hides the sidebar, page header, and system menu bar for the reader, editor, or review. Landscape and portrait stay clear of standing buttons; tap the page and Inbox and Exit appear briefly at the top right. Esc restores the layout without moving the current text.
- Local imported books support **up to 5,000 chapters or reading parts**. Ordinary HTML/XHTML doctypes and common named entities are supported. Oversized chapters are split at paragraph or word boundaries, preserving the text and order.
- Generate English or Japanese fiction at a chosen learning level, genre, and length with your own model API key. Preview first, then archive chapters individually or in a batch; progress and results appear in the inbox.
- Practice independent writing on Mac, with English/Japanese prompts and AI feedback on grammar, vocabulary, logic, fluency, and optional expression polish. Science writing topics cover objective knowledge; story-generation themes can retain fiction and fantasy.
- New desktop reviews produce a complete reference revision combining corrections and expression polish, improving natural phrasing, flow and concision. When feedback flags an exceeded exercise length range, the reference is shortened accordingly, preserving the core meaning and facts without inventing content. Save it as a new draft to keep the original intact; review again to update an older reference.
- Borrow community stories without a model key, or export your own work and backups. Interface languages: English, Japanese, Chinese.

## Install and start

**Mac:** download `Leaflight-0.13.0-arm64.dmg` from the [v0.13.0 release](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.13.0), open it, and drag Leaflight to Applications. Apple Silicon only; declared minimum macOS 12. The app is ad-hoc signed, without Apple Developer ID/notarization, so Gatekeeper may block a downloaded copy. Read the [installation instructions](docs/macos-installation.md). Full-window reading and writing hides the standing controls: tap the page and Inbox and Exit appear briefly at the top right. No Intel or Linux installer is provided.

**Windows:** download `Leaflight-0.13.0-win-x64-setup.exe` from the [v0.13.0 release](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.13.0). It is an unsigned 64-bit NSIS setup, so Windows may refuse to run it; do not turn off system protection to open it. You can choose a folder. Books stay in `%APPDATA%\novel-reading`. Writing practice and full-window mode match the Mac app. The file is built on GitHub Actions and was not launched on Windows. See [Windows installation](docs/windows-installation.md).

**Android:** download `Leaflight-Reader-0.3.0-preview.11-debug.apk` from the [Android preview release](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.11). Declared minimum Android 10 (API 29), target 36. This is a debug-signed preview. Update by installing over the existing app; uninstalling first removes its local data. Full-screen reading hides the page header, page controls, status bar, and navigation bar. The page stays clear; tap it to briefly show Inbox and Exit at the top right. Back leaves full screen first. See [Android setup and scope](android-reader/README.md). Android has reading, story generation, and the community pool; Mac/Windows writing review and difficulty calibration are not included.

**iPhone and iPad:** open the [web preview](https://jayson-sheyue.github.io/Leaflight/). There is no iOS installer. Full window hides the sidebar and page header in both orientations, without standing buttons. Tap the page and Inbox and Exit appear briefly at the top right. Reading stays in the browser, which stores less than the Mac, Windows, and Android apps.

No API key is needed for local reading, offline samples, or browsing downloaded stories. On the library page, choose **Import TXT / EPUB** (Android: **Import TXT / EPUB / backup**) and select your file. Open the imported book, choose a chapter, and adjust typography or add bookmarks. Import creates a new local copy and leaves the original file unchanged.

## Long-book limits and backups

| Input or operation | Limit |
| --- | --- |
| Local imported book | 5,000 chapters/parts; 32 million text characters |
| TXT or EPUB file | 50 MiB |
| EPUB archive | 128 MiB total expanded resources; 64 MiB text resources; 20,000 entries |
| JSON library/reader backup | 128 MiB |
| AI-generated series | 100 planned chapters |
| Community-pool story | 100 chapters; ZIP 25 MiB; expanded JSON 30 MiB |

Reading limits are separate from AI-generation and public-sharing limits. The importer keeps text and available Japanese ruby readings; original page layout, images, fonts, and complex interactive content are not preserved. Encrypted resources and custom entity declarations are unsupported. Specific import errors identify invalid structure, size, chapter count, encryption, or encoding. Files beyond these limits should be split into volumes. See [long-book import and verification](docs/long-book-import.md).

Mac and Windows settings export a full library backup including books, writing drafts/reviews, bookmarks, and progress, without API keys. Android imports those novels and can export a reader backup; reader backups restore on Android and are not desktop full-library backups. Progress does not sync automatically between devices. Keep backups before updating; wait for background jobs to finish, quit, and replace the app in the same location. Updates are manual; no OTA is provided.

## Configure AI generation

**Desktop 0.13.0:** desktop settings now support **Google AI Studio / Vertex AI Express / DeepSeek / OpenAI**. Choose the service that issued your key, enter its API key and model ID, then save. Each service has a separate encrypted key and model; old Gemini settings migrate only to their original service. Suggested models can be edited manually. Test connection makes one small, potentially billable JSON request using the current form without saving it. Android preview.11 supports the same four services with native Keystore protection.

Generation and review send relevant text directly to the selected official provider and may incur API charges. Keys are excluded from backups. Running and queued tasks keep their submitted configuration; explicit retries use the current saved settings, shown beside the action. There is no automatic service/model fallback or automatic paid retry. Custom compatible endpoints are not supported in this first version. See [API configuration, limits, official references and local verification](docs/api-references.md). Automated checks use controlled provider responses. The user verified the DeepSeek pipeline in the local preview; this does not establish other accounts’ availability or general model quality.

The web preview uses browser storage and does not call model APIs or collect new model keys. Browser storage capacity is smaller than native storage; use a Mac, Windows, or Android app for long novels. iPhone and iPad use this web preview. Downloaded/imported text can be read offline; syncing the pool, submitting stories, and generating content need the corresponding network services. See [community-pool usage](docs/community-pool.md).

For local acceptance, run `npm run start:preview`. It opens a clearly marked preview with a separate library in the system application-data directory (`Leaflight Local Preview`), leaving the installed app’s library and credentials untouched. Enter test credentials in that window; normal `npm start` uses the normal profile.

Desktop 0.13.0: Japanese N5–N1 now all request readings for every kanji in previews and chapter titles/prose. Missing readings can trigger one additional, potentially billable request per preview, chapter or comparison. Failed completion keeps the prose and shows a notice; use **Complete readings for this passage** in the reader to repair existing works without regenerating them. Reading coverage is checked, but pronunciation accuracy is not guaranteed. See [annotation scope and tests](docs/api-references.md).

Desktop 0.13.0 uses editorial color blocks, separate structural and action accents, compact reading controls, and an opaque floating Inbox that leaves the reading layout unchanged. All ten theme IDs are preserved. Reading and writing paper show theme gradients, fine grain, and horizontal paper texture; high-contrast mode removes decoration. Mac and Windows 0.13.0 include these changes; the hosted preview shares the visual update. Android 0.3.0-preview.11 includes the paper materials and four-service generation while retaining its mobile layout. [Local verification](docs/api-references.md).

## Build and verify

Use Node.js 22+ and npm:

```sh
npm ci
npm test
node --test android-reader/tests/*.test.cjs
npm run build
npm start
```

Mac packaging runs on macOS: `npm run package:dmg`. Windows packaging: `npm run package:win` (NSIS x64; on macOS, Node must be able to download the Windows Electron binary). Android uses JDK 21, Android SDK platform 36, and build-tools 36.1.0: `JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs`. See the [Android build guide](android-reader/README.md). The GitHub Actions workflow [Installers](.github/workflows/installers.yml) can build the Windows setup when run manually.

The focused regression commands and platform boundaries are documented in [long-book import](docs/long-book-import.md). Release attachments identify the actual source commit, installer hashes, and verification scope. Physical Pad, minimum-system, and clean-machine results are not implied by browser tests or a successful build. No copyrighted novel is included in the test fixtures or installers.
