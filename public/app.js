import {poolPath, briefUrl, eventUrl, sitePath, tabs, announcements, rounds, skills, teams, topics, guide, about} from './data.js';
import {draw, escape, read, save, countdown, linkify} from './ui.js';
import {renderCheck, setupCheck} from './submission.js';
import {translate} from './vi.js';
import {contests as siteContests} from './site-data.js';
import {buildSquadForContest} from './matching.js';
import {
  getActiveProfile,
  getQuickRole,
  inviteTeammate,
  loadPeopleData,
  renderAnalysisHtml,
  renderSquadBuilderSection,
  requestSquadAnalysis,
  setQuickRole,
} from './squad-ui.js';
import {admin, member} from './session.js';
import {inboxLink, mountMail, noticeFeed, messageLink} from './mail-entry.js';
import {loadMail, mailURL} from './mail-api.js';
import {directoryButton, liveTeams} from './pool-people.js';
import {
  demoTeam, roundParticipation, memberAnnouncements, memberTopic, unreadNewsIds, unreadTopicIds,
  markMemberRead, localTopics, topicComments, memberLikes, toggleMemberLike, addMemberTopic,
  addMemberComment, memberSummary, myTeamPanel, registrationDetails, rosterMember, topicComposer,
} from './member.js';

const app = document.querySelector('#app');
const overlays = document.querySelector('#overlays');
const notices = document.querySelector('#notifications');
const params = new URLSearchParams(location.search);
const isDemo = location.pathname === '/demo';
const isEnhanced = params.get('prototype') === '1';
const isMember = member || params.get('tab') === 'myTeam';
if (isMember && !member) location.replace(sitePath(location.pathname, {...Object.fromEntries(params), member:true}));
const demoPath = sitePath('/demo', {member:isMember});
const filterDefaults = {status:'Any', skills:[], size:'Any', spots:'Any', sort:'Recommended'};
const coming = ['coming-soon','Coming soon','Soon',''];
const primaryTabs = isMember ? [...tabs,['myTeam','My team','My team','']] : tabs;
const allTabs = [...primaryTabs,coming];
const poolTeams = isMember ? [demoTeam,...teams] : teams;
const poolAnnouncements = isMember ? [...memberAnnouncements,...announcements] : announcements;
const state = {
  tab: allTabs.some(([id]) => id === params.get('tab')) ? params.get('tab') : 'announcements',
  teamQuery: params.get('q') || '', registration:'All', filters:{...filterDefaults}, filterDraft:null, skillQuery:'',
  pageSize:24, forumQuery:'', forumSort:'Newest', category:'All', round:1,
  rules:read('round-rules', rounds.map(r => r.rules || [])), editRule:null, settings:false, help:false, tutorial:null,
  dialogs:[], theme:read('pool-theme','dark'), lang:read('pool-lang','en'),
};
const categories = ['All','Rules Q&A','Find teammates','Tips','Off-topic'];
const registrationOptions = ['All','Registered','Not registered'];
const optionGroups = {
  status:['Any','Still competing','Eliminated','Team','Solo'], size:['Any','3 people','4 people','10 people'],
  spots:['Any','1+','2+','3+'], sort:['Recommended','Most open spots','Name A-Z'],
};

const iconBtn = (icon,label,action,attrs='') => '<button type="button" class="icon-button" aria-label="'+label+'" data-action="'+action+'" '+attrs+'>'+draw(icon)+'</button>';
const pill = (label, action, value, active) => '<button type="button" class="pill'+(active?' selected':'')+'" aria-pressed="'+active+'" data-action="'+action+'" data-value="'+escape(value)+'">'+escape(label)+'</button>';
const badge = (label, type='') => '<span class="badge '+type+'">'+escape(label)+'</span>';
const search = (name, value, id, placeholder=name, type='search') => '<label class="search">'+draw('search')+'<input type="'+type+'" aria-label="'+name+'" placeholder="'+placeholder+'" data-field="'+id+'" value="'+escape(value)+'"></label>';
const activeRound = () => rounds[state.round];
const liveClock = (deadline=rounds[1].deadline) => '<span class="inline-clock" data-deadline="'+deadline+'">'+countdown(deadline).compact+'</span>';
const timer = deadline => '<div class="timer" role="timer" data-timer="'+deadline+'">'+countdown(deadline).parts.map((part,i) => '<div><strong>'+part+'</strong><small>'+['days','hrs','min','sec'][i]+'</small></div>').join('')+'</div>';

function poolHeader() {
  const unreadNews = isMember ? unreadNewsIds().length : 0;
  const unreadForum = isMember ? unreadTopicIds().length : 0;
  const counts = {announcements:unreadNews, discussion:unreadForum};
  const modeLink = isMember
    ? '<a role="menuitem" href="'+poolPath+'?tab=announcements">Back to guest view</a>'
    : '<a role="menuitem" href="'+poolPath+'?tab=myTeam&amp;member=1">Try member mode</a>';
  return '<div class="sticky"><div class="nav-shell"><div class="back">'+iconBtn('chevron-left','Back','back')+'</div>'+
    '<div role="tablist" aria-label="Pool sections" class="tabs">'+allTabs.map(([id,name,short,icon]) =>
      '<button type="button" role="tab" id="tab-'+id+'" aria-controls="section-panel" aria-label="'+name+'" aria-selected="'+(id===state.tab)+'" tabindex="'+(id===state.tab?'0':'-1')+'" data-action="tab" data-value="'+id+'">'+(icon?draw(icon):'')+'<span class="short">'+short+'</span><span class="long">'+name+'</span>'+
      (counts[id]?'<span class="member-counter" aria-hidden="true">'+counts[id]+'</span>':'')+'</button>'
    ).join('')+'</div><div class="header-actions"><div class="header-clock" aria-label="Competition summary">'+liveClock()+'</div>'+
    inboxLink('icon-button')+iconBtn('pool-news','Announcements, '+unreadNews+' unread','bell')+'<div class="appearance">'+iconBtn(state.theme==='dark'?'moon':'sun','Toggle theme','theme')+
    '<button class="icon-button" aria-label="Change language / Đổi ngôn ngữ" data-action="lang">'+state.lang.toUpperCase()+'</button></div>'+iconBtn('settings','Settings','settings','aria-haspopup="menu" aria-expanded="'+state.settings+'"')+
    (state.settings ? '<div class="settings-menu" role="menu" aria-label="Settings"><button role="menuitem" data-action="guide">'+draw('circle-help')+'How this pool works</button>'+modeLink+'</div>':'')+
    '</div></div></div>';
}

