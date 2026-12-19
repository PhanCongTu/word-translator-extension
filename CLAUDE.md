# Extension - Word Translator

Tiện ích Chrome Manifest V3: click một từ để xem nghĩa theo câu chứa nó. Cách dùng, cài đặt và giới hạn: xem `README.md`.

Đây là một trong 3 repo git riêng, đặt cạnh nhau: `../extension`, `../backend` (API Spring Boot, cổng 8080), `../db` (Postgres, đang tạm tắt).

## Lệnh

- Test: `node --test` từ gốc repo, không tham số (`node --test test` lỗi trên Node 24).
- Giao diện (`content.js`, `popup.css`) không có test tự động: kiểm tra bằng `preview.html`.

## Ràng buộc

- JavaScript thuần, không build, không dependency.
- Logic thuần đặt trong `sentence.js` để test được bằng Node; file này nạp trước `content.js` và xuất qua `module.exports`.
- Trên trang web chỉ sửa inline style của khối chữ; khung, nhãn, popup nằm trong shadow root riêng. Thêm node vào giữa văn bản sẽ làm hỏng trang tự quản lý DOM.
- Đổi dữ liệu nhận từ backend: cập nhật cả dữ liệu mẫu trong `preview.html`.
- Giới hạn từ 64 ký tự, câu 1000 ký tự phải khớp `../backend`.
- Địa chỉ backend khác `localhost:8080` phải thêm vào `host_permissions`.

## Quy ước

- Chữ hiển thị cho người dùng bằng tiếng Việt.
- `README.md` song ngữ: sửa phần tiếng Việt thì sửa cả phần tiếng Anh.
- Commit: tiếng Anh, ngắn, thể mệnh lệnh. Máy chưa cấu hình git identity; dùng `git -c user.name=word-translator-dev -c user.email=dev@localhost commit`.
