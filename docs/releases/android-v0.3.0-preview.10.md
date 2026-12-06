# Leaflight Reader 0.3.0-preview.10

VersionCode 13. Refreshes the shared ten-theme palette and preserves shared page-transition background compatibility. Mobile navigation, reading, Gemini generation and community-pool behavior remain in the existing Android layout.

Desktop 0.13.0 adds DeepSeek/OpenAI, full-kanji reading repair and editorial paper textures. Those desktop-specific features are not included in this Android release.

Install over preview.9 with the same debug signature; do not uninstall first. Local books and settings remain in the app’s private data. This is a debug-signed preview for Android 10+ (API 29), target API 36, without OTA. APK signature/identity, automated browser/native checks and published hashes were verified; no physical-device/minimum-OS validation is implied.

Pre-release checks passed: 11 unit tests, native gateway compilation/test, TypeScript/Vite, browser reader/generation/series/community-pool/long-import regressions, and APK signature verification. The local debug certificate matches preview.9. Browser/native mocks do not replace physical-device testing.

Source: `df9de15662bda12863b95e5a18c5f2466d95787c`.

SHA-256: `e5d817567bff955f081ca123fe9df50a8a97103e35a7134eaea77ad1806395c7`. Certificate SHA-256 matches preview.9: `f33e269d9dfbd1b017bd56d4088fb2d56bd9e3657db81a329008b7f73fb96224`. The final APK web payload matches the tested production build.

The public APK was downloaded again and its SHA-256 matched the accepted build. This release is a prerelease; desktop 0.13.0 remains the stable latest release.
