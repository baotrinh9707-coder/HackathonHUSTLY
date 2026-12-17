import { draw, escape as esc, read, setupThemeControl } from './ui.js';
import { eventUrl, poolPath } from './data.js';
import { acceptedFiles, uploadLimit } from './cv.js';
import { href, lang, scoped, localProfile, ownedEvents, storeChecked, picture } from './session.js';

const route = (item, view) => '/competition/' + (item.id || item.slug) + '/' + view;
const field = (name, title, type = 'text', attributes = 'required') =>
  `<label>${title}<input name="${name}" type="${type}" maxlength="255" ${attributes}></label>`;
const select = (name, title, options) =>
  `<label>${title}<select name="${name}" required><option value="">Chọn…</option>${options.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label>`;
const paragraph = (name, title) => `<label>${title}<textarea name="${name}" maxlength="5000" rows="4" required></textarea></label>`;
const localDay = () => new Date().toLocaleDateString('sv-SE');
export function registrationLink(item) {
  if (item.slug === eventUrl.slice(3)) return `<a class="site-btn primary" href="${href(poolPath)}">Vào Pool</a>`;
  if (!item.id) return `<a class="site-btn primary" href="${href('/people')}">Tìm đồng đội</a>`;
  return `${item.status === 'Open' ? `<a class="site-btn primary" href="${href(route(item,'apply'))}">${lang('Đăng ký','Register')}</a>` : ''}
    <a class="site-btn" href="${href(route(item,'pool'))}">Tìm đồng đội</a>`;
}

