import { test, expect } from '@playwright/test';
import { poolPath } from '../../public/data.js';

const mobile = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };
async function publish(context, name) {
  const response = await context.request.post('/api/people/profile', { data: {
    email: 'private-dm@example.org', registered: true, listed: true,
    cv: { name, headline: 'Nhà thiết kế', skills: ['Figma'], interests: [], experience: [], summary: 'Thích thiết kế di động' },
  } });
  expect(response.ok()).toBeTruthy();
}

test('public profile to a private conversation across two browsers, without matching', async ({ page, browser, baseURL }) => {
  await page.setViewportSize(desktop);
  const other = await browser.newContext({ baseURL, viewport: mobile });
  try {
    await publish(page.context(), 'An Khánh DM');
    await publish(other, 'Mai Hạ DM');
    const phone = await other.newPage();
    await phone.goto('/messages?member=1');
    await expect(phone.getByRole('button', { name: 'Tin nhắn mới' })).toBeEnabled();

    await page.goto('/people?member=1#discover');
    await page.getByRole('searchbox').fill('mai ha dm');
    await page.getByRole('button', { name: 'Xem hồ sơ Mai Hạ DM' }).click();
    const profile = page.getByRole('dialog');
    await expect(profile).not.toContainText('private-dm@example.org');
    await profile.getByRole('link', { name: 'Nhắn tin' }).click();
    await expect(page.locator('#room-heading')).toContainText('Mai Hạ DM');
    const composer = page.getByRole('textbox', { name: 'Nhập tin nhắn' });
    await composer.fill('Xin chào <em>Hạ</em>');
    await composer.press('Shift+Enter');
    await composer.pressSequentially('Team?');
    await composer.press('Enter');
    await expect(page.locator('#log .bubble')).toHaveText('Xin chào <em>Hạ</em> Team?');
    const contact = phone.locator('#contacts .contact').filter({ hasText:'An Khánh DM' });
    await expect(contact.locator('.unread')).toHaveText('1', { timeout: 9000 });
    await contact.getByRole('button', { name:'Xem hồ sơ An Khánh DM', exact:true }).click();
    await expect(phone.getByRole('dialog')).toContainText('Thích thiết kế di động');
    await expect(phone.getByRole('dialog').getByRole('button', { name:'Mời vào team' })).toBeVisible();
    await phone.keyboard.press('Escape');
    await contact.getByRole('button', { name:'Nhắn tin với An Khánh DM', exact:true }).click();
    await expect(phone.locator('#log .bubble')).toHaveText('Xin chào <em>Hạ</em> Team?');
    await expect(phone.locator('#log em')).toHaveCount(0);
    await phone.locator('#room-heading .identity').click();
    await expect(phone.getByRole('dialog')).toContainText('Thích thiết kế di động');
    await expect(phone.getByRole('dialog')).not.toContainText('private-dm@example.org');
    await phone.getByRole('dialog').getByRole('button', { name: 'Nhắn tin' }).click();
    await phone.locator('#message').fill('Mình tham gia nhé!');
    await phone.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    await expect(page.locator('#log')).toContainText('Mình tham gia nhé!', { timeout: 9000 });
    await phone.getByRole('button', { name: 'Trở về hộp thư' }).click();
    await expect(contact).toBeVisible();
    await expect(contact.locator('.unread')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('#log .bubble')).toHaveCount(2);
  } finally {
    await other.close();
  }
});

