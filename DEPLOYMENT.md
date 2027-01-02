# Deploy Fabae qua Vercel và Render

Vercel phục vụ React và chuyển các đường dẫn API sang Render. Trình duyệt gửi cookie qua cùng domain với frontend. Socket.IO kết nối trực tiếp với backend qua WSS. PostgreSQL chạy trên Neon.

## 1. Backend trên Render

Tạo Web Service từ repo Fabae, đặt **Root Directory** là `backend`, **Language** là Docker và **Health Check Path** là `/health`. Render cấp một địa chỉ HTTPS cho service.

| Biến trên Render | Giá trị |
| --- | --- |
| `NODE_ENV` | `production` |
| `CLIENT_URL` | Origin Vercel cuối cùng, ví dụ `https://fabae-nhom.vercel.app` |
| `DATABASE_URL` | Chuỗi kết nối Neon có TLS |
| `ACCESS_TOKEN_SECRET` | Khóa ngẫu nhiên riêng cho bản host |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Thông tin Cloudinary cho các chức năng tải ảnh |
| `IMAGE_PROCESSOR_URL` | Endpoint `/process` của dịch vụ OpenCV để dùng các hiệu ứng chỉnh ảnh |

Tạo khóa bằng `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` và lưu trong phần Environment của Render. Backend tự chạy migration lên database đã cấu hình. Dùng một database riêng cho demo. Đặt `ADMIN_USERNAMES` trên Render nếu cần demo phân quyền.

Chỉ bật `TRUST_PROXY_HOPS=1` khi xác nhận service nhận request qua một proxy đáng tin cậy kiểm soát địa chỉ chuyển tiếp. Khi đi qua cả Vercel và Render, kiểm tra lại việc đếm theo IP từ hai mạng. Có thể đặt thêm một quy tắc WAF của Vercel đếm theo IP cho `POST /api/auth/signin`, ví dụ 10 lượt trong 10 phút. [Vercel WAF Rate Limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

## 2. Frontend trên Vercel

Tạo project từ cùng repo và chọn **Root Directory** là `frontend`. Tệp `frontend/vercel.json` cấu hình build Vite, chuyển tiếp API và ảnh, thêm header bảo mật và hỗ trợ mở trực tiếp các trang React. Khi chạy trên Vercel, frontend lấy địa chỉ Socket.IO từ đích chuyển tiếp `/api`. Nếu đổi backend Render, cập nhật các đích chuyển tiếp và địa chỉ HTTPS/WSS trong CSP ở cùng tệp.

Đặt `VITE_GIPHY_API_KEY` trên Vercel nếu cần GIF. Các khóa Gemini, OpenAI, Cloudinary, khóa JWT và chuỗi kết nối database thuộc môi trường Render. Dùng URL Vercel ổn định cho `CLIENT_URL` để refresh, đăng xuất và kết nối Socket.IO dùng cùng origin đã đăng ký.

## 3. Kiểm tra trên địa chỉ HTTPS

- Mở trực tiếp `/signin`, đăng nhập và tải lại trang. Kiểm tra cookie refresh có `HttpOnly`, `Secure`, `SameSite=Lax` và response API có `Cache-Control: private, no-store`.
- Mở hai tài khoản demo, kiểm tra tin nhắn đến theo thời gian thực và kết nối Socket.IO qua WSS.
- Kiểm tra giới hạn mở kết nối Socket.IO. Mỗi IP được mở tối đa 30 kết nối mới trong cửa sổ 60 giây. Kết nối đang mở vẫn tiếp tục hoạt động. Bộ đếm nằm trong bộ nhớ của từng tiến trình, nên cần kiểm tra IP qua proxy trên bản host.
- Xác nhận tài khoản thường gọi API admin nhận `403`, phiên bị thu hồi sau đăng xuất và lượt đăng nhập vượt ngưỡng nhận `429`.
- Kiểm tra CSP và các header trên trang frontend. Thử GIF nếu đã thêm khóa GIPHY.

Ảnh mới trên bản host được lưu vào Cloudinary. Ảnh chat, Story và thư viện dùng chế độ `authenticated`. Backend kiểm tra quyền xem rồi mới đọc ảnh từ Cloudinary. Ảnh avatar và theme dùng URL công khai như trên giao diện hiện tại. Backend xác minh ảnh tải lên bằng Sharp. OpenCV phục vụ các hiệu ứng chỉnh ảnh.

Để chuyển ảnh cũ, cấu hình Cloudinary ở backend rồi chạy `node scripts/migrate-images-to-cloudinary.js` từ thư mục `backend`. Script giữ tên ảnh và bản sao cục bộ. Nếu ảnh nằm trong bản sao một volume Docker, truyền đường dẫn bản sao ấy làm tham số. Cơ sở dữ liệu chứa các tin nhắn, Story và mục thư viện tương ứng được chuyển riêng.

Luồng gửi email đặt lại mật khẩu trên production cần tích hợp dịch vụ email.