export function mountOrganizer(root, edit) {
  const draftKey = scoped('competition-drafts');
  const getDrafts = () => read(draftKey, []);
  const current = edit && ownedEvents().find(item=>item.slug===edit);
  if (edit && !current) {
    root.innerHTML = '<p>Hãy mở cuộc thi từ mục Hoạt động của tài khoản tổ chức.</p>';
    return;
  }
  const fresh = () => ({ slug: crypto.randomUUID(), rounds:[{}], questions:[], min:1, max:3 });
  let draft = current || fresh();
  let step = 1;
  let loading = false;
  const dialog = document.querySelector('#site-dialog');
  root.innerHTML = `<header class="section-head"><button type="button" class="site-back" data-leave aria-label="${lang('Quay lại','Back')}">${draw('chevron-left')}<span><b>hustly</b> space</span></button>
    <div class="site-actions"><button class="round-action" data-action="language">${lang('VI','EN')}</button>
    <button class="round-action" data-mode aria-label="Đổi giao diện sáng tối"></button><details class="nav-dropdown drafts"><summary class="site-btn"></summary><div class="nav-menu"></div></details>
    <button class="site-btn" data-reset>${draw('rotate-ccw')} ${lang('Đặt lại','Reset form')}</button>
    <button class="site-btn primary" data-preview>${draw('eye')} ${lang('Trang sự kiện','Event page')}<span aria-hidden="true">🔒</span></button></div></header>
    <nav class="site-tabs"><button class="site-btn primary" aria-label="${lang('Thông tin cuộc thi','Competition Info')}" data-step="1">${lang('Thông tin cuộc thi','Competition Info')}</button>
      <button class="site-btn" aria-label="${lang('Đăng ký','Registration')}" data-step="2">${lang('Đăng ký','Registration')}</button></nav>
    <div class="organizer-grid"><form id="competition-form" class="form-stack">
      <div data-info class="form-stack">
        <section class="site-card detail-card form-stack"><h1>${lang('Thông tin cơ bản','Basic Information')}</h1>
          <p class="form-lead">${lang('Điền thông tin cuộc thi để cập nhật bản xem trước bên cạnh.','Tell us about your competition — this fills the live preview on the right as you type.')}</p>
          <div class="brief-upload form-stack">
            <label><b>${draw('file-text')} ${lang('Thả tài liệu để tự điền thông tin','Drop a file here to auto-fill')}</b>
              <small>${lang('Chọn PDF, DOCX hoặc ảnh để Gemini trích xuất thông tin cuộc thi.','PDF, DOCX or image with your competition details — we’ll fill the fields below')}</small>
              <input type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" data-brief></label>
            <div class="site-actions" data-brief-tools hidden><button type="button" class="site-btn" data-extract disabled>${draw('file-up')} ${lang('Đọc bằng Gemini','Read with Gemini')}</button>
              <small>${lang('Gửi tệp tới Google · tối đa 5 MB','Send this file to Google · up to 5 MB')}</small></div>
            <span role="status" data-feedback></span>
          </div>
          ${['title','host'].map((key,i)=>`<label class="basic-field"><span>${i ? lang('Đơn vị tổ chức','Organization') : lang('Tên cuộc thi','Competition Title')}<i aria-hidden="true">*</i></span>
            <input name="${key}" maxlength="255" required pattern=".*\\S.*" placeholder="${i ? 'e.g., National Economics University':'e.g., Bản Lĩnh Marketer 11'}"><small aria-hidden="true" data-count="${key}"></small></label>`).join('')}
          <label class="basic-field"><span>${lang('Mô tả','Description')}<i aria-hidden="true">*</i></span>
            <textarea name="summary" placeholder="${lang('Mô tả cuộc thi…','Describe your competition...')}" rows="5" required maxlength="5000"></textarea></label>
          ${field('cover','Ảnh bìa','file','accept="image/*"')}
          <div class="form-grid">${select('type','Loại cuộc thi',['Hackathon','Case Competition','Pitch / Startup','Research / Paper','Debate / MUN'])}
          ${select('category','Lĩnh vực',['Technology & Engineering','Business & Economics','Science & Research','Policy, Law & Society','Creativity & Media','Education & Leadership'])}
          ${field('start','Ngày bắt đầu','date')}${field('end','Ngày kết thúc','date')}
          ${field('opens','Mở đăng ký','date')}${field('closes','Hạn đăng ký','date')}</div>
          ${field('contact','Liên kết liên hệ','url','required pattern="https?://.+"')}
        </section>
        <section class="site-card detail-card form-stack"><h2>${lang('Đội và đối tượng','Team & Eligibility')}</h2><div class="form-grid">
          ${field('min','Thành viên tối thiểu','number','required min="1" max="50"')}${field('max','Thành viên tối đa','number','required min="1" max="50"')}
          ${select('hostType','Loại đơn vị',['Student Organization','Organization'])}${select('audience','Đối tượng',['High School Student','University Student','Professional'])}
        </div>${field('place','Địa điểm')}</section>
        <section class="site-card detail-card form-stack"><h2>${lang('Lịch vòng thi','Rounds & Timeline')}</h2>
          <div class="form-stack" data-rounds></div><button type="button" class="site-btn" data-round>${draw('plus')} Thêm vòng</button>
          ${field('prize','Giải thưởng (tùy chọn)','text','')}${field('organizers','Người phụ trách (tùy chọn)','text','')}</section>
      </div>
      <section class="site-card detail-card form-stack" data-registration hidden><h2>Biểu mẫu đăng ký</h2>
        ${select('mode','Cách đăng ký',['Trên trang này','Qua liên kết'])}
        <label data-questions>Câu hỏi dành cho đội thi, mỗi dòng một câu<textarea name="questions" rows="5" maxlength="1500"></textarea></label>
        ${field('external','Liên kết đăng ký','url','pattern="https?://.+"')}
      </section>
      <p role="alert"></p><button class="site-btn primary" type="submit"></button>
    </form><aside class="organizer-preview"><div class="section-head"><h2>${lang('Xem trước giao diện của thí sinh','Live preview — What applicants see')}</h2></div>
      <div class="preview-bar"><span>${lang('Bản nháp','Draft')}</span>
        <button type="button" data-copy aria-label="${lang('Sao chép liên kết','Copy link')}">${draw('link-2')}</button>
        <button type="button" aria-label="Đóng xem trước" data-hide>${draw('x')}</button></div>
      <div class="site-card detail-card" data-card></div><p class="draft-note" aria-live="polite"></p></aside></div>`;
  const find = selector => root.querySelector(selector);
  setupThemeControl(find('[data-mode]'));
  const form = find('#competition-form');
  const fields = form.elements;
  const alert = find('[role=alert]');
  const preview = find('.organizer-preview');
  const rounds = find('[data-rounds]');
  const drafts = find('.drafts');

  function addRound(item = {}) {
    const row = document.createElement('fieldset');
    row.className = 'form-stack';
    row.innerHTML = field('roundName','Tên vòng') + '<div class="form-grid">' + field('roundStart','Bắt đầu vòng','date') +
      field('roundEnd','Kết thúc vòng','date') + '</div>' + paragraph('roundDetail','Mô tả vòng') + '<button class="site-btn" type="button">Xóa vòng</button>';
    row.elements.roundName.value = item.name || '';
    row.elements.roundStart.value = item.start || '';
    row.elements.roundEnd.value = item.end || '';
    row.elements.roundDetail.value = item.description || '';
    row.querySelector('button').onclick = () => {
      if (rounds.childElementCount > 1) { row.remove(); update(); }
    };
    rounds.append(row);
  }
  function readDraft() {
    const data = new FormData(form);
    const result = { ...draft };
    for (const [key, value] of data) if (typeof value === 'string' && !key.startsWith('round')) result[key] = value.trim();
    result.questions = fields.questions.value.split('\n').map(s=>s.trim()).filter(Boolean);
    result.rounds = [...rounds.children].map(row=>({
      name:row.elements.roundName.value.trim(), start:row.elements.roundStart.value, end:row.elements.roundEnd.value,
      description:row.elements.roundDetail.value.trim(),
    }));
    return result;
  }
  function displayDrafts() {
    const items = getDrafts();
    drafts.querySelector('summary').textContent = lang('Bản nháp','Drafts') + ' (' + items.length + ')';
    const list = drafts.querySelector('.nav-menu');
    list.innerHTML = items.length ? '' : '<p>Chưa có bản nháp.</p>';
    for (const item of items) {
      const entry = document.createElement('button');
      entry.type = 'button';
      entry.textContent = item.title || 'Chưa đặt tên';
      entry.onclick = () => { drafts.open = false; load(item); };
      list.append(entry);
    }
  }
  function update(persist = true) {
    draft = readDraft();
    const external = draft.mode === 'Qua liên kết';
    fields.external.parentElement.hidden = !external;
    fields.external.disabled = step === 1 || !external;
    fields.external.required = external;
    find('[data-questions]').hidden = external;
    for (const btn of rounds.querySelectorAll('button')) btn.hidden = rounds.childElementCount === 1;
    fields.max.min = fields.min.value || 1;
    fields.end.min = fields.start.value;
    fields.closes.min = fields.opens.value;
    fields.closes.max = fields.end.value;
    for (const key of ['title','host']) find('[data-count='+key+']').textContent = fields[key].value.length+'/255';
    find('[data-preview]').disabled = !preview.hidden && !current;
    find('[data-preview] span').hidden = !find('[data-preview]').disabled;
    find('[data-copy]').disabled = !current;
    for (const row of rounds.children) row.elements.roundEnd.min = row.elements.roundStart.value;
    find('[data-card]').innerHTML = `<div class="event-cover">${draft.banner ? '<img src="'+esc(draft.banner)+'" alt="Ảnh bìa">' : '<div>'+draw('image')+'<b>'+lang('Ảnh bìa','Banner Image')+'</b><small>'+lang('Tải ảnh vuông lên để xem trước','Upload a 1:1 banner image to see it here')+'</small></div>'}</div>
      <h2>${esc(draft.title || lang('Tên cuộc thi','Your competition title'))} ${draw('arrow-up-right')}</h2><p>${esc(draft.host || lang('Đơn vị tổ chức','Organization'))}</p>
      <ul class="site-meta"><li>${draw('calendar-days')} ${esc(draft.start || '…')} – ${esc(draft.end || '…')}</li>
      <li>${draw('users')} ${esc(draft.min)}–${esc(draft.max)}</li><li>${esc(draft.place)}</li></ul>
      <p>${esc(draft.summary)}</p>${draft.rounds.map(r=>'<h3>'+esc(r.name)+'</h3><p>'+esc(r.description)+'</p>').join('')}
      <p>${esc(draft.prize)}</p><p>${esc(draft.organizers)}</p>${draft.questions.map(q=>'<p>'+esc(q)+'</p>').join('')}`;
    alert.textContent = '';
    if (persist) {
      try {
        storeChecked(draftKey, [draft,...getDrafts().filter(item=>item.slug!==draft.slug)]);
        find('.draft-note').textContent = 'Đã lưu bản nháp trên trình duyệt.';
      } catch { alert.textContent = 'Bộ nhớ đầy. Hãy kiểm tra dung lượng ảnh.'; }
    }
    displayDrafts();
  }
  function stepTo(value) {
    if (loading) return;
    if (value === 2 && step === 1 && !form.reportValidity()) return;
    step = value;
    find('[data-info]').hidden = step !== 1;
    find('[data-registration]').hidden = step !== 2;
    fields.mode.disabled = step === 1;
    fields.external.disabled = step === 1 || fields.mode.value !== 'Qua liên kết';
    for (const tab of root.querySelectorAll('[data-step]')) tab.classList.toggle('primary', Number(tab.dataset.step) === step);
    find('button[type=submit]').textContent = step === 1 ? 'Tiếp tục đăng ký' : 'Đăng trên bản local';
    root.scrollIntoView({block:'start'});
  }
  function load(item) {
    draft = item;
    form.reset();
    rounds.replaceChildren();
    item.rounds.forEach(addRound);
    for (const key of Object.keys(item)) {
      const input = fields.namedItem(key);
      if (input && input.type !== 'file') input.value = key === 'questions' ? item.questions.join('\n') : item[key];
    }
    fields.mode.value = item.mode || 'Trên trang này';
    find('.draft-note').textContent = '';
    stepTo(1);
    update(false);
  }
  function confirmChange(title, action, onConfirm) {
    dialog.innerHTML = `<div class="site-dialog-form"><h2 id="site-dialog-title">${title}</h2>
      <div class="site-actions"><button class="site-btn" data-action="close-dialog">Tiếp tục sửa</button><button class="site-btn primary" data-confirm>${action}</button></div></div>`;
    dialog.querySelector('[data-confirm]').onclick = () => { dialog.close(); onConfirm(); };
    dialog.showModal();
  }
  find('[data-leave]').onclick = () => confirmChange('Rời trang tạo cuộc thi?', 'Rời trang', () => location.assign(href('/')));
  find('[data-reset]').onclick = () => confirmChange('Xóa nội dung bản nháp đang mở?', 'Đặt lại', () => {
    storeChecked(draftKey, getDrafts().filter(item=>item.slug!==draft.slug));
    load(fresh());
  });
  find('[data-hide]').onclick = () => {
    preview.hidden = true;
    find('[data-preview]').disabled = false;
    find('[data-preview] span').hidden = true;
  };
  find('[data-preview]').onclick = () => {
    if (current && !preview.hidden) return location.assign(href('/c/'+current.slug));
    preview.hidden = false;
    update(false);
    preview.scrollIntoView({block:'center'});
  };
  find('[data-copy]').onclick = async () => {
    if (!current) return;
    const link = location.origin+'/c/'+current.slug;
    try { await navigator.clipboard.writeText(link); find('.draft-note').textContent = lang('Đã sao chép liên kết.','Link copied.'); }
    catch { find('.draft-note').textContent = link; }
  };
  for (const tab of root.querySelectorAll('[data-step]')) tab.onclick = () => stepTo(Number(tab.dataset.step));
  find('[data-round]').onclick = () => { addRound(); update(); };
  const brief = find('[data-brief]');
  const extract = find('[data-extract]');
  const feedback = find('[data-feedback]');
  let request;
  brief.onchange = () => {
    request?.abort();
    const file = brief.files[0];
    find('[data-brief-tools]').hidden = !file;
    extract.disabled = !file || !file.size || file.size > uploadLimit || !acceptedFiles.includes(file.type);
    feedback.textContent = file && extract.disabled ? 'Chọn PDF, DOCX, PNG hoặc JPEG tối đa 5 MB.' : (file?.name || '');
  };
  extract.onclick = async () => {
    const file = brief.files[0];
    const id = draft.slug;
    const controller = new AbortController();
    request = controller;
    extract.disabled = true;
    feedback.textContent = 'Đang đọc tài liệu…';
    try {
      const response = await fetch('/api/competitions/parse', {
        method:'POST', headers:{'Content-Type':file.type}, body:file, signal:controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (draft.slug !== id || brief.files[0] !== file) return;
      for (const [key,value] of Object.entries(data.brief)) {
        const input = fields.namedItem(key);
        if (input && !input.value.trim()) input.value = value;
      }
      update();
      feedback.textContent = 'Đã điền các mục trống. Hãy đối chiếu lại với tài liệu.';
    } catch (error) {
      if (!controller.signal.aborted) feedback.textContent = error.message;
    } finally {
      if (request === controller && brief.files[0] === file) extract.disabled = false;
    }
  };
  form.onreset = () => {
    request?.abort();
    feedback.textContent = '';
    find('[data-brief-tools]').hidden = true;
    extract.disabled = true;
  };
  form.oninput = event => { if (event.target !== fields.cover && event.target !== brief) update(); };
  fields.cover.onchange = async () => {
    const file = fields.cover.files[0];
    if (!file) return;
    loading = true;
    const id = draft.slug;
    try {
      const banner = await picture(file);
      if (draft.slug === id && fields.cover.files[0] === file) { draft.banner = banner; update(); }
    } catch { alert.textContent = 'Chọn một ảnh hợp lệ tối đa 5 MB.'; }
    finally { loading = false; }
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (loading) return;
    if (step === 1) return stepTo(2);
    const item = readDraft();
    const today = localDay();
    const status = today < item.opens ? 'Upcoming' : today <= item.closes ? 'Open' : today <= item.end ? 'Ongoing' : 'Completed';
    const entry = {...item, status, id:item.slug, mark:item.title.slice(0,2), color:'teal', created:Date.now(),
      team:item.min+'–'+item.max, duration:item.start+' – '+item.end };
    try {
      storeChecked(scoped('hosted-events'), [entry,...ownedEvents().filter(c=>c.slug!==entry.slug)]);
      storeChecked(draftKey, getDrafts().filter(c=>c.slug!==entry.slug));
      location.assign(href('/c/'+entry.slug));
    } catch { alert.textContent = 'Chưa lưu được cuộc thi. Hãy kiểm tra dung lượng trình duyệt.'; }
  };
  load(getDrafts().find(d=>d.slug===edit) || draft);
}

export function mountApplication(root, item, pool) {
  const detail = href('/c/'+item.slug);
  const back = pool ? href('/') : detail;
  const backLink = `<a class="site-back" href="${back}">${draw('arrow-left')} ${lang('Quay lại','Back')}</a>`;
  const key = scoped('registrations');
  const saved = read(key,{})[item.slug];
  const profile = localProfile();
  root.innerHTML = `<div class="application">${backLink}<h1>${esc(item.title)}</h1><p>${esc(item.host)} · ${esc(item.team)} thành viên · ${esc(item.closes)}</p>
    <div class="site-card detail-card form-stack" id="application-panel"></div></div>`;
  const panel = root.querySelector('#application-panel');
  if (pool) {
    panel.innerHTML = `<h2>Team up & apply</h2>${saved ? `<p>Đội của bạn · ${esc(saved.team)}</p>` : '<p>Tạo đội để đăng ký hoặc tìm đồng đội theo kỹ năng.</p>'}
      <div class="site-actions"><a class="site-btn" href="${href('/people')}#match">Ghép CV</a>
      ${item.status === 'Open' ? `<a class="site-btn primary" href="${href(route(item,'apply'))}">Đăng ký đội</a>` : ''}
      <a class="site-btn" href="${detail}">Trang sự kiện</a></div>`;
    return;
  }
  if (item.status !== 'Open') { panel.textContent = 'Cuộc thi đang ngoài thời gian đăng ký.'; return; }
  if (item.mode === 'Qua liên kết' && /^https?:\/\//i.test(item.external)) {
    panel.innerHTML = `<a class="site-btn" target="_blank" rel="noreferrer" href="${esc(item.external)}">Mở trang đăng ký của ban tổ chức ${draw('external-link')}</a>`;
    return;
  }
  const min = Number(item.min), max = Number(item.max);
  panel.innerHTML = `<form class="form-stack">
      <div data-first class="form-stack"><h2>${lang('Đội của bạn','Your Team')}</h2>
        ${field('team','Tên đội')}${field('slogan','Khẩu hiệu','text','')}
        ${item.questions.map((q,i)=>field('question'+i,esc(q))).join('')}</div>
      <div data-second class="form-stack" hidden><h2>${lang('Thành viên','Team Members')}</h2>
        <div class="form-stack" data-names></div>
        <button type="button" class="site-btn" data-more>Thêm thành viên</button></div>
      <div class="site-actions"><a href="${detail}" class="site-btn">Hủy</a><button type="button" class="site-btn" data-prev hidden>Trước</button>
        <button type="submit" class="site-btn primary">Tiếp tục</button></div><p role="alert"></p></form>`;
  const form = panel.querySelector('form');
  const names = form.querySelector('[data-names]');
  const add = form.querySelector('[data-more]');
  function appendName(name='') {
    const row = document.createElement('div');
    row.className = 'member-row';
    row.innerHTML = field('person','Tên thành viên') + (names.childElementCount >= min ? '<button type="button" class="site-btn">Xóa</button>' : '');
    row.querySelector('input').value = name;
    if (row.querySelector('button')) row.querySelector('button').onclick = () => { row.remove(); add.hidden = false; };
    names.append(row);
    add.hidden = names.childElementCount >= max;
  }
  function showMembers(show) {
    form.querySelector('[data-first]').hidden = show;
    form.querySelector('[data-second]').hidden = form.querySelector('[data-prev]').hidden = !show;
    for (const input of names.querySelectorAll('input')) input.disabled = !show;
    form.querySelector('[type=submit]').textContent = show ? 'Xác nhận đăng ký local' : 'Tiếp tục';
  }
  for (let i=0; i<Math.max(min,Math.min(saved?.people.length || 0,max)); i++) appendName(saved?.people[i] || (i===0 ? profile.name : ''));
  add.onclick = () => appendName();
  showMembers(false);
  form.querySelector('[data-prev]').onclick = () => showMembers(false);
  if (saved) {
    form.elements.team.value = saved.team;
    form.elements.slogan.value = saved.slogan;
    item.questions.forEach((_,i)=>{form.elements['question'+i].value = saved.answers[i] || '';});
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (!form.querySelector('[data-first]').hidden) return showMembers(true);
    const data = new FormData(form);
    const entries = read(key,{});
    entries[item.slug] = { team:data.get('team'), slogan:data.get('slogan'), people:data.getAll('person'), questions:item.questions, answers:item.questions.map((_,i)=>data.get('question'+i)) };
    try {
      storeChecked(key,entries);
      location.assign(href('/your-activities'));
    } catch { form.querySelector('[role=alert]').textContent='Trình duyệt chưa lưu được đơn. Hãy thử lại.'; }
  };
}