function roundSummary() {
  return '<section class="round-summary" aria-label="CURRENT ROUND"><div><p class="kicker">CURRENT ROUND</p><h2>Build Phase</h2><p>Submission deadline · 19/12/2026 21:00</p></div>'+
    '<div class="compact-time">'+liveClock()+'<small>left</small></div></section>';
}
function visitor() {
  return '<div class="visitor"><p><strong>You’re viewing as a visitor</strong></p><p>Registration is closed. You can follow teams, rounds and announcements, but can’t join a team or submit.</p></div>';
}

function desktopHighlights() {
  const unread = isMember ? unreadNewsIds() : [];
  return '<div class="wide-summary"><section class="desktop-round" aria-label="CURRENT ROUND"><header><p class="kicker">CURRENT ROUND</p>'+
    '<span class="phase-progress" role="img" aria-label="Progress: step 3 of 4"><i></i><i></i><i></i><i></i></span></header>'+
    '<div><h2>Build Phase</h2><p>Submission deadline · 19/12/2026 21:00</p></div>'+timer(rounds[1].deadline)+
    '<div class="desktop-rules"><button class="pill" data-action="round-rules">Rules</button>'+
    (isMember?'<button class="member-button" data-action="member-round" data-value="1">View submission</button>':'')+'</div></section>'+
    '<section class="desktop-team"><h2 class="kicker">MY TEAM</h2>'+(isMember?memberSummary():visitor())+'</section>'+
    '<section class="desktop-news"><header><h2 class="kicker">ANNOUNCEMENTS</h2><button data-action="see-all">See all →</button></header><ul>'+
    poolAnnouncements.slice(0,3).map(item=>'<li><button data-action="announcement" data-value="'+item.id+'"><strong>'+escape(item.title)+'</strong><small>'+
      escape(item.category||'General')+' · '+item.date+(unread.includes(item.id)?' · Unread':'')+'</small></button></li>').join('')+'</ul></section></div>';
}

function render() {
  if (isDemo) {
    app.innerHTML = renderCheck();
    setupCheck(app);
    return;
  }
  document.documentElement.dataset.theme=state.theme;
  document.documentElement.lang=state.lang;
  const panel = {announcements:announcementsPanel, teams:teamsPanel, rounds:roundsPanel, discussion:discussionPanel, myTeam:myTeamPanel, 'coming-soon':comingSoon}[state.tab];
  app.innerHTML = poolHeader()+'<main class="pool"><header class="event-title"><p><i></i>Build Phase · in progress</p>'+
    '<div class="pool-event-links"><h1><button data-action="info">HACK@HUSTLY <span>'+draw('pool-info')+'</span></button></h1>'+
    '<div class="pool-connect">'+directoryButton()+'<a class="pool-people-link" href="'+escape(sitePath('/people',{member:isMember,tab:state.tab,...(isEnhanced?{prototype:'1'}:{})}))+'">'+draw('users')+' Find teammates '+draw('arrow-up-right')+'</a></div></div></header>'+
    (isMember?'<p class="member-mode-note">'+(admin?poolText('Demo quản trị viên','Admin demo'):poolText('Demo thành viên','Member demo'))+' · '+poolText('Tin nhắn và thông báo được lưu trên máy chủ demo.', 'Messages and announcements are stored on the demo server.')+'</p>':'')+desktopHighlights()+
    (state.tab === 'teams' ? '<div class="mobile-summary">'+roundSummary()+(isMember?memberSummary():visitor())+'</div>' : '')+
    '<hr class="main-divider"><div id="section-panel" role="tabpanel" aria-labelledby="tab-'+state.tab+'">'+panel()+'</div></main>'+support();
  localize(app);
  mountMail();
  updateHeaderClock();
  renderOverlays();
  hydratePoolSquad();
}
const poolHackContest = siteContests.find(c => c.slug === eventUrl.slice(3)) ?? siteContests[0];
let poolPeopleCache = null;
async function hydratePoolSquad(force = false) {
  const mount = app.querySelector('#pool-squad-mount');
  if (!mount) return;
  poolPeopleCache = await loadPeopleData(force);
  mount.innerHTML = renderSquadBuilderSection(poolHackContest, poolPeopleCache, {
    peopleHref: sitePath('/people', { member: isMember, tab: state.tab, contest: poolHackContest.slug }),
    compact: true,
  });
}
function localize(element) {
  if (state.lang==='vi') translate(element);
}

function meta(item, unread=false) {
  return '<div class="meta">'+(unread?'<span class="member-status">Unread</span>':'')+
    (item.pinned?badge('Pinned','solid'):'')+badge(item.category||'General')+'<time>'+item.date+'</time></div>';
}
function attachment(item) {
  return item.image ? '<ul class="attachments" aria-label="Attachments"><li><button type="button" class="thumb" aria-label="Open image 1 of 1" data-action="image" data-value="'+item.id+'"><img alt="" src="'+item.image+'"></button></li></ul>' : '';
}
function announcementsPanel() {
  const unread = isMember ? unreadNewsIds() : [];
  return '<section class="news column"><h2>Announcements</h2>'+noticeFeed('hack',admin)+'<div class="pills" role="group" aria-label="Filter announcements">'+pill('All','announcement-filter','all',true)+'</div>'+
    '<ul class="announcements">'+poolAnnouncements.map(item => '<li class="announcement surface"><button type="button" class="announcement-body'+(item.image?' with-image':'')+'" data-action="announcement" data-value="'+item.id+'">'+meta(item,unread.includes(item.id))+
      '<h3>'+escape(item.title)+'</h3><p>'+escape(item.body)+'</p><span class="read-more">Read more'+draw('chevron-right')+'</span></button>'+attachment(item)+'</li>').join('')+'</ul></section>';
}

