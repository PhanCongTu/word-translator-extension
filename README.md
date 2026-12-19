# Word Translator - Chrome extension

Manifest V3, plain JS, no build step. Click a word on any page to see its meaning, IPA and part of speech in the context of its sentence.

## Install

1. Start the backend (see the `backend` repo; default `http://localhost:8080`).
2. Open `chrome://extensions`, enable Developer mode, click "Load unpacked" and pick this folder.
3. Reload open tabs, then hover a word (light blue frame) and click it: the frame turns darker and a small tip above the word shows its meaning, part of speech and IPA. Both stay until you click the word again. The lines of that paragraph are spread meanwhile so the tip does not cover other text. While the pointer is on a clicked word, the full popup shows in the top-right corner of the page, adding the word's other meanings, the word family and the prepositions it goes with. Each part of speech has its own colour.

## Backend URL

Stored in `chrome.storage.sync` under `backendUrl`; default `http://localhost:8080`. Any other host must also be added to `host_permissions` in `manifest.json`, then reload the extension.

To set it: on `chrome://extensions` click "service worker" under this extension, and in its console run:

```js
chrome.storage.sync.set({ backendUrl: 'https://example.com' })
```

## Message contract

Content script -> service worker: `{ type: 'translate', word, sentence }`.
Reply: `{ ok: true, data }` (data is the backend JSON: `word`, `meaning`, `partOfSpeech`, `ipa`, `otherMeanings`, `family`, `prepositions`, `cached`) or `{ ok: false, error }`. The service worker POSTs `{ word, sentence }` to `<backendUrl>/api/translate`.

## Preview

Open `preview.html` in Chrome to see the popups with sample data, without the backend or installing the extension.

## Tests

From the repo root, with no argument:

```
node --test
```

(`node --test test` fails on Node 24.)

## Limits

- Word is capped at 64 chars and sentence at 1000 chars (`sentence.js`), matching the backend.
- Requests time out after 20 s (`Quá thời gian chờ, thử lại sau`).
- Words in links, buttons, inputs, editable text and anything with a pointer cursor are ignored, so those keep working normally.
- Hyphenated words count as separate words; a word split across tags (`<b>b</b>ank`) is seen as its parts.
- Text inside a page's shadow DOM is not supported.
- Iframes are not supported (`all_frames` is not set).
- Sentences are split on ASCII terminators (`. ! ?`) and newlines only.

## Privacy

The sentence around any word you click, on any page, is sent to your backend, which forwards it to Google Gemini and stores it in Postgres. Do not use the extension on sensitive pages such as webmail or intranet.
