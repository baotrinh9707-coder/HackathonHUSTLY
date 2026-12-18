import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPeopleStore } from '../lib/people-store.js';

const session = key => ({ owner: key, other: key + '-admin', admin: false });
function setup(file = ':memory:') {
  const store = createPeopleStore(file);
  function login(key, name, extra) {
    const user = session(key);
    const snapshot = store.mail.apply(user, { action: 'sync', profile: { name }, ...extra });
    return { ...user, id: snapshot.me.id };
  }
  const a = login('a', 'An'), b = login('b', 'Bình'), c = login('c', 'Bình');
  const room = (actor, id) => store.mail.current(actor).groups.find(group => group.id === id);
  const save = (actor, members, options = {}) => store.mail.apply(actor, {
    action: 'saveTeam', clientId: 'save', name: 'Tia Chớp', event: 'cup', eventTitle: 'Design Cup',
    members: members.map(({ id, name }) => ({ id, name })), ...options,
  }).savedGroup;
  const send = (actor, group, text, clientId = randomUUID()) => store.mail.apply(actor, {
    action: 'sendGroup', group, text, clientId,
  });
  const read = (actor, group, through) => store.mail.apply(actor, { action: 'readGroup', group, through });
  return { store, login, a, b, c, room, save, send, read };
}

test('re-registering keeps a single private room per captain and contest, including after restart', t => {
  const folder = mkdtempSync(join(tmpdir(), 'hustly-group-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, 'people.json');
  const { a, b, c, room, save, send } = setup(file);
  const id = save(a, [b, { id: null, name: 'Bình' }]);
  assert.equal(room(b, id).members.length, 3);
  assert.equal(room(c, id), undefined);
  send(a, id, 'Gặp lúc 8 giờ nhé!', 'retry');
  send(a, id, 'Gặp lúc 8 giờ nhé!', 'retry');
  assert.equal(save(a, [b], { name: 'Đội đã đổi tên' }), id);
  assert.notEqual(save(c, [b]), id);
  assert.notEqual(save(a, [c], { event: 'different-cup' }), id);
  const other = createPeopleStore(file);
  const group = other.mail.current(b).groups.find(g => g.id === id);
  assert.equal(group.name, 'Đội đã đổi tên');
  assert.equal(group.messages.length, 1);
  assert.equal(group.messages[0].text, 'Gặp lúc 8 giờ nhé!');
  assert.equal(other.mail.current(b, true).unread, 1);
  assert.equal(other.mail.current(c).groups.some(g => g.id === id), false);
});

test('linked membership controls access and history at join, removal and rejoin', () => {
  const { store, a, b, c, room, save, send, read } = setup();
  const id = save(a, [b]);
  send(a, id, 'Chỉ A và B');
  const first = room(b, id).messages[0];
  for (const other of [c, { ...session('a-admin'), admin: true }]) {
    if (other.admin) store.mail.apply(other, { action: 'sync', profile: { name: 'Admin' } });
    assert.equal(room(other, id), undefined);
    assert.throws(() => send(other, id, 'No'), { status: 403 });
    assert.throws(() => read(other, id, first.id), { status: 403 });
    assert.throws(() => save(other, [b], { group: id }), { status: 403 });
  }
  assert.throws(() => save(b, [c], { group: id }), { status: 403 });
  save(a, [c]);
  assert.deepEqual(room(c, id).messages, []);
  assert.throws(() => send(b, id, 'No'), { status: 403 });
  assert.equal(room(b, id), undefined);
  send(c, id, 'Sau khi B rời nhóm');
  save(a, [b, c]);
  assert.deepEqual(room(b, id).messages, []);
  assert.equal(room(c, id).messages.length, 1);
  assert.equal(room(a, id).messages.length, 2);
  send(b, id, 'Xin chào cả đội');
  assert.equal(room(b, id).messages.length, 1);
  assert.equal(room(a, id).messages.length, 3);
});

test('group read cursors are independent per participant and never acknowledge racing arrivals', () => {
  const { store, a, b, c, room, save, send, read } = setup();
  const id = save(a, [b, c]);
  send(a, id, 'Bản đầu');
  const first = room(b, id).messages[0];
  send(a, id, 'Bản mới');
  const last = room(b, id).messages[1];
  read(b, id, first.id);
  assert.deepEqual(store.mail.current(b, true), { unread: 1, notices: 0 });
  assert.equal(room(c, id).unread, 2);
  assert.equal(room(a, id).unread, 0);
  read(b, id, last.id);
  read(b, id, first.id);
  assert.equal(room(b, id).unread, 0);
  assert.equal(room(c, id).unread, 2);
});

test('standalone chats are idempotent and validate the account list, title and message body', () => {
  const { store, a, b, c, room, save, send } = setup();
  const options = { event: '' };
  const id = save(a, [b], options);
  assert.equal(save(a, [b], options), id);
  // A private group only sends invitations: nobody joins without consenting.
  assert.equal(room(b, id), undefined);
  assert.equal(room(a, id).members.length, 1);
  const pending = actor => store.mail.current(actor).invitations.filter(i => i.group === id && i.to === actor.id && i.status === 'pending');
  assert.equal(pending(b).length, 1);
  assert.throws(() => save(a, [b], { group: id, event: '', clientId: 'again' }), { status: 409 });
  save(a, [c], { group: id, event: '', clientId: 'edit' });
  assert.equal(room(c, id), undefined);
  store.mail.apply(c, { action: 'respondTeam', invitation: pending(c)[0].id, decision: 'accept' });
  store.mail.apply(b, { action: 'respondTeam', invitation: pending(b)[0].id, decision: 'decline' });
  assert.equal(room(b, id), undefined);
  assert.equal(room(c, id).members[1].id, c.id);
  for (const roster of [[a], [b, b], [{ id: 'unknown' }], [{ id: 'demo-ha-my' }], [{}]]) {
    assert.throws(() => save(a, roster), { status: 400 });
  }
  assert.throws(() => save(a, [], { event: '', clientId: 'empty' }), { status: 400 });
  assert.throws(() => save(a, [b], { name: ' ' }), { status: 400 });
  assert.throws(() => save(a, [b], { event: 'studio' }), { status: 400 });
  assert.throws(() => send(a, id, '   '), { status: 400 });
  assert.throws(() => send(a, id, 'x'.repeat(2001)), { status: 400 });
});

test('legacy registrations and Studio Comet are isolated per login, never joined by name', () => {
  const { a, b, room, store, login, save } = setup();
  const legacyTeams = [{ event: 'cup', name: 'Tia Chớp', people: ['An', 'Bình'] }];
  login('a', 'An', { legacyTeams });
  const { groups } = store.mail.current(a);
  assert.equal(groups.length, 2);
  for (const group of groups) assert.equal(room(b, group.id), undefined);
  const old = groups.find(g => !g.sample);
  assert.equal(old.members[1].id, null);
  assert.equal(save(a, [b]), old.id);
  login('a', 'An', { legacyTeams });
  assert.equal(room(b, old.id).members[1].id, b.id);
});
