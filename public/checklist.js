export const questions = [
  {id:'problem', title:'Vấn đề quan sát được', requirement:'Mô tả một vấn đề cụ thể khi dùng Hustlyspace và chỉ ra ảnh minh họa.', heading:/^vấn đề|^quan sát/i, cues:/ảnh|screenshot|quan sát|khi dùng/i, fix:'Thêm quan sát cụ thể và dẫn tới ảnh chụp màn hình.'},
  {id:'audience', title:'Người gặp vấn đề', requirement:'Nêu một nhóm người dùng và cách họ đang xoay xở.', heading:/^người dùng|^đối tượng/i, cues:/sinh viên|thí sinh|ban tổ chức|btc|doanh nghiệp|đội thi/i, fix:'Nêu nhóm gặp vấn đề và cách họ xử lý hiện nay.'},
  {id:'direction', title:'Hướng đề xuất', requirement:'Chọn Enhance, Expand hoặc Pivot và giải thích giải pháp.', heading:/^đề xuất|^giải pháp/i, cues:/enhance|expand|pivot/i, fix:'Ghi rõ một hướng và giải thích giải pháp trong 2–3 câu.'},
  {id:'ai', title:'Vai trò của AI', requirement:'Giải thích AI làm được gì mà cách hiện tại khó làm được.', heading:/^vai trò|^ai:/i, cues:/\bai\b|mô hình|ngữ nghĩa/i, fix:'Mô tả đầu vào, cách AI xử lý và kết quả người dùng nhận được.'},
  {id:'viability', title:'Lý do Hustlyspace nên làm', requirement:'Nêu ai dùng, ai có thể trả tiền và kế hoạch sau 6 tháng.', heading:/^lý do|^kế hoạch/i, cues:/6 tháng|trả tiền|thu phí|thử nghiệm/i, fix:'Bổ sung người dùng, người chi trả và kế hoạch 6 tháng.'},
];

export const blankDraft = {team:'', folder:'', prototype:'', memo:'', memoPages:'', videoMinutes:'', shared:false, includesOnly:false, flow:false};
export const exampleDraft = {
  team:'TeamABC', folder:'https://drive.google.com/drive/folders/demo-teamabc', prototype:'https://example.com/teamabc-prototype',
  memoPages:'1', videoMinutes:'2.8', shared:true, includesOnly:true, flow:true,
  memo:'Prototype: https://example.com/teamabc-prototype\n\nVấn đề: Khi dùng Hustlyspace để chuẩn bị nộp bài, đội thi phải đối chiếu hạn ở Rounds và checklist trong booklet. Ảnh minh họa: màn hình Rounds bên cạnh trang 6 của booklet.\n\nNgười dùng: Sinh viên trong đội thi đang chia checklist thủ công qua chat, còn BTC phải trả lời câu hỏi lặp lại về hồ sơ.\n\nĐề xuất: Enhance. Thêm bước rà hồ sơ ngay trong Build Phase. Đội sẽ thấy từng mục còn thiếu cùng hướng dẫn sửa.\n\nVai trò của AI: Mô hình đọc bản memo, đối chiếu từng câu hỏi và trích câu có bằng chứng. Cách đánh dấu thủ công chỉ xác nhận có một tệp PDF.\n\nLý do: BTC có thể trả tiền theo cuộc thi để giảm thời gian xác minh hồ sơ. Trong 6 tháng, thử nghiệm với vài cuộc thi và đo tỷ lệ hồ sơ phải bổ sung.',
};

export function normalizeDraft(value={}) {
  return Object.fromEntries(Object.entries(blankDraft).map(([key,defaultValue])=>{
    const input=value?.[key];
    return [key,typeof input===typeof defaultValue ? typeof input==='string' ? input.trim().slice(0,key==='memo'?6000:500) : input : defaultValue];
  }));
}

