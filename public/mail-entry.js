import { draw, escape as esc, linkify, read } from './ui.js';
import { member, scoped } from './session.js';
import { loadBadge, loadMail, localPeer, mailURL, postMail } from './mail-api.js';
import { openTeamInvite } from './invitations.js';

// The Pool has its own language switch. Use the language of the rendered page.
const t = (vi, en) => document.documentElement.lang === 'en' ? en : vi;
const badgeText = count => count > 99 ? '99+' : String(count);

export function inboxLink(style) {
  const label = t('Tin nhắn', 'Messages');
  return `<a class="inbox-link ${style}" href="${esc(mailURL())}" aria-label="${label}" title="${label}">
    ${draw('message-circle-more')}<small class="inbox-count" hidden></small></a>`;
}

export function messageLink(peer, name = '') {
  const label = t('Nhắn tin', 'Message');
  return `<a class="message-link" href="${esc(mailURL({ peer }))}" ${name ? `aria-label="${label} ${esc(name)}"` : ''}>
    ${draw('message-circle-more')} ${label}</a>`;
}

export function inviteButton(peer) {
  if (!member) return '';
  return `<button type="button" class="team-invite" data-team-invite="${esc(peer)}" aria-haspopup="dialog">
    ${draw('user-round-plus')} ${t('Mời vào team', 'Invite to team')}</button>`;
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-team-invite]');
  if (!member || !button || button.disabled) return;
  const peer = button.dataset.teamInvite;
  button.disabled = true;
  try {
    const id = peer.startsWith('local-') ? await localPeer(peer.slice(6)) : peer;
    button.dataset.teamInvite = id;
    button.disabled = false;
    await openTeamInvite(id);
  } catch (error) {
    const status = document.querySelector('.site-toast, #page-alert, #notifications');
    if (status) status.textContent = error.message;
  } finally { button.disabled = false; }
});

export function invitesLink() {
  if (!member) return '';
  return `<a class="invites-link" href="${esc(mailURL({ tab: 'invites' }))}">${draw('user-round-plus')} ${t('Lời mời vào team', 'Team invitations')}</a>`;
}

export function joinedTeams(pool = false) {
  if (!member) return '';
  return `<section class="joined-teams" ${pool ? 'data-hack' : ''} hidden>
    <h2>${t('Team của tôi', 'My teams')}</h2><div></div></section>`;
}

function updateJoinedTeams(snapshot) {
  const section = document.querySelector('.joined-teams');
  if (!section) return;
  // A registered captain already sees the team on the contest card below.
  const registered = read(scoped('registrations'), {});
  const pending = g => g.draft || (g.captain === snapshot.me.id && !registered[g.event]);
  const teams = snapshot.groups.filter(g => !g.sample && g.event && (pending(g) || g.captain !== snapshot.me.id)
    && (!section.hasAttribute('data-hack') || g.event === 'hack'));
  section.hidden = !teams.length;
  const list = section.querySelector('div');
  const html = teams.map(g => `<a class="team-chat-link" href="${esc(mailURL({ group:g.id }))}">
    ${draw('users-round')}<span>${esc(g.name)}
      <small>${esc(g.eventTitle)} · ${g.members.length}/${g.max}${pending(g) ? t(' · Chưa đăng ký', ' · Not registered') : ''}</small></span>
    <strong>${draw('messages-square')} ${t('Chat nhóm', 'Team chat')}</strong></a>`).join('');
  if (list.innerHTML !== html) list.innerHTML = html;
}

export function teamChatLink(team, name = '') {
  if (!member) return '';
  return `<a class="team-chat-link" href="${esc(mailURL({ team }))}">${draw('messages-square')}
    <span>${t('Chat nhóm', 'Team chat')}${name ? `<small>${esc(name)}</small>` : ''}</span>
    ${draw('arrow-up-right')}</a>`;
}

export function noticeLink(compose, style = 'site-btn') {
  const label = compose ? t('Đăng thông báo', 'Post announcement') : t('Thông báo từ ban tổ chức', 'Organizer announcements');
  const url = mailURL(compose ? { compose } : { tab: 'notices' });
  return `<a class="notice-link ${style}" href="${esc(url)}">${draw(compose ? 'square-pen' : 'megaphone')} ${label}</a>`;
}

