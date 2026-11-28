# Kế hoạch đồ án Fabae: mạng xã hội ảnh và nhắn tin

> **Định hướng:** phát triển Fabae thành ứng dụng web chia sẻ ảnh và nhắn tin lấy cảm hứng từ Snapchat, với quy mô phù hợp đồ án sinh viên. Tập trung vào ba học phần: Ngôn ngữ kịch bản (PERN), Xử lý ảnh và Bảo mật web an toàn. Đây là kế hoạch sản phẩm; các tính năng chưa có cần được triển khai và kiểm thử trước khi giới thiệu là hoàn thành.

## 1. Tóm tắt đề tài

**Tên đề tài đề xuất:** *Xây dựng ứng dụng Fabae chia sẻ ảnh và nhắn tin thời gian thực trên nền tảng PERN, tích hợp chỉnh sửa ảnh cơ bản và các biện pháp bảo mật web.*

Người dùng có thể tạo tài khoản, kết bạn, chụp hoặc tải ảnh lên, thêm chữ/emoji/nét vẽ và hiệu chỉnh ảnh trước khi gửi. Ảnh có thể được gửi trong cuộc trò chuyện hoặc đăng thành Story có thời hạn. Quản trị viên quản lý tài khoản và xử lý nội dung bị báo cáo.

### Mục tiêu

1. Hoàn thiện một ứng dụng web có luồng đăng ký, kết bạn, chat và chia sẻ ảnh hoạt động được.
2. Thể hiện rõ PERN: React ở giao diện; Express và Node.js ở API; PostgreSQL lưu dữ liệu quan hệ.
3. Cài đặt một bộ công cụ chỉnh ảnh cơ bản có thể thao tác và xem trước ngay trên giao diện.
4. Áp dụng các biện pháp bảo mật phù hợp với ứng dụng, đồng thời trình bày được rủi ro, cách kiểm tra và giới hạn.
5. Giữ phạm vi đủ nhỏ để hoàn thành, trình diễn và bảo trì trong khuôn khổ đồ án.

## 2. Phạm vi sản phẩm

### Trong phạm vi

- Tài khoản, đăng nhập/đăng xuất, quên và đặt lại mật khẩu.
- Hồ sơ cá nhân và cài đặt quyền riêng tư cơ bản.
- Tìm kiếm người dùng, gửi/nhận lời mời kết bạn.
- Chat trực tiếp; ưu tiên hoàn thiện chat nhóm đang có sau khi luồng trực tiếp ổn định.
- Gửi ảnh trong chat; tạo Story ảnh và tự ẩn Story sau thời hạn cấu hình, ví dụ 24 giờ.
- Chụp ảnh bằng camera thiết bị hoặc chọn ảnh có sẵn, chỉnh ảnh, xem trước và gửi.
- Thông báo lời mời kết bạn, tin nhắn mới và hoạt động liên quan.
- Lưu ảnh đã gửi hoặc ảnh nháp vào thư viện cá nhân theo chính sách lưu trữ được mô tả rõ.
- Quản trị tài khoản, xem báo cáo vi phạm và ẩn nội dung vi phạm.
- Nhật ký hành động quản trị tối thiểu để phục vụ kiểm tra.

### Không nằm trong phiên bản đầu

- Gọi video/thoại, livestream, bản đồ/GIS, blockchain, bộ lọc AR nhận diện khuôn mặt.
- Mã hóa đầu cuối (E2EE), khôi phục tài khoản qua SMS, hệ thống gợi ý nội dung phức tạp.
- Hạ tầng triển khai trả phí. Phát triển và trình diễn bằng dịch vụ/môi trường miễn phí hoặc local; không đưa thông tin bí mật thật vào Git.

## 3. Đối tượng và phân quyền

| Vai trò | Quyền chính |
|---|---|
| Khách chưa đăng nhập | Đăng ký, đăng nhập, yêu cầu đặt lại mật khẩu |
| Người dùng | Quản lý hồ sơ, bạn bè, chat, ảnh/Story của mình; báo cáo nội dung; điều chỉnh quyền riêng tư |
| Quản trị viên | Xem bảng điều khiển, xử lý báo cáo, khóa/mở khóa tài khoản, ẩn nội dung theo quy trình và xem nhật ký quản trị |

