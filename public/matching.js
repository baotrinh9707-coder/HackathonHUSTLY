import { fold } from './cv.js';

export const ROLES = [
  { id: 'tech', label: 'Tech / Engineering', short: 'Tech', keywords: ['react', 'typescript', 'javascript', 'node', 'nodejs', 'fastapi', 'backend', 'frontend', 'machine learning', 'web', 'api', 'code', 'developer', 'engineer', 'ml', 'software'] },
  { id: 'design', label: 'Design / Product', short: 'Design', keywords: ['figma', 'ui', 'ux', 'design', 'prototyping', 'product design', 'graphic', 'storytelling', 'user research', 'wireframe', 'visual'] },
  { id: 'business', label: 'Business / Pitch', short: 'Business', keywords: ['pitch', 'pitching', 'business', 'startup', 'marketing', 'strategy', 'finance', 'financial modeling', 'growth', 'case', 'management', 'leadership', 'communication', 'negotiation', 'presentation'] },
  { id: 'research', label: 'Research / Data', short: 'Research', keywords: ['research', 'data analysis', 'data analytics', 'data visualization', 'analyst', 'analytics', 'policy', 'writing', 'science', 'climate', 'edtech', 'civic', 'survey', 'open data', 'visualization'] },
];

const CONTEST_ROLE_BLUEPRINTS = {
  Hackathon: ['tech', 'design', 'business', 'research'],
  'Pitch / Startup': ['business', 'tech', 'design', 'research'],
  'Case Competition': ['business', 'research', 'design', 'tech'],
  'Research / Paper': ['research', 'tech', 'business', 'design'],
  'Debate / MUN': ['business', 'research', 'design', 'tech'],
};

const CONTEST_TOPIC_KEYWORDS = {
  'Technology & Engineering': ['tech', 'ai', 'web', 'react', 'python', 'node', 'typescript', 'machine learning', 'data', 'software', 'api'],
  'Business & Economics': ['business', 'startup', 'pitch', 'case', 'product', 'growth', 'strategy', 'market', 'design', 'research'],
  'Creativity & Media': ['design', 'figma', 'ui', 'ux', 'graphic', 'storytelling', 'visual', 'prototyping', 'media'],
  'Science & Research': ['research', 'data', 'python', 'analysis', 'climate', 'science', 'ai', 'machine learning', 'open data'],
  'Policy, Law & Society': ['research', 'civic', 'policy', 'writing', 'storytelling', 'communication', 'user research'],
};

export function roleMeta(roleId) {
  return ROLES.find(r => r.id === roleId) ?? ROLES[0];
}

export function inferRole(personOrCv) {
  if (!personOrCv) return 'tech';
  if (personOrCv.role && ROLES.some(r => r.id === personOrCv.role)) return personOrCv.role;
  const cv = personOrCv.cv ?? personOrCv;
  const text = fold([
    cv.headline ?? '',
    cv.summary ?? '',
    ...(cv.skills ?? []),
    ...(cv.interests ?? []),
  ].join(' '));
  let best = 'tech';
  let bestHits = -1;
  for (const role of ROLES) {
    const hits = role.keywords.reduce((sum, kw) => sum + (text.includes(kw) ? 1 : 0), 0);
    if (hits > bestHits) {
      bestHits = hits;
      best = role.id;
    }
  }
  return best;
}

export function parseTeamBounds(teamText = '') {
  if (['ca nhan', 'individual', 'solo'].includes(fold(String(teamText)))) return { min: 1, max: 1 };
  const nums = String(teamText).match(/\d+/g)?.map(Number) ?? [];
  if (nums.length >= 2) return { min: Math.min(nums[0], nums[1]), max: Math.max(nums[0], nums[1]) };
  if (nums.length === 1) return { min: nums[0], max: nums[0] };
  return { min: 2, max: 4 };
}

export function quickCvForRole(roleId, name = 'Bạn') {
  const presets = {
    tech: { headline: 'Software / Tech Builder', skills: ['JavaScript', 'React', 'Node.js'], interests: ['Web', 'AI'] },
    design: { headline: 'Product & UI/UX Designer', skills: ['Figma', 'Prototyping', 'User research'], interests: ['Product design', 'EdTech'] },
    business: { headline: 'Business & Pitch Strategist', skills: ['Pitching', 'Strategy', 'Communication'], interests: ['Startup', 'Business'] },
    research: { headline: 'Data & Domain Researcher', skills: ['Research', 'Data analysis', 'Python'], interests: ['Open data', 'EdTech'] },
  };
  const preset = presets[roleId] ?? presets.tech;
  return { name, ...preset, summary: '', experience: [] };
}