function filterTeams(filters=state.filters, registration=state.registration) {
  const query = state.teamQuery.trim().toLocaleLowerCase();
  const matching = poolTeams.filter(t =>
    (!query || [t.name,t.motto].some(s => s.toLocaleLowerCase().includes(query))) &&
    (registration === 'All' || t.registered === (registration === 'Registered')) &&
    (filters.status !== 'Still competing' || (t.registered && !t.eliminated)) &&
    (filters.status !== 'Eliminated' || t.eliminated) &&
    (filters.status !== 'Solo' || t.members === 1) &&
    (filters.status !== 'Team' || t.members > 1) &&
    (!filters.skills.length || filters.skills.includes(t.skill)) &&
    (filters.size === 'Any' || t.size === parseInt(filters.size,10)) &&
    (filters.spots === 'Any' || t.size-t.members >= parseInt(filters.spots,10))
  );
  if (filters.sort === 'Name A-Z') matching.sort((a,b)=>a.name.localeCompare(b.name,'vi'));
  if (filters.sort === 'Most open spots') matching.sort((a,b)=>(b.size-b.members)-(a.size-a.members));
  return matching;
}
function teamStage(t) {
  if (t.id===demoTeam.id) return badge('Registered','solid');
  return t.eliminated ? badge('Eliminated','solid') : t.registered ? badge('★ Build Phase','build') : '';
}
function avatar(t, large=false) {
  if (t===demoTeam) return '<span class="member-initial" aria-hidden="true">'+t.initials+'</span>';
  return '<span class="avatar tone-'+(t.id%6)+(large?' large':'')+'">'+escape(t.initials)+'</span>';
}
function teamResults() {
  const found = filterTeams();
  const rows = found.slice(0,state.pageSize).map(t => '<li><button type="button" class="team-row" data-action="team" data-value="'+t.id+'">'+
    avatar(t)+'<span class="row-copy"><span class="team-name"><strong>'+escape(t.name)+'</strong>'+teamStage(t)+'</span>'+
    (t.motto?'<span class="team-motto">'+escape(t.motto)+'</span>':'')+'</span><span class="spots">'+t.members+'/'+t.size+'</span>'+
    '<span class="sr-only">Get to know</span>'+draw('chevron-right')+'</button></li>');
  return !rows.length ? '<p class="empty surface">No teams match your filters.</p>' :
    '<ul class="data-list surface">'+rows.join('')+'</ul>'+
    (found.length>state.pageSize?'<button class="pill more" data-action="more">Show more · '+(found.length-state.pageSize)+' left</button>':'');
}
function teamsPanel() {
  const active = Object.entries(state.filters).filter(([key,value]) => key==='skills'?value.length:value!==filterDefaults[key]).length + Number(state.registration!=='All');
  return liveTeams()+'<section class="teams column"><div id="pool-squad-mount"></div><div class="section-heading"><h2>All teams in the pool</h2><p id="team-count">'+filterTeams().length+' of '+poolTeams.length+' teams</p></div>'+
    '<p class="sample-team-note">'+draw('info')+' '+poolText('Dữ liệu mẫu · Các tên thành viên dưới đây chỉ để minh họa.', 'Sample teams · Member names below are illustrative.')+'</p>'+
    search('Search teams',state.teamQuery,'teams')+'<div class="filter-bar"><div class="segments">'+registrationOptions.map(x=>pill(x,'registration',x,x===state.registration)).join('')+
    '</div><button class="pill filter" data-action="filter">'+draw('list-filter')+' Filter'+(active?' <span>'+active+'</span>':'')+'</button></div>'+
    '<div id="team-results">'+teamResults()+'</div></section>';
}

function roundRules() {
  const rules = state.rules[state.round];
  if (isMember) {
    const published = activeRound().rules ?? [];
    return '<section class="surface rules"><h3 class="kicker">Round rules</h3>'+
      (published.length?'<ul>'+published.map(rule=>'<li>'+escape(rule)+'</li>').join('')+'</ul>':'<p>'+escape(activeRound().empty)+'</p>')+'</section>';
  }
  const edit = (item,i) => '<form class="rule-form" data-form="rule" data-index="'+i+'"><input name="rule" required maxlength="500" aria-label="'+(i===-1?'New rule':'Rule')+'" placeholder="Write one rule for this round" value="'+escape(item)+'"><button class="pill selected" type="submit" '+(item?'':'disabled')+'>'+(i===-1?'Add':'Save')+'</button><button class="pill" data-action="rule-cancel" type="button">Cancel</button></form>';
  return '<section class="surface rules"><h3 class="kicker">Round rules</h3>'+
    (rules.length?'<ul>'+rules.map((rule,i)=>'<li>'+(state.editRule===i?edit(rule,i):escape(rule)+' <button class="edit-rule" aria-label="Edit rule" data-action="rule-edit" data-value="'+i+'">'+draw('pencil')+'</button>')+'</li>').join('')+'</ul>':
      '<p>'+escape(activeRound().empty)+'</p>')+
    (state.editRule===-1?edit('',-1):'<button class="pill" data-action="rule-edit" data-value="-1">Add rule</button>')+'</section>';
}
function roundsPanel() {
  const round = activeRound();
  const phase = ['completed','ongoing','upcoming'];
  return '<div class="round-layout"><nav aria-label="Contest rounds"><h2 class="kicker">Contest rounds</h2><ul>'+
    rounds.map((r,i)=>'<li><button class="round-nav'+(i===state.round?' current':'')+'" data-action="round" data-value="'+i+'">'+
      '<span class="round-index '+phase[i]+'">'+(i===0?'✓':i+1)+'</span><span class="row-copy"><strong>'+r.name+'</strong><small>'+r.dates+'</small></span>'+badge(r.status,phase[i])+'</button></li>').join('')+
    '</ul></nav><article><header><h2>'+round.name+'</h2>'+badge(round.status==='Ongoing'?'Live':round.status,phase[state.round])+'</header>'+
    '<div class="round-details"><section class="surface"><h3 class="kicker">Schedule</h3><dl><div><dt>Opens</dt><dd>'+round.opens+'</dd></div><div><dt>Submission deadline</dt><dd>'+round.closes+'</dd></div></dl></section>'+
    (round.deadline?'<section class="surface time-card"><h3 class="kicker">'+(state.round===1?'Time left to submit':'Opens in')+'</h3>'+timer(round.deadline)+'</section>':'')+
    '</div>'+(isMember?memberRoundDetails():'')+(isEnhanced&&state.round===1?'<section class="surface rules"><h3>Rà hồ sơ trước khi nộp</h3><p>Đối chiếu hồ sơ và Founder memo theo booklet.</p><a class="pill selected" href="'+demoPath+'">'+draw('sparkles')+' Rà hồ sơ</a></section>':'')+
    roundRules()+(isMember?roundAnnouncements():'')+'</article></div>';
}
function memberRoundDetails() {
  const content = [
    '<button class="member-button" data-action="member-registration">View registration</button>',
    '<p>Not submitted</p><a class="member-button" href="'+demoPath+'">Open the prototype checklist</a>',
    '',
  ];
  return '<section class="member-card"><h3>Your participation</h3><p>'+roundParticipation[state.round]+'</p>'+content[state.round]+'</section>';
}
function roundAnnouncements() {
  const items = poolAnnouncements.filter(item=>item.round===state.round);
  if (!items.length) return '';
  return '<section class="member-card"><h3>Announcements for this round</h3><ul class="member-list">'+
    items.map(item=>'<li><button data-action="announcement" data-value="'+item.id+'"><b>'+escape(item.title)+'</b>'+
      '<small>'+item.date+'</small>'+draw('chevron-right')+'</button></li>').join('')+'</ul></section>';
}
function comingSoon() {
  const cards=[
    ['book-open','Documents','Rules, guides and templates will be collected here.'],
    ['folder-kanban','Project library','Browse past winning projects for inspiration.'],
  ];
  return '<section class="coming-grid">'+cards.map(([icon,title,detail])=>'<article>'+draw(icon)+badge('In development','solid')+'<h2>'+title+'</h2><p>'+detail+'</p></article>').join('')+'</section>';
}

