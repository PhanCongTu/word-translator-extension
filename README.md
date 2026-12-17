# Word Translator - Chrome extension

Manifest V3, plain JS, no build step. Double-click a word on any page to see its meaning in the context of its sentence.

## Install

1. Start the backend (see the `backend` repo; default `http://localhost:8080`).
2. Open `chrome://extensions`, enable Developer mode, click "Load unpacked" and pick this folder.
3. Reload open tabs, then double-click a word. Esc or a click outside closes the popup. Selections inside inputs/textareas/editable text are ignored.

## Backend URL

Stored in `chrome.storage.sync` under `backendUrl`; default `http://localhost:8080`. Any other host must also be added to `host_permissions` in `manifest.json`, then reload the extension.

To set it: on `chrome://extensions` click "service worker" under this extension, and in its console run:

```js
chrome.storage.sync.set({ backendUrl: 'https://example.com' })
```

## Message contract

Content script -> service worker: `{ type: 'translate', word, sentence }`.
Reply: `{ ok: true, data }` (data is the backend JSON: `word`, `meaning`, `partOfSpeech`, `sentenceTranslation`, `cached`) or `{ ok: false, error }`. The service worker POSTs `{ word, sentence }` to `<backendUrl>/api/translate`.

## Tests

From the repo root, with no argument:

```
node --test
```

(`node --test test` fails on Node 24.)

## Limits

- Word is capped at 64 chars and sentence at 1000 chars (`sentence.js`), matching the backend.
- No request timeout.
- Sentences are split on ASCII terminators (`. ! ?`) and newlines only.
