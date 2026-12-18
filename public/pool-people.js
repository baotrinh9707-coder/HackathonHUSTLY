import { draw, escape as esc } from './ui.js';
import { fold } from './cv.js';
import { member, href, profilePath } from './session.js';
import { loadMail, mailURL, memberTag } from './mail-api.js';
import { openPublicProfile } from './invitations.js';
import { invitesLink } from './mail-entry.js';

const t = (vi, en) => document.documentElement.lang === 'en' ? en : vi;
const closeButton = () => `<button type="button" class="pool-close" data-pool-close aria-label="${t('Đóng', 'Close')}">${draw('x')}</button>`;
let snapshot;

export function directoryButton() {
  if (!member) return '';
  return `<button type="button" data-pool-directory aria-haspopup="dialog">${draw('users-round')} ${t('Người tham gia', 'Participants')}</button>`;
}

export function liveTeams() {
  if (!member) return '';
  return `<section class="pool-recruit">
    <header><h2>${t('Team đang lập', 'Teams forming')}</h2>${invitesLink()}</header>
    <div data-pool-live>${t('Đang tải team…', 'Loading teams…')}</div>
  </section>`;
}

function portrait(person) {
  const words = person.name.trim().split(/\s+/);
  const initials = (words[0][0] || '?') + (words.length > 1 ? words.at(-1)[0] : '');
  const avatar = person.avatar?.startsWith('data:image/jpeg;base64,')
    ? `<img src="${esc(person.avatar)}" alt="">` : esc(initials.toUpperCase());
  return `<span class="pool-portrait" aria-hidden="true" data-tribe="${esc(person.tribe)}">${avatar}</span>`;
}

const lookup = id => id === snapshot.me.id ? snapshot.me : snapshot.people.find(p => p.id === id);
const skills = person => [...new Set([...(person.skills || []), ...(person.cv?.skills || [])])];
const chips = items => items.length ? `<span class="pool-skillset">${items.map(item => `<span>${esc(item)}</span>`).join('')}</span>` : '';
const noResults = () => `<p>${t('Không tìm thấy kết quả phù hợp.', 'No matching results.')}</p>`;

function personCard(person, team) {
  const captain = team?.captain === person.id;
  const mine = person.id === snapshot.me.id;
  const secondary = [person.university, person.domain || person.headline].filter(Boolean).join(' · ');
  const text = `${portrait(person)}<span class="pool-account"><strong>${esc(person.name)}</strong>
    ${captain ? `<span class="pool-lead">${draw('crown')} ${t('Đội trưởng', 'Captain')}</span>` : ''}
    <small>${esc(memberTag(person))}${secondary ? ' · ' + esc(secondary) : ''}</small>
    ${team ? '' : chips(skills(person).slice(0, 3))}</span>${draw('chevron-right')}`;
  if (mine) return `<a class="pool-account-row" href="${esc(href(profilePath))}">${text}</a>`;
  return `<button class="pool-account-row" type="button" data-pool-person="${esc(person.id)}" aria-haspopup="dialog">${text}</button>`;
}

function teamCard(team) {
  const captain = lookup(team.captain);
  const name = captain?.name || team.members[0]?.name || '';
  return `<button type="button" data-pool-team="${esc(team.id)}" aria-haspopup="dialog">
    ${portrait(captain || {name})}<span><strong>${esc(team.name)}</strong>
      <small>${draw('crown')} ${esc(name)}</small></span>
    <span class="team-capacity">${team.members.length}/${team.max}</span>${draw('chevron-right')}</button>`;
}

function dialog(id, label) {
  const element = document.createElement('dialog');
  element.id = id;
  element.className = 'pool-sheet';
  element.setAttribute('aria-label', label);
  element.onclose = () => element.remove();
  element.onclick = event => {
    if (event.target.closest('[data-pool-close]')) element.close();
    if (event.target === element) {
      const rect = element.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) element.close();
    }
  };
  document.body.append(element);
  return element;
}