Quản trị viên không được xem mật khẩu. Quyền admin phải được cấp có kiểm soát ở phía backend, không dựa vào một cờ do trình duyệt tự gửi. Tách khu vực `/admin` và chặn cả giao diện lẫn API theo vai trò.

## 4. Danh sách 15 màn hình/form

Đề xuất 15 màn hình chính dưới đây. Một màn hình có thể chứa nhiều tab hoặc hộp thoại phụ để giữ số lượng trong yêu cầu đồ án.

| # | Màn hình | Người dùng và nội dung chính |
|---:|---|---|
| 1 | **Đăng ký** | Tên hiển thị, username, email, mật khẩu, xác nhận mật khẩu, đồng ý điều khoản; báo lỗi hợp lệ ngay tại trường. |
| 2 | **Đăng nhập** | Email/username, mật khẩu, hiện/ẩn mật khẩu, ghi nhớ phiên theo chính sách, liên kết quên mật khẩu. |
| 3 | **Quên/đặt lại mật khẩu** | Nhập email để yêu cầu; trang đặt mật khẩu mới qua token dùng một lần, có hạn sử dụng. Có thể là hai trạng thái của cùng một route. |
| 4 | **Trang chủ / Story** | Thanh điều hướng, Story của bạn bè, ảnh mới, trạng thái chưa xem; nút mở camera/tải ảnh. MVP có thể chỉ có Story ảnh, chưa cần feed thuật toán. |
| 5 | **Hồ sơ cá nhân** | Avatar, username, tên hiển thị, bio, thống kê bạn bè/Story; sửa hồ sơ và xem nội dung của chính mình. |
| 6 | **Bạn bè** | Danh sách bạn, tìm người, lời mời đã gửi/đã nhận, chấp nhận/từ chối/hủy/kết bạn. |
| 7 | **Danh sách cuộc trò chuyện** | Chat gần đây, tìm kiếm, tin chưa đọc, trạng thái hoạt động nếu có; tạo chat mới. |
| 8 | **Chi tiết trò chuyện** | Tin nhắn realtime, ảnh, emoji, trạng thái gửi/đã xem, chọn thời hạn xem ảnh; quyền truy cập phải kiểm tra theo thành viên. |
| 9 | **Thông báo** | Lời mời kết bạn, tin nhắn mới, Story; đánh dấu đã đọc và mở đúng nội dung. |
| 10 | **Camera / tải ảnh** | Xin quyền camera có giải thích, chụp ảnh hoặc chọn file; hiển thị hướng dẫn khi trình duyệt/thiết bị không hỗ trợ camera. |
| 11 | **Trình chỉnh sửa ảnh** | Canvas xem trước; thêm chữ, emoji, vẽ bằng bút/tẩy, chỉnh độ sáng/tương phản, làm mờ, xoay/cắt, hoàn tác/làm lại. |
| 12 | **Thư viện / Kho lưu trữ** | Ảnh nháp và nội dung người dùng chọn lưu; lọc theo ngày/loại; xem, xóa. Phân biệt rõ ảnh tạm trong chat với ảnh đã lưu. |
| 13 | **Cài đặt và quyền riêng tư** | Đổi mật khẩu, danh sách phiên/đăng xuất phiên, ai có thể liên hệ/xem Story, chặn người dùng, xóa tài khoản theo quy trình xác nhận. |
| 14 | **Admin: Bảng điều khiển** | Tổng quan số người dùng, báo cáo đang chờ, nội dung bị gắn cờ; chỉ số tối thiểu, không cần biểu đồ phức tạp. |
| 15 | **Admin: Kiểm duyệt** | Danh sách báo cáo, xem ngữ cảnh cần thiết, quyết định bỏ qua/ẩn nội dung/cảnh cáo/khóa tài khoản, ghi lý do và lưu lịch sử xử lý. |

**Admin bổ sung nếu còn thời gian:** trang quản lý tài khoản riêng (tìm, lọc, khóa/mở khóa) có thể là tab trong màn hình 14 hoặc 15 để không tăng phạm vi. Không xây một hệ thống admin độc lập.