test('guest login returns to chat, participant search opens a public profile on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/messages?peer=demo-ha-my');
  await page.getByRole('link', { name: 'Tiếp tục với tài khoản demo' }).click();
  await expect(page.locator('#room-heading')).toContainText('Hà My');
  await page.getByRole('button', { name: 'Trở về hộp thư' }).click();
  await page.getByRole('button', { name: 'Tin nhắn mới' }).click();
  await page.getByRole('searchbox', { name: 'Tìm người nhận' }).fill('ha my');
  await page.getByRole('dialog').getByRole('button', { name: 'Xem hồ sơ Hà My', exact:true }).click();
  await expect(page.getByRole('dialog')).toContainText('Lớp mở');
  await page.getByRole('dialog').getByRole('button', { name: 'Nhắn tin' }).click();
  await expect(page.locator('#message')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('an organizer can publish to participants in both the inbox and the Pool', async ({ page, browser, baseURL }) => {
  const title = 'Giờ tập trung ' + Date.now();
  const text = 'Mời các đội có mặt lúc 8 giờ tại sảnh A.';
  const other = await browser.newContext({ baseURL, viewport: mobile });
  try {
    const phone = await other.newPage();
    await phone.goto('/messages?member=1');
    const channel = phone.getByRole('button', { name: /Thông báo từ BTC/ });
    await expect(channel).toBeVisible();
    await page.setViewportSize(desktop);
    await page.goto(poolPath + '?tab=announcements&member=1&admin=1');
    await page.locator('.official-post').click();
    const form = page.getByRole('dialog');
    await expect(form.getByRole('combobox')).toHaveValue('hack');
    await form.getByLabel('Tiêu đề').fill(title);
    await form.getByLabel('Nội dung').fill(text);
    await form.getByRole('button', { name: 'Đăng thông báo' }).click();
    await expect(page.locator('#log')).toContainText(title);
    await expect(channel.locator('.unread')).toBeVisible({ timeout: 9000 });
    await channel.click();
    await expect(phone.locator('#log article').filter({ hasText: title })).toContainText(text);
    await expect(phone.getByRole('button', { name:'Tạo thông báo' })).toHaveCount(0);
    await expect(channel.locator('.unread')).toHaveCount(0);
    await phone.goto(poolPath + '?tab=announcements&member=1');
    const notice = phone.locator('.official-feed details').filter({ hasText: title });
    await notice.locator('summary').click();
    await expect(notice.locator('.official-body')).toHaveText(text);
    await expect(phone.locator('.official-post')).toHaveCount(0);
  } finally {
    await other.close();
  }
});

test('profile sharing opens the correct person in a different browser with no CV', async ({ page, browser, baseURL }) => {
  await page.addInitScript(() => {
    localStorage.setItem('portfolio-admin', JSON.stringify({
      name: 'Tâm BTC', skills: ['Nghiên cứu'], bio: 'Mình thích tổ chức hackathon.',
      projects: [], competitions: [], birthday: '2001-11-12',
    }));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.shared = text; } },
    });
  });
  await page.goto('/user/admin?member=1&admin=1');
  await page.getByRole('button', { name: 'Share profile' }).click();
  await expect.poll(() => page.evaluate(() => window.shared)).toContain('/messages?profile=');
  const link = await page.evaluate(() => window.shared);
  expect(link).not.toContain('admin=');
  const other = await browser.newContext({ baseURL, viewport: mobile });
  try {
    const phone = await other.newPage();
    await phone.goto(link);
    await phone.getByRole('link', { name: 'Tiếp tục với tài khoản demo' }).click();
    const profile = phone.getByRole('dialog');
    await expect(profile).toContainText('Tâm BTC');
    await expect(profile).toContainText('Nghiên cứu');
    await expect(profile).not.toContainText('2001-11-12');
    await profile.getByRole('button', { name: 'Nhắn tin' }).click();
    await expect(phone.locator('#room-heading')).toContainText('Tâm BTC');
  } finally {
    await other.close();
  }
});

test('organizer notices for local events follow the registration of the other role', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('hosted-events-admin', JSON.stringify([
      { id: 'local-mail-cup', slug: 'local-mail-cup', title: 'Demo Cup' },
      { id: 'local-other-cup', slug: 'local-other-cup', title: 'Other Cup' },
    ]));
    localStorage.setItem('registrations', JSON.stringify({ 'local-mail-cup': { team: 'Đội Cam' } }));
  });
  for (const event of ['local-mail-cup', 'local-other-cup']) {
    await page.goto('/messages?member=1&admin=1&compose=' + event);
    const form = page.getByRole('dialog');
    await expect(form.getByRole('combobox')).toHaveValue(event);
    await form.getByLabel('Tiêu đề').fill('Lịch thi ' + event);
    await form.getByLabel('Nội dung').fill('Thứ sáu');
    await form.getByRole('button', { name: 'Đăng thông báo' }).click();
    await expect(page.locator('#log')).toContainText('Lịch thi ' + event);
  }
  await page.goto('/messages?member=1&tab=notices');
  await expect(page.locator('#log')).toContainText('Lịch thi local-mail-cup');
  await expect(page.locator('#log')).not.toContainText('Lịch thi local-other-cup');
});
