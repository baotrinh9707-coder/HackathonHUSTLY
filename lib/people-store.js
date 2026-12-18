import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Pool } from 'pg';
import { compareCvs, normalizeCv } from '../public/cv.js';
import { samplePeople } from './people-samples.js';
import { createMailStore } from './mail-store.js';

export class PeopleError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function ownerSession(req, res) {
  let token = /(?:^|;\s*)hustly_people=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  if (!token) {
    token = randomBytes(32).toString('hex');
    res.setHeader('Set-Cookie', 'hustly_people=' + token + '; Path=/api/people; HttpOnly; SameSite=Strict; Max-Age=31536000');
  }
  const admin = req.headers['x-demo-role'] === 'admin';
  const id = isAdmin => createHash('sha256').update(isAdmin ? token + ':admin' : token).digest('hex');
  return { owner: id(admin), other: id(!admin), admin };
}

function validateProfileInput(input) {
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
  return { cv, registered: input.registered, listed: input.listed, email, role, targetContests, dataSource: 'real' };
}

function buildViewPayload(me, visible, choicesMap) {
  const people = visible.filter(p => p.id !== me?.id).map(person => {
    const choice = choicesMap[me?.id]?.[person.id] ?? null;
    const incoming = Boolean(me?.listed && choicesMap[person.id]?.[me.id] === 'like');
    const connected = Boolean(choice === 'like' && (incoming || person.demoReply));
    return {
      id: person.id,
      cv: person.cv,
      role: person.role ?? null,
      targetContests: person.targetContests ?? [],
      dataSource: person.dataSource ?? (person.sample ? 'mock' : 'real'),
      registered: person.registered,
      sample: Boolean(person.sample),
      demoReply: Boolean(person.demoReply),
      choice,
      incoming,
      connected,
      email: connected ? person.email : null,
      similarity: me ? compareCvs(me.cv, person.cv) : null,
    };
  });
  people.sort((a, b) => (b.similarity?.score ?? 0) - (a.similarity?.score ?? 0));
  return { me, people };
}

