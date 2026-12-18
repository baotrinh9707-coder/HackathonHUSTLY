import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { samplePeople } from './people-samples.js';
import { ensureTeams, teamInbox, saveTeam, updateTeamChat, inviteTeam, respondTeam } from './team-chat.js';

// The demo roles are scoped to a single browser cookie. A public participant id
// is never accepted as the sender, owner of a mailbox or organizer identity.
const HACK = 'hack';
const validId = value => typeof value === 'string' && /^[A-Za-z0-9-]{1,80}$/.test(value);
const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const empty = () => ({ accounts: {}, events: {}, messages: [], notices: [] });
const fixtureNotices = [
  { id: 'demo-kickoff', title: 'Tài liệu cho vòng Build Phase', text: 'Các đội có thể xem thể lệ và tài liệu trong mục Vòng thi của HACK@HUSTLY. Nếu có câu hỏi, hãy đăng trong mục Thảo luận để ban tổ chức hỗ trợ.', at: Date.parse('2026-12-16T20:30:00+07:00') },
  { id: 'demo-welcome', title: 'Chào mừng bạn đến với HACK@HUSTLY', text: 'Đây là kênh thông báo của ban tổ chức. Các cập nhật về cuộc thi sẽ được đăng tại đây.', at: Date.parse('2026-12-02T09:00:00+07:00') },
].map(n => ({ ...n, event: HACK, eventTitle: 'HACK@HUSTLY', sample: true, unread: false }));

// Fixtures never impersonate another real session or count as unread.
function sampleThreads(me) {
  const conversations = [
    ['demo-ha-my', [
      [44, false, 'Chào bạn! Mình thấy bạn cũng tham gia HACK@HUSTLY 👋'],
      [43, false, 'Nhóm bạn còn cần người làm thiết kế sản phẩm không?'],
      [38, true, 'Có nè! Tụi mình đang làm tính năng tìm đồng đội. Bạn đã từng thiết kế luồng ghép nhóm chưa?'],
      [32, false, 'Có, mình vừa làm một dự án ghép nhóm tự học trên Figma. Mình có thể phụ trách phần giao diện và thử với người dùng.'],
      [27, true, 'Hay quá, mình cùng xem qua bản phác thảo nhé!'],
      [16, false, 'Tối nay bạn rảnh lúc 8 giờ không? Mình gửi bản thiết kế cho bạn xem nhé ✨'],
    ]],
    ['demo-minh-khoi', [[113, false, 'Mình có thể phụ trách phần frontend.'], [101, true, 'Mình sẽ gửi bạn luồng đăng ký đội nhé.']]],
    ['demo-khanh-linh', [[1320, false, 'Mình đã tổng hợp xong ghi chú phỏng vấn rồi nhé!']]],
  ];
  return conversations.map(([peer, rows]) => ({
    peer, unread: 0,
    messages: rows.map(([minutes, mine, text], i) => ({
      id: peer + '-' + i, from: mine ? me.id : peer, to: mine ? peer : me.id,
      text, at: me.created - minutes * 60000, sample: true,
    })),
  }));
}

function publicPerson(id, account, profile) {
  // Never serialize an account, owner key or the separate contact email.
  const listed = profile?.listed ? profile.cv : null;
  const cv = listed ?? (account ? {
    name: account.name, headline: account.headline, summary: account.bio,
    skills: account.skills, interests: [], experience: [],
  } : null);
  return {
    id, name: cv?.name || 'Hồ sơ không còn hiển thị', headline: cv?.headline || '',
    avatar: account?.avatar || '', cv, sample: Boolean(profile?.sample),
    bio: account?.bio || '', skills: account?.skills || [], ...account?.publicDetails,
    organizer: Boolean(account?.admin), available: Boolean(cv),
  };
}

function directory(data) {
  const people = new Map();
  for (const [owner, account] of Object.entries(data.mail.accounts)) {
    people.set(account.id, publicPerson(account.id, account, data.users[owner]));
  }
  for (const profile of Object.values(data.users)) {
    if (profile.listed && !people.has(profile.id)) people.set(profile.id, publicPerson(profile.id, null, profile));
  }
  for (const profile of samplePeople) people.set(profile.id, publicPerson(profile.id, null, profile));
  return people;
}

function eventList(data, session) {
  const me = data.mail.accounts[session.owner];
  const events = [{ id: HACK, title: 'HACK@HUSTLY', canPost: session.admin }];
  for (const item of Object.values(data.mail.events)) {
    const canPost = item.owner === session.owner;
    // A free-form team name or event id cannot confer access to a contest.
    // Only inherit notices from a captain with a verified local registration.
    const onTeam = data.mail.groups?.some(g => g.event === item.id && g.cursors[me.id] &&
      Object.values(data.mail.accounts).some(a => a.id === g.captain && a.joined.includes(item.id)));
    if (canPost || me.joined.includes(item.id) || onTeam) events.push({ id: item.id, title: item.title, canPost });
  }
  return events;
}

