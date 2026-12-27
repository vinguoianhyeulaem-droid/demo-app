# PoseCam – Nhật ký phát triển

## Trạng thái hiện tại

- Ứng dụng: React Native + Expo SDK 54.
- File chính: `App.js`.
- AI: DeepSeek API, model `deepseek-flash`.
- Build IPA: `.github/workflows/ipa.yml`.
- Repo hiện chưa được khởi tạo Git và chưa liên kết GitHub.

## Cấu trúc và chức năng chính

- `App.js`: xin quyền camera, chụp ảnh, gọi DeepSeek, hiển thị gợi ý dáng và lưu ảnh.
- `app.json`: cấu hình Expo, bundle identifier và quyền camera/thư viện ảnh.
- `package.json`: các dependency Expo/React Native.
- `.github/workflows/ipa.yml`: workflow build IPA trên macOS GitHub Actions.

## Lỗi / điểm cần lưu ý

### 1. Chưa có Git repository

**Hiện tượng:** chạy `git status` báo `not a git repository`.

**Cách giải quyết:**

```powershell
git init
git add .
git commit -m "feat: initial PoseCam app"
git branch -M main
git remote add origin <LINK_GITHUB_REPO>
git push -u origin main
```

Không commit API key, chứng chỉ hoặc mật khẩu vào mã nguồn.

### 2. IPA hiện là bản chưa ký

Workflow đang dùng `CODE_SIGNING_ALLOWED=NO`, nên file tạo ra phù hợp để ký tiếp bằng ESign; chưa cài trực tiếp lên iPhone.

### 3. Workflow build IPA

Quy trình hiện tại:

1. Checkout code.
2. Cài Node.js 20.
3. Chạy `npm install`.
4. Chạy `npx expo prebuild -p ios`.
5. Dùng `xcodebuild` tạo app iOS bản Release.
6. Đóng app vào `Payload/PoseCam.app` rồi nén thành `PoseCam.ipa`.
7. Upload IPA vào GitHub Actions artifact.

### 4. Encoding tiếng Việt

Khi đọc bằng một số terminal, tiếng Việt có thể hiển thị sai encoding. Cần đảm bảo file được lưu UTF-8 trước khi commit.

## Lịch sử commit

| Commit | Nội dung | Ghi chú |
|---|---|---|
| `add80b4` | `feat: initial PoseCam app` | Đã tạo Git repository và chuẩn bị upload lên GitHub |
| `47c6007` | `docs: record initial commit` | Ghi mã commit đầu tiên vào nhật ký |

### 5. Lỗi SSL khi push GitHub

**Hiện tượng:** Git báo `unable to get local issuer certificate`.

**Cách giải quyết:** chuyển riêng repository này sang backend chứng chỉ Windows rồi push lại:

```powershell
git config http.sslBackend schannel
git push -u origin main
```

Không tắt kiểm tra SSL bằng `sslVerify=false`.

## Cách xem nhanh lần sau

```powershell
Get-Content DEVELOPMENT_LOG.md
git log --oneline --decorate -10
git status
```

## Checklist trước khi build

- [ ] Đã push code lên GitHub.
- [ ] GitHub Actions chạy thành công.
- [ ] Đã tải artifact `PoseCam-ipa`.
- [ ] Nếu cần cài máy thật: đã ký IPA bằng ESign hoặc chứng chỉ Apple hợp lệ.
- [ ] API key chỉ nhập trong app hoặc lưu bằng Secret Manager, không ghi vào Git.

## Thay đổi hỗ trợ nhiều AI

### Đã sửa trong `App.js`

- Thêm lựa chọn `DeepSeek`, `OpenAI GPT`, `Claude` và `Google Gemini`.
- Mỗi provider dùng endpoint, model và định dạng ảnh riêng.
- Lưu API key riêng theo provider trong `expo-secure-store`.
- Giữ tương thích với key DeepSeek cũ đã lưu ở `dskey`.
- Có nút `Đổi AI` để chuyển provider sau khi đã vào màn hình camera.
- Sửa lại chuỗi tiếng Việt bị sai encoding trong giao diện và prompt.
- Gemini dùng `generateContent`, header `x-goog-api-key` và ảnh `inline_data`.

### Lưu ý Google Gemini

Google AI Studio có thể cấp API key và một số model có hạn mức miễn phí, nhưng hạn mức/model khả dụng phụ thuộc project và thời điểm. App đang đặt mặc định `gemini-3.5-flash-lite`; nếu Google báo model không khả dụng thì đổi model trong `PROVIDERS` của `App.js`.

### Kiểm tra

- VS Code Problems: không có lỗi trong `App.js`.
- `git diff --check`: không có lỗi khoảng trắng.

### Commit tiếp theo

Sau khi kiểm tra xong, commit theo dạng:

```text
feat: support multiple AI providers
```
