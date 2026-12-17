const labels = {
  'Back':'Quay lại', 'Pool sections':'Các mục của pool', 'Teams':'Các team', 'Rounds & submit':'Vòng thi & nộp bài', 'Rounds':'Vòng thi',
  'News':'Tin', 'Announcements':'Thông báo', 'Discussion':'Thảo luận','Forum':'Diễn đàn','Coming soon':'Sắp ra mắt','Soon':'Sắp ra mắt',
  'Announcements, 0 unread':'Thông báo, 0 chưa đọc','Toggle theme':'Đổi giao diện','Settings':'Cài đặt','How this pool works':'Cách hoạt động của pool',
  'CURRENT ROUND':'VÒNG HIỆN TẠI','Progress: step 3 of 4':'Tiến độ: bước 3/4','Build Phase · in progress':'Build Phase · đang diễn ra',
  'Submission deadline · 19/12/2026 21:00':'Hạn nộp bài · 19/12/2026 21:00','days':'ngày','hrs':'giờ','min':'phút','sec':'giây','left':'còn lại',
  'Rules':'Thể lệ','MY TEAM':'TEAM CỦA TÔI','You’re viewing as a visitor':'Bạn đang xem với tư cách khách',
  'Registration is closed. You can follow teams, rounds and announcements, but can’t join a team or submit.':'Đã đóng đăng ký. Bạn có thể theo dõi các team, vòng thi và thông báo, nhưng không thể vào team hay nộp bài.',
  'ANNOUNCEMENTS':'THÔNG BÁO','See all →':'Xem tất cả →','Read more':'Xem thêm','Pinned':'Đã ghim','General':'Chung',
  'Filter announcements':'Lọc thông báo','Attachments':'Ảnh đính kèm','All':'Tất cả','Open image 1 of 1':'Mở ảnh 1/1','Close':'Đóng',
  'Next':'Tiếp tục','Got it':'Đã hiểu','All teams in the pool':'Tất cả team trong pool','Search teams':'Tìm team','Registered':'Đã đăng ký',
  'Not registered':'Chưa đăng ký','Filter':'Lọc','Filter teams':'Lọc team','Reset':'Đặt lại','Status':'Trạng thái',
  'Any':'Bất kỳ','Still competing':'Đang thi','Eliminated':'Đã bị loại','Team':'Team','Solo':'Cá nhân','Looking for':'Đang tìm',
  'Search skills...':'Tìm kỹ năng...','Team size':'Số thành viên','Open spots':'Vị trí trống','Sort by':'Sắp xếp theo','Recommended':'Đề xuất',
  'Most open spots':'Nhiều chỗ trống nhất','Name A-Z':'Tên A–Z','No teams match your filters.':'Không có team phù hợp với bộ lọc.',
  'Members':'Thành viên','Lead':'Trưởng team','Request to join':'Xin vào team','Get to know':'Xem chi tiết',
  'This team has already registered, so it cannot take new members.':'Team này đã đăng ký nên không thể nhận thêm thành viên.',
  'Registration is closed. Requesting to join is unavailable.':'Đã đóng đăng ký. Bạn không thể xin vào team.',
  'Contest rounds':'Các vòng thi','Registration':'Đăng ký','Completed':'Đã kết thúc','Ongoing':'Đang diễn ra','Live':'Đang diễn ra','Upcoming':'Sắp diễn ra',
  'Schedule':'Lịch trình','Opens':'Bắt đầu','Submission deadline':'Hạn nộp bài','Time left to submit':'Thời gian còn lại','Opens in':'Bắt đầu sau',
  'Round rules':'Thể lệ vòng thi','Add rule':'Thêm luật','Edit rule':'Sửa luật','Save':'Lưu','Cancel':'Hủy','Add':'Thêm','Rule':'Luật','New rule':'Luật mới',
  'No rules published for this round.':'Chưa có thể lệ cho vòng này.','Rules will be published when the round opens.':'Thể lệ sẽ được công bố khi vòng thi bắt đầu.',
  'Ask questions, find teammates and share experience with everyone in the pool.':'Đặt câu hỏi, tìm đồng đội và chia sẻ kinh nghiệm với mọi người trong pool.',
  'Sign in':'Đăng nhập','Search topics':'Tìm chủ đề','Newest':'Mới nhất','Popular':'Phổ biến','Rules Q&A':'Hỏi đáp thể lệ',
  'Find teammates':'Tìm đồng đội','Tips':'Mẹo','Off-topic':'Ngoài lề','No topics yet.':'Chưa có chủ đề.','No comments yet.':'Chưa có bình luận.',
  'You are viewing as a guest. Sign in to join the discussion.':'Bạn đang xem với tư cách khách. Đăng nhập để tham gia thảo luận.',
  'Support':'Hỗ trợ','Also on':'Kênh khác','Preferred':'Ưu tiên','Fastest replies · contestant community':'Phản hồi nhanh · cộng đồng thí sinh',
  'About':'Giới thiệu','Applications closed':'Đã đóng đăng ký','Duration':'Thời gian','Open to':'Đối tượng','Prizes':'Giải thưởng',
  'Organizers':'Ban tổ chức','Links':'Liên kết','Go to event page':'Đến trang sự kiện','Skillsets':'Kỹ năng','Projects':'Dự án','Competitions':'Cuộc thi',
  'Documents':'Tài liệu','Project library':'Thư viện dự án','In development':'Đang phát triển',
  'Rules, guides and templates will be collected here.':'Thể lệ, hướng dẫn và biểu mẫu sẽ được tập hợp ở đây.',
  'Browse past winning projects for inspiration.':'Xem lại các dự án đạt giải để lấy cảm hứng.',
  'My team':'Đội của tôi', 'Try member mode':'Thử chế độ thành viên', 'Back to guest view':'Về chế độ khách',
  'Open team workspace':'Mở không gian đội','Team workspace':'Không gian đội',
  'Member demo · Changes are saved in this browser.':'Demo thành viên · Thay đổi lưu trong trình duyệt này.',
  'Review your registration, roster and round status.':'Xem hồ sơ đăng ký, thành viên và trạng thái từng vòng.',
  'Team profile':'Thông tin đội','Roster locked':'Đã khóa danh sách đội','Roster locked · 3/3':'Đã khóa danh sách đội · 3/3',
  'Your participation':'Trạng thái tham gia','Submission status':'Trạng thái nộp bài','View submission':'Xem trạng thái nộp bài',
  'Not submitted':'Chưa nộp','Build Phase · Not submitted':'Build Phase · Chưa nộp',
  'View registration':'Xem hồ sơ đăng ký','View in Teams':'Xem trong danh sách đội','Read-only application':'Hồ sơ chỉ đọc',
  'Team name':'Tên đội','Team slogan':'Khẩu hiệu','Discovery source':'Biết đến cuộc thi qua','Our journey':'Tiến trình của đội',
  'Captain':'Đội trưởng','Member':'Thành viên','Passed':'Đã qua','Not taking part in this round':'Không tham gia vòng này',
  'Not open yet':'Chưa mở','Open the prototype checklist':'Mở checklist rà hồ sơ',
  'Unread':'Chưa đọc','New activity':'Có hoạt động mới','Announcements for this round':'Thông báo của vòng này',
  'New topic':'Tạo chủ đề','Category':'Danh mục','Choose a category':'Chọn danh mục','Title':'Tiêu đề','Content':'Nội dung',
  'Post anonymously':'Đăng ẩn danh','Post locally':'Đăng trong demo','Anonymous':'Ẩn danh',
  'Write a comment':'Viết bình luận','Write a comment…':'Viết bình luận…','Send':'Gửi','Like topic':'Thích chủ đề',
};

