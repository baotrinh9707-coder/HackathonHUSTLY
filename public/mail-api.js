import { admin, href, member, role, localProfile, scoped, ownedEvents, storedEvents, storeChecked } from './session.js';
import { sitePath } from './data.js';
import { contests, projects as sampleProjects } from './site-data.js';
import { read } from './ui.js';

const endpoint = '/api/people/mail';
const otherRole = admin ? 'member' : 'admin';
const localAlias = 'local-' + otherRole;
export const memberTag = person => '#' + person.id.slice(0, 6).toUpperCase();
let initialized = false;
let initializing;
let otherId;
let lastInbox;

// Guest links return to the exact person or channel after demo login.
export function mailURL(params = {}) {
  const next = href('/messages', params);
  return member ? next : sitePath('/auth/login', { next });
}

async function request(body, { signal, badge = false } = {}) {
  if (!member) throw new Error('Hãy đăng nhập để xem tin nhắn.');
  const headers = { 'X-Demo-Role': role };
  if (body) headers['Content-Type'] = 'application/json';
  const previous = !body && !badge && lastInbox;
  if (previous) headers['If-None-Match'] = previous.tag;
  const response = await fetch(endpoint + (badge ? '?badge=1' : ''), {
    method: body ? 'POST' : 'GET', headers, signal, cache: 'no-store',
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 304 && previous) return previous.snapshot;
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 409 && !body) initialized = false;
    throw new Error(data.error || 'Chưa kết nối được hộp thư. Hãy thử lại.');
  }
  const tag = response.headers.get('ETag');
  if (tag && data.threads) lastInbox = { tag, snapshot: data };
  if (data.groups) syncRegistrations(data);
  return data;
}

// A teammate can accept in a different browser while the captain is away.
// Keep the captain's existing answers, only mirror newer server-side rosters.
function syncRegistrations({ me, groups }) {
  const key = scoped('registrations');
  const entries = read(key, {});
  let changed = false;
  for (const g of groups) {
    if (g.captain !== me.id || !g.event || g.sample || g.draft) continue;
    const current = entries[g.event];
    if (!current || (current.groupId && current.groupId !== g.id) || current.version >= g.version) continue;
    entries[g.event] = {
      ...current, team: g.name, groupId: g.id, version: g.version,
      people: g.members.map(m => m.name), peopleIds: g.members.map(m => m.id),
    };
    changed = true;
  }
  if (changed) {
    try { storeChecked(key, entries); } catch { /* Inbox remains available even if local storage is full. */ }
  }
}

async function thumbnail(src) {
  if (!src?.startsWith('data:image/jpeg;base64,')) return '';
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const size = Math.min(image.width, image.height);
    canvas.getContext('2d').drawImage(image, (image.width-size)/2, (image.height-size)/2, size, size, 0, 0, 96, 96);
    return canvas.toDataURL('image/jpeg', 0.78);
  } catch { return ''; }
}

async function publicFields(id) {
  const { name, bio, skills, domain, avatar, university, province, tribe, facebook, instagram, linkedin,
    birthday, showAge, projects = [], competitions = [] } = localProfile(id);
  let age = null;
  if (showAge && birthday) {
    const now = new Date();
    const [y, m, d] = birthday.split('-').map(Number);
    const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
    age = now.getFullYear() - y - Number(before);
  }
  const mine = read(id === 'admin' ? 'site-projects-admin' : 'site-projects', []);
  const portfolio = [...mine, ...projects.map(p => sampleProjects.find(item => item.id === p.id) ?? p)]
    .filter(p => p.privacy !== 'private').slice(0, 10)
    .map(({ title, role, type, duration, detail }) => ({ title, role: [type, duration].filter(Boolean).join(' · ') || role, detail: detail?.slice(0, 260) }));
  return { name, bio, skills, headline: domain, avatar: await thumbnail(avatar), university, province, tribe,
    facebook, instagram, linkedin, showAge, age, projects: portfolio, competitions: competitions.slice(0, 10) };
}

async function initialize(badgeOnly, counterpart) {
  const registrations = read(scoped('registrations'), {});
  const legacy = Object.entries(registrations).filter(([, entry]) => entry?.team && entry.version == null);
  const catalogue = legacy.length ? [...contests, ...storedEvents()] : [];
  const payload = {
    action: 'sync', profile: await publicFields(role), badgeOnly,
    hosted: ownedEvents().map(event => ({ id: event.id || event.slug, title: event.title, max: Number(event.max) })),
    joined: Object.keys(registrations),
    legacyTeams: legacy.map(([event, entry]) => {
      const contest = catalogue.find(c => c.slug === event);
      return { event, name: entry.team, groupId: entry.groupId, people: entry.people,
        title: contest?.title, max: Number(contest?.max) };
    }),
  };
  if (counterpart) payload.counterpart = await publicFields(otherRole);
  const snapshot = await request(payload);
  if (snapshot.counterpart) {
    otherId = snapshot.counterpart;
    // Resolve a local portfolio shortcut to the same stable id as the participant directory.
    const url = new URL(location.href);
    if (url.pathname.startsWith('/messages')) {
      for (const param of ['peer', 'profile']) {
        if (url.searchParams.get(param) === localAlias) url.searchParams.set(param, otherId);
      }
      history.replaceState(history.state, '', url);
    }
  }
  initialized = true;
  return snapshot;
}

async function load(badgeOnly, signal, counterpart = false) {
  // Keep concurrent widgets from racing to create the initial cookie.
  if (initializing) await initializing;
  if (!initialized || (counterpart && !otherId)) {
    initializing = initialize(badgeOnly, counterpart);
    try { return await initializing; }
    finally { initializing = null; }
  }
  try { return await request(null, { signal, badge: badgeOnly }); }
  catch (error) {
    if (!initialized && !signal?.aborted) return load(badgeOnly, signal, counterpart);
    throw error;
  }
}

export function loadMail(signal) {
  const params = new URLSearchParams(location.search);
  return load(false, signal, ['peer','profile'].some(key => params.get(key) === localAlias));
}
export const loadBadge = signal => load(true, signal);

export async function localPeer(target) {
  if (target !== otherRole || !member) return 'local-' + target;
  if (!otherId) await load(false, null, true);
  return otherId;
}

export async function postMail(payload) {
  if (!initialized) await loadMail();
  return request(payload);
}

// Keep application answers in the local form. Only the roster is sent to chat.
export async function saveRegistration(item, entry) {
  const members = entry.people.slice(1).map((name, index) => ({
    name, id: entry.peopleIds?.[index + 1] || null,
  }));
  const snapshot = await postMail({
    action: 'saveTeam', event: item.slug, eventTitle: item.title, name: entry.team,
    members, max: Number(item.max), version: entry.version, clientId: crypto.randomUUID(),
  });
  const key = scoped('registrations');
  const entries = read(key, {});
  entries[item.slug] = { ...entry, groupId: snapshot.savedGroup, version: snapshot.groups.find(g => g.id === snapshot.savedGroup).version };
  try {
    storeChecked(key, entries);
  } catch {
    throw new Error('Đã lưu nhóm chat nhưng trình duyệt chưa lưu được đơn. Hãy giải phóng bộ nhớ rồi gửi lại.');
  }
  initialized = false;
  return snapshot.savedGroup;
}

window.addEventListener('storage', ({key}) => {
  if (!key || ['portfolio', 'hosted-events', 'registrations', 'site-projects'].some(k => key === scoped(k))) initialized = false;
});
