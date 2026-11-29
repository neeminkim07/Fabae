# Chạy Fabae với PostgreSQL riêng

Fabae dùng PostgreSQL qua `DATABASE_URL`. PostgreSQL hiện có trên cổng `5432` và các server khác không bị sửa. Instance riêng đang dùng cho dự án chạy trên `127.0.0.1:5436`, với data directory hiện có trong `%LOCALAPPDATA%\Moji\PostgreSQL16-5436`. Tên data directory và database `moji_utf8` được giữ nguyên để không làm gián đoạn dữ liệu local.

pgAdmin4 là công cụ quản lý kết nối, không tự khởi tạo PostgreSQL server. Script bên dưới dò phiên bản PostgreSQL đã cài và tạo instance riêng, tạo database `moji_utf8` với encoding UTF-8, đặt mật khẩu ngay trên máy bạn, rồi ghi `DATABASE_URL` vào `backend/.env`. Mật khẩu không được gửi cho mình hay in ra màn hình.

## Tạo instance riêng

Mở PowerShell tại thư mục `backend` và chạy:

```powershell
.\scripts\setup-local-postgres.ps1
```

Nhập mật khẩu mới ít nhất 12 ký tự hai lần khi được hỏi. Cổng `5436` phải còn trống. Instance chỉ lắng nghe trên `127.0.0.1`, không mở ra mạng bên ngoài. PostgreSQL local không có phí dịch vụ.

## Đăng ký trong pgAdmin4

Trong Object Explorer, nhấp phải **Servers → Register → Server…**. Điền:

- **General → Name:** `Moji PostgreSQL 16`
- **Connection → Host name/address:** `127.0.0.1`
- **Port:** `5436`
- **Maintenance database:** `postgres`
- **Username:** `postgres`
- **Password:** mật khẩu vừa tạo

Database `moji_utf8` đã được script tạo. Backend tự tạo các bảng trong database khi khởi động.

## Chạy ứng dụng

Chạy `npm run dev` trong `backend`, sau đó chạy `npm run dev` trong `frontend`. Tài khoản MongoDB cũ không được tự chuyển sang database mới; hãy đăng ký tài khoản Fabae mới.
