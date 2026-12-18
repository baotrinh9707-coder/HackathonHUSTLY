import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { poolPath } from '../../public/data.js';
import { contests } from '../../public/site-data.js';

const desktop = { width:1440, height:900 };
const mobile = { width:390, height:844 };
const pool = poolPath + '?tab=teams&member=1';

// Use normal sign-in, edit and save. The tests never create an account by
// injecting portfolio data or calling the mail API to accept an invitation.
async function profile(page, name, detailed = false) {
  await page.goto('/auth/login?next=/user/member');
  await page.getByRole('link', { name:'Tiếp tục với tài khoản demo' }).click();
  await page.locator('.profile-head .primary[data-edit]').click();
  const form = page.locator('.profile-editor');
  await form.getByLabel('Tên hiển thị').fill(name);
  await form.locator('[name=domain]').fill('Business, Entrepreneurship');
  await form.locator('[name=skills]').fill('Data Analysis, SQL');
  await form.locator('[name=university]').fill('Đại học Bách khoa Hà Nội');
  await form.locator('[name=province]').fill('Hà Nội');
  if (detailed) {
    await form.locator('[name=birthday]').fill('2003-01-01');
    await form.locator('[name=showAge]').check();
    await form.locator('[name=tribe]').selectOption('Ferno');
    await form.locator('[name=avatar]').setInputFiles(fileURLToPath(new URL('../../public/assets/organizer.png', import.meta.url)));
    await form.locator('[name=project]').first().check();
    await form.locator('[data-add]').click();
    await form.locator('fieldset [name=title]').fill('Data Sprint');
  }
  await form.getByRole('button', { name:'Lưu thay đổi' }).last().click();
  await expect(page.getByRole('heading', { level:1, name })).toBeVisible();
  await page.goto('/messages?member=1');
  await expect(page.locator('#account')).toContainText(name);
}

async function openPoolProfile(page, name) {
  await page.goto(pool);
  await page.locator('[data-pool-directory]').first().click();
  const picker = page.locator('#pool-directory');
  await picker.getByRole('searchbox').fill(name);
  await picker.locator('[data-pool-person]').filter({ hasText:name }).click();
  const card = page.locator('#public-person');
  await expect(card.getByRole('link', { name:'Nhắn tin' })).toBeVisible();
  return card;
}

async function sendInvite(page, name) {
  const dialog = page.locator('#team-invite');
  if (name) await dialog.getByRole('textbox', { name:'Tên team' }).fill(name);
  await dialog.getByRole('button', { name:'Gửi lời mời' }).click();
  await expect(dialog.getByRole('status')).toContainText('Đã gửi lời mời');
  await dialog.getByRole('button', { name:'Xong' }).click();
}

test('Pool public profile → explicit invitation → same roster, Activities and group chat on mobile', async ({ page, browser, baseURL }) => {
  test.setTimeout(50000);
  await page.setViewportSize(desktop);
  const phone = await browser.newPage({ baseURL, viewport:mobile });
  try {
    await Promise.all([profile(page, 'Đỗ An Captain'), profile(phone, 'Lê Mai Data', true)]);
    const card = await openPoolProfile(page, 'Lê Mai Data');
    for (const fact of ['Ferno', 'Hà Nội', 'tuổi', 'Data Analysis', 'Study Circle', 'Data Sprint']) {
      await expect(card).toContainText(fact);
    }
    await expect(card).not.toContainText('2003-01-01');
    await card.getByRole('button', { name:'Mời vào team' }).click();
    await sendInvite(page, 'Nhóm thử nghiệm Mưa');
    await expect(phone.locator('.invite-row .unread')).toHaveText('1', {timeout:10000});
    await expect(phone.locator('.team-row').filter({ hasText:'Nhóm thử nghiệm Mưa' })).toHaveCount(0);
    await phone.locator('.invite-row').click();
    const invite = phone.locator('.invitation').filter({hasText:'Nhóm thử nghiệm Mưa'});
    await expect(invite).toContainText('Đỗ An Captain');
    await invite.getByRole('button', { name:'Đồng ý' }).click();
    await expect(phone.locator('#room-heading')).toContainText('Nhóm thử nghiệm Mưa');
    await phone.locator('#message').fill('Cảm ơn bạn đã mời mình!');
    await phone.locator('#send').click();
    await expect(phone.locator('#log .bubble:not(.pending)')).toContainText('Cảm ơn bạn đã mời mình!');
    await page.goto(pool);
    await page.locator('[data-pool-live] [data-pool-team]').filter({hasText:'Nhóm thử nghiệm Mưa'}).click();
    await expect(page.locator('#pool-team')).toContainText('Lê Mai Data');
    await page.goto('/messages?member=1');
    await page.locator('.team-row').filter({ hasText:'Nhóm thử nghiệm Mưa' }).click();
    await expect(page.locator('#log')).toContainText('Cảm ơn bạn đã mời mình!');
    await phone.goto('/your-activities?member=1');
    await phone.locator('.joined-teams .team-chat-link').filter({ hasText:'Nhóm thử nghiệm Mưa' }).click();
    await expect(phone.locator('#log')).toContainText('Cảm ơn bạn đã mời mình!');
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  } finally {
    await phone.close();
  }
});

