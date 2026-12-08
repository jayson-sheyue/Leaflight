# Current screenshots and animated demos

The three READMEs have the same scene coverage with their own actual application interface language:

| README | Interface setting | Asset folder | Content |
| --- | --- | --- | --- |
| [English](../README.md) | English (`en`) | `assets/current/en/` | 18 WebP images + desktop, Android and notebook GIFs |
| [日本語](../README.ja.md) | 日本語 (`ja`) | `assets/current/ja/` | 18 WebP images + desktop, Android and notebook GIFs |
| [中文](../README.zh-CN.md) | 简体中文 (`zh`) | `assets/current/zh/` | 18 WebP images + desktop, Android and notebook GIFs |

Captured on 2026-12-07. “Interface language” means Leaflight's own system/read settings, not a change to the host computer's OS language. Books retain their English/Japanese story text when the interface changes. Desktop screenshots come from the publicly released macOS **0.13.1** DMG (the same package installed locally); Android screenshots come from the publicly released **0.3.0-preview.12** APK in the dedicated Android 16 ARM64 `LeaflightTablet` emulator. They are not Windows or physical-tablet screenshots.

## Notebook media added on 2026-12-08

The three READMEs now lead with highlights/comments, saved vocabulary/sentences, the book notebook and both PDF exports. These new captures use the real desktop **0.14.0** package and **Android preview.13**, with Rose and the matching interface language. The earlier overview tours below remain honestly labelled as 0.13.1 / preview.12.

`assets/current/notebook-capture.json` records the new files, hashes, versions and language. Its GIFs sequence actual selection, comment-editor, vocabulary-filter and whole-book-note UI captures; they do not simulate typing or an animated export. PDF plates contain full rendered pages from actual application exports, with reading PDF on the left and notebook PDF on the right. All data is synthetic, with no model request.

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
# macOS: published desktop 0.13.1 is already at /Applications/Leaflight.app
DOCS_PLATFORM=desktop node scripts/capture-docs.cjs

# Start only the repository's disposable AVD; do not use a personal device.
ANDROID_AVD_HOME="$PWD/android-reader/.local/avd" \
  "$HOME/Library/Android/sdk/emulator/emulator" \
  -avd LeaflightTablet -port 5580 -no-window -no-audio \
  -no-snapshot-load -no-snapshot-save -gpu swiftshader_indirect

# Install the verified published preview.12 APK on this emulator.
# Confirm `getprop ro.boot.qemu.avd_name` returns LeaflightTablet before
# clearing only its synthetic local.leaflight.reader app data.
DOCS_PLATFORM=android node scripts/capture-docs.cjs
python3 scripts/verify-doc-media.py
```

`DOCS_LOCALES=en,ja,zh` controls capture languages; `DOCS_DESKTOP` may specify the published desktop executable path. Captures write temporary synthetic profiles, encode the GIFs using `scripts/encode-doc-gifs.py`, then remove temporary data. Run desktop and Android capture separately or in parallel; do not run two captures of the same platform at once.

The released desktop 0.13.1 and Android preview.12 packages, along with Web, use `electron/appearance.json` → `defaultTheme: "rose"` for fresh profiles and retain saved choices. Captures use isolated synthetic profiles of these exact public packages. Functional/upgrade verification scope is recorded in the corresponding release notes.
