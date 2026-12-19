import { randomUUID } from 'node:crypto';

// Each local registration is unique to a captain + contest. A team name or
// display name is never used to look up the room or authorize a member.
const teamFor = (mail, captain, event) => mail.groups.find(g => g.captain === captain && g.event === event);
const validMax = n => Number.isInteger(n) && n >= 1 && n <= 50;
const capacity = g => g.draft || g.event === 'studio' ? 3 : g.max ?? 50;
const validKey = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
const validLabel = value => typeof value === 'string' && value.trim() && value.trim().length <= 255;

function setRoster(group, me, members) {
  group.version = (group.version ?? 0) + 1;
  group.members = [{ id: me.id, name: me.name }, ...members];
  // Keep read cursors only for current members. A newly linked account
  // (including a rejoin) can see messages sent from this point onward.
  const offset = group.messages.length;
  group.cursors = Object.fromEntries(group.members.filter(m => m.id).map(({ id }) =>
    [id, group.cursors?.[id] ?? { start: offset, read: offset }]));
}

function createTeam(mail, me, event, eventTitle, name, members, clientId) {
  const group = {
    id: randomUUID(), captain: me.id, event, eventTitle, name, clientId,
    messages: [], at: Date.now(),
  };
  setRoster(group, me, members);
  mail.groups.push(group);
  return group;
}

export function ensureTeams(mail, me, legacy) {
  mail.groups ??= [];
  let changed = false;
  if (!teamFor(mail, me.id, 'studio')) {
    createTeam(mail, me, 'studio', 'HACK@HUSTLY', 'Studio Comet', [
      { id: null, name: 'An Sample', sample: true }, { id: null, name: 'Linh Sample', sample: true },
    ]);
    changed = true;
  }
  // Older local applications have names only. Never infer an account from
  // those names, nor let a stale browser tab overwrite a newer team roster.
  if (Array.isArray(legacy)) for (const item of legacy) {
    if (!validKey(item?.event) || !validLabel(item.name) || ['hack', 'studio'].includes(item.event)) continue;
    const existing = teamFor(mail, me.id, item.event);
    if (existing || item.groupId) {
      // Older rooms predate maximum sizes. Restore only the limit for this
      // captain's existing room and never recreate access after cookie loss.
      if (existing && existing.id === item.groupId && existing.max == null && validMax(item.max)) {
        existing.max = item.max;
        settleInvites(existing);
        changed = true;
      }
      continue;
    }
    const members = Array.isArray(item.people)
      ? item.people.slice(1, 50).filter(validLabel).map(name => ({ id: null, name: name.trim() })) : [];
    const group = createTeam(mail, me, item.event, validLabel(item.title) ? item.title.trim() : '', item.name.trim(), members);
    if (validMax(item.max)) group.max = item.max;
    changed = true;
  }
  return changed;
}

export function teamInbox(mail, id, badgeOnly, people) {
  const groups = [];
  const poolTeams = [];
  const invitations = [];
  let unread = 0;
  for (const group of mail.groups ?? []) {
    const details = {
      id: group.id, captain: group.captain, name: group.name, event: group.event, eventTitle: group.eventTitle,
      max: capacity(group), version: group.version ?? 0, draft: !!group.draft,
    };
    for (const invite of group.invites ?? []) {
      if (id !== group.captain && id !== invite.to) continue;
      if (invite.to === id && invite.status === 'pending') unread++;
      if (!badgeOnly) invitations.push({
        id: invite.id, from: group.captain, to: invite.to, status: invite.status, at: invite.at,
        group: group.id, name: group.name, event: group.event, eventTitle: group.eventTitle,
        max: details.max, size: group.members.length,
      });
    }
    if (!badgeOnly && group.draft) {
      // A recruiting team's public card never includes the chat, invitations or cursors.
      poolTeams.push({ ...details, members: group.members.map(m => ({
        id: m.id, name: people.get(m.id)?.name || 'Thành viên',
      })) });
    }
    const cursor = group.cursors[id];
    if (!cursor) continue;
    let count = 0;
    for (let i = cursor.read; i < group.messages.length; i++) {
      if (group.messages[i].from !== id) count++;
    }
    unread += count;
    if (badgeOnly) continue;
    const members = group.members.map(m => m.id
      ? { id: m.id, name: people.get(m.id)?.name || 'Thành viên' } : { ...m });
    const messages = group.messages.slice(cursor.start).map(({ id, from, at, text }) =>
      ({ id, from, at, text, name: people.get(from)?.name || 'Thành viên cũ' }));
    groups.push({
      ...details,
      sample: group.event === 'studio', members, messages, unread: count, at: group.at,
    });
  }
  return { groups: groups.sort((a, b) => b.at - a.at), poolTeams, invitations: invitations.sort((a,b) => b.at - a.at), unread };
}

