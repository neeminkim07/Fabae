# Hướng dẫn clone và chạy Fabae trên Windows

Tài liệu này dành cho thành viên clone Fabae về máy Windows để chạy thử ở chế độ local. Mỗi máy có PostgreSQL và tài khoản riêng; database của người này không tự chia sẻ với người khác qua Git.

## 1. Yêu cầu trước khi bắt đầu

Cài đặt các công cụ sau:

- **Git** để tải mã nguồn.
- **Node.js 20.19 trở lên hoặc 22.12 trở lên**.
- **Python 3.10 trở lên** để chạy dịch vụ xử lý ảnh OpenCV.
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
- Tạo cặp khóa riêng cho Web Push bằng lệnh `npm run push:keys` trong thư mục `backend`. Lệnh ghi khóa vào `backend/.env`; không chia sẻ hoặc commit file này. Khi triển khai production, đặt `VAPID_SUBJECT` thành địa chỉ liên hệ thật và dùng HTTPS.

Không gửi file `.env` lên Git và không gửi mật khẩu/secret qua chat. Chỉ commit `.env.example`, vì file mẫu không chứa thông tin bí mật.

API đăng ký giới hạn 5 yêu cầu, đăng nhập 10 lần, upload ảnh chat 20 lần, xử lý ảnh 60 lần và upload avatar 10 lần trong mỗi 15 phút theo địa chỉ IP. Bộ đếm hiện nằm trong bộ nhớ của một tiến trình backend; khi triển khai nhiều tiến trình/máy chủ, cần chuyển sang kho giới hạn dùng chung.

Backend tắt header nhận diện Express và thêm các security headers cho API. Vite chỉ gửi CSP khi chạy preview; dev server bỏ CSP để tương thích với đoạn khởi tạo React Fast Refresh được chèn inline. Máy chủ frontend production cần cấu hình CSP tương đương tại nơi phục vụ HTML. HSTS chỉ bật khi backend chạy production trực tiếp trên HTTPS; nếu đặt sau reverse proxy, cần cấu hình nhận biết HTTPS một cách an toàn trước khi bật.

Access token gắn với bản ghi session trong PostgreSQL. Khi logout xóa session, access token của session đó cũng mất hiệu lực ngay thay vì còn dùng được đến lúc hết hạn 15 phút.

Refresh token được lưu dưới dạng SHA-256 trong bảng session; token gốc chỉ nằm trong cookie HttpOnly. Phiên cũ được nâng cấp sang dạng hash vào lần refresh tiếp theo.

Các API refresh/logout yêu cầu `Origin` trùng với `CLIENT_URL` để giảm nguy cơ CSRF; refresh bị giới hạn 60 lần mỗi 15 phút theo IP. Session hết hạn được dọn khi backend khởi động.

Tin nhắn được giới hạn 10.000 ký tự; tên nhóm tối đa 80 ký tự và mỗi lần tạo nhóm chỉ thêm tối đa 50 thành viên. API kiểm tra kiểu và phạm vi ID trước khi truy vấn database.

Để cấp quyền quản trị local, tạo tài khoản trước rồi điền username vào `ADMIN_USERNAMES` trong `backend/.env` (nhiều tài khoản phân tách bằng dấu phẩy) và khởi động lại backend. Danh sách này là nguồn quyền duy nhất: username bị bỏ khỏi biến sẽ trở về role `user` ở lần khởi động kế tiếp. Người dùng thường không thể tự cấp role qua API.

Người dùng có thể báo cáo tin nhắn nhận được hoặc người dùng trong cuộc trò chuyện trực tiếp. Admin mở **Kiểm duyệt báo cáo**, chọn đánh dấu đã xử lý, bỏ qua hoặc ẩn tin nhắn và ghi lý do. Với báo cáo người dùng, admin có thể khóa/mở khóa tài khoản; khóa sẽ thu hồi mọi phiên và ngắt socket đang kết nối. Các quyết định báo cáo vẫn được lưu trong `moderation_actions`; nhật ký tổng hợp ở **Nhật ký kiểm duyệt** lưu admin, hành động, đối tượng/báo cáo, lý do và thời điểm.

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