// `users` lets another store (Postgres) supply CV profiles to the inbox, so a
// person keeps one id across matching and messages. They are never written here.
export function createPeopleStore(file, { users } = {}) {
  let data = { users: {}, choices: {} };
  let revision = randomUUID();
  if (file !== ':memory:') {
    try { data = JSON.parse(readFileSync(file, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }

  // A single local Node process commits a whole mutation before the next request.
  function change(apply) {
    const next = structuredClone(data);
    if (apply(next) === false) return;
    if (file !== ':memory:') {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file + '.tmp', JSON.stringify(next), { mode: 0o600 });
      renameSync(file + '.tmp', file);
    }
    data = next;
    revision = randomUUID();
  }

  function visiblePeople() {
    const mockSamples = samplePeople.map(p => ({ ...p, dataSource: 'mock' }));
    return [...Object.values(data.users).filter(p => p.listed), ...mockSamples];
  }

  function view(owner) {
    const me = data.users[owner] ?? null;
    return buildViewPayload(me, visiblePeople(), data.choices);
  }

  function saveProfile(owner, input) {
    const parsed = validateProfileInput(input);
    change(next => {
      const old = next.users[owner];
      const id = old?.id ?? next.mail?.accounts[owner]?.id ?? randomUUID();
      next.users[owner] = {
        id,
        cv: parsed.cv,
        role: parsed.role ?? old?.role ?? null,
        targetContests: parsed.targetContests.length ? parsed.targetContests : (old?.targetContests ?? []),
        dataSource: parsed.dataSource,
        registered: parsed.registered,
        listed: parsed.listed,
        email: parsed.email,
      };
      if (old?.listed && !parsed.listed) {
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

  const mailRead = users ? () => ({ ...data, users: users() }) : () => data;
  const mailChange = users ? apply => change(next => {
    next.users = users();
    const result = apply(next);
    next.users = {};
    return result;
  }) : change;
  const mail = createMailStore(mailRead, mailChange, PeopleError);
  // Scope conditional inbox requests to the current cookie and demo role.
  function mailTag(owner) {
    const id = data.mail?.accounts[owner]?.id;
    return id && '"' + id + ':' + revision + '"';
  }
  const accountId = owner => data.mail?.accounts[owner]?.id;
  const touch = () => { revision = randomUUID(); };
  return { mode: 'local', view, saveProfile, choose, mail, mailTag, accountId, touch };
}

// Messages, team chat and notices stay in a local JSON file in Postgres mode;
// only CV profiles and match choices are stored in the database.
export function createPostgresPeopleStore(databaseUrl, mailFile = ':memory:') {
  // Profiles from the database, keyed by owner, for the inbox directory.
  let profiles = {};
  const side = createPeopleStore(mailFile, { users: () => profiles });
  const pool = new Pool({ connectionString: databaseUrl, max: 5 });
  let readyPromise = null;

  async function init() {
    if (!readyPromise) {
      readyPromise = (async () => {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS people_profiles (
            owner_key TEXT PRIMARY KEY,
            id TEXT UNIQUE NOT NULL,
            cv JSONB NOT NULL,
            role TEXT,
            target_contests JSONB NOT NULL DEFAULT '[]'::jsonb,
            registered BOOLEAN NOT NULL DEFAULT FALSE,
            listed BOOLEAN NOT NULL DEFAULT FALSE,
            email TEXT NOT NULL DEFAULT '',
            data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'original_site', 'mock')),
            demo_reply BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS people_choices (
            from_id TEXT NOT NULL,
            to_id TEXT NOT NULL,
            choice TEXT NOT NULL CHECK (choice IN ('like', 'pass')),
            data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'original_site', 'mock')),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (from_id, to_id)
          );
        `);
        for (const p of samplePeople) {
          await pool.query(
            `INSERT INTO people_profiles (owner_key, id, cv, role, target_contests, registered, listed, email, data_source, demo_reply)
             VALUES ($1, $2, $3::jsonb, $4, $5::jsonb, $6, $7, $8, 'mock', $9)
             ON CONFLICT (owner_key) DO UPDATE SET
               cv = EXCLUDED.cv,
               role = EXCLUDED.role,
               target_contests = EXCLUDED.target_contests,
               registered = EXCLUDED.registered,
               listed = EXCLUDED.listed,
               email = EXCLUDED.email,
               data_source = 'mock',
               demo_reply = EXCLUDED.demo_reply,
               updated_at = NOW()`,
            ['mock:' + p.id, p.id, JSON.stringify(p.cv), p.role ?? null, JSON.stringify(p.targetContests ?? []), p.registered, true, p.email, Boolean(p.demoReply)],
          );
        }
        const real = await pool.query("SELECT * FROM people_profiles WHERE data_source <> 'mock'");
        profiles = Object.fromEntries(real.rows.map(row => [row.owner_key, rowToPerson(row)]));
        side.touch();
      })().catch(err => {
        readyPromise = null;
        throw err;
      });
    }
    return readyPromise;
  }

  function rowToPerson(row) {
    return {
      id: row.id,
      cv: row.cv,
      role: row.role ?? null,
      targetContests: Array.isArray(row.target_contests) ? row.target_contests : [],
      dataSource: row.data_source,
      sample: row.data_source === 'mock',
      demoReply: Boolean(row.demo_reply),
      registered: Boolean(row.registered),
      listed: Boolean(row.listed),
      email: row.email ?? '',
    };
  }

  async function ping() {
    await init();
    const res = await pool.query('SELECT 1 AS ok');
    return res.rows[0]?.ok === 1;
  }

  async function view(owner) {
    await init();
    const [meRes, visibleRes, choicesRes] = await Promise.all([
      pool.query('SELECT * FROM people_profiles WHERE owner_key = $1', [owner]),
      pool.query("SELECT * FROM people_profiles WHERE listed = TRUE"),
      pool.query('SELECT from_id, to_id, choice FROM people_choices'),
    ]);
    const me = meRes.rows[0] ? rowToPerson(meRes.rows[0]) : null;
    const visible = visibleRes.rows.map(rowToPerson);
    const choicesMap = {};
    for (const row of choicesRes.rows) {
      (choicesMap[row.from_id] ??= {})[row.to_id] = row.choice;
    }
    return buildViewPayload(me, visible, choicesMap);
  }

  async function saveProfile(owner, input) {
    await init();
    const parsed = validateProfileInput(input);
    const existing = await pool.query('SELECT * FROM people_profiles WHERE owner_key = $1', [owner]);
    const old = existing.rows[0];
    // Reuse the inbox account id so messages and invitations reach this profile.
    const id = old?.id ?? side.accountId(owner) ?? randomUUID();
    const role = parsed.role ?? old?.role ?? null;
    const targetContests = parsed.targetContests.length ? parsed.targetContests : (old?.target_contests ?? []);

    await pool.query(
      `INSERT INTO people_profiles (owner_key, id, cv, role, target_contests, registered, listed, email, data_source)
       VALUES ($1, $2, $3::jsonb, $4, $5::jsonb, $6, $7, $8, $9)
       ON CONFLICT (owner_key) DO UPDATE SET
         cv = EXCLUDED.cv,
         role = EXCLUDED.role,
         target_contests = EXCLUDED.target_contests,
         registered = EXCLUDED.registered,
         listed = EXCLUDED.listed,
         email = EXCLUDED.email,
         data_source = EXCLUDED.data_source,
         updated_at = NOW()`,
      [owner, id, JSON.stringify(parsed.cv), role, JSON.stringify(targetContests), parsed.registered, parsed.listed, parsed.email, parsed.dataSource],
    );

    if (old?.listed && !parsed.listed) {
      await pool.query('DELETE FROM people_choices WHERE from_id = $1 OR to_id = $1', [id]);
    }
    profiles = { ...profiles, [owner]: { id, cv: parsed.cv, role, targetContests, dataSource: parsed.dataSource,
      sample: false, demoReply: false, registered: parsed.registered, listed: parsed.listed, email: parsed.email } };
    side.touch();
  }

  async function choose(owner, target, choice) {
    await init();
    const meRes = await pool.query('SELECT * FROM people_profiles WHERE owner_key = $1', [owner]);
    const me = meRes.rows[0] ? rowToPerson(meRes.rows[0]) : null;
    if (!me) throw new PeopleError(409, 'Hãy lưu CV của bạn trước.');
    if (!['like', 'pass', 'clear'].includes(choice)) throw new PeopleError(400, 'Lựa chọn không hợp lệ.');

    const targetRes = await pool.query("SELECT * FROM people_profiles WHERE id = $1 AND listed = TRUE", [target]);
    const person = targetRes.rows[0] ? rowToPerson(targetRes.rows[0]) : null;
    if (target === me.id || !person) throw new PeopleError(404, 'Hồ sơ này đã ẩn hoặc không tồn tại.');
    if (!me.listed && !person.sample && choice === 'like') throw new PeopleError(409, 'Bật hiển thị hồ sơ trong CV của tôi để gửi lời mời.');

    if (choice === 'clear') {
      await pool.query('DELETE FROM people_choices WHERE from_id = $1 AND to_id = $2', [me.id, target]);
    } else {
      await pool.query(
        `INSERT INTO people_choices (from_id, to_id, choice, data_source)
         VALUES ($1, $2, $3, 'real')
         ON CONFLICT (from_id, to_id) DO UPDATE SET choice = EXCLUDED.choice, updated_at = NOW()`,
        [me.id, target, choice],
      );
    }
  }

  async function close() {
    await pool.end();
  }

  return { mode: 'postgres', ready: init, ping, view, saveProfile, choose, close, mail: side.mail, mailTag: side.mailTag };
}
