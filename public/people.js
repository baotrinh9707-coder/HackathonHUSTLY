import { draw, escape, setupThemeControl } from './ui.js';
import { fold, formatDate } from './cv.js';
import { mountCvEditor } from './cv-editor.js';
import { poolPath, sitePath, tabs } from './data.js';
import { contests } from './site-data.js';
import { buildSquadForContest } from './matching.js';
import {
  getActiveProfile,
  handleSquadInvite,
  renderAnalysisHtml,
  renderSquadBuilderSection,
  requestSquadAnalysis,
  setQuickRole,
} from './squad-ui.js';
import { inboxLink, inviteButton, messageLink, mountMail } from './mail-entry.js';
import { mailURL } from './mail-api.js';

const find = selector => document.querySelector(selector);
const view = find('#people-view');
const editor = find('#cv-view');
const dialog = find('#profile-dialog');
const notice = find('#page-alert');
const labels = { discover: 'Khám phá', match: 'Ghép CV', connections: 'Kết nối', cv: 'CV của tôi' };
const filterNames = { all: 'Tất cả', outside: 'Chưa đăng ký', inside: 'Đã đăng ký' };
let data;
let filter = 'all';
let query = '';
let lastSkipped = null;
let openProfile = null;
let pending = false;
let revision = 0;
let editorMounted = false;

const entry = new URLSearchParams(location.search);
const openContests = contests.filter(c => c.status !== 'Completed');
let selectedContestSlug = openContests.some(c => c.slug === entry.get('contest')) ? entry.get('contest') : 'mit-50k';
const member = entry.get('member') === '1';
const validTabs = [...tabs.map(([id]) => id), 'coming-soon', ...(member ? ['myTeam'] : [])];
const tab = validTabs.includes(entry.get('tab')) ? entry.get('tab') : (member ? 'myTeam' : 'teams');
const poolQuery = {tab, member};
find('#pool-back').href = sitePath(poolPath, poolQuery);
const home = document.createElement('a');
home.className = 'back-link people-home';
home.href = sitePath('/', { member });
home.setAttribute('aria-label', 'Trang chủ');
home.innerHTML = draw('compass') + '<span>Trang chủ</span>';
find('#people-theme').before(home);
find('#people-theme').insertAdjacentHTML('beforebegin', inboxLink('theme-control'));
for (const icon of document.querySelectorAll('[data-icon]')) icon.innerHTML = draw(icon.dataset.icon);
setupThemeControl(find('#people-theme'));

const route = () => Object.hasOwn(labels, location.hash.slice(1)) ? location.hash.slice(1) : 'discover';
const personById = id => data.people.find(person => person.id === id);
const skillsHtml = tags => tags.map(tag => '<span class="skill">' + escape(tag) + '</span>').join('');
const registeredLabel = person => person.registered ? 'Đã đăng ký' : 'Chưa đăng ký';

function avatar(person, large = false) {
  const words = person.cv.name.trim().split(/\s+/);
  const initials = words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0][0];
  const color = [...person.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6;
  return `<span aria-hidden="true" class="person-avatar color-${color} ${large ? 'large' : ''}">${escape(initials.toLocaleUpperCase('vi'))}</span>`;
}
function profileButton(person, text = 'Xem hồ sơ') {
  return `<button class="text-link" data-profile="${escape(person.id)}" aria-label="${text} ${escape(person.cv.name)}">${text} ${draw('arrow-up-right')}</button>`;
}
function choiceButton(person, choice, text, icon, className = '') {
  return `<button type="button" class="button ${className}" data-choice="${choice}" data-id="${escape(person.id)}">${draw(icon)} ${text}</button>`;
}
function registration(person) {
  return `<span class="reg ${person.registered ? 'inside' : ''}">${registeredLabel(person)}</span>`;
}
function sampleLabel(person) {
  return person.sample ? '<span class="sample-label">Hồ sơ mẫu</span>' : '';
}
function score(person) {
  return person.similarity ? `<span class="score">${person.similarity.score}% tương đồng</span>` : '';
}
function commonPoints(person) {
  if (!person.similarity) return '';
  const { skills, interests } = person.similarity;
  return `<div class="common"><h4>Vì sao hai CV được ghép?</h4>
    <p>${skills.length ? 'Kỹ năng chung · ' + escape(skills.join(', ')) : 'Chưa có kỹ năng trùng khớp.'}</p>
    <p>${interests.length ? 'Lĩnh vực chung · ' + escape(interests.join(', ')) : 'Chưa có lĩnh vực trùng khớp.'}</p></div>`;
}

function directoryCard(person) {
  return `<article class="directory-card">
    <div class="card-top">${avatar(person)}<span class="card-notes">${sampleLabel(person)}${registration(person)}</span></div>
    <h3>${escape(person.cv.name)}</h3><p class="role">${escape(person.cv.headline)}</p>
    <div class="skills">${skillsHtml(person.cv.skills.slice(0, 4))}</div>
    ${score(person)}
    <footer>${profileButton(person)}${messageLink(person.id, person.cv.name)}</footer>
  </article>`;
}
function directoryResults() {
  const term = fold(query);
  const matching = data.people.filter(p => (filter === 'all' || p.registered === (filter === 'inside'))
    && fold([p.cv.name, p.cv.headline, ...p.cv.skills, ...p.cv.interests].join(' ')).includes(term));
  find('#result-count').textContent = matching.length + ' hồ sơ';
  find('#directory-grid').innerHTML = matching.length ? matching.map(directoryCard).join('') :
    '<div class="empty-state"><h3>Chưa tìm thấy hồ sơ</h3><p>Thử kỹ năng khác hoặc chọn Tất cả.</p></div>';
}
function directory() {
  view.innerHTML = `<div class="section-title"><div><h2>Khám phá hồ sơ</h2><p>Trạng thái đăng ký áp dụng cho HACK@HUSTLY.</p></div>
      <label class="people-search">${draw('search')}<input type="search" aria-label="Tìm người hoặc kỹ năng" placeholder="Tìm tên, kỹ năng, lĩnh vực…" value="${escape(query)}"></label></div>
    <div class="filter-line"><div class="filter-group" role="group" aria-label="Trạng thái đăng ký">
      ${Object.entries(filterNames).map(([key, label]) => `<button data-filter="${key}" aria-pressed="${filter === key}">${label}</button>`).join('')}
    </div><span id="result-count" aria-live="polite"></span></div><div class="directory-grid" id="directory-grid"></div>`;
  directoryResults();
  view.querySelector('input').oninput = event => { query = event.target.value; directoryResults(); };
}
function cvLink(text = 'Thêm CV của tôi') {
  return `<a class="button primary" href="#cv">${draw('file-text')} ${text}</a>`;
}
function contactAction(person) {
  if (person.connected) {
    if (person.sample) return `<p class="contact-result">${draw('check')} Kết nối mẫu · ${escape(person.email)}</p>`;
    const address = person.email.split('@').map(encodeURIComponent).join('@');
    return `<a class="button primary" href="mailto:${escape(address)}">${draw('mail')} ${escape(person.email)}</a>`;
  }
  if (person.choice === 'like') return choiceButton(person, 'clear', 'Rút lời mời', 'rotate-ccw');
  if (!data.me) return cvLink('Thêm CV để liên hệ qua email');
  if (!data.me.listed && !person.sample) return cvLink('Bật hiển thị để liên hệ qua email');
  return choiceButton(person, 'like', person.incoming ? 'Đồng ý kết nối' : 'Quan tâm', 'heart', 'primary');
}

function squadBuilderBlock() {
  const contest = openContests.find(c => c.slug === selectedContestSlug) ?? openContests[0];
  if (!contest) return '';
  return `<div class="people-squad-wrap">
    <div class="people-contest-bar">
      <label for="people-contest-select">Ghép đội bổ trợ cho cuộc thi:</label>
      <select id="people-contest-select">
        ${openContests.map(c => `<option value="${escape(c.slug)}" ${c.slug === contest.slug ? 'selected' : ''}>${escape(c.title)} (${escape(c.team || '2–4')})</option>`).join('')}
      </select>
    </div>
    ${renderSquadBuilderSection(contest, data, { peopleHref: '#match', compact: true })}
  </div>`;
}

function deck() {
  const header = '<div class="section-title"><div><h2>Ghép CV</h2><p>Hồ sơ có nhiều kỹ năng và lĩnh vực chung xuất hiện trước.</p></div></div>';
  if (!data.me) {
    view.innerHTML = header + `<div class="empty-state">${draw('layers')}<h3>Thêm CV để xem người hợp với bạn</h3><p>Bạn có thể tải CV, nhập tay hoặc thử với CV mẫu.</p>${cvLink()}</div>` + squadBuilderBlock();
    return;
  }
  const deckPeople = data.people.filter(p => !p.choice);
  const p = deckPeople[0];
  const undo = lastSkipped && personById(lastSkipped)?.choice === 'pass' ? choiceButton(personById(lastSkipped), 'clear', 'Hoàn tác bỏ qua', 'rotate-ccw', 'compact') : '';
  if (!p) {
    view.innerHTML = header + `<div class="empty-state">${draw('check')}<h3>Đã xem hết gợi ý hiện tại</h3><p>Gợi ý mới xuất hiện khi có thêm hồ sơ công khai.</p><div class="actions"><a href="#connections" class="button primary">Xem kết nối</a>${undo}</div></div>` + squadBuilderBlock();
    return;
  }
  view.innerHTML = header + `<div class="deck-layout">
    <article class="swipe-card" tabindex="0" aria-label="Thẻ ghép CV của ${escape(p.cv.name)}">
      <div class="deck-top">${registration(p)}${score(p)}</div>
      ${avatar(p, true)}<div class="deck-name"><h3>${escape(p.cv.name)}</h3>${sampleLabel(p)}</div><p class="role">${escape(p.cv.headline)}</p>
      <p class="bio">${escape(p.cv.summary)}</p><div class="skills">${skillsHtml(p.cv.skills)}</div>
      <div class="deck-profile">${profileButton(p)}${messageLink(p.id, p.cv.name)}</div>
      <div class="deck-actions">${choiceButton(p, 'pass', 'Bỏ qua', 'x')}${contactAction(p)}</div>
    </article>
    <aside class="deck-aside"><span class="queue-count">${deckPeople.length} hồ sơ chờ xem</span>${commonPoints(p)}
      <p class="hint">Vuốt trái để bỏ qua, vuốt phải để quan tâm. Hai bên cùng quan tâm sẽ mở email liên hệ.</p>
      ${p.demoReply ? '<p class="hint">Hồ sơ mẫu này sẽ phản hồi khi bạn chọn Quan tâm.</p>' : ''}${undo}</aside>
  </div>` + squadBuilderBlock();
  const card = view.querySelector('.swipe-card');
  const act = direction => {
    if (direction === 'like' && !data.me.listed && !p.sample) { location.hash = 'cv'; return; }
    vote(p.id, direction);
  };
  let start;
  card.onpointerdown = event => {
    if (event.isPrimary && event.button === 0 && !event.target.closest('a,button')) {
      start = { x: event.clientX, y: event.clientY };
      card.setPointerCapture(event.pointerId);
    }
  };
  card.onpointercancel = () => { start = null; };
  card.onpointerup = event => {
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.4) act(dx > 0 ? 'like' : 'pass');
  };
  card.onkeydown = event => {
    if (event.target === card && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      act(event.key === 'ArrowRight' ? 'like' : 'pass');
    }
  };
}

function connections() {
  const groups = [
    ['Đã kết nối', data.people.filter(p => p.connected), 'Cả hai cùng quan tâm sẽ xuất hiện ở đây.'],
    ['Lời mời đến', data.people.filter(p => p.incoming && !p.connected && p.choice !== 'pass'), 'Chưa có lời mời mới.'],
    ['Đã gửi', data.people.filter(p => p.choice === 'like' && !p.connected), 'Chưa có lời mời đang chờ.'],
  ];
  view.innerHTML = `<div class="section-title"><div><h2>Kết nối</h2><p>Xem lời mời thi cùng và liên hệ những người đã ghép đôi.</p></div><button class="button compact" data-refresh>${draw('refresh-cw')} Làm mới</button></div>` +
    groups.map(([title, people, empty]) => `<section class="connection-section"><h3>${title} <span>${people.length}</span></h3>
      ${people.length ? people.map(p => `<article class="connection-row">${avatar(p)}<div class="connection-person"><strong>${escape(p.cv.name)}</strong><small>${escape(p.cv.headline)}</small>${profileButton(p)}</div>
        <div class="actions">${messageLink(p.id, p.cv.name)}${contactAction(p)}${p.connected ? choiceButton(p, 'clear', 'Gỡ kết nối', 'x', 'compact') : ''}</div></article>`).join('') : `<p class="empty-line">${empty}</p>`}
    </section>`).join('');
}
function timeline(cv) {
  if (!cv.experience.length) return '<p class="hint">Chưa thêm kinh nghiệm.</p>';
  return '<ul class="timeline">' + cv.experience.map(item => {
    const dates = [formatDate(item.start), item.ongoing ? 'Hiện tại' : formatDate(item.end)];
    const range = dates[0] && dates[1] ? dates.join(' – ') : dates[0] ? 'Từ ' + dates[0] : dates[1] ? (item.ongoing ? dates[1] : 'Đến ' + dates[1]) : '';
    return `<li><strong>${escape(item.title)}</strong><small>${range}</small><p>${escape(item.detail)}</p></li>`;
  }).join('') + '</ul>';
}
function showProfile(id) {
  const p = personById(id);
  if (!p) { if (dialog.open) dialog.close(); return; }
  openProfile = id;
  dialog.innerHTML = `<div class="dialog-head"><span>Hồ sơ đồng đội</span><button class="quiet" aria-label="Đóng hồ sơ" data-dismiss>${draw('x')}</button></div>
    <div class="dialog-body"><div class="profile-id">${avatar(p, true)}<div>${sampleLabel(p)}<h2 id="profile-title">${escape(p.cv.name)}</h2><p class="role">${escape(p.cv.headline)}</p></div></div>
      <div class="profile-status">${registration(p)}<span>HACK@HUSTLY</span>${score(p)}</div><p class="bio">${escape(p.cv.summary)}</p>
      <h3>Kỹ năng</h3><div class="skills">${skillsHtml(p.cv.skills)}</div>
      ${p.cv.interests.length ? '<h3>Lĩnh vực quan tâm</h3><p>' + escape(p.cv.interests.join(' · ')) + '</p>' : ''}
      <h3>Kinh nghiệm và dự án</h3>${timeline(p.cv)}${commonPoints(p)}
      ${p.sample ? `<a class="real-people" href="${escape(mailURL({ new: 1 }))}">${draw('users-round')} Tìm thành viên để mời vào team ${draw('arrow-up-right')}</a>` : ''}
      ${!p.sample && member ? `<a class="real-people" href="${escape(mailURL({ profile: p.id }))}">${draw('user-round')} Xem hồ sơ đầy đủ ${draw('arrow-up-right')}</a>` : ''}
    </div><div class="dialog-foot actions">
      ${p.sample ? '' : inviteButton(p.id)}${messageLink(p.id)}${contactAction(p)}
    </div>`;
  if (!dialog.open) dialog.showModal();
}

async function api(path = '', body) {
  const options = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  if (member && entry.get('admin') === '1') options.headers = { ...options.headers, 'X-Demo-Role': 'admin' };
  let response;
  try { response = await fetch('/api/people' + path, options); }
  catch { throw new Error('Không kết nối được server local. Hãy thử lại.'); }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Không tải được dữ liệu.');
  return result;
}
async function vote(id, choice) {
  if (pending) return;
  pending = true;
  revision++;
  try {
    data = await api('/choice', { id, choice });
    if (choice === 'pass') lastSkipped = id;
    if (choice === 'clear' && lastSkipped === id) lastSkipped = null;
    const p = personById(id);
    notice.textContent = choice === 'like' ? (p?.connected ? 'Đã kết nối với ' + p.cv.name + '. Mở mục Kết nối để xem liên hệ.' : 'Đã gửi lời mời tới ' + p.cv.name + '.')
      : choice === 'pass' ? 'Đã bỏ qua ' + p.cv.name + '.' : 'Đã cập nhật lựa chọn.';
    render();
    if (dialog.open) showProfile(id);
    if (!dialog.open && route() === 'match') {
      const card = view.querySelector('.swipe-card');
      if (card) {
        card.focus({ preventScroll: true });
        if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start' });
      }
    }
  } catch (error) {
    notice.textContent = error.message;
    if (dialog.open) dialog.close();
  } finally { pending = false; }
}
async function refresh() {
  if (pending) return;
  const version = ++revision;
  try {
    const result = await api();
    if (version !== revision) return;
    data = result;
    render();
    if (dialog.open) showProfile(openProfile);
  } catch (error) {
    if (version !== revision) return;
    notice.textContent = error.message;
    if (!data) view.innerHTML = '<button class="button" data-refresh>Thử tải lại</button>';
  }
}
function render() {
  if (!data) return;
  const page = route();
  for (const link of document.querySelectorAll('.people-nav a')) {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  editor.hidden = page !== 'cv';
  view.hidden = page === 'cv';
  if (data.me) {
    find('#own-label').textContent = data.me.cv.name;
    find('#own-hint').textContent = data.me.listed ? 'CV của tôi · Đang hiển thị' : 'CV của tôi · Riêng tư';
  }
  if (page === 'cv' && !editorMounted) {
    mountCvEditor(editor, { ...data, saveProfile: async payload => {
      pending = true;
      revision++;
      try { data = await api('/profile', payload); }
      finally { pending = false; }
      notice.textContent = data.me.listed ? 'Đã lưu hồ sơ công khai.' : 'Đã lưu CV riêng tư để xem gợi ý.';
      location.hash = 'match';
    } });
    editorMounted = true;
  }
  if (page === 'discover') directory();
  if (page === 'match') deck();
  if (page === 'connections') connections();
}

document.addEventListener('change', event => {
  if (event.target.id === 'people-contest-select') {
    selectedContestSlug = event.target.value;
    deck();
  }
});
document.addEventListener('click', async event => {
  const roleBtn = event.target.closest('[data-squad-role]');
  if (roleBtn) {
    setQuickRole(roleBtn.dataset.squadRole);
    deck();
    return;
  }
  const inviteBtn = event.target.closest('[data-squad-invite], [data-squad-invite-all]');
  if (inviteBtn) {
    inviteBtn.disabled = true;
    try {
      const contest = openContests.find(c => c.slug === inviteBtn.dataset.contestSlug);
      const message = await handleSquadInvite(inviteBtn, contest, data);
      if (message) {
        data = await loadPeopleData();
        notice.textContent = message;
        render();
      }
    } catch (error) {
      notice.textContent = error.message || 'Không thể gửi lời mời.';
    } finally { inviteBtn.disabled = false; }
    return;
  }
  const analyzeBtn = event.target.closest('[data-squad-analyze]');
  if (analyzeBtn) {
    const contest = openContests.find(c => c.slug === analyzeBtn.dataset.squadAnalyze);
    const profile = getActiveProfile(data);
    if (!contest || !profile) return;
    const squad = buildSquadForContest(contest, profile, data.people ?? []);
    const resultBox = analyzeBtn.closest('.squad-builder')?.querySelector('.squad-ai-result');
    analyzeBtn.disabled = true;
    if (resultBox) resultBox.innerHTML = '<p class="squad-loading">Đang phân tích đội hình bằng Gemini…</p>';
    try {
      const analysis = await requestSquadAnalysis(contest, squad, profile);
      if (resultBox) resultBox.innerHTML = renderAnalysisHtml(analysis);
    } catch (error) {
      if (resultBox) resultBox.innerHTML = `<p class="squad-error" role="alert">${escape(error.message)}</p>`;
    } finally {
      analyzeBtn.disabled = false;
    }
    return;
  }
  const button = event.target.closest('button');
  if (button?.hasAttribute('data-dismiss') || event.target === dialog) dialog.close();
  else if (button?.dataset.profile) showProfile(button.dataset.profile);
  else if (button?.dataset.choice) vote(button.dataset.id, button.dataset.choice);
  else if (button?.dataset.filter) {
    filter = button.dataset.filter;
    for (const option of view.querySelectorAll('[data-filter]')) option.setAttribute('aria-pressed', String(option.dataset.filter === filter));
    directoryResults();
  } else if (button?.hasAttribute('data-refresh')) refresh();
  if (dialog.open && event.target.closest('a[href="#cv"]')) dialog.close();
});
dialog.onclose = () => { openProfile = null; };
window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  render();
  const nav = find('.people-nav');
  if (nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' });
  if (route() === 'connections' || route() === 'discover') refresh();
});
window.addEventListener('focus', () => { if (data && route() === 'connections') refresh(); });
refresh().then(mountMail);
