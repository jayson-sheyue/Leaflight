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

The user accepted the local multi-provider/furigana and material builds. Android's 18 unit checks, 96 desktop unit regressions, native Java gateway tests and TypeScript/Vite passed. All seven Android browser scripts passed against the release build. The final release-numbered APK passed isolated Android 16 ARM64 WebView material, AI, gateway and series workflows, including preview.10 and local.2 upgrades, Keystore migration/isolation, same-signature reinstall, Japanese generation/automatic/manual reading completion, cancellation/retry/restart and preserved books/bookmarks/progress. Ten painted paper surfaces have minimum prose contrast 8.955:1; visible browser UI text/fields meet 4.5:1. Signature, package identity and web-payload checks passed.

Tests use synthetic credentials/content and controlled model responses; they do not establish real-account availability or general model quality. No personal key or paid model request is used by automated QA. Physical tablets, vendor-specific WebViews and the minimum Android 10 device remain unverified. No app store distribution or OTA is implied.


## Accepted artifact

Source commit: `4da1c6895b6aa29da9ff31de8c8777ff9e5421d2` (already on `origin/main`). [Client checks](https://github.com/jayson-sheyue/Leaflight/actions/runs/47730446654) passed for this source. Later checksum/documentation commits do not change the binary or its tag.

| File | SHA-256 |
| --- | --- |
| `Leaflight-Reader-0.3.0-preview.11-debug.apk` | `3f1f526e43e3fd31f87587417d91a78f479adb3582e3d910e92960abad5d4f6b` |

Certificate SHA-256: `f33e269d9dfbd1b017bd56d4088fb2d56bd9e3657db81a329008b7f73fb96224`, matching preview.10 and the accepted local builds. Detailed build identity and verification scope are included in `build-manifest-android.json`; `SHA256SUMS-android.txt` accompanies the APK.
