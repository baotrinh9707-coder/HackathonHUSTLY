import { draw, escape as esc, linkify, read, setupThemeControl } from './ui.js';
import { fold } from './cv.js';
import { publicProfile, openTeamInvite, avatarTint } from './invitations.js';
import { href, member, lang, localProfile, profilePath, prefs, scoped, storedEvents } from './session.js';
import { contests } from './site-data.js';
import { loadMail, postMail, mailURL, memberTag } from './mail-api.js';

const $ = selector => document.querySelector(selector);
const narrow = matchMedia('(max-width: 740px)');
const query = new URLSearchParams(location.search);
const popup = $('#popup');
const log = $('#log');
const input = $('#message');
const drafts = new Map();
const outbox = new Map();
const nameCounts = new Map();
const person = id => mail?.people.find(p => p.id === id);
const thread = id => mail.threads.find(t => t.peer === id);
const activeGroup = () => mail.groups.find(g => g.id === groupId);
const roomKey = () => groupId ? 'group:' + groupId : peer;
const accountById = id => id === mail.me.id ? mail.me : person(id);
const canSelect = p => p?.available && !p.sample && p.id !== mail.me.id;
const hosted = () => mail.events.filter(event => event.canPost);
let mail;
let peer;
let groupId;
let notices = false;
let invites = false;
let sent = false;
let sidebar = true;
let profileId;
let pickerQuery;
let toastTimer;

// Preserve selection, focus and drafts when a poll returns the same content.
const rendered = new WeakMap();
function update(element, markup) {
  if (rendered.get(element) === markup) return false;
  const focused = element.contains(document.activeElement) && document.activeElement.dataset.action;
  const value = document.activeElement.dataset.value;
  rendered.set(element, markup);
  element.innerHTML = markup;
  if (focused) {
    [...element.querySelectorAll('button')].find(button =>
      button.dataset.action === focused && button.dataset.value === value)?.focus({ preventScroll: true });
  }
  return true;
}

function status(message, error = false) {
  clearTimeout(toastTimer);
  $('#status').classList.toggle('error', error);
  $('#status').innerHTML = esc(message) + (error ? ' <button data-action="refresh">Thử lại</button>' : '');
  if (!error && message) toastTimer = setTimeout(() => status(''), 3500);
}

const mascots = {
  'demo-ha-my': 'bloom', 'demo-minh-khoi': 'cat', 'demo-tu-lam': 'sun',
  'demo-khanh-linh': 'bear', 'demo-an-nhien': 'leaf', 'demo-bao-son': 'robot',
};

function portrait(p) {
  const words = p.name.trim().split(/\s+/);
  const initials = (words[0][0] || '?') + (words.length > 1 ? words.at(-1)[0] : '');
  const mascot = p.sample && mascots[p.id];
  const tint = avatarTint(p);
  const image = /^(?:data:image\/(?:jpeg|png|webp);base64,|\/assets\/)/.test(p.avatar);
  const content = image ? `<img src="${esc(p.avatar)}" alt="">` :
    mascot ? '<i><b></b><em></em></i>' : `<strong>${esc(initials.toUpperCase())}</strong>`;
  return `<span class="portrait tint-${tint} ${mascot || ''}" aria-hidden="true">${content}</span>`;
}
// Distinguish identical display names with a fragment of the public profile link.
function suffix(p) {
  return p.id && !p.sample && nameCounts.get(fold(p.name)) > 1 ? memberTag(p) : '';
}
function nameTag(p) {
  return suffix(p) ? `<span class="handle">${esc(suffix(p))}</span>` : '';
}
function account(p) {
  update($('#account'), `${portrait(p)}<span class="clip">${esc(p.name)} ${nameTag(p)}</span>`);
}
function setup() {
  $('#home').href = href('/');
  $('#account').href = href(profilePath);
  account(localProfile());
  $('nav').innerHTML = [
    ['/', lang('Trang chủ', 'Home')], ['/your-activities', lang('Hoạt động', 'Your Activities')],
    ['/people', lang('Tìm đồng đội', 'Find teammates')],
  ].map(([path, label]) => `<a href="${href(path)}">${label}</a>`).join('');
  document.body.classList.toggle('still', Boolean(prefs.reduceMotion));
  setupThemeControl($('#theme'));
  for (const icon of document.querySelectorAll('[data-icon]')) icon.innerHTML = draw(icon.dataset.icon);
}

const day = at => new Date(at).toDateString();
const shortDate = at => new Date(at).toLocaleDateString('vi-VN', { month: '2-digit', day: '2-digit' });
const time = at => new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
function dateLabel(at) {
  const today = new Date();
  if (day(at) === day(today)) return 'Hôm nay';
  if (day(at) === day(today.setDate(today.getDate() - 1))) return 'Hôm qua';
  return new Date(at).toLocaleDateString('vi-VN');
}
function timestamp(at, label = time(at)) {
  return `<time datetime="${new Date(at).toISOString()}" title="${time(at)}, ${dateLabel(at)}">${label}</time>`;
}
function badge(count) {
  return count ? `<span class="unread" aria-label="${count} chưa đọc">${count > 99 ? '99+' : count}</span>` : '';
}
const sample = p => p.sample ? '<span class="sample">Hồ sơ mẫu</span>' : '';
const headline = p => p.headline || (p.organizer ? 'Ban tổ chức' : 'Thành viên Hustly');
const megaphone = `<span class="broadcast">${draw('megaphone')}</span>`;
const teamIcon = `<span class="team-icon">${draw('users-round')}</span>`;
const groupSample = g => g.sample ? '<span class="sample">Mẫu</span>' : '';
const sentPending = id => mail.invitations.some(i => i.to === id && i.status === 'pending');
const receivedCount = () => mail.invitations.filter(i => i.to === mail.me.id && i.status === 'pending').length;
const memberCount = g => `${g.members.length} thành viên`;
const sender = (g, m) => accountById(m.from) || g.members.find(p => p.id === m.from)
  || { id: m.from, name: m.name || 'Thành viên cũ' };

function matches(p, term) {
  return fold([p.name, suffix(p), headline(p), ...(p.cv?.skills || []), ...(p.cv?.interests || [])].join(' ')).includes(term);
}
function personRow(p, conversation) {
  const last = conversation?.messages.at(-1);
  const preview = last ? (last.from === mail.me.id ? 'Bạn: ' : '') + last.text : headline(p);
  const when = last ? timestamp(last.at, day(last.at) === day(Date.now()) ? time(last.at) : shortDate(last.at)) : '';
  const active = p.id === peer ? 'aria-current="true"' : '';
  const indicator = last ? badge(conversation.unread) : draw('message-circle');
  const profileAction = p.available ? `data-action="profile" data-value="${esc(p.id)}"` : 'disabled';
  return `<div class="contact contact-person" data-action="chat" data-value="${esc(p.id)}" ${active}>
    <button class="portrait-link" ${profileAction} aria-label="Ảnh đại diện ${esc(p.name)}">${portrait(p)}</button>
    <span class="lines">
      <span class="row"><button class="name-link clip" ${profileAction} aria-label="Xem hồ sơ ${esc(p.name)} ${esc(suffix(p))}"><strong>${esc(p.name)}</strong></button>${nameTag(p)}${when}</span>
      <button class="chat-hit row" data-action="chat" data-value="${esc(p.id)}" aria-label="Nhắn tin với ${esc(p.name)} ${esc(suffix(p))}" aria-description="${esc(preview)}">
        <span class="clip">${esc(preview)}</span>${last ? indicator : ''}
      </button>
    </span>${last ? '' : indicator}
  </div>`;
}
function groupRow(g) {
  const last = g.messages.at(-1);
  const preview = last ? `${last.from === mail.me.id ? 'Bạn' : sender(g, last).name}: ${last.text}` :
    [memberCount(g), g.eventTitle].filter(Boolean).join(' · ');
  const when = last ? timestamp(last.at, day(last.at) === day(Date.now()) ? time(last.at) : shortDate(last.at)) : '';
  return `<button class="contact team-row" data-action="group" data-value="${esc(g.id)}" title="${esc(g.name)}" ${g.id === groupId ? 'aria-current="true"' : ''}>
    ${teamIcon}<span class="lines">
      <span class="row"><strong class="clip">${esc(g.name)}</strong>${groupSample(g)}${when}</span>
      <span class="row"><span class="clip">${esc(preview)}</span>${badge(g.unread)}</span>
    </span></button>`;
}
function contactList() {
  const term = fold($('#search').value);
  const latest = mail.notices[0];
  const unread = mail.notices.filter(n => n.unread).length;
  const current = mail.threads.filter(t => person(t.peer) && matches(person(t.peer), term));
  const others = mail.people.filter(p => p.available && !thread(p.id) && matches(p, term));
  const suggested = term ? others : others.slice(0, 5);
  const official = `<button class="contact" data-action="notices" aria-label="Thông báo từ BTC" aria-description="${unread} chưa đọc" ${notices ? 'aria-current="true"' : ''}>
    ${megaphone}<span class="lines"><strong>Thông báo từ BTC</strong>
    <span class="clip">${esc(latest?.title || 'Cập nhật từ các cuộc thi')}</span></span>${badge(unread) || draw('chevron-right')}
  </button>`;
  const recent = current.map(t => personRow(person(t.peer), t)).join('');
  const people = suggested.map(p => personRow(p)).join('');
  const groups = mail.groups.filter(g => fold(g.name + ' ' + g.eventTitle).includes(term)).map(groupRow).join('');
  const count = receivedCount();
  const invitations = `<button class="contact invite-row" data-action="invites" aria-label="Lời mời vào team"
    aria-description="${count} đang chờ" ${invites ? 'aria-current="true"' : ''}>
    <span class="team-icon">${draw('user-round-plus')}</span><strong>Lời mời vào team</strong>${badge(count) || draw('chevron-right')}
  </button>`;
  update($('#contacts'), `${term ? '' : official + invitations}
    ${groups || !term ? `<h2>Nhóm của tôi<button data-action="create-group">${draw('plus')} Tạo nhóm</button></h2>${groups}` : ''}
    ${recent || !term ? `<h2>Trò chuyện</h2>${recent || '<p class="hint">Chưa có cuộc trò chuyện nào.</p>'}` : ''}
    ${people ? `<h2>${term ? 'Mọi người' : 'Gợi ý kết nối'}${term ? '' : '<button data-action="new">Xem tất cả</button>'}</h2>${people}` : ''}
    ${term && !groups && !recent && !people ? '<p class="hint">Không tìm thấy kết quả. Thử tên hoặc kỹ năng khác.</p>' : ''}`);
}

function profile(p) {
  const cv = p.cv;
  const tags = (heading, entries) => entries?.length ? `<h3>${heading}</h3>
    <ul class="tags">${entries.map(label => `<li>${esc(label)}</li>`).join('')}</ul>` : '';
  const pending = sentPending(p.id);
  const invite = p.sample ? '' : `<button class="secondary to-team" data-action="invite" data-value="${esc(p.id)}">
    ${draw(pending ? 'clock' : 'user-round-plus')} ${pending ? 'Đã gửi lời mời' : 'Mời vào team'}</button>`;
  return `<article class="person">
    <header><button class="profile-preview" data-action="profile" data-value="${esc(p.id)}">
      ${portrait(p)}<h2>${esc(p.name)}</h2></button>${nameTag(p)}<p>${esc(headline(p))}</p>${sample(p)}
      <div class="profile-links"><button class="secondary" data-action="profile" data-value="${esc(p.id)}">${draw('user-round')} Xem hồ sơ</button>${invite}</div>
    </header>
    ${cv?.summary ? `<h3>Giới thiệu</h3><p class="bio">${esc(cv.summary)}</p>` : ''}
    ${tags('Kỹ năng', cv?.skills)}${tags('Lĩnh vực quan tâm', cv?.interests)}
    ${cv?.summary || cv?.skills.length || cv?.interests.length ? '' : '<p class="hint">Xem hồ sơ công khai để biết thêm về thành viên.</p>'}
  </article>`;
}
function modalHead(title) {
  return `<header><h2 id="popup-title">${title}</h2><button class="tool" data-action="close" aria-label="Đóng">${draw('x')}</button></header>`;
}
function showProfile(id) {
  profileId = id;
  const own = id === mail.me.id;
  const p = own ? mail.me : person(id);
  const content = p?.available ? publicProfile(p, {
    own, inbox: true, portrait: portrait(p), back: pickerQuery !== undefined, pending: sentPending(id),
  }) : modalHead('Hồ sơ công khai') + '<p class="hint">Hồ sơ này hiện không khả dụng.</p>';
  const scroll = popup.querySelector('article')?.scrollTop || 0;
  const changed = update(popup, content);
  if (changed && popup.querySelector('article')) popup.querySelector('article').scrollTop = scroll;
  if (!popup.open) popup.showModal();
  else if (changed && !$('#team-invite')) popup.querySelector('button').focus({ preventScroll: true });
}
function searchRecipients() {
  const term = fold($('#recipient').value);
  const results = mail.people.filter(p => p.available && matches(p, term));
  update($('#results'), results.map(p => `<div class="recipient">
    <button class="contact" data-action="profile" aria-label="Xem hồ sơ ${esc(p.name)} ${esc(suffix(p))}" data-value="${esc(p.id)}">
      ${portrait(p)}<span class="lines"><span class="row"><strong class="clip">${esc(p.name)}</strong>${nameTag(p)}${sample(p)}</span>
      <span class="clip">${esc(headline(p))}</span></span></button>
    <button class="secondary" data-action="chat" data-value="${esc(p.id)}" aria-label="Nhắn tin cho ${esc(p.name)} ${esc(suffix(p))}">${draw('message-circle')} <span>Nhắn tin</span></button>
    </div>`).join('') || '<p class="hint">Không tìm thấy người phù hợp.</p>');
}
function newMessage(term = '') {
  profileId = null;
  pickerQuery = undefined;
  rendered.delete(popup);
  popup.innerHTML = `${modalHead('Tin nhắn mới')}
    <label class="searchbox">${draw('search')}<input id="recipient" type="search" aria-label="Tìm người nhận" placeholder="Tìm tên, kỹ năng, lĩnh vực…" autocomplete="off" autofocus></label>
    <div id="results" class="scroll"></div>`;
  $('#recipient').value = term;
  $('#recipient').oninput = searchRecipients;
  searchRecipients();
  if (!popup.open) popup.showModal();
  else $('#recipient').focus();
}
function closePopup() {
  profileId = null;
  rendered.delete(popup);
  popup.close();
}

function groupManagement(g) {
  if (g.captain !== mail.me.id || g.sample) return '';
  if (!g.event || g.draft) return `<button class="secondary" data-action="edit-group">${draw('pencil')} Chỉnh sửa nhóm</button>`;
  const event = [...storedEvents(), ...contests].find(item => item.slug === g.event);
  if (event?.status !== 'Open' || !Array.isArray(event.questions) || event.mode === 'Qua liên kết') return '';
  const path = href('/competition/' + (event.id || event.slug) + '/apply');
  return read(scoped('registrations'), {})[g.event] ? `<a class="secondary" href="${esc(path)}">${draw('pencil')} Chỉnh sửa đội</a>` :
    `<a class="secondary" href="${esc(path)}">${draw('trophy')} Đăng ký dự thi</a>`;
}

function memberRow(g, entry) {
  const p = entry.id && accountById(entry.id);
  const captain = entry.id === g.captain;
  const label = entry.sample ? 'Thành viên mẫu' : !entry.id ? 'Chưa liên kết' :
    !p?.available ? 'Hồ sơ không hiển thị' : captain ? 'Trưởng nhóm' : 'Thành viên';
  const info = `${portrait(p || entry)}<span class="lines"><span class="row">
    <strong title="${esc(p?.name || entry.name)}">${esc(p?.name || entry.name)}</strong>${entry.id === mail.me.id ? '<small>(Bạn)</small>' : ''}
    ${p ? nameTag(p) : ''}</span>
    <span class="role-label ${captain ? 'captain' : ''}">${captain ? draw('crown') : ''} ${label}</span></span>`;
  if (!p?.available) return `<div class="member-row unlinked">${info}</div>`;
  return `<button class="member-row" data-action="profile" data-value="${esc(p.id)}"
    aria-label="Xem hồ sơ ${esc(p.name)} ${esc(suffix(p))}">${info}${draw('chevron-right')}</button>`;
}

function roster(g) {
  const missing = g.members.filter(p => !p.id).length;
  const note = g.sample ? 'Nhóm mẫu riêng của bạn. Các thành viên mẫu không nhận tin nhắn.' :
    missing ? `${missing} thành viên chưa liên kết tài khoản nên chưa thể đọc hoặc gửi tin nhắn.` : '';
  return `<article class="person roster">
    <header>${teamIcon}<h2 class="${g.name.length > 60 ? 'long-name' : ''}">${esc(g.name)}</h2>
      <p>${esc(g.eventTitle || 'Nhóm riêng tư')}</p>${groupManagement(g)}</header>
    ${g.draft ? `<p class="group-note">Team đang tuyển trong Pool. Bạn vẫn cần đăng ký dự thi riêng.</p>` : ''}
    <h3>Thành viên <span>${g.members.length}${g.draft ? ' / ' + g.max : ''}</span></h3>
    ${g.members.map(entry => memberRow(g, entry)).join('')}
    ${g.captain === mail.me.id && !g.sample && g.members.length < g.max ?
      `<a class="find-peers" href="${esc(mailURL({ new: 1 }))}">${draw('user-round-plus')} Tìm đồng đội để mời</a>` : ''}
    ${note ? `<p class="group-note">${note}</p>` : ''}
    <p class="privacy">${draw('shield-check')} Chỉ thành viên trong nhóm xem được tin nhắn kể từ khi tham gia.</p>
  </article>`;
}

function showRoster() {
  const g = activeGroup();
  if (!g) return;
  profileId = null;
  update(popup, modalHead('Thành viên nhóm') + `<div id="roster" class="scroll">${roster(g)}</div>`);
  if (!popup.open) popup.showModal();
}

// A standalone group accepts only explicit account selections. Never infer access from a name.
function groupEditor(existing = null) {
  const editing = Boolean(existing);
  if (editing && (existing.captain !== mail.me.id || (existing.event && !existing.draft))) return;
  const max = existing?.max || 50;
  const draft = existing?.draft;
  const selected = new Map(existing?.members.filter(p => p.id && p.id !== mail.me.id).map(p => [p.id, p.name]));
  const title = editing ? 'Chỉnh sửa nhóm' : 'Tạo nhóm';
  const submitLabel = editing ? 'Lưu thay đổi' : 'Tạo nhóm';
  rendered.delete(popup);
  popup.innerHTML = `${modalHead(title)}
    <form id="group-editor">
      <div class="scroll">
        <label class="group-name">Tên nhóm<input name="name" required maxlength="100" placeholder="Ví dụ: Đội thiết kế" value="${esc(existing?.name || '')}" autofocus></label>
        <div class="member-label"><strong>Thành viên</strong><span id="member-count" aria-live="polite"></span></div>
        <div id="selected-members"></div>
        ${draft ? `<p class="draft-hint">Chỉ có thể thêm đồng đội khi họ đồng ý lời mời. <a href="${esc(mailURL({ new: 1 }))}">Tìm đồng đội</a></p>` :
          '<p class="draft-hint">Người bạn chọn sẽ nhận lời mời và chỉ vào nhóm khi họ đồng ý.</p>'}
        <label class="searchbox" ${draft ? 'hidden' : ''}>${draw('search')}<input type="search" id="find-member" aria-label="Tìm thành viên" placeholder="Tìm theo tên hoặc mã hồ sơ" autocomplete="off"></label>
        <div id="member-results"></div>
      </div>
      <footer>
        <p class="privacy">${draw('shield-check')} Thành viên chỉ xem được tin nhắn từ khi tham gia nhóm.</p>
        <p role="alert" class="error"></p>
        <button type="submit" class="primary">${submitLabel}</button>
      </footer>
    </form>`;
  const form = $('#group-editor');
  const search = $('#find-member');
  const name = form.elements.namedItem('name');
  const error = form.querySelector('[role=alert]');
  const button = form.querySelector('[type=submit]');
  let clientId = crypto.randomUUID();
  let saving = false;
  function showChoices() {
    if (saving) return;
    const eligible = mail.people.filter(p => canSelect(p) && (!editing || existing.members.some(m => m.id === p.id) ||
      (!draft && !mail.invitations.some(i => i.group === existing.id && i.to === p.id && i.status === 'pending'))));
    const term = fold(search.value);
    const choices = eligible.filter(p => fold(p.name + ' ' + memberTag(p)).includes(term));
    const chips = [...selected].map(([id, savedName]) => {
      const label = person(id)?.name || savedName;
      return `<button type="button" data-remove="${esc(id)}" aria-label="Bỏ ${esc(label)} ${esc(memberTag({ id }))}">
        <span class="clip">${esc(label)}</span>${nameTag({ id, name: label })}${draw('x')}</button>`;
    });
    update($('#selected-members'), `<span>${draw('crown')} Bạn · Trưởng nhóm</span>${chips.join('')}`);
    $('#member-count').textContent = `${selected.size + 1} / ${max}`;
    const rows = choices.map(p => `<label class="member-row">
      ${portrait(p)}<span class="lines"><strong class="clip">${esc(p.name)}</strong>
      <span class="clip">${esc(memberTag(p))} · ${esc(headline(p))}</span></span>
      <input type="checkbox" value="${esc(p.id)}" aria-label="${esc(p.name)} ${esc(memberTag(p))}"
        ${selected.has(p.id) ? 'checked' : selected.size >= max - 1 ? 'disabled' : ''}>
    </label>`).join('');
    const empty = eligible.length ? 'Không có thành viên phù hợp.' :
      'Chưa có tài khoản khác. Mở hộp thư bằng một phiên demo khác trong cửa sổ ẩn danh để thêm đồng đội.';
    update($('#member-results'), rows || `<p class="hint">${draft ? 'Bạn là thành viên duy nhất trong team.' : empty}</p>`);
    button.disabled = !name.value.trim() || (!draft && !selected.size);
  }
  function changed() {
    error.textContent = '';
    clientId = crypto.randomUUID();
    showChoices();
  }
  form.onchange = ({ target }) => {
    if (target.type !== 'checkbox') return;
    const p = person(target.value);
    if (target.checked && canSelect(p) && selected.size < max - 1) selected.set(p.id, p.name);
    else selected.delete(target.value);
    changed();
    [...form.querySelectorAll('[type=checkbox]')].find(el => el.value === target.value)?.focus({ preventScroll: true });
  };
  form.onclick = e => {
    const remove = e.target.closest('[data-remove]');
    if (remove) {
      selected.delete(remove.dataset.remove);
      changed();
      (draft ? name : search).focus();
    }
  };
  name.oninput = changed;
  search.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  form.onsubmit = async e => {
    e.preventDefault();
    if (saving || button.disabled) return;
    const teammates = [...selected.keys()].map(person);
    if (!teammates.every(canSelect)) {
      error.textContent = 'Có tài khoản không còn khả dụng. Hãy bỏ chọn rồi thử lại.';
      return;
    }
    const members = teammates.map(({ id, name }) => ({ id, name }));
    saving = true;
    for (const control of form.elements) control.disabled = true;
    button.textContent = 'Đang lưu…';
    try {
      const result = await post({ action: 'saveTeam', group: existing?.id, version: existing?.version, name: name.value.trim(), members, clientId });
      if (popup.open && form.isConnected) openRoom({ group: result.savedGroup });
      else render();
      const invited = teammates.filter(p => !existing?.members.some(m => m.id === p.id)).length;
      if (invited) status(`Đã gửi lời mời cho ${invited} người. Họ sẽ vào nhóm khi đồng ý.`);
    } catch (err) {
      saving = false;
      for (const control of form.elements) control.disabled = false;
      button.textContent = submitLabel;
      error.textContent = err instanceof TypeError ? 'Chưa thể lưu nhóm. Hãy thử lại.' : err.message;
      if (!popup.open || !form.isConnected) status(error.textContent);
      showChoices();
    }
  };
  search.oninput = showChoices;
  showChoices();
  if (!popup.open) popup.showModal();
  else name.focus();
}

const back = `<button class="tool" data-action="back" aria-label="Trở về hộp thư">${draw('arrow-left')}</button>`;

function chatTools() {
  return `<button class="tool toggle" data-action="details" aria-label="${sidebar ? 'Ẩn' : 'Hiện'} thông tin"
    title="${sidebar ? 'Ẩn' : 'Hiện'} thông tin" aria-controls="details" aria-expanded="${sidebar}">${draw('panel-right')}</button>`;
}
function teamHeading(g) {
  return `${back}<button class="identity" data-action="members">${teamIcon}
    <span class="lines"><span class="row"><strong class="clip">${esc(g.name)}</strong>${groupSample(g)}</span>
    <span class="clip">${memberCount(g)}${g.eventTitle ? ' · ' + esc(g.eventTitle) : ' · Nhóm riêng tư'}</span></span></button>
    <button class="tool" data-action="members" aria-label="Xem thành viên" title="Xem thành viên">${draw('users-round')}</button>
    ${chatTools()}`;
}
function chatHeading(p) {
  const action = p.available ? `data-action="profile" data-value="${esc(p.id)}"` : 'disabled';
  return `${back}<button class="identity" ${action}>${portrait(p)}
    <span class="lines"><span class="row"><strong class="clip">${esc(p.name)}</strong>${nameTag(p)}${sample(p)}</span>
    <span class="clip">${esc(headline(p))}</span></span></button>
    ${p.available ? `<button class="tool open-profile" ${action} aria-label="Xem hồ sơ" title="Xem hồ sơ">${draw('user-round')}</button>
      ${chatTools()}` : ''}`;
}

function messageGroup(p, group) {
  const mine = group[0].from === mail.me.id;
  const avatar = mine ? '' : `<button class="byline" aria-label="${esc(p.name)}" data-action="profile"
    data-value="${esc(p.id)}" ${p.available ? '' : 'disabled'}>${portrait(p)}</button>`;
  const bubbles = group.map(m => `<p class="bubble" title="${time(m.at)}" dir="auto">${linkify(m.text)}</p>`).join('');
  return `<div class="group ${mine ? 'mine' : ''}">${avatar}
    <div class="stack">${groupId && !mine ? `<button class="speaker" data-action="profile" data-value="${esc(p.id)}" ${p.available ? '' : 'disabled'}>${esc(p.name)} ${nameTag(p)}</button>` :
      `<span class="sr-only">${mine ? 'Bạn' : esc(p.name)}</span>`}${bubbles}${timestamp(group.at(-1).at)}</div>
  </div>`;
}
function messages(p, team) {
  let markup = '';
  const history = team?.messages || thread(p.id)?.messages || [];
  let group = [];
  for (const [i, m] of history.entries()) {
    if (!i || day(m.at) !== day(history[i - 1].at)) markup += `<div class="date">${dateLabel(m.at)}</div>`;
    group.push(m);
    const next = history[i + 1];
    if (!next || next.from !== m.from || day(next.at) !== day(m.at) || next.at - m.at > 120000) {
      markup += messageGroup(team ? sender(team, m) : p, group);
      group = [];
    }
  }
  const pending = outbox.get(roomKey());
  if (pending) {
    markup += `<div class="group mine"><div class="stack">
      <p class="bubble pending" dir="auto">${esc(pending.payload.text)}</p>
      ${pending.error ? `<div class="failed" role="alert">${esc(pending.error)}
        <button data-action="retry">Gửi lại</button><button data-action="restore">Sửa</button></div>` : '<small>Đang gửi…</small>'}
    </div></div>`;
  }
  if (!markup && team) {
    const intro = team.sample ? 'Đây là nhóm mẫu riêng của bạn. Hãy thử gửi tin nhắn đầu tiên.' :
      team.members.some(m => m.id && m.id !== mail.me.id) ? 'Gửi lời chào đầu tiên để bắt đầu trò chuyện với nhóm.' :
        'Chưa có đồng đội liên kết tài khoản. Hiện chỉ bạn có thể xem tin nhắn trong nhóm.';
    return `<div class="welcome team-welcome">${teamIcon}<h2>${esc(team.name)}</h2><p>${intro}</p>
      <button class="secondary" data-action="members">${draw('users-round')} ${memberCount(team)}</button></div>`;
  }
  if (!markup) {
    return `<div class="welcome"><button class="profile-preview" data-action="profile" data-value="${esc(p.id)}" ${p.available ? '' : 'disabled'}>${portrait(p)}<h2>${esc(p.name)}</h2></button><p>${esc(headline(p))}</p>
      ${p.available ? '<p>Gửi lời chào để bắt đầu trò chuyện.</p>' : ''}
    </div>`;
  }
  return `<div class="conversation">${markup}</div>`;
}
function noticeHeading() {
  return `${back}${megaphone}
    <div class="lines"><h2>Thông báo từ BTC</h2><span class="clip">Kênh chính thức của các cuộc thi</span></div>
    ${hosted().length ? `<button class="primary" data-action="announce" aria-label="Tạo thông báo" title="Tạo thông báo">${draw('plus')} <span>Tạo thông báo</span></button>` : ''}`;
}
function feed() {
  if (!mail.notices.length) return `<div class="welcome">${megaphone}<h2>Chưa có thông báo</h2>
    <p>Các cập nhật mới từ ban tổ chức sẽ xuất hiện tại đây.</p></div>`;
  return `<div class="feed">${mail.notices.map(n => `<article>
    <header><strong>${draw('megaphone')} ${esc(n.eventTitle)}</strong>
      ${n.sample ? '<span class="sample">Mẫu</span>' : ''}
      ${timestamp(n.at, time(n.at) + ' · ' + dateLabel(n.at))}</header>
    <h3>${esc(n.title)}</h3><p dir="auto">${linkify(n.text)}</p>
  </article>`).join('')}</div>`;
}

const inviteLabels = { pending: 'Đang chờ', declined: 'Đã từ chối', accepted: 'Đã tham gia', cancelled: 'Đã hủy', full: 'Đã đủ người' };
const responding = new Set();
function inboxHeading() {
  return `${back}<span class="team-icon">${draw('mail-open')}</span>
    <div class="lines"><h2>Lời mời vào team</h2><span class="clip">${receivedCount()} lời mời đang chờ bạn</span></div>`;
}
function inviteCard(i) {
  const p = person(sent ? i.to : i.from);
  const pending = i.status === 'pending';
  const action = (decision, name, icon, style = 'secondary') =>
    `<button class="${style}" data-action="respond" data-value="${esc(i.id)}" data-decision="${decision}" ${responding.has(i.id) ? 'disabled' : ''}>${draw(icon)} ${name}</button>`;
  const buttons = sent ? action('cancel', 'Hủy lời mời', 'x') :
    action('decline', 'Từ chối', 'x') + action('accept', 'Đồng ý', 'check', 'primary');
  const chat = mail.groups.some(g => g.id === i.group) ?
    `<button class="secondary" data-action="group" data-value="${esc(i.group)}">${draw('messages-square')} Mở nhóm chat</button>` : '';
  return `<article class="invitation">
    <header><span class="team-icon">${draw('users-round')}</span>
      <div><h3>${esc(i.name)}</h3><p>${esc(i.eventTitle || 'Nhóm riêng tư')} · ${i.size}/${i.max} thành viên</p></div>
    </header>
    <div class="invite-person">${sent ? 'Gửi đến' : 'Người mời'}
      ${p?.available ? `<button data-action="profile" data-value="${esc(p.id)}">${portrait(p)} ${esc(p.name)} ${nameTag(p)}</button>` : 'Thành viên không còn hiển thị'}
      ${timestamp(i.at, time(i.at) + ' · ' + dateLabel(i.at))}
    </div>
    <footer><span class="invite-state ${pending ? 'waiting' : ''}">${inviteLabels[i.status]}</span>
      ${pending ? buttons : chat}
    </footer>
  </article>`;
}
function invitations() {
  const entries = mail.invitations.filter(i => (sent ? i.from : i.to) === mail.me.id);
  return `<div class="invite-feed">
    <div role="group" aria-label="Lọc lời mời">
      <button data-action="invites" aria-pressed="${!sent}">Đã nhận</button>
      <button data-action="sent" aria-pressed="${sent}">Đã gửi</button>
    </div>
    ${entries.map(inviteCard).join('') || `<div class="invite-empty">
      ${draw('mail-open')}<h3>${sent ? 'Bạn chưa gửi lời mời nào' : 'Bạn chưa nhận lời mời nào'}</h3>
      <p>Mở hồ sơ của một thành viên và chọn “Mời vào team” để cùng lập đội.</p>
      <button class="secondary" data-action="new">${draw('user-round-search')} Tìm đồng đội</button>
    </div>`}
  </div>`;
}
async function respond(invitation, decision) {
  if (responding.has(invitation)) return;
  responding.add(invitation);
  renderRoom();
  try {
    const result = await post({ action: 'respondTeam', invitation, decision });
    if (result.joinedGroup && invites && !popup.open) openRoom({ group: result.joinedGroup });
    else status(decision === 'cancel' ? 'Đã hủy lời mời.' : decision === 'accept' ? 'Đã tham gia team.' : 'Đã từ chối lời mời.');
  } catch (error) {
    status(error instanceof TypeError ? 'Chưa thể gửi phản hồi. Hãy thử lại.' : error.message);
  } finally {
    responding.delete(invitation);
    render();
  }
}

const nearLatest = () => (notices || invites ? log.scrollTop : log.scrollHeight - log.scrollTop - log.clientHeight) < 56;
function scrollToLatest() {
  log.scrollTop = notices || invites ? 0 : log.scrollHeight;
  $('.jump').hidden = true;
}
function resizeInput() {
  input.style.height = 'auto';
  input.style.height = input.scrollHeight + 'px';
  $('#send').disabled = !input.value.trim() || outbox.has(roomKey());
  $('#remaining').hidden = input.value.length < 1850;
  $('#remaining').textContent = input.maxLength - input.value.length;
}
function renderRoom(reset = false) {
  const p = person(peer);
  const team = activeGroup();
  const heading = $('#room-heading');
  const details = $('#details');
  const composer = $('#composer');
  const follow = reset || nearLatest();
  const previousHeight = log.scrollHeight;
  const previousTop = log.scrollTop;
  const hasSidebar = (team || p?.available) && sidebar;
  document.body.classList.toggle('inside', Boolean(p || team || notices || invites));
  details.hidden = !hasSidebar;
  update(details, hasSidebar ? (team ? roster(team) : profile(p)) : '');
  heading.hidden = !p && !notices && !team && !invites;
  update(heading, invites ? inboxHeading() : notices ? noticeHeading() : team ? teamHeading(team) : p ? chatHeading(p) : '');
  composer.hidden = !p?.available && !team;
  $('#unavailable').hidden = !p || p.available;
  if (!composer.hidden) {
    if (reset) input.value = drafts.get(roomKey()) || '';
    input.readOnly = outbox.has(roomKey());
    $('[data-action=emoji]').disabled = input.readOnly;
    resizeInput();
  }
  const blank = `<div class="welcome">${draw('messages-square')}<h2>Hộp thư của bạn</h2>
    <p>Chọn một cuộc trò chuyện hoặc tìm người để bắt đầu.</p>
    <button class="primary" data-action="new">${draw('square-pen')} Tìm người nhận</button></div>`;
  const changed = update(log, invites ? invitations() : notices ? feed() : p || team ? messages(p, team) : blank);
  if (follow) scrollToLatest();
  else if (invites) log.scrollTop = previousTop;
  else if (changed) {
    log.scrollTop = previousTop + (notices ? log.scrollHeight - previousHeight : 0);
    $('.jump').innerHTML = notices ? draw('arrow-up') + ' Thông báo mới' : draw('chevrons-down') + ' Tin nhắn mới';
    $('.jump').hidden = false;
  }
  if (reset) hideEmoji();
  void markRead();
}

function render(reset = false) {
  if (groupId && !activeGroup()) {
    drafts.delete(roomKey());
    outbox.delete(roomKey());
    input.value = '';
    if (popup.open) closePopup();
    groupId = null;
    status('Nhóm không còn khả dụng hoặc bạn không còn là thành viên.');
  }
  document.title = (mail.unread ? `(${mail.unread}) ` : '') + 'Tin nhắn · Hustly Space';
  nameCounts.clear();
  for (const p of [mail.me, ...mail.people]) {
    const name = fold(p.name);
    nameCounts.set(name, (nameCounts.get(name) || 0) + 1);
  }
  account(mail.me);
  $('#search').disabled = false;
  $('[data-action=new]').disabled = false;
  contactList();
  if (popup.open && profileId) showProfile(profileId);
  else if (popup.open && $('#recipient')) searchRecipients();
  else if (popup.open && $('#roster')) showRoster();
  else if (popup.open && $('#find-member')) $('#find-member').oninput();
  renderRoom(reset);
}

function openRoom(route, replace = false) {
  const url = mailURL(route);
  if (url !== location.pathname + location.search) {
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
  }
  openFromURL();
}
function openFromURL() {
  const params = new URLSearchParams(location.search);
  if (popup.open) closePopup();
  const preview = params.has('profile') || params.has('new') || params.has('newGroup');
  notices = !preview && (params.get('tab') === 'notices' || params.has('compose'));
  invites = !preview && !notices && params.get('tab') === 'invites';
  sent = invites && params.get('sent') === '1';
  // A profile or picker link must never acknowledge a different conversation.
  peer = null;
  groupId = null;
  if (!preview && !notices && !invites) {
    if (params.has('group') || params.has('team')) {
      const group = params.has('group') ? mail.groups.find(g => g.id === params.get('group')) :
        mail.groups.find(g => g.event && g.event === params.get('team') && g.captain === mail.me.id);
      if (group) groupId = group.id;
      else status('Nhóm không còn khả dụng hoặc bạn không phải là thành viên.');
    } else if (params.has('peer')) {
      if (person(params.get('peer'))) peer = params.get('peer');
      else status('Người nhận này hiện không khả dụng.');
    } else if (!narrow.matches) peer = mail.threads[0]?.peer;
  }
  render(true);
  if (params.has('profile')) showProfile(params.get('profile'));
  else if (params.has('new')) newMessage();
  else if (params.has('newGroup')) groupEditor();
  else if (params.has('compose')) announce(params.get('compose'));
}

// Run writes in order. A slow poll must never restore an older snapshot over them.
let writes = Promise.resolve();
let busy = 0;
let reading = false;
let polling;
let lastDay;
function post(payload) {
  busy++;
  polling?.abort();
  const request = writes.then(() => postMail(payload)).then(snapshot => {
    mail = snapshot;
    return snapshot;
  });
  writes = request.catch(() => {}).finally(() => { busy--; });
  return request;
}
async function refresh() {
  if (busy || polling || document.hidden) return;
  polling = new AbortController();
  const { signal } = polling;
  try {
    const snapshot = await loadMail(signal);
    if (signal.aborted) return;
    if ($('#status').classList.contains('error')) status('');
    // A quiet inbox shouldn't trigger layout, touch the composer or move the scrollbar.
    const today = day(Date.now());
    if (today === lastDay && mail === snapshot) {
      void markRead();
      return;
    }
    lastDay = today;
    const first = !mail;
    mail = snapshot;
    if (first) openFromURL();
    else render();
  } catch (error) {
    if (signal.aborted) return;
    if (!mail) update($('#contacts'), '<p class="hint">Không tải được hộp thư.</p>');
    status('Chưa thể cập nhật hộp thư.', true);
  } finally {
    polling = null;
  }
}

async function markRead() {
  if (!mail || reading || document.hidden || popup.open || !nearLatest()) return;
  const current = activeGroup() || thread(peer);
  const ids = notices && mail.notices.filter(n => n.unread).map(n => n.id);
  if (!ids?.length && !current?.unread) return;
  reading = true;
  try {
    await post(notices ? { action: 'readNotices', ids } :
      { ...(groupId ? { action: 'readGroup', group: groupId } : { action: 'read', peer }), through: current.messages.at(-1).id });
    render();
  } catch {
    status('Chưa thể đánh dấu đã đọc.', true);
  } finally {
    reading = false;
  }
}

async function send(retry = false) {
  if (!activeGroup() && !person(peer)?.available) return;
  const target = roomKey();
  const recipient = activeGroup()?.name || person(peer)?.name;
  const text = input.value.trim();
  const previous = outbox.get(target);
  if (retry ? !previous?.error : previous || !text) return;
  const action = groupId ? { action: 'sendGroup', group: groupId } : { action: 'send', peer };
  const payload = retry ? previous.payload : { ...action, text, clientId: crypto.randomUUID() };
  drafts.delete(target);
  outbox.set(target, { payload });
  renderRoom(true);
  input.focus();
  try {
    await post(payload);
    outbox.delete(target);
  } catch (error) {
    const message = error instanceof TypeError ? 'Chưa gửi được tin nhắn.' : error.message;
    outbox.set(target, { payload, error: message });
    if (roomKey() !== target) status(`Chưa gửi được tin nhắn cho ${recipient}.`);
  }
  render();
}

function announce(eventId) {
  const events = hosted();
  if (!events.length || (eventId && !events.some(e => e.id === eventId))) {
    status('Bạn không có quyền đăng thông báo cho cuộc thi này.');
    return;
  }
  popup.innerHTML = `${modalHead('Tạo thông báo')}
    <form id="announce">
      <div class="scroll">
        <label>Cuộc thi<select name="event">${events.map(e =>
          `<option value="${esc(e.id)}" ${e.id === eventId ? 'selected' : ''}>${esc(e.title)}</option>`).join('')}</select></label>
        <p class="audience">${draw('users-round')} Tất cả thành viên tham gia cuộc thi này sẽ nhận được thông báo.</p>
        <label>Tiêu đề<input name="title" placeholder="Tiêu đề thông báo" maxlength="120" required autofocus></label>
        <label>Nội dung<textarea name="text" placeholder="Nhập nội dung thông báo…" rows="6" maxlength="4000" required></textarea></label>
        <p class="error" role="alert"></p>
      </div>
      <footer><button class="primary" type="submit">${draw('megaphone')} Đăng thông báo</button></footer>
    </form>`;
  popup.showModal();
  const form = $('#announce');
  const button = form.querySelector('button');
  const error = form.querySelector('[role=alert]');
  let clientId = crypto.randomUUID();
  form.oninput = () => {
    error.textContent = '';
    clientId = crypto.randomUUID();
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (button.disabled) return;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.title.trim() || !fields.text.trim()) {
      error.textContent = 'Hãy điền tiêu đề và nội dung thông báo.';
      return;
    }
    for (const control of form.elements) control.disabled = true;
    button.textContent = 'Đang đăng…';
    try {
      await post({ action: 'announce', ...fields, clientId });
      if (popup.open && form.isConnected) openRoom({ tab: 'notices' });
      else render();
      status('Đã đăng thông báo.');
    } catch (err) {
      for (const control of form.elements) control.disabled = false;
      button.textContent = 'Đăng thông báo';
      error.textContent = err instanceof TypeError ? 'Chưa thể đăng thông báo. Hãy thử lại.' : err.message;
      if (!popup.open || !form.isConnected) status(error.textContent);
    }
  };
}

function hideEmoji() {
  $('#emoji').hidden = true;
  $('[data-action=emoji]').setAttribute('aria-expanded', 'false');
}
function toggleEmoji() {
  if (!$('#emoji').hidden) return hideEmoji();
  $('#emoji').innerHTML = [...'😀😄😂😊😍🥹🥳😎😅🤔😢🙌👍👏👋🤝💜🔥✨🎉💪🚀🌟💡'].map(value =>
    `<button type="button" data-action="insert" data-value="${value}">${value}</button>`).join('');
  $('[data-action=emoji]').setAttribute('aria-expanded', 'true');
  $('#emoji').hidden = false;
  $('#emoji button').focus({ preventScroll: true });
}
function insertEmoji(value) {
  if (input.value.length - (input.selectionEnd - input.selectionStart) + value.length <= input.maxLength) {
    input.setRangeText(value, input.selectionStart, input.selectionEnd, 'end');
    input.dispatchEvent(new Event('input'));
  }
  hideEmoji();
  input.focus();
}
function bind() {
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!event.target.closest('#emoji, [data-action=emoji]')) hideEmoji();
    if (!button) return;
    const { action, value } = button.dataset;
    switch (action) {
      case 'refresh': refresh(); break;
      case 'invite': openTeamInvite(value); break;
      case 'invites': openRoom({ tab: 'invites' }); break;
      case 'sent': openRoom({ tab: 'invites', sent: 1 }); break;
      case 'respond': respond(value, button.dataset.decision); break;
      case 'members': showRoster(); break;
      case 'edit-group': groupEditor(activeGroup()); break;
      case 'create-group': groupEditor(); break;
      case 'group':
      case 'chat':
        openRoom(action === 'group' ? { group: value } : { peer: value });
        if (!narrow.matches && !$('#composer').hidden) input.focus();
        break;
      case 'profile':
        pickerQuery = popup.open ? $('#recipient')?.value : undefined;
        showProfile(value);
        break;
      case 'picker': newMessage(pickerQuery); break;
      case 'new': newMessage(); break;
      case 'close': closePopup(); break;
      case 'details':
        sidebar = !sidebar;
        renderRoom();
        break;
      case 'notices': openRoom({ tab: 'notices' }); break;
      case 'announce': announce(); break;
      case 'back':
        openRoom({}, true);
        $('[data-action=new]').focus({ preventScroll: true });
        break;
      case 'latest': scrollToLatest(); markRead(); break;
      case 'emoji': toggleEmoji(); break;
      case 'insert': insertEmoji(value); break;
      case 'retry': send(true); break;
      case 'restore':
        drafts.set(roomKey(), outbox.get(roomKey()).payload.text);
        outbox.delete(roomKey());
        renderRoom(true);
        input.focus();
        break;
    }
  });
  popup.onclose = () => {
    if (popup.open) return;
    profileId = null;
    pickerQuery = undefined;
    rendered.delete(popup);
    const params = new URLSearchParams(location.search);
    if (params.has('profile') || params.has('new') || params.has('newGroup') || params.has('compose')) {
      history.replaceState(null, '', mailURL(notices ? { tab: 'notices' } : {}));
    }
    markRead();
  };
  popup.onclick = e => {
    if (e.target !== popup) return;
    const { left, top, right, bottom } = popup.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) closePopup();
  };
  $('#search').oninput = () => {
    contactList();
    $('#contacts').scrollTop = 0;
  };
  input.oninput = () => {
    const follow = nearLatest();
    drafts.set(roomKey(), input.value);
    resizeInput();
    if (follow) scrollToLatest();
  };
  $('#composer').onsubmit = e => {
    e.preventDefault();
    send();
  };
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      send();
    }
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#emoji').hidden) {
      hideEmoji();
      input.focus();
    }
  });
  log.onscroll = () => {
    if (nearLatest()) {
      $('.jump').hidden = true;
      markRead();
    }
  };
  narrow.onchange = () => { if (mail && !popup.open) openFromURL(); };
  window.onpopstate = () => { if (mail) openFromURL(); };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('team-invite-change', event => {
    if (busy) return;
    polling?.abort();
    mail = event.detail.snapshot;
    render();
  });
  window.addEventListener('online', refresh);
}

if (!member) {
  location.replace(mailURL(Object.fromEntries(query)));
} else {
  setup();
  bind();
  refresh();
  setInterval(refresh, 2500);
}
