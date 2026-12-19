# HACK@HUSTLY · AI Squad-to-Room (`hustlyspace` Prototype)

[![Website](https://img.shields.io/badge/Website-Live_Demo-2563EB?style=for-the-badge&logo=render&logoColor=white)](https://new-hustlyspace.onrender.com/)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/baotrinh9707-coder/HackathonHUSTLY)

---

## 1. Giới thiệu dự án

**HUSTLYSPACE AI Squad-to-Room** là bản prototype đề xuất nâng cấp (**Enhance**) cho nền tảng [hustlyspace.com](https://www.hustlyspace.com/).

- **Vấn đề:** Trên `/pool` hiện tại, sinh viên đi lẻ (chưa có đội hoặc chưa có CV) ngại bắt chuyện và phải kéo sang Discord/Facebook để tìm nhóm; Ban Tổ Chức (BTC) cũng mất tương tác về bên ngoài và khó gửi thông báo đúng đối tượng thí sinh.
- **Giải pháp:** Chuyển sang luồng **Lập đội trước, hồ sơ sau** khép kín ngay trên `/pool`:
  - **Bắt đầu nhanh:** Chỉ cần chọn 1 vai trò (*Quick Role*) hoặc tải CV lên để AI trích xuất kỹ năng và gợi ý cuộc thi, đội hình phù hợp ngay.
  - **Ghép đội có cố vấn AI:** Phân tích điểm mạnh và lỗ hổng kỹ năng của đội hình 2–3 người theo thể lệ cuộc thi.
  - **Chốt đội tại chỗ:** Mời đồng đội → chấp nhận lời mời là tự động mở **Chat nhóm** và đồng bộ **Thông báo BTC** ngay trong `/pool`, không rò rỉ sang nền tảng ngoài.

### Giao diện nổi bật

| AI Squad-Builder & Gemini Advisor (`/people`) | Team Chat, Lời mời & Thông báo BTC (`/messages`) |
| :---: | :---: |
| ![AI Squad-Builder](docs/screenshots/squad-builder.png) | ![Team Chat & Messages](docs/screenshots/team-chat.png) |

---

## 2. Mô tả kỹ thuật

- **Tái dựng nền tảng gốc bằng skill [REA](https://github.com/morluto/rea):** Các phần giao diện và luồng nền tảng sẵn có của [hustlyspace.com](https://www.hustlyspace.com/) được clone lại bằng skill [REA](https://github.com/morluto/rea) để bám sát trải nghiệm website gốc — giúp BTC xem demo trực quan hơn và rút ngắn khoảng cách khi đưa giải pháp từ prototype vào hệ thống thật.
- **Các tính năng mới được phát triển thêm:**
  1. **AI Squad-Builder (Tìm & Ghép đội):**
     - **Chọn vai trò nhanh (Quick Role):** Cho phép người dùng chưa có CV chọn nhanh vai trò để nhận gợi ý cuộc thi và đội hình phù hợp.
     - **Đọc CV PDF/DOCX/ảnh bằng AI ([`lib/cv-reader.js`](lib/cv-reader.js)):** Dùng `gemini-3.5-flash-lite` (fallback `gemini-3.1-flash-lite`, retry khi gặp `429`/`503`) trích xuất CV theo JSON Schema cố định để đưa vào bản nháp.
     - **Ghép đội hình bổ trợ theo thể lệ ([`public/matching.js`](public/matching.js)):** Tính điểm tương đồng từ thẻ đã xác nhận (70% kỹ năng, 30% lĩnh vực quan tâm), chuẩn hóa tên công nghệ tương đương (ví dụ `React.js` / `React`).
     - **AI phân tích độ hợp đội hình ([`lib/squad-ai.js`](lib/squad-ai.js)):** Phân tích on-demand tổ hợp đội hình theo chủ đề cuộc thi, chỉ rõ đóng góp từng người và cảnh báo kỹ năng còn thiếu (`gapWarning`).
  - *Điểm nối:* Chuyển trực tiếp đội hình AI gợi ý sang luồng **gửi lời mời thật** trong hộp thư.
  2. **Team Chat & Lời mời (Chốt đội & Giao tiếp — [`lib/people-store.js`](lib/people-store.js), [`lib/team-chat.js`](lib/team-chat.js)):**
     - **Mời vào đội (1 chạm / cả squad) & Phản hồi lời mời:** Gửi lời mời thật có kiểm soát sức chứa đội; người nhận chọn **Đồng ý** hoặc **Từ chối**.
     - **Chat nhóm tự động theo đội thi:** Tự động mở phòng chat nhóm ngay khi thành viên chấp nhận lời mời hoặc khi đội trưởng nộp đơn dự thi.
     - **Nhắn tin 1-1 bảo mật email:** Cho phép trao đổi trực tiếp mà vẫn ẩn email cá nhân cho tới khi hai bên đồng ý kết nối.
     - **Đăng & nhận thông báo BTC đồng bộ vào đội:** BTC đăng thông báo và đồng bộ trực tiếp vào `/pool` và kênh của các đội tham gia.

---

## 3. Cài đặt & Truy cập

### Cách 1: Truy cập trực tiếp trên Render

Mở trực tiếp trên trình duyệt tại: **[https://new-hustlyspace.onrender.com/](https://new-hustlyspace.onrender.com/)**

### Cách 2: Cài đặt & chạy Local

**Yêu cầu:** Git và **Node.js 22** trở lên.

```sh
git clone https://github.com/baotrinh9707-coder/HackathonHUSTLY.git
cd HackathonHUSTLY
npm ci
```

*(Tùy chọn)* Tạo file `.env` từ `.env.example` và điền `GEMINI_API_KEY` nếu muốn thử tính năng **Đọc CV bằng Gemini** và **AI Squad-Builder** thật (không có key vẫn chạy đầy đủ với dữ liệu mẫu):

```dotenv
GEMINI_API_KEY=your_gemini_api_key_here
```

Khởi chạy server:

```sh
npm start
```

Mở trình duyệt tại `http://127.0.0.1:4173/` (hoặc truy cập nhanh: [Pool HACK@HUSTLY](http://127.0.0.1:4173/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=announcements) · [Tìm đồng đội](http://127.0.0.1:4173/people) · [Hộp thư](http://127.0.0.1:4173/messages?member=1) · [Admin demo](http://127.0.0.1:4173/your-activities?member=1&admin=1)).

---

## 4. Luồng sử dụng

1. **Bật chế độ Thành viên / Admin demo:**
   - Chọn **Đăng nhập → Tiếp tục với tài khoản demo** (hoặc trong Pool chọn **Settings → Try member mode**) để xem **My Team**, **Rounds & submit**, **Discussion** của đội mẫu *Studio Comet*.
   - Chọn **Đăng nhập → Dùng tài khoản Admin** (hoặc thêm `?member=1&admin=1` vào URL) để thử tạo cuộc thi, xem đơn đăng ký và đăng **Thông báo từ BTC** vào `/pool`.
2. **Tìm đồng đội & Ghép CV (`/people`):**
   - Vào **CV của tôi**, chọn **Dữ liệu mẫu → Dùng CV mẫu → Lưu hồ sơ** (hoặc tải CV lên để bấm **Đọc bằng Gemini**).
   - Chuyển sang **Ghép CV** để vuốt trái/phải, hoặc dùng **AI Squad-Builder** để ghép đội hình theo vai trò và xem phân tích từ Gemini.
3. **Mời vào team & Chat nhóm (`/messages`):**
   - Mở thêm 1 cửa sổ ẩn danh với vai trò thành viên để test 2 tài khoản song song: gửi **Lời mời vào team**, bấm **Đồng ý** và nhắn tin trực tiếp trong phòng chat nhóm mới tạo. *(Trên local có thể giữ `npm start` và chạy `npm run demo:team` ở terminal khác để mở sẵn 2 cửa sổ Chrome với 2 tài khoản mẫu.)*

---

## 5. Kiểm thử

```sh
npm test                       # Unit tests (không cần API key)
npx playwright install chromium
npm run test:browser           # E2E browser tests
```
