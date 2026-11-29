# Hướng dẫn clone và chạy Fabae trên Windows

Tài liệu này dành cho thành viên clone Fabae về máy Windows để chạy thử ở chế độ local. Mỗi máy có PostgreSQL và tài khoản riêng; database của người này không tự chia sẻ với người khác qua Git.

## 1. Yêu cầu trước khi bắt đầu

Cài đặt các công cụ sau:

- **Git** để tải mã nguồn.
- **Node.js 20.19 trở lên hoặc 22.12 trở lên**.
- **PostgreSQL** có các công cụ initdb, pg_ctl, createdb và psql trong thư mục cài đặt, ví dụ C:\Program Files\PostgreSQL\18\bin. Script tự nhận diện phiên bản đã cài và ưu tiên cụm Fabae đã khởi tạo.
- **pgAdmin 4** là tùy chọn, chỉ dùng để xem/quản lý database bằng giao diện.

Cổng `5436` phải còn trống. PostgreSQL và pgAdmin là phần mềm miễn phí; hướng dẫn này không yêu cầu dịch vụ trả phí.

## 2. Clone dự án từ Git

Lấy địa chỉ repository từ người quản lý dự án, sau đó chạy trong PowerShell:

```powershell
git clone <dia-chi-repository> Fabae
cd Fabae
```

Thay `<dia-chi-repository>` bằng địa chỉ Git thật, ví dụ địa chỉ HTTPS hoặc SSH của repository.

## 3. Cài dependencies và tạo cấu hình backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
notepad .env
```

Trong `backend/.env`:

- Giữ `PORT=5001`.
- Giữ `CLIENT_URL=http://localhost:5173`.
- Thay `ACCESS_TOKEN_SECRET` bằng một chuỗi ngẫu nhiên riêng cho máy này. Có thể tạo chuỗi bằng lệnh sau, rồi chép kết quả vào file `.env`:

  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- Chưa cần cấu hình các biến `CLOUDINARY_*` nếu chỉ muốn chạy thử đăng nhập và chat. Tính năng upload avatar lên Cloudinary cần thông tin Cloudinary hợp lệ.

Không gửi file `.env` lên Git và không gửi mật khẩu/secret qua chat. Chỉ commit `.env.example`, vì file mẫu không chứa thông tin bí mật.

## 4. Khởi tạo PostgreSQL lần đầu

Đảm bảo file `backend/.env` đã tồn tại, sau đó chạy từ thư mục `backend`:

```powershell
.\scripts\setup-local-postgres.ps1
```

Trên máy mới, script sẽ hỏi tạo mật khẩu PostgreSQL và yêu cầu nhập lại. Mật khẩu không hiển thị khi gõ. Script sẽ:

1. Khởi tạo PostgreSQL riêng trên `127.0.0.1:5436`.
2. Tạo database `moji_utf8` với encoding UTF-8.
3. Cập nhật `DATABASE_URL` trong `backend/.env`.