function validLink(value, drive=false) {
  try {
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password && url.hostname.includes('.') &&
      (!drive || (url.hostname==='drive.google.com' && /\/folders\/[^/]+\/?$/.test(url.pathname)));
  } catch { return false; }
}
function score(ok, title, detail, source='Booklet · trang 5–6') {
  return {ok,title,detail,source};
}
export function checkFiles(raw) {
  const d=normalizeDraft(raw);
  const teamOk=/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,59}$/u.test(d.team);
  const topLine=d.memo.split(/\r?\n/)[0] ?? '';
  const topLinks=topLine.match(/https:\/\/[^\s<>"']+/g) ?? [];
  const hasPrototype=validLink(d.prototype)&&topLinks.includes(d.prototype);
  return [
    score(teamOk&&validLink(d.folder,true),'Thư mục Google Drive',teamOk&&validLink(d.folder,true) ? 'Tên thư mục cần dùng: '+d.team+'_HACK@HUSTLY_2026.' : 'Điền tên đội và URL Google Drive dạng /folders/.'),
    score(d.shared,'Quyền xem liên kết',d.shared?'Bạn đã xác nhận thư mục mở cho bất kỳ ai có liên kết.':'Mở link trong tab ẩn danh và kiểm tra quyền xem.'),
    score(d.includesOnly,'Đúng 2 tệp',d.includesOnly?'Bạn đã xác nhận có đúng Founder memo và video demo.':'Chỉ để Founder memo và video demo trong thư mục.'),
    score(Number(d.memoPages)===1,'Founder memo tối đa 1 trang',Number(d.memoPages)===1?'Bạn đã khai báo 1 trang.':'Nhập số trang PDF và rút gọn còn 1 trang.'),
    score(Number(d.videoMinutes)>0&&Number(d.videoMinutes)<=3,'Video demo tối đa 3 phút',Number(d.videoMinutes)>0&&Number(d.videoMinutes)<=3?'Bạn đã khai báo '+d.videoMinutes+' phút.':'Nhập độ dài video (phút) trong khoảng 0–3.'),
    score(hasPrototype,'Link prototype ở dòng đầu memo',hasPrototype?'Dòng đầu có đúng URL prototype.':'Điền URL HTTPS và đặt URL đó ở dòng đầu tiên của memo.','Booklet · trang 5, 7'),
    score(d.flow,'Prototype bấm hết luồng chính',d.flow?'Bạn đã xác nhận luồng và thời hạn mở liên kết.':'Thử luồng chính và giữ liên kết mở đến hết 20/12.','Booklet · trang 5'),
  ];
}

export function reviewSample(raw) {
  const d=normalizeDraft(raw);
  const lines=d.memo.split(/\r?\n/).map(s=>s.trim()).filter(s=>s.length>=35&&!s.startsWith('Prototype:'));
  return questions.map(q=>{
    const matches=lines.filter(line=>q.cues.test(line));
    const evidence=matches.find(line=>q.heading.test(line)) ?? matches[0] ?? '';
    return {id:q.id, label:evidence?'found':'missing', evidence:evidence.slice(0,200), detail:evidence?'Đoạn này có tín hiệu liên quan. Hãy tự đối chiếu yêu cầu trước khi nộp.':q.fix};
  });
}

export function validateReview(result,memo) {
  if (!Array.isArray(result) || result.length!==questions.length) throw new Error('Unexpected review result');
  return questions.map(({id,fix})=>{
    const item=result.find(r=>r?.id===id);
    if (!item || !['found','missing','unclear'].includes(item.label) || typeof item.detail!=='string' || typeof item.evidence!=='string') throw new Error('Invalid review item');
    const evidence=item.evidence.trim().slice(0,300);
    if (item.label==='found' && (!evidence || !memo.includes(evidence))) {
      return {id,label:'unclear',evidence:'',detail:fix};
    }
    return {id,label:item.label,evidence:memo.includes(evidence)?evidence:'',detail:item.detail.slice(0,500)};
  });
}

