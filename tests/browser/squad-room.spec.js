import { test, expect } from '@playwright/test';
import { contests } from '../../public/site-data.js';
import { poolPath } from '../../public/data.js';

async function identity(page, name) {
  await page.addInitScript(display => {
    if (!localStorage.getItem('portfolio')) localStorage.setItem('portfolio', JSON.stringify({ name: display, skills: [], competitions: [], projects: [] }));
    localStorage.setItem('site-preferences', JSON.stringify({ language: 'vi' }));
  }, name);
}
async function candidate(browser, baseURL, name, role, skills) {
  const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  await identity(page, name);
  await page.goto('/messages?member=1');
  await expect(page.locator('#account')).toContainText(name);
  const saved = await page.request.post('/api/people/profile', { data: {
    cv: { name, headline: role, summary: '', skills, interests: [], experience: [] },
    role, targetContests: [], registered: false, listed: true, email: role + '@example.test',
  } });
  expect(saved.status()).toBe(200);
  return page;
}
// The test server is shared. Suggest only this test's people and the samples.
async function only(page, names) {
  await page.route('**/api/people', async route => {
    const response = await route.fetch();
    const json = await response.json();
    await route.fulfill({ response, json: { ...json, people: json.people.filter(p => p.sample || names.includes(p.cv.name)) } });
  });
}
const card = (page, name) => page.locator('.squad-member-card').filter({ hasText: name });

test('Quick Role → suggested squad → invitation → shared room → application keeps the roster', async ({ page, browser, baseURL }) => {
  test.setTimeout(60000);
  const contest = contests.find(c => c.slug === 'FA7MN3EKwj');
  const b = await candidate(browser, baseURL, 'Bích Squad Design', 'design', ['Figma']);
  const c = await candidate(browser, baseURL, 'Cường Squad Biz', 'business', ['Pitching']);
  try {
    await identity(page, 'An Squad Captain');
    await only(page, ['Bích Squad Design', 'Cường Squad Biz']);
    await page.goto('/c/' + contest.slug + '?member=1#squad-builder');
    await page.locator('[data-squad-role="tech"]').click();
    await expect(page.locator('#squad-builder')).toBeInViewport();
    await expect(page.locator('.squad-sample').first()).toBeVisible();
    await card(page, 'Bích Squad Design').getByRole('button', { name: 'Mời vào đội' }).click();
    const dialog = page.locator('#team-invite');
    await expect(dialog).toContainText('Team cho ' + contest.title);
    await expect(dialog.getByRole('textbox', { name: 'Tên team' })).toHaveValue('Đội của An Squad Captain');
    await dialog.getByRole('button', { name: 'Gửi lời mời' }).click();
    await expect(dialog.getByRole('status')).toContainText('Đã gửi lời mời');
    await dialog.getByRole('button', { name: 'Xong' }).click();
    await expect(card(page, 'Bích Squad Design').getByRole('button', { name: 'Đã gửi lời mời' })).toBeDisabled();

    await b.goto('/messages?member=1&tab=invites');
    await expect(b.locator('.invitation')).toContainText(contest.title);
    await b.getByRole('button', { name: 'Đồng ý' }).click();
    await expect(b.locator('#room-heading')).toContainText('Đội của An Squad Captain');
    await b.locator('#message').fill('Chào đội trưởng!');
    await b.locator('#send').click();

    await page.reload();
    await expect(card(page, 'Bích Squad Design')).toContainText('Đã vào đội');
    // A second invitation joins the same contest team.
    await card(page, 'Cường Squad Biz').getByRole('button', { name: 'Mời vào đội' }).click();
    await expect(dialog.getByRole('radio')).toHaveCount(1);
    await dialog.getByRole('button', { name: 'Gửi lời mời' }).click();
    await dialog.getByRole('link', { name: 'Mở nhóm chat' }).click();
    await expect(page.locator('#log')).toContainText('Chào đội trưởng!');
    await page.locator('#message').fill('Chào Bích!');
    await page.locator('#send').click();
    await expect(b.locator('#log')).toContainText('Chào Bích!', { timeout: 10000 });

    await page.goto('/your-activities?member=1');
    await expect(page.locator('.joined-teams')).toContainText('Chưa đăng ký');
    await page.goto('/competition/' + contest.id + '/apply?member=1');
    await expect(page.getByLabel('Tên đội')).toHaveValue('Đội của An Squad Captain');
    await page.getByLabel('Hi', { exact: true }).fill('Ý tưởng');
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(page.locator('.team-person input').first()).toHaveValue('Bích Squad Design');
    for (const [i, input] of (await page.locator('.team-person input:not([readonly])').all()).entries()) await input.fill('Bạn ' + i);
    await page.getByRole('button', { name: 'Xác nhận đăng ký local' }).click();
    await page.locator('a.team-chat-link').filter({ hasText: 'Đội của An Squad Captain' }).click();
    await expect(page.locator('#log')).toContainText('Chào đội trưởng!');
    await expect(b.locator('#message')).toBeVisible();
  } finally { await b.close(); await c.close(); }
});

test('a guest signs in and returns to the squad, then invites everyone to the Pool team at once', async ({ page, browser, baseURL }) => {
  test.setTimeout(60000);
  const names = ['Dung Squad Design', 'Em Squad Biz'];
  const b = await candidate(browser, baseURL, names[0], 'design', ['Figma']);
  const c = await candidate(browser, baseURL, names[1], 'business', ['Pitching']);
  try {
    await identity(page, 'Giang Squad Captain');
    await only(page, names);
    await page.goto(poolPath + '?tab=teams');
    await page.locator('[data-squad-role="tech"]').click();
    await card(page, names[0]).getByRole('button', { name: 'Mời vào đội' }).click();
    await page.getByRole('link', { name: 'Tiếp tục với tài khoản demo' }).click();
    await expect(page).toHaveURL(/member=1/);
    await page.getByRole('button', { name: 'Mời cả đội hình' }).click();
    const dialog = page.locator('#team-invite');
    for (const name of names) await expect(dialog).toContainText(name);
    await dialog.getByRole('button', { name: 'Gửi lời mời' }).click();
    await expect(dialog.getByRole('status')).toContainText('Đã gửi lời mời');
    await dialog.getByRole('button', { name: 'Xong' }).click();
    await expect(page.getByRole('button', { name: 'Mời cả đội hình' })).toBeHidden();
    for (const other of [b, c]) {
      await other.goto('/messages?member=1&tab=invites');
      await other.getByRole('button', { name: 'Đồng ý' }).click();
      await expect(other.locator('#room-heading')).toContainText('Đội của Giang Squad Captain');
    }
  } finally { await b.close(); await c.close(); }
});