Backend tự tạo các bảng khi chạy lần đầu. Nếu PowerShell chặn chạy script, dùng lệnh sau thay thế:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-local-postgres.ps1
```

Script tự dò phiên bản PostgreSQL dưới C:\Program Files\PostgreSQL. Nếu PostgreSQL được cài ở đường dẫn khác hoặc cổng `5436` đã được chương trình khác sử dụng, cần chỉnh cấu hình/script trước khi chạy.

## Tạo database riêng khi cụm PostgreSQL đã được khởi tạo

Nếu setup-local-postgres.ps1 đã khởi tạo và chạy PostgreSQL nhưng dừng ở bước tạo database, không xóa data directory. Chạy script riêng sau trong thư mục backend:

    .\scripts\create-moji-db.ps1

Nhập mật khẩu PostgreSQL đã tạo trước đó. Script tìm cụm PostgreSQL đã khởi tạo, tạo database moji_utf8 với encoding UTF-8 nếu đang thiếu, kiểm tra encoding nếu database đã có, rồi cập nhật DATABASE_URL trong backend/.env. Backend tự tạo các bảng khi được chạy.
## 5. Chạy backend

Sau khi script báo PostgreSQL đã sẵn sàng, vẫn tại `backend`:

```powershell
npm run dev
```

Giữ cửa sổ terminal này mở. Khi kết nối thành công, log sẽ báo backend đã kết nối PostgreSQL và chạy trên cổng `5001`.

## 6. Chạy frontend

Mở **một cửa sổ PowerShell khác** tại thư mục dự án:

```powershell
cd Fabae\frontend
npm install
```

Kiểm tra `frontend/.env.development` có hai giá trị sau:

```dotenv
VITE_API_URL=http://localhost:5001/api
VITE_SOCKET_URL=http://localhost:5001
```

Sau đó chạy frontend:

```powershell
npm run dev
```

Mở địa chỉ Vite in trong terminal, thường là <http://localhost:5173>. Đăng ký tài khoản mới để bắt đầu. Tài khoản từ MongoDB cũ hoặc từ database trên máy thành viên khác không tự được chuyển sang database local này.

## 7. Khởi động vào những lần sau

Nếu chỉ tắt frontend/backend nhưng PostgreSQL vẫn đang chạy, không cần chạy lại script thiết lập. Mở hai terminal và chạy lại `npm run dev` trong `backend` và `frontend`.

Nếu đã tắt hoặc khởi động lại máy tính, PostgreSQL hiện chưa được cấu hình tự khởi động. Khi đó:

1. Mở PowerShell trong `Fabae\backend`.
2. Chạy `.\scripts\setup-local-postgres.ps1`.
3. Nhập mật khẩu PostgreSQL hiện có khi được hỏi.
4. Khi script báo database đã sẵn sàng, chạy `npm run dev`.
5. Mở terminal khác, chạy `npm run dev` trong `frontend`.

Chạy script trên database đã tạo sẽ khởi động lại cụm database hiện có; không xóa database và không tạo lại tài khoản từ đầu. Có thể cấu hình PostgreSQL thành Windows service để tự khởi động, nhưng việc đó phải thực hiện riêng trên từng máy.

## 8. Xử lý lỗi thường gặp

### `connect ECONNREFUSED 127.0.0.1:5436`

PostgreSQL chưa chạy hoặc không lắng nghe tại cổng `5436`. Dừng backend bằng `Ctrl+C`, chạy `.\scripts\setup-local-postgres.ps1` trong thư mục `backend`, đợi báo sẵn sàng rồi chạy lại `npm run dev`.

Nếu script đã dừng trước khi tạo database với lỗi PowerShell gọi `Trim()` trên giá trị null, không xóa thư mục dữ liệu. Cập nhật mã nguồn/script mới nhất rồi chạy lại setup script và nhập mật khẩu PostgreSQL vừa tạo; script sẽ tạo database còn thiếu và cập nhật `.env`.

### `Port 5436 is already in use`

Một chương trình khác đang sử dụng cổng `5436`. Đóng PostgreSQL instance khác dùng cổng đó hoặc phối hợp với nhóm để chọn cổng trống và cập nhật nhất quán script cùng `DATABASE_URL`.

### Script báo không tìm thấy `initdb.exe` hoặc `pg_ctl.exe`

Cài PostgreSQL hoặc chỉnh giá trị pgRoot trong backend/scripts/setup-local-postgres.ps1 thành thư mục PostgreSQL trên máy.

### Backend báo sai mật khẩu PostgreSQL

Chạy script setup và nhập đúng mật khẩu đã tạo trên máy này. Script cập nhật `DATABASE_URL` trong `backend/.env` bằng mật khẩu nhập vào; không chép `.env` từ máy thành viên khác.

### Frontend mở được nhưng không gọi được API/socket

Kiểm tra backend vẫn đang chạy ở `http://localhost:5001`, frontend dùng đúng hai biến `VITE_API_URL` và `VITE_SOCKET_URL` ở trên, rồi khởi động lại Vite sau khi sửa file cấu hình.

## 9. Những điều không nên đưa lên Git

- `backend/.env` và mật khẩu PostgreSQL.
- `ACCESS_TOKEN_SECRET` thật.
- Cloudinary API secret hoặc các credential dịch vụ khác.
- `node_modules`, file build và dữ liệu người dùng.

Không đưa secret vào biến frontend có tiền tố `VITE_`: các giá trị đó được gửi xuống trình duyệt và người dùng có thể xem được.

## 10. Giới hạn khi chạy local

Mỗi người chạy database trên máy mình nên dữ liệu, tài khoản và tin nhắn là riêng. Muốn nhiều máy cùng sử dụng chung dữ liệu cần triển khai backend và database ở một máy chủ có thể truy cập chung; clone repository không tự tạo một hệ thống dùng chung.

