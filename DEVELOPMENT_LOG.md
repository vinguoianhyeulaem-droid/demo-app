# PoseCam – Nhật ký phát triển

## Trạng thái hiện tại

- Ứng dụng: React Native + Expo SDK 54.
- File chính: `App.js`.
- AI: DeepSeek, OpenAI GPT, Claude, Gemini. Mỗi AI có mã model tùy chỉnh riêng.
- Build IPA: `.github/workflows/ipa.yml`.
- Repo: [demo-app](https://github.com/vinguoianhyeulaem-droid/demo-app), nhánh `main`.

## Cấu trúc và chức năng chính

- `App.js`: xin quyền camera, chụp ảnh, gọi DeepSeek, hiển thị gợi ý dáng và lưu ảnh.
- `app.json`: cấu hình Expo, bundle identifier và quyền camera/thư viện ảnh.
- `package.json`: các dependency Expo/React Native.
- `.github/workflows/ipa.yml`: workflow build IPA trên macOS GitHub Actions.

## Lỗi / điểm cần lưu ý

### 1. Chưa có Git repository (đã xử lý)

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
| `59e6d41` | Ghi cách xử lý SSL | Dùng Schannel |
| `2cfadde` | Thêm GPT và Claude | Lưu key theo AI |
| `d58321d` | Thêm Google Gemini | Hỗ trợ ảnh |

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

- [x] Đã push code lên GitHub.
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

Hạn mức miễn phí tùy dự án. Nếu model mặc định không khả dụng, nhập mã model đọc ảnh khác trong Đổi AI.

### Kiểm tra

- VS Code Problems: không có lỗi trong `App.js`.
- `git diff --check`: không có lỗi khoảng trắng.

### 27/12/2026 — feat: allow custom vision models per provider

- Claude 3.5 Sonnet đã ngừng hoạt động; chuyển mặc định sang `claude-sonnet-5-5`.
- Đổi AI → chọn nhà cung cấp → nhập mã model đọc ảnh → Lưu và dùng. Xóa mã rồi lưu để về mặc định.
- SecureStore lưu `aiModels` riêng với `aiKeys`. Chọn AI đã lưu không tự thoát màn hình cấu hình nữa.
- Kiểm thử mô phỏng đạt: key DeepSeek cũ, đổi và khôi phục cấu hình, gửi đúng model cho 4 API, đặt lại mặc định. Chưa thử API thật hoặc iPhone.

### 27/12/2026 — fix: keep AI inputs visible above iOS keyboard

- Lỗi trên bản `a40a7bf`: bàn phím che ô nhập trong màn hình Đổi AI.
- Dùng KeyboardAvoidingView thay cho tự chỉnh inset bàn phím. Cuộn đến ô đang nhập khi đổi ô hoặc vùng hiển thị thay đổi. Kéo để ẩn bàn phím.
- Mô phỏng vị trí cuộn cho hai ô ở 5 chiều cao đạt. Cần thử trên iPhone: nhập key → chuyển sang model → bấm Lưu và dùng khi bàn phím mở.
