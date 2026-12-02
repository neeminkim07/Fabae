# Hồ sơ thiết kế, bảo mật và kiểm thử Fabae

Tài liệu này mô tả cấu trúc hiện có trong mã nguồn và đưa ra checklist để nhóm chạy thử. Các kết quả thực tế được để trống có chủ ý; chưa ghi nhận kiểm thử nào là đạt nếu chưa chạy và lưu bằng chứng.

## 1. Use case

```mermaid
flowchart LR
  Guest[Khách] --> Register[Đăng ký / đăng nhập]
  Guest --> Reset[Yêu cầu đặt lại mật khẩu]
  User[Người dùng] --> Profile[Quản lý hồ sơ và quyền riêng tư]
  User --> Friends[Tìm bạn / gửi lời mời / chấp nhận]
  User --> Chat[Nhắn tin trực tiếp và nhóm]
  User --> Image[Chọn hoặc chụp ảnh / chỉnh OpenCV / gửi]
  User --> Story[Đăng, xem, xóa Story]
  User --> Library[Lưu và quản lý thư viện ảnh]
  User --> Notify[Xem thông báo / cấu hình Web Push]
  User --> Report[Báo cáo tài khoản hoặc tin nhắn]
  Admin[Quản trị viên] --> Review[Xử lý báo cáo]
  Admin --> Audit[Xem nhật ký kiểm duyệt]
```

## 2. Sitemap 15 màn hình theo phạm vi

| # | Màn hình | Hiện trạng trong ứng dụng |
|---:|---|---|
| 1 | Đăng ký | `/signup` |
| 2 | Đăng nhập | `/signin` |
| 3 | Quên/đặt lại mật khẩu | `/forgot-password`, `/reset-password`; link reset chỉ mô phỏng trong local/demo cho tới khi có email sender |
| 4 | Trang chính / Story | Chat là trang `/`; Story nằm trong sidebar |
| 5 | Hồ sơ cá nhân | Hộp thoại hồ sơ và chỉnh sửa trong ứng dụng |
| 6 | Bạn bè | Danh sách, tìm kiếm và lời mời trong sidebar/dialog |
| 7 | Danh sách hội thoại | Sidebar chat |
| 8 | Chi tiết hội thoại | Vùng chat, tin nhắn, ảnh và thông tin hội thoại |
| 9 | Thông báo | Notification list và cài đặt Web Push trong sidebar |
| 10 | Camera / tải ảnh | Chọn tệp; nút chụp dùng `capture="environment"` nơi trình duyệt/thiết bị hỗ trợ |
| 11 | Trình chỉnh sửa ảnh | Editor trong ô soạn tin nhắn, xử lý OpenCV qua backend/Python |
| 12 | Thư viện ảnh | `/library` |
| 13 | Cài đặt / quyền riêng tư | Hộp thoại hồ sơ: mật khẩu, phiên, quyền riêng tư, chặn, xóa tài khoản |
| 14 | Admin dashboard / tài khoản | `/admin` có thống kê; `/admin/users` tìm và khóa/mở khóa tài khoản |
| 15 | Admin kiểm duyệt | `/admin/reports`, `/admin/audit-logs` |

## 3. ERD hiện tại

