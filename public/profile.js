import { draw, escape as esc, read } from './ui.js';
import { avatar, href, lang, localProfile, member, picture, role, scoped, storeChecked } from './session.js';
import { projects as sampleProjects } from './site-data.js';
import { inviteButton, messageLink } from './mail-entry.js';
import { loadMail, localPeer } from './mail-api.js';

const socials = ['Facebook', 'Instagram', 'LinkedIn'];
const tribes = ['Ferno', 'Ocea', 'Jade', 'Aura'];
const safeLink = value => /^https?:\/\//i.test(value || '');
const field = (name, label, value = '', type = 'text', extra = '') =>
  `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" maxlength="160" ${extra}></label>`;

function portfolio(p, projects, events) {
  const list = (heading, items) => `<section class="site-card detail-card"><h2>${heading}</h2>
    ${items.length ? items.map(item => `<article class="portfolio-entry">
      <h3>${item.url ? `<a href="${esc(item.url)}">${esc(item.title)} ${draw('arrow-up-right')}</a>` : esc(item.title)}</h3>
      <p>${esc([item.role, item.award, item.detail].filter(Boolean).join(' · '))}</p></article>`).join('') : '<p>Chưa có thông tin.</p>'}</section>`;
  return `<div class="portfolio-grid">
    <div class="form-stack">${list(lang('Dự án','Projects'),projects)}${list(lang('Cuộc thi','Competitions'),events)}</div>
    <aside class="site-card detail-card"><h2>${lang('Giới thiệu','About')}</h2>
      <p>${esc(p.university || 'Chưa cập nhật trường học')}</p><h2>${lang('Kỹ năng','Expertise')}</h2>
      <div class="contest-tags">${p.skills.map(s=>`<span>${esc(s)}</span>`).join('') || '<p>Chưa chọn kỹ năng.</p>'}</div></aside></div>`;
}