export function noticeFeed(eventId, canPost) {
  if (!member) return '';
  return `<section class="official-feed" data-event="${esc(eventId)}">
    <div class="official-heading">
      <a href="${esc(mailURL({ tab: 'notices' }))}"><span>${draw('megaphone')}</span>${t('Từ ban tổ chức', 'From the organizers')} ${draw('arrow-up-right')}</a>
      ${canPost ? noticeLink(eventId, 'official-post') : ''}
    </div>
    <div class="official-list"></div>
    <div class="official-state" aria-live="polite">${t('Đang tải thông báo…', 'Loading announcements…')}</div>
  </section>`;
}

function updateCount(count) {
  const inbox = document.querySelector('.inbox-link');
  if (!inbox) return;
  const badge = inbox.querySelector('.inbox-count');
  badge.hidden = count === 0;
  badge.textContent = badgeText(count);
  const description = count ? t(`${count} chưa đọc`, `${count} unread`) : '';
  inbox.setAttribute('aria-description', description);
  inbox.title = [inbox.getAttribute('aria-label'), description].filter(Boolean).join(' · ');
}

function noticeItem(notice) {
  const item = document.createElement('details');
  const date = new Date(notice.at);
  item.dataset.id = notice.id;
  item.innerHTML = `<summary>
    <span><time datetime="${date.toISOString()}">${date.toLocaleString(t('vi-VN', 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' })}</time>
      <small>${t('Chưa đọc', 'Unread')}</small></span>
    <strong>${esc(notice.title)}</strong>${draw('chevron-down')}</summary>
    <div class="official-body">${linkify(notice.text)}</div>`;
  item.ontoggle = async () => {
    if (!item.open || item.querySelector('small').hidden) return;
    try {
      accept(await postMail({ action: 'readNotices', ids: [notice.id] }));
    } catch {
      const feed = item.closest('.official-feed');
      if (feed) feed.querySelector('.official-state').textContent = t('Chưa thể đánh dấu đã đọc.', 'Could not mark this as read.');
    }
  };
  return item;
}

let unread = 0;
let notices;
function updateFeed(feed) {
  if (!feed || !notices) return;
  const list = feed.querySelector('.official-list');
  const current = new Map([...list.children].map(item => [item.dataset.id, item]));
  const posts = notices.filter(item => item.event === feed.dataset.event && !item.sample);
  // Keep open posts, keyboard focus and the reader's text selection on refresh.
  for (const [index, post] of posts.entries()) {
    const item = current.get(post.id) || noticeItem(post);
    if (list.children[index] !== item) list.insertBefore(item, list.children[index] || null);
    item.querySelector('small').hidden = !post.unread;
    current.delete(post.id);
  }
  for (const item of current.values()) item.remove();
  const state = feed.querySelector('.official-state');
  const text = posts.length ? '' : t('Chưa có thông báo mới từ ban tổ chức.', 'No new posts from the organizers.');
  if (state.textContent !== text) state.textContent = text;
}

function accept(snapshot) {
  unread = snapshot.unread;
  updateCount(unread);
  if (Array.isArray(snapshot.notices)) {
    notices = snapshot.notices;
    updateFeed(document.querySelector('.official-feed'));
    updateJoinedTeams(snapshot);
    window.dispatchEvent(new CustomEvent('mail-updated', { detail: snapshot }));
  }
}

let polling = false;
let busy = false;
const needsMail = () => document.querySelector('.official-feed, .joined-teams, [data-pool-live], .squad-builder');
async function refresh() {
  if (busy || document.hidden) return;
  busy = true;
  const full = needsMail();
  try {
    accept(await (full ? loadMail() : loadBadge()));
  } catch {
    const state = document.querySelector('.official-state, [data-pool-live]');
    if (state) {
      const message = state.hasAttribute('data-pool-live') ? t('Không tải được team.', 'Could not load teams.') : t('Không tải được thông báo.', 'Could not load announcements.');
      state.innerHTML = `${message} <button type="button">${t('Thử lại', 'Retry')}</button>`;
      state.querySelector('button').onclick = refresh;
    }
  } finally {
    busy = false;
    // The user may have opened the announcements tab during a badge request.
    if (!full && needsMail()) refresh();
  }
}

// Called after each page render. Only one polling loop runs per document.
export function mountMail() {
  if (!member) return;
  updateCount(unread);
  const feed = document.querySelector('.official-feed');
  updateFeed(feed);
  if (!polling || needsMail()) refresh();
  if (polling) return;
  polling = true;
  window.addEventListener('team-invite-change', ({detail}) => {
    accept(detail.snapshot);
    for (const button of document.querySelectorAll('[data-team-invite]')) {
      if (button.dataset.teamInvite === detail.peerId) button.innerHTML = draw('check') + ' ' + t('Đã gửi lời mời', 'Invitation sent');
    }
  });
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  setInterval(refresh, 12000);
}