## 5. Luồng nghiệp vụ trọng tâm

### 5.1 Chia sẻ một ảnh trong chat

1. Người dùng mở camera hoặc chọn một ảnh.
2. Trình duyệt kiểm tra sơ bộ định dạng/kích thước và tạo bản xem trước.
3. Người dùng chỉnh sửa trên canvas, xem kết quả, chọn chat và thời hạn xem nếu là ảnh tạm.
4. Backend xác thực phiên, kiểm tra quyền gửi vào cuộc trò chuyện, xác minh file và giới hạn tài nguyên.
5. Backend xử lý/lưu ảnh và tạo bản ghi nội dung ảnh; PostgreSQL lưu chủ sở hữu, đường dẫn, kích thước, thời điểm tạo/hết hạn và conversation.
6. Socket.IO báo cho thành viên cuộc trò chuyện. Khi hết hạn, backend đánh dấu ảnh hết hạn và chạy tác vụ dọn file theo chính sách.

### 5.2 Tạo Story

1. Chọn/chụp ảnh, chỉnh ảnh, nhập chú thích tùy chọn.
2. Chọn đối tượng được xem theo cài đặt quyền riêng tư.
3. Backend lưu `expires_at`; API chỉ trả Story còn hiệu lực và người xem được phép xem.
4. Tác vụ định kỳ đánh dấu hết hạn và dọn file sau khoảng đệm phù hợp.

**Lưu ý sản phẩm:** “tự biến mất” là hành vi của ứng dụng, không đảm bảo người nhận không chụp màn hình hoặc lưu lại bằng cách khác. Nêu giới hạn này trong thuyết minh; không gọi đó là bảo vệ tuyệt đối.

### 5.3 Xử lý báo cáo

1. Người dùng gửi báo cáo về ảnh, Story, tin nhắn hoặc tài khoản kèm lý do.
2. Admin xem hàng đợi và phần ngữ cảnh tối thiểu cần thiết.
3. Admin chọn cách xử lý, nhập lý do; hệ thống ghi người xử lý, thời điểm và đối tượng.
4. Người báo cáo nhận trạng thái xử lý phù hợp, không tiết lộ thông tin riêng của người bị báo cáo.

## 6. Chỉnh sửa và xử lý ảnh

### Bộ tính năng đề xuất

| Nhóm | Chức năng MVP | Cách thể hiện trong đồ án |
|---|---|---|
| Chú thích | Thêm chữ, đổi màu/cỡ chữ, di chuyển và xoay chữ | Đối tượng chữ nằm trên canvas; xuất ảnh đã ghép khi người dùng lưu/gửi |
| Emoji/sticker | Chèn emoji, di chuyển, đổi kích cỡ | Emoji là lớp phủ có thể kéo thả |
| Vẽ | Bút, chọn màu/độ dày, tẩy, hoàn tác/làm lại | Nét vẽ trên canvas; lưu trạng thái thao tác để undo/redo |
| Điều chỉnh | Độ sáng, tương phản, độ bão hòa | Thanh trượt cập nhật xem trước; lưu thông số hiệu ứng |
| Làm mờ | Chọn vùng hoặc dùng cọ làm mờ | MVP nên làm cọ làm mờ cục bộ; giữ nguyên ảnh gốc để có thể sửa lại |
| Cắt/xoay | Cắt ảnh, xoay 90 độ, lật ảnh | Xuất đúng kích thước, xử lý hướng EXIF |

### Cách triển khai phù hợp

- **Trên React:** dùng HTML Canvas API để hiển thị ảnh, lớp chữ/emoji/nét vẽ và cho xem trước tức thời. Lưu trạng thái chỉnh sửa dưới dạng các thao tác/metadata trong phiên; không bắt buộc lưu ảnh sau mỗi lần kéo thanh trượt.
- **Xuất ảnh:** tạo blob JPEG/PNG/WebP từ canvas khi bấm “Gửi/Lưu”. Giữ ảnh gốc tạm trong trình duyệt cho tới khi người dùng xác nhận.
- **Trên Node/Express:** kiểm tra và chuẩn hóa ảnh tải lên; có thể dùng `sharp` để giới hạn kích thước, chuyển định dạng, tạo thumbnail và loại metadata EXIF nhạy cảm. Canvas là phần tương tác; `sharp` là tối ưu hóa phía server, không thay thế phần thuật toán cần trình bày.
- **Bằng chứng học phần:** giải thích công thức/hiệu ứng đã chọn, cho thấy ảnh trước–sau, thông số đầu vào và kết quả. Không chỉ đặt CSS filter lên thẻ ảnh rồi gọi đó là xử lý ảnh.
- **Phạm vi khuyến nghị:** làm tốt chữ, emoji, vẽ/undo, sáng/tương phản và một kiểu làm mờ. Cắt/xoay là phần bổ sung nếu còn thời gian.

