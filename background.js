const DEFAULT_BACKEND = 'http://localhost:8080';

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'translate') return false;
  translate(msg.word, msg.sentence).then(sendResponse);
  return true; // keep the channel open for the async sendResponse
});

async function translate(word, sentence) {
  let res;
  try {
    // A backendUrl other than localhost:8080 also needs a matching host_permissions entry.
    const { backendUrl = DEFAULT_BACKEND } = await chrome.storage.sync.get('backendUrl');
    res = await fetch(`${backendUrl.replace(/\/+$/, '')}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word, sentence }),
    });
  } catch {
    return { ok: false, error: 'Không kết nối được backend' };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) return { ok: false, error: body?.error || 'Server error' };
  return { ok: true, data: body };
}