function forumResults() {
  const query = state.forumQuery.trim().toLocaleLowerCase();
  const found = forumTopics().filter(topic=>(state.category==='All'||topic.category===state.category)&&
    (!query || (topic.title+' '+topic.body).toLocaleLowerCase().includes(query)));
  const unread = isMember ? unreadTopicIds() : [];
  const likes = isMember ? memberLikes() : {};
  const commentCount = topic=>topicComments(topic,isMember).length;
  if (state.forumSort==='Popular') found.sort((a,b)=>Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||
    commentCount(b)+Number(Boolean(likes[b.id]))-commentCount(a)-Number(Boolean(likes[a.id])));
  return found.length?'<ul class="surface data-list">'+found.map(topic=>'<li><button class="topic-row" data-action="topic" data-value="'+topic.id+'">'+topicAvatar(topic)+
    '<span class="row-copy"><span class="meta">'+(topic.pinned?badge('⚐ Pinned','solid'):'')+badge(topic.category)+
    (unread.includes(topic.id)?'<span class="member-status">New activity</span>':'')+'</span><strong>'+escape(topic.title)+'</strong>'+
    '<span class="topic-preview">'+escape(topic.body)+'</span><span class="topic-by">'+topicAuthor(topic)+' · '+topic.when+
    '<span>'+draw('message-square')+' '+commentCount(topic)+'</span><span>'+draw('heart')+' '+Number(Boolean(likes[topic.id]))+'</span></span></span></button></li>').join('')+'</ul>':
    '<p class="empty">No topics yet.</p>';
}
function forumTopics() {
  return isMember ? [memberTopic,...localTopics(),...topics] : topics;
}
function topicAuthor(topic) {
  return topic.local?'<b>'+escape(topic.author)+'</b>':'<b>hustly team</b> '+badge('BTC','btc');
}
function topicAvatar(topic) {
  return topic.local?'<span class="member-initial" aria-hidden="true">'+escape(topic.author[0])+'</span>':organizerAvatar();
}
function organizerAvatar() {
  return '<span class="avatar organizer" aria-hidden="true"><img alt="" src="/assets/organizer.png"></span>';
}
function discussionPanel() {
  return '<section class="discussion column"><div class="section-heading forum-heading"><div><h2>Discussion</h2><p>Ask questions, find teammates and share experience with everyone in the pool.</p></div>'+
    (isMember?'<button class="member-button primary" data-action="new-topic">New topic</button>':'<button class="pill sign-in" data-action="sign-in">Sign in</button>')+'</div><div class="forum-tools">'+
    search('Search topics',state.forumQuery,'forum','Search topics','text')+'<div class="segments">'+['Newest','Popular'].map(x=>pill(x,'forum-sort',x,state.forumSort===x)).join('')+'</div></div>'+
    '<div class="pills categories">'+categories.map(x=>pill(x,'category',x,x===state.category)).join('')+'</div><div id="forum-results">'+forumResults()+'</div></section>';
}
function support() {
  return '<div class="support">'+(state.help?'<aside class="support-menu" aria-label="Support links"><div><span>Also on</span>'+
    [['Facebook','https://www.facebook.com/hhhustly.space','facebook'],['Instagram','https://www.instagram.com/hustly.space/','instagram'],['Threads','https://www.threads.com/@hustly.space','at-sign']].map(([label,url,icon])=>'<a aria-label="'+label+'" href="'+url+'" target="_blank" rel="noopener noreferrer">'+draw(icon)+'</a>').join('')+
    '</div><a class="discord-link" href="https://discord.gg/vmutnbA5b" target="_blank" rel="noopener noreferrer">'+draw('messages-square')+'<span><b>Discord</b> '+badge('Preferred','solid')+'<small>Fastest replies · contestant community</small></span>'+draw('external-link')+'</a></aside>':'')+
    '<button aria-label="Support" aria-expanded="'+state.help+'" class="support-button" data-action="support">'+draw(state.help?'x':'message-circle')+'</button></div>';
}

