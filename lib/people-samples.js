// Fictional, opt-in examples for the local directory.
const entries = [
  {
    id: 'demo-ha-my', name: 'Hà My', headline: 'Product designer', registered: false,
    summary: 'Mình biến phỏng vấn người dùng thành prototype có thể thử ngay. Muốn tìm một đội cùng xây sản phẩm học tập.',
    skills: ['Figma', 'User research', 'Prototyping'], interests: ['EdTech', 'Product design'],
    title: 'Lớp mở', detail: 'Thiết kế luồng tìm nhóm tự học, thử hai phiên bản với 12 sinh viên.',
    demoReply: true,
  },
  {
    id: 'demo-minh-khoi', name: 'Minh Khôi', headline: 'Frontend developer', registered: true,
    summary: 'Thích ghép ý tưởng thành giao diện chạy được trong một cuối tuần. Đang tìm thêm các cuộc thi về giáo dục.',
    skills: ['React', 'TypeScript', 'Figma'], interests: ['EdTech', 'Web'],
    title: 'Bảng học cùng nhau', detail: 'Viết bảng công việc bằng React có chế độ bàn phím cho nhóm sinh viên.',
  },
  {
    id: 'demo-tu-lam', name: 'Tú Lâm', headline: 'Data analyst', registered: false,
    summary: 'Mình dùng dữ liệu mở để trả lời những câu hỏi nhỏ về đô thị và môi trường.',
    skills: ['Python', 'SQL', 'Data visualization'], interests: ['Climate tech', 'Open data'],
    title: 'Nhịp xe buýt', detail: 'Ghép dữ liệu chuyến xe và trực quan hóa thời gian chờ theo khung giờ.',
  },
  {
    id: 'demo-khanh-linh', name: 'Khánh Linh', headline: 'UX researcher', registered: false,
    summary: 'Mình phụ trách nghiên cứu và kể câu chuyện sản phẩm. Thích làm việc với đội nhỏ ở giai đoạn thử ý tưởng.',
    skills: ['User research', 'Figma', 'Storytelling'], interests: ['Product design', 'Civic tech'],
    title: 'Bản đồ tiếp cận', detail: 'Phỏng vấn người dùng, lập bản đồ hành trình và thử nguyên mẫu chỉ đường.',
  },
  {
    id: 'demo-an-nhien', name: 'An Nhiên', headline: 'Machine learning engineer', registered: true,
    summary: 'Mình xây mô hình đọc tài liệu và thích triển khai các bản thử nghiệm AI nhẹ.',
    skills: ['Python', 'Machine learning', 'FastAPI'], interests: ['AI', 'EdTech'],
    title: 'Đọc phiếu khảo sát', detail: 'Xây pipeline nhận dạng biểu mẫu và đối chiếu kết quả với bộ mẫu gán nhãn.',
  },
  {
    id: 'demo-bao-son', name: 'Bảo Sơn', headline: 'Backend developer', registered: false,
    summary: 'Có thể phụ trách API, dữ liệu và bản demo. Muốn tham gia một cuộc thi công nghệ cộng đồng.',
    skills: ['Node.js', 'SQL', 'TypeScript'], interests: ['Web', 'Civic tech'],
    title: 'Tủ đồ cộng đồng', detail: 'Làm API theo dõi lượt mượn đồ và viết hướng dẫn tích hợp cho đội frontend.',
  },
];

export const samplePeople = entries.map(({ title, detail, id, registered, demoReply = false, ...cv }) => ({
  id, registered, demoReply, sample: true, listed: true,
  email: id.slice(5) + '@example.org',
  cv: { ...cv, experience: [{ title, detail, start: { year: 2025, month: 10, day: null }, end: null, ongoing: true }] },
}));
