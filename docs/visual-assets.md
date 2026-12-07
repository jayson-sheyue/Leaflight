# Current screenshots and animated demos

The three READMEs have the same scene coverage with their own actual application interface language:

| README | Interface setting | Asset folder | Content |
| --- | --- | --- | --- |
| [English](../README.md) | English (`en`) | `assets/current/en/` | 14 lossless WebP screenshots + desktop and Android GIFs |
| [日本語](../README.ja.md) | 日本語 (`ja`) | `assets/current/ja/` | 14 lossless WebP screenshots + desktop and Android GIFs |
| [中文](../README.zh-CN.md) | 简体中文 (`zh`) | `assets/current/zh/` | 14 lossless WebP screenshots + desktop and Android GIFs |

Captured on 2026-12-07. “Interface language” means Leaflight's own system/read settings, not a change to the host computer's OS language. Books retain their English/Japanese story text when the interface changes. Desktop screenshots come from the actual installed macOS **0.13.0** package; Android screenshots come from the publicly released **0.3.0-preview.11** APK in the dedicated Android 16 ARM64 `LeaflightTablet` emulator. They are not Windows or physical-tablet screenshots.

## Scene coverage

- Desktop library in Rose/Night themes, English reader, Japanese ruby, AI service/model/key settings, task inbox, writing/reference feedback, local science notebook, story setup and ten-theme selector.
- Android library, AI settings and Japanese ruby on Rose, plus a Night reading surface. Both animated tours primarily use Rose.
- Both platform GIFs navigate the actual UI and include compositor screencast frames from an actual page turn. They are encoded from captured pixels without redrawing UI or adding simulated overlays. One shared palette per clip reduces grain flicker; clips are resized for README delivery.

Each shot asserts the real document language (`en`, `ja` or `zh-CN`). `assets/current/desktop-capture.json` and `android-capture.json` identify the file, locale, scene, product version and SHA-256. The verification script checks that each README references only its own locale's captures, both GIFs animate, file dimensions/sizes are reasonable, hashes match and local links exist. Still images are delivered at CSS-scale resolution in lossless WebP; GIFs are sized for README display. No UI elements or text are redrawn.

## Data and privacy

All books, drafts, task history and review explanations shown in these captures are synthetic fixtures. A displayed completion or quota error is illustrative history, not evidence of a live model call. No real API request or charge was made for recording, and no actual API key is entered or displayed. Desktop profiles are created in temporary directories with the existing test-only mock keychain switch; no personal library, settings, keychain or browser profile is copied. Android uses only the named disposable emulator and clears its old synthetic app data before capture. The running personal desktop profile is not replaced or modified.

Old image files under `docs/assets/` remain for historical/external links. Current READMEs reference only `docs/assets/current/{language}/`; the old glass-style theme labels and older screenshots are no longer used there.

## Reproduce

Requires the repository's locked Node dependencies, Python with Pillow, the published desktop package, and the dedicated Android emulator. No app build, release, signing or model key is required to recapture documentation.

```sh
# macOS: published desktop 0.13.0 is already at /Applications/Leaflight.app
DOCS_PLATFORM=desktop node scripts/capture-docs.cjs

# Start only the repository's disposable AVD; do not use a personal device.
ANDROID_AVD_HOME="$PWD/android-reader/.local/avd" \
  "$HOME/Library/Android/sdk/emulator/emulator" \
  -avd LeaflightTablet -port 5580 -no-window -no-audio \
  -no-snapshot-load -no-snapshot-save -gpu swiftshader_indirect

# Install the verified published preview.11 APK on this emulator.
# Confirm `getprop ro.boot.qemu.avd_name` returns LeaflightTablet before
# clearing only its synthetic local.leaflight.reader app data.
DOCS_PLATFORM=android node scripts/capture-docs.cjs
python3 scripts/verify-doc-media.py
```

`DOCS_LOCALES=en,ja,zh` controls capture languages; `DOCS_DESKTOP` may specify the published desktop executable path. Captures write temporary synthetic profiles, encode the GIFs using `scripts/encode-doc-gifs.py`, then remove temporary data. Run desktop and Android capture separately or in parallel; do not run two captures of the same platform at once.

The current source uses `electron/appearance.json` → `defaultTheme: "rose"` for fresh desktop, Android and Web profiles, while retaining saved choices. These captures select Rose explicitly in isolated profiles of the published desktop 0.13.0 / Android preview.11 packages; they do not imply those existing binaries have been republished with a new default. Functional/upgrade test scope remains in the corresponding release notes.