function snapshot(data, session, badgeOnly) {
  const { mail } = data;
  const me = mail.accounts[session.owner];
  const events = eventList(data, session);
  const eventIds = new Set(events.map(e => e.id));
  let unread = 0;
  const threads = new Map();
  if (!badgeOnly) for (const thread of sampleThreads(me)) threads.set(thread.peer, thread);
  for (const message of mail.messages) {
    if (message.from !== me.id && message.to !== me.id) continue;
    const incoming = message.to === me.id;
    const isNew = incoming && !message.read;
    if (isNew) unread++;
    if (badgeOnly) continue;
    const peer = incoming ? message.from : message.to;
    if (!threads.has(peer)) threads.set(peer, { peer, unread: 0, messages: [] });
    const thread = threads.get(peer);
    if (isNew) thread.unread++;
    const { id, from, to, text, at } = message;
    thread.messages.push({ id, from, to, text, at });
  }
  const notices = [];
  let noticeCount = 0;
  const opened = new Set(me.opened);
  for (const notice of mail.notices) {
    if (!eventIds.has(notice.event)) continue;
    const isNew = notice.author !== me.id && !opened.has(notice.id);
    if (isNew) noticeCount++;
    if (badgeOnly) continue;
    const { id, event, eventTitle, title, text, at } = notice;
    notices.push({ id, event, eventTitle, title, text, at, unread: isNew, sample: false });
  }
  const people = badgeOnly ? null : directory(data);
  const team = teamInbox(mail, me.id, badgeOnly, people);
  unread += noticeCount + team.unread;
  if (badgeOnly) return { unread, notices: noticeCount };
  const myProfile = people.get(me.id);
  people.delete(me.id);
  for (const id of threads.keys()) {
    if (!people.has(id)) people.set(id, publicPerson(id));
  }
  const newestFirst = (a, b) => b.messages.at(-1).at - a.messages.at(-1).at;
  return {
    me: myProfile, people: [...people.values()], events, unread, groups: team.groups,
    invitations: team.invitations, poolTeams: team.poolTeams,
    threads: [...threads.values()].sort(newestFirst), notices: [...notices.reverse(), ...fixtureNotices],
  };
}

