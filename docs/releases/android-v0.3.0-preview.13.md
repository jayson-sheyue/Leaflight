# Leaflight Reader 0.3.0-preview.13 · Notebook and PDF

VersionCode **19**, above preview.12 (17) and the accepted local.1 notebook build (18). Same application ID and existing debug signing identity.

Android now supports highlights/comments, saved vocabulary and sentences, book/chapter notes, search, type/tag/chapter/current starting-page filters, grouping and source navigation. Long-press prose to reveal the bottom selection toolbar. The notebook is available in both the reader header and temporary fullscreen controls. Keyboard insets and explicit dismissal keep editing and returning to reading usable; Back closes the active layer before leaving fullscreen or the book.

**Reading PDF** exports complete prose, highlights and numbered chapter-end comments. **Notebook PDF** exports review material and uses current filters/grouping when started from the notebook. Furigana can be included independently of screen settings. Select **Save as PDF** in Android's system print dialog, then choose the destination and save. Opening the dialog is not a saved-file acknowledgement; cancellation retains the book and notes.

Printing uses a separate WebView with no native bridge or scripts, blocked external resources, and escaped document content. PDF contents are visible, flattened annotations, not native editable PDF comment objects.

## Data and updating

Export a reader backup, then install over an earlier same-signed preview or local.1. **Do not uninstall first.** Existing books, notes, bookmarks, progress, settings and Keystore credentials remain available. Saved notes are included in reader backups and desktop JSON imports; public sharing excludes private annotations.

Compatible reimport can add notes to a legacy book without annotations. Once Android has its own annotation list, that list remains authoritative, including intentionally deleted notes represented by an empty list. No automatic merge or cross-device sync is added. Reader backups are not desktop full-library backups.

## Verification and limits

The accepted implementation passed 21 Android unit checks, existing browser reading/pool/generation/series/provider/material/long-import regressions, notebook interactions and 60 notebook/editor states across three UI languages and ten themes (minimum text contrast 4.81:1).

Actual Android 16 ARM64 emulator checks cover upgrade retention, native SAF import of desktop notes, real long-press selection, all four note types, furigana anchors, software keyboard, filters/editing, system print cancellation/save, PDF content and highlight verification, Back/fullscreen/rotation and signed reinstall. Synthetic data only; no personal key or paid model request. Final release-package checks and hashes are recorded below after validation.

Android 10+ (API 29), target 36, recent System WebView required. Debug-signed prerelease; manual update, no OTA. Physical tablets, vendor-specific keyboards/WebViews and the minimum Android version remain unverified. Desktop writing, review and difficulty-calibration modules are not part of Android.