function localText(text) {
  const trimmed=text.trim();
  if (!trimmed) return text;
  const translated=labels[trimmed] ??
    trimmed.replace(/^(\d+) of (\d+) teams$/, '$1 trên $2 team')
      .replace(/^See (\d+) teams$/, 'Xem $1 team')
      .replace(/^Show more · (\d+) left$/, 'Xem thêm · còn $1')
      .replace(/^Step (\d+)\/(\d+)$/, 'Bước $1/$2')
      .replace(/^Step (\d+)$/, 'Bước $1')
      .replace(/^(\d+) people$/, '$1 người')
      .replace(/^Announcements, (\d+) unread$/, 'Thông báo, $1 chưa đọc')
      .replace(/^(\d+) comments?$/, '$1 bình luận')
      .replace(/^Like comment (\d+)$/, 'Thích bình luận $1')
      .replace(/^General · /,'Chung · ');
  return text.replace(trimmed,translated);
}

export function translate(root) {
  const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let text=tree.nextNode();text;text=tree.nextNode()) {
    if (!text.parentElement.closest('.announcement-text,.announcement-body p,.topic-preview,textarea')) text.nodeValue=localText(text.nodeValue);
  }
  for (const element of root.querySelectorAll('[aria-label],[placeholder]')) {
    for (const attr of ['aria-label','placeholder']) {
      const value=element.getAttribute(attr);
      if (value) element.setAttribute(attr,localText(value));
    }
  }
}

