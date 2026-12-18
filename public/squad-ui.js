import { draw, escape as esc, read, save } from './ui.js';
import {
  ROLES,
  buildSquadForContest,
  inferRole,
  parseTeamBounds,
  quickCvForRole,
  recommendContests,
  roleMeta,
} from './matching.js';

import { admin, scoped } from './session.js';

const QUICK_ROLE_KEY = scoped('hustly-quick-role');
const roleHeaders = admin ? { 'X-Demo-Role': 'admin' } : {};
let cachedPeoplePromise = null;
let cachedPeopleData = null;
const analysisCache = new Map();

export function getQuickRole() {
  const stored = read(QUICK_ROLE_KEY, null);
  return ROLES.some(r => r.id === stored) ? stored : null;
}

export function setQuickRole(roleId) {
  if (ROLES.some(r => r.id === roleId)) save(QUICK_ROLE_KEY, roleId);
}

export async function loadPeopleData(force = false) {
  if (cachedPeopleData && !force) return cachedPeopleData;
  if (!cachedPeoplePromise || force) {
    cachedPeoplePromise = fetch('/api/people', { cache: 'no-store', headers: roleHeaders })
      .then(res => (res.ok ? res.json() : { me: null, people: [], geminiEnabled: false }))
      .then(data => {
        cachedPeopleData = data;
        return data;
      })
      .catch(() => ({ me: null, people: [], geminiEnabled: false }));
  }
  return cachedPeoplePromise;
}

export function getActiveProfile(peopleData) {
  if (peopleData?.me) {
    return {
      ...peopleData.me,
      role: peopleData.me.role || inferRole(peopleData.me),
      hasFullCv: true,
    };
  }
  const quickRole = getQuickRole();
  if (quickRole) {
    return {
      role: quickRole,
      cv: quickCvForRole(quickRole),
      hasFullCv: false,
    };
  }
  return null;
}