Khi backend khởi động, nó lấy khóa PostgreSQL để áp dụng tuần tự các file `backend/src/migrations/NNN_ten.sql` chưa có trong bảng `schema_migrations`, sau đó mới mở cổng API. Database local hiện tại được cập nhật tự động mà không cần xóa/tạo lại dữ liệu. Khi thêm schema mới, tạo migration mới với số thứ tự tiếp theo; không sửa migration đã được áp dụng trên máy nhóm.

## 6. Chạy dịch vụ xử lý ảnh OpenCV

Mở thêm một cửa sổ PowerShell tại thư mục gốc `Fabae`:

```powershell
py -m pip install -r image_service/requirements.txt
py image_service/app.py

```

Nếu PowerShell báo `python` hoặc `py` không khởi chạy được hay mở Microsoft Store, máy chưa có Python Launcher hoạt động. Cài Python cho Windows, bật **Install launcher** và **Add Python to PATH**, rồi đóng/mở lại PowerShell. Trong PowerShell, dùng `py` như các lệnh trên; không nối lệnh bằng dấu `\`.

Dịch vụ chỉ lắng nghe trên `127.0.0.1:8001`; Express gọi dịch vụ này để xác minh giải mã ảnh trước khi lưu và để xử lý hiệu ứng OpenCV. Muốn gửi ảnh trong tin nhắn hoặc áp dụng hiệu ứng, cần giữ dịch vụ này đang chạy.

Trong chat và mục Story có nút **Chụp ảnh** bên cạnh nút chọn ảnh. Trên thiết bị/trình duyệt hỗ trợ, nút này mở camera hoặc giao diện chụp ảnh của hệ điều hành; trình duyệt có thể hỏi quyền camera. Trên máy tính hoặc trình duyệt không hỗ trợ chụp trực tiếp, nó mở hộp thoại chọn tệp; nút chọn ảnh riêng vẫn luôn có sẵn. Camera có thể cần HTTPS khi không chạy trên `localhost`.

Editor hiện có nhóm bộ lọc ảnh (ảnh xám, Gaussian/bilateral blur, làm nét, chỉnh sáng/tương phản/bão hòa), thuật toán học (HSV/kênh V, histogram, Otsu, erosion/dilation/opening/closing, Canny, contour), biến đổi hình học (cắt, xoay 90°, lật ngang/dọc), bút/tẩy nét, cọ làm mờ vùng có tẩy vùng chọn, chèn chữ tiếng Việt và emoji/sticker. Có thể áp dụng nhiều thao tác liên tiếp, hoàn tác/làm lại tối đa 10 bước, hoặc trở về ảnh gốc trước khi gửi. OpenCV xử lý JPEG, PNG và WebP; GIF vẫn gửi được nhưng không áp dụng các phép xử lý này. Trên Windows, sticker dùng font Segoe UI Emoji có sẵn; hệ điều hành khác có thể cấu hình `IMAGE_PROCESSOR_EMOJI_FONT_PATH`.

Thanh Story ở sidebar cho phép đăng ảnh kèm chú thích, chọn **Bạn bè** hoặc **Chỉ mình tôi**, xem Story của mình/bạn bè, theo dõi lượt xem của Story mình và xóa Story. Story tự hết hạn sau 24 giờ; API chỉ trả ảnh cho chủ Story hoặc bạn bè thuộc audience. Backend dọn bản ghi và ảnh hết hạn lúc khởi động và mỗi giờ. Đăng Story cần PostgreSQL, backend và dịch vụ OpenCV đang chạy.

Trong chat hoặc khi mở Story, chọn **Lưu ảnh** để tạo một bản sao riêng trong **Thư viện ảnh**. Có thể tải ảnh từ máy lên thư viện riêng nữa. Bản sao chỉ tài khoản đã lưu truy cập được và vẫn còn sau khi tin nhắn bị xóa hoặc Story hết hạn. Thư viện hỗ trợ lọc theo nguồn và ngày lưu; xóa ảnh trong thư viện sẽ xóa bản sao đó. Ảnh tải lên cần dịch vụ OpenCV chạy để kiểm tra dữ liệu ảnh.

## 7. Chạy frontend

Mở **một cửa sổ PowerShell khác**. Nếu cửa sổ đang ở thư mục gốc `Fabae`, chạy:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.development
```