Ảnh nên nằm ở storage (khi phát triển có thể dùng Cloudinary đã có trong backend hoặc thư mục local không public trực tiếp); PostgreSQL lưu URL/khóa lưu trữ và metadata, tránh lưu byte ảnh trong bảng. Với nội dung nhạy cảm hoặc ảnh chat tạm thời, dùng URL có quyền truy cập/thời hạn; không giả định URL công khai là riêng tư.

## 7. Kiến trúc PERN đề xuất

```mermaid
flowchart LR
    U[Trình duyệt: React + TypeScript] -->|HTTPS REST API| E[Express + Node.js]
    U <-->|Socket.IO| E
    E -->|SQL tham số hóa| P[(PostgreSQL)]
    E -->|kiểm tra, chuẩn hóa, thumbnail| S[Image storage]
    U -->|Canvas: chỉnh sửa và xem trước| U
    E --> A[Email reset mật khẩu tùy chọn]
```

### Thành phần hiện có được tận dụng

- Frontend hiện dùng React, TypeScript, Vite, React Router, Zustand, Axios và Socket.IO client.
- Backend hiện dùng Express/Node.js, PostgreSQL (`pg`), Socket.IO, bcrypt, JWT, cookie-parser và Cloudinary SDK.
- Các chức năng đã có dấu hiệu/tệp triển khai: đăng ký/đăng nhập, chat, bạn bè, hồ sơ và avatar. Kế hoạch là mở rộng và hoàn thiện chúng, không dựng lại từ đầu.
- Cần rà soát hiện trạng trước khi chốt phạm vi coding: đặc biệt upload ảnh, chính sách phiên, phân quyền theo hội thoại và xử lý lỗi.

### Các miền dữ liệu PostgreSQL cần có

Tên/cột là gợi ý thiết kế, cần điều chỉnh theo schema đang có và dùng migration có phiên bản khi triển khai:

- `users`: username/email duy nhất, password hash, tên hiển thị, avatar, bio, role, trạng thái tài khoản, thời điểm tạo.
- `sessions`: hash refresh token hoặc mã phiên, user, hết hạn/thu hồi; tránh lưu refresh token dạng dùng được trực tiếp nếu có thể.
- `friend_requests`, `friends`, `blocked_users`: quan hệ kết bạn, chặn và trạng thái.
- `conversations`, `conversation_participants`, `messages`: hội thoại, thành viên, nội dung, loại tin, thời điểm tạo/đã xem/hết hạn.
- `media_assets`: chủ sở hữu, storage key, MIME đã xác minh, kích thước, hash tùy nhu cầu, thời điểm hết hạn/trạng thái.
- `stories`, `story_views`: chủ sở hữu, ảnh, audience, `expires_at`, người xem.
- `notifications`: người nhận, loại, đối tượng, trạng thái đọc.
- `reports`, `moderation_actions`, `admin_audit_logs`: báo cáo, quyết định xử lý, ai làm và khi nào.
- `password_reset_tokens`: chỉ lưu token hash, thời hạn và trạng thái sử dụng; token chỉ dùng một lần.

Mọi liên kết quan hệ cần khóa ngoại, ràng buộc duy nhất/check và index theo truy vấn thường dùng. Dùng migration thay vì chỉ dựa vào `CREATE TABLE IF NOT EXISTS` khi schema bắt đầu thay đổi qua nhiều phiên bản.

## 8. API và sự kiện dự kiến

