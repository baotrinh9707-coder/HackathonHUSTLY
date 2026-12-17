export const origin = 'https://www.hustlyspace.com';
export const poolPath = '/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool';
export const briefUrl = 'https://drive.google.com/file/d/135t2lWH7wPybwoQftn5X1wxTCDIu8hdI/view';
export const eventUrl = '/c/6Egf9ne6yu';

export function sitePath(path, { member = false, ...query } = {}) {
  const search = new URLSearchParams(query);
  if (member) search.set('member', '1');
  if (member && typeof location !== 'undefined' && new URLSearchParams(location.search).get('admin') === '1') search.set('admin', '1');
  return search.size ? path + '?' + search.toString() : path;
}

export const tabs = [
  ['teams', 'Teams', 'Teams', 'pool-teams'],
  ['rounds', 'Rounds & submit', 'Rounds', 'pool-rounds'],
  ['announcements', 'Announcements', 'News', 'pool-news'],
  ['discussion', 'Discussion', 'Forum', 'pool-discussion'],
];

export const announcements = [
  {
    id: 'discord', pinned: true, date: '02/12', image: '/assets/discord.png',
    title: '📌 Make sure to join our Discord: Kickoff happens there',
    body: `Hi all teams,

If you've already registered for HACK@HUSTLY, make sure you've joined our Discord. You won't want to miss anything!

👉 Join our Discord now: https://discord.gg/FDp48sQzC

Discord is our main channel for the whole hackathon. Kickoff takes place there, and we'll also use it to share the challenge brief, timeline and rules, and to answer your questions.

🗓 Kickoff: TBU, 16/12/2026 on Discord

⚠️ Please note:
* Every team member needs to join, not just the team lead.
* Having trouble joining? Reply to this announcement or reach us at any of our social medias.

See you at Kickoff! 🚀

The hustly team`,
  },
  {
    id: 'welcome', pinned: true, date: '02/12', image: '/assets/welcome.jpg',
    title: '👋 Welcome to HACK@HUSTLY',
    body: `Hi everyone,

Welcome to HACK@HUSTLY! We're really glad to have you here.

What is hustly?
hustly is where people find competitions, discover teammates, and build winning teams. We bring hundreds of competitions together in one place, from tech and business to design, writing and research, so you spend less time searching and more time actually competing.

What is HACK@HUSTLY?
HACK@HUSTLY is our own hackathon, hosted by the hustly team. It's a single-track, 100% online hackathon. You can join from anywhere and build alongside other students over 5 days.

🗓 Timeline
🌟 Kickoff Day: 16/12
🌟 Round 1, Build Phase: 16/12 – 19/12
🌟 Round 2, Demo Day: 20/12

The challenge brief will be revealed at Kickoff, so stay tuned. More details are coming in the next announcement.

Let's build something great together! 🚀

The hustly team`,
  },
  {
    id: 'reminder', pinned: false, date: '13/12',
    title: 'Chỉ còn chưa đầy 3 tiếng nữa là hết hạn đăng kí rùiiii',
    body: 'Hiện tại chỉ còn gần 3 tiếng nữa để đăng kí HACK@HUSTLY thuiii nìa. Các bạn nhanh tay register nhoooo. Trong quá trình register nếu gặp vấn đề gì hãy liên hệ ngay choa chúng mình để đc hỗ trợ nhanh nhất nhaaa',
  },
];

export const rounds = [
  {name:'Registration', dates:'29/11 – 13/12', opens:'29/11/2026 20:00', closes:'13/12/2026 20:00', status:'Completed', empty:'No rules published for this round.'},
  {name:'Build Phase', dates:'16/12 – 19/12', opens:'16/12/2026 20:30', closes:'19/12/2026 21:00', status:'Ongoing', deadline:'2026-12-19T21:00:00+07:00', rules:[
    '▸ Đội 2–3 người. Mỗi người chỉ được ở 1 đội.',
    '▸ Không bắt buộc phải code. Nếu có code, code phải được viết trong thời gian hackathon, từ kickoff đến hạn nộp. Được phép dùng mọi công cụ, kể cả AI và no-code.',
    '▸ Không nộp dự án đã làm từ trước.',
    '▸ Không dùng dữ liệu cá nhân của người dùng hustlyspace khác. Chỉ dùng dữ liệu public trên nền tảng hoặc dữ liệu giả lập.',
  ]},
  {name:'Demo day', dates:'20/12 – 20/12', opens:'20/12/2026 15:00', closes:'20/12/2026 23:59', status:'Upcoming', deadline:'2026-12-20T15:00:00+07:00', empty:'Rules will be published when the round opens.'},
];

