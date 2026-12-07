# Leaflight Reader 0.3.0-preview.12

VersionCode 17. Rose is now the first-run default, shared with desktop and Web. Existing saved themes remain selected. All ten palettes, paper grain/gradients, page-turn materials, four official AI providers and Japanese reading completion from preview.11 are retained. The native startup surface also matches Rose.

## Updating and limits

Export a reader backup, then install over preview.11 or earlier same-signed preview/local packages. Do not uninstall first: uninstalling deletes the device's local library. Keep the existing app data so books, bookmarks, progress, settings and Android Keystore credentials remain available.

Android 10+ (API 29), target API 36; newer System WebView required. This remains a debug-signed prerelease with the existing signing identity, manual updates and no OTA. Desktop writing/review/difficulty-calibration modules remain outside Android scope. Physical devices, vendor-specific WebViews and the minimum Android 10 device are not covered by emulator checks.

## Verified artifacts

Source: `5038c22d529fd9e46267aa71df9aae46b139ded7`, already on `origin/main`. [Source checks](https://github.com/jayson-sheyue/Leaflight/actions/runs/47737363787) passed. Tests use synthetic profiles and controlled responses, with no personal keys or paid model calls.

- Android: Package versionCode 17; same debug certificate as preview.11; Actual fresh APK defaults Rose; preview.11 upgrade preserves books/readings/progress/bookmarks/all reading settings and all four Keystore profiles/sessions; Ten actual WebView material/contrast checks >=7:1 prose and high-contrast fallback; Actual preview.10 legacy migration, AI provider/Keystore isolation, Japanese auto/manual reading completion; Native gateway and series preview/retry/cancel/restart/local archival.
- limits: Dedicated Android 16 ARM64 emulator; synthetic keys and controlled responses, no paid calls; Android 10 minimum, physical devices and vendor WebViews unverified; debug-signed prerelease, manual update, no OTA.

| File | SHA-256 |
| --- | --- |
| `Leaflight-Reader-0.3.0-preview.12-debug.apk` | `0158b6325eed8b01aa4cd8044d8313428eecd779cdf21a34e5a6af69951c1ec3` |

Certificate SHA-256: `f33e269d9dfbd1b017bd56d4088fb2d56bd9e3657db81a329008b7f73fb96224`, matching preview.11 and earlier same-signed previews.

The prerelease is public. The APK, checksum file and build manifest were read back and match the accepted assets. The 19 Android unit checks, native Java gateway contract and source TypeScript/Vite checks passed; final APK verification used the dedicated Android 16 ARM64 emulator. Desktop 0.13.1 is published separately. Later documentation/capture commits do not change the published tags or binaries.
