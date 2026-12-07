# Leaflight Reader 0.3.0-preview.11

VersionCode 16. Android-only release; desktop remains 0.13.0 and its published installers are unchanged.

- Official Google AI Studio, Vertex AI Express, DeepSeek and OpenAI generation. Each service has its own Keystore-encrypted key and editable model ID. Existing Gemini credentials/model migrate only to their original source. Test connection uses the unsaved form without saving it and may incur a small charge.
- Submitted jobs retain provider/model/key snapshots; explicit retries use current saved settings. No automatic provider fallback or paid retry. Keys never enter the job history, reader backups or sharing packages.
- Japanese N5–N1 generation requests readings for every kanji. A preview or chapter with missing readings makes at most one additional request. If completion fails or remains incomplete, valid prose and readings are retained with a notice. Existing chapters can complete readings from Contents & bookmarks without rewriting prose, summaries, continuity or bookmarks. Each manual completion calls the current model once; calls may be billed and readings may still be wrong.
- All ten themes now use the complete desktop palette, paper gradients, fine grain and horizontal paper texture. Buttons and covers use separate structural and action colors. Page-turn snapshots retain the material; high-contrast settings remove decoration. Mobile layout and touch controls remain.

## Updating

Export a reader backup first, then install this APK over preview.10 or local.1/local.2. Do not uninstall first: uninstalling deletes the device's local library. VersionCode 16 is higher than both local acceptance packages. The existing debug signing identity is retained. Android 10+ (API 29), target API 36; newer Android System WebView required. This is a debug-signed prerelease, with manual updates and no OTA.

Desktop writing/review/difficulty-calibration modules remain outside Android scope. No desktop binary is rebuilt or installed for this release.

## Verification and limits

The user accepted the local multi-provider/furigana and material builds. Before packaging, Android's 18 unit checks, native Java gateway tests, TypeScript/Vite, browser reading/import/sharing/AI/series checks and actual isolated Android 16 ARM64 WebView tests passed. Release-numbered artifact checks and SHA-256 are recorded below after building from the pushed source commit.

Tests use synthetic credentials/content and controlled model responses; they do not establish real-account availability or general model quality. No personal key or paid model request is used by automated QA. Physical tablets, vendor-specific WebViews and the minimum Android 10 device remain unverified. No app store distribution or OTA is implied.
