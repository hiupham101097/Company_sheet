# Phát hành OMNI ASSETS

## Kiểm tra staging

1. Dùng Worker và D1 staging riêng. Cấu hình staging phải trỏ đến UUID của D1 staging trước khi triển khai. Dùng cấu trúc hoặc bản sao đã ẩn dữ liệu nhạy cảm từ production để diễn tập nâng cấp.
2. Chạy `npm test` và `npm run build`. Áp dụng thay đổi bằng `npm run db:migrate -- TEN_D1_STAGING`. Lệnh in bookmark Time Travel trước khi sửa D1 từ xa. Giữ bookmark để phục hồi nếu cần.
3. Trên Worker staging, đặt secret `APP_OTP_SECRET` bằng ít nhất 32 ký tự ngẫu nhiên. Cấu hình nhà cung cấp email và tên miền gửi đã xác minh. Cấu hình dùng ngân sách CPU 1.000 ms trên Workers Paid.
4. Qua staging, kiểm tra đăng nhập và CPU trong Cloudflare Observability, email OTP, lời mời nhân sự, chấm công theo quyền và một đơn gói dịch vụ thử nghiệm.

## Production

1. Thu hồi và thay các khóa email, Gemini từng được trả về từ API cài đặt. Đặt `APP_OTP_SECRET` riêng cho Worker production.
2. Thay mật khẩu mặc định cho các tài khoản cũ. Đặt `APP_NEW_ACCOUNT_PASSWORD` trong môi trường của tiến trình và chạy `npm run db:reset-password -- TEN_D1 USER_ID` cho từng tài khoản cần đặt lại. Lệnh thu hồi các phiên của tài khoản đó. Xóa biến môi trường sau khi dùng.
3. Chạy `npm run db:migrate -- TEN_D1_PRODUCTION` và lưu bookmark. Sau đó chạy `npm run deploy`. Lệnh deploy kiểm tra migration, secret OTP và các tài khoản đang hoạt động còn lưu mật khẩu mặc định trước khi upload bản build.
4. Trước khi quay lui, kiểm tra khả năng đăng nhập của phiên bản đích. Worker cũ so sánh mật khẩu trực tiếp nên các tài khoản đã chuyển sang mật khẩu băm cần phiên bản tương thích. Chỉ dùng D1 Time Travel khi cần và đã xác định các ghi nhận mới có thể bị mất sau thời điểm bookmark.
