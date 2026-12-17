import {draw,escape,read,save} from './ui.js';
import {announcements,briefUrl,poolPath,sitePath} from './data.js';
import {blankDraft,exampleDraft,normalizeDraft,checkFiles,reviewSample,questions} from './checklist.js';

const key='submission-check-draft';
const member = new URLSearchParams(location.search).get('member') === '1';
const roundsHref = escape(sitePath(poolPath, {tab:'rounds', prototype:'1', member}));
const announcementsHref = escape(sitePath(poolPath, {tab:'announcements', member}));
const state={draft:normalizeDraft(read(key,blankDraft)), step:0, result:null, mode:'demo', busy:false, error:''};
const steps=['Hồ sơ','Rà soát','Xác nhận'];
const labels={found:'Có dấu hiệu đáp ứng',missing:'Cần bổ sung',unclear:'Cần xem lại'};
const useAI=()=>state.mode==='ai'&&state.draft.memo.trim()!==exampleDraft.memo;
const modeNote=()=>(useAI()?'Chế độ AI gửi nội dung memo tới OpenAI khi bấm rà hồ sơ.':'Chế độ demo dùng quy tắc minh họa để rà nội dung memo.')+' Các link và tệp được xác nhận thủ công.';

function field(label,key,type='text',extra='') {
  return '<label class="check-field">'+label+'<input type="'+type+'" name="'+key+'" value="'+escape(state.draft[key])+'" '+extra+'></label>';
}
function checkbox(key,label) {
  return '<label class="check-box"><input type="checkbox" name="'+key+'" '+(state.draft[key]?'checked':'')+'><span>'+label+'</span></label>';
}
function form() {
  return '<form class="surface check-panel" data-check-form><div class="check-panel-head"><div><h2>Hồ sơ dự thi</h2><p>Nhập thông tin và dán nội dung Founder memo để rà theo booklet.</p></div>'+
    '<button type="button" class="pill" data-check="example">Dùng hồ sơ mẫu</button></div><div class="check-fields">'+
    field('Tên đội','team','text','maxlength="60" placeholder="TeamABC"')+
    field('Link thư mục Google Drive','folder','url','placeholder="https://drive.google.com/drive/folders/…"')+
    field('Link prototype','prototype','url','placeholder="https://…"')+
    '<div class="check-numbers">'+field('Số trang memo','memoPages','number','min="0" step="1" placeholder="1"')+field('Độ dài video (phút)','videoMinutes','number','min="0" step="any" placeholder="3"')+'</div>'+
    '<label class="check-field check-memo">Nội dung Founder memo<textarea name="memo" rows="9" maxlength="6000" placeholder="Dòng đầu ghi link prototype…">'+escape(state.draft.memo)+'</textarea></label>'+
    '</div><div class="check-boxes">'+checkbox('shared','Thư mục mở cho bất kỳ ai có liên kết.')+
    checkbox('includesOnly','Thư mục có đúng 2 tệp, Founder memo và video demo.')+
    checkbox('flow','Tôi đã bấm thử luồng chính và sẽ giữ prototype mở đến hết 20/12.')+'</div>'+
    '<p class="check-note">'+modeNote()+'</p>'+
    (state.error?'<p class="check-error" role="alert">'+escape(state.error)+'</p>':'')+
    '<div class="check-actions"><button type="submit" class="wide-button check-primary" '+(state.busy?'disabled':'')+'>'+draw('sparkles')+' '+(state.busy?'Đang rà hồ sơ…':'Rà hồ sơ')+'</button></div></form>';
}
function findings() {
  const result=state.result;
  const missing=result.files.filter(item=>!item.ok).length;
  const reviewIssues=result.items.filter(item=>item.label!=='found').length;
  const canConfirm=!missing&&!reviewIssues;
  return '<section class="surface check-panel"><div class="check-panel-head"><div><h2>Kết quả rà soát</h2><p>'+missing+' mục hồ sơ cần bổ sung · '+reviewIssues+' mục memo cần xem lại</p></div>'+
    '<span class="badge solid">'+(result.mode==='ai'?'Rà bằng AI':'Rà bằng quy tắc · Demo')+'</span></div><h3 class="check-subheading">Checklist nộp bài</h3>'+
    '<ul class="findings">'+result.files.map(item=>'<li>'+draw(item.ok?'check':'triangle-alert')+'<div><strong>'+escape(item.title)+'</strong><p>'+escape(item.detail)+'</p>'+
      '<a class="rule-ref" href="'+briefUrl+'" target="_blank" rel="noopener noreferrer">'+escape(item.source)+'</a></div></li>').join('')+'</ul>'+
    '<h3 class="check-subheading">Nội dung Founder memo</h3><ul class="findings">'+result.items.map(item=>{
      const question=questions.find(q=>q.id===item.id);
      return '<li>'+draw(item.label==='found'?'check':'triangle-alert')+'<div><strong>'+escape(question.title)+'</strong><span class="badge">'+labels[item.label]+'</span>'+
        (item.evidence?'<blockquote>“'+escape(item.evidence)+'”</blockquote>':'')+'<p>'+escape(item.detail)+'</p>'+
        '<a class="rule-ref" href="'+briefUrl+'" target="_blank" rel="noopener noreferrer">Booklet · trang 7</a></div></li>';
    }).join('')+'</ul><div class="check-actions"><button class="pill" data-check="edit">Sửa hồ sơ</button>'+
    '<button class="wide-button check-primary" data-check="confirm" '+(canConfirm?'':'disabled')+'>Xác nhận hồ sơ demo</button></div></section>';
}
function confirmation() {
  return '<section class="surface check-panel check-done"><div class="done-icon">'+draw('check')+'</div><h2>Đã xác nhận hồ sơ demo</h2>'+
    '<p>Hồ sơ của đội '+escape(state.draft.team)+' đã qua bước rà soát trong prototype. Hãy dùng biểu mẫu chính thức trên Hustlyspace để nộp bài.</p>'+
    '<div class="check-actions"><button class="pill" data-check="edit">Quay lại hồ sơ</button><a class="wide-button check-primary" href="'+roundsHref+'">Về Build Phase</a></div></section>';
}
export function renderCheck() {
  return '<main class="check-page" lang="vi"><a class="check-back" href="'+roundsHref+'">'+draw('chevron-left')+' Về Rounds &amp; submit</a>'+
    '<header class="check-heading"><p class="kicker">HACK@HUSTLY · BUILD PHASE</p><h1>Rà hồ sơ trước khi nộp</h1><p>Đối chiếu hồ sơ và Founder memo với các yêu cầu của BTC.</p></header>'+
    '<div class="deadline-note">'+draw('triangle-alert')+'<div><strong>Hai nguồn đang hiển thị hai mốc nộp khác nhau</strong><p>Rounds hiển thị 21:00 ngày 19/12. Booklet trang 6 ghi 23:59 cùng ngày. Để lên kế hoạch, dùng mốc 21:00 và hỏi BTC nếu cần xác nhận.</p><a href="'+briefUrl+'" target="_blank" rel="noopener noreferrer">Mở booklet '+draw('external-link')+'</a></div></div>'+
    '<ol class="check-steps" aria-label="Các bước rà hồ sơ">'+steps.map((label,i)=>'<li '+(i===state.step?'aria-current="step"':'')+'><span>'+(i<state.step?draw('check'):i+1)+'</span>'+label+'</li>').join('')+'</ol>'+
    (state.step===0?form():state.step===1?findings():confirmation())+
    '<details class="surface source-details"><summary>Nguồn dùng trong prototype</summary><p>Checklist và câu hỏi memo lấy từ booklet trang 5–7. Rounds cung cấp lịch Build Phase. Bài hướng dẫn Discord của BTC nằm trong Announcements.</p><ul><li><a href="'+briefUrl+'" target="_blank" rel="noopener noreferrer">Booklet · HACK@HUSTLY</a></li><li><a href="'+roundsHref+'">Build Phase · Rounds</a></li><li><a href="'+announcementsHref+'">'+escape(announcements[0].title)+'</a></li></ul></details></main>';
}
export function setupCheck(app) {
  const render=()=>{app.innerHTML=renderCheck();};
  const move=step=>{state.step=step;render();window.scrollTo(0,0);};
  const syncModeNote=()=>{
    const note=app.querySelector('.check-note');
    if(note) note.textContent=modeNote();
  };
  fetch('/api/check-mode').then(r=>r.json()).then(({mode})=>{
    state.mode=mode;
    syncModeNote();
  }).catch(()=>{});
  app.addEventListener('input',event=>{
    const input=event.target;
    if (!(input.name in blankDraft)) return;
    state.draft[input.name]=input.type==='checkbox'?input.checked:input.value;
    save(key,state.draft);
    if (input.name==='memo') syncModeNote();
  });
  app.addEventListener('click',event=>{
    const action=event.target.closest('[data-check]')?.dataset.check;
    if (action==='example'&&!state.busy) {
      state.draft={...exampleDraft};
      state.error='';
      save(key,state.draft);
      render();
    }
    if (action==='edit') {state.error='';move(0);}
    if (action==='confirm'&&state.result?.files.every(item=>item.ok)&&state.result.items.every(item=>item.label==='found')) move(2);
  });
  app.addEventListener('submit',async event=>{
    if (!event.target.matches('[data-check-form]')) return;
    event.preventDefault();
    if (state.busy) return;
    state.busy=true;
    state.error='';
    const draft=normalizeDraft(state.draft);
    render();
    try {
      let analysis={mode:'demo',items:reviewSample(draft)};
      if (useAI()) {
        const response=await fetch('/api/review',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({memo:draft.memo}),
        });
        if (!response.ok) throw new Error('Review failed');
        analysis=await response.json();
      }
      state.result={...analysis,files:checkFiles(draft)};
      move(1);
    } catch {
      state.error='Dịch vụ AI tạm thời chưa phản hồi. Thử lại hoặc dùng hồ sơ mẫu.';
    } finally {
      state.busy=false;
      if (state.step===0) render();
    }
  });
}