function open(type, id) {
  state.dialogs.push({type,id, focus:document.activeElement});
  if (isMember && (type==='announcement'||type==='topic')) markMemberRead(type,id);
  if (type==='filter') {
    state.filterDraft = {...state.filters,skills:[...state.filters.skills],registration:state.registration};
    state.skillQuery = '';
  }
  renderOverlays();
  const layer = overlays.lastElementChild;
  (layer?.querySelector(type==='new-topic'?'[name=title]':'button, input'))?.focus({preventScroll:true});
}
function close() {
  const previous = state.dialogs.pop();
  const updateReadIndicators = isMember && ['announcement','topic'].includes(previous?.type);
  if (updateReadIndicators) render();
  else renderOverlays();
  if (previous?.focus.isConnected) previous.focus.focus({preventScroll:true});
  else if (state.dialogs.length) overlays.lastElementChild?.querySelector('button, input')?.focus({preventScroll:true});
  else if (updateReadIndicators) document.querySelector('[data-action="'+previous.type+'"][data-value="'+CSS.escape(previous.id)+'"]')?.focus({preventScroll:true});
}
function memberDialog(title, content) {
  return ['member-dialog',title,'<header><h2>'+escape(title)+'</h2>'+iconBtn('x','Close','close')+'</header><div class="dialog-scroll">'+content+'</div>'];
}

// Pool rosters have placeholder names only. Show the opt-in sample used for
// each slot before opening its thread, without guessing any real identity.
const samplePeers = ['demo-ha-my', 'demo-minh-khoi', 'demo-khanh-linh', 'demo-tu-lam', 'demo-an-nhien', 'demo-bao-son'];
const poolText = (vi, en) => state.lang === 'vi' ? vi : en;
function sampleSlot(index) {
  const peer = samplePeers[index % samplePeers.length];
  return `<div class="roster-profile" data-sample="${peer}">${poolText('Đang tải hồ sơ mẫu…', 'Loading sample profile…')}</div>`;
}

async function showSample(container) {
  const peer = container.dataset.sample;
  let person;
  try {
    const directory = member ? await loadMail() : await (await fetch('/api/people')).json();
    person = directory.people.find(p => p.sample && p.id === peer);
  } catch { /* The dialog can retry without closing. */ }
  if (!container.isConnected) return;
  if (!person?.cv) {
    container.innerHTML = `<p>${poolText('Không tải được hồ sơ mẫu.', 'Could not load the sample profile.')}</p>
      <button class="member-button">${poolText('Thử lại', 'Retry')}</button>`;
    container.querySelector('button').onclick = () => showSample(container);
    return;
  }
  const { name, headline, skills, summary } = person.cv;
  const initials = name.split(' ').map(word => word[0]).join('');
  container.innerHTML = `<div class="roster-id">
    <span class="avatar" aria-hidden="true">${escape(initials)}</span>
    <div><small>${poolText('Hồ sơ mẫu', 'Sample profile')}</small>
      <strong>${escape(name)}</strong><p>${escape(headline)}</p></div></div>
    <p>${escape(summary)}</p>
    <div class="roster-skills">${skills.map(skill => badge(skill)).join('')}</div>
    <div class="roster-actions">
      ${messageLink(peer)}
      <a href="${escape(mailURL({profile:peer}))}">${poolText('Xem hồ sơ đầy đủ', 'View full profile')} ${draw('arrow-up-right')}</a>
    </div>${member ? directoryButton() : ''}`;
}

