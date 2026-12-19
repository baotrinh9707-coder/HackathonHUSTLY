import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSquadForContest, inferRole, quickCvForRole, recommendContests } from '../public/matching.js';
import { samplePeople } from '../lib/people-samples.js';
import { createPeopleStore } from '../lib/people-store.js';
import { analyzeSquadWithGemini } from '../lib/squad-ai.js';
import { contests } from '../public/site-data.js';

test('inferRole classifies Tech, Design, Business, and Research profiles', () => {
  assert.equal(inferRole({ skills: ['React', 'TypeScript', 'Node.js'], interests: ['Web'] }), 'tech');
  assert.equal(inferRole({ skills: ['Figma', 'Prototyping', 'User research'], interests: ['Product design'] }), 'design');
  assert.equal(inferRole({ skills: ['Pitching', 'Strategy', 'Financial modeling'], interests: ['Startup'] }), 'business');
  assert.equal(inferRole({ skills: ['Python', 'Data visualization', 'SQL'], interests: ['Open data', 'Climate tech'] }), 'research');
});

test('buildSquadForContest forms complementary roles instead of duplicate roles', () => {
  const mitContest = contests.find(c => c.slug === 'mit-50k');
  const myProfile = { role: 'tech', cv: quickCvForRole('tech') };
  const squad = buildSquadForContest(mitContest, myProfile, samplePeople);

  assert.equal(squad.myRole, 'tech');
  assert.equal(squad.targetSize, 3);
  assert.equal(squad.members.length, 2);
  const pickedRoles = squad.members.map(m => m.fit.role);
  assert.ok(!pickedRoles.includes('tech'), 'should prioritize complementary non-tech roles');
  assert.ok(pickedRoles.includes('business'), 'Pitch/Startup contest should include a Business role');
  assert.ok(pickedRoles.includes('design'), 'Pitch/Startup contest should include a Design role');
});

test('squads respect the minimum and maximum team size including solo events', () => {
  const profile = { role: 'tech', cv: quickCvForRole('tech') };
  for (const [team, target] of [['Cá nhân', 1], ['1–1', 1], ['2', 2], ['5–10', 5]]) {
    const squad = buildSquadForContest({ team }, profile, samplePeople);
    assert.equal(squad.targetSize, target);
    assert.equal(squad.members.length, target - 1);
  }
});

test('recommendContests ranks open contests with complementary solo liquidity', () => {
  const recs = recommendContests(contests, { role: 'business', cv: quickCvForRole('business') }, samplePeople);
  assert.ok(recs.length > 0);
  assert.ok(recs.every(r => r.contest.status !== 'Completed'));
  assert.ok(recs[0].score >= recs.at(-1).score);
  assert.ok(recs.some(r => r.complementaryCount > 0));
});

test('peopleStore preserves role and targetContests and allows quick-profile sample invite', () => {
  const store = createPeopleStore(':memory:');
  store.saveProfile('owner-1', {
    cv: quickCvForRole('tech', 'Bạn (Đi lẻ)'),
    role: 'tech',
    targetContests: ['mit-50k'],
    registered: false,
    listed: false,
    email: '',
  });
  store.choose('owner-1', 'demo-ha-my', 'like');
  const view = store.view('owner-1');
  assert.equal(view.me.role, 'tech');
  assert.deepEqual(view.me.targetContests, ['mit-50k']);
  const haMy = view.people.find(p => p.id === 'demo-ha-my');
  assert.equal(haMy.choice, 'like');
  assert.equal(haMy.connected, true);
});

test('the profile API cannot assign mock or original-site provenance', () => {
  const store = createPeopleStore(':memory:');
  for (const dataSource of ['mock', 'original_site']) {
    store.saveProfile('owner', {
      cv: quickCvForRole('tech'), registered: false, listed: false, email: '', dataSource,
    });
    const profile = store.view('owner').me;
    assert.equal(profile.dataSource, 'real');
    assert.ok(!store.view('other').people.some(p => p.id === profile.id));
  }
});

test('analyzeSquadWithGemini requires GEMINI_API_KEY and parses structured Gemini response', async () => {
  const payload = {
    contest: { title: 'MIT $50K', type: 'Pitch / Startup', category: 'Business & Economics', team: '3–5', summary: 'Startup' },
    myRole: 'Tech / Engineering',
    mySkills: ['React', 'Node.js'],
    members: [{ name: 'Gia Huy', role: 'Business / Pitch', headline: 'Business Lead', skills: ['Pitching'], interests: ['Startup'] }],
  };

  await assert.rejects(() => analyzeSquadWithGemini(payload, {}), /GEMINI_API_KEY/);

  const mockJson = {
    summary: 'Đội hình cân bằng giữa Tech và Business cho MIT $50K.',
    roleFit: [{ name: 'Gia Huy', role: 'Business / Pitch', contribution: 'Phụ trách mô hình kinh doanh và pitch.' }],
    strengths: ['Đủ mảnh ghép xây MVP và gọi vốn'],
    gapWarning: 'Nên bổ sung thêm 1 bạn Design cho phần UI/UX.',
  };
  const result = await analyzeSquadWithGemini(payload, {
    key: 'test-key',
    fetchImpl: async () => new Response(JSON.stringify({
      steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(mockJson) }] }],
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  });
  assert.equal(result.summary, mockJson.summary);
  assert.equal(result.roleFit.length, 1);
});

test('a real profile is suggested before a sample with the same role', () => {
  const contest = contests.find(c => c.slug === 'mit-50k');
  const real = { id: 'real', role: 'design', targetContests: [], cv: quickCvForRole('design', 'Lan') };
  const samples = samplePeople.map(p => ({ ...p, sample: true }));
  const squad = buildSquadForContest(contest, { role: 'tech', cv: quickCvForRole('tech') }, [...samples, real]);
  assert.equal(squad.members.find(m => m.fit.role === 'design').person.id, 'real');
  assert.ok(squad.members.some(m => m.fit.role === 'business'));
});