Các route dưới đây là nhóm nghiệp vụ tham khảo, không phải cam kết phải tạo đúng từng URL.

| Nhóm | Ví dụ nghiệp vụ |
|---|---|
| Auth | signup, signin, signout, refresh, forgot-password, reset-password |
| Users/settings | hồ sơ của tôi, sửa hồ sơ, tìm người, đổi mật khẩu, cài đặt riêng tư, chặn/bỏ chặn |
| Friends | gửi/chấp nhận/từ chối/hủy yêu cầu, danh sách bạn bè |
| Conversations/messages | danh sách chat, tạo chat, lấy tin nhắn theo trang, gửi text/ảnh, đánh dấu đã xem |
| Media | upload, lấy metadata, truy cập ảnh sau khi kiểm tra quyền, xóa ảnh của mình |
| Stories | tạo, danh sách Story được phép xem, đánh dấu đã xem, xóa Story của mình |
| Notifications | danh sách, đánh dấu đã đọc |
| Reports/admin | tạo báo cáo, danh sách chờ xử lý, quyết định xử lý, khóa/mở khóa tài khoản |

Socket.IO chỉ nên phát sự kiện đến các room mà người dùng đã được xác thực và có quyền tham gia. Có thể dùng các sự kiện như `message:new`, `message:seen`, `notification:new`, `story:new`; dữ liệu gửi qua socket không thay thế việc kiểm tra quyền trong API.

## 9. Bảo mật web: yêu cầu và tiêu chí

| Rủi ro | Biện pháp cần triển khai |
|---|---|
| Mật khẩu bị lộ | Hash bằng bcrypt với work factor phù hợp; giới hạn thử đăng nhập; không log mật khẩu/token. |
| Token bị đánh cắp | Access token ngắn hạn; refresh token trong cookie `HttpOnly`, `Secure` khi HTTPS, `SameSite` phù hợp; xoay vòng/thu hồi phiên; chống CSRF nếu dùng cookie cho API xác thực. |
| Truy cập chéo dữ liệu (IDOR) | Với từng request chat, ảnh, Story, profile riêng tư: kiểm tra quyền sở hữu/thành viên ở backend, không dựa vào ID được gửi từ client. |
| SQL injection | Dùng truy vấn tham số hóa với `pg`; không nối chuỗi input vào SQL. |
| XSS | Render nội dung người dùng dưới dạng text; làm sạch nội dung rich text nếu có; cấu hình CSP và security headers. |
| CSRF/CORS | CORS chỉ cho origin frontend cần thiết; credentials cấu hình có chủ đích; token CSRF hoặc chiến lược SameSite phù hợp. CORS không thay thế xác thực. |
| Upload file độc hại | Giới hạn kích thước/kích thước pixel; kiểm tra chữ ký file và decode ảnh; allowlist định dạng; đổi tên/key ngẫu nhiên; không thực thi/serve SVG tùy tiện; timeout và giới hạn số lần upload. |
| Lộ ảnh riêng tư | Backend xác thực quyền trước khi cấp ảnh hoặc URL ký ngắn hạn; không dùng đường dẫn đoán được; dọn file hết hạn theo lịch. |
| Lạm dụng admin | Role kiểm tra ở server; tài khoản admin riêng; ghi audit log; xác nhận hành động khóa/ẩn; hạn chế dữ liệu hiển thị. |
| Lộ bí mật cấu hình | `.env` nằm ngoài Git, có `.env.example` chỉ chứa tên biến; thay khóa đã bị lộ; không gửi API secret về trình duyệt. |
| Lỗi làm lộ thông tin | Trả thông báo phù hợp cho client; log kỹ thuật ở server nhưng loại token, mật khẩu, nội dung riêng tư không cần thiết. |

**Giới hạn cần nói rõ:** dự án môn học không nên tuyên bố “an toàn tuyệt đối” hoặc “mã hóa đầu cuối” nếu chưa triển khai và đánh giá đúng. Bảo mật là các biện pháp cụ thể cùng bằng chứng kiểm thử.

## 10. Yêu cầu phi chức năng và tiêu chí nghiệm thu

