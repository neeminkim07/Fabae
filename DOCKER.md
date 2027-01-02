# Chạy Fabae bằng Docker

Cài Docker Desktop với Docker Compose và bật Docker Engine. Từ thư mục gốc dự án chạy

    node scripts/setup-docker.mjs
    docker compose up --build -d
    docker compose ps

Mở [http://localhost:5173](http://localhost:5173). Script chỉ tạo .env khi chưa có, với mật khẩu và khóa ngẫu nhiên. Docker Compose đọc tệp này ở thư mục gốc. Giữ kín tệp, không đưa lên Git. Có thể đổi FABAE_PORT trong .env nếu cổng 5173 đang được sử dụng.

Frontend Nginx chuyển tiếp API và WebSocket đến backend. PostgreSQL và OpenCV chỉ mở trong mạng Compose. Backend tự chạy migration khi khởi động. Dữ liệu Docker độc lập với PostgreSQL đang chạy trên Windows. Hai volume lưu database và ảnh cục bộ qua các lần khởi động. Khi cấu hình Cloudinary, ảnh mới được tải lên Cloudinary.

    docker compose logs -f
    docker compose stop
    docker compose up -d

Không dùng docker compose down -v nếu muốn giữ dữ liệu. docker compose down giữ volume.

## Tính năng tùy chọn

Điền khóa GIPHY, Cloudinary, OpenAI hoặc Gemini vào .env ở thư mục gốc nếu cần các tính năng tương ứng. GIPHY được nhúng vào bản frontend khi build. Sau khi thay khóa này, chạy lại docker compose up --build -d. Với biến backend, chạy lại docker compose up -d để áp dụng.

Tạo tài khoản rồi điền username vào ADMIN_USERNAMES nếu cần quyền quản trị. Với Web Push khi triển khai thật, thay VAPID_SUBJECT bằng địa chỉ liên hệ thật và cấu hình HTTPS. Cấu hình này dành cho chạy local qua localhost.

## Khi phát triển

Sau khi sửa mã nguồn, chạy docker compose up --build -d để tạo lại image. Nếu cần hot reload, có thể dùng quy trình chạy trực tiếp trong [HUONG-DAN-CLONE.md](HUONG-DAN-CLONE.md).