Nếu PowerShell đang ở thư mục khác, chuyển đến thư mục dự án trước (`cd <đường-dẫn-Fabae>`), rồi chạy các lệnh trên.

`frontend/.env.example` đã có hai địa chỉ local mặc định. Nếu backend chạy ở địa chỉ khác, sửa `frontend/.env.development`:

```dotenv
VITE_API_URL=http://localhost:5001/api
VITE_SOCKET_URL=http://localhost:5001
```

Sau đó chạy frontend:

```powershell
npm run dev
```

Mở địa chỉ Vite in trong terminal, thường là <http://localhost:5173>. Đăng ký tài khoản mới để bắt đầu. Tài khoản từ MongoDB cũ hoặc từ database trên máy thành viên khác không tự được chuyển sang database local này.

Ở màn hình đăng nhập, chọn **Quên mật khẩu?**, nhập email tài khoản local rồi mở liên kết phát triển hiện trên trang. Liên kết chỉ dùng một lần, hết hạn sau 30 phút và đặt lại mật khẩu sẽ đăng xuất các phiên cũ. Local hiện chưa gửi email; production chưa bật luồng này cho tới khi tích hợp email sender.

Để nhận Web Push khi tab đã đóng, đăng nhập Fabae, mở **Thông báo** và chọn **Bật thông báo đẩy**, sau đó cho phép thông báo trong trình duyệt. Tính năng cần trình duyệt hỗ trợ Push API và máy vẫn có thể kết nối tới dịch vụ push của trình duyệt.

Ảnh đính kèm tin nhắn local được lưu trong `backend/uploads` (JPEG, PNG, WebP hoặc GIF, tối đa 5 MB, 25 triệu điểm ảnh và 100 khung hình GIF). Backend kiểm tra chữ ký/metadata, sau đó Pillow giải mã ảnh đầy đủ trước khi lưu. Ảnh chỉ được tải qua API sau khi đăng nhập và kiểm tra người dùng thuộc cuộc trò chuyện có ảnh đó; không chia sẻ thư mục này bằng static hosting. Thư mục không được commit; hãy sao lưu riêng nếu cần giữ ảnh. Khi triển khai production, cần dùng nơi lưu trữ ảnh có tính bền vững.

Khi đính kèm ảnh vào tin nhắn, có thể chọn **Không hết hạn**, **1 giờ**, **24 giờ** hoặc **7 ngày**; mặc định là **Không hết hạn**. Khi ảnh hết hạn, API từ chối tải ngay, giao diện ẩn ảnh và backend xóa file trong lần dọn định kỳ kế tiếp (tối đa khoảng 5 phút trong điều kiện backend đang chạy). Tin nhắn chữ đi kèm vẫn còn. Ảnh đã sao chép vào Thư viện trước đó là bản độc lập nên không bị xóa theo ảnh chat.

## 8. Khởi động vào những lần sau

Nếu chỉ tắt frontend/backend nhưng PostgreSQL vẫn đang chạy, không cần chạy lại script thiết lập. Mở hai terminal và chạy lại `npm run dev` trong `backend` và `frontend`.

Nếu đã tắt hoặc khởi động lại máy tính, PostgreSQL hiện chưa được cấu hình tự khởi động. Khi đó:

1. Mở PowerShell trong `Fabae\backend`.
2. Chạy `.\scripts\setup-local-postgres.ps1`.
3. Nhập mật khẩu PostgreSQL hiện có khi được hỏi.
4. Khi script báo database đã sẵn sàng, chạy `npm run dev`.
5. Mở terminal khác, chạy `py image_service/app.py` tại thư mục gốc `Fabae`.
6. Mở terminal khác, chạy `npm run dev` trong `frontend`.

Chạy script trên database đã tạo sẽ khởi động lại cụm database hiện có; không xóa database và không tạo lại tài khoản từ đầu. Có thể cấu hình PostgreSQL thành Windows service để tự khởi động, nhưng việc đó phải thực hiện riêng trên từng máy.

## 9. Xử lý lỗi thường gặp

### `connect ECONNREFUSED 127.0.0.1:5436`

PostgreSQL chưa chạy hoặc không lắng nghe tại cổng `5436`. Dừng backend bằng `Ctrl+C`, chạy `.\scripts\setup-local-postgres.ps1` trong thư mục `backend`, đợi báo sẵn sàng rồi chạy lại `npm run dev`.

Nếu script đã dừng trước khi tạo database với lỗi PowerShell gọi `Trim()` trên giá trị null, không xóa thư mục dữ liệu. Cập nhật mã nguồn/script mới nhất rồi chạy lại setup script và nhập mật khẩu PostgreSQL vừa tạo; script sẽ tạo database còn thiếu và cập nhật `.env`.

### Không kết nối được dịch vụ Python/OpenCV

Hiệu ứng ảnh cần dịch vụ OpenCV chạy trong một cửa sổ PowerShell riêng bằng `py image_service/app.py`. Nếu thiếu thư viện, cài bằng `py -m pip install -r image_service/requirements.txt`. Có thể kiểm tra dịch vụ tại <http://127.0.0.1:8001/health>.

Trang **Quản lý tài khoản** nằm trong khu vực admin. Rê chuột lên tiêu đề cột để mở bộ lọc phù hợp theo mã, username, tên hiển thị, vai trò, trạng thái hoặc ngày tạo. Danh sách phân trang 10 hoặc 15 tài khoản mỗi trang.

### `Port 5436 is already in use`

Một chương trình khác đang sử dụng cổng `5436`. Đóng PostgreSQL instance khác dùng cổng đó hoặc phối hợp với nhóm để chọn cổng trống và cập nhật nhất quán script cùng `DATABASE_URL`.

### Script báo không tìm thấy `initdb.exe` hoặc `pg_ctl.exe`

Cài PostgreSQL hoặc chỉnh giá trị pgRoot trong backend/scripts/setup-local-postgres.ps1 thành thư mục PostgreSQL trên máy.

### Backend báo sai mật khẩu PostgreSQL

Chạy script setup và nhập đúng mật khẩu đã tạo trên máy này. Script cập nhật `DATABASE_URL` trong `backend/.env` bằng mật khẩu nhập vào; không chép `.env` từ máy thành viên khác.

### Frontend mở được nhưng không gọi được API/socket

Kiểm tra backend vẫn đang chạy ở `http://localhost:5001`, frontend dùng đúng hai biến `VITE_API_URL` và `VITE_SOCKET_URL` ở trên, rồi khởi động lại Vite sau khi sửa file cấu hình.

## 10. Những điều không nên đưa lên Git

- `backend/.env` và mật khẩu PostgreSQL.
- `ACCESS_TOKEN_SECRET` thật.
- Cloudinary API secret hoặc các credential dịch vụ khác.
- `node_modules`, file build và dữ liệu người dùng.

Không đưa secret vào biến frontend có tiền tố `VITE_`: các giá trị đó được gửi xuống trình duyệt và người dùng có thể xem được.

## 11. Giới hạn khi chạy local

Mỗi người chạy database trên máy mình nên dữ liệu, tài khoản và tin nhắn là riêng. Muốn nhiều máy cùng sử dụng chung dữ liệu cần triển khai backend và database ở một máy chủ có thể truy cập chung; clone repository không tự tạo một hệ thống dùng chung.