- Giao diện tiếng Việt, responsive tối thiểu cho desktop và màn hình điện thoại.
- Người dùng không truy cập được trang/API riêng tư khi chưa đăng nhập.
- Người không thuộc cuộc trò chuyện không lấy được tin nhắn hoặc ảnh bằng cách đổi ID.
- Đăng ký từ chối email/username trùng và input sai định dạng; lỗi hiển thị dễ hiểu.
- Chỉnh ảnh hỗ trợ xem trước, undo/redo và xuất ảnh; ảnh xuất được gửi lên và hiển thị lại trong chat.
- Người nhận không được xem ảnh hết hạn qua API thường; tiến trình dọn dẹp có thể chạy lại an toàn.
- Story chỉ hiện với người nằm trong audience và biến mất khỏi danh sách khi hết hạn.
- Báo cáo được tạo, admin xử lý được, mọi quyết định xử lý có actor/time/reason.
- Hệ thống không ghi password, reset token hoặc refresh token có thể sử dụng vào log.
- Có tài liệu chạy local bằng PostgreSQL, seed dữ liệu demo không nhạy cảm và tài khoản demo riêng.

## 11. Kế hoạch thực hiện theo giai đoạn

| Giai đoạn | Công việc | Kết quả để chuyển bước |
|---|---|---|
| 0. Khảo sát và chốt phạm vi | Chạy frontend/backend, lập danh sách chức năng đang hoạt động, kiểm tra schema và các luồng auth/chat/upload. Chốt 15 màn hình, wireframe và acceptance criteria. | Sơ đồ use case, sitemap, backlog MVP; biết phần nào tái sử dụng được. |
| 1. Nền tảng PERN | Chuẩn hóa cấu hình local, migration/schema, response/error format, auth/session, role và validation. | Có thể đăng ký, đăng nhập, đăng xuất; schema dựng lại được từ đầu. |
| 2. Luồng xã hội và chat | Hoàn thiện hồ sơ, tìm/kết bạn, chat trực tiếp realtime, phân trang tin nhắn, thông báo tối thiểu. | Hai tài khoản demo kết bạn và nhắn tin được; server kiểm tra quyền hội thoại. |
| 3. Ảnh và editor | Chọn/chụp ảnh, Canvas editor, xuất ảnh, backend validate/resize, hiển thị ảnh trong chat. | Chụp/tải → chỉnh → gửi → người nhận xem được; có demo trước/sau thuật toán. |
| 4. Story và thư viện | Audience, thời hạn, thư viện cá nhân, API lọc nội dung hết hạn, tác vụ dọn dẹp. | Story chỉ hiện đúng đối tượng, hết hạn theo quy tắc; phân biệt nội dung lưu và nội dung tạm. |
| 5. Admin và bảo mật | Báo cáo, hàng đợi moderation, khóa tài khoản, audit log; hoàn thiện rate limit, security headers, upload defense và session revocation. | Người dùng thường không gọi được API admin; có demo xử lý report và bằng chứng kiểm tra bảo mật. |
| 6. Hoàn thiện đồ án | Kiểm thử luồng chính và lỗi, sửa responsive/accessibility cơ bản, chuẩn bị tài liệu/slide/demo. | Bản demo ổn định, hướng dẫn cài đặt, sơ đồ, test cases và video/ảnh minh họa nếu cần. |

**Thứ tự ưu tiên nếu thiếu thời gian:** Auth + bạn bè + chat → editor và gửi ảnh → bảo mật quyền truy cập/upload → admin moderation → Story/archive → polish. Không thêm video call hoặc hiệu ứng AR trước khi các luồng cốt lõi ổn định.

## 12. Kế hoạch kiểm thử

### Kiểm thử chức năng

- Đăng ký hợp lệ, dữ liệu trùng, mật khẩu không hợp lệ; đăng nhập sai/đúng; đăng xuất và refresh phiên.
- Gửi/nhận/chấp nhận/từ chối lời mời; chặn người dùng và xác nhận hành vi sau khi chặn.
- Gửi text/ảnh, người nhận realtime, tải lịch sử theo trang, trạng thái đã xem.
- Mở editor, thêm chữ/emoji/nét vẽ, chỉnh sáng và blur, undo/redo, xuất và gửi ảnh.
- Tạo Story, kiểm tra audience, hết hạn; tạo và xử lý report.