ERD tóm tắt khóa ngoại và quan hệ chính trong `backend/src/libs/db.js`. `library_items.source_id` là ID nguồn đa hình (message/story), nên không có FK trực tiếp.

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ password_reset_tokens : resets
  users ||--o{ friend_requests : sends_or_receives
  users ||--o{ blocked_users : blocks
  users ||--o{ friends : pair
  users ||--o{ notifications : receives
  users ||--o{ push_subscriptions : subscribes
  users ||--o{ conversation_participants : joins
  conversations ||--o{ conversation_participants : contains
  conversations ||--o{ messages : contains
  users ||--o{ messages : sends
  users ||--o{ stories : owns
  stories ||--o{ story_views : viewed
  users ||--o{ story_views : views
  users ||--o{ library_items : saves
  users ||--o{ reports : files
  reports ||--o{ moderation_actions : handled_by
  reports ||--o{ admin_audit_logs : records
  users ||--o{ admin_audit_logs : moderator_or_target
```

## 4. Threat model ngắn

### Tài sản

- Tài khoản, password hash, session và token đặt lại mật khẩu.
- Tin nhắn, ảnh riêng tư, Story, thư viện và dữ liệu hồ sơ.
- Quyền admin, quyết định kiểm duyệt, cấu hình và secret dịch vụ.

### Ranh giới tin cậy

1. Trình duyệt người dùng → REST API / Socket.IO.
2. Express → PostgreSQL.
3. Express → dịch vụ OpenCV nội bộ trên loopback và nơi lưu ảnh.
4. Backend → dịch vụ Web Push của trình duyệt.

### Rủi ro và biện pháp

| Rủi ro | Biện pháp trong ứng dụng | Việc cần xác minh |
|---|---|---|
| Truy cập chéo tin nhắn/ảnh (IDOR) | API kiểm tra thành viên hội thoại/chủ sở hữu trước khi trả dữ liệu | Chạy test đổi ID cho từng loại tài nguyên |
| Socket còn hoạt động sau thu hồi phiên | Handshake Socket.IO kiểm tra session trong PostgreSQL; đăng xuất/thu hồi session ngắt socket theo session ID | Thử thu hồi session từ thiết bị khác rồi gửi sự kiện/socket request |
| Đoán mật khẩu / spam API | Rate limit theo IP cho endpoint nhạy cảm | Bộ đếm trong RAM, không chia sẻ giữa nhiều tiến trình |
| Lộ session | Cookie refresh HttpOnly, token lưu hash, thu hồi session khi đổi/reset mật khẩu | Cần HTTPS khi chạy ngoài local |
| CSRF | CORS giới hạn origin; refresh/logout/reset kiểm tra Origin theo route hiện tại | Xác nhận `CLIENT_URL` đúng deployment |
| Upload giả mạo/quá lớn | Allowlist, giới hạn kích thước và pipeline decode/kiểm tra ảnh | Thử file độc hại, ảnh hỏng và ảnh dị dạng |
| Lạm quyền admin | Backend kiểm tra role; admin cấu hình qua `ADMIN_USERNAMES`; có audit log | Thử tài khoản thường gọi API admin |
| XSS | Nội dung chat render như text, có security headers | Không đưa HTML người dùng vào DOM nếu chưa sanitize |
| Lộ dữ liệu qua push | Payload nên chỉ chứa thông tin tối thiểu | Push provider bên ngoài nằm ngoài quyền kiểm soát ứng dụng |

Fabae chưa triển khai E2EE. Người nhận có thể chụp màn hình hoặc lưu nội dung; thời hạn Story/ảnh không ngăn được việc sao chép trước khi hết hạn.

## 5. Checklist kiểm thử thủ công

Ghi ngày, tài khoản/role, môi trường, kết quả thực tế và đường dẫn ảnh/log đã loại bỏ bí mật. Chỉ đánh dấu đạt sau khi tự chạy.

| ID | Kịch bản | Kết quả mong đợi | Kết quả thực tế / bằng chứng |
|---|---|---|---|
| AUTH-01 | Đăng ký hợp lệ, email/username trùng, mật khẩu sai quy tắc | Chỉ dữ liệu hợp lệ được chấp nhận; lỗi rõ ràng | Chưa chạy |
| AUTH-02 | Yêu cầu reset local, dùng link hai lần hoặc sau 30 phút | Đổi được một lần; link cũ/hết hạn bị từ chối; phiên cũ bị thu hồi | Chưa chạy |
| FRIEND-01 | A gửi lời mời, B nhận và chấp nhận | Hai tài khoản thành bạn; có thông báo phù hợp | Chưa chạy |
| CHAT-01 | Hai thành viên nhắn text và ảnh realtime | Đúng hội thoại nhận được; người ngoài không đọc được | Chưa chạy |
| MEDIA-01 | Gửi ảnh sai định dạng, vượt giới hạn hoặc ảnh hỏng | Backend từ chối an toàn, không lưu file có thể truy cập | Chưa chạy |
| MEDIA-02 | Chụp ảnh từ nút Camera trên điện thoại và desktop | Thiết bị hỗ trợ mở luồng chụp; desktop vẫn chọn tệp được | Chưa chạy |
| MEDIA-03 | Gửi ảnh với mỗi thời hạn, thử mở ảnh sau hết hạn, kiểm tra thư viện và tin nhắn kèm chữ | Ảnh hết hạn không tải được và được dọn; nội dung chữ và bản đã lưu riêng vẫn còn | Chưa chạy |
| EDIT-01 | Áp dụng ảnh xám, chỉnh sáng, Canny và lưu/gửi | Preview theo kết quả OpenCV; ảnh gửi hiển thị đúng | Chưa chạy |
| STORY-01 | Tạo Story friends/private, xem bằng tài khoản khác, xóa | Chỉ đối tượng được phép xem; Story xóa không còn truy cập | Chưa chạy |
| LIB-01 | Lưu ảnh tin nhắn/Story, xóa nội dung gốc, thử mở thư viện bằng tài khoản khác | Bản lưu của chủ vẫn mở; tài khoản khác bị chặn | Chưa chạy |
| ADMIN-01 | Tài khoản thường gọi route admin; admin xử lý báo cáo | User thường bị từ chối; hành động admin có actor/time/reason | Chưa chạy |
| ADMIN-02 | Admin tìm tài khoản, khóa rồi mở khóa tài khoản thường | Kết quả tìm giới hạn 50; khóa thu hồi phiên; thao tác ghi audit log | Chưa chạy |
| SEC-01 | Gọi API riêng tư không token và sửa ID tài nguyên | Bị từ chối; không lộ dữ liệu người khác | Chưa chạy |
| SEC-02 | Kiểm tra rate limit, Origin, cookie flags và log | Đúng cấu hình; log không chứa password/token dùng được | Chưa chạy |

## 6. Kịch bản demo 5–7 phút

1. Đăng nhập bằng hai tài khoản local khác nhau; mở ứng dụng ở hai cửa sổ.
2. Tìm người, gửi và chấp nhận lời mời kết bạn; mở thông báo.
3. Gửi tin nhắn realtime; chọn/chụp ảnh, áp dụng một thao tác OpenCV rồi gửi.
4. Đăng Story, mở bằng tài khoản bạn bè, lưu vào thư viện và xóa Story.
5. Gửi một báo cáo; chuyển sang admin, xử lý báo cáo và mở nhật ký.
6. Kết thúc bằng phần tóm tắt phân quyền, upload validation và giới hạn không có E2EE.

## 7. Việc còn lại trước khi nộp

- Chạy checklist trên môi trường của nhóm và đính kèm ảnh/bằng chứng; các dòng “Chưa chạy” chưa phải kết quả đạt.
- Hoàn thiện slide/thuyết minh theo rubric của giảng viên và ghi nhận lựa chọn Story, chính sách lưu ảnh, số thành viên.
- Nếu cần reset qua email thật, tích hợp email sender trước khi bật endpoint đó trong production.
- Schema khởi đầu đã chuyển sang migration `backend/src/migrations/001_initial_schema.sql`; chính sách hạn ảnh chat nằm trong `backend/src/migrations/002_message_image_expiry.sql`. Thay đổi tiếp theo cần file số thứ tự mới và không sửa migration đã chạy trên máy nhóm.