export async function ensureQuickProfile(roleId, contestSlug) {
  const data = await loadPeopleData();
  if (data.me) return data;
  const cv = quickCvForRole(roleId, 'Bạn (Đi lẻ)');
  const res = await fetch('/api/people/profile', {
    method: 'POST',
    headers: { ...roleHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cv,
      role: roleId,
      targetContests: contestSlug ? [contestSlug] : [],
      registered: false,
      listed: false,
      email: '',
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể lưu hồ sơ nhanh.');
  }
  cachedPeopleData = await res.json();
  return cachedPeopleData;
}

export async function inviteTeammate(personId, roleId, contestSlug) {
  await ensureQuickProfile(roleId || getQuickRole() || 'tech', contestSlug);
  const res = await fetch('/api/people/choice', {
    method: 'POST',
    headers: { ...roleHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: personId, choice: 'like' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Không thể gửi lời mời.');
  cachedPeopleData = data;
  return data;
}

export async function requestSquadAnalysis(contest, squad, profile) {
  const cacheKey = `${contest.slug}:${squad.myRole}:${squad.members.map(m => m.person.id).join(',')}`;
  const res = await fetch('/api/squad/analyze', {
    method: 'POST',
    headers: { ...roleHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contest: {
        title: contest.title,
        type: contest.type,
        category: contest.category,
        team: contest.team,
        summary: contest.summary,
      },
      myRole: roleMeta(squad.myRole).label,
      mySkills: profile.cv.skills,
      members: squad.members.map(({ person, fit }) => ({
        name: person.cv.name,
        role: roleMeta(fit.role).label,
        headline: person.cv.headline,
        skills: person.cv.skills,
        interests: person.cv.interests,
      })),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Không thể phân tích đội hình bằng Gemini.');
  analysisCache.set(cacheKey, data.analysis);
  return data.analysis;
}

export function renderRecommendationStrip(contests, peopleData, hrefFn) {
  const profile = getActiveProfile(peopleData);
  const activeRole = profile?.role ?? null;
  const recs = profile ? recommendContests(contests, profile, peopleData?.people ?? []).slice(0, 3) : [];

  return `<section class="site-card squad-rec-strip" aria-label="Gợi ý cuộc thi phù hợp">
    <div class="squad-rec-head">
      <div>
        <span class="squad-kicker">${draw('sparkles')} AI Recommendation · Vượt vách đá Xem → Lập đội</span>
        <h2>${profile ? 'Cuộc thi hợp với bạn & có sẵn đồng đội bổ trợ' : 'Chọn vai trò của bạn để xem cuộc thi & đồng đội phù hợp ngay'}</h2>
      </div>
      <div class="squad-role-pills" role="group" aria-label="Chọn vai trò nhanh">
        ${ROLES.map(r => `<button type="button" class="squad-pill ${activeRole === r.id ? 'active' : ''}" data-squad-role="${r.id}">${esc(r.short)}</button>`).join('')}
      </div>
    </div>
    ${profile ? `<div class="squad-rec-grid">
      ${recs.map(({ contest, score, complementaryCount, reason }) => `<article class="squad-rec-item">
        <div class="squad-rec-top">
          <span class="squad-score">${score}% hợp</span>
          <span class="squad-solo-count">${complementaryCount} mảnh ghép bổ trợ</span>
        </div>
        <h3><a href="${esc(hrefFn('/c/' + contest.slug))}">${esc(contest.title)}</a></h3>
        <p>${esc(reason)}</p>
        <div class="squad-rec-foot">
          <span>Đội ${esc(contest.team || '2–4')}</span>
          <a class="read-link" href="${esc(hrefFn('/c/' + contest.slug))}#squad-builder">Ghép đội ngay ${draw('arrow-right')}</a>
        </div>
      </article>`).join('')}
    </div>` : `<p class="squad-empty-hint">Chưa cần tải CV: bấm chọn 1 vai trò (Tech / Design / Business / Research) để AI chấm độ hợp và mở khóa danh sách người đi lẻ đang chờ ghép.</p>`}
  </section>`;
}

export function renderSquadBuilderSection(contest, peopleData, { peopleHref = '/people', compact = false } = {}) {
  const profile = getActiveProfile(peopleData);
  if (parseTeamBounds(contest.team).max === 1) return '<section class="site-card squad-builder"><h2>Cuộc thi cá nhân</h2><p>Mỗi hồ sơ đăng ký gồm một thí sinh.</p></section>';
  const activeRole = profile?.role ?? null;
  const squad = profile ? buildSquadForContest(contest, profile, peopleData?.people ?? []) : null;
  const cacheKey = squad ? `${contest.slug}:${squad.myRole}:${squad.members.map(m => m.person.id).join(',')}` : '';
  const analysis = cacheKey ? analysisCache.get(cacheKey) : null;

  return `<section id="squad-builder" class="site-card squad-builder ${compact ? 'compact' : ''}" aria-label="AI Squad-Builder">
    <div class="squad-builder-head">
      <div>
        <span class="squad-kicker">${draw('sparkles')} AI Squad-Builder · ${esc(contest.title)}</span>
        <h2>${profile ? `Đội hình bổ trợ đề xuất (${squad.members.length + 1}/${squad.targetSize} người)` : 'Bạn đi thi lẻ? Lộ diện nhanh 1-click để ghép đội bổ trợ'}</h2>
        <p>${profile
          ? `Dựa trên ${profile.hasFullCv ? 'CV của bạn' : `vai trò ${roleMeta(activeRole).label}`} và thể lệ đội ${esc(contest.team || '2–4')} người (${esc(contest.type)}).`
          : 'Không cần đăng tin chờ đợi. Chọn vai trò của bạn để hệ thống tự ghép các mảnh ghép bổ trợ đang tìm đội cho cuộc thi này.'}</p>
      </div>
      <div class="squad-role-pills" role="group" aria-label="Vai trò của bạn">
        ${ROLES.map(r => `<button type="button" class="squad-pill ${activeRole === r.id ? 'active' : ''}" data-squad-role="${r.id}">${esc(r.short)}</button>`).join('')}
      </div>
    </div>
    ${squad ? `
      <div class="squad-coverage">
        <span>Cấu trúc vai trò:</span>
        ${squad.coveredRoles.map(r => `<span class="squad-role-tag">${esc(roleMeta(r).short)}</span>`).join('')}
        <strong class="squad-fit-total">Độ cân bằng đội hình: ${squad.squadScore}%</strong>
      </div>
      <div class="squad-members-grid">
        ${squad.members.map(({ person, fit }) => {
          const invited = person.choice === 'like';
          const connected = person.connected;
          return `<article class="squad-member-card">
            <div class="squad-member-top">
              <span class="squad-role-tag">${esc(roleMeta(fit.role).short)}</span>
              <span class="squad-score">${fit.score}% bổ trợ</span>
            </div>
            <h3>${esc(person.cv.name)}</h3>
            <p class="squad-member-role">${esc(person.cv.headline)}</p>
            <ul class="squad-reasons">${fit.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
            <div class="squad-member-skills">${person.cv.skills.slice(0, 3).map(s => `<span>${esc(s)}</span>`).join('')}</div>
            <div class="squad-member-actions">
              ${connected
                ? `<span class="squad-connected">${draw('check')} Đã kết nối · ${esc(person.email)}</span>`
                : `<button type="button" class="site-btn ${invited ? '' : 'primary'}" data-squad-invite="${esc(person.id)}" data-contest-slug="${esc(contest.slug)}" ${invited ? 'disabled' : ''}>
                    ${invited ? `${draw('check')} Đã gửi lời mời` : `${draw('heart')} Mời vào đội`}
                  </button>`}
            </div>
          </article>`;
        }).join('')}
      </div>
      <div class="squad-ai-bar">
        <button type="button" class="site-btn primary" data-squad-analyze="${esc(contest.slug)}">${draw('sparkles')} Phân tích đội hình bằng Gemini</button>
        ${peopleHref.startsWith('#') ? '' : `<a class="site-btn" href="${esc(peopleHref.includes('#') ? peopleHref : peopleHref + '#match')}">${draw('users')} Xem thêm ứng viên trong /people</a>`}
      </div>
      <div class="squad-ai-result" aria-live="polite">
        ${analysis ? renderAnalysisHtml(analysis) : ''}
      </div>
    ` : ''}
  </section>`;
}

export function renderAnalysisHtml(analysis) {
  return `<div class="squad-analysis-box">
    <h3>${draw('sparkles')} Nhận xét từ Gemini</h3>
    <p>${esc(analysis.summary)}</p>
    <ul>${(analysis.roleFit ?? []).map(item => `<li><strong>${esc(item.name)} (${esc(item.role)}):</strong> ${esc(item.contribution)}</li>`).join('')}</ul>
    ${analysis.strengths?.length ? `<p><strong>Điểm mạnh:</strong> ${analysis.strengths.map(esc).join(' · ')}</p>` : ''}
    ${analysis.gapWarning ? `<p class="squad-gap"><strong>Lưu ý bổ sung:</strong> ${esc(analysis.gapWarning)}</p>` : ''}
  </div>`;
}
