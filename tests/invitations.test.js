import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createPeopleStore } from '../lib/people-store.js';

function setup() {
  const { mail } = createPeopleStore(':memory:');
  const apply = (who, body) => mail.apply(who, { clientId: randomUUID(), ...body });
  const login = (owner, name) => {
    const actor = { owner, other: owner + '-admin', admin: false };
    return { ...actor, id: apply(actor, { action: 'sync', profile: { name } }).me.id };
  };
  const a = login('a', 'Linh'), b = login('b', 'Bảo'), c = login('c', 'Bảo'), d = login('d', 'An');
  const invite = (actor, peer, group, clientId = randomUUID()) => apply(actor, {
    action: 'inviteTeam', peer: peer.id, ...(group ? { group } : { name: 'Đội Sáng Tạo' }), clientId,
  }).invitations.find(i => i.to === peer.id && i.status === 'pending');
  const respond = (actor, invite, decision) => apply(actor, { action:'respondTeam', invitation:invite.id, decision });
  const check = actor => mail.current(actor);
  const send = (actor, group, text) => apply(actor, { action:'sendGroup', group, text });
  return { a, b, c, d, check, apply, invite, respond, send, mail };
}

test('profile invite only adds its recipient on consent and starts their chat history on acceptance', () => {
  const { a, b, c, check, invite, respond, send, mail } = setup();
  const i = invite(a, b, null, 'retry');
  assert.equal(invite(a, b, null, 'retry').id, i.id);
  assert.equal(check(a).poolTeams.length, 1);
  assert.equal(check(a).poolTeams[0].members.length, 1);
  assert.equal(check(b).invitations.length, 1);
  assert.equal(check(c).invitations.length, 0);
  assert.equal(mail.current(b, true).unread, 1);
  send(a, i.group, 'Trước khi gia nhập');
  assert.ok(!JSON.stringify(check(b)).includes('Trước khi gia nhập'));
  assert.throws(() => send(b, i.group, 'Chưa được vào'), { status:403 });
  assert.throws(() => respond(c, i, 'accept'), { status:403 });
  assert.throws(() => respond(a, i, 'accept'), { status:403 });
  assert.throws(() => invite(a, b, i.group), { status:409 });
  const result = respond(b, i, 'accept');
  assert.equal(result.joinedGroup, i.group);
  assert.deepEqual(result.groups.find(g => g.id === i.group).messages, []);
  assert.equal(result.unread, 0);
  assert.equal(respond(b, i, 'accept').joinedGroup, i.group);
  assert.deepEqual(check(a).poolTeams[0].members.map(m => m.id), [a.id, b.id]);
  send(b, i.group, 'Chào đội!');
  assert.equal(check(a).groups.find(g => g.id === i.group).messages.at(-1).text, 'Chào đội!');
  assert.equal(check(a).invitations[0].status, 'accepted');
  assert.ok(!JSON.stringify(check(c)).includes('Chào đội!'));
  assert.throws(() => invite(b, c, i.group), { status:403 });
  assert.throws(() => invite(a, b, i.group), { status:409 });
});

test('a declined or withdrawn invitation cannot be replayed or silently converted into membership', () => {
  const { a, b, c, check, invite, respond, apply } = setup();
  const i = invite(a, b);
  assert.throws(() => respond(b, i, 'cancel'), { status:403 });
  respond(b, i, 'decline');
  assert.equal(check(b).unread, 0);
  assert.throws(() => respond(b, i, 'accept'), { status:409 });
  const second = invite(a, b, i.group);
  respond(a, second, 'cancel');
  assert.throws(() => respond(b, second, 'accept'), { status:409 });
  assert.throws(() => apply(a, {action:'saveTeam', name:'Mới', group:i.group, members:[b]}), {status:409});
  assert.throws(() => invite(a, a, i.group), { status:400 });
  assert.throws(() => invite(a, {id:'demo-ha-my'}, i.group), { status:400 });
  assert.throws(() => invite(a, c, check(a).groups.find(g => g.sample).id), { status:403 });
  assert.equal(check(b).groups.some(g => g.id === i.group), false);
});

test('the last available seat is checked atomically and stale team edits cannot drop an accepted invitee', () => {
  const { a, b, c, d, check, apply, invite, respond } = setup();
  const i = invite(a, b);
  const id = i.group;
  const before = check(a).groups.find(g => g.id === id);
  respond(b, i, 'accept');
  const j = invite(a, c, id);
  const k = invite(a, d, id);
  respond(c, j, 'accept');
  assert.throws(() => respond(d, k, 'accept'), { status:409 });
  assert.throws(() => invite(a, d, id), { status:409 });
  assert.equal(check(d).unread, 0);
  assert.equal(check(d).invitations[0].status, 'full');
  assert.equal(check(a).poolTeams[0].members.length, 3);
  assert.throws(() => apply(a, { action:'saveTeam', name:'Cũ', group:id, members:[], version:before.version }), { status:409 });
  apply(a, {action:'saveTeam', name:'Tên mới', group:id, members:[b]});
  assert.equal(check(c).groups.some(g => g.id === id), false);
  assert.throws(() => respond(c, j, 'accept'), { status:409 });
});