function settleInvites(group) {
  for (const invite of group.invites ?? []) {
    if (invite.status === 'accepted' && !group.cursors[invite.to]) invite.status = 'cancelled';
    if (invite.status === 'pending' && group.members.length >= capacity(group)) invite.status = 'full';
  }
}

export function inviteTeam(mail, me, body, people, fail) {
  const { peer, clientId, group: target } = body;
  const person = people.get(peer);
  if (!person?.available || person.sample || peer === me.id || !validKey(clientId)) {
    fail(400, 'Hãy chọn một tài khoản khác đang hoạt động.');
  }
  if (mail.groups.some(g => g.captain === me.id && g.invites?.some(i => i.clientId === clientId))) return false;
  let group;
  if (target) {
    group = mail.groups.find(g => g.id === target);
    if (!group || group.captain !== me.id || group.event === 'studio') {
      fail(403, 'Chỉ đội trưởng mới có thể gửi lời mời cho team này.');
    }
  } else {
    if (!validLabel(body.name) || body.name.trim().length > 100) fail(400, 'Tên team cần từ 1 đến 100 ký tự.');
    // Without a contest, an invitation still starts a recruiting team in the HACK@HUSTLY Pool.
    const { event = 'hack' } = body;
    if (event === 'hack') {
      if (teamFor(mail, me.id, 'hack')) fail(409, 'Bạn đã tạo team HACK@HUSTLY. Hãy chọn team đó để mời.');
      group = createTeam(mail, me, 'hack', 'HACK@HUSTLY', body.name.trim(), []);
      group.draft = true;
    } else {
      const hosted = Object.hasOwn(mail.events, event) ? mail.events[event] : null;
      const title = hosted?.title ?? body.eventTitle;
      if (!validKey(event) || event === 'studio' || !validLabel(title)) fail(400, 'Cuộc thi không hợp lệ.');
      if (teamFor(mail, me.id, event)) fail(409, 'Bạn đã có team cho cuộc thi này. Hãy chọn team đó để mời.');
      const max = hosted?.max ?? (validMax(body.max) ? body.max : 50);
      if (max < 2) fail(400, 'Cuộc thi này dành cho cá nhân.');
      group = createTeam(mail, me, event, title.trim(), body.name.trim(), []);
      group.max = max;
    }
  }
  if (group.cursors[peer]) fail(409, 'Người này đã ở trong team.');
  if (group.members.length >= capacity(group)) fail(409, 'Team đã đủ thành viên.');
  group.invites ??= [];
  if (group.invites.some(i => i.to === peer && i.status === 'pending')) fail(409, 'Đã gửi lời mời cho người này.');
  group.invites.push({ id: randomUUID(), to: peer, at: Date.now(), status: 'pending', clientId });
}

export function respondTeam(mail, me, body, fail) {
  const group = mail.groups.find(g => g.invites?.some(i => i.id === body.invitation));
  const invite = group?.invites.find(i => i.id === body.invitation);
  const { decision } = body;
  if (!['accept','decline','cancel'].includes(decision)) fail(400, 'Phản hồi không hợp lệ.');
  if (!invite || me.id !== (decision === 'cancel' ? group.captain : invite.to)) {
    fail(403, 'Bạn không có quyền phản hồi lời mời này.');
  }
  if (decision === 'accept' && invite.status === 'accepted' && group.cursors[me.id]) return group.id;
  if (invite.status !== 'pending') fail(409, invite.status === 'full' ? 'Team đã đủ thành viên.' : 'Lời mời không còn hiệu lực.');
  if (decision === 'cancel' || decision === 'decline') {
    invite.status = decision === 'cancel' ? 'cancelled' : 'declined';
    return;
  }
  if (group.members.length >= capacity(group)) fail(409, 'Team đã đủ thành viên.');
  if (group.cursors[me.id]) fail(409, 'Bạn đã là thành viên của team.');
  // One persisted change grants roster membership and a chat cursor together.
  invite.status = 'accepted';
  setRoster(group, group.members[0], [...group.members.slice(1), { id: me.id, name: me.name }]);
  group.at = Date.now();
  settleInvites(group);
  return group.id;
}

