const DEFAULT_BACKEND = 'http://localhost:8080';
const STATUS_ERRORS = {
  503: 'Dịch vụ dịch đang bận, thử lại sau',
  502: 'Kết quả dịch không hợp lệ, thử lại sau',
  400: 'Từ hoặc câu không hợp lệ',
};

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
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError';
    return { ok: false, error: timedOut ? 'Quá thời gian chờ, thử lại sau' : 'Không kết nối được backend' };
  }
  if (!res.ok) return { ok: false, error: STATUS_ERRORS[res.status] || 'Lỗi máy chủ' };
  const body = await res.json().catch(() => null);
  if (!body) return { ok: false, error: 'Lỗi máy chủ' };
  return { ok: true, data: body };
}
