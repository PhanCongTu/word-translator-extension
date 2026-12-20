// Preselected on a new machine, so only the secret has to be typed.
const SUGGESTED_BACKEND = 'https://word-translator-api.vercel.app';
const $ = (id) => document.getElementById(id);

// The choices are the backends the manifest allows, plus one set by hand earlier.
const ready = chrome.storage.sync.get(['backendUrl', 'apiSecret', 'consent']).then(({ backendUrl = SUGGESTED_BACKEND, apiSecret = '', consent = false }) => {
  const current = backendUrl.replace(/\/+$/, '');
  const allowed = chrome.runtime.getManifest().host_permissions.map((p) => p.replace(/\/\*$/, ''));
  for (const url of new Set([...allowed, current])) $('backend').add(new Option(url, url, false, url === current));
  $('secret').value = apiSecret;
  $('consent').checked = consent;
});
ready.catch(() => show('error', 'Không đọc được cài đặt đã lưu, hãy tải lại trang'));

$('toggle').addEventListener('click', () => {
  const hidden = $('secret').type === 'password';
  $('secret').type = hidden ? 'text' : 'password';
  $('toggle').textContent = hidden ? 'Ẩn mã' : 'Hiện mã';
});

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('save').disabled = true;
  show('', 'Đang lưu và kiểm tra...');
  try {
    await ready;
    await chrome.storage.sync.set({ backendUrl: $('backend').value, apiSecret: $('secret').value.trim(), consent: $('consent').checked });
    const res = await chrome.runtime.sendMessage({ type: 'check' }).catch(() => null);
    if (res?.ok) show('ok', 'Đã lưu. Kết nối thành công, bạn có thể dịch ngay.');
    else show('error', `Đã lưu, nhưng kiểm tra không thành công: ${res?.error ?? 'Lỗi extension, hãy tải lại trang'}.`);
  } catch {
    show('error', 'Không lưu được cài đặt, hãy thử lại');
  } finally {
    $('save').disabled = false;
  }
});

function show(kind, text) {
  $('status').className = kind;
  $('status').textContent = text;
}