export function mountProfile(root, id, dialog, say) {
  const owner = id === role && member;
  const url = new URL(location.href);
  const editing = owner && url.searchParams.has('edit');
  const p = localProfile(id);
  const suffix = id === 'admin' ? '-admin' : '';
  const mine = read('site-projects'+suffix, []).filter(item => owner || item.privacy !== 'private');
  const created = mine.map(project=>({...project,url:href('/projects/'+project.id)}));
  const hosted = read('hosted-events'+suffix, []).map(item=>({...item,role:'Ban tổ chức',url:href('/c/'+item.slug)}));
  const projects = [...created, ...p.projects];
  const events = [...hosted, ...p.competitions];
  const bio = p.bio || (owner
    ? lang('Chia sẻ về điều bạn đang làm và đồng đội bạn muốn tìm.','Tell people what you\'re building, what drives you, and what kind of projects or teammates you\'re looking for.')
    : lang('Chưa cập nhật phần giới thiệu.', 'No bio yet.'));
  function view() {
    root.innerHTML = `<div class="profile-cover"><img src="${esc(p.cover || '/assets/discovery/profile-cover.png')}" alt="Ảnh bìa">
        ${owner ? '<button class="site-btn" data-edit>'+draw('camera')+' Đổi ảnh bìa</button>':''}</div>
      <div class="profile-head"><div class="profile-avatar">${avatar(p)}${owner ? '<button data-edit aria-label="'+lang('Đổi ảnh đại diện','Change avatar')+'">'+draw('pencil')+'</button>':''}</div><h1>${esc(p.name)}</h1>
        ${p.tribe ? '<span class="tribe">'+(p.tribe==='Ocea'?'💧 ':'')+esc(p.tribe)+'</span>' : ''}
        <div class="site-actions">
          ${owner ? `<button class="site-btn" data-view>${draw('eye')}${lang('Xem hồ sơ','View profile')}</button>`:''}
          <button class="site-btn" data-share>${draw('share-2')}${lang('Chia sẻ','Share profile')}</button>
          ${owner ? `<button class="site-btn primary" data-edit>${lang('Sửa hồ sơ','Edit profile')}</button>` : inviteButton('local-' + id) + messageLink('local-' + id)}
        </div></div>
      <p class="profile-bio ${!p.bio?'empty-bio':''}">${esc(bio)}</p>
      <div class="profile-facts">${[['map-pin',lang('Địa điểm','Based in'),p.province || '—'],['graduation-cap',lang('Chuyên ngành','Domain'),p.domain || '—'],['folder-kanban',lang('Dự án','Projects'),projects.length],['trophy',lang('Cuộc thi','Competitions'),events.length]]
        .map(([icon,label,value])=>`<div>${draw(icon)} ${label}<b>${esc(value)}</b></div>`).join('')}</div>
      <div class="site-actions social-links">${!socials.some(n=>safeLink(p[n.toLowerCase()]))?lang('Chưa có liên kết mạng xã hội','No social links yet'):''}${socials.filter(name=>safeLink(p[name.toLowerCase()])).map(name=>`<a class="read-link" href="${esc(p[name.toLowerCase()])}" target="_blank" rel="noreferrer">${name} ${draw('external-link')}</a>`).join('')}
      ${owner ? `<a class="site-btn" href="${href('/people')}#cv">${draw('file-text')} CV của tôi</a><a class="read-link" href="${href('/people')}#match">Ghép CV ${draw('arrow-right')}</a>` : ''}</div>
      ${portfolio(p,projects,events)}`;
    for (const edit of root.querySelectorAll('[data-edit]')) edit.onclick = () => {
      const changeCover = edit.closest('.profile-cover');
      const changeAvatar = edit.closest('.profile-avatar');
      editor();
      if (changeAvatar) root.querySelector('[name=avatar]').click();
      if (changeCover) root.querySelector('[name=cover]').click();
    };
    const share = root.querySelector('[data-share]');
    share.onclick = async () => {
      share.disabled = true;
      let address = location.origin + '/user/' + id;
      let local = true;
      if (member) {
        try {
          const publicId = owner ? (await loadMail()).me.id : await localPeer(id);
          address = location.origin + '/messages?profile=' + encodeURIComponent(publicId);
          local = false;
        } catch { /* Preserve the browser-only link if the demo server is offline. */ }
      }
      const label = local ? lang('Liên kết chỉ dùng trong trình duyệt này', 'Link for this browser only')
        : lang('Liên kết hồ sơ công khai', 'Public profile link');
      try {
        await navigator.clipboard.writeText(address);
        say(lang('Đã sao chép · ', 'Copied · ') + label);
      } catch {
        if (!dialog.open) {
          dialog.innerHTML = `<div class="site-dialog-form"><header><h2 id="site-dialog-title">${label}</h2>
            <button class="site-btn" data-action="close-dialog">${lang('Đóng', 'Close')}</button></header>
            <input aria-label="${label}" readonly value="${esc(address)}"></div>`;
          dialog.showModal();
          dialog.querySelector('input').select();
        } else say(address);
      } finally { share.disabled = false; }
    };
    if (owner) root.querySelector('[data-view]').onclick = () => {
      dialog.innerHTML = `<div class="site-dialog-form"><header><h2 id="site-dialog-title">${esc(p.name)}</h2>
        <button class="site-btn" data-action="close-dialog">Đóng</button></header><p>${esc(bio)}</p>
        ${portfolio(p,projects,events)}</div>`;
      dialog.showModal();
    };
  }

  function editor() {
    const available = [...sampleProjects, ...mine];
    root.innerHTML = `<form class="profile-editor form-stack">
      <header class="section-head"><h1>${lang('Sửa hồ sơ','Edit profile')}</h1><div class="site-actions">
        <a class="site-btn" href="${href('/user/'+role)}">Hủy</a><button class="site-btn primary">Lưu thay đổi</button></div></header>
      <p class="profile-visibility">${draw('globe')}${lang(
        'Thành viên trên máy chủ demo có thể xem tên, ảnh, giới thiệu, tỉnh thành, trường, nhóm, chuyên ngành, kỹ năng, liên kết xã hội, dự án công khai và cuộc thi của bạn. Ngày sinh và giới tính được giữ riêng tư. CV và tuổi chỉ hiện khi bạn bật chia sẻ.',
        'Members on this demo server can see your name, photo, bio, province, university, tribe, domain, skills, social links, public projects and competitions. Your birth date and gender stay private. Age and CV are opt-in.'
      )}</p>
      <div class="site-card detail-card form-stack">
        <div class="form-grid">${field('name','Tên hiển thị',p.name,'text','required pattern=".*\\S.*"')}${field('province','Tỉnh thành',p.province)}
          ${field('birthday','Ngày sinh',p.birthday,'date')}${field('gender','Giới tính',p.gender)}
          ${field('university','Trường',p.university)}${field('domain','Chuyên ngành',p.domain)}</div>
        <label class="inline-check"><input type="checkbox" name="showAge" ${p.showAge ? 'checked' : ''}>Hiển thị tuổi trên hồ sơ công khai</label>
        <label>Giới thiệu<textarea name="bio" rows="3" maxlength="1000">${esc(p.bio)}</textarea></label>
        <label>Nhóm<select name="tribe"><option value="">Chưa chọn</option>${tribes.map(t=>`<option ${p.tribe===t?'selected':''}>${t}</option>`).join('')}</select></label>
        <label>Kỹ năng (tối đa 5, ngăn cách bằng dấu phẩy)<input name="skills" maxlength="240" value="${esc(p.skills.join(', '))}"></label>
        <div class="form-grid">${['avatar','cover'].map((key,index)=>`<label>${index?'Ảnh bìa':'Ảnh đại diện'}<input type="file" name="${key}" accept="image/*"></label>`).join('')}</div>
        ${socials.map(name=>field(name.toLowerCase(),name,p[name.toLowerCase()],'url','pattern="https?://.+"')).join('')}
        <a class="read-link" href="${href('/people')}#cv" target="_blank">${draw('file-up')} Tải CV và đọc bằng Gemini</a>
      </div>
      <div class="site-card detail-card form-stack"><h2>Dự án</h2>
        <div class="site-actions">${available.filter(item=> !mine.includes(item)).map(item=>`<label class="inline-check"><input type="checkbox" name="project" value="${esc(item.id)}" ${p.projects.some(v=>v.id===item.id)?'checked':''}>${esc(item.title)}</label>`).join('')}</div>
        <a class="read-link" target="_blank" href="${href('/projects',{create:1})}">${draw('plus')} Tạo dự án</a>
        <h2>Cuộc thi</h2><div id="past-events" class="form-stack"></div>
        <button class="site-btn" type="button" data-add>Thêm cuộc thi</button>
        <p role="alert"></p><button class="site-btn primary">Lưu thay đổi</button></div></form>`;
    const form = root.querySelector('form');
    function row(item = {}) {
      const panel = document.createElement('fieldset');
      panel.className = 'form-grid';
      panel.innerHTML = field('title','Tên cuộc thi',item.title,'text','required') + field('role','Vai trò',item.role) +
        field('award','Kết quả',item.award) + field('detail','Mô tả',item.detail) + '<button type="button" class="site-btn">Xóa mục</button>';
      panel.querySelector('button').onclick = () => panel.remove();
      form.querySelector('#past-events').append(panel);
    }
    p.competitions.forEach(row);
    form.querySelector('[data-add]').onclick = () => row();
    form.onsubmit = async event => {
      event.preventDefault();
      const data = new FormData(form);
      const draft = { ...p };
      draft.showAge = data.has('showAge');
      for (const name of ['name','province','gender','birthday','university','domain','bio','tribe','instagram','facebook','linkedin']) draft[name] = data.get(name).trim();
      draft.skills = [...new Set(data.get('skills').split(',').map(s=>s.trim()).filter(Boolean))];
      draft.projects = sampleProjects.filter(item=>data.getAll('project').includes(item.id)).map(item=>({id:item.id,title:item.title,url:'/projects/'+item.id}));
      draft.competitions = [...form.querySelectorAll('fieldset')].map(set=>Object.fromEntries([...set.querySelectorAll('input')].map(input=>[input.name,input.value.trim()])));
      const alert = form.querySelector('[role=alert]');
      try {
        if (draft.skills.length > 5) throw new Error('Chọn tối đa 5 kỹ năng.');
        for (const key of ['avatar','cover']) if (data.get(key).size) draft[key] = await picture(data.get(key));
        storeChecked(scoped('portfolio'),draft);
        location.assign(href('/user/'+role));
      } catch (error) {
        alert.textContent = error.name === 'QuotaExceededError' ? 'Bộ nhớ đầy. Hãy dùng ảnh nhỏ hơn.' : error.message;
        alert.scrollIntoView({block:'center'});
      }
    };
  }
  if (editing) editor();
  else view();
}