function topicReactions(label, key, likes) {
  const pressed = Boolean(likes[key]);
  return '<button class="pill" type="button" aria-label="'+label+'" '+(isMember?'aria-pressed="'+pressed+'" ':'')+
    'data-action="like" data-value="'+escape(key)+'">'+draw('heart')+' '+Number(pressed)+'</button>';
}
function dialog(type,id) {
  if (type==='member-registration') return memberDialog('View registration',registrationDetails());
  if (type==='member-profile') {
    const person = rosterMember(id);
    return memberDialog(person.name,'<p class="member-status">'+person.role+'</p><dl class="member-fields"><dt>Skillsets</dt><dd>'+person.skills+'</dd></dl>'+sampleSlot(Number(id)));
  }
  if (type==='new-topic') return memberDialog('New topic',topicComposer(categories.slice(1)));
  if (type==='announcement') {
    const item=poolAnnouncements.find(a=>a.id===id);
    return ['announcement-dialog',item.title,'<header>'+meta(item)+'<h2>'+escape(item.title)+'</h2>'+iconBtn('x','Close','close')+'</header><div class="dialog-scroll"><div class="announcement-text">'+
      (memberAnnouncements.includes(item)?linkify(item.body):escape(item.body))+'</div>'+attachment(item)+'</div>'];
  }
  if (type==='image') {
    const item=announcements.find(a=>a.id===id);
    return ['lightbox','Images of "'+item.title+'"',iconBtn('x','Close','close')+'<img alt="Image 1 of 1: '+escape(item.title)+'" src="'+item.image+'">'];
  }
  if (type==='filter') {
    const options = (key,label) => '<div class="filter-group"><h3 class="kicker">'+label+'</h3><div class="pills">'+optionGroups[key].map(x=>pill(x,'filter-'+key,x,state.filterDraft[key]===x)).join('')+'</div></div>';
    return ['filter-dialog','Filter teams','<header><h2>Filter teams</h2><button data-action="filter-reset">Reset</button></header>'+
      options('status','Status')+'<div class="filter-group"><h3 class="kicker">Looking for</h3>'+search('Looking for',state.skillQuery,'skills','Search skills...')+'<div class="pills" id="skill-options">'+skillOptions()+'</div></div>'+
      options('size','Team size')+options('spots','Open spots')+options('sort','Sort by')+
      '<button class="wide-button" data-action="filter-apply">See '+filterTeams(state.filterDraft,state.filterDraft.registration).length+' teams</button>'];
  }
  if (type==='team') {
    const t=poolTeams.find(team=>String(team.id)===String(id));
    if (t===demoTeam) {
      return memberDialog(demoTeam.name,'<p class="member-status">Roster locked</p><p>'+demoTeam.motto+'</p>'+
        '<button class="member-button" data-action="member-registration">View registration</button>');
    }
    return ['team-dialog',t.name,'<div class="modal-art"></div>'+iconBtn('x','Close','close')+'<div class="dialog-scroll team-detail">'+avatar(t,true)+
      '<div class="team-name"><h2>'+escape(t.name)+'</h2>'+teamStage(t)+'</div><p>'+escape(t.motto)+'</p>'+
      '<div class="member-label kicker">Members <span>'+t.members+'/'+t.size+'</span></div>'+
      '<ul class="members">'+Array.from({length:t.members},(_,i)=>'<li><button data-action="profile" data-value="'+(i+1)+'"><span class="avatar tone-'+i+'">M'+(i+1)+'</span>Member '+(i+1)+'</button>'+(i===0?badge('Lead','solid'):'')+'</li>').join('')+'</ul></div>'+
      '<footer><p>'+(t.registered?'This team has already registered, so it cannot take new members.':'Registration is closed. Requesting to join is unavailable.')+'</p><button class="wide-button" disabled>Request to join</button></footer>'];
  }
  if (type==='profile') {
    const team = state.dialogs.find(item => item.type === 'team');
    const index = Number(team.id) + Number(id) - 1;
    return memberDialog(poolText('Thành viên ', 'Member ') + id, sampleSlot(index));
  }
  if (type==='topic') {
    const t=forumTopics().find(a=>a.id===id);
    const comments=topicComments(t,isMember);
    const likes=isMember?memberLikes():{};
    const composer='<form class="member-comment" data-form="member-comment" data-topic="'+escape(t.id)+'">'+
      '<label><span class="sr-only">Write a comment</span><textarea name="body" placeholder="Write a comment…" maxlength="2000" rows="2" required></textarea></label>'+
      '<button class="member-button primary" type="submit" disabled>Send</button></form>';
    return ['topic-dialog',t.title,'<header>'+badge(t.category)+iconBtn('x','Close','close')+'</header><div class="dialog-scroll"><h2>'+escape(t.title)+'</h2>'+
      '<div class="author">'+topicAvatar(t)+'<span>'+topicAuthor(t)+'<small>'+t.when+'</small></span></div>'+
      '<p>'+linkify(t.body)+'</p><div class="reactions">'+topicReactions('Like topic',t.id,likes)+'<span>'+comments.length+(comments.length===1?' comment':' comments')+'</span></div>'+
      (comments.length?'<ul class="comments">'+comments.map((comment,i)=>'<li><span class="avatar tone-'+(i%6)+'">'+(i+1)+'</span><div><b>'+
      escape(comment.author)+'</b><p>'+escape(comment.body)+'</p>'+topicReactions('Like comment '+(i+1),t.id+'/'+comment.id,likes)+'</div></li>').join('')+'</ul>':'<p class="empty">No comments yet.</p>')+
      '</div><footer>'+(isMember?composer:'You are viewing as a guest. Sign in to join the discussion.')+'</footer>'];
  }
  return ['info-dialog','HACK@HUSTLY','<div class="modal-art"></div>'+iconBtn('x','Close','close')+
    '<div class="dialog-scroll info-content"><div class="event-avatar"></div><h2>HACK@HUSTLY</h2><p>hustly.space</p>'+badge('Hà Nội','solid')+
    '<div class="info-deadline">'+draw('alarm-clock')+'<div><small>Applications closed</small><b>20:00 · Sun, 13/12/2026</b></div></div>'+
    '<dl><div><dt>Duration</dt><dd>29/11 – 20/12</dd></div><div><dt>Team size</dt><dd>2–3 people</dd></div><div><dt>Open to</dt><dd>High School Student, University Student, Professional</dd></div></dl>'+
    '<section><h3>About</h3><p>'+escape(about)+'</p></section><section><h3>Prizes</h3><ul><li><b>Winner</b> · 2.000.000 VND Cash Prize</li><li><b>2nd Prize</b> · 1.000.000 VND Cash Prize</li><li><b>3rd Prize</b> · 500.000 VND Cash Prize</li><li><b>All Participants</b> · Certificate of Participation, Featured on hustly, Free Workshop, Judge Feedback</li></ul></section>'+
    '<section><h3>Organizers</h3><p>hustly team</p><a href="https://www.linkedin.com/company/hustly4real/" target="_blank" rel="noopener noreferrer">LinkedIn</a></section>'+
    '<section><h3>Links</h3><p><a href="https://discord.gg/XDvgrMPsV" target="_blank" rel="noopener noreferrer">Website · discord.gg/XDvgrMPsV</a></p><a href="https://www.instagram.com/hustly.space/" target="_blank" rel="noopener noreferrer">Instagram</a></section></div>'+
    '<footer><a class="wide-button" href="'+sitePath(eventUrl,{member:isMember})+'">Go to event page '+draw('chevron-right')+'</a></footer>'];
}
function skillOptions() {
  const query=state.skillQuery.trim().toLowerCase();
  return skills.filter(s=>s.toLowerCase().includes(query)).slice(0,8).map(s=>pill(s,'filter-skill',s,state.filterDraft.skills.includes(s))).join('');
}
function renderOverlays() {
  const tour = state.tutorial;
  overlays.innerHTML = (tour===null?'':renderGuide(tour))+
    state.dialogs.map(({type,id},i) => {
      const [className, label, body] = dialog(type,id);
      return '<div class="overlay '+className+'-overlay" data-action="backdrop"'+(i<state.dialogs.length-1?' inert':'')+'>'+
        '<section class="dialog '+className+'" role="dialog" aria-modal="true" aria-label="'+escape(label)+'">'+body+'</section></div>';
    }).join('');
  localize(overlays);
  const sample = overlays.querySelector('[data-sample]');
  if (sample) showSample(sample);
  app.inert = state.dialogs.length > 0;
  document.body.classList.toggle('locked',state.dialogs.length>0);
}
function renderGuide(i) {
  const [part, title, text] = guide[i];
  return '<aside class="guide guide-'+i+'" role="dialog" aria-label="How this pool works"><header><div class="progress">'+guide.map((_,n)=>'<button aria-label="Step '+(n+1)+'" data-action="guide-step" data-value="'+n+'" class="'+(n<=i?'reached':'')+'"></button>').join('')+'</div><span>Step '+(i+1)+'/5</span>'+
    iconBtn('x','Close','guide-close')+'</header><div class="guide-copy"><b class="step-index">'+(i+1)+'</b><div><h3 class="kicker">'+part+'</h3><strong>'+title+'</strong><p>'+text+'</p></div></div>'+
    '<footer>'+(i>0?'<button data-action="guide-step" data-value="'+(i-1)+'">Back</button>':'<span></span>')+
    '<button class="next" data-action="'+(i===4?'guide-close':'guide-step')+'" data-value="'+(i+1)+'">'+(i===4?'Got it':'Next')+'</button></footer></aside>';
}

