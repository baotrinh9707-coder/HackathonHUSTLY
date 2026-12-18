# HACK@HUSTLY · Pool, Tìm đồng đội, Tin nhắn và Submission Check

## Chạy local

Yêu cầu Git và Node.js 22 trở lên. Chạy các lệnh sau trong terminal trên Windows, macOS hoặc Linux.

~~~sh
git clone https://github.com/baotrinh9707-coder/HackathonHUSTLY.git
cd HackathonHUSTLY
npm ci
npm start
~~~

Bản demo chạy ngay với dữ liệu mẫu. Khi server khởi động, giữ terminal mở và truy cập các trang sau.

- [Trang chủ và danh sách cuộc thi](http://127.0.0.1:4173/)
- [Trang sự kiện HACK@HUSTLY](http://127.0.0.1:4173/c/6Egf9ne6yu)
- [Danh sách dự án](http://127.0.0.1:4173/projects)
- [Pool HACK@HUSTLY](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=announcements)
- [Tìm đồng đội và ghép CV](http://127.0.0.1:4173/people)
- [Hộp thư thành viên](http://127.0.0.1:4173/messages?member=1)
- [Người tham gia và các đội trong Pool](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?member=1&tab=teams)
- [Lời mời vào team](http://127.0.0.1:4173/messages?member=1&tab=invites)
- [Chat nhóm Studio Comet](http://127.0.0.1:4173/messages?member=1&team=studio)
- [Đăng thông báo HACK@HUSTLY với vai trò BTC](http://127.0.0.1:4173/messages?member=1&admin=1&compose=hack)
- [Build Phase có nút rà hồ sơ](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=rounds&prototype=1)
- [Mở demo rà hồ sơ](http://127.0.0.1:4173/demo)

Trong demo, bấm **Rà hồ sơ** với form trống hoặc bỏ chọn một mục để xem trạng thái cần bổ sung. Sau đó bấm **Sửa hồ sơ**, chọn **Dùng hồ sơ mẫu**, rà lại và **Xác nhận hồ sơ demo**. Kết quả cho thấy câu nào trong memo khớp từng câu hỏi của BTC và mục nào còn thiếu. Quyền mở Drive, số trang, thời lượng video và khả năng bấm prototype lấy từ xác nhận của người dùng. Xác nhận cuối chỉ chạy trong prototype local.

## Bật chế độ thành viên local

Từ trang chủ, chọn **Đăng nhập → Tiếp tục với tài khoản demo**. Từ Pool, chọn **Settings → Try member mode** để vào thẳng tab **My team** của đội mẫu Studio Comet. Khi mở trang đăng nhập bằng nút **Sign in** trong Discussion, luồng demo quay lại đúng tab vừa mở. [Mở My Team local](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=myTeam&member=1)

- **My Team** hiển thị hồ sơ đăng ký chỉ đọc, danh sách thành viên và tiến trình từng vòng.
- **Rounds & submit** hiển thị trạng thái hồ sơ của đội và thông báo theo vòng. Mở một thông báo để cập nhật số mục chưa đọc.
- **Discussion** cho tạo chủ đề, đăng ẩn danh, bình luận và thả tim trong demo.

Chế độ thành viên dùng dữ liệu mẫu. Bài đăng, bình luận, lượt thích và trạng thái đã đọc lưu trong trình duyệt bạn đang dùng. Để trở về phiên khách, chọn **Settings → Back to guest view**.

## Tài khoản Admin local

Từ trang chủ, chọn **Đăng nhập → Dùng tài khoản Admin**, hoặc thêm `?member=1&admin=1` vào địa chỉ trang. [Mở Hoạt động của Admin](http://127.0.0.1:4173/your-activities?member=1&admin=1)

- **Đăng cuộc thi** (trong menu) mở biểu mẫu hai bước: thông tin cuộc thi, vòng thi, đơn vị tổ chức, rồi câu hỏi dành cho đội thi. Thẻ xem trước cập nhật theo nội dung đang nhập. Bản nháp được lưu lại, và khi rời trang giữa chừng web sẽ hỏi xác nhận.
- **Hoạt động → Cuộc thi đã tổ chức** liệt kê cuộc thi Admin đã đăng. **Quản lý** mở lại biểu mẫu để sửa, còn **Đơn đăng ký (n)** hiển thị tên đội, câu trả lời và thành viên của từng đơn.
- Khi tài khoản thường (`?member=1`) mở cuộc thi vừa đăng và chọn **Đăng ký**, đơn sẽ xuất hiện trong mục Đơn đăng ký của Admin.
- Hồ sơ cá nhân, CV và tùy chọn giao diện của Admin được lưu riêng, tách khỏi tài khoản thường. **Cài đặt** có tùy chọn bộ lọc mặc định cho trang chủ và cài đặt thông báo.

Cuộc thi và đơn đăng ký do Admin quản lý chỉ lưu trong trình duyệt của bản local. Bản này không tạo cuộc thi hay đơn đăng ký thật trên Hustlyspace.

## Tin nhắn và thông báo BTC

1. Mở [hồ sơ thành viên](http://127.0.0.1:4173/user/member?member=1) trong cửa sổ thường và một cửa sổ ẩn danh trên cùng máy. Đặt hai tên khác nhau để dễ nhận diện. Cũng có thể dùng một tài khoản thường và một tài khoản Admin trong hai tab.
2. Chọn **Chia sẻ hồ sơ** và mở liên kết bằng phiên kia, hoặc vào [Tin nhắn mới](http://127.0.0.1:4173/messages?member=1&new=1) rồi tìm theo tên hoặc kỹ năng. Bấm tên để xem hồ sơ công khai, sau đó chọn **Nhắn tin**. Nút này cũng có ở [Tìm đồng đội](http://127.0.0.1:4173/people?member=1#discover). Hai người có thể trò chuyện ngay. Email liên hệ vẫn chỉ hiện khi cả hai bên đồng ý kết nối trong phần ghép CV.
3. Nhấn **Enter** để gửi, **Shift + Enter** để xuống dòng. Mở hội thoại ở phiên còn lại để trả lời. Hộp thư đang mở kiểm tra cập nhật mỗi 2,5 giây. Các hồ sơ gắn nhãn **Hồ sơ mẫu** chỉ để thử giao diện và không có người thật trả lời.
4. Với [vai trò Admin](http://127.0.0.1:4173/messages?member=1&admin=1&tab=notices), chọn **Thông báo từ BTC → Tạo thông báo**, chọn cuộc thi, nhập tiêu đề và nội dung rồi đăng. Người tham gia xem được trong kênh BTC và mục **Announcements** của Pool. Mọi tài khoản thành viên demo đều tham gia HACK@HUSTLY. Với cuộc thi tự tạo, chỉ chủ cuộc thi được đăng và danh sách người nhận dựa trên đơn đăng ký local của trình duyệt đã tạo cuộc thi.

Hồ sơ hiển thị cho những người tham gia trên cùng máy chủ local gồm tên, ảnh đại diện, giới thiệu, nhóm, tỉnh thành, trường, chuyên ngành, kỹ năng, liên kết mạng xã hội, dự án công khai và cuộc thi đã khai báo. Tuổi và CV chỉ hiện khi chủ hồ sơ bật chia sẻ. Ngày sinh, giới tính, dự án riêng và email liên hệ không được đưa vào thẻ hồ sơ. Hãy dùng dữ liệu giả khi thử.

Máy chủ lưu lịch sử chat, thông báo và trạng thái đã đọc trong `.local-data/people.json`. Cookie của trình duyệt và vai trò demo quyết định hộp thư. Xóa cookie hoặc đóng hết các cửa sổ ẩn danh sẽ làm mất quyền truy cập phiên đó. Dùng `HUSTLY_PEOPLE_FILE=:memory:` khi muốn chạy thử mà không lưu tệp. Vai trò Admin trong URL chỉ phục vụ mô phỏng. Cần xác thực tài khoản và kiểm tra quyền BTC theo dữ liệu đăng ký phía máy chủ trước khi triển khai công khai.

### Mời vào team từ hồ sơ

1. Vào **Pool → Các team → Người tham gia** hoặc **Tin nhắn → Tin nhắn mới**. Tìm đồng đội theo tên hoặc mã hồ sơ. Bấm tên hoặc ảnh để xem thông tin, sau đó chọn **Nhắn tin** hoặc **Mời vào team**. Hồ sơ gắn nhãn mẫu không nhận lời mời.
2. Chọn một đội mình làm đội trưởng hoặc chọn **Tạo team mới**. Team mới xuất hiện ở mục **Team đang lập** của HACK@HUSTLY với tối đa 3 người. Việc lập đội trong Pool chưa phải là đăng ký dự thi. Trước khi đồng đội nhận lời, họ chưa có quyền đọc hoặc gửi tin nhắn trong nhóm.
3. Người nhận vào **Tin nhắn → Lời mời vào team → Đã nhận** để xem thông tin người mời và phản hồi. Chọn **Đồng ý** sẽ thêm họ vào danh sách đội và mở ngay nhóm chat. Đội trưởng có thể thu hồi lời mời đang chờ ở mục **Đã gửi**. Khi đội đủ chỗ, những lời mời còn chờ sẽ hết hiệu lực.
4. Khi thành viên đã nhận lời, mở **Hoạt động** hoặc **Đội của tôi** để vào lại đội. Với đơn đã nộp trên bản local, danh sách được đồng bộ khi đội trưởng mở lại form chỉnh sửa. Nếu có người vừa nhận lời trong lúc đang chỉnh sửa, hãy tải lại form để tránh ghi đè danh sách mới.

Để thử bằng hai tài khoản riêng, giữ `npm start` chạy tại cổng 4173 rồi chạy `npm run demo:team` ở terminal khác trên máy có Chrome. [Kịch bản demo](scripts/demo-team.mjs) mở hai cửa sổ riêng cho Minh Khuê và Khánh An. Lần đầu, kịch bản dùng trang đăng nhập và trình sửa hồ sơ local để tạo hai hồ sơ hư cấu. Các lần sau dùng lại phiên lưu trong `.local-data/demo-captain` và `.local-data/demo-teammate`. Kịch bản không gửi lời mời hoặc tin nhắn. Nếu hai người đã ở cùng đội, có thể mở nhóm hiện tại hoặc thử với một hồ sơ thứ ba.

### Chat nhóm tự động khi tạo đội

1. Cho từng đồng đội mở [hộp thư](http://127.0.0.1:4173/messages?member=1) bằng một phiên riêng trên cùng máy chủ. Để thử trên một máy, dùng cửa sổ thường và ẩn danh. Hai tab cùng vai trò trong một cửa sổ dùng chung tài khoản.
2. Đội trưởng mở form đăng ký một cuộc thi có hỗ trợ tạo đội, ví dụ [HT Test 1](http://127.0.0.1:4173/competition/df69a2e6-f6a9-46ce-900c-ca512e61cb18/apply?member=1). Nhập tên đội, trả lời câu hỏi rồi bấm **Tiếp tục**. Ở bước **Thành viên**, chọn **Liên kết tài khoản** và kiểm tra tên cùng mã hồ sơ. Chỉ nhập tên sẽ lưu người đó trong đơn mà chưa cấp quyền chat.
3. Xác nhận đăng ký để tạo nhóm. Từ **Hoạt động**, đội trưởng chọn **Chat nhóm**. Mỗi tài khoản liên kết tự thấy phòng trong **Tin nhắn → Nhóm của tôi**. Bấm tên nhóm để xem thành viên, mở hồ sơ hoặc nhắn riêng. Dấu chưa đọc được tính riêng cho từng người.
4. Khi cuộc thi còn mở, đội trưởng có thể chọn **Chỉnh sửa đội** và lưu lại. Mỗi đội trưởng có một nhóm cho mỗi cuộc thi. Đổi tên hoặc cập nhật danh sách giữ nguyên phòng. Thành viên mới chỉ xem được tin từ khi họ tham gia. Người bị gỡ mất quyền truy cập. Nếu thêm lại, họ chỉ thấy các tin gửi sau lần tham gia mới.

Các đơn cũ chỉ có tên được tạo nhóm riêng cho đội trưởng khi mở lại bản demo. Liên kết tài khoản trong đơn để thêm đồng đội. [Studio Comet](http://127.0.0.1:4173/messages?member=1&team=studio) là đội mẫu riêng của mỗi phiên. Để thử trao đổi mà chưa cần đăng ký cuộc thi, chọn [Tạo nhóm](http://127.0.0.1:4173/messages?member=1&newGroup=1) và thêm ít nhất một tài khoản khác. Người được chọn khi tạo hoặc chỉnh nhóm tự tạo sẽ nhận lời mời trong **Tin nhắn → Lời mời vào team** và chỉ vào nhóm khi bấm **Đồng ý**.

### Mã nguồn hộp thư

| Phần | Tệp |
| --- | --- |
| Hộp thư, hồ sơ và màn hình tạo thông báo | [HTML](public/messages.html) · [CSS](public/messages.css) · [JavaScript](public/messages.js) |
| Hồ sơ, danh sách người tham gia và lời mời | [invitations.js](public/invitations.js) · [invitations.css](public/invitations.css) · [pool-people.js](public/pool-people.js) |
| Kiểm thử lời mời | [Quyền và sức chứa](tests/invitations.test.js) · [Hai tài khoản trên trình duyệt](tests/browser/invitations.spec.js) |
| Nút nhắn tin, số chưa đọc và bảng tin trong các trang hiện có | [mail-entry.js](public/mail-entry.js) · [mail-entry.css](public/mail-entry.css) |
| Kết nối trình duyệt và máy chủ | [mail-api.js](public/mail-api.js) · [server.mjs](server.mjs) |
| Phiên, quyền truy cập và lưu trữ | [people-store.js](lib/people-store.js) · [mail-store.js](lib/mail-store.js) |
| Đăng ký, danh sách đội và chat nhóm | [organizer.js](public/organizer.js) · [member.js](public/member.js) · [team-chat.js](lib/team-chat.js) |
| Kiểm thử chat nhóm | [Thành viên và lịch sử](tests/team-chat.test.js) · [Tạo đội, sửa đội và trao đổi tin nhắn](tests/browser/team-chat.spec.js) |
| Kiểm thử | [Dữ liệu và phân quyền](tests/mail.test.js) · [Luồng sử dụng trên trình duyệt](tests/browser/messages.spec.js) |

## Lưu dữ liệu bằng Postgres (Neon)

Mặc định hồ sơ CV, lựa chọn ghép đôi, tin nhắn và chat nhóm được lưu trong `.local-data/`. Khi deploy (ví dụ Render), đặt `DATABASE_URL` (xem `.env.example`) để lưu hồ sơ CV và lựa chọn ghép đôi vào Postgres. Server tự tạo bảng khi khởi động và kiểm tra kết nối tại `/api/health`.

- Hồ sơ chỉ hiện trong danh bạ khi người dùng bật hiển thị. Server tự gắn nguồn dữ liệu `real` cho hồ sơ người dùng lưu, nhãn `mock` chỉ dành cho hồ sơ mẫu do server tạo.
- Tin nhắn, chat nhóm và thông báo BTC vẫn lưu trong file JSON local (`HUSTLY_MAIL_FILE`, mặc định `.local-data/mail.json`), nên trên Render sẽ mất khi máy khởi động lại. Hồ sơ trong Postgres vẫn dùng chung mã với hộp thư, nên nút **Nhắn tin** và **Mời vào team** từ Tìm đồng đội hoạt động bình thường.
- CV đã lưu trong `.local-data/people.json` không tự chuyển sang Postgres.

## Điều hướng toàn site

- **Cuộc thi** có tìm kiếm, lọc, phân trang và đề xuất cuộc thi. Trang HACK@HUSTLY có tổng quan, vòng thi, giải thưởng, ban tổ chức, cập nhật, sao chép liên kết và lối vào Pool.
- **Dự án** có lọc theo loại, trạng thái, tuyển thành viên và thời lượng. Phiên demo cho tạo dự án, theo dõi và ứng tuyển dự án mẫu.
- **Hoạt động** hiển thị workspace Studio Comet, cuộc thi đã lưu, dự án liên quan và đề xuất trên trình duyệt. **Cộng đồng** dẫn đến danh bạ và Discussion. **Giới thiệu** giải thích các lối vào chính.
- Các nút **Back**, **Go to event page**, **Sign in** và **Find teammates** trong Pool đi tới trang local. Liên kết tới booklet hoặc mạng xã hội vẫn mở nguồn tương ứng.

Danh mục dùng một số cuộc thi công khai và dữ liệu mẫu. Đăng nhập, đề xuất, ứng tuyển và tạo dự án hoạt động trong bản demo. Trang gốc được khảo sát ở các luồng công khai và Pool. Các hệ thống tài khoản, OAuth, vận hành của ban tổ chức và đăng ký hoặc nộp bài thực tế vẫn do Hustlyspace quản lý. [Trang chủ gốc](https://www.hustlyspace.com/) · [Trang HACK@HUSTLY gốc](https://www.hustlyspace.com/c/6Egf9ne6yu)

## Tìm đồng đội

Chọn **Find teammates / Tìm đồng đội** cạnh tên cuộc thi trong Pool. Cả khách và thành viên đều xem được người có hồ sơ công khai. Bộ lọc **Chưa đăng ký** chỉ trạng thái đăng ký HACK@HUSTLY do chủ hồ sơ khai báo. Mở một hồ sơ để xem kỹ năng, dự án và thời gian thực hiện. [Mở danh bạ local](http://127.0.0.1:4173/people#discover)

1. Trong **CV của tôi**, tải CV và chọn **Đọc bằng Gemini**, hoặc nhập tay. Nếu muốn thử bằng dữ liệu có sẵn, mở **Dữ liệu mẫu (tùy chọn) → Dùng CV mẫu** rồi chọn **Lưu hồ sơ**.
2. Trong **Ghép CV**, xem điểm tương đồng và các kỹ năng, lĩnh vực trùng nhau. Vuốt trái để bỏ qua, vuốt phải để quan tâm, hoặc dùng hai nút trên thẻ. Khi thẻ đang được chọn, hai phím mũi tên cũng thực hiện được các thao tác này.
3. Với CV mẫu Phương An, Hà My là hồ sơ mẫu khớp 100% và mô phỏng phản hồi khi bạn quan tâm. Xem kết quả trong **Kết nối**. Có thể thử luồng mẫu ngay khi CV còn riêng tư.
4. Để mời một người dùng khác, cả hai lưu hồ sơ, bật **Hiển thị hồ sơ** và điền email. Người nhận xem **Kết nối → Lời mời đến**, rồi chọn **Đồng ý kết nối**. Lúc đó, mỗi bên mới xem được email của bên kia. Để thử bằng hai người trên một máy, dùng hai hồ sơ trình duyệt riêng cùng mở một địa chỉ local.

Điểm được tính từ các thẻ đã xác nhận. Kỹ năng chiếm 70%, lĩnh vực quan tâm chiếm 30%. Với mỗi nhóm, số thẻ chung được nhân đôi rồi chia cho tổng số thẻ của hai người. Nếu cả hai đều bỏ trống một nhóm thì chỉ dùng nhóm còn lại. Hệ thống chuẩn hóa một số tên tương đương như React.js/React.

### Đọc CV bằng Gemini

Tạo tệp `.env` bên cạnh `server.mjs` và điền khóa Gemini của bạn trên máy chạy server.

~~~dotenv
GEMINI_API_KEY=your_key_here
~~~

Nếu server đang chạy, tải lại trang sau khi lưu `.env`. Trong **CV của tôi**, chọn CV dạng PDF, DOCX, PNG hoặc JPEG (tối đa 5 MB), rồi bấm **Đọc bằng Gemini** để gửi tệp cho Google. Kết quả là bản nháp có thể sửa trước khi lưu. Luồng đọc CV dùng `gemini-3.5-flash-lite`. [Tài liệu đọc tệp của Gemini](https://ai.google.dev/gemini-api/docs/document-processing) · [Đầu ra có cấu trúc](https://ai.google.dev/gemini-api/docs/structured-output)

- **Kỹ năng** lấy từ `Technical Skills` nếu CV có danh sách này. Nếu mục đó trống hoặc thiếu, Gemini dùng một mục kỹ năng tương đương.
- **Lĩnh vực quan tâm** ưu tiên `Interests`, `Research Interests` hoặc mục tương đương. Nếu CV thiếu mục riêng, dùng `Core Expertise` hoặc `Chuyên môn`.
- **Khi gặp `429` hoặc `503`**, server gửi lại tối đa hai lần bằng cùng khóa. Thời gian chờ tăng dần và tôn trọng `Retry-After` trong tổng thời hạn 30 giây. Bạn có thể chọn **Hủy đọc CV** trong lúc chờ. Nếu Gemini vẫn chưa trả kết quả, giao diện giữ bản nháp trước đó và hiện lỗi.
- **Mô tả dự án quá dài** được rút gọn đến 600 ký tự khi điền bản nháp. Bạn có thể sửa lại trước khi lưu.

Mốc thời gian kinh nghiệm và dự án dùng `{ "year": 2025, "month": 9, "day": null }` nếu CV chỉ ghi tháng 9/2025. Mốc chưa rõ để `null`. Mục đang thực hiện dùng `ongoing: true` và `end: null`. Chọn **Xem dữ liệu JSON → Tải CV dạng JSON** để xuất dữ liệu đã sửa. [Xem tệp CV JSON mẫu](public/sample-cv.json)

Server gửi schema trích xuất trong `lib/cv-reader.js` và kiểm tra dữ liệu theo cấu trúc CV trong `public/cv.js` trước khi điền bản nháp. Bộ test dùng phản hồi Gemini mô phỏng để chạy được khi chưa cấu hình API key. CV mẫu, nhập tay, nhập JSON và ghép CV chạy được ngay.

Luồng **Đọc bằng Gemini** chỉ cần tệp CV. `cv-mau.json` là dữ liệu mẫu để thử form. Tệp JSON đã xuất từ form có thể được nhập lại trực tiếp bằng **Nhập tệp JSON**.

Server ghi hồ sơ đã xác nhận và lựa chọn ghép đội vào cùng tệp với dữ liệu hộp thư. Tệp CV gốc được xử lý trong bộ nhớ. Trình duyệt nhận diện chủ hồ sơ qua cookie riêng của bản local. Khi bỏ chọn hiển thị và lưu lại, CV rời danh bạ ghép đội và các lời mời, kết nối cũ được gỡ. Tin nhắn đã gửi vẫn còn trong hội thoại.

## AI cho Founder memo

Mặc định prototype chạy offline với bộ quy tắc minh họa. Cấu hình cả OPENAI_API_KEY và OPENAI_MODEL trên server để bật chế độ đối chiếu memo bằng mô hình cho hồ sơ nhập tay. Hồ sơ mẫu luôn dùng kết quả theo quy tắc. Chế độ mô hình chỉ gửi nội dung memo và rubric, dùng kết quả có cấu trúc, rồi kiểm tra lại từng trích dẫn với memo. Khóa nằm ở server. [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

## Phạm vi đối chiếu

| Khu vực | Hành vi khảo sát |
| --- | --- |
| Teams | Tìm đội, trạng thái đăng ký, bộ lọc kỹ năng và chỗ trống, phân trang, chi tiết đội và hồ sơ thành viên |
| Rounds & submit | Registration, Build Phase, Demo day, lịch, đồng hồ đếm ngược, thể lệ, form thêm và sửa quy tắc |
| Announcements | Chuông, thẻ ghim, chi tiết bài viết, ảnh đính kèm, mục xem tất cả |
| Discussion | Tìm và sắp xếp chủ đề, danh mục, chi tiết từng bài, bình luận, yêu cầu đăng nhập |
| Điều hướng | Quay lại, thông tin sự kiện, hướng dẫn năm bước, Coming soon, giao diện sáng/tối, tiếng Anh/Việt, hỗ trợ |

Đã đối chiếu Pool ở phiên khách và phiên thành viên. Bản local dùng nội dung thông báo công khai và dữ liệu mô phỏng cho thành viên, bình luận và một phần danh sách đội. Thêm/sửa quy tắc chỉ lưu trên trình duyệt local. [Pool gốc](https://www.hustlyspace.com/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=announcements)

## Kiểm thử

~~~sh
npm test
npx playwright install chromium
npm run test:browser
npm run test:visual
~~~

Playwright dùng Chromium do chính Playwright cài. Trên Linux, nếu Chromium báo thiếu thư viện hệ thống, dùng `npx playwright install --with-deps chromium`. Lệnh so sánh ảnh cần truy cập được trang gốc và ghi báo cáo vào `test-results/visual/index.html`.