function teamDetails(id) {
  const team = snapshot.poolTeams.find(item => item.id === id);
  if (!team) return;
  const captain = lookup(team.captain);
  const members = team.members.map(m => lookup(m.id) || m);
  const skillset = [...new Set(members.flatMap(skills))];
  const own = snapshot.groups.some(g => g.id === id);
  const sheet = dialog('pool-team', team.name);
  const fields = [[t('Trường', 'University'), captain?.university], [t('Chuyên ngành','Domain'), captain?.domain]];
  const socials = ['Instagram', 'Facebook', 'LinkedIn'].filter(name => /^https?:\/\//i.test(captain?.[name.toLowerCase()]));
  const showCaptain = captain?.available && captain.id !== snapshot.me.id;
  sheet.innerHTML = `<div class="pool-team-hero">
      ${closeButton()}${showCaptain ? `<button type="button" data-pool-person="${esc(captain.id)}" aria-label="${esc(captain.name)}">${portrait(captain)}</button>` : portrait(captain || members[0])}
    </div><div class="pool-team-summary">
      <h2>${esc(team.name)}</h2><p>${esc(team.eventTitle)} · ${t('Chưa đăng ký', 'Not registered')}</p>
      <h3>${t('Đội trưởng', 'Captain')} · ${esc(captain?.name || team.members[0]?.name)}</h3>
      <dl>${fields.filter(([,value]) => value).map(([label,value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      ${socials.map(name => `<a class="pool-social" target="_blank" rel="noreferrer" href="${esc(captain[name.toLowerCase()])}">${name} ${draw('arrow-up-right')}</a>`).join('')}
      ${skillset.length ? `<h3>${t('Kỹ năng của đội', 'Team skills')}</h3>${chips(skillset)}` : ''}
      <h3>${t('Thành viên', 'Members')} <span>${members.length}/${team.max}</span></h3>
      ${members.map(person => person.id && person.available ? personCard(person, team) : `<p>${esc(person.name)}</p>`).join('')}
    </div><footer>
      ${own ? `<a class="team-chat-link" href="${esc(mailURL({group:id}))}">${draw('messages-square')} ${t('Chat nhóm', 'Team chat')}</a>` : ''}
      ${showCaptain ? `<button type="button" data-pool-person="${esc(captain.id)}">${draw('user-round')} ${t('Hồ sơ đội trưởng', 'Captain profile')} ${draw('arrow-up-right')}</button>` : directoryButton()}
    </footer>`;
  sheet.showModal();
}

async function directory(showTeams) {
  const title = t('Người tham gia', 'Participants');
  const sheet = dialog('pool-directory', title);
  sheet.innerHTML = `<header><h2>${title}</h2>${closeButton()}</header>
    <div class="pool-switch">
      <button type="button" data-list="people">${draw('user-round')} ${t('Thành viên', 'People')}</button>
      <button type="button" data-list="teams">${draw('users-round')} ${t('Các team', 'Teams')}</button>
    </div>
    <label class="pool-search">${draw('search')}<input type="search" autocomplete="off" autofocus></label>
    <div class="pool-search-results"></div><footer>${invitesLink()}</footer>`;
  const input = sheet.querySelector('input');
  const results = sheet.querySelector('.pool-search-results');
  function search() {
    if (!snapshot) return;
    const term = fold(input.value);
    if (showTeams) {
      const teams = snapshot.poolTeams.filter(team => fold([team.name, ...team.members.map(m => m.name)].join(' ')).includes(term));
      results.innerHTML = teams.map(teamCard).join('') || noResults();
    } else {
      const people = snapshot.people.filter(p => p.available && !p.sample);
      const matches = people.filter(p => fold([p.name, memberTag(p), p.university, p.domain, p.headline, ...skills(p)].join(' ')).includes(term));
      results.innerHTML = !people.length ? `<p>${t('Chưa có thành viên khác. Đồng đội cần đăng nhập vào cùng máy chủ demo.', 'No other members yet. Ask your teammates to sign in to this demo server.')}</p>`
        : matches.map(p => personCard(p)).join('') || noResults();
    }
    results.scrollTop = 0;
  }
  function change(teams) {
    showTeams = teams;
    input.value = '';
    input.setAttribute('aria-label', teams ? t('Tìm team', 'Find a team') : t('Tìm người tham gia', 'Find a participant'));
    input.placeholder = teams ? t('Tên team hoặc thành viên', 'Team or member name') : t('Tên, mã tài khoản, kỹ năng…', 'Name, account ID, skills…');
    for (const button of sheet.querySelectorAll('[data-list]')) {
      button.setAttribute('aria-pressed', String((button.dataset.list === 'teams') === teams));
      button.onclick = () => change(button.dataset.list === 'teams');
    }
    search();
    input.focus();
  }
  async function load() {
    results.textContent = t('Đang tải…','Loading…');
    try {
      snapshot = await loadMail();
      if (sheet.open) search();
    } catch (error) {
      results.innerHTML = `<p>${esc(error.message)}</p><button type="button" class="pill">${t('Thử lại', 'Retry')}</button>`;
      results.querySelector('button').onclick = load;
    }
  }
  input.oninput = search;
  change(showTeams);
  sheet.showModal();
  await load();
}

function renderLiveTeams(data) {
  snapshot = data;
  const live = document.querySelector('[data-pool-live]');
  if (live) {
    const mine = new Set(data.groups.map(g => g.id));
    const teams = [...data.poolTeams].reverse().sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)));
    const markup = teams.length ? `<div class="pool-team-grid">${teams.slice(0, 3).map(teamCard).join('')}</div>
      ${teams.length > 3 ? `<button type="button" data-see-teams>${t('Xem tất cả', 'View all')} (${teams.length}) ${draw('chevron-right')}</button>` : ''}`
      : `<div class="pool-team-empty">${draw('users-round')}<span>${t('Mở hồ sơ một thành viên và chọn “Mời vào team” để lập đội.', 'Open a participant profile and choose Invite to team to get started.')}</span>
        <button data-find-members>${t('Tìm thành viên', 'Find members')} ${draw('arrow-up-right')}</button></div>`;
    if (live.innerHTML !== markup) live.innerHTML = markup;
  }
}

if (member) {
  window.addEventListener('mail-updated', event => renderLiveTeams(event.detail));
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-pool-directory], [data-see-teams], [data-pool-team], [data-pool-person], [data-find-members]');
    if (!target) return;
    if (target.dataset.poolPerson) return openPublicProfile(target.dataset.poolPerson);
    if (target.dataset.poolTeam) return teamDetails(target.dataset.poolTeam);
    if (document.querySelector('#pool-directory[open]')) {
      document.querySelector('#pool-team[open]')?.close();
      document.querySelector('#pool-directory [data-list=people]').click();
    } else directory(target.hasAttribute('data-see-teams'));
  });
}
