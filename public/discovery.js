import { escape as esc, draw } from './ui.js';
import { poolPath, eventUrl } from './data.js';
import { fold } from './cv.js';
import { href, lang, member, profilePath, prefs, localProfile, ownedEvents, myProjects } from './session.js';

export const filterLabel = {
  Organization: 'Doanh nghiệp / Tổ chức', 'Student Organization': 'Tổ chức sinh viên', 'Technology & Engineering': 'Công nghệ & Kỹ thuật',
  'Business & Economics': 'Kinh doanh & Kinh tế', 'Science & Research': 'Khoa học & Nghiên cứu',
  'Policy, Law & Society': 'Chính sách & Xã hội', 'University Student': 'Sinh viên', 'High School Student': 'Học sinh', Professional: 'Người đi làm',
};
const statuses = { Upcoming: 'Sắp mở', Open: 'Đang mở', Ongoing: 'Đang diễn ra', Completed: 'Đã kết thúc' };
const label = value => lang(filterLabel[value] ?? statuses[value] ?? value, value);
const groups = [
  ['status', 'Trạng thái', 'Status'], ['type', 'Loại cuộc thi', 'Competition type'],
  ['category', 'Lĩnh vực', 'Categories'], ['hostType', 'Đơn vị tổ chức', 'Host type'], ['audience', 'Đối tượng', 'Open to'],
];
const query = new URLSearchParams(location.search);
const date = value => {
  const [y,m,d] = value.split('-');
  return prefs.date === 'month' ? [m,d,y].join('/') : [d,m,y].join('/');
};

export function art(item) {
  if (item.slug === 'FA7MN3EKwj') return '<div class="poster missing-poster">HT Test 1</div>';
  if (item.banner) return `<img class="poster" src="${esc(item.banner)}" alt="">`;
  return `<div aria-hidden="true" class="poster art-${esc(item.color)}"><strong>${esc(item.mark)}</strong></div>`;
}

function remaining(value, short=false) {
  const days = Math.ceil((Date.parse(value+'T23:59:59')-Date.now())/86400000)-1;
  if (days < 0) return '';
  if (!days) return lang('Hôm nay','Today');
  const months = Math.round(days/30.44);
  return lang('Còn '+(months>1 ? months+' tháng' : days+' ngày'), (months>1 ? months+' months' : days+'d')+(short ? ' left' : ' left to apply'));
}

export function eventCard(item) {
  const featured = item.slug === eventUrl.slice(3);
  const eventLink = href('/c/' + item.slug);
  return `<article class="site-card contest-card">${art(item)}<div class="contest-copy">
    <div class="contest-heading"><h3><a href="${eventLink}">${esc(item.title)}</a></h3><span class="phase phase-${esc(item.status)}">${esc(label(item.status))}</span></div>
    <p>${esc(item.host)}</p>
    <ul class="site-meta">${item.status==='Open' && remaining(item.closes) ? '<li class="until">'+remaining(item.closes)+'</li>' : ''}
      <li>${draw('globe')} ${esc(item.place)}</li><li>${draw('calendar-days')} ${esc(item.duration)}</li>${item.matching ? '<li>'+draw('users')+' '+esc(item.matching)+'</li>' : ''}</ul>
    <div class="contest-tags">${item.buddy ? '<span class="buddy">hustly buddy '+draw('info')+'</span>' : ''}<span>${esc(item.type)}</span>
      ${item.topic || !item.buddy ? '<span>'+esc(item.topic || label(item.category))+'</span>' : ''}
      ${item.more ? '<span class="more-tags">+'+esc(item.more)+'</span>' : '<span>'+esc(label(item.audience))+'</span>'}</div>
    ${featured ? `<div class="site-actions"><a class="read-link" href="${eventLink}">${lang('Xem sự kiện','Event page')}</a>
      <a class="read-link" href="${href(poolPath)}">${lang('Vào Pool','Open Pool')} ${draw('arrow-up-right')}</a></div>` : ''}
    </div><button type="button" class="card-opener" data-action="preview-event" data-value="${esc(item.slug)}" aria-label="Xem nhanh ${esc(item.title)}"></button></article>`;
}