export function saveTeam(mail, me, body, people, fail) {
  const { clientId, event = '', members, group: target } = body;
  if (!validKey(clientId) || (event !== '' && !validKey(event)) || ['studio','hack'].includes(event)) {
    fail(400, 'Mã đội hoặc cuộc thi không hợp lệ.');
  }
  if (!validLabel(body.name)) fail(400, 'Nhập tên đội từ 1 đến 255 ký tự.');
  if (!Array.isArray(members) || members.length > 49) {
    fail(400, 'Kiểm tra lại số thành viên trong nhóm.');
  }
  let group;
  if (target !== undefined) {
    group = mail.groups.find(g => g.id === target);
    if (!group || group.captain !== me.id || (!group.draft && group.event !== event)) fail(403, 'Bạn không thể chỉnh sửa nhóm này.');
  } else if (event) {
    group = teamFor(mail, me.id, event);
  } else {
    // A repeated submission after a lost response should return the first group.
    const previous = mail.groups.find(g => !g.event && g.captain === me.id && g.clientId === clientId);
    if (previous) return previous.id;
  }
  if (!event && !group?.draft && !members.length) fail(400, 'Hãy chọn ít nhất một đồng đội.');
  if (group && body.version != null && body.version !== (group.version ?? 0)) {
    fail(409, 'Danh sách thành viên vừa thay đổi. Hãy tải lại trang trước khi chỉnh sửa.');
  }
  const max = group?.draft ? 3 : group?.max ?? mail.events[event]?.max ?? (event && validMax(body.max) ? body.max : 50);
  if (members.length + 1 > max) fail(400, 'Số thành viên vượt giới hạn của cuộc thi.');
  // A private group (no contest) never adds an account without its consent:
  // a newly selected account receives an invitation and joins on acceptance.
  const consent = !event;
  const seen = new Set([me.id]);
  const invitees = [];
  const roster = members.map(member => {
    if (event && member?.id === null && validLabel(member.name)) return { id: null, name: member.name.trim() };
    const person = people.get(member?.id);
    if (!person?.available || person.sample) fail(400, 'Hãy chọn tài khoản thành viên đang hiển thị.');
    if (seen.has(person.id)) fail(400, 'Mỗi tài khoản chỉ được thêm một lần.');
    if (group && !group.cursors[person.id] && (group.draft ||
      group.invites?.some(i => i.to === person.id && (!consent || i.status === 'pending')))) {
      fail(409, 'Hãy gửi lời mời từ hồ sơ và chờ đồng đội đồng ý.');
    }
    seen.add(person.id);
    if (consent && !group?.cursors[person.id]) {
      invitees.push(person.id);
      return null;
    }
    return { id: person.id, name: person.name };
  }).filter(Boolean);
  const invite = target => {
    target.invites ??= [];
    for (const to of invitees) target.invites.push({ id: randomUUID(), to, at: Date.now(), status: 'pending', clientId: randomUUID() });
  };
  const title = event && validLabel(body.eventTitle) ? body.eventTitle.trim() : '';
  if (!group) {
    group = createTeam(mail, me, event, title, body.name.trim(), roster, clientId);
    group.max = max;
    invite(group);
    return group.id;
  }
  group.name = body.name.trim();
  group.max = max;
  if (!group.draft) group.eventTitle = title;
  setRoster(group, me, roster);
  invite(group);
  settleInvites(group);
  group.at = Date.now();
  return group.id;
}

export function updateTeamChat(mail, me, body, fail, required) {
  const group = mail.groups?.find(g => g.id === body.group);
  const cursor = group?.cursors[me.id];
  if (!cursor) fail(403, 'Bạn không còn trong nhóm chat này.');
  if (body.action === 'sendGroup') {
    const { clientId } = body;
    if (!validKey(clientId)) fail(400, 'Thiếu mã yêu cầu gửi.');
    const text = required(body.text, 2000, 'Nội dung');
    if (group.messages.some(m => m.from === me.id && m.clientId === clientId)) return false;
    group.at = Date.now();
    group.messages.push({ id: randomUUID(), from: me.id, text, clientId, at: group.at });
  } else {
    const last = group.messages.findIndex(m => m.id === body.through);
    if (last < cursor.read) return false;
    cursor.read = last + 1;
  }
}
