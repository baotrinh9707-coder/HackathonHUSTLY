import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { compareCvs, normalizeCv } from '../public/cv.js';
import { samplePeople } from './people-samples.js';

export class PeopleError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function ownerKey(req, res) {
  let token = /(?:^|;\s*)hustly_people=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  if (!token) {
    token = randomBytes(32).toString('hex');
    res.setHeader('Set-Cookie', 'hustly_people=' + token + '; Path=/api/people; HttpOnly; SameSite=Strict; Max-Age=31536000');
  }
  const identity = req.headers['x-demo-role'] === 'admin' ? token + ':admin' : token;
  return createHash('sha256').update(identity).digest('hex');
}

export function createPeopleStore(file) {
  let data = { users: {}, choices: {} };
  if (file !== ':memory:') {
    try { data = JSON.parse(readFileSync(file, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }

  // A single local Node process commits a whole mutation before the next request.
  function change(apply) {
    const next = structuredClone(data);
    apply(next);
    if (file !== ':memory:') {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file + '.tmp', JSON.stringify(next), { mode: 0o600 });
      renameSync(file + '.tmp', file);
    }
    data = next;
  }

  function visiblePeople() {
    return [...Object.values(data.users).filter(p => p.listed), ...samplePeople];
  }

  function view(owner) {
    const me = data.users[owner] ?? null;
    const people = visiblePeople().filter(p => p.id !== me?.id).map(person => {
      const choice = data.choices[me?.id]?.[person.id] ?? null;
      const incoming = Boolean(me?.listed && data.choices[person.id]?.[me.id] === 'like');
      const connected = Boolean(choice === 'like' && (incoming || person.demoReply));
      return {
        id: person.id, cv: person.cv, role: person.role ?? null, targetContests: person.targetContests ?? [],
        registered: person.registered, sample: Boolean(person.sample),
        demoReply: Boolean(person.demoReply), choice, incoming, connected,
        email: connected ? person.email : null, similarity: me ? compareCvs(me.cv, person.cv) : null,
      };
    });
    people.sort((a, b) => (b.similarity?.score ?? 0) - (a.similarity?.score ?? 0));
    return { me, people };
  }

  function saveProfile(owner, input) {
    let cv;
    try { cv = normalizeCv(input?.cv); }
    catch (error) { throw new PeopleError(400, error.message); }
    if (!cv.name || !cv.skills.length) throw new PeopleError(400, 'Hãy nhập tên và ít nhất một kỹ năng để ghép CV.');
    if (typeof input.listed !== 'boolean' || typeof input.registered !== 'boolean') throw new PeopleError(400, 'Kiểm tra lựa chọn hiển thị và trạng thái đăng ký.');
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    if ((input.listed || email) && (email.length > 254 || !/^[^\s@<>?&#%,;]+@[^\s@<>?&#%,;]+\.[^\s@<>?&#%,;]+$/.test(email))) {
      throw new PeopleError(400, 'Hãy nhập email liên hệ hợp lệ để nhận lời mời.');
    }
    const role = typeof input?.role === 'string' && ['tech', 'design', 'business', 'research'].includes(input.role) ? input.role : null;
    const targetContests = Array.isArray(input?.targetContests)
      ? input.targetContests.filter(s => typeof s === 'string' && s.trim()).slice(0, 12)
      : [];
    change(next => {
      const old = next.users[owner];
      const id = old?.id ?? randomUUID();
      next.users[owner] = { id, cv, role: role ?? old?.role ?? null, targetContests: targetContests.length ? targetContests : (old?.targetContests ?? []), registered: input.registered, listed: input.listed, email };
      if (old?.listed && !input.listed) {
        delete next.choices[id];
        for (const votes of Object.values(next.choices)) delete votes[id];
      }
    });
  }

  function choose(owner, target, choice) {
    const me = data.users[owner];
    if (!me) throw new PeopleError(409, 'Hãy lưu CV của bạn trước.');
    if (!['like', 'pass', 'clear'].includes(choice)) throw new PeopleError(400, 'Lựa chọn không hợp lệ.');
    const person = visiblePeople().find(p => p.id === target);
    if (target === me.id || !person) throw new PeopleError(404, 'Hồ sơ này đã ẩn hoặc không tồn tại.');
    if (!me.listed && !person.sample && choice === 'like') throw new PeopleError(409, 'Bật hiển thị hồ sơ trong CV của tôi để gửi lời mời.');
    change(next => {
      const votes = next.choices[me.id] ??= {};
      if (choice === 'clear') delete votes[target];
      else votes[target] = choice;
    });
  }

  return { view, saveProfile, choose };
}
