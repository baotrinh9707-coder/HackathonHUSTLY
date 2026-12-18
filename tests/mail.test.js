import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPeopleStore, ownerSession } from '../lib/people-store.js';

function session(cookie, admin = false) {
  return ownerSession({ headers: { cookie: 'hustly_people=' + cookie.repeat(64), 'x-demo-role': admin ? 'admin' : 'member' } });
}
const a = session('a'), b = session('b'), outsider = session('c'), admin = session('a', true);
const sync = (store, person, name, extra) => store.mail.apply(person, { action:'sync', profile: { name }, ...extra });
const send = (store, person, peer, text, clientId) => store.mail.apply(person, { action:'send', peer, text, clientId });
const announce = (store, person, event, clientId) => store.mail.apply(person, {
  action:'announce', event, title:'Cập nhật lịch', text:'Họp lúc 19 giờ.', clientId,
});
const byPeer = (snapshot, id) => snapshot.threads.find(t => t.peer === id);
const profile = listed => ({
  listed, registered: true, email:'personal@example.org', cv: {
    name:'Hồ sơ CV', headline:'Tester', summary:'Chi tiết kinh nghiệm', skills:['Figma'], interests:[], experience:[],
  },
});

test('published CV can receive a first message before opening inbox, without revealing email or needing a match', () => {
  const store = createPeopleStore(':memory:');
  store.saveProfile('unused', profile(false));
  store.saveProfile(b.owner, profile(true));
  const viewer = sync(store, a, 'Alice');
  const peer = viewer.people.find(p => p.name === 'Hồ sơ CV');
  assert.equal(peer.cv.summary, 'Chi tiết kinh nghiệm');
  assert.equal(JSON.stringify(viewer).includes('personal@example.org'), false);
  send(store, a, peer.id, '  Lập đội nhé!  ', 'm1');
  const bob = sync(store, b, 'Bob');
  assert.equal(bob.me.id, peer.id);
  assert.equal(bob.unread, 1);
  assert.equal(byPeer(bob, viewer.me.id).messages[0].text, 'Lập đội nhé!');
  store.saveProfile(b.owner, profile(false));
  const after = store.mail.current(a);
  assert.equal(after.people.find(p => p.id === peer.id).name, 'Bob');
  assert.ok(!JSON.stringify(after).includes('Chi tiết kinh nghiệm'));
  assert.ok(!JSON.stringify(after).includes('personal@example.org'));
});

test('mailbox identity is stable across CV edits, role changes, reloads and restarts', t => {
  const folder = mkdtempSync(join(tmpdir(),'hustly-mail-'));
  t.after(()=>rmSync(folder,{ recursive:true,force:true }));
  const file = join(folder, 'people.json');
  let store = createPeopleStore(file);
  const alice = sync(store, a, 'Alice').me;
  const bob = sync(store, b, 'Bob').me;
  store.saveProfile(a.owner, profile(true));
  assert.equal(store.view(a.owner).me.id, alice.id);
  send(store, a, bob.id, 'Tin nhắn cá nhân', 'm1');
  send(store, a, bob.id, 'Tin nhắn cá nhân', 'm1');
  store = createPeopleStore(file);
  const bobView = store.mail.current(b);
  assert.equal(byPeer(bobView, alice.id).messages.length, 1);
  assert.equal(bobView.unread, 1);
  for (const other of [outsider,admin]) {
    const snapshot = sync(store, other, 'Người khác');
    assert.ok(!JSON.stringify(snapshot).includes('Tin nhắn cá nhân'));
    assert.notEqual(snapshot.me.id, alice.id);
  }
  const reply = send(store, b, alice.id, 'Đã nhận nhé', 'm1');
  assert.equal(byPeer(reply,alice.id).messages.length, 2);
  assert.equal(store.mail.current(a,true).unread, 1);
});

test('reading one thread acknowledges exactly the displayed messages, leaves racing arrivals and other threads alone', () => {
  const store = createPeopleStore(':memory:');
  const alice = sync(store, a, 'Alice').me;
  const bob = sync(store, b, 'Bob').me;
  const cara = sync(store, outsider, 'Cara').me;
  send(store, a, bob.id, 'Trước', 'one');
  const first = byPeer(store.mail.current(b),alice.id).messages[0];
  send(store, a, bob.id, 'Sau', 'two');
  send(store, outsider, bob.id, 'Khác', 'three');
  store.mail.apply(outsider, {action:'read',peer:alice.id,through:first.id});
  assert.equal(store.mail.current(b,true).unread,3);
  const view = store.mail.apply(b, {action:'read',peer:alice.id,through:first.id});
  assert.equal(view.unread,2);
  assert.equal(byPeer(view,alice.id).unread,1);
  assert.equal(byPeer(view,cara.id).unread,1);
});

test('announcement audiences and posting authority are scoped per competition', () => {
  const store = createPeopleStore(':memory:');
  const hosted = [{ id:'campus', title:'Campus' }, {id:'other', title:'Other'}];
  sync(store,admin,'Admin',{hosted});
  sync(store,a,'Thành viên',{joined:['campus']});
  sync(store,b,'Người ngoài',{hosted,joined:['campus']});
  assert.throws(()=>announce(store,a,'hack','post'), {status:403});
  assert.throws(()=>announce(store,b,'campus','post'), {status:403});
  announce(store,admin,'campus','post');
  announce(store,admin,'campus','post');
  announce(store,admin,'other','other');
  announce(store,admin,'hack','hack');
  assert.deepEqual(store.mail.current(admin,true),{unread:0,notices:0});
  const participant = store.mail.current(a);
  assert.deepEqual(participant.notices.filter(n=>!n.sample).map(n=>n.event),['hack','campus']);
  assert.deepEqual(store.mail.current(b).notices.filter(n=>!n.sample).map(n=>n.event),['hack']);
  assert.equal(participant.unread,2);
  store.mail.apply(a, {action:'readNotices',ids:[participant.notices[0].id]});
  assert.deepEqual(store.mail.current(a,true),{unread:1,notices:1});
  assert.equal(store.mail.current(b,true).notices,1);
});

test('invalid recipients, missing sessions, empty and oversized messages are rejected', () => {
  const store = createPeopleStore(':memory:');
  assert.throws(()=>store.mail.current(a), {status:409});
  const me = sync(store, a, 'Alice').me;
  for (const id of [me.id, 'not-here', null]) assert.throws(()=>send(store,a,id,'hello','m'), {status:404});
  for (const text of ['', '   ', 'a'.repeat(2001), 42]) assert.throws(()=>send(store,a,'demo-ha-my',text,'m'), {status:400});
  assert.throws(()=>send(store,a,'demo-ha-my','hello',null),{status:400});
  assert.throws(()=>store.mail.apply(a,{action:'other'}),{status:400});
});

test('mail refresh tokens are per mailbox, stay stable for unchanged syncs and invalidate on incoming data', () => {
  const store = createPeopleStore(':memory:');
  const bob = sync(store, b, 'Bob').me;
  sync(store, a, 'Alice');
  const initial = store.mailTag(b.owner);
  assert.ok(initial);
  assert.notEqual(store.mailTag(a.owner), initial);
  sync(store, b, 'Bob');
  assert.equal(store.mailTag(b.owner), initial);
  send(store, a, bob.id, 'Chào Bob', 'hello');
  const delivered = store.mailTag(b.owner);
  assert.notEqual(delivered, initial);
  store.saveProfile(a.owner, profile(true));
  assert.notEqual(store.mailTag(b.owner), delivered);
});
