# PoseCam

App iOS gợi ý dáng chụp ảnh bằng AI.

## Công nghệ
- JavaScript, React Native, Expo SDK 54. Logic chính ở App.js.
- AI: DeepSeek API, model deepseek-flash (có đọc ảnh).
- Build bằng EAS hoặc GitHub Actions, ký IPA bằng ESign. Không có máy Mac.

## Quy tắc
- Trả lời bằng tiếng Việt, ngắn gọn.
- Sửa ít nhất có thể, không viết lại cả file nếu không cần.
- Cài thư viện bằng `npx expo install` để đúng phiên bản.
- Không thêm thư viện mới khi chưa hỏi.
- Không ghi API key, chứng chỉ, mật khẩu vào mã nguồn hoặc git.
- Bọc lệnh gọi camera và mạng trong try/catch, báo lỗi bằng tiếng Việt.
- Giao diện ít nút, chữ to, dùng được bằng một tay.
- Toạ độ khung dáng là số từ 0 đến 1 theo khung ảnh 3:4.