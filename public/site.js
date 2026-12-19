import { announcements, briefUrl, eventUrl, poolPath, rounds, sitePath } from './data.js';
import { contests as catalogue, projects } from './site-data.js';
import { draw, escape as esc, read, save, setupThemeControl } from './ui.js';
import { fold } from './cv.js';

import { admin, member, role, href, scoped, prefs, lang, localProfile, profilePath, avatar, picture, storeChecked, myProjects, ownedEvents, storedEvents, showPreferences } from './session.js';
import { home, renderContestList, eventCard, art, filterLabel } from './discovery.js';
import { mountProfile } from './profile.js';
import { buildSquadForContest } from './matching.js';
import {
  getActiveProfile,
  handleSquadInvite,
  followSquadLink,
  loadPeopleData,
  renderAnalysisHtml,
  renderRecommendationStrip,
  renderSquadBuilderSection,
  requestSquadAnalysis,
  setQuickRole,
} from './squad-ui.js';
import { mountOrganizer, mountApplication, organizerRole, registrationLink } from './organizer.js';
import { inboxLink, invitesLink, joinedTeams, mountMail, noticeFeed, noticeLink, teamChatLink } from './mail-entry.js';
import { mailURL } from './mail-api.js';
const contests = [...storedEvents(), ...catalogue];
const scopeRoot = document.body;
scopeRoot.dataset.accent = prefs.accent || 'white';
scopeRoot.dataset.background = prefs.background || 'default';
scopeRoot.dataset.size = prefs.size || 'normal';
for (const setting of ['compact', 'hideTags', 'reduceMotion']) scopeRoot.classList.toggle(setting, Boolean(prefs[setting]));
document.documentElement.lang = prefs.language || 'vi';

const root = document.querySelector('#site');
const dialog = document.querySelector('#site-dialog');
const url = new URL(location.href);
const path = url.pathname.replace(/\/$/, '') || '/';
const query = url.searchParams;
scopeRoot.classList.toggle('home-page', path === '/');
scopeRoot.classList.toggle('profile-page', path.startsWith('/user/'));
scopeRoot.classList.toggle('editor-page', path === '/create-competition' && member);
const login = (next = path + url.search) => sitePath('/auth/login', { next });
const go = (route, params) => location.assign(href(route, params));
const allProjects = () => {
  const others = read(admin ? 'site-projects' : 'site-projects-admin', []);
  const own = member ? myProjects() : myProjects().filter(p => p.privacy !== 'private');
  return [...own, ...others.filter(p => p.privacy !== 'private'), ...projects];
};
const activity = () => read(scoped('site-activity'), { saved: [], following: [], applied: [], suggestions: [] });
const state = { contestPage: 1, eventTab: 'Overview', activityTab: 'Cuộc thi', projectLayout: 'grid', projectTab: 'Chi tiết' };
const statusLabel = { Open: 'Đang mở', Ongoing: 'Đang diễn ra', Upcoming: 'Sắp mở', Completed: 'Đã kết thúc', Active: 'Đang thực hiện', Closed: 'Đã đóng' };
const statuses = value => statusLabel[value] ?? value;
const projectRoute = id => '/projects/' + id;