function filters(items) {
  return groups.map(([key, vi, en]) => {
    const values = [...new Set(items.map(item => item[key]))];
    if (key === 'type') {
      const order = ['Hackathon','Case Competition','Pitch / Startup','Debate / MUN','Research / Paper'];
      values.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    }
    if (key === 'status') values.sort((a,b) => Object.keys(statuses).indexOf(a) - Object.keys(statuses).indexOf(b));
    const defaults = key === 'type' ? prefs.type : key === 'status' && prefs.openOnly ? 'Open' : '';
    const active = query.getAll(key);
    if (!active.length && defaults) active.push(defaults);
    return `<details open><summary>${lang(vi,en)}${draw('chevron-down')}</summary>${values.map(value =>
      `<label><input name="${key}" type="checkbox" value="${esc(value)}" ${active.includes(value) ? 'checked' : ''}>
        <span>${esc(label(value))}</span><small>${items.filter(item => item[key] === value).length}</small></label>`).join('')}</details>`;
  }).join('');
}

function rail(title, icon, list, deadline = false) {
  const link = item => `<a class="rail-entry ${deadline?'rail-deadline':''}" href="${href('/c/' + item.slug)}">${art(item)}
    <span><b>${esc(item.title)}</b><small>${deadline ? lang('Hạn đăng ký','Closes') + ' · ' + date(item.closes) : item.views ? esc(item.views)+lang(' lượt xem · ',' views  •  ')+esc(item.matching)+lang(' đang tìm đội',' in team matching') : esc(item.type)}</small></span>
    ${deadline && remaining(item.closes,true) ? '<em>'+remaining(item.closes,true)+'</em>':''}</a>`;
  return `<section class="site-card rail-block"><h2><span aria-hidden="true">${icon==='flame' ? '🔥':'⏰'}</span> ${title}</h2>${list.slice(0,4).map(link).join('')}
    ${list.length > 4 ? `<details><summary class="read-link">${lang('Xem thêm','See more')} ⟶</summary>${list.slice(4).map(link).join('')}</details>` : ''}</section>`;
}

function strength() {
  const p = localProfile();
  const fields = [p.name,p.birthday,p.gender,p.province,p.tribe,p.facebook || p.linkedin || p.instagram,p.university,
    p.bio,p.skills.length,p.projects.length + myProjects().length,p.competitions.length + ownedEvents().length,p.domain];
  const count = fields.filter(Boolean).length;
  return `<section class="site-card rail-block"><h2>${lang('Hồ sơ của bạn','Your profile')} <span>${Math.round(count*100/fields.length)}%</span></h2>
    <progress max="12" value="${count}"></progress><a class="read-link" href="${href(profilePath, {edit:1})}">${lang('Hoàn thiện hồ sơ','Complete profile')} ${draw('arrow-right')}</a>
    <a class="read-link" href="${href('/people')}#cv">${draw('file-text')} ${lang('Đọc CV bằng Gemini','Read CV with Gemini')}</a></section>`;
}

function sorting() {
  return `<select name="sort" aria-label="${lang('Sắp xếp','Sort by')}"><option value="default">${lang('Đề xuất','Recommended')}</option>
    <option value="deadline" ${prefs.sort==='deadline'?'selected':''}>${lang('Sắp hết hạn','Closing soon')}</option><option value="recent" ${prefs.sort==='recent'?'selected':''}>${lang('Mới nhất','Newest')}</option></select>`;
}

