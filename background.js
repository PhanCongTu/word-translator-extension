const DEFAULT_BACKEND = 'https://word-translator-api.vercel.app';
const STATUS_ERRORS = {
  503: 'Dịch vụ dịch đang bận, thử lại sau',
  502: 'Kết quả dịch không hợp lệ, thử lại sau',
  401: 'Mã bí mật bị thiếu hoặc sai',
  400: 'Từ hoặc câu không hợp lệ',
};
// "code" in the backend's error body says what went wrong with Gemini.
const CODE_ERRORS = {
  RATE_LIMIT: 'Bạn dịch quá nhiều lần trong một phút, đợi khoảng 1 phút rồi thử lại',
  DAILY_QUOTA: 'Đã hết lượt dịch Gemini hôm nay, thử lại vào ngày mai',
  INVALID_KEY: 'API key Gemini bị thiếu, sai hoặc không có quyền',
  MODEL_NOT_FOUND: 'Model Gemini không tồn tại hoặc đã ngừng hoạt động',
  OVERLOADED: 'Máy chủ Gemini đang quá tải, thử lại sau',
  TIMEOUT: 'Gemini phản hồi quá chậm, thử lại sau',
  NETWORK: 'Backend không kết nối được tới Gemini',
  GEMINI_ERROR: 'Gemini gặp lỗi, thử lại sau',
  BAD_RESPONSE: 'Gemini trả về kết quả không hợp lệ, thử lại',
};

// Nothing is sent before the user agrees on the settings page, so bring them there.
chrome.runtime.onInstalled.addListener(async () => {
  const { consent } = await chrome.storage.sync.get('consent');
  if (!consent) chrome.runtime.openOptionsPage();
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'translate') translate(msg.word, msg.sentence).then(sendResponse);
  else if (msg?.type === 'check') check().then(sendResponse);
  else return false;
  return true; // keep the channel open for the async sendResponse
});

// The backend checks the secret first, then rejects the blank word with 400 before calling Gemini: costs no quota.
async function check() {
  const res = await translate('', '');
  return res.error === STATUS_ERRORS[400] ? { ok: true } : res;
}

async function translate(word, sentence) {
  let res;
  try {
    // A backendUrl other than DEFAULT_BACKEND also needs a matching host_permissions entry.
    const { backendUrl = DEFAULT_BACKEND, apiSecret, consent } = await chrome.storage.sync.get(['backendUrl', 'apiSecret', 'consent']);
    if (!consent) return { ok: false, error: 'Mở Extension Options để đồng ý trước khi dịch' };
    res = await fetch(`${backendUrl.replace(/\/+$/, '')}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(apiSecret && { 'X-Api-Secret': apiSecret }) },
      body: JSON.stringify({ word, sentence }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError';
    return { ok: false, error: timedOut ? 'Quá thời gian chờ, thử lại sau' : 'Không kết nối được backend' };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) return { ok: false, error: CODE_ERRORS[body?.code] || STATUS_ERRORS[res.status] || 'Lỗi máy chủ' };
  if (!body) return { ok: false, error: 'Lỗi máy chủ' };
  return { ok: true, data: body };
}