function anchor(label, to, primary = false) {
  return `<a class="site-btn${primary ? ' primary' : ''}" href="${esc(to)}">${esc(label)}</a>`;
}
function button(label, action, value = '', primary = false) {
  return `<button type="button" class="site-btn${primary ? ' primary' : ''}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`;
}
function nav() {
  const items = [['/', lang('Cuộc thi','Home'), path === '/' || path.startsWith('/c/')], ['/projects', lang('Dự án','Projects'), path.startsWith('/projects')],
    ['/your-activities', lang('Hoạt động','Your Activities'), path.startsWith('/your-')]];
  const profile = localProfile();
  const post = member ? href('/create-competition') : login('/create-competition');
  const project = member ? href('/projects', { create: 1 }) : login('/projects?create=1');
  const account = `<details class="nav-dropdown"><summary class="nav-avatar" aria-label="${lang('Tài khoản','Account')}">${admin && !profile.avatar ? '<img src="/assets/discovery/user-default.jpg" alt="">' : avatar(profile)}</summary>
    <div class="nav-menu"><strong>${esc(profile.name)}<small>${admin ? 'Admin' : lang('Thành viên','Member')}</small></strong>
      <a href="${href(profilePath)}">${draw('user')} ${lang('Hồ sơ cá nhân','Account')}</a>
      <a href="${href('/people')}">${draw('users')} ${lang('Tìm đồng đội','Find teammates')}</a>
      <a href="${href('/people')}#cv">${draw('file-text')} ${lang('CV của tôi','My CV')}</a>
      <button data-action="settings">${draw('settings')} ${lang('Cài đặt','Settings')}</button>
      <a href="/auth/login?next=%2F">${draw('refresh-cw')} ${lang('Đổi tài khoản','Switch account')}</a>
      <a href="/">${draw('log-out')} ${lang('Đăng xuất','Log out')}</a></div></details>`;
  const quiet = prefs.quiet && (new Date().getHours() >= 22 || new Date().getHours() < 7);
  const updates = contests.filter(c => c.status === 'Open' && activity().saved.includes(c.slug) &&
    Date.parse(c.closes + 'T23:59:59') >= Date.now() && Date.parse(c.closes + 'T23:59:59') - Date.now() <= Number(prefs.reminder || 3) * 86400000);
  const bell = `<details class="nav-dropdown"><summary class="round-action" aria-label="${lang('Thông báo','Notifications')}">${draw('bell')}${prefs.mute || quiet || admin ? '' : '<small class="notice-badge">'+(updates.length+announcements.length)+'</small>'}</summary>
    <div class="nav-menu"><strong>${lang('Thông báo','Notifications')}</strong>
      ${invitesLink()}
      ${noticeLink(null, '')}
      ${prefs.mute || quiet ? '<p>Đang tạm dừng thông báo.</p>' : updates.map(c=>`<a href="${href('/c/' + c.slug)}">Sắp hết hạn · ${esc(c.title)}</a>`).join('') +
        `<a href="${href(poolPath,{tab:'announcements'})}">${draw('trophy')} HACK@HUSTLY · Build Phase</a>`}
      <button data-action="notifications">${draw('settings')} ${lang('Cài đặt thông báo','Notification settings')}</button></div></details>`;
  return `<header class="site-nav"><div class="site-wrap nav-inner">
    <a class="site-brand" href="${href('/')}"><img src="/assets/discovery/logo.svg" alt="hustly Space"></a>
    <nav aria-label="Điều hướng chính">${items.map(([route, label, active]) => `<a href="${href(route)}" ${active ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <div class="site-actions nav-tools"><div class="nav-create">
      <a class="site-btn" href="${post}">${draw('trophy')} ${lang('Đăng cuộc thi','Post a competition')}</a>
      <a class="site-btn primary" href="${project}">${draw('folder-plus')} ${lang('Tạo dự án','Create Project')}</a></div>
      ${path === '/auth/login' ? '' : inboxLink('round-action')}${member ? bell : ''}
      <button class="round-action" id="site-theme" type="button" aria-label="Đổi giao diện sáng tối"></button>
      <button class="round-action" data-action="language" aria-label="Change language / Đổi ngôn ngữ">${lang('VI','EN')}</button>
      ${member ? account : anchor(lang('Đăng nhập','Login'), login(), true)}
      <button class="nav-toggle" data-action="menu" aria-label="${lang('Mở menu','Open navigation menu')}" aria-expanded="false">${draw('menu')}</button></div>
  </div></header>`;
}
function footer() {
  return `<footer class="site-footer"><div class="site-wrap"><a class="site-brand" href="${href('/')}"><img src="/assets/discovery/logo.svg" alt="hustly Space"></a>
  <nav aria-label="Liên kết cuối trang"><a href="${href('/welcome')}">Giới thiệu</a><a href="${href('/')}">Cuộc thi</a><a href="${href('/projects')}">Dự án</a>
  <a href="${href('/community')}">Cộng đồng</a><a href="${href('/your-activities')}">Hoạt động</a></nav></div></footer>`;
}
function heading(title, subtitle) {
  return `<header class="site-heading"><h1>${title}</h1><p>${subtitle}</p></header>`;
}
const badge = value => `<span class="site-status">${esc(statuses(value))}</span>`;
const empty = text => `<p class="site-empty">${text}</p>`;

function filterOptions(items, filters) {
  return filters.map(([field, label]) => `<label>${label}<select name="${field}" aria-label="${label}"><option value="">Tất cả</option>
    ${[...new Set(items.map(item => item[field]))].map(value => `<option value="${esc(value)}" ${query.get(field) === value ? 'selected' : ''}>${esc(filterLabel[value] ?? statuses(value))}</option>`).join('')}</select></label>`).join('');
}
function matches(items, form, filters, searchable) {
  const filter = new FormData(form);
  const search = fold(String(filter.get('search') ?? ''));
  return items.filter(item => filters.every(([key]) => !filter.get(key) || filter.get(key) === item[key])
    && fold(searchable(item)).includes(search));
}
function eventPage(event) {
  const featured = event.slug === eventUrl.slice(3);
  const organizer = organizerRole(event);
  const canPost = member && organizer === role;
  const registration = member && read(scoped('registrations'), {})[event.slug];
  const joined = member && organizer && (featured || registration);
  const eventId = featured ? 'hack' : event.id || event.slug;
  const followed = activity().saved.includes(event.slug);
  const tabs = featured ? ['Overview', 'Rounds', 'Prizes', 'Organizers', 'Updates'] : ['Overview', 'Organizers'];
  if (!featured && (canPost || joined)) tabs.push('Updates');
  const labels = { Overview: 'Tổng quan', Rounds: 'Vòng thi', Prizes: 'Giải thưởng', Organizers: 'Ban tổ chức', Updates: 'Cập nhật' };
  const content = {
    Overview: `<h2>Về cuộc thi</h2><p>${esc(event.summary)}</p>
      ${event.rounds?.map(r=>`<h3>${esc(r.name)}</h3><p>${esc(r.start)} ${esc(r.end)}</p><p>${esc(r.description)}</p>`).join('') || ''}
      ${event.prize ? '<h3>Giải thưởng</h3><p>'+esc(event.prize)+'</p>' : ''}${featured ? `<p>Cuộc thi đã đóng đăng ký. Bạn vẫn có thể theo dõi thông báo, các vòng thi và trao đổi trong Pool.</p>` : ''}`,
    Rounds: `<h2>Lịch các vòng thi</h2><ol class="event-links">${rounds.map(r => `<li><strong>${r.name}</strong><small>${r.dates}</small></li>`).join('')}</ol>${anchor('Vòng thi trong Pool', href(poolPath, { tab: 'rounds' }))}`,
    Prizes: '<h2>Giải thưởng</h2><ul class="event-links"><li>Giải nhất · 2.000.000 đồng</li><li>Giải nhì · 1.000.000 đồng</li><li>Giải ba · 500.000 đồng</li><li>Chứng nhận tham gia dành cho các đội thi.</li></ul>',
    Organizers: `<h2>Ban tổ chức</h2><p>${esc(event.host)}</p>${event.contact ? '<p>'+esc(event.contact)+'</p>':''}
      ${featured ? `<a href="${briefUrl}" target="_blank" rel="noopener noreferrer">Đọc booklet ${draw('external-link')}</a>` : ''}
      ${organizer ? `<div>${anchor(lang('Hồ sơ người tổ chức', 'Organizer profile'), href('/user/' + organizer))}</div>` : ''}`,
    Updates: `<h2>Cập nhật cuộc thi</h2>${noticeFeed(eventId, false)}
      ${featured ? `<ul class="event-links">${announcements.map(item => `<li><a href="${href(poolPath, { tab: 'announcements' })}">${esc(item.title)}</a><small>${item.date}</small></li>`).join('')}</ul>` : ''}`,
  };
  return `<main class="site-wrap site-main"><a class="site-back" href="${href('/')}">${draw('arrow-left')} Về danh sách cuộc thi</a>
    <header class="event-hero">${art(event)}<div><div class="site-card-meta">${badge(event.status)} <span>${esc(event.type)}</span></div>
    <h1>${esc(event.title)}</h1><p>${esc(event.host)}</p></div></header>
    <nav class="site-tabs" aria-label="Thông tin cuộc thi">${tabs.map(tab => button(labels[tab], 'event-tab', tab, tab === state.eventTab)).join('')}</nav>
    <div class="site-main-grid"><section class="site-card detail-card">${content[state.eventTab]}</section>
    <aside class="site-card sidebar-card"><h2>${featured ? 'Đã đóng đăng ký' : 'Thông tin đăng ký'}</h2><dl class="site-facts"><dt>Địa điểm</dt><dd>${esc(event.place)}</dd>
    <dt>Lịch thi</dt><dd>${esc(event.duration)}</dd><dt>Đội</dt><dd>${esc(event.team)}</dd><dt>Đối tượng</dt><dd>${esc(filterLabel[event.audience] ?? event.audience)}</dd></dl>
    <div class="site-actions">${registrationLink(event)}
    ${featured && !admin ? teamChatLink('studio', 'Studio Comet') : registration ? teamChatLink(event.slug, registration.team) : ''}
    ${canPost ? noticeLink(eventId) : joined ? noticeLink() : ''}
    ${member ? button(followed ? 'Bỏ lưu cuộc thi' : 'Lưu cuộc thi', 'save-event', event.slug) : anchor('Đăng nhập để lưu', login())}
    ${button('Sao chép liên kết', 'copy-link')}</div></aside></div>
    <div id="event-squad-mount" data-slug="${esc(event.slug)}"></div></main>`;
}

const projectFilters = [['type', 'Loại dự án'], ['recruiting', 'Tuyển thành viên'], ['status', 'Trạng thái'], ['duration', 'Thời lượng']];
function projectCard(project) {
  const followed = activity().following.includes(project.id);
  return `<article class="site-card project-card">${project.cover ? '<img class="project-cover" src="'+esc(project.cover)+'" alt="">':''}<div class="project-band ${project.color}">
    <span>${esc(project.type)}</span>${badge(project.status)}</div><div class="project-body">
    <h3><a href="${href(projectRoute(project.id))}">${esc(project.title)}</a></h3>
    <p>${esc(project.host)}</p><p>${esc(project.detail)}</p>
    <ul class="site-meta"><li>${project.members} thành viên</li><li>${esc(project.duration)}</li>${project.role ? '<li>' + esc(project.role) + '</li>' : ''}</ul>
    <div class="site-actions">${anchor('Xem dự án', href(projectRoute(project.id)), true)}${member ? button(followed ? 'Bỏ theo dõi' : 'Theo dõi', 'follow', project.id) : anchor('Theo dõi', login(projectRoute(project.id)))}</div></div></article>`;
}
function projectsPage() {
  const data = allProjects();
  return `<main class="site-wrap site-main">${heading('Dự án', 'Khám phá các nhóm đang xây sản phẩm, tìm một vai trò phù hợp hoặc bắt đầu dự án của bạn.')}
    <div class="stat-strip"><div><strong>${data.filter(p => p.status === 'Active').length}</strong> Dự án đang thực hiện</div>
    <div><strong>${data.filter(p => p.recruiting === 'Open').length}</strong> Vị trí đang tuyển</div>
    ${anchor('Tạo dự án', member ? href('/projects', { create: 1 }) : login('/projects?create=1'), true)}</div>
    <form class="site-filters project-filters" id="project-filters"><label class="filter-search">Tìm dự án<input type="search" name="search" placeholder="Tên dự án hoặc vai trò"></label>
    ${filterOptions(data, projectFilters)}<label>Sắp xếp<select name="sort"><option value="">Mới nhất</option><option value="name">Tên A–Z</option><option value="size">Nhiều thành viên</option></select></label></form>
    <div class="site-tabs" aria-label="Cách hiển thị">${[['grid', 'Lưới'], ['list', 'Chi tiết'], ['compact', 'Thu gọn']].map(([value, label]) => button(label, 'project-layout', value, state.projectLayout === value)).join('')}</div>
    <section id="project-results" aria-label="Danh sách dự án"></section>
  </main>`;
}
function renderProjectList() {
  const form = root.querySelector('#project-filters');
  if (!form) return;
  const items = matches(allProjects(), form, projectFilters, p => [p.title, p.host, p.role].join(' '));
  if (form.elements.sort.value === 'name') items.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  if (form.elements.sort.value === 'size') items.sort((a, b) => b.members - a.members);
  root.querySelector('#project-results').innerHTML = `<p class="site-count" aria-live="polite">${items.length} dự án</p>
    ${items.length ? `<div class="project-grid ${state.projectLayout}">${items.map(projectCard).join('')}</div>` : empty('Không có dự án phù hợp.')}`;
}
function projectPage(project) {
  const { following, applied } = activity();
  const own = member && myProjects().some(p => p.id === project.id);
  const comments = read('site-project-comments', {})[project.id] ?? [];
  const panels = {
    'Chi tiết': `<h2>Về dự án</h2><p>${esc(project.detail)}</p>${project.role ? '<h2>Vai trò</h2><p>' + esc(project.role) + '</p>' : ''}`,
    'Tiến độ': `<h2>Tiến độ dự án</h2><p>${statuses(project.status)} · ${esc(project.duration)}</p>`,
    'Nhóm': `<h2>Nhóm dự án</h2><p>${esc(project.host)} · ${project.members} thành viên</p>`,
  };
  return `<main class="site-wrap site-main"><a class="site-back" href="${href('/projects')}">${draw('arrow-left')} Về danh sách dự án</a>
    <header class="event-hero">${project.cover ? '<img class="poster" src="'+esc(project.cover)+'" alt="">' : '<div class="site-mark '+project.color+'">'+esc(project.title.slice(0,2).toUpperCase())+'</div>'}<div>
      <div class="site-card-meta">${badge(project.status)} <span>${esc(project.type)}</span></div><h1>${esc(project.title)}</h1><p>${esc(project.host)}</p>
    </div></header><nav class="site-tabs" aria-label="Thông tin dự án">${Object.keys(panels).map(label => button(label, 'project-tab', label, state.projectTab === label)).join('')}</nav>
    <div class="site-main-grid"><div class="site-list"><section class="site-card detail-card">${panels[state.projectTab]}</section>
    <section class="site-card detail-card"><h2>Bình luận (${comments.length})</h2>
    ${comments.length ? '<ul class="event-links">' + comments.map(comment => '<li><strong>Studio Comet</strong><p>' + esc(comment) + '</p></li>').join('') + '</ul>' : '<p>Chưa có bình luận.</p>'}
    ${member ? `<form data-comment="${esc(project.id)}"><label>Bình luận của bạn<textarea name="comment" maxlength="500" required rows="2"></textarea></label><button type="submit" class="site-btn primary">Đăng bình luận demo</button></form>` : anchor('Đăng nhập để bình luận', login())}</section></div>
    <aside class="site-card sidebar-card"><h2>${project.recruiting === 'Open' ? 'Vị trí đang tuyển' : 'Đã đóng tuyển'}</h2><p>${esc(project.role)}</p>
    <div class="site-actions">${!own && project.recruiting === 'Open' && !applied.includes(project.id) ? (member ? button('Ứng tuyển', 'apply', project.id, true) : anchor('Đăng nhập để ứng tuyển', login(), true)) : ''}
    ${member ? button(following.includes(project.id) ? 'Bỏ theo dõi' : 'Theo dõi', 'follow', project.id) : anchor('Theo dõi', login())}
    ${applied.includes(project.id) && member ? button('Rút đơn demo', 'withdraw', project.id) : ''}
    ${button('Sao chép liên kết', 'copy-link')}</div></aside></div></main>`;
}

function activities() {
  if (!member) return authPage(path);
  const { saved, following, applied, suggestions } = activity();
  const mine = myProjects();
  const choices = ['Cuộc thi', 'Dự án', 'Đề xuất'];
  const joined = read(scoped('registrations'), {});
  const rows = (title, entries, card, filters = []) => `<section class="activity-block">
    <header><h2>${title}</h2>${filters.length ? `<select aria-label="Lọc ${title}" data-activity-filter><option value="">Tất cả</option>
    ${filters.map(s => `<option value="${s}">${statuses(s)}</option>`).join('')}</select>` : ''}</header>
    <div class="site-list">${entries.map(entry => `<div data-status="${esc(entry.status)}">${card(entry)}</div>`).join('')}</div>
    <p class="site-empty" ${entries.length ? 'hidden':''}>Chưa có mục nào phù hợp.</p></section>`;
  const states = ['Open','Upcoming','Ongoing','Completed'];
  const hosted = ownedEvents();
  const applications = ['member', 'admin'].map(role => ({ role, data: read(role === 'admin' ? 'registrations-admin' : 'registrations', {}) }));
  function manage(c) {
    const entries = applications.filter(({ data }) => data[c.slug]);
    return eventCard(c) + '<div class="host-actions">' + anchor(lang('Quản lý','Manage'),href('/create-competition',{edit:c.slug})) +
      noticeLink(c.id || c.slug) +
      `<details class="received"><summary class="site-btn">${lang('Đơn đăng ký','Applications')} (${entries.length})</summary>
        ${entries.map(({ role, data }) => {
          const entry = data[c.slug];
          return `<article class="site-card detail-card"><h3>${esc(entry.team)}</h3>
          <p>${esc(entry.slogan)}</p><p>${entry.people.map(esc).join(' · ')}</p>
          ${entry.answers.map((answer,i)=>'<b>'+esc((entry.questions || c.questions)[i] || i+1)+'</b><p>'+esc(answer)+'</p>').join('')}
          ${anchor(lang('Hồ sơ người gửi đơn', 'Applicant profile'), href('/user/' + role))}
        </article>`;
        }).join('') || empty(lang('Chưa nhận được đơn nào.','No applications yet.'))}</details></div>`;
  }
  const content = {
    'Cuộc thi': rows(lang('Cuộc thi đã tham gia',"Competitions You've Joined"),
      contests.filter(c => joined[c.slug] || (!admin && c.slug === eventUrl.slice(3))), c => c.slug === eventUrl.slice(3)
        ? `<div class="site-card detail-card"><h3>HACK@HUSTLY</h3><p>Studio Comet · Build Phase</p>
            <div class="site-actions joined-actions">${teamChatLink('studio')}${anchor('Mở My Team',href(poolPath,{tab:'myTeam'}),true)}${noticeLink()}</div></div>`
        : eventCard(c) + `<div class="site-actions joined-actions">${teamChatLink(c.slug, joined[c.slug].team)}
            ${c.status === 'Open' ? anchor(lang('Sửa thành viên', 'Edit members'), href('/competition/' + (c.id || c.slug) + '/apply')) : ''}
            ${organizerRole(c) ? noticeLink() : ''}</div>`, states) +
      (admin || hosted.length ? rows(lang('Cuộc thi đã tổ chức',"Competitions You've Hosted"), hosted, manage, states) : '') +
      rows('Đã lưu',contests.filter(c => saved.includes(c.slug)), eventCard),
    'Dự án': rows('Dự án của tôi',mine,projectCard,['Active','Completed']) +
      rows('Đang ứng tuyển',allProjects().filter(p=>applied.includes(p.id)),projectCard) +
      rows('Đang theo dõi',allProjects().filter(p=>following.includes(p.id) && !applied.includes(p.id) && !mine.some(own => own.id === p.id)), projectCard),
    'Đề xuất': `<div class="site-list">${suggestions.map(item => `<article class="site-card detail-card"><h3>${esc(item.title)}</h3><p>${esc(item.link)}</p></article>`).join('') || empty('Bạn chưa đề xuất cuộc thi nào.')}</div>`,
  };
  return `<main class="site-wrap site-main activities">${heading(lang('Hoạt động của tôi','Your Activities'), '')}
    <nav class="site-tabs" aria-label="Loại hoạt động">${choices.map((label,i) => button(lang(label,['Competitions','Projects','Suggestions'][i]), 'activity-tab', label, state.activityTab === label)).join('')}</nav>
    ${admin && state.activityTab === 'Cuộc thi' ? `<div class="site-actions hack-publisher">${draw('megaphone')} <strong>HACK@HUSTLY</strong>${noticeLink('hack')}</div>` : ''}
    ${state.activityTab === 'Cuộc thi' ? joinedTeams() : ''}
    ${content[state.activityTab]}</main>`;
}

function localNext(next, asAdmin = false) {
  const fallback = '/your-activities?member=1' + (asAdmin ? '&admin=1' : '');
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  const target = new URL(next, location.origin);
  if (target.origin !== location.origin || target.pathname.startsWith('/auth/')) return fallback;
  target.searchParams.set('member', '1');
  target.searchParams.delete('admin');
  if (asAdmin) target.searchParams.set('admin','1');
  return target.pathname + target.search + target.hash;
}
function authPage(next = query.get('next')) {
  const mode = query.get('mode');
  const localRecipient = next?.match(/^\/messages\?peer=local-(member|admin)$/)?.[1];
  const loginHref = mode => sitePath('/auth/login', { next: next ?? '/your-activities', ...(mode ? { mode } : {}) });
  const loginText = mode === 'create' ? 'Tạo phiên thành viên demo' : mode === 'recover' ? 'Khôi phục quyền truy cập' : 'Đăng nhập bản local';
  return `<main class="site-wrap site-main auth-main"><section class="site-card auth-card"><h1>${loginText}</h1>
    ${mode === 'recover' ? `<p>Bạn có thể mở lại phiên demo bất cứ lúc nào. Bản local dùng phiên mẫu nên không cần email đặt lại mật khẩu.</p>` : `<p>Dùng tài khoản mẫu Studio Comet để mở Hoạt động, tạo dự án và vào các mục dành cho thành viên Pool.</p>
      <p>Tên hiển thị và hồ sơ công khai của bạn sẽ xuất hiện trong danh sách nhắn tin trên máy chủ demo. CV riêng tư và email liên hệ không xuất hiện trong danh sách này.</p>`}
    ${localRecipient ? `<p>Để nhắn cho <b>${esc(localProfile(localRecipient).name)}</b>, hãy dùng tài khoản ${localRecipient === 'admin' ? 'thành viên' : 'Admin'}.</p>` : ''}
    <div class="site-actions">${localRecipient === 'member' ? '' : anchor('Tiếp tục với tài khoản demo', localNext(next), true)}${localRecipient === 'admin' ? '' : anchor('Dùng tài khoản Admin', localNext(next,true), localRecipient === 'member')}${anchor('Xem với tư cách khách', '/')}</div>
    <div class="site-actions auth-small">${mode ? anchor('Về đăng nhập', loginHref()) : anchor('Tạo phiên demo', loginHref('create'))}
      ${mode !== 'recover' ? anchor('Quên mật khẩu?', loginHref('recover')) : ''}</div></section></main>`;
}

function welcome() {
  return `<main class="site-wrap site-main">${heading('Từ ý tưởng đến cuộc thi', 'Khám phá cơ hội dành cho sinh viên, tìm đồng đội và chuẩn bị cho ngày thi.')}
    <div class="site-actions">${anchor('Khám phá cuộc thi', href('/'), true)}${anchor('Tìm đồng đội', href('/people'))}</div>
    <div class="project-grid activity-heading"><article class="site-card detail-card"><h2>Khám phá</h2><p>Tìm hackathon, case competition và cuộc thi khởi nghiệp theo lĩnh vực.</p></article>
    <article class="site-card detail-card"><h2>Lập đội</h2><p>Đọc hồ sơ và nhắn tin trực tiếp. Email liên hệ chỉ hiện khi cả hai cùng quan tâm.</p></article>
    <article class="site-card detail-card"><h2>Theo dõi vòng thi</h2><p>Kiểm tra lịch, thông báo và hồ sơ nộp trong Pool.</p>${anchor('Vào Pool', href(poolPath))}</article></div>
    <section class="site-card detail-card activity-heading"><h2>Dành cho ban tổ chức</h2><p>Đề xuất cuộc thi trong danh bạ local.</p>${button('Đề xuất cuộc thi', 'suggest')}</section></main>`;
}
function community() {
  return `<main class="site-wrap site-main">${heading('Cộng đồng', 'Tìm người cùng thi hoặc trao đổi trong Pool HACK@HUSTLY.')}
    <div class="site-actions">${anchor('Tìm đồng đội', href('/people'), true)}${anchor('Tìm người để nhắn tin', mailURL({ new: 1 }))}${anchor('Mở Thảo luận', href(poolPath, { tab: 'discussion' }))}</div></main>`;
}
function missing() {
  return `<main class="site-wrap site-main">${heading('Không tìm thấy trang', 'Liên kết này chưa có nội dung trong bản local.')}${anchor('Về trang chủ', href('/'), true)}</main>`;
}

function render() {
  if (path === '/create-competition' || path.startsWith('/user/') || path.startsWith('/competition/')) {
    const requiresLogin = path === '/create-competition' || path.endsWith('/apply');
    if (requiresLogin && !member) {
      location.replace(login());
      return;
    }
    root.innerHTML = nav() + '<main class="site-wrap site-main" id="workspace"></main>' + footer();
    setupThemeControl(root.querySelector('#site-theme'));
    const workspace = root.querySelector('#workspace');
    if (path === '/create-competition') mountOrganizer(workspace, query.get('edit'));
    else if (path.startsWith('/user/')) {
      const id = path.split('/')[2];
      if (['admin','member'].includes(id)) mountProfile(workspace, id, dialog, say);
      else workspace.innerHTML = missing();
    } else {
      const item = contests.find(c => (c.id || c.slug) === path.split('/')[2]);
      if (item) mountApplication(workspace, item, path.endsWith('/pool'));
      else workspace.innerHTML = missing();
    }
    mountMail();
    return;
  }
  const event = contests.find(c => '/c/' + c.slug === path);
  const project = allProjects().find(p => projectRoute(p.id) === path || '/project/' + p.id === path);
  const renderPage = {
    '/': query.has('c') ? () => eventPage(contests.find(c => c.slug === query.get('c')) ?? catalogue[0]) : () => home(contests),
    '/settings/notifications': () => home(contests),
    '/projects': projectsPage, '/create-project': projectsPage,
    '/auth/login': authPage, '/your-activities': activities, '/your-competition': activities, '/welcome': welcome, '/community': community,
  };
  const selected = event ? eventPage(event) : project ? projectPage(project) : (Object.hasOwn(renderPage, path) ? renderPage[path]() : missing());
  root.innerHTML = nav() + selected + footer();
  setupThemeControl(root.querySelector('#site-theme'));
  mountMail();
  renderContestList(contests, state.contestPage);
  renderProjectList();
  hydrateSquadWidgets();
}

let cachedPeople = null;
async function hydrateSquadWidgets(force = false) {
  const homeResults = root.querySelector('.results-column');
  const eventMount = root.querySelector('#event-squad-mount');
  if (!homeResults && !eventMount) return;
  cachedPeople = await loadPeopleData(force);
  if (homeResults) {
    let strip = homeResults.querySelector('#home-squad-rec');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'home-squad-rec';
      const anchorEl = homeResults.querySelector('#contest-results');
      if (anchorEl) homeResults.insertBefore(strip, anchorEl);
      else homeResults.appendChild(strip);
    }
    strip.innerHTML = renderRecommendationStrip(contests, cachedPeople, href);
  }
  if (eventMount) {
    const item = contests.find(c => c.slug === eventMount.dataset.slug);
    if (item) {
      eventMount.innerHTML = renderSquadBuilderSection(item, cachedPeople, {
        peopleHref: href('/people', { contest: item.slug }),
      });
      followSquadLink();
    }
  }
}

function openForm(title, fields, formName) {
  dialog.innerHTML = `<form class="site-dialog-form" data-form="${formName}"><header><h2 id="site-dialog-title">${title}</h2>
    <button type="button" class="site-btn" data-action="close-dialog" aria-label="Đóng">${draw('x')}</button></header>
    ${fields}<button class="site-btn primary" type="submit">Lưu trong bản demo</button></form>`;
  dialog.showModal();
}
function newProject() {
  openForm(lang('Tạo dự án','Create Project'),`
    <div class="form-stack" data-details>
      <strong>1 / 2 · ${lang('Thông tin dự án','Project details')}</strong>
      <label>${lang('Tên dự án','Project title')}<input name="title" required pattern=".*\\S.*" maxlength="100"></label>
      <label>${lang('Mô tả','Description')}<textarea name="detail" required maxlength="700" rows="4"></textarea></label>
      <label>${lang('Ảnh bìa','Cover image')}<input type="file" name="cover" accept="image/*"></label>
      <div class="form-grid"><label>${lang('Loại dự án','Project type')}<select name="type"><option>Product</option><option>Community</option><option>Research</option><option>Custom</option></select></label>
      <label>${lang('Thời lượng','Duration')}<select name="duration"><option>1–2 weeks</option><option>1–3 months</option><option>3+ months</option></select></label></div>
      <label>${lang('Quyền riêng tư','Visibility')}<select name="privacy"><option value="public">${lang('Công khai','Public')}</option><option value="private">${lang('Riêng tư','Private')}</option></select></label>
    </div>
    <div class="form-stack" data-hiring hidden><strong>2 / 2 · ${lang('Tuyển thành viên','Recruiting')}</strong>
      <label>${lang('Vai trò cần tuyển','Open roles')}<input name="role" maxlength="180" placeholder="Frontend, Design"></label>
      <p>${lang('Để trống nếu dự án chưa cần người.','Leave blank if you are not recruiting.')}</p>
      <button type="button" class="site-btn" data-back>${lang('Quay lại','Back')}</button></div><span role="alert"></span>`, 'project');
  const form = dialog.querySelector('form');
  function setHiring(open) {
    form.querySelector('[data-hiring]').hidden = !open;
    form.querySelector('[data-details]').hidden = open;
    form.querySelector('[type=submit]').textContent = open ? lang('Lưu trong bản demo','Create project') : lang('Tiếp tục','Next');
    form.elements[open ? 'role' : 'title'].focus();
  }
  form.querySelector('[data-back]').onclick = () => setHiring(false);
  form.onsubmit = event => {
    if (!form.querySelector('[data-hiring]').hidden) return;
    event.preventDefault();
    event.stopPropagation();
    if (!form.elements.detail.value.trim()) return form.elements.detail.focus();
    setHiring(true);
  };
  setHiring(false);
}
function say(message) { document.querySelector('.site-toast').textContent = message; }
function setActivity(key, value, remove = false) {
  const data = activity();
  data[key] = remove ? data[key].filter(entry => entry !== value) : [...new Set([...data[key], value])];
  save(scoped('site-activity'), data);
}
function toggleActivity(key, value, added, removed) {
  const removing = activity()[key].includes(value);
  setActivity(key, value, removing);
  render();
  say(removing ? removed : added);
}

function updateResults(event) {
  if (event.target.form?.id === 'contest-filters') { state.contestPage = 1; renderContestList(contests, state.contestPage); }
  if (event.target.closest('#project-filters')) renderProjectList();
}
matchMedia('(min-width:981px)').addEventListener('change', e => {
  const box = root.querySelector('.filter-box');
  if (!box) return;
  box.classList.toggle('expanded', e.matches);
  box.querySelector('.filters-heading').setAttribute('aria-expanded', String(e.matches));
  state.contestPage = 1;
  renderContestList(contests,1);
});
document.addEventListener('input', updateResults);
document.addEventListener('reset', event => {
  if (event.target.id !== 'contest-filters') return;
  event.preventDefault();
  for (const control of event.target.elements) {
    if (control.type === 'checkbox') control.checked = false;
    else if (control.type === 'search') control.value = '';
    else if (control.name === 'sort') control.value = 'default';
  }
  state.contestPage = 1;
  renderContestList(contests, state.contestPage);
});
document.addEventListener('change', event => {
  if (!event.target.matches('[data-activity-filter]')) return;
  const panel = event.target.closest('.activity-block');
  for (const entry of panel.querySelectorAll('[data-status]')) entry.hidden = Boolean(event.target.value && entry.dataset.status !== event.target.value);
  panel.querySelector('.site-empty').hidden = Boolean(panel.querySelector('[data-status]:not([hidden])'));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') for (const menu of root.querySelectorAll('.nav-dropdown')) menu.open = false;
});
document.addEventListener('click', async event => {
  for (const menu of root.querySelectorAll('.nav-dropdown')) if (!menu.contains(event.target) || event.target.closest('button')) menu.open = false;

  const roleBtn = event.target.closest('[data-squad-role]');
  if (roleBtn) {
    setQuickRole(roleBtn.dataset.squadRole);
    await hydrateSquadWidgets();
    return;
  }

  const inviteBtn = event.target.closest('[data-squad-invite], [data-squad-invite-all]');
  if (inviteBtn) {
    const item = contests.find(c => c.slug === inviteBtn.dataset.contestSlug);
    inviteBtn.disabled = true;
    try {
      const message = await handleSquadInvite(inviteBtn, item, cachedPeople);
      if (message) {
        await hydrateSquadWidgets();
        say(message);
      }
    } catch (error) {
      say(error.message || 'Không thể gửi lời mời.');
    } finally { inviteBtn.disabled = false; }
    return;
  }

  const analyzeBtn = event.target.closest('[data-squad-analyze]');
  if (analyzeBtn) {
    const slug = analyzeBtn.dataset.squadAnalyze;
    const item = contests.find(c => c.slug === slug);
    const peopleData = cachedPeople ?? await loadPeopleData();
    const profile = getActiveProfile(peopleData);
    if (!item || !profile) return;
    const squad = buildSquadForContest(item, profile, peopleData.people ?? []);
    const resultBox = analyzeBtn.closest('.squad-builder')?.querySelector('.squad-ai-result');
    analyzeBtn.disabled = true;
    if (resultBox) resultBox.innerHTML = '<p class="squad-loading">Đang phân tích đội hình bằng Gemini…</p>';
    try {
      const analysis = await requestSquadAnalysis(item, squad, profile);
      if (resultBox) resultBox.innerHTML = renderAnalysisHtml(analysis);
    } catch (error) {
      if (resultBox) resultBox.innerHTML = `<p class="squad-error" role="alert">${esc(error.message)}</p>`;
    } finally {
      analyzeBtn.disabled = false;
    }
    return;
  }

  const trigger = event.target.closest('button[data-action]');
  if (!trigger) return;
  const { action, value } = trigger.dataset;
  const actions = {
    menu: () => {
      const open = trigger.closest('.site-nav').classList.toggle('open');
      trigger.setAttribute('aria-expanded', String(open));
      trigger.setAttribute('aria-label', open ? lang('Đóng menu','Close navigation menu') : lang('Mở menu','Open navigation menu'));
      trigger.innerHTML = draw(open ? 'x' : 'menu');
    },
    language: () => {
      save(scoped('site-preferences'), { ...prefs, language: lang('en','vi') });
      location.reload();
    },
    settings: () => showPreferences(dialog),
    notifications: () => showPreferences(dialog,'Notifications'),
    filters: () => {
      const expanded = trigger.getAttribute('aria-expanded') !== 'true';
      trigger.setAttribute('aria-expanded', String(expanded));
      trigger.closest('.filter-box').classList.toggle('expanded',expanded);
    },
    'preview-event': () => {
      const item = contests.find(c => c.slug === value);
      if (!item) return;
      dialog.innerHTML = `<div class="site-dialog-form"><header><h2 id="site-dialog-title">${esc(item.title)}</h2>
        <button class="site-btn" data-action="close-dialog" aria-label="Đóng">${draw('x')}</button></header>
        <p>${esc(item.host)} · ${esc(item.place)}</p><p>${esc(item.summary)}</p>
        <p>${esc(item.duration)} · Đội ${esc(item.team)}</p><div class="site-actions">
        ${anchor('Trang sự kiện',href('/c/'+item.slug))}${registrationLink(item)}</div></div>`;
      dialog.showModal();
    },
    'contest-page': () => { state.contestPage = Number(value); renderContestList(contests, state.contestPage); document.querySelector(".results-column").scrollIntoView(); },
    'event-tab': () => { state.eventTab = value; render(); },
    'activity-tab': () => { state.activityTab = value; render(); },
    'project-tab': () => { state.projectTab = value; render(); },
    'project-layout': () => {
      state.projectLayout = value;
      for (const option of root.querySelectorAll('[data-action="project-layout"]')) option.classList.toggle('primary', option.dataset.value === value);
      renderProjectList();
    },
    'copy-link': async () => {
      const address = url.origin + (path === '/' && query.has('c') ? '/c/' + encodeURIComponent(query.get('c')) : path);
      try { await navigator.clipboard.writeText(address); say('Đã sao chép liên kết local.'); }
      catch { openForm('Liên kết local', '<label>Địa chỉ<input readonly value="' + esc(address) + '"></label>', 'copy'); }
    },
    'save-event': () => toggleActivity('saved', value, 'Đã lưu cuộc thi.', 'Đã bỏ lưu cuộc thi.'),
    follow: () => toggleActivity('following', value, 'Đã theo dõi dự án.', 'Đã bỏ theo dõi dự án.'),
    apply: () => { setActivity('applied', value); render(); say('Đã lưu đơn ứng tuyển demo trong Hoạt động.'); },
    withdraw: () => { setActivity('applied', value, true); render(); say('Đã rút đơn ứng tuyển demo.'); },
    suggest: () => {
      const input = document.querySelector('#suggestion');
      const hint = input?.value.trim();
      if (hint) {
        const link = /^https?:\/\//i.test(hint);
        setActivity('suggestions', {title:hint, link:link ? hint : ''});
        input.value = '';
        say(lang('Đã lưu đề xuất trên trình duyệt.', 'Saved your suggestion in this browser.'));
        return;
      }
      openForm(lang('Đề xuất cuộc thi','Suggest a competition'), '<label>'+lang('Tên cuộc thi','Competition name')+'<input name="title" maxlength="130"></label><label>'+lang('Liên kết','Link')+'<input name="link" type="url" maxlength="400" placeholder="https://"></label>', 'suggest');
    },
    'close-dialog': () => dialog.close(),
  };
  if (Object.hasOwn(actions, action)) await actions[action]();
  if (!trigger.isConnected && ['event-tab', 'activity-tab', 'project-tab'].includes(action)) {
    [...root.querySelectorAll('button[data-action]')].find(option => option.dataset.action === action && option.dataset.value === value)?.focus();
  }
});
root.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id === 'contest-filters') {
    state.contestPage = 1;
    renderContestList(contests, state.contestPage);
    return;
  }
  const { comment: id } = event.target.dataset;
  if (!member || !id) return;
  const message = new FormData(event.target).get('comment')?.trim();
  if (!message) return;
  const comments = read('site-project-comments', {});
  comments[id] = [...(comments[id] ?? []), message];
  save('site-project-comments', comments);
  render();
  say('Đã lưu bình luận demo.');
});
dialog.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  if (!form.dataset.form || form.dataset.form === 'settings') return;
  const fields = new FormData(form);
  const value = name => String(fields.get(name) ?? '').trim();
  if (form.dataset.form === 'project' && member) {
    const title = value('title'), detail = value('detail'), role = value('role');
    if (!title || !detail) return;
    const project = { id: crypto.randomUUID(), title, detail, role, type: value('type'), duration: value('duration'), color: 'green',
      recruiting: role ? 'Open' : 'Closed', status: 'Active', host: localProfile().name, members: 1 };
    project.privacy = value('privacy');
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      if (fields.get('cover').size) project.cover = await picture(fields.get('cover'));
      if (!dialog.open || !form.isConnected) return;
      storeChecked(scoped('site-projects'), [project, ...myProjects()]);
    } catch {
      submit.disabled = false;
      form.querySelector('[role=alert]').textContent = 'Kiểm tra ảnh bìa (tối đa 5 MB) và dung lượng trình duyệt.';
      return;
    }
    go(projectRoute(project.id));
  }
  if (form.dataset.form === 'suggest') {
    if ((!value('title') && !value('link')) || (value('link') && !/^https?:\/\//i.test(value('link')))) {
      form.elements.link.setCustomValidity('Nhập tên cuộc thi hoặc liên kết bắt đầu bằng http hoặc https.');
      form.reportValidity();
      return;
    }
    setActivity('suggestions', { title: value('title') || value('link'), link: value('link') });
    say('Đã lưu đề xuất trên trình duyệt.');
  }
  dialog.close();
});
dialog.addEventListener('input', event => {
  event.target.setCustomValidity?.('');
  if (event.target.form?.dataset.form === 'suggest') event.target.form.elements.link.setCustomValidity('');
});
render();
if (path === '/settings/notifications') showPreferences(dialog, 'Notifications');
if ((path === '/projects' && query.get('create') === '1') || path === '/create-project') {
  if (member) newProject();
  else location.replace(login('/projects?create=1'));
}