function refreshFilter() {
  renderOverlays();
}
function updateTeamResults() {
  document.querySelector('#team-count').textContent = filterTeams().length+' of '+poolTeams.length+' teams';
  localize(document.querySelector('#team-count'));
  document.querySelector('#team-results').innerHTML = teamResults();
  localize(document.querySelector('#team-results'));
}
function updateForumResults() {
  document.querySelector('#forum-results').innerHTML = forumResults();
  localize(document.querySelector('#forum-results'));
}
function setTab(tab, push=true) {
  if (!allTabs.some(([id])=>id===tab)) return;
  const oldTab = state.tab;
  state.tab=tab;
  state.settings=false;
  const url = new URL(location.href);
  url.searchParams.set('tab',tab);
  if (isMember) url.searchParams.set('member','1');
  history[push?'pushState':'replaceState'](null,'',url);
  render();
  if (oldTab !== tab) window.scrollTo(0,0);
}
function startGuide(i) {
  state.tutorial=i;
  setTab(guide[i][3],false);
  overlays.querySelector('.guide button')?.focus({preventScroll:true});
}
function notify(message) {
  notices.textContent=message;
  clearTimeout(notify.timer);
  notify.timer=setTimeout(()=>notices.textContent='',2800);
}
function updateHeaderClock() {
  document.querySelector('.header-clock')?.classList.toggle('show',window.scrollY>120);
}

const actions = {
  back:()=>location.assign(sitePath('/', {member:isMember})),
  tab:setTab, bell:()=>setTab('announcements'),
  'see-all':()=>{setTab('announcements');document.querySelector('#section-panel').scrollIntoView({block:'start'});},
  'round-rules':()=>{state.round=0;setTab('rounds');document.querySelector('.rules')?.scrollIntoView({block:'nearest'});},
  theme:()=>{state.theme=state.theme==='dark'?'light':'dark';save('pool-theme',state.theme);render();},
  lang:()=>{state.lang=state.lang==='en'?'vi':'en';save('pool-lang',state.lang);render();},
  settings:()=>{state.settings=!state.settings;render(); if(state.settings) document.querySelector('[role=menuitem]')?.focus();},
  support:()=>{state.help=!state.help;render();document.querySelector('.support-button')?.focus({preventScroll:true});},
  guide:()=>startGuide(0), 'guide-step':v=>startGuide(Number(v)),
  'guide-close':()=>{state.tutorial=null;renderOverlays();},
  info:()=>open('info'), announcement:v=>open('announcement',v), image:v=>open('image',v),
  'announcement-filter':()=>{}, close, backdrop:close, filter:()=>open('filter'),
  registration:v=>{state.registration=v;state.pageSize=24;render();},
  'filter-reset':()=>{state.filterDraft={...filterDefaults,registration:'All'};state.skillQuery='';refreshFilter();},
  'filter-apply':()=>{
    const {registration,...filters}=state.filterDraft;
    state.registration=registration;state.filters=filters;state.pageSize=24;
    close();render();
  },
  'filter-skill':v=>{const selected=state.filterDraft.skills;state.filterDraft.skills=selected.includes(v)?selected.filter(s=>s!==v):[...selected,v];refreshFilter();},
  more:()=>{state.pageSize+=24;updateTeamResults();}, team:v=>open('team',v), profile:v=>open('profile',v),
  round:v=>{state.round=Number(v);state.editRule=null;render();},
  'rule-edit':v=>{state.editRule=Number(v);render();document.querySelector('.rule-form input')?.focus({preventScroll:true});},
  'rule-cancel':()=>{state.editRule=null;render();},
  'member-round':v=>{
    state.round=Number(v);
    setTab('rounds');
    document.querySelector('.round-layout article')?.scrollIntoView({block:'start'});
  },
  'member-team':()=>{setTab('teams');open('team',demoTeam.id);},
  'member-registration':()=>open('member-registration'),
  'member-profile':v=>open('member-profile',v),
  'new-topic':()=>open('new-topic'),
  'forum-sort':v=>{state.forumSort=v;render();}, category:v=>{state.category=v;render();}, topic:v=>open('topic',v),
  'sign-in':()=>location.assign(sitePath('/auth/login', {next:location.pathname + location.search})),
  like:(key,button)=>{
    if (!isMember) {
      notify('Sign in to join the discussion.');
      return;
    }
    const pressed = toggleMemberLike(key);
    button.setAttribute('aria-pressed',String(pressed));
    button.innerHTML=draw('heart')+' '+Number(pressed);
  },
};
Object.keys(optionGroups).forEach(k=>actions['filter-'+k]=v=>{state.filterDraft[k]=v;refreshFilter();});

