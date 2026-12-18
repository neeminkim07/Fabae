# Fabae Creator Store

## Mở cửa hàng

Khởi động PostgreSQL, backend và frontend theo hướng dẫn dự án. Backend tự chạy migration `010_creator_store.sql`. Quản trị viên mở **Creator Store** trong khu vực quản trị, hoặc truy cập `/admin/creator/products`. Người dùng mở `/creator` và `/creator/library`.

## Quản lý tài nguyên

Bảng hỗ trợ phân trang 10/15 dòng, lọc ở tiêu đề cột, tìm kiếm, thêm, sửa, xem, xóa và sao chép từng dòng hoặc nhiều dòng. Menu Cột lưu lựa chọn trên trình duyệt. Nhập và xuất XLSX, JSON, XML theo mẫu có thể tải trong cửa sổ Nhập.

Phím tắt gồm Alt+N thêm, Alt+S sửa dòng đã chọn, Alt+H xem chi tiết, Alt+D xóa và Alt+C sao chép. Có thể dùng chuỗi Alt+S rồi H rồi N để thêm mới. Alt+/ mở tìm kiếm nhanh.

Loại tài nguyên gồm sticker/emoji, khung, hiệu ứng và mẫu Story. Ảnh xem trước và nội dung tài nguyên được nhập riêng. Sticker nhận emoji hoặc đường dẫn ảnh. Khung và mẫu Story dùng ảnh trong suốt phủ lên ảnh. Hiệu ứng nhận một trong ba giá trị `warm`, `mono`, `vivid`. Số lượng là số lượt cấp phép còn lại.

## Sử dụng

Người dùng nhận tài nguyên trong cửa hàng, sau đó chọn **Tài nguyên Creator** khi chỉnh ảnh chat hoặc soạn Story. Giao dịch trong bản đồ án được mô phỏng, không thu tiền thật. Mỗi tài khoản nhận một lần cho mỗi tài nguyên.

Các bảng và ảnh đồ ăn từng được tạo trong cơ sở dữ liệu hoặc thư mục tải lên được giữ nguyên để tránh mất dữ liệu. Ứng dụng không sử dụng chúng nữa.

## Kiểm tra

Chạy `node --test backend/tests/creatorProducts.test.js` từ thư mục gốc và `npm run build` trong `frontend`.
