import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPeopleStore } from '../lib/people-store.js';

// Postgres mode supplies CV profiles to the inbox through the users option.
test('profiles from another store share one id with the inbox and are never written to the mail file', () => {
  const cv = { name: 'Lan Postgres', skills: ['SQL'], interests: [], experience: [] };
  const profiles = { 'owner-lan': { id: 'db-lan-1', cv, listed: true, registered: false, email: 'lan@example.test' } };
  const store = createPeopleStore(':memory:', { users: () => profiles });
  const lan = { owner: 'owner-lan', other: 'owner-lan-admin', admin: false };
  const minh = { owner: 'owner-minh', other: 'owner-minh-admin', admin: false };
  assert.equal(store.mail.apply(lan, { action: 'sync', profile: { name: 'Lan' } }).me.id, 'db-lan-1');
  const inbox = store.mail.apply(minh, { action: 'sync', profile: { name: 'Minh' } });
  assert.ok(inbox.people.some(p => p.id === 'db-lan-1' && p.name === 'Lan Postgres'));
  store.mail.apply(minh, { action: 'send', peer: 'db-lan-1', text: 'Chào Lan', clientId: 'm1' });
  const lanInbox = store.mail.current(lan);
  assert.equal(lanInbox.threads.find(t => t.peer === inbox.me.id).messages.at(-1).text, 'Chào Lan');
  assert.equal(store.accountId(lan.owner), 'db-lan-1');
  assert.deepEqual(store.view('owner-lan').me, null);
});
