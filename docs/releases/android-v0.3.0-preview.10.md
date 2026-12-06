# Leaflight Reader 0.3.0-preview.10

VersionCode 13. Refreshes the shared ten-theme palette and preserves shared page-transition background compatibility. Mobile navigation, reading, Gemini generation and community-pool behavior remain in the existing Android layout.

Desktop 0.13.0 adds DeepSeek/OpenAI, full-kanji reading repair and editorial paper textures. Those desktop-specific features are not included in this Android release.

Install over preview.9 with the same debug signature; do not uninstall first. Local books and settings remain in the app’s private data. This is a debug-signed preview for Android 10+ (API 29), target API 36, without OTA. APK signature/identity, automated browser/native checks and published hashes are recorded after packaging; no physical-device/minimum-OS validation is implied.

Pre-release checks passed: 11 unit tests, native gateway compilation/test, TypeScript/Vite, browser reader/generation/series/community-pool/long-import regressions, and APK signature verification. The local debug certificate matches preview.9. Browser/native mocks do not replace physical-device testing.
