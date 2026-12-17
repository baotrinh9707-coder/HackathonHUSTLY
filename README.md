# HACK@HUSTLY · Pool và Submission Check

## Chạy local

Yêu cầu Git và Node.js 22 trở lên. Chạy các lệnh sau trong terminal trên Windows, macOS hoặc Linux.

~~~sh
git clone https://github.com/baotrinh9707-coder/HackathonHUSTLY.git
cd HackathonHUSTLY
npm ci
npm start
~~~

Bản demo chạy ngay với dữ liệu mẫu. Khi server khởi động, giữ terminal mở và truy cập các trang sau.

- [Pool tham chiếu local](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=announcements)
- [Build Phase có nút rà hồ sơ](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=rounds&prototype=1)
- [Mở demo rà hồ sơ](http://127.0.0.1:4173/demo)

Trong demo, bấm **Rà hồ sơ** với form trống hoặc bỏ chọn một mục để xem trạng thái cần bổ sung. Sau đó bấm **Sửa hồ sơ**, chọn **Dùng hồ sơ mẫu**, rà lại và **Xác nhận hồ sơ demo**. Kết quả cho thấy câu nào trong memo khớp từng câu hỏi của BTC và mục nào còn thiếu. Quyền mở Drive, số trang, thời lượng video và khả năng bấm prototype lấy từ xác nhận của người dùng. Xác nhận cuối chỉ chạy trong prototype local.

## Chế độ AI

Mặc định prototype chạy offline với bộ quy tắc minh họa. Cấu hình cả OPENAI_API_KEY và OPENAI_MODEL trên server để bật chế độ đối chiếu memo bằng mô hình cho hồ sơ nhập tay. Hồ sơ mẫu luôn dùng kết quả theo quy tắc. Chế độ mô hình chỉ gửi nội dung memo và rubric, dùng kết quả có cấu trúc, rồi kiểm tra lại từng trích dẫn với memo. Khóa nằm ở server. [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

## Phạm vi đối chiếu

| Khu vực | Hành vi khảo sát |
| --- | --- |
| Teams | Tìm đội, trạng thái đăng ký, bộ lọc kỹ năng và chỗ trống, phân trang, chi tiết đội và hồ sơ thành viên |
| Rounds & submit | Registration, Build Phase, Demo day, lịch, đồng hồ đếm ngược, thể lệ, form thêm và sửa quy tắc |
| Announcements | Chuông, thẻ ghim, chi tiết bài viết, ảnh đính kèm, mục xem tất cả |
| Discussion | Tìm và sắp xếp chủ đề, danh mục, chi tiết từng bài, bình luận, yêu cầu đăng nhập |
| Điều hướng | Quay lại, thông tin sự kiện, hướng dẫn năm bước, Coming soon, giao diện sáng/tối, tiếng Anh/Việt, hỗ trợ |

Đối chiếu từ phiên khách. Bản local dùng nội dung thông báo công khai và dữ liệu mô phỏng cho thành viên, bình luận và một phần danh sách đội. Thêm/sửa quy tắc chỉ lưu trên trình duyệt local. Đăng nhập, đích Back và Go to event page dẫn đến trang Hustlyspace tương ứng. Luồng BTC và đăng ký/nộp bài thật cần phiên có quyền phù hợp. [Pool gốc](https://www.hustlyspace.com/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=announcements)

## Kiểm thử

~~~sh
npm test
npx playwright install chromium
npm run test:browser
npm run test:visual
~~~

Playwright dùng Chromium do chính Playwright cài. Trên Linux, nếu Chromium báo thiếu thư viện hệ thống, dùng `npx playwright install --with-deps chromium`. Lệnh so sánh ảnh cần truy cập được trang gốc và ghi báo cáo vào `test-results/visual/index.html`.