export function home(contests) {
  const deadlines = contests.filter(c => c.status === 'Open').sort((a,b) => a.closes.localeCompare(b.closes));
  const trending = [...contests].sort((a,b) => (b.trend || 0) - (a.trend || 0));
  const expanded = matchMedia('(min-width:981px)').matches;
  return `<main id="catalogue" class="site-wrap">
    <form id="contest-filters"><div class="search-row"><input name="search" type="search" value="${esc(query.get('q') ?? '')}"
        placeholder="${matchMedia('(max-width:500px)').matches ? lang('Tìm cuộc thi','Search competitions') : lang('Tìm cuộc thi theo tên hoặc từ khóa','Search by hackathon title or keyword')}" aria-label="${lang('Tìm cuộc thi','Search competitions')}">
      <button class="site-btn primary">${lang('Tìm kiếm','Search')}</button></div>
    <div class="filter-box ${expanded ? 'expanded':''}"><header><button class="filters-heading" type="button" data-action="filters" aria-expanded="${expanded}">${draw('sliders-horizontal')} ${lang('Bộ lọc','Filters')}</button>
      <button type="reset" class="read-link" aria-label="Xóa bộ lọc">${lang('Đặt lại','Clear all')}</button></header>
      <div class="filter-groups">${filters(contests)}
      <label>${lang('Sắp xếp','Sort by')}${sorting()}</label></div></div></form>
    <section class="results-column">
      <form class="suggest-event site-card"><span class="suggest-icon">${draw('search')}</span>
        <div><b>${lang('Chưa thấy cuộc thi bạn cần?', "Can't find your competition?")}</b>
        <small>${lang('Gửi tên hoặc liên kết để lưu đề xuất trên máy.',"Send us the link — we'll save your suggestion locally.")}</small></div>
        <div class="suggest-input"><input id="suggestion" aria-label="${lang('Tên hoặc liên kết cuộc thi','Competition link or name')}" placeholder="${lang('Dán liên kết hoặc tên cuộc thi','Paste a link or competition name')}" maxlength="400">
        <button class="site-btn primary" type="submit" data-action="suggest">${lang('Đề xuất','Submit')}</button></div></form>
      <header><div><h1 class="sr-only">${lang('Khám phá cuộc thi','Competitions')}</h1><p class="site-count" aria-live="polite" id="result-count"></p></div>
</header>
      <section id="contest-results" aria-label="Danh sách cuộc thi"></section>
    </section>
    <aside class="discovery-rail">${rail(lang('Đang được quan tâm','Trending Now'),'flame',trending)}
      ${rail(lang('Sắp hết hạn','Upcoming Deadlines'),'clock-3',deadlines,true)}${member ? strength() : ''}
      <a class="site-btn" href="${href('/people')}#match">${draw('users')} ${lang('Ghép CV','Match CVs')}</a></aside></main>`;
}

export function renderContestList(items, page) {
  const form = document.querySelector('#contest-filters');
  if (!form) return;
  const filter = new FormData(form);
  const search = fold(filter.get('search'));
  const list = items.filter(item => groups.every(([key]) => !filter.has(key) || filter.getAll(key).includes(item[key]))
    && fold([item.title, item.host, item.type, item.place, item.category, label(item.category)].join(' ')).includes(search));
  if (filter.get('sort') === 'deadline') list.sort((a,b) => a.closes.localeCompare(b.closes));
  if (filter.get('sort') === 'recent') list.sort((a,b) => (b.created || 0) - (a.created || 0) || b.closes.localeCompare(a.closes));
  const perPage = matchMedia('(min-width:981px)').matches ? 10 : 6;
  const total = Math.ceil(list.length / perPage);
  const index = Math.min(page, total || 1);
  const rows = list.slice((index - 1)*perPage, index*perPage);
  document.querySelector('#result-count').textContent = lang(list.length+' cuộc thi', list.length ? 'Showing '+((index-1)*perPage+1)+'–'+((index-1)*perPage+rows.length)+' of '+list.length+' competitions' : '0 competitions');
  form.querySelector('[type=reset]').hidden = filter.get('sort') === 'default' && !search && !groups.some(([key])=>filter.has(key));
  document.querySelector('#contest-results').innerHTML = (rows.length ? '<div class="site-list">' + rows.map(eventCard).join('') + '</div>' :
    `<p class="site-empty">${lang('Không có cuộc thi phù hợp.','No results found.')}</p>`) +
    (total > 1 ? `<nav class="site-actions pager" aria-label="Phân trang">${Array.from({length:total}, (_,i) =>
      `<button class="site-btn ${index === i+1 ? 'primary':''}" data-action="contest-page" aria-label="${lang('Trang','Page')} ${i+1}" data-value="${i+1}">${i+1}</button>`).join('')}</nav>` : '');
}
