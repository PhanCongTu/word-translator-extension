# Word Translator - Chrome extension

[Tiếng Việt](#tiếng-việt) | [English](#english)

## Tiếng Việt

### Giới thiệu

Word Translator giúp người học ngoại ngữ tra từ ngay trên trang web đang đọc: click vào một từ để xem nghĩa **đúng với câu chứa từ đó**, kèm loại từ, phiên âm IPA, các nghĩa khác, họ từ và giới từ đi kèm.

Dự án gồm 3 repo đặt cạnh nhau: `extension` (repo này), `backend` (REST API gọi Google Gemini) và `db` (PostgreSQL, hiện đang tạm tắt ở backend).

Cách dùng:

- **Di chuột vào một từ:** từ có khung xanh nhạt.
- **Click vào từ:** khung đậm hơn, một nhãn nhỏ phía trên hiện loại từ, IPA và nghĩa. Các dòng của đoạn văn giãn ra để nhãn không che chữ. Click lần nữa để tắt.
- **Di chuột vào từ đã click:** popup đầy đủ hiện ở góc trên bên phải, có thêm nghĩa khác, họ từ và giới từ đi kèm. Mỗi loại từ có một màu riêng.
- **Từ trong liên kết:** di chuột vào liên kết, một khung chứa toàn bộ chữ của nó hiện ra; click từ trong khung như bình thường. Rời chuột khỏi liên kết và khung thì khung đóng, nhãn nghĩa vẫn ở lại phía trên từ. Click thẳng vào liên kết vẫn mở trang.
- **Bật/tắt:** bấm biểu tượng trên thanh công cụ và gạt công tắc. Có hiệu lực ngay ở mọi tab đang mở; khi tắt, các từ đã click cũng được bỏ khỏi trang.

### Công nghệ

- Chrome Extension Manifest V3
- JavaScript và CSS thuần, không thư viện, không cần build
- Test: trình chạy test có sẵn của Node.js (`node:test`)

| File | Vai trò |
|---|---|
| `content.js` | Bắt hover/click, vẽ khung, nhãn và popup trên trang |
| `sentence.js` | Các hàm thuần: tách từ, tách câu, xếp vị trí nhãn |
| `background.js` | Service worker gọi backend |
| `popup.css` | Giao diện nhãn và popup |
| `menu.html`, `menu.css`, `menu.js` | Popup của biểu tượng trên thanh công cụ: công tắc bật/tắt và link tới trang cài đặt |
| `options.html`, `options.css`, `options.js` | Trang cài đặt: mã bí mật, máy chủ và đồng ý gửi dữ liệu |
| `privacy.html` | Chính sách quyền riêng tư, dùng cả trong tiện ích và trên web |
| `STORE.md` | Các bước và nội dung điền khi đăng Chrome Web Store |
| `preview.html` | Trang xem thử với dữ liệu mẫu |

### Cách chạy

1. Mặc định tiện ích dùng backend trên Vercel. Muốn dùng backend trên máy, chạy theo README của repo `backend` và thêm `"http://localhost:8080/*"` vào `host_permissions` trong `manifest.json` (không đưa vào bản nộp lên Store).
2. Mở `chrome://extensions`, bật Developer mode, bấm "Load unpacked" và chọn thư mục này.
3. Trang cài đặt tự mở khi cài lần đầu; sau này mở bằng biểu tượng Word Translator trên thanh công cụ (có thể nằm trong nút hình mảnh ghép), rồi "Extension Options". Nhập mã bí mật, chọn máy chủ, đánh dấu đồng ý gửi dữ liệu, bấm "Lưu và kiểm tra".
4. Tải lại các tab đang mở rồi click vào một từ.

Sau khi sửa code, bấm nút tải lại của tiện ích trong `chrome://extensions`, rồi tải lại tab.

**Xem thử không cần backend:** mở `preview.html` bằng Chrome, không cần cài tiện ích.

**Dùng backend khác:** thêm địa chỉ vào `host_permissions` trong `manifest.json`, tải lại tiện ích, rồi chọn địa chỉ đó trong trang cài đặt.

Mã bí mật phải trùng với `API_SECRET` của backend; để trống nếu backend không đặt mã. Mã được lưu trong `chrome.storage.sync`, nên Chrome có thể đồng bộ nó sang máy khác dùng cùng tài khoản.

### Kiểm thử

Cần có Node.js, không cần `npm install`. Chạy từ thư mục repo, không thêm tham số:

```
node --test
```

(`node --test test` bị lỗi trên Node 24.)

Test tự động bao phủ `background.js` và `sentence.js`. Phần giao diện trong `content.js` kiểm tra bằng tay qua `preview.html`: thử hover, click, click lại, di chuột vào liên kết, và click từ "error" để xem trạng thái lỗi.

### Giao tiếp giữa các phần

Content script gửi cho service worker `{ type: 'translate', word, sentence }`. Service worker gọi `POST <backendUrl>/api/translate` với `{ word, sentence }` rồi trả về `{ ok: true, data }` (JSON của backend) hoặc `{ ok: false, error }`. Khi Gemini lỗi, `error` được chọn theo `code` trong JSON lỗi của backend.

### Giới hạn

- Từ tối đa 64 ký tự, câu tối đa 1000 ký tự (`sentence.js`), khớp với backend.
- Request hết hạn sau 20 giây.
- Bỏ qua từ trong nút, ô nhập, vùng soạn thảo và mọi chỗ có con trỏ dạng bàn tay, để chúng hoạt động bình thường. Từ trong liên kết chỉ chọn được qua khung chữ.
- Từ có gạch nối được tính là nhiều từ; từ bị chia bởi thẻ HTML (`<b>b</b>ank`) được tính theo từng phần.
- Chưa hỗ trợ shadow DOM và iframe.
- Câu chỉ được tách theo `. ! ?` và xuống dòng.

### Quyền riêng tư

Câu chứa từ bạn click được gửi tới backend, rồi tới Google Gemini. Khi DB của backend được bật lại, câu đó còn được lưu trong Postgres. Không nên dùng tiện ích trên trang nhạy cảm như webmail hay mạng nội bộ.

## English

### About

Word Translator helps language learners look words up on the page they are reading: click a word to see the meaning **that fits its sentence**, with its part of speech, IPA, other meanings, word family and prepositions.

The project has 3 repos, checked out side by side: `extension` (this repo), `backend` (REST API that calls Google Gemini) and `db` (PostgreSQL, currently disabled in the backend).

How to use it:

- **Hover a word:** it gets a light blue frame.
- **Click it:** the frame turns darker and a small tip above the word shows its part of speech, IPA and meaning. The lines of the paragraph spread so the tip does not cover text. Click again to dismiss.
- **Hover a clicked word:** the full popup shows in the top-right corner, adding other meanings, the word family and prepositions. Each part of speech has its own colour.
- **Words in a link:** hover the link and a box with all of its text opens; click words in the box as usual. The box closes when the pointer leaves both the link and the box, while the tip stays above the word. Clicking the link itself still opens it.
- **Turn it on or off:** click the toolbar icon and flip the switch. It applies at once in every open tab; turning it off also clears the words you clicked.

### Tech stack

- Chrome Extension Manifest V3
- Plain JavaScript and CSS, no libraries, no build step
- Tests: Node.js built-in test runner (`node:test`)

| File | Role |
|---|---|
| `content.js` | Handles hover/click, draws frames, tips and the popup on the page |
| `sentence.js` | Pure helpers: find the word, extract the sentence, position tips |
| `background.js` | Service worker that calls the backend |
| `popup.css` | Styles for the tips and popup |
| `menu.html`, `menu.css`, `menu.js` | Toolbar icon popup: on/off switch and link to the settings page |
| `options.html`, `options.css`, `options.js` | Settings page: secret key, backend and consent to send data |
| `privacy.html` | Privacy policy, used both in the extension and on the web |
| `STORE.md` | Steps and form answers for the Chrome Web Store (Vietnamese) |
| `preview.html` | Preview page with sample data |

### Run

1. The extension uses the backend on Vercel by default. For a local one, start it as described in the `backend` README and add `"http://localhost:8080/*"` to `host_permissions` in `manifest.json` (leave it out of the Store build).
2. Open `chrome://extensions`, enable Developer mode, click "Load unpacked" and pick this folder.
3. The settings page opens by itself on first install; later, click the Word Translator icon in the toolbar (it may be behind the puzzle-piece button), then "Extension Options". Enter the secret key, choose the backend, tick the consent box and press "Lưu và kiểm tra" (save and check).
4. Reload open tabs, then click a word.

After changing the code, press the extension's reload button on `chrome://extensions`, then reload the tab.

**Preview without the backend:** open `preview.html` in Chrome; the extension does not need to be installed.

**Use another backend:** add its address to `host_permissions` in `manifest.json` and reload the extension, then choose it on the settings page.

The secret key must match the backend's `API_SECRET`; leave it empty if the backend has none. It is kept in `chrome.storage.sync`, so Chrome may sync it to other machines on the same account.

### Test

You need Node.js; no `npm install`. Run from the repo root, with no argument:

```
node --test
```

(`node --test test` fails on Node 24.)

The automated tests cover `background.js` and `sentence.js`. Check the UI in `content.js` by hand with `preview.html`: hover, click, click again, hover the link, and click the word "error" to see the error state.

### Message contract

The content script sends the service worker `{ type: 'translate', word, sentence }`. The service worker calls `POST <backendUrl>/api/translate` with `{ word, sentence }` and replies `{ ok: true, data }` (the backend JSON) or `{ ok: false, error }`. When Gemini fails, `error` is picked by the `code` in the backend's error JSON.

### Limits

- Words are capped at 64 chars and sentences at 1000 chars (`sentence.js`), matching the backend.
- Requests time out after 20 s.
- Words in buttons, inputs, editable text and anything with a pointer cursor are ignored, so those keep working normally. Words in links can only be picked in the link's box.
- Hyphenated words count as separate words; a word split across tags (`<b>b</b>ank`) is seen as its parts.
- Shadow DOM and iframes are not supported.
- Sentences are split on `. ! ?` and newlines only.

### Privacy

The sentence around any word you click is sent to your backend, which forwards it to Google Gemini. Once the backend's database is enabled again, the sentence is also stored in Postgres. Do not use the extension on sensitive pages such as webmail or an intranet.
