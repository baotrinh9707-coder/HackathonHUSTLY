import { announcements, briefUrl, eventUrl, poolPath, rounds, sitePath } from './data.js';
import { contests, projects } from './site-data.js';
import { draw, escape as esc, read, save, setupThemeControl } from './ui.js';
import { fold } from './cv.js';

const root = document.querySelector('#site');
const dialog = document.querySelector('#site-dialog');
const url = new URL(location.href);
const path = url.pathname.replace(/\/$/, '') || '/';
const query = url.searchParams;
const member = query.get('member') === '1';
const href = (route, params = {}) => sitePath(route, { member, ...params });
const login = (next = path + url.search) => sitePath('/auth/login', { next });
const go = (route, params) => location.assign(href(route, params));
const allProjects = () => [...read('site-projects', []), ...projects];
const activity = () => read('site-activity', { saved: [], following: [], applied: [], suggestions: [] });
const state = { contestPage: 1, eventTab: 'Overview', activityTab: 'Cuộc thi', projectLayout: 'grid', projectTab: 'Chi tiết' };
const date = value => value.split('-').reverse().join('/');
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
  const items = [['/', 'Cuộc thi', path === '/' || path.startsWith('/c/')], ['/projects', 'Dự án', path.startsWith('/projects')],
    ['/people', 'Tìm đồng đội'], ['/your-activities', 'Hoạt động', path.startsWith('/your-')]];
  return `<header class="site-nav"><div class="site-wrap nav-inner">
    <a class="site-brand" href="${href('/')}"><span>h</span> hustlyspace <small>LOCAL</small></a>
    <nav aria-label="Điều hướng chính">${items.map(([route, label, active]) => `<a href="${href(route)}" ${active ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <div class="site-actions">${anchor('Tạo dự án', member ? href('/projects', { create: 1 }) : login('/projects?create=1'))}
    ${member ? anchor('Phiên khách', '/') : anchor('Đăng nhập', login(), true)}<button class="site-btn theme-control" id="site-theme" type="button" aria-label="Đổi giao diện sáng tối"></button></div>
  </div></header>`;
}
function footer() {
  return `<footer class="site-footer"><div class="site-wrap"><a class="site-brand" href="${href('/')}"><span>h</span> hustlyspace</a>
  <nav aria-label="Liên kết cuối trang"><a href="${href('/welcome')}">Giới thiệu</a><a href="${href('/')}">Cuộc thi</a><a href="${href('/projects')}">Dự án</a>
  <a href="${href('/community')}">Cộng đồng</a><a href="${href('/your-activities')}">Hoạt động</a></nav></div></footer>`;
}
function heading(title, subtitle) {
  return `<header class="site-heading"><h1>${title}</h1><p>${subtitle}</p></header>`;
}
const badge = value => `<span class="site-status">${esc(statuses(value))}</span>`;
const empty = text => `<p class="site-empty">${text}</p>`;

function eventCard(item) {
  return `<article class="site-card contest-card"><div class="site-mark ${item.color}">${item.mark}</div><div>
    <div class="site-card-meta">${badge(item.status)} <span>${esc(item.type)}</span></div>
    <h3><a href="${href('/c/' + item.slug)}">${esc(item.title)}</a></h3><p>${esc(item.host)}</p>
    <ul class="site-meta"><li>${draw('alarm-clock')} ${date(item.closes)}</li><li>${item.place}</li><li>Đội ${item.team}</li></ul>
  </div></article>`;
}
const competitionFilters = [
  ['status', 'Trạng thái'], ['type', 'Loại cuộc thi'], ['category', 'Lĩnh vực'], ['hostType', 'Đơn vị tổ chức'], ['audience', 'Đối tượng'],
];
const filterLabel = {
  Organization: 'Doanh nghiệp / Tổ chức', 'Student Organization': 'Tổ chức sinh viên', 'Technology & Engineering': 'Công nghệ & Kỹ thuật',
  'Business & Economics': 'Kinh doanh & Kinh tế', 'Science & Research': 'Khoa học & Nghiên cứu',
  'Policy, Law & Society': 'Chính sách & Xã hội', 'University Student': 'Sinh viên', 'High School Student': 'Học sinh', Professional: 'Người đi làm',
};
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
function home() {
  return `<section class="site-hero"><div class="site-wrap hero-inner">
    <div><p class="site-eyebrow">CUỘC THI & DỰ ÁN</p><h1>Tìm thử thách<br>tiếp theo của bạn.</h1><p>Tìm cuộc thi phù hợp, khám phá các dự án đang tuyển và kết nối với đồng đội trước khi đăng ký.</p>
    <a class="site-btn primary" href="#catalogue">Khám phá cuộc thi ${draw('chevron-right')}</a></div>
    <article class="hero-feature"><span>HACKATHON · HÀ NỘI</span><h2>HACK@HUSTLY</h2><p>Build Phase · Hạn nộp 19/12/2026</p>
      <div class="site-actions">${anchor('Xem sự kiện', href(eventUrl))}${anchor('Vào Pool', href(poolPath), true)}</div></article>
  </div></section><main class="site-wrap site-main" id="catalogue">
    <div class="site-heading"><h2>Khám phá cuộc thi</h2><p>Tìm theo tên, thể loại, đối tượng hoặc trạng thái đăng ký.</p></div>
    <div class="site-main-grid competition-layout"><form class="site-filters" id="contest-filters"><label class="filter-search">Tìm cuộc thi<input name="search" type="search" value="${esc(query.get('q') ?? '')}" placeholder="Tên hoặc đơn vị tổ chức"></label>
    ${filterOptions(contests, competitionFilters)}<button class="site-btn" type="reset">Xóa bộ lọc</button></form>
    <section id="contest-results" aria-label="Danh sách cuộc thi"></section>
    <aside><div class="site-card sidebar-card"><h2>Đáng chú ý</h2><ul class="event-links">
      ${[contests[0], contests[2], contests[4]].map(c => `<li><a href="${href('/c/' + c.slug)}">${esc(c.title)}<small>${date(c.closes)} · ${statuses(c.status)}</small></a></li>`).join('')}</ul></div>
    <div class="site-card sidebar-card"><h2>Đề xuất cuộc thi</h2><p>Gửi tên và liên kết để bổ sung vào danh sách đề xuất local.</p>${button('Đề xuất', 'suggest')}</div>
    <div class="site-card sidebar-card"><h2>Chuẩn bị đi thi</h2><p>Tìm người có bộ kỹ năng gần với bạn và xem lại hồ sơ trước khi nộp.</p>${anchor('Ghép CV', href('/people') + '#match')}</div></aside></div>
  </main>`;
}
function renderContestList() {
  const form = root.querySelector('#contest-filters');
  if (!form) return;
  const list = matches(contests, form, competitionFilters, row => [row.title, row.host, row.type, row.place].join(' '));
  const perPage = 5;
  const total = Math.ceil(list.length / perPage);
  state.contestPage = Math.max(1, Math.min(total, state.contestPage));
  const rows = list.slice((state.contestPage - 1) * perPage, state.contestPage * perPage);
  root.querySelector('#contest-results').innerHTML = `<p class="site-count" aria-live="polite">${list.length} cuộc thi</p>
    ${rows.length ? '<div class="site-list">' + rows.map(eventCard).join('') + '</div>' : empty('Không có cuộc thi phù hợp.')}
    ${total > 1 ? `<nav class="site-actions pager" aria-label="Phân trang">${Array.from({ length: total }, (_, i) => button('Trang ' + (i + 1), 'contest-page', i + 1, i + 1 === state.contestPage)).join('')}</nav>` : ''}`;
}
function eventPage(event) {
  const featured = event.slug === eventUrl.slice(3);
  const followed = activity().saved.includes(event.slug);
  const tabs = featured ? ['Overview', 'Rounds', 'Prizes', 'Organizers', 'Updates'] : ['Overview', 'Organizers'];
  const labels = { Overview: 'Tổng quan', Rounds: 'Vòng thi', Prizes: 'Giải thưởng', Organizers: 'Ban tổ chức', Updates: 'Cập nhật' };
  const content = {
    Overview: `<h2>Về cuộc thi</h2><p>${esc(event.summary)}</p>${featured ? `<p>Cuộc thi đã đóng đăng ký. Bạn vẫn có thể theo dõi thông báo, các vòng thi và trao đổi trong Pool.</p>` : ''}`,
    Rounds: `<h2>Lịch các vòng thi</h2><ol class="event-links">${rounds.map(r => `<li><strong>${r.name}</strong><small>${r.dates}</small></li>`).join('')}</ol>${anchor('Vòng thi trong Pool', href(poolPath, { tab: 'rounds' }))}`,
    Prizes: '<h2>Giải thưởng</h2><ul class="event-links"><li>Giải nhất · 2.000.000 đồng</li><li>Giải nhì · 1.000.000 đồng</li><li>Giải ba · 500.000 đồng</li><li>Chứng nhận tham gia dành cho các đội thi.</li></ul>',
    Organizers: `<h2>Ban tổ chức</h2><p>${esc(event.host)}</p>${featured ? `<a href="${briefUrl}" target="_blank" rel="noopener noreferrer">Đọc booklet ${draw('external-link')}</a>` : ''}`,
    Updates: `<h2>Cập nhật cuộc thi</h2><ul class="event-links">${announcements.map(item => `<li><a href="${href(poolPath, { tab: 'announcements' })}">${esc(item.title)}</a><small>${item.date}</small></li>`).join('')}</ul>`,
  };
  return `<main class="site-wrap site-main"><a class="site-back" href="${href('/')}">${draw('arrow-left')} Về danh sách cuộc thi</a>
    <header class="event-hero"><div class="site-mark ${event.color}">${event.mark}</div><div><div class="site-card-meta">${badge(event.status)} <span>${event.type}</span></div>
    <h1>${esc(event.title)}</h1><p>${esc(event.host)}</p></div></header>
    <nav class="site-tabs" aria-label="Thông tin cuộc thi">${tabs.map(tab => button(labels[tab], 'event-tab', tab, tab === state.eventTab)).join('')}</nav>
    <div class="site-main-grid"><section class="site-card detail-card">${content[state.eventTab]}</section>
    <aside class="site-card sidebar-card"><h2>${featured ? 'Đã đóng đăng ký' : 'Thông tin đăng ký'}</h2><dl class="site-facts"><dt>Địa điểm</dt><dd>${event.place}</dd>
    <dt>Lịch thi</dt><dd>${event.duration}</dd><dt>Đội</dt><dd>${event.team}</dd><dt>Đối tượng</dt><dd>${filterLabel[event.audience]}</dd></dl>
    <div class="site-actions">${featured ? anchor('Vào Pool', href(poolPath), true) : anchor('Tìm đồng đội', href('/people'), true)}
    ${member ? button(followed ? 'Bỏ lưu cuộc thi' : 'Lưu cuộc thi', 'save-event', event.slug) : anchor('Đăng nhập để lưu', login())}
    ${button('Sao chép liên kết', 'copy-link')}</div></aside></div></main>`;
}

const projectFilters = [['type', 'Loại dự án'], ['recruiting', 'Tuyển thành viên'], ['status', 'Trạng thái'], ['duration', 'Thời lượng']];
function projectCard(project) {
  const followed = activity().following.includes(project.id);
  return `<article class="site-card project-card"><div class="project-band ${project.color}">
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
  const own = read('site-projects', []).some(p => p.id === project.id);
  const comments = read('site-project-comments', {})[project.id] ?? [];
  const panels = {
    'Chi tiết': `<h2>Về dự án</h2><p>${esc(project.detail)}</p>${project.role ? '<h2>Vai trò</h2><p>' + esc(project.role) + '</p>' : ''}`,
    'Tiến độ': `<h2>Tiến độ dự án</h2><p>${statuses(project.status)} · ${esc(project.duration)}</p>`,
    'Nhóm': `<h2>Nhóm dự án</h2><p>${esc(project.host)} · ${project.members} thành viên</p>`,
  };
  return `<main class="site-wrap site-main"><a class="site-back" href="${href('/projects')}">${draw('arrow-left')} Về danh sách dự án</a>
    <header class="event-hero"><div class="site-mark ${project.color}">${esc(project.title.slice(0, 2).toUpperCase())}</div><div>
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
  const mine = read('site-projects', []);
  const choices = ['Cuộc thi', 'Dự án', 'Đề xuất'];
  const localEvents = contests.filter(c => saved.includes(c.slug));
  const related = allProjects().filter(p => following.includes(p.id) || applied.includes(p.id) || mine.some(own => own.id === p.id));
  const content = {
    'Cuộc thi': `<div class="site-card detail-card"><h2>Cuộc thi của tôi</h2><p>Studio Comet · Build Phase</p>${anchor('Mở My Team', href(poolPath, { tab: 'myTeam' }), true)}${anchor('Rà hồ sơ', href('/demo'))}</div>
      <h2 class="activity-heading">Đã lưu</h2><div class="site-list">${localEvents.map(eventCard).join('') || empty('Bạn chưa lưu cuộc thi nào.')}</div>`,
    'Dự án': `<div class="project-grid">${related.map(projectCard).join('') || empty('Bạn chưa tạo, theo dõi hoặc ứng tuyển dự án nào.')}</div>`,
    'Đề xuất': `<div class="site-list">${suggestions.map(item => `<article class="site-card detail-card"><h3>${esc(item.title)}</h3><p>${esc(item.link)}</p></article>`).join('') || empty('Bạn chưa đề xuất cuộc thi nào.')}</div>`,
  };
  return `<main class="site-wrap site-main">${heading('Hoạt động của tôi', 'Mở workspace của đội, xem cuộc thi đã lưu, dự án đã theo dõi và đề xuất local.')}
    <nav class="site-tabs" aria-label="Loại hoạt động">${choices.map(label => button(label, 'activity-tab', label, state.activityTab === label)).join('')}</nav>
    ${content[state.activityTab]}</main>`;
}

function localNext(next) {
  const fallback = '/your-activities?member=1';
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  const target = new URL(next, location.origin);
  if (target.origin !== location.origin || target.pathname.startsWith('/auth/')) return fallback;
  target.searchParams.set('member', '1');
  return target.pathname + target.search + target.hash;
}
function authPage(next = query.get('next')) {
  const mode = query.get('mode');
  const loginHref = mode => sitePath('/auth/login', { next: next ?? '/your-activities', ...(mode ? { mode } : {}) });
  const loginText = mode === 'create' ? 'Tạo phiên thành viên demo' : mode === 'recover' ? 'Khôi phục quyền truy cập' : 'Đăng nhập bản local';
  return `<main class="site-wrap site-main auth-main"><section class="site-card auth-card"><h1>${loginText}</h1>
    ${mode === 'recover' ? `<p>Bạn có thể mở lại phiên demo bất cứ lúc nào. Bản local dùng phiên mẫu nên không cần email đặt lại mật khẩu.</p>` : `<p>Dùng tài khoản mẫu Studio Comet để mở Hoạt động, tạo dự án và vào các mục dành cho thành viên Pool.</p>`}
    <div class="site-actions">${anchor('Tiếp tục với tài khoản demo', localNext(next), true)}${anchor('Xem với tư cách khách', '/')}</div>
    <div class="site-actions auth-small">${mode ? anchor('Về đăng nhập', loginHref()) : anchor('Tạo phiên demo', loginHref('create'))}
      ${mode !== 'recover' ? anchor('Quên mật khẩu?', loginHref('recover')) : ''}</div></section></main>`;
}

function welcome() {
  return `<main class="site-wrap site-main">${heading('Từ ý tưởng đến cuộc thi', 'Khám phá cơ hội dành cho sinh viên, tìm đồng đội và chuẩn bị cho ngày thi.')}
    <div class="site-actions">${anchor('Khám phá cuộc thi', href('/'), true)}${anchor('Tìm đồng đội', href('/people'))}</div>
    <div class="project-grid activity-heading"><article class="site-card detail-card"><h2>Khám phá</h2><p>Tìm hackathon, case competition và cuộc thi khởi nghiệp theo lĩnh vực.</p></article>
    <article class="site-card detail-card"><h2>Lập đội</h2><p>Đọc hồ sơ, ghép CV và liên hệ khi cả hai cùng quan tâm.</p></article>
    <article class="site-card detail-card"><h2>Theo dõi vòng thi</h2><p>Kiểm tra lịch, thông báo và hồ sơ nộp trong Pool.</p>${anchor('Vào Pool', href(poolPath))}</article></div>
    <section class="site-card detail-card activity-heading"><h2>Dành cho ban tổ chức</h2><p>Đề xuất cuộc thi trong danh bạ local.</p>${button('Đề xuất cuộc thi', 'suggest')}</section></main>`;
}
function community() {
  return `<main class="site-wrap site-main">${heading('Cộng đồng', 'Tìm người cùng thi hoặc trao đổi trong Pool HACK@HUSTLY.')}
    <div class="site-actions">${anchor('Tìm đồng đội', href('/people'), true)}${anchor('Mở Thảo luận', href(poolPath, { tab: 'discussion' }))}</div></main>`;
}
function missing() {
  return `<main class="site-wrap site-main">${heading('Không tìm thấy trang', 'Liên kết này chưa có nội dung trong bản local.')}${anchor('Về trang chủ', href('/'), true)}</main>`;
}

function render() {
  const event = contests.find(c => '/c/' + c.slug === path);
  const project = allProjects().find(p => projectRoute(p.id) === path || '/project/' + p.id === path);
  const renderPage = {
    '/': query.has('c') ? () => eventPage(contests.find(c => c.slug === query.get('c')) ?? contests[0]) : home,
    '/projects': projectsPage, '/create-project': projectsPage,
    '/auth/login': authPage, '/your-activities': activities, '/your-competition': activities, '/welcome': welcome, '/community': community,
  };
  const selected = event ? eventPage(event) : project ? projectPage(project) : (Object.hasOwn(renderPage, path) ? renderPage[path]() : missing());
  root.innerHTML = nav() + selected + footer();
  setupThemeControl(root.querySelector('#site-theme'));
  renderContestList();
  renderProjectList();
}

function openForm(title, fields, formName) {
  dialog.innerHTML = `<form class="site-dialog-form" data-form="${formName}"><header><h2 id="site-dialog-title">${title}</h2>
    <button type="button" class="site-btn" data-action="close-dialog" aria-label="Đóng">${draw('x')}</button></header>
    ${fields}<button class="site-btn primary" type="submit">Lưu trong bản demo</button></form>`;
  dialog.showModal();
}
function newProject() {
  openForm('Tạo dự án', '<label>Tên dự án<input name="title" required maxlength="100"></label><label>Mô tả<textarea name="detail" required maxlength="700" rows="4"></textarea></label>' +
    '<label>Loại dự án<select name="type"><option>Product</option><option>Community</option><option>Research</option><option>Custom</option></select></label>' +
    '<label>Thời lượng<select name="duration"><option>1–2 weeks</option><option>1–3 months</option><option>3+ months</option></select></label><label>Vai trò cần tuyển<input name="role" maxlength="90"></label>', 'project');
}
function say(message) { document.querySelector('.site-toast').textContent = message; }
function setActivity(key, value, remove = false) {
  const data = activity();
  data[key] = remove ? data[key].filter(entry => entry !== value) : [...new Set([...data[key], value])];
  save('site-activity', data);
}
function toggleActivity(key, value, added, removed) {
  const removing = activity()[key].includes(value);
  setActivity(key, value, removing);
  render();
  say(removing ? removed : added);
}

function updateResults(event) {
  if (event.target.closest('#contest-filters')) { state.contestPage = 1; renderContestList(); }
  if (event.target.closest('#project-filters')) renderProjectList();
}
document.addEventListener('input', updateResults);
document.addEventListener('reset', event => {
  if (event.target.id !== 'contest-filters') return;
  event.preventDefault();
  for (const control of event.target.querySelectorAll('input,select')) control.value = '';
  state.contestPage = 1;
  renderContestList();
});
document.addEventListener('click', async event => {
  const trigger = event.target.closest('button[data-action]');
  if (!trigger) return;
  const { action, value } = trigger.dataset;
  const actions = {
    'contest-page': () => { state.contestPage = Number(value); renderContestList(); },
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
    suggest: () => openForm('Đề xuất cuộc thi', '<label>Tên cuộc thi<input name="title" required maxlength="130"></label><label>Liên kết<input name="link" required type="url" maxlength="400" placeholder="https://"></label>', 'suggest'),
    'close-dialog': () => dialog.close(),
  };
  if (Object.hasOwn(actions, action)) await actions[action]();
  if (!trigger.isConnected && ['event-tab', 'activity-tab', 'project-tab', 'contest-page'].includes(action)) {
    [...root.querySelectorAll('button[data-action]')].find(option => option.dataset.action === action && option.dataset.value === value)?.focus();
  }
});
root.addEventListener('submit', event => {
  event.preventDefault();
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
dialog.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const fields = new FormData(form);
  const value = name => String(fields.get(name) ?? '').trim();
  if (form.dataset.form === 'project' && member) {
    const title = value('title'), detail = value('detail'), role = value('role');
    if (!title || !detail) return;
    const project = { id: crypto.randomUUID(), title, detail, role, type: value('type'), duration: value('duration'), color: 'green',
      recruiting: role ? 'Open' : 'Closed', status: 'Active', host: 'Studio Comet', members: 1 };
    save('site-projects', [project, ...read('site-projects', [])]);
    go(projectRoute(project.id));
  }
  if (form.dataset.form === 'suggest') {
    if (!value('title') || !/^https?:\/\//i.test(value('link'))) {
      form.elements.link.setCustomValidity('Nhập tên và liên kết bắt đầu bằng http hoặc https.');
      form.reportValidity();
      return;
    }
    setActivity('suggestions', { title: value('title'), link: value('link') });
    say('Đã lưu đề xuất trên trình duyệt.');
  }
  dialog.close();
});
dialog.addEventListener('input', event => event.target.setCustomValidity?.(''));
render();
if ((path === '/projects' && query.get('create') === '1') || path === '/create-project') {
  if (member) newProject();
  else location.replace(login('/projects?create=1'));
}