test('invites also work on an existing application without exposing its roster publicly', () => {
  const { a, b, c, check, apply, invite, respond } = setup();
  const data = {action:'saveTeam', name:'Team', event:'local-cup', eventTitle:'Local Cup', members:[], max:2};
  const {savedGroup} = apply(a, data);
  const i = invite(a, b, savedGroup);
  respond(b, i, 'accept');
  assert.equal(check(a).groups.find(g => g.id === savedGroup).members.length, 2);
  assert.throws(() => invite(a, c, savedGroup), { status:409 });
  assert.equal(check(c).poolTeams.length, 0);
  assert.ok(!JSON.stringify(check(c)).includes('Local Cup'));
});

test('rich public profiles expose only opted-in age, public projects and safe public links', () => {
  const { a, b, apply, check } = setup();
  const profile = {
    name:'Sơn', headline:'Business', age:23, birthday:'2003-04-11', university:'HUST', province:'Hà Nội',
    email:'hidden@example.org', instagram:'javascript:alert(1)', linkedin:'https://www.linkedin.com/',
    projects:[{title:'Riêng tư',privacy:'private'},{title:'Sáng tạo', note:'Nội bộ'}],
    competitions:[{title:'HACK@HUSTLY',award:'Top 5'}],
  };
  apply(b, {action:'sync',profile});
  const view = () => check(a).people.find(p => p.id === b.id);
  assert.equal(view().age, null);
  apply(b, {action:'sync',profile:{...profile,showAge:true}});
  assert.equal(view().age, 23);
  assert.equal(view().projects.length, 1);
  assert.equal(view().projects[0].title, 'Sáng tạo');
  assert.equal(view().competitions[0].award, 'Top 5');
  assert.equal(view().instagram, '');
  assert.equal(view().university, 'HUST');
  assert.doesNotMatch(JSON.stringify(view()), /2003-04-11|hidden@example.org|Nội bộ|Riêng tư/);
});

test('only registered captains extend their contest announcements to accepted teammates', () => {
  const { a,b,c,apply,check,invite,respond } = setup();
  const host = {owner:a.other, other:a.owner, admin:true};
  const event = 'campus';
  apply(host, {action:'sync', hosted:[{id:event,title:'Campus',max:3}]});
  apply(host, {action:'announce',event,title:'Lịch họp',text:'Thứ Bảy'});
  const data = {action:'saveTeam', event, name:'Đội A', members:[]};
  apply(c, data);
  const room = apply(a, data).savedGroup;
  apply(a, {action:'sync',joined:[event]});
  const i = invite(a, b, room);
  const receives = actor => check(actor).notices.some(n => n.event === event);
  assert.equal(receives(c),false);
  assert.equal(receives(b),false);
  respond(b,i,'accept');
  assert.equal(receives(b),true);
  apply(a,data);
  assert.equal(receives(b),false);
});

test('an invitation for a contest creates one team there, with its own size and no Pool listing', () => {
  const { a, b, c, d, check, apply, respond, send } = setup();
  const contest = { event:'mit-50k', eventTitle:'MIT $50K', max:3 };
  const ask = (peer, extra) => apply(a, { action:'inviteTeam', peer:peer.id, name:'Đội Sóng', ...contest, ...extra });
  const pending = who => check(who).invitations.find(i => i.to === who.id && i.status === 'pending');
  ask(b, { clientId:'retry' });
  ask(b, { clientId:'retry' });
  const i = pending(b);
  assert.equal(i.eventTitle, 'MIT $50K');
  const own = check(a).groups.filter(g => g.event === 'mit-50k');
  assert.equal(own.length, 1);
  assert.equal(own[0].max, 3);
  assert.equal(own[0].draft, false);
  assert.equal(check(c).poolTeams.length, 0);
  assert.throws(() => ask(c), { status:409 });
  ask(c, { group:i.group });
  ask(d, { group:i.group });
  assert.equal(respond(b, i, 'accept').joinedGroup, i.group);
  send(b, i.group, 'Chào đội');
  assert.equal(check(a).groups.find(g => g.id === i.group).messages.at(-1).text, 'Chào đội');
  respond(c, pending(c), 'accept');
  assert.equal(check(d).invitations[0].status, 'full');
  // The contest team and the HACK@HUSTLY team stay separate.
  ask(d, { event:'hack' });
  assert.equal(check(a).poolTeams.length, 1);
  for (const bad of [{ event:'studio' }, { event:'a b' }, { event:'solo', max:1 }, { event:'constructor', eventTitle:'' }]) {
    assert.throws(() => ask(d, bad), { status:400 });
  }
});

test('the host decides the size of teams invited to a hosted contest', () => {
  const { a, b, apply, check } = setup();
  apply({ owner:a.other, other:a.owner, admin:true }, { action:'sync', hosted:[{ id:'campus', title:'Campus', max:2 }] });
  apply(a, { action:'inviteTeam', peer:b.id, name:'Đội', event:'campus', eventTitle:'Giả', max:40 });
  const team = check(a).groups.find(g => g.event === 'campus');
  assert.deepEqual([team.max, team.eventTitle], [2, 'Campus']);
});