test('a profile from the inbox allows messaging and an invite can be declined or withdrawn', async ({ page, browser, baseURL }) => {
  test.setTimeout(45000);
  const other = await browser.newPage({ baseURL, viewport:mobile });
  try {
    await Promise.all([profile(page, 'Vân Anh Invite'), profile(other, 'Phan An Invite')]);
    await page.goto('/messages?member=1&new=1');
    const profileDialog = page.locator('#popup');
    await profileDialog.getByRole('button', { name:/Xem hồ sơ Phan An Invite/ }).click();
    await profileDialog.getByRole('button', { name:'Nhắn tin' }).click();
    await expect(page.locator('#room-heading')).toContainText('Phan An Invite');
    await page.locator('#room-heading .identity').click();
    await profileDialog.getByRole('button', { name:'Mời vào team' }).click();
    await sendInvite(page, 'Sân chơi Nhỏ');
    await other.goto('/messages?member=1&tab=invites');
    await other.getByRole('button', { name:'Từ chối' }).click();
    await expect(other.locator('.invitation')).toContainText('Đã từ chối');
    const card = await openPoolProfile(page, 'Phan An Invite');
    await card.getByRole('button', { name:'Mời vào team' }).click();
    await sendInvite(page);
    await page.goto('/messages?member=1&tab=invites&sent=1');
    await page.getByRole('button', { name:'Hủy lời mời' }).click();
    await expect(page.locator('.invitation').filter({hasText:'Đã hủy'})).toHaveCount(1);
    await other.reload();
    await expect(other.locator('.invitation').filter({hasText:'Đã hủy'})).toHaveCount(1);
    await expect(other.locator('.team-row').filter({hasText:'Sân chơi Nhỏ'})).toHaveCount(0);
  } finally {
    await other.close();
  }
});

test('accepting an invitation to a registered team also updates the captain’s application', async ({ page, browser, baseURL }) => {
  test.setTimeout(50000);
  await page.setViewportSize(desktop);
  const other = await browser.newPage({ baseURL, viewport:mobile });
  try {
    await Promise.all([profile(page, 'Ngọc Bình Đội trưởng'), profile(other, 'Hoài Đan Đội viên')]);
    const event = contests.find(c => c.slug === 'FA7MN3EKwj');
    const applyPage = '/competition/' + event.id + '/apply?member=1';
    await page.goto(applyPage);
    await page.getByLabel('Tên đội').fill('Đội Mực Tím');
    await page.getByLabel('Hi', { exact:true }).fill('Câu trả lời riêng của đội trưởng');
    await page.getByRole('button', { name:'Tiếp tục' }).click();
    for (const [i, field] of (await page.locator('.team-person input').all()).entries()) {
      await field.fill('Chờ liên kết ' + i);
    }
    await page.getByRole('button', { name:'Xác nhận đăng ký local' }).click();
    await expect(page).toHaveURL(/your-activities/);
    const card = await openPoolProfile(page, 'Hoài Đan Đội viên');
    await card.getByRole('button', { name:'Mời vào team' }).click();
    await page.locator('#team-invite').getByRole('radio', { name:'Đội Mực Tím' }).check();
    await sendInvite(page);
    await other.goto('/messages?member=1&tab=invites');
    await other.getByRole('button', { name:'Đồng ý' }).click();
    await expect(other.locator('#room-heading')).toContainText('Đội Mực Tím');
    await page.goto(applyPage);
    await expect(page.getByLabel('Hi', { exact:true })).toHaveValue('Câu trả lời riêng của đội trưởng');
    await page.getByRole('button', { name:'Tiếp tục' }).click();
    await expect(page.locator('.team-person input[readonly]')).toHaveValue('Hoài Đan Đội viên');
    await page.getByRole('button', { name:'Xác nhận đăng ký local' }).click();
    await expect(page).toHaveURL(/your-activities/);
    await other.reload();
    await expect(other.locator('#room-heading')).toContainText('Đội Mực Tím');
  } finally {
    await other.close();
  }
});
