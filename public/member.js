import { briefUrl, rounds } from './data.js';
import { draw, escape, read, save } from './ui.js';
import { teamChatLink, joinedTeams } from './mail-entry.js';

const roster = [
  { name: 'Mai Sample', role: 'Captain', skills: 'Product design' },
  { name: 'An Sample', role: 'Member', skills: 'Frontend development' },
  { name: 'Linh Sample', role: 'Member', skills: 'User research' },
];

export const demoTeam = {
  id: 'demo-team',
  initials: 'SC',
  name: 'Studio Comet',
  motto: 'Build together, learn together.',
  registered: true,
  size: roster.length,
  members: roster.length,
  skill: 'Product Design',
};
export const roundParticipation = ['Passed', 'Not taking part in this round', 'Not open yet'];
export const memberAnnouncements = [
  {
    id: 'important-dates', date: '17/12', title: 'Important hackathon dates',
    body: 'Build Phase submissions close at 21:00 on 19/12/2026. Demo day follows on 20/12/2026.',
  },
  {
    id: 'build-brief', date: '16/12', round: 1, category: 'Build Phase', title: 'Build Phase brief',
    body: 'The Build Phase booklet explains the challenge, deliverables and judging criteria.\n\n' + briefUrl,
  },
];
export const memberTopic = {
  id: 'event-dates', title: 'Build Phase and Demo day dates', author: 'hustly team', pinned: true,
  category: 'Tips', body: memberAnnouncements[0].body, when: '17/12', comments: [],
};

const activityKey = 'pool-member-activity-v1';
const unreadAnnouncements = ['important-dates', 'build-brief', 'reminder'];
const unreadTopics = ['event-dates', 'discord-link'];

function activity() {
  return read(activityKey, { topics: [], comments: {}, likes: {}, readNews: [], readTopics: [] });
}

export function unreadNewsIds() {
  const { readNews } = activity();
  return unreadAnnouncements.filter(id => !readNews.includes(id));
}

export function unreadTopicIds() {
  const { readTopics } = activity();
  return unreadTopics.filter(id => !readTopics.includes(id));
}

export function markMemberRead(type, id) {
  const field = type === 'announcement' ? 'readNews' : 'readTopics';
  const unread = type === 'announcement' ? unreadAnnouncements : unreadTopics;
  const saved = activity();
  if (unread.includes(id) && !saved[field].includes(id)) {
    saved[field].push(id);
    save(activityKey, saved);
  }
}

export function localTopics() {
  return activity().topics;
}

export function topicComments(topic, isMember) {
  const samples = topic.comments.map((body, index) => ({
    id: 'sample-' + index, author: 'Guest ' + (index + 1), body,
  }));
  return isMember ? [...samples, ...(activity().comments[topic.id] ?? [])] : samples;
}

export function memberLikes() {
  return activity().likes;
}

export function toggleMemberLike(key) {
  const saved = activity();
  if (saved.likes[key]) delete saved.likes[key];
  else saved.likes[key] = true;
  save(activityKey, saved);
  return Boolean(saved.likes[key]);
}

export function addMemberTopic({ title, body, category, anonymous }) {
  const saved = activity();
  const topic = {
    id: crypto.randomUUID(), title, body, category, comments: [],
    when: 'just now', author: anonymous ? 'Anonymous' : roster[0].name, local: true,
  };
  saved.topics.unshift(topic);
  save(activityKey, saved);
  return topic.id;
}

export function addMemberComment(topicId, body) {
  const saved = activity();
  (saved.comments[topicId] ??= []).push({ id: crypto.randomUUID(), author: roster[0].name, body });
  save(activityKey, saved);
}

export function memberSummary() {
  return '<div class="member-summary"><b>' + demoTeam.name + '</b><p>Roster locked · 3/3</p>' +
    '<button class="member-button" data-action="tab" data-value="myTeam">Open team workspace</button></div>';
}

export function myTeamPanel() {
  const stages = rounds.map((round, index) => '<li><button type="button" data-action="member-round" data-value="' + index + '">' +
    '<span><b>' + escape(round.name) + '</b><small>' + escape(round.dates) + '</small></span>' +
    '<span>' + roundParticipation[index] + '</span>' + draw('chevron-right') + '</button></li>').join('');
  const members = roster.map((member, index) => '<li><button type="button" data-action="member-profile" data-value="' + index + '">' +
    '<span class="member-initial" aria-hidden="true">' + member.name[0] + '</span><b>' + member.name + '</b>' +
    '<small>' + member.role + '</small>' + draw('chevron-right') + '</button></li>').join('');

  return '<section class="member-workspace"><header><h2>Team workspace</h2><p>Review your registration, roster and round status.</p></header>' +
    joinedTeams(true) +
    '<div class="member-grid"><article class="member-card member-profile-card"><div class="member-card-head"><h3>Team profile</h3><span class="member-status">Roster locked</span></div>' +
    '<strong class="member-team-name">' + demoTeam.name + '</strong><p>' + demoTeam.motto + '</p>' +
    '<div class="member-actions">' + teamChatLink('studio') + '<button class="member-button primary" data-action="member-registration">View registration</button>' +
    '<button class="member-button" data-action="member-team">View in Teams</button></div></article>' +
    '<article class="member-card"><h3>Members</h3><ul class="member-list">' + members + '</ul></article>' +
    '<article class="member-card"><h3>Our journey</h3><ul class="member-list">' + stages + '</ul></article>' +
    '<article class="member-card"><h3>Submission status</h3><p>Build Phase · Not submitted</p>' +
    '<button class="member-button" data-action="member-round" data-value="1">View submission</button></article></div></section>';
}

export function registrationDetails() {
  const members = roster.map(member => '<details><summary>' + member.name + ' <small>' + member.role + '</small></summary>' +
    '<p>' + member.skills + '</p></details>').join('');
  return '<p class="member-status">Read-only application</p><dl class="member-fields"><dt>Team name</dt><dd>' + demoTeam.name +
    '</dd><dt>Team slogan</dt><dd>' + demoTeam.motto + '</dd><dt>Discovery source</dt><dd>Campus community</dd></dl>' +
    '<h3>Members</h3><div class="member-details">' + members + '</div>';
}

export function rosterMember(index) {
  return roster[Number(index)];
}

export function topicComposer(categories) {
  return '<form class="member-form" data-form="member-topic"><label>Category<select name="category" required>' +
    '<option value="">Choose a category</option>' + categories.map(category => '<option value="' + escape(category) + '">' + escape(category) + '</option>').join('') +
    '</select></label><label>Title<input name="title" required maxlength="120"></label>' +
    '<label>Content<textarea name="body" required maxlength="2000" rows="5"></textarea></label>' +
    '<label class="member-check"><input type="checkbox" name="anonymous"> Post anonymously</label>' +
    '<div class="member-actions"><button type="button" class="member-button" data-action="close">Cancel</button>' +
    '<button class="member-button primary" type="submit">Post locally</button></div></form>';
}
