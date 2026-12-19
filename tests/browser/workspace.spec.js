import { test, expect } from '@playwright/test';
import { poolPath } from '../../public/data.js';

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => {
    for (const key of ['site-preferences','site-preferences-admin']) {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({language:'vi'}));
    }
  });
});

const admin = '?member=1&admin=1';
const member = '?member=1';

test('separate demo profiles keep their identity from Pool to CV and back', async ({page}) => {
  await page.goto('/auth/login');
  await page.getByRole('link', {name:'Dùng tài khoản Admin'}).click();
  await expect(page.getByRole('heading', {name:'Cuộc thi đã tổ chức'})).toBeVisible();
  await page.goto(poolPath + admin);
  await page.getByRole('button', {name:'Back', exact:true}).click();
  await expect(page).toHaveURL(/\/\?member=1&admin=1$/);
  await page.getByLabel('Tài khoản', {exact:true}).click();
  await page.getByRole('link', {name:'Hồ sơ cá nhân'}).click();
  await page.getByRole('button', {name:'Sửa hồ sơ'}).click();
  await page.getByLabel('Tên hiển thị').fill('Admin thử');
  await page.getByLabel('Kỹ năng (').fill('Figma, UX');
  await page.getByRole('button', {name:'Thêm cuộc thi'}).click();
  await page.getByLabel('Tên cuộc thi').fill('Spring Sprint');
  await page.getByRole('button', {name:'Lưu thay đổi'}).last().click();
  await expect(page.getByRole('heading', {name:'Admin thử'})).toBeVisible();
  await page.getByRole('button', {name:'Xem hồ sơ'}).click();
  await expect(page.getByRole('dialog')).toContainText('Spring Sprint');
  await page.getByRole('button', {name:'Đóng'}).click();
  await page.getByRole('link', {name:'CV của tôi'}).click();
  await expect(page.getByRole('button', {name:'Đọc bằng Gemini'})).toBeVisible();
  await page.getByLabel('Tên hiển thị').fill('CV Admin');
  await page.getByLabel('Kỹ năng', {exact:true}).fill('Python');
  await page.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await expect(page).toHaveURL(/admin=1#match$/);
  await page.goto('/people'+member+'#cv');
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue('');
  await page.goto('/your-activities'+member);
  await expect(page.getByRole('heading',{name:'Cuộc thi đã tham gia'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Cuộc thi đã tổ chức'})).toHaveCount(0);
  await page.goto('/user/admin');
  await expect(page.getByRole('heading',{name:'Admin thử'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Sửa hồ sơ'})).toHaveCount(0);
});

test('organizer drafts, validates, publishes and receives a local registration', async ({page}) => {
  await page.goto('/'+admin);
  await page.getByRole('button',{name:'Mở menu'}).click();
  await page.getByRole('link',{name:'Đăng cuộc thi'}).click();
  const form = page.locator('#competition-form');
  await page.getByRole('button',{name:'Đăng ký',exact:true}).click();
  await expect(form.getByLabel('Tên cuộc thi')).toBeFocused();
  await form.getByLabel('Tên cuộc thi').fill('Campus Sprint');
  await expect(page.locator('[data-card]')).toContainText('Campus Sprint');
  await page.getByRole('button',{name:'Quay lại'}).click();
  await page.getByRole('button',{name:'Rời trang'}).click();
  await page.getByRole('button',{name:'Mở menu'}).click();
  await page.getByRole('link',{name:'Đăng cuộc thi'}).click();
  await page.getByText('Bản nháp (1)').click();
  await page.getByRole('button',{name:'Campus Sprint'}).click();
  await expect(form.getByLabel('Tên cuộc thi')).toHaveValue('Campus Sprint');
  for (const [key,value] of Object.entries({host:'Campus Lab',summary:'Build a portfolio',start:'2026-08-01',end:'2099-01-31',opens:'2026-01-01',
    closes:'2099-01-01',contact:'https://example.org',place:'Hà Nội',roundName:'Demo',roundStart:'2099-01-02',roundEnd:'2099-01-20',roundDetail:'Portfolio review'})) {
    await form.locator('[name='+key+']').fill(value);
  }
  for (const key of ['type','category','audience','hostType']) await form.locator('[name='+key+']').selectOption({index:1});
  await page.getByRole('button',{name:'Tiếp tục đăng ký'}).click();
  await form.getByLabel('Câu hỏi dành cho đội thi').fill('Bạn muốn học gì?');
  await page.getByRole('button',{name:'Đăng trên bản local'}).click();
  await expect(page.getByRole('heading',{name:'Campus Sprint'})).toBeVisible();
  const route = new URL(page.url()).pathname;
  await page.goto('/your-activities'+admin);
  const manage = page.getByRole('link',{name:'Quản lý'});
  await expect(manage).toBeVisible();
  await manage.click();
  await expect(form.getByLabel('Tên cuộc thi')).toHaveValue('Campus Sprint');
  await page.goto(route+member);
  await page.getByRole('link',{name:'Đăng ký',exact:true}).click();
  await page.getByLabel('Tên đội').fill('Pineapple');
  await page.getByLabel('Bạn muốn học gì?').fill('Thiết kế');
  await page.getByRole('button',{name:'Tiếp tục'}).click();
  await page.getByRole('button',{name:'Thêm thành viên'}).click();
  await page.getByLabel('Tên thành viên').last().fill('Bạn B');
  await page.getByRole('button',{name:'Xác nhận đăng ký local'}).click();
  await expect(page.getByRole('link',{name:'Campus Sprint',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Quản lý'})).toHaveCount(0);
  await page.getByRole('button',{name:'Xem nhanh Campus Sprint'}).click();
  await page.getByRole('dialog').getByRole('link',{name:'Tìm đồng đội'}).click();
  await expect(page.getByText('Đội của bạn · Pineapple')).toBeVisible();
  await page.goto('/your-activities'+admin);
  await page.getByText('Đơn đăng ký (1)').click();
  await expect(page.locator('.received')).toContainText('Pineapple');
  await expect(page.locator('.received')).toContainText('Thiết kế');
  await expect(page.locator('.received')).toContainText('Bạn B');
});

test('squad invitations and AI analysis preserve both local profiles', async ({page}) => {
  // Other tests share this server. Keep this one on the bundled sample profiles.
  await page.route('**/api/people', async route => {
    const response = await route.fetch();
    const json = await response.json();
    await route.fulfill({ response, json: { ...json, people: json.people.filter(p => p.sample) } });
  });
  await page.goto('/c/mit-50k'+admin);
  await page.locator('[data-squad-role="tech"]').click();
  const invite = page.locator('[data-squad-invite]').first();
  const targetId = await invite.getAttribute('data-squad-invite');
  const sent = page.waitForResponse(response => response.url().endsWith('/api/people/choice'));
  await invite.click();
  expect((await sent).status()).toBe(200);
  const adminHeaders = { 'X-Demo-Role':'admin' };
  const getPeople = async headers => (await page.request.get('/api/people',{headers})).json();
  const before = await getPeople(adminHeaders);
  expect(before.people.find(p=>p.id===targetId).choice).toBe('like');
  expect((await getPeople({})).me).toBeNull();

  const analysis = page.waitForResponse(response => response.url().endsWith('/api/squad/analyze'));
  await page.locator('[data-squad-analyze]').click();
  const response = await analysis;
  expect(response.status()).toBe(503); // The test server runs without a Gemini key.
  expect(response.headers()['set-cookie']).toBeUndefined();
  expect((await getPeople(adminHeaders)).me.id).toBe(before.me.id);
  await page.goto('/c/mit-50k'+member);
  await expect(page.locator('[data-squad-invite]')).toHaveCount(0);
});

test('two breakpoints, persistent filters and notification preferences', async ({page})=>{
  for (const width of [360,1280]) {
    await page.setViewportSize({width,height:760});
    for (const route of ['/','/user/admin','/create-competition','/your-activities','/projects','/people']) {
      await page.goto(route+admin);
      await expect(page.locator('main')).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),route).toBeLessThanOrEqual(width);
    }
  }
  await page.goto('/'+admin);
  await page.getByLabel('Tài khoản',{exact:true}).click();
  await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
  await page.getByRole('button',{name:'Trang chủ'}).click();
  await page.getByLabel('Chỉ hiển thị cuộc thi đang nhận đăng ký').check();
  await page.getByRole('button',{name:'Lưu cài đặt'}).click();
  await expect(page.getByRole('checkbox',{name:/Đang mở/})).toBeChecked();
  await page.getByLabel('Thông báo',{exact:true}).click();
  await page.getByRole('button',{name:'Cài đặt thông báo'}).click();
  await expect(page.getByLabel('Nhắc trước hạn đăng ký')).toBeVisible();
});
