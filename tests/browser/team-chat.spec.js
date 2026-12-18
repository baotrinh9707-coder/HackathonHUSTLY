import { test, expect } from '@playwright/test';
import { poolPath } from '../../public/data.js';
import { contests } from '../../public/site-data.js';

const mobile = { width: 375, height: 812 };
const desktop = { width: 1440, height: 900 };

async function identity(page, name) {
  await page.addInitScript(display => {
    localStorage.setItem('portfolio', JSON.stringify({
      name: display, skills: ['Figma'], competitions: [], projects: [],
    }));
    localStorage.setItem('site-preferences', JSON.stringify({ language: 'vi' }));
  }, name);
}

async function teammate(browser, baseURL, name) {
  const phone = await browser.newPage({ baseURL, viewport: mobile });
  await identity(phone, name);
  await phone.goto('/messages?member=1');
  await expect(phone.locator('.team-row').filter({ hasText: 'Studio Comet' })).toBeVisible();
  return phone;
}

test('registration automatically creates the team chat, roster edits keep the thread and revoke access', async ({ page, browser, baseURL }) => {
  test.setTimeout(50000);
  await page.setViewportSize(desktop);
  const phone = await teammate(browser, baseURL, 'Linh Liên Kết');
  try {
    await identity(page, 'An Đội Trưởng');
    const item = contests.find(c => c.slug === 'FA7MN3EKwj');
    const form = '/competition/' + item.id + '/apply?member=1';
    await page.goto(form);
    await page.getByLabel('Tên đội').fill('Nhóm Bầu Trời');
    await page.getByLabel('Hi', { exact: true }).fill('Chia sẻ ý tưởng');
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(page.locator('.team-captain')).toContainText('An Đội Trưởng');
    await page.locator('[data-pick-account]').first().click();
    await page.getByRole('searchbox', { name: 'Tìm tài khoản' }).fill('linh lien ket');
    await page.locator('#team-picker [data-account-id]').filter({ hasText: 'Linh Liên Kết' }).click();
    for (const [i, input] of (await page.locator('.team-person input:not([readonly])').all()).entries()) {
      await input.fill('Chưa có tài khoản ' + i);
    }
    await page.getByRole('button', { name: 'Xác nhận đăng ký local' }).click();
    const link = page.locator('a.team-chat-link').filter({ hasText: 'Nhóm Bầu Trời' });
    await link.click();
    const header = page.locator('#room-heading');
    await expect(header).toContainText('Nhóm Bầu Trời');
    await expect(page.locator('#details')).toContainText('Linh Liên Kết');
    await expect(page.locator('#details')).toContainText('Chưa liên kết');
    await page.locator('#message').fill('Cả đội gặp lúc 9 giờ nhé!');
    await page.locator('#message').press('Enter');
    const row = phone.locator('.team-row').filter({ hasText: 'Nhóm Bầu Trời' });
    await expect(row.locator('.unread')).toHaveText('1', { timeout: 10000 });
    await row.click();
    await expect(phone.locator('#log')).toContainText('Cả đội gặp lúc 9 giờ nhé!');
    await expect(phone.locator('#log')).toContainText('An Đội Trưởng');
    await phone.getByRole('button', { name: 'Xem thành viên' }).click();
    await expect(phone.getByRole('dialog')).toContainText('An Đội Trưởng');
    await phone.keyboard.press('Escape');
    await phone.locator('#message').fill('Mình sẽ đến!');
    await phone.locator('#send').click();
    await expect(page.locator('#log')).toContainText('Mình sẽ đến!', { timeout: 10000 });
    await page.goto(form);
    await page.getByLabel('Tên đội').fill('Bầu Trời Xanh');
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await page.locator('[data-unlink]').click();
    await page.getByRole('button', { name: 'Xác nhận đăng ký local' }).click();
    await page.locator('a.team-chat-link').filter({ hasText: 'Bầu Trời Xanh' }).click();
    await expect(page.locator('#log .bubble')).toHaveCount(2);
    await expect(page.locator('.team-row').filter({ hasText:'Nhóm Bầu Trời' })).toHaveCount(0);
    await expect(phone.locator('#message')).toBeHidden({ timeout: 10000 });
    await expect(phone.locator('#log')).not.toContainText('Cả đội gặp lúc 9 giờ nhé!');
  } finally {
    await phone.close();
  }
});

test('member opens the demo team chat from My Team, then creates a standalone chat with a real account', async ({ page, browser, baseURL }) => {
  await page.setViewportSize(mobile);
  const other = await teammate(browser, baseURL, 'Thảo Nhóm Riêng');
  const namesake = await teammate(browser, baseURL, 'Thảo Nhóm Riêng');
  try {
    const headers = { 'X-Demo-Role': 'member' };
    const self = await (await other.request.get('/api/people/mail', { headers })).json();
    const code = '#' + self.me.id.slice(0, 6).toUpperCase();
    await identity(page, 'Hạnh Nhóm Riêng');
    await page.goto(poolPath + '?member=1&tab=myTeam');
    await page.locator('.team-chat-link').click();
    await expect(page.locator('#room-heading')).toContainText('Studio Comet');
    await page.getByRole('button', { name:'Trở về hộp thư' }).click();
    await page.getByRole('button', { name: 'Tạo nhóm' }).click();
    const popup = page.getByRole('dialog');
    await popup.getByLabel('Tên nhóm').fill('Đội Nắng');
    await popup.getByRole('searchbox', { name:'Tìm thành viên' }).fill('thao nhom rieng');
    await expect(popup.getByRole('checkbox', { name:/Thảo Nhóm Riêng/ })).toHaveCount(2);
    await popup.getByRole('checkbox', { name: 'Thảo Nhóm Riêng ' + code }).check();
    await expect(popup.locator('#selected-members')).toContainText(code);
    await popup.getByRole('button', { name: 'Tạo nhóm' }).click();
    await expect(page.locator('#room-heading')).toContainText('Đội Nắng');
    await expect(page.locator('#status')).toContainText('Đã gửi lời mời cho 1 người');
    // Nobody is added to a private group before accepting the invitation.
    await expect(other.locator('.team-row').filter({ hasText: 'Đội Nắng' })).toHaveCount(0);
    await other.goto('/messages?member=1&tab=invites');
    await other.getByRole('button', { name:'Đồng ý' }).click();
    await expect(other.locator('#room-heading')).toContainText('Đội Nắng');
    await page.locator('#message').fill('Hẹn nhau tối nay');
    await page.locator('#send').click();
    await other.getByRole('button', { name:'Trở về hộp thư' }).click();
    await other.locator('.team-row').filter({ hasText: 'Đội Nắng' }).click({ timeout: 10000 });
    await expect(other.locator('#log')).toContainText('Hẹn nhau tối nay');
    await other.reload();
    await expect(other.locator('#log')).toContainText('Hẹn nhau tối nay');
    await namesake.goto(other.url());
    await expect(namesake.locator('#status')).toContainText('không còn khả dụng');
    await expect(namesake.locator('#message')).toBeHidden();
    await expect(namesake.locator('#log')).not.toContainText('Hẹn nhau tối nay');
    expect(await other.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(mobile.width);
  } finally {
    await other.close();
    await namesake.close();
  }
});
