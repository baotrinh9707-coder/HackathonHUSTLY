# HACK@HUSTLY · Pool và Submission Check

## Chạy local

Yêu cầu Node.js 22 trở lên.

~~~sh
npm ci
npm run dev
~~~

- [Pool tham chiếu local](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=announcements)
- [Build Phase có nút rà hồ sơ](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=rounds&prototype=1)
- [Mở thẳng prototype Enhance](http://127.0.0.1:4173/demo)

Trong demo, bấm **Rà hồ sơ** với form trống hoặc bỏ chọn một mục để xem trạng thái cần bổ sung. Sau đó bấm **Sửa hồ sơ**, chọn **Dùng hồ sơ mẫu**, rà lại và **Xác nhận hồ sơ demo**. Kết quả cho thấy câu nào trong memo khớp từng câu hỏi của BTC và mục nào còn thiếu. Quyền mở Drive, số trang, thời lượng video và khả năng bấm prototype lấy từ xác nhận của người dùng. Xác nhận cuối chỉ chạy trong prototype local.

## Direction đã chọn

**Enhance — Rà hồ sơ trước khi nộp ngay ở Build Phase.** Với quyền khách, trang Rounds hiển thị lịch và thể lệ, còn checklist thư mục Drive, video, prototype và năm câu hỏi Founder memo ở trang 5–7 của booklet. Announcements và Discussion có cập nhật riêng từ BTC. Rounds và booklet cũng hiển thị hai mốc giờ khác nhau cho ngày 19/12, lần lượt là 21:00 và 23:59. Prototype hiển thị cả hai nguồn và dùng mốc 21:00 để lập kế hoạch. Đây là quan sát trên cuộc thi đã mở, chưa đo được mức độ phổ biến của vấn đề. [Pool gốc](https://www.hustlyspace.com/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=rounds) · [Booklet, trang 5–8](https://drive.google.com/file/d/135t2lWH7wPybwoQftn5X1wxTCDIu8hdI/view)

- Người dùng trực tiếp là đội thi cần rà hồ sơ. Giả thuyết với BTC là giảm thời gian hỏi lại hoặc yêu cầu bổ sung sau lúc nộp.
- Phần kiểm tra bằng quy tắc xử lý URL, dòng đầu của memo và thông tin tệp đã khai báo. Phần AI đọc nội dung memo theo năm câu hỏi, trích bằng chứng và đề xuất cách sửa khi thiếu.
- Có thể thử trong một cuộc thi với checklist do BTC xác nhận. Đo tỷ lệ hồ sơ cần bổ sung, số câu hỏi lặp về thủ tục và thời gian rà hồ sơ. Sau sáu tháng, có thể tái sử dụng cùng luồng cho các cuộc thi khác bằng checklist do BTC cấu hình và thử gói tính năng cho BTC trả phí.
- Nếu chọn **Expand**, có thể chuyển sản phẩm và phản hồi từ cuộc thi thành portfolio có minh chứng để sinh viên chia sẻ với CLB hoặc nhà tuyển dụng. Nếu chọn **Pivot**, có thể chuyển trọng tâm sang nền tảng thử thách dự án ngắn do CLB và doanh nghiệp đặt đề, nơi người trẻ tích lũy sản phẩm để chứng minh năng lực.

Booklet yêu cầu chọn **một** trong Enhance, Expand hoặc Pivot và đề xuất giải pháp dựa trên AI. Prototype phải đi được hết luồng chính. Viết code và gửi repo là tùy chọn. Đề cũng yêu cầu video tối đa ba phút và Founder memo tối đa một trang A4. Các yêu cầu nộp bài nằm trong booklet. [Booklet, trang 3–7](https://drive.google.com/file/d/135t2lWH7wPybwoQftn5X1wxTCDIu8hdI/view)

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
npm run test:browser
npm run test:visual
~~~

Playwright dùng Edge nếu có ở đường dẫn cài đặt Windows thông thường. Nếu máy chưa có Edge ở đường dẫn đó, chạy npx playwright install chromium. So sánh ảnh cần truy cập được trang gốc và tạo báo cáo tại test-results/visual/index.html. Báo cáo có ảnh gốc, ảnh local, ảnh sai khác cùng kích thước và trọng số font đo được. Chạy so sánh sau suite browser để giữ thư mục báo cáo.