if (!isDemo) {
  document.addEventListener('click', async event=>{
    const roleBtn = event.target.closest('[data-squad-role]');
    if (roleBtn) {
      setQuickRole(roleBtn.dataset.squadRole);
      await hydratePoolSquad();
      return;
    }
    const inviteBtn = event.target.closest('[data-squad-invite]');
    if (inviteBtn) {
      inviteBtn.disabled = true;
      try {
        poolPeopleCache = await inviteTeammate(inviteBtn.dataset.squadInvite, getQuickRole() || 'tech', inviteBtn.dataset.contestSlug);
        await hydratePoolSquad();
      } catch {
        inviteBtn.disabled = false;
      }
      return;
    }
    const analyzeBtn = event.target.closest('[data-squad-analyze]');
    if (analyzeBtn) {
      const peopleData = poolPeopleCache ?? await loadPeopleData();
      const profile = getActiveProfile(peopleData);
      if (!profile) return;
      const squad = buildSquadForContest(poolHackContest, profile, peopleData.people ?? []);
      const resultBox = analyzeBtn.closest('.squad-builder')?.querySelector('.squad-ai-result');
      analyzeBtn.disabled = true;
      if (resultBox) resultBox.innerHTML = '<p class="squad-loading">Đang phân tích đội hình bằng Gemini…</p>';
      try {
        const analysis = await requestSquadAnalysis(poolHackContest, squad, profile);
        if (resultBox) resultBox.innerHTML = renderAnalysisHtml(analysis);
      } catch (error) {
        if (resultBox) resultBox.innerHTML = `<p class="squad-error" role="alert">${escape(error.message)}</p>`;
      } finally {
        analyzeBtn.disabled = false;
      }
      return;
    }
    const target=event.target.closest('[data-action]');
    if (target?.dataset.action==='backdrop' && target!==event.target) return;
    if (target?.dataset.action==='like') actions.like(target.dataset.value,target);
    else if (target) actions[target.dataset.action]?.(target.dataset.value);
    else if (state.settings&&!event.target.closest('.settings-menu')) {state.settings=false;render();}
  });
  document.addEventListener('input',event=>{
    const field=event.target.dataset.field;
    if (event.target.form?.dataset.form==='rule') {
      event.target.form.querySelector('[type=submit]').disabled=!event.target.value.trim();
    }
    if (event.target.form?.dataset.form==='member-topic') event.target.setCustomValidity('');
    if (event.target.form?.dataset.form==='member-comment') {
      event.target.form.querySelector('[type=submit]').disabled=!event.target.value.trim();
    }
    if (field==='teams') {
      state.teamQuery=event.target.value;state.pageSize=24;
      const url=new URL(location.href);
      if (state.teamQuery) url.searchParams.set('q',state.teamQuery);
      else url.searchParams.delete('q');
      history.replaceState(null,'',url);
      updateTeamResults();
    }
    if (field==='forum') {state.forumQuery=event.target.value;updateForumResults();}
    if (field==='skills') {state.skillQuery=event.target.value;document.querySelector('#skill-options').innerHTML=skillOptions();}
  });
  document.addEventListener('submit',event=>{
    const form=event.target;
    const type=form.dataset.form;
    if (isMember && (type==='member-topic'||type==='member-comment')) {
      event.preventDefault();
      const fields=new FormData(form);
      const body=String(fields.get('body')??'').trim();
      if (type==='member-comment') {
        if (!body || body.length>2000) return;
        addMemberComment(form.dataset.topic,body);
        render();
        const thread=overlays.querySelector('.topic-dialog .dialog-scroll');
        thread.scrollTop=thread.scrollHeight;
        overlays.querySelector('.member-comment textarea')?.focus({preventScroll:true});
        return;
      }
      const title=String(fields.get('title')??'').trim();
      const category=fields.get('category');
      const issue = !title ? ['title','Enter a title.'] : !body ? ['body','Enter a message.'] : null;
      if (issue) {
        const input=form.elements.namedItem(issue[0]);
        input.setCustomValidity(issue[1]);
        input.reportValidity();
        return;
      }
      if (title.length>120 || body.length>2000 || !categories.slice(1).includes(category)) return;
      const id=addMemberTopic({title,body,category,anonymous:fields.has('anonymous')});
      close();
      state.category=category;
      state.forumQuery='';
      render();
      document.querySelector('[data-action="topic"][data-value="'+CSS.escape(id)+'"]').focus({preventScroll:true});
      open('topic',id);
      return;
    }
    if (type!=='rule'||isMember) return;
    event.preventDefault();
    const index=Number(form.dataset.index), value=new FormData(form).get('rule').trim();
    if (!value) return;
    if (index===-1) state.rules[state.round].push(value);
    else state.rules[state.round][index]=value;
    save('round-rules',state.rules);
    state.editRule=null;
    render();
  });
  document.addEventListener('keydown',event=>{
    if (event.target.closest('dialog')) return;
    if (event.key==='Escape') {
      if (state.dialogs.length) close();
      else if (state.tutorial!==null) actions['guide-close']();
      else if (state.settings) {state.settings=false;render();}
      else if (state.help) actions.support();
    }
    const tab=event.target.closest('[role=tab]');
    if (tab && ['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) {
      event.preventDefault();
      const available=matchMedia('(min-width:640px)').matches?allTabs:primaryTabs;
      const here=available.findIndex(([id])=>id===state.tab);
      const next={ArrowRight:(here+1)%available.length,ArrowLeft:(here+available.length-1)%available.length,Home:0,End:available.length-1}[event.key];
      setTab(available[next][0]);
      document.querySelector('#tab-'+state.tab)?.focus();
    }
  });
  window.addEventListener('scroll',updateHeaderClock,{passive:true});
  window.addEventListener('popstate',()=>{
    const url=new URL(location.href), tab=url.searchParams.get('tab')||'announcements';
    state.teamQuery=url.searchParams.get('q')||'';
    state.dialogs=[];
    state.settings=false;
    if (allTabs.some(([id])=>id===tab)) {state.tab=tab;render();}
  });
  setInterval(()=>{
    document.querySelectorAll('[data-deadline]').forEach(el=>el.textContent=countdown(el.dataset.deadline).compact);
    document.querySelectorAll('[data-timer]').forEach(el=>countdown(el.dataset.timer).parts.forEach((part,i)=>el.querySelectorAll('strong')[i].textContent=part));
  },1000);
}
render();