function publicDetails(p = {}) {
  const link = value => {
    try {
      const url = new URL(clean(value, 500));
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch { /* Empty or invalid optional social link. */ }
    return '';
  };
  const entries = items => Array.isArray(items) ? items.filter(i => i?.privacy !== 'private' && clean(i?.title, 160))
    .slice(0, 10).map(i => ({ title: clean(i.title, 160), role: clean(i.role, 160), detail: clean(i.detail, 260), award: clean(i.award, 160) })) : [];
  return {
    province: clean(p.province, 160), university: clean(p.university, 160), domain: clean(p.headline, 160),
    tribe: ['Ferno', 'Ocea', 'Jade', 'Aura'].includes(p.tribe) ? p.tribe : '',
    age: p.showAge === true && Number.isInteger(p.age) && p.age > 0 && p.age <= 120 ? p.age : null,
    facebook: link(p.facebook), instagram: link(p.instagram), linkedin: link(p.linkedin),
    projects: entries(p.projects), competitions: entries(p.competitions),
  };
}

function updateAccount(data, owner, admin, profile) {
  const accounts = data.mail.accounts;
  const record = accounts[owner] ??= {
    id: data.users[owner]?.id ?? randomUUID(), admin, created: Date.now(), opened: [], joined: [],
  };
  const avatar = clean(profile?.avatar, 18000);
  record.name = clean(profile?.name, 160) || (admin ? 'Minh Anh' : 'Trình Bảo');
  record.headline = clean(profile?.headline, 160) || (admin ? 'Ban tổ chức · HACK@HUSTLY' : 'Thành viên · HACK@HUSTLY');
  record.bio = clean(profile?.bio, 1000);
  record.publicDetails = publicDetails(profile ?? {});
  record.avatar = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(avatar) ? avatar : '';
  record.skills = Array.isArray(profile?.skills) ? profile.skills.slice(0, 5).map(v => clean(v, 64)).filter(Boolean) : [];
  return record;
}

export function createMailStore(read, change, PeopleError) {
  function fail(status, text) { throw new PeopleError(status, text); }
  function required(value, limit, field) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
      fail(400, field + ' cần từ 1 đến ' + limit + ' ký tự.');
    }
    return value.trim();
  }
  function current(session, badgeOnly = false) {
    const data = read();
    if (!data.mail?.accounts[session.owner]) fail(409, 'Hãy mở lại hộp thư để tạo phiên.');
    return snapshot(data, session, badgeOnly);
  }

  function sync(session, body) {
    // Import only the existing demo's public fields and local contest ids.
    // A client cannot replace the owner of an existing competition.
    change(data => {
      data.mail ??= empty();
      const { events, accounts } = data.mail;
      const me = updateAccount(data, session.owner, session.admin, body.profile);
      let changed = ensureTeams(data.mail, me, body.legacyTeams);
      if (body.counterpart && !accounts[session.other]) {
        updateAccount(data, session.other, !session.admin, body.counterpart);
        changed = true;
      }
      if (Array.isArray(body.hosted)) {
        for (const event of body.hosted.slice(0, 100)) {
          const id = event?.id;
          const title = clean(event?.title, 255);
          if (!validId(id) || id === HACK || !title || id in Object.prototype) continue;
          const max = Number.isInteger(event.max) && event.max >= 1 && event.max <= 50 ? event.max : undefined;
          if (events[id] && (events[id].owner !== session.owner || (events[id].title === title && events[id].max === max))) continue;
          events[id] = { id, title, owner: session.owner, max };
          changed = true;
        }
      }
      // Registrations in the original app live in localStorage for this browser.
      // Keep that boundary: only accept registrations for its own local events.
      if (Array.isArray(body.joined)) {
        me.joined = body.joined.filter(id => validId(id) && events[id]?.owner === session.other).slice(0, 100);
      }
      // A navigation with an unchanged portfolio shouldn't rewrite the local store.
      return changed || !isDeepStrictEqual(me, read().mail?.accounts[session.owner]);
    });
    const result = current(session, body.badgeOnly === true);
    if (body.counterpart) result.counterpart = read().mail.accounts[session.other].id;
    return result;
  }

  function apply(session, body) {
    if (body?.action === 'sync') return sync(session, body);
    const data = read();
    const me = data.mail?.accounts[session.owner];
    if (!me) fail(409, 'Hãy mở lại hộp thư để tạo phiên.');
    const { action, peer, clientId } = body ?? {};
    if (action === 'inviteTeam') {
      change(next => inviteTeam(next.mail, me, body, directory(next), fail));
    } else if (action === 'respondTeam') {
      let joinedGroup;
      change(next => { joinedGroup = respondTeam(next.mail, me, body, fail); });
      return { ...current(session), joinedGroup };
    } else if (action === 'saveTeam') {
      let savedGroup;
      change(next => {
        next.mail.groups ??= [];
        savedGroup = saveTeam(next.mail, me, body, directory(next), fail);
      });
      return { ...current(session), savedGroup };
    } else if (action === 'sendGroup' || action === 'readGroup') {
      change(({ mail }) => updateTeamChat(mail, me, body, fail, required));
    } else if (action === 'send' || action === 'announce') {
      if (!validId(clientId)) fail(400, 'Thiếu mã yêu cầu gửi.');
      const isChat = action === 'send';
      const text = required(body.text, isChat ? 2000 : 4000, 'Nội dung');
      const at = Date.now();
      if (isChat) {
        if (!validId(peer) || peer === me.id || !directory(data).has(peer)) fail(404, 'Người nhận không còn hiển thị.');
        if (data.mail.messages.some(m => m.from === me.id && m.clientId === clientId)) return current(session);
        change(({ mail }) => mail.messages.push({
          id: randomUUID(), clientId, at, from: me.id, to: peer, text, read: false,
        }));
      } else {
        const event = eventList(data, session).find(e => e.id === body.event && e.canPost);
        if (!event) fail(403, 'Chỉ ban tổ chức cuộc thi này mới được đăng thông báo.');
        const title = required(body.title, 120, 'Tiêu đề');
        if (data.mail.notices.some(n => n.author === me.id && n.clientId === clientId)) return current(session);
        change(({ mail }) => mail.notices.push({
          id: randomUUID(), clientId, at, author: me.id, event: event.id, eventTitle: event.title, title, text,
        }));
      }
    } else if (action === 'read') {
      const last = data.mail.messages.findIndex(m => m.id === body.through &&
        ((m.from === peer && m.to === me.id) || (m.from === me.id && m.to === peer)));
      if (last >= 0) {
        change(({ mail }) => {
          for (let i = 0; i <= last; i++) {
            const message = mail.messages[i];
            if (message.to === me.id && message.from === peer) message.read = true;
          }
        });
      }
    } else if (action === 'readNotices') {
      if (!Array.isArray(body.ids)) fail(400, 'Danh sách thông báo không hợp lệ.');
      const visible = new Set(eventList(data, session).map(e => e.id));
      const requested = new Set(body.ids);
      const ids = data.mail.notices.filter(n => visible.has(n.event) && requested.has(n.id)).map(n => n.id);
      change(({ mail }) => { mail.accounts[session.owner].opened = [...new Set([...me.opened, ...ids])]; });
    } else {
      fail(400, 'Thao tác hộp thư không hợp lệ.');
    }
    return current(session);
  }
  return { current, apply };
}