export const skills = [
  'Leadership', 'Teamwork', 'Communication', 'Negotiation', 'Presentation', 'Pitching', 'Storytelling', 'Research',
  'Product Design', 'Frontend', 'Backend', 'Data Analysis', 'Machine Learning', 'UI/UX', 'JavaScript', 'Python',
];
export const primaryTeams = [
  ['Cosmic Raiders','Just do it'], ['Cosmic Writers','Just do it'], ['North Pole','To live is to go forth in life.'],
  ['meomeomeo','#dab'], ['Cxiom','Work hard, play hard.'], ['CoMi Dump And Broke','Just wonder around and explore something'],
  ['HT','think less do more'], ['IU 18 PROMAX','Small Team, ProMax Impact.'], ['Đến là đón','Đụng là chạm'],
  ['Passione','Go Go Passione'], ['The larp','Together we larp'], ['Cavoixanh','One Whale Endless Possibilities.'],
  ['The Kyna','Big dream, big win'], ['ApexGears','Built to Innovate, Driven to Dominate.'], ['weshowspeed','We show code'],
  ['NEXUS',"The more you build, the more it's worth"], ['Big Ghost Project','thích bị chan'], ['001-Optimistic','Born to shine✨'],
  ['Sophons','Âm thầm giành chiến thắng'], ['HCMUS-SaltedFish','Code không bug, đời không nể!'], ['Television','Yes sirrrr'],
  ['DoubleT','Small steps but big impact'], ['First Merge','Old friends. New challenge.'], ['BeyondBorders','More than code. Built for impact'],
];
const sampleNames = [
  'Blue Orbit','Code Meadow','Studio Lime','Mint Lab','Team Daylight','Pixel Orchard','Solar Bridge','Bright Loop',
  'Lotus Stack','Third Rail','Cloud Nine','Plan B','Lunar Lab','Quiet Signal','Red Cedar','Violet Pixel','Deep Lake',
  'Maple Byte','Open Horizon','Stack Garden','Early Birds','Neon Dawn','Bright Harbor','Team Obsidian','Rice Paper',
  'First Light','Saffron Studio','Light Grid','Code Ridge','Copper Finch','Midnight Lab','Pebble Works','Wild Mint',
  'Urban Orbit','Climb Crew','Project River','Little Thunder','Lake Studio','Studio Quartz','Indigo Stack','Milestone',
  'Delta Crew','Paper Kite','The Tinkers','Quiet Engines','Field Notes','Oak Studio','Parallel Paths','Citrus Lab',
];
export const teams = [...primaryTeams, ...sampleNames.map(n => [n, ''])].map(([name, motto], i) => ({
  id:i, name, motto, initials:name.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase(),
  size:i < 34 ? 3 : i % 3 === 0 ? 4 : i % 5 === 0 ? 10 : 3,
  members:i < 24 ? 2 : i % 5 === 0 ? 1 : 3,
  registered:i < 61, eliminated:i >= 55 && i < 61, skill:skills[i % skills.length],
}));

export const topics = [
  {id:'discord-link', title:'📢 IMPORTANT UPDATE | NEW DISCORD LINK', pinned:true, when:'yesterday', body:'Các bác ơi chúng tui xin gửi lại link discord mới ạ, mời mn join nha: https://discord.com/invite/TDg6h8Vsp', comments:['Link mời hết hạn mất rồi ạ…']},
  {id:'kickoff', title:'Kick-off event', when:'yesterday', body:'helo các bác, với những team đã đăng ký thành công, mời mn join vào kênh Discord dưới đây để tham gia Kick-off event vào tối mai nha: https://discord.gg/BEGF7Tth6', comments:[]},
  {id:'how-to', title:'how to use this thing', when:'13 days ago', body:'yo fam, must be your first time here, mng có gặp vấn đề gì trong việc sử dụng hustly không, share ở đây nhé', comments:['Mình tìm đội ở đâu vậy ạ?', 'Bạn xem tab Teams nha.', 'Cảm ơn bạn!', 'Có thể hỏi BTC ở đây nhé.', 'Mình đã tìm được rồi.', 'Hẹn gặp ở kickoff!']},
].map(topic => ({...topic, category:'Find teammates'}));

export const guide = [
  ['Overview','Know the contest at a glance','The top block shows dates, the countdown to the registration or submission deadline, the Register button and the latest news. Tap Contest info for rules, prizes and organizers.','teams'],
  ['Teams tab','Find teammates','See every team in the pool, filter by skills, size or open spots, then request to join. Tap a name to view a profile or send a message.','teams'],
  ['Rounds & submissions tab','Compete round by round','Each round has a brief, rules, countdown and submission form. Results and who advances show here once announced.','rounds'],
  ['Announcements tab','Never miss an update','Organizers post schedule changes, reminders and results here. A red dot marks unread posts.','announcements'],
  ['Discussion tab','Ask and share','Ask about rules, look for teammates or share tips. Organizer answers are labeled and may be pinned.','discussion'],
];

export const about = "HACK@HUSTLY là sân chơi dành cho những bạn trẻ yêu thích công nghệ, sáng tạo và mong muốn biến ý tưởng thành những giải pháp thực tiễn. Tại đây, các đội thi sẽ cùng nhau giải quyết một bài toán được đặt ra, phát triển sản phẩm trong thời gian giới hạn và trình bày thành quả tại Demo Day. Không chỉ là cuộc đua về tốc độ hay kỹ năng, HACK@HUSTLY còn là hành trình thử thách tư duy, khả năng phối hợp và tinh thần sáng tạo của mỗi đội. Dù bạn là Developer, Designer hay Business Enthusiast, HACK@HUSTLY là cơ hội để bạn thử sức, kết nối với những người cùng chí hướng và tạo nên những sản phẩm mang dấu ấn riêng. One idea. One team. One challenge. Let's build something impactful with HACK@HUSTLY!";

