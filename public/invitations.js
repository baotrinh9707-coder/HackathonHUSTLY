import { draw, escape as esc } from './ui.js';
import { localProfile, member } from './session.js';
import { formatDate } from './cv.js';
import { loadMail, postMail, memberTag, mailURL } from './mail-api.js';

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = '/invitations.css';
document.head.append(style);

const closeBtn = `<button type="button" class="ti-close" data-ti-close aria-label="Đóng">${draw('x')}</button>`;
const problem = error => error instanceof TypeError ? 'Chưa thể kết nối. Hãy thử lại.' : error.message;

function modal(id, label) {
  if (document.getElementById(id)) return;
  const dialog = document.createElement('dialog');
  dialog.id = id;
  dialog.className = 'ti-modal';
  dialog.setAttribute('aria-label', label);
  dialog.innerHTML = `${closeBtn}<p class="ti-state" role="status">Đang tải…</p>`;
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', e => {
    if (e.target.closest('[data-ti-close]')) dialog.close();
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

function fallback(dialog, message) {
  dialog.innerHTML = `${closeBtn}<p class="ti-state" role="alert">${esc(message)}</p>`;
  dialog.querySelector('button').focus();
}

export function avatarTint(p) {
  return [...(p.id || p.name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;
}

function avatar(p) {
  const words = p.name.trim().split(/\s+/);
  const initials = [words[0][0], words.length > 1 && words.at(-1)[0]].filter(Boolean).join('').toUpperCase();
  const image = /^data:image\/(?:jpeg|png|webp);base64,/.test(p.avatar);
  return `<span class="ti-avatar tint-${avatarTint(p)}" aria-hidden="true">${image ? `<img src="${esc(p.avatar)}" alt="">` : esc(initials)}</span>`;
}

// `target` is one profile id or a suggested squad. With `contest` ({ event, title, max }),
// invitations go to the captain's team for that contest, created on first use.
export async function openTeamInvite(target, contest = null) {
  const peerIds = [target].flat();
  if (!member) return location.assign(mailURL({ profile: peerIds[0] }));
  const dialog = modal('team-invite', 'Mời vào team');
  if (!dialog) return;
  try {
    const mail = await loadMail();
    if (!dialog.open) return;
    let peers = peerIds.map(id => mail.people.find(person => person.id === id)).filter(p => p?.available && !p.sample);
    if (!peers.length) return fallback(dialog, 'Không thể gửi lời mời cho hồ sơ này.');
    const teams = mail.groups.filter(g => !g.sample && g.captain === mail.me.id && (!contest || g.event === contest.event));
    const blocker = (g, p) => g.members.some(m => m.id === p.id) ? 'Đã là thành viên' :
      g.members.length >= g.max ? 'Đã đủ người' :
      mail.invitations.some(i => i.group === g.id && i.to === p.id && i.status === 'pending') ? 'Đang chờ trả lời' : '';
    // A team stays selectable while at least one person can still be invited.
    const reason = g => peers.every(p => blocker(g, p)) ? blocker(g, peers[0]) : '';
    const first = teams.find(g => !reason(g));
    const canCreate = contest ? !teams.length : !teams.some(g => g.draft);
    const pool = !contest || contest.event === 'hack';
    const createHint = pool ? 'Team có tối đa 3 người, gồm cả bạn. Team sẽ hiển thị trong Pool HACK@HUSTLY. Bạn vẫn cần đăng ký dự thi riêng.' :
      `Team cho ${contest.title}, tối đa ${contest.max} người gồm cả bạn. Nhóm chat được tạo ngay. Bạn vẫn cần đăng ký dự thi riêng.`;
    const suggested = contest ? ('Đội của ' + localProfile().name).slice(0, 100) : '';
    const choices = teams.map(g => {
      const blocked = reason(g);
      const detail = [g.eventTitle || 'Nhóm riêng tư', g.members.length + '/' + g.max + ' thành viên'].join(' · ');
      return `<label class="ti-option">
        <input type="radio" name="team" value="${esc(g.id)}" aria-label="${esc(g.name)}" ${blocked ? 'disabled' : first === g ? 'checked' : ''}>
        <span><strong>${esc(g.name)}</strong><small>${esc(detail)}</small>${blocked ? `<small>${blocked}</small>` : ''}</span>
      </label>`;
    }).join('');
    dialog.innerHTML = `<header><h2>Mời vào team</h2>${closeBtn}</header>
      <form>
        <div class="ti-content">
          ${peers.map(p => `<div class="ti-peer">${avatar(p)}<span><strong>${esc(p.name)}</strong><small>${esc(memberTag(p))}</small></span></div>`).join('')}
          <fieldset><legend>Chọn team của bạn</legend>${choices}
          ${canCreate ? `<label class="ti-option">
            <input type="radio" name="team" value="" aria-label="Tạo team mới" ${first ? '' : 'checked'}>
            <span><strong>Tạo team mới</strong><small>${esc(createHint)}</small></span>
          </label>
          <label class="ti-name">Tên team<input type="text" name="teamName" maxlength="100" placeholder="Nhập tên team" value="${esc(suggested)}" required></label>` : ''}
          </fieldset>
        </div>
        <footer><p role="alert">${!first && !canCreate ? 'Hiện chưa có team phù hợp để mời thành viên này.' : ''}</p>
          ${first || canCreate ? `<button class="ti-submit">${draw('send')} Gửi lời mời</button>` :
            `<a class="ti-submit" href="${esc(mailURL({ tab: 'invites', sent: 1 }))}">Xem lời mời đã gửi</a>`}
        </footer>
      </form>`;
    const form = dialog.querySelector('form');
    const submit = form.querySelector('button');
    const field = form.elements.teamName;
    const error = form.querySelector('[role=alert]');
    const selected = () => form.querySelector('input:checked');
    // Keep one request id per person, so a retry after a lost response never invites twice.
    let clientIds = {};
    let created;
    const sent = [];
    function sync() {
      if (!submit) return;
      const newTeam = !selected()?.value;
      if (field) {
        field.disabled = !newTeam;
        field.parentElement.hidden = !newTeam;
      }
      submit.disabled = newTeam && !field?.value.trim();
      error.textContent = '';
      clientIds = {};
    }
    form.oninput = sync;
    sync();
    (field && !field.disabled ? field : selected() || dialog.querySelector('a')).focus();
    form.onsubmit = async event => {
      event.preventDefault();
      if (!submit || submit.disabled) return;
      let group = selected().value || created;
      const chosen = teams.find(g => g.id === group);
      const name = chosen ? chosen.name : field.value.trim();
      for (const el of form.elements) el.disabled = true;
      submit.textContent = 'Đang gửi…';
      try {
        for (const p of peers.filter(p => !chosen || !blocker(chosen, p))) {
          const clientId = clientIds[p.id] ??= crypto.randomUUID();
          const snapshot = await postMail({
            action: 'inviteTeam', peer: p.id, clientId,
            ...(group ? { group } : { name, ...(contest ? { event: contest.event, eventTitle: contest.title, max: contest.max } : {}) }),
          });
          sent.push(p);
          group ||= created = snapshot.invitations.find(i => i.from === snapshot.me.id && i.to === p.id && i.status === 'pending'
            && i.event === (contest?.event ?? 'hack'))?.group;
          window.dispatchEvent(new CustomEvent('team-invite-change', { detail: { peerId: p.id, snapshot } }));
        }
        if (!dialog.open) return;
        dialog.innerHTML = `<div class="ti-success">
          ${draw('user-round-check')}<h2 role="status">Đã gửi lời mời</h2>
          <p>${esc(sent.map(p => p.name).join(', '))} sẽ vào nhóm chat của <strong>${esc(name)}</strong> khi đồng ý tham gia.</p>
          ${group ? `<a href="${esc(mailURL({ group }))}">Mở nhóm chat</a>` : ''}
          <button class="ti-submit" data-ti-close>Xong</button>
        </div>`;
        dialog.querySelector('button').focus();
      } catch (err) {
        // Keep those already invited out of the next attempt.
        peers = peers.filter(p => !sent.includes(p));
        form.querySelector('fieldset').disabled = false;
        for (const radio of form.querySelectorAll('input[type=radio]')) {
          const team = teams.find(g => g.id === radio.value);
          radio.disabled = Boolean(team && reason(team));
        }
        if (field) field.disabled = Boolean(group);
        // The team already exists after a partial send. Do not let a retry switch to another one.
        if (created) form.querySelector('fieldset').disabled = true;
        submit.disabled = false;
        submit.innerHTML = draw('send') + ' Gửi lời mời';
        error.textContent = (sent.length ? `Đã mời ${sent.map(p => p.name).join(', ')}. ` : '') + problem(err);
      }
    };
  } catch (error) {
    if (dialog.open) fallback(dialog, problem(error));
  }
}

const networks = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn']];
const socialIcons = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.8" r=".55"/>',
  facebook: '<path d="M14 21v-8h3l.5-3.5H14V8c0-1.5.4-2 2-2h2V3h-3c-3 0-5 1.6-5 5v1.5H7V13h3v8z"/>',
  linkedin: '<rect x="3" y="8.5" width="3.7" height="12.5" rx=".6"/><circle cx="4.9" cy="4.5" r="1.9"/><path d="M10 21V8.5h3.5v1.7c1-1.4 2.3-2 3.8-2 2.5 0 4 1.6 4 5V21h-3.6v-7c0-2.6-4-2.6-4 0v7z"/>',
};
const tribes = { Ocea: 'ocean', Ferno: 'fire', Jade: 'jade', Aura: 'aura' };

// The Pool and inbox use the same public fields, with the inbox keeping its local navigation.
export function publicProfile(p, { own = false, inbox = false, portrait = avatar(p), back = false, pending = false } = {}) {
  const unique = list => [...new Set(list.filter(Boolean))];
  const cv = p.cv || {};
  const role = p.headline !== p.domain && p.headline !== p.university ? p.headline : '';
  const domains = unique((p.domain || '').split(/[,;|]/).map(value => value.trim()));
  const social = networks.filter(([key]) => /^https?:\/\//i.test(p[key])).map(([key, label]) =>
    `<a href="${esc(p[key])}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round">${socialIcons[key]}</svg>
    </a>`).join('');
  const facts = [
    ['map-pin', 'Tỉnh thành', p.province], ['briefcase-business', 'Chuyên ngành', domains[0]],
    ['cake', 'Tuổi', Number.isInteger(p.age) ? p.age + ' tuổi' : ''],
  ].filter(([, , value]) => value).map(([icon, label, value]) =>
    `<div title="${label}">${draw(icon)}<dt class="sr-only">${label}</dt><dd>${esc(value)}</dd></div>`).join('');
  const chips = (title, list) => list.length ? `<h3>${title}</h3>
    <ul class="pp-chips">${list.map(skill => `<li>${esc(skill)}</li>`).join('')}</ul>` : '';
  const items = (title, icon, entries) => !entries?.length ? '' : `<h3>${title}</h3>
    <ul class="pp-entries">${entries.map(item => {
      const dates = [formatDate(item.start), item.ongoing ? 'Hiện tại' : formatDate(item.end)].filter(Boolean).join(' – ');
      const meta = [item.role, item.award, dates].filter(Boolean).join(' · ');
      return `<li>${draw(icon)}<div><strong>${esc(item.title)}</strong>${meta ? `<small>${esc(meta)}</small>` : ''}
        ${item.detail ? `<p>${esc(item.detail)}</p>` : ''}</div></li>`;
    }).join('')}</ul>`;
  const bio = unique([p.bio, cv.summary]);
  const detail = (bio.length ? `<h3>Giới thiệu</h3>${bio.map(text => `<p>${esc(text)}</p>`).join('')}` : '') +
    chips('Lĩnh vực quan tâm', unique([...(domains.length > 1 ? domains : []), ...(cv.interests || [])])) +
    chips('Kỹ năng', unique([...(p.skills || []), ...(cv.skills || [])])) +
    items('Dự án', 'folder-kanban', p.projects) + items('Cuộc thi', 'trophy', p.competitions) +
    items('Kinh nghiệm', 'briefcase-business', cv.experience);
  const action = inbox ? `<button class="pp-chat" data-action="chat" data-value="${esc(p.id)}">${draw('message-circle')} Nhắn tin</button>` :
    `<a class="pp-chat" href="${esc(mailURL({ peer: p.id }))}">${draw('message-circle')} Nhắn tin</a>`;
  return `<div class="pp-wrap pp-${tribes[p.tribe] || 'aura'}">
    <div class="pp-tools">
      ${back ? `<button data-action="picker" aria-label="Quay lại tìm kiếm">${draw('arrow-left')}</button>` : ''}
      ${social}
      ${inbox ? `<button data-action="close" aria-label="Đóng">${draw('x')}</button>` : closeBtn}
    </div>
    <article tabindex="0">
      <div class="pp-banner"></div>
      <div class="pp-content">
        <header>
          <div class="pp-ring">${portrait}</div>
          <div class="pp-title"><h2 id="${inbox ? 'popup-title' : 'public-person-title'}">${esc(p.name)}</h2>
            ${p.tribe ? `<span class="pp-tribe">${draw('sparkles')} ${esc(p.tribe)}</span>` : ''}
            ${p.sample ? '<span class="pp-tribe">Hồ sơ mẫu</span>' : ''}</div>
          ${p.university ? `<p>${draw('graduation-cap')} ${esc(p.university)}</p>` : ''}
          ${role ? `<p>${esc(role)}</p>` : ''}
          ${p.sample ? '' : `<small>${esc(memberTag(p))}</small>`}
        </header>
        ${facts ? `<dl class="pp-facts">${facts}</dl>` : ''}
        ${detail || '<p class="pp-empty">Thành viên chưa chia sẻ thêm thông tin công khai.</p>'}
      </div>
    </article>
    ${own ? '' : `<div class="pp-actions">
      ${p.sample ? '' : `<button class="pp-invite" ${inbox ? `data-action="invite" data-value="${esc(p.id)}"` : 'data-ti-invite'}>
        ${draw(pending ? 'clock' : 'user-round-plus')} ${pending ? 'Đã gửi lời mời' : 'Mời vào team'}</button>`}
      ${action}
    </div>`}
  </div>`;
}

export async function openPublicProfile(peerId) {
  if (!member) return location.assign(mailURL({ profile: peerId }));
  const dialog = modal('public-person', 'Hồ sơ công khai');
  if (!dialog) return;
  try {
    const mail = await loadMail();
    if (!dialog.open) return;
    const own = mail.me.id === peerId;
    const p = own ? mail.me : mail.people.find(person => person.id === peerId);
    if (!p?.available) return fallback(dialog, 'Hồ sơ này hiện không khả dụng.');
    const pending = mail.invitations.some(i => i.to === p.id && i.status === 'pending');
    dialog.innerHTML = publicProfile(p, { own, pending });
    const invite = dialog.querySelector('[data-ti-invite]');
    if (invite) {
      invite.onclick = () => openTeamInvite(peerId);
      const sent = e => {
        if (e.detail.peerId === peerId) invite.innerHTML = draw('clock') + ' Đã gửi lời mời';
      };
      window.addEventListener('team-invite-change', sent);
      dialog.addEventListener('close', () => window.removeEventListener('team-invite-change', sent), { once: true });
    }
    dialog.querySelector('[data-ti-close]').focus();
  } catch (error) {
    if (dialog.open) fallback(dialog, problem(error));
  }
}