export function scoreContestForProfile(contest, profile, soloPeople = []) {
  const cv = profile?.cv ?? quickCvForRole(profile?.role ?? 'tech');
  const myRole = inferRole({ ...profile, cv });
  const blueprint = CONTEST_ROLE_BLUEPRINTS[contest.type] ?? CONTEST_ROLE_BLUEPRINTS.Hackathon;
  const roleRank = blueprint.indexOf(myRole);
  const roleFit = roleRank === 0 ? 40 : roleRank === 1 ? 34 : roleRank === 2 ? 28 : 22;

  const text = fold([
    cv.headline ?? '',
    cv.summary ?? '',
    ...(cv.skills ?? []),
    ...(cv.interests ?? []),
  ].join(' '));
  const contestKeywords = [
    ...(CONTEST_TOPIC_KEYWORDS[contest.category] ?? []),
    ...fold(contest.topic ?? '').split(/\s+/).filter(Boolean),
    ...fold(contest.title ?? '').split(/\s+/).filter(w => w.length > 3),
  ];
  const uniqueKeywords = [...new Set(contestKeywords)];
  const hits = uniqueKeywords.filter(kw => text.includes(kw)).length;
  const topicFit = uniqueKeywords.length ? Math.min(40, Math.round((hits / Math.min(6, uniqueKeywords.length)) * 40)) : 20;

  const matchingSolos = parseTeamBounds(contest.team).max === 1 ? [] : soloPeople.filter(p => !p.targetContests?.length || p.targetContests.includes(contest.slug));
  const complementarySolos = matchingSolos.filter(p => inferRole(p) !== myRole);
  const liquidityFit = Math.min(20, complementarySolos.length * 5);

  const score = Math.min(99, Math.max(42, roleFit + topicFit + liquidityFit));
  return {
    score,
    myRole,
    soloCount: matchingSolos.length,
    complementaryCount: complementarySolos.length,
    reason: complementarySolos.length
      ? `Cần vai trò ${roleMeta(myRole).short} · ${complementarySolos.length} đồng đội phù hợp đang tìm đội`
      : `Phù hợp vai trò ${roleMeta(myRole).short}`,
  };
}

export function recommendContests(contests, profile, soloPeople = []) {
  return contests
    .filter(c => c.status !== 'Completed')
    .map(contest => ({
      contest,
      ...scoreContestForProfile(contest, profile, soloPeople),
    }))
    .sort((a, b) => b.score - a.score || b.complementaryCount - a.complementaryCount);
}

export function scoreCandidateForContest(contest, myProfile, candidate) {
  const myRole = inferRole(myProfile);
  const theirRole = inferRole(candidate);
  const blueprint = CONTEST_ROLE_BLUEPRINTS[contest.type] ?? CONTEST_ROLE_BLUEPRINTS.Hackathon;
  const isComplementary = theirRole !== myRole;
  const rolePriority = blueprint.indexOf(theirRole);

  let score = isComplementary ? 55 : 25;
  if (rolePriority === 0 || rolePriority === 1) score += 20;
  else if (rolePriority === 2) score += 14;
  else score += 8;

  const targetsContest = Array.isArray(candidate.targetContests) && candidate.targetContests.includes(contest.slug);
  if (targetsContest) score += 18;

  const contestText = fold([contest.title, contest.category, contest.topic ?? '', contest.summary ?? ''].join(' '));
  const theirText = fold([...(candidate.cv?.skills ?? []), ...(candidate.cv?.interests ?? [])].join(' '));
  const topicKeywords = CONTEST_TOPIC_KEYWORDS[contest.category] ?? [];
  const topicHits = topicKeywords.filter(kw => theirText.includes(kw) || (contestText.includes(kw) && theirText.includes(kw))).length;
  score += Math.min(7, topicHits * 2);

  const reasons = [];
  if (isComplementary) reasons.push(`Bổ trợ vai trò ${roleMeta(theirRole).short} (bạn là ${roleMeta(myRole).short})`);
  else reasons.push(`Cùng nhóm ${roleMeta(theirRole).short}`);
  if (targetsContest) reasons.push(`Đang tìm đội cho ${contest.title}`);
  if (candidate.cv?.skills?.length) reasons.push(`Mạnh: ${candidate.cv.skills.slice(0, 2).join(', ')}`);

  return {
    score: Math.min(99, score),
    role: theirRole,
    complementary: isComplementary,
    targetsContest,
    reasons,
  };
}

export function buildSquadForContest(contest, myProfile, candidates = []) {
  const myRole = inferRole(myProfile);
  const bounds = parseTeamBounds(contest.team);
  const targetSize = Math.min(bounds.max, Math.max(3, bounds.min));
  const neededSlots = Math.max(0, targetSize - 1);
  const blueprint = CONTEST_ROLE_BLUEPRINTS[contest.type] ?? CONTEST_ROLE_BLUEPRINTS.Hackathon;
  const neededRoles = blueprint.filter(r => r !== myRole);

  // Someone who can actually reply comes before a sample profile.
  const scored = candidates.map(person => ({
    person,
    fit: scoreCandidateForContest(contest, myProfile, person),
  })).sort((a, b) => Boolean(a.person.sample) - Boolean(b.person.sample) || b.fit.score - a.fit.score);

  const chosen = [];
  const usedIds = new Set();

  for (const role of neededRoles) {
    if (chosen.length >= neededSlots) break;
    const pick = scored.find(item => !usedIds.has(item.person.id) && item.fit.role === role);
    if (pick) {
      chosen.push(pick);
      usedIds.add(pick.person.id);
    }
  }

  for (const item of scored) {
    if (chosen.length >= neededSlots) break;
    if (!usedIds.has(item.person.id)) {
      chosen.push(item);
      usedIds.add(item.person.id);
    }
  }

  const coveredRoles = [myRole, ...chosen.map(c => c.fit.role)];
  const avgScore = chosen.length
    ? Math.round(chosen.reduce((sum, item) => sum + item.fit.score, 0) / chosen.length)
    : 0;

  return {
    contest,
    myRole,
    targetSize,
    members: chosen,
    coveredRoles: [...new Set(coveredRoles)],
    squadScore: avgScore,
    alternatives: scored.filter(item => !usedIds.has(item.person.id)).slice(0, 6),
  };
}