### Kiểm tra bảo mật cơ bản

- Gọi API riêng tư khi chưa đăng nhập; sửa ID để lấy tin nhắn/ảnh của người khác; gọi route admin bằng tài khoản thường.
- Upload loại file không hỗ trợ, file quá lớn và ảnh kích thước pixel bất thường; đảm bảo server từ chối an toàn.
- Thử input có ký tự SQL/HTML; xác nhận input không được thực thi thành truy vấn/script.
- Kiểm tra cookie flags, CORS, rate limit, response lỗi và log không có bí mật.

Mỗi kiểm thử cần ghi: điều kiện đầu vào, bước chạy, kết quả mong đợi, kết quả thực tế và ảnh/chứng cứ khi phù hợp. Chỉ tuyên bố đã kiểm thử những gì thực sự chạy.

## 13. Phân chia phần thuyết minh theo ba môn

### Ngôn ngữ kịch bản — PERN

- Lý do chọn PERN và sơ đồ frontend/API/database/socket/storage.
- Luồng React gọi Express API, xác thực, validate, truy vấn SQL tham số hóa và phản hồi.
- Thiết kế bảng/khóa ngoại/index; luồng realtime Socket.IO.
- Cài đặt local, biến môi trường, migration/seed và hướng dẫn chạy.

### Xử lý ảnh

- Biểu diễn ảnh và các lớp chỉnh sửa trong Canvas.
- Mô tả các thao tác đã làm: brightness/contrast, blur, ghép text/emoji, nét vẽ.
- Ảnh gốc, tham số, ảnh kết quả; ảnh hưởng của kích thước/định dạng tới thời gian và dung lượng.
- Kết quả thử trên một bộ ảnh mẫu; nêu sai số/giới hạn và lý do chọn thuật toán.

### Bảo mật web an toàn

- Tài sản cần bảo vệ, vai trò, sơ đồ ranh giới tin cậy và threat model đơn giản.
- Xác thực/phiên, phân quyền theo tài nguyên, upload an toàn, chống injection/XSS/CSRF, rate limiting.
- Kịch bản tấn công kiểm thử và bằng chứng trước/sau biện pháp bảo vệ.
- Giới hạn: không E2EE, ảnh đã gửi có thể bị người nhận chụp/lưu, không tuyên bố bảo vệ tuyệt đối.

## 14. Sản phẩm bàn giao

1. Source code frontend/backend, không chứa secrets.
2. Tệp `.env.example`, hướng dẫn cài PostgreSQL và chạy local.
3. Migration/schema và seed data demo an toàn.
4. Đặc tả chức năng, sơ đồ use case, sitemap/15 màn hình, kiến trúc và ERD.
5. Tài liệu mô tả thuật toán xử lý ảnh, ảnh test trước/sau và hướng dẫn demo.
6. Tài liệu bảo mật gồm threat model, biện pháp đã áp dụng, test cases và giới hạn.
7. Kịch bản trình diễn ngắn với tài khoản demo: đăng nhập → kết bạn → chỉnh ảnh → gửi chat/Story → báo cáo → admin xử lý.

## 15. Quyết định cần chốt trước khi bắt đầu code

- Story có phải tính năng bắt buộc của phiên bản nộp hay là phần mở rộng sau chat ảnh?
- Ảnh trong chat mặc định lưu lâu dài hay tự hết hạn? Người gửi/người nhận có thể lưu vào thư viện không?
- Reset mật khẩu có dùng email thật hay chỉ mô phỏng trong môi trường local/demo?
- Chọn nơi lưu ảnh cho demo: Cloudinary cấu hình sẵn hay storage local riêng tư; cần thống nhất cách chia sẻ ảnh khi chạy nhiều máy.
- Có bao nhiêu thành viên và ai phụ trách frontend, backend/database, image editor, security/test/report?

**Đề xuất MVP để bắt đầu:** hoàn thiện tài khoản, bạn bè, chat trực tiếp; thêm gửi ảnh với Canvas editor (text, emoji, bút, brightness/contrast, blur); làm bảo mật upload và phân quyền trước; sau đó mới làm Story, archive và admin moderation.
