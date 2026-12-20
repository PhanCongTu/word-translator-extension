# Đăng lên Chrome Web Store

## Đóng gói

Tăng `version` trong `manifest.json` (trừ lần nộp đầu), chạy `node --test`, rồi chạy trong PowerShell từ gốc repo:

```
tar.exe -a -cf ../word-translator.zip manifest.json background.js content.js sentence.js popup.css menu.html menu.css menu.js options.html options.css options.js privacy.html icons
```

Không dùng `Compress-Archive`: PowerShell 5.1 ghi đường dẫn `icons\` sai chuẩn zip.

## Các bước

1. Chính sách quyền riêng tư đã đăng tại https://word-translator-api.vercel.app/privacy.html (bản sao trong repo `backend`).
2. Tạo tài khoản tại https://chrome.google.com/webstore/devconsole, trả phí và xác minh email liên hệ.
3. Tạo item mới, tải `word-translator.zip` lên.
4. Điền các mục dưới đây, thêm ít nhất một ảnh màn hình 1280x800 hoặc 640x400.
5. Distribution: chọn **Unlisted**, rồi gửi duyệt.

## Store listing

- Ngôn ngữ: Vietnamese. Category: chọn nhóm giáo dục hoặc công cụ.
- Mô tả:

> Click vào một từ trên trang web để xem nghĩa tiếng Việt đúng với câu chứa từ đó, kèm loại từ, phiên âm IPA, nghĩa khác, họ từ và giới từ đi kèm.
>
> Cần có mã truy cập do người phát triển cung cấp.
>
> Khi bạn click một từ, từ đó và câu chứa nó được gửi tới máy chủ của tiện ích rồi tới Google Gemini để dịch. Tiện ích hỏi bạn đồng ý trước khi gửi.

## Privacy

**Single purpose**

> Translate a word the user clicks on a web page into Vietnamese, based on the sentence that contains it.

**storage**

> Stores the user's settings: access key, server address, consent to send data, and the on/off switch.

**Host permission (word-translator-api.vercel.app and content script on all sites)**

> Users read foreign-language text on any website, so the content script must run on all sites to find the word under the pointer and show its translation next to it. Page text is sent only when the user clicks a word, and only that word and its sentence. The word-translator-api.vercel.app host is the extension's own API, which performs the translation.

**Remote code:** No, I am not using remote code.

**Data usage:** đánh dấu **Website content** và **Authentication information** (mã truy cập được gửi kèm mỗi request). Xác nhận cả ba cam kết.

**Privacy policy URL:** https://word-translator-api.vercel.app/privacy.html

## Test instructions

Điền mã thật trong trang Store, **không ghi vào file này**.

> 1. After installing, the settings page opens. Paste this access key in the first field: <API_SECRET>
> 2. Tick the consent checkbox and press the blue button at the bottom ("Lưu và kiểm tra" = Save and check). A green message confirms the connection.
> 3. Open any English article, e.g. https://en.wikipedia.org/wiki/River, and click a plain word (not a link). A small label with the Vietnamese meaning appears above it.
> 4. Move the pointer over the clicked word to see the full popup. Click the word again to dismiss it.
