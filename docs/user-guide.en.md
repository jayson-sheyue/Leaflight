[English](user-guide.en.md) · [日本語](user-guide.ja.md) · [中文](user-guide.zh-CN.md)

# AI generation and Japanese reading guide

For desktop 0.13.0 and Android 0.3.0-preview.11. [Back to README](../README.md).

## 1. Set the interface language

Desktop: open System settings and select English under Interface language, then save. Android: Reading settings → Interface language → English; it saves automatically. Changing the interface does not translate or rewrite your books. The screenshots on this page use English UI.

## 2. Save one service's key and model

Desktop: System settings → AI service. Android: Create story → AI settings. Choose Google AI Studio, Vertex AI Express, DeepSeek or OpenAI according to where your key was issued. Enter that service's API key and supported model ID. Suggested IDs are editable; the provider determines their availability and whether an ID is an alias for an updated model.

![Desktop AI settings in English](assets/current/en/desktop-ai-settings.webp)

The key is not shared across services. Each service retains its own saved key/model; an empty key field keeps the saved key. Clear/remove affects that service only. Never enter a different service's key to work around an error. Custom compatible URLs are not supported.

**Test connection** uses the current unsaved inputs and may make a small paid request. It does not save the form. Save separately to use that configuration for new tasks. Submitted tasks keep their original snapshots; manual retry uses the current saved configuration.

## 3. Preview, save and continue

Choose the story language, target level, genre and your idea. On desktop, preview and outline come before creating a book. Android offers both a standalone story and preview-first chapter series. Confirm the preview, add it to the library, and generate the next chapter or a chosen batch. Chapters are saved sequentially; you can keep reading during generation.

The inbox shows status, provider/model, partial progress and results. Failure or stopping keeps archived chapters. Continuing an unfinished batch starts at the remaining chapters; quitting does not automatically resume paid work. A stopped client request may already have incurred a provider charge.

![Desktop inbox in English; synthetic task history](assets/current/en/desktop-inbox.webp)

## 4. Repair Japanese readings

Japanese N5–N1 generation asks for readings for every kanji, including names and chapter titles. If the preview or chapter still lacks readings, one extra completion request may be made. That request can add charges. Failure or incomplete completion keeps the valid prose and shows a notice; English and already complete readings do not need that extra call.

For older passages, the desktop Contents panel shows **Complete readings for this passage** when readings are missing. On Android, open **Contents & bookmarks → Complete this chapter's readings**. The button is absent when the coverage check is already complete. Each manual operation calls the current saved model once. It adds valid readings without rewriting prose, summaries or continuity, and preserves bookmarks and reading position.

![Android Japanese reading with English UI](assets/current/en/android-japanese.webp)

Turn readings on/off in reading settings. Coverage is an engineering check, not a pronunciation guarantee; names and context-dependent readings may still need review.

## 5. Read with paper themes and keep backups

The ten themes use neutral/colored paper surfaces, grain, gradients and separate action accents. Page-turn sheets retain the material. High-contrast settings remove decoration. Theme and typography changes do not regenerate text.

Export a backup before updating. Install Android preview.11 over the previous version; do not uninstall first. Desktop full-library backups include writing drafts/reviews, while Android reader backups restore Android reading data. Keys are excluded from both; configure them separately on a new device. There is no automatic cross-device sync or OTA update.

## If something goes wrong

| Situation | Next step |
| --- | --- |
| A selected service has no key | Save that service's key; another service's saved key is not reused |
| 401 / 403 | Check the selected service, key, account permissions and region |
| 402 / 429 | Check balance/quota or wait before an explicit retry |
| Model not found / unsupported structured output | Enter a supported model ID; no automatic fallback occurs |
| Reading repair remains incomplete | Keep the prose; explicitly repair again if desired, with another possible charge |
| No repair button | Confirm the work is Japanese and has missing readings; a display toggle is separate from data completion |

API responses in documentation captures are not live results: examples use synthetic content, including task history and feedback. [Versions and verification](releases/android-v0.3.0-preview.11.md) · [Official API references](api-references.md).
