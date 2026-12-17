import { test, expect } from '@playwright/test';
import { eventUrl, poolPath } from '../../public/data.js';

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => {
    for (const key of ['site-preferences','site-preferences-admin']) {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({language:'vi'}));
    }
  });
});

test('discover competitions, open HACK@HUSTLY and return from Pool to the local homepage', async ({ page, baseURL }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Khám phá cuộc thi' })).toBeVisible();
  await page.getByRole('button', { name: 'Trang 2' }).click();
  await expect(page.getByRole('heading', { name: 'The Diamond Challenge 2026–2027' })).toBeVisible();
  await page.getByRole('button', {name:'Bộ lọc', exact:true}).click();
  await page.getByRole('checkbox', {name:/Đang diễn ra/}).check();
  await expect(page.locator('#result-count')).toHaveText('1 cuộc thi');
  await page.getByRole('searchbox', { name: 'Tìm cuộc thi' }).fill('unmatched result');
  await expect(page.getByText('Không có cuộc thi phù hợp.')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await page.getByRole('searchbox', {name:'Tìm cuộc thi'}).fill('HACK@HUSTLY');
  await page.getByRole('link', { name: 'Xem sự kiện', exact: true }).click();
  await expect(page).toHaveURL(baseURL + eventUrl);
  await page.getByRole('button', { name: 'Giải thưởng' }).click();
  await expect(page.getByText('Giải nhất · 2.000.000 đồng')).toBeVisible();
  await page.getByRole('button', { name: 'Cập nhật' }).click();
  await expect(page.getByText(/Kickoff happens there/)).toBeVisible();
  await page.getByRole('link', { name: 'Vào Pool', exact: true }).click();
  await expect(page).toHaveURL(baseURL + poolPath);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(baseURL + '/');
  await expect(page.getByRole('heading', { name: 'Khám phá cuộc thi' })).toBeVisible();
});

test('local login returns to the originating Pool tab and rejects an off-site target', async ({ page, baseURL }) => {
  await page.goto(poolPath + '?tab=discussion&prototype=1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập bản local' })).toBeVisible();
  await page.getByRole('link', { name: 'Tiếp tục với tài khoản demo' }).click();
  await expect(page).toHaveURL(baseURL + poolPath + '?tab=discussion&prototype=1&member=1');
  await expect(page.getByRole('button', { name: 'New topic' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button',{name:'Mở menu'}).click();
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Hoạt động' }).click();
  await page.getByRole('link', { name: 'Mở My Team' }).click();
  await expect(page.getByRole('heading', { name: 'Team workspace' })).toBeVisible();
  await page.goto('/auth/login?next=%2F%2Fexample.org');
  await page.getByRole('link', { name: 'Tiếp tục với tài khoản demo' }).click();
  await expect(page).toHaveURL(baseURL + '/your-activities?member=1');
});

test('create and follow a local project after signing in, and find it from Activities', async ({ page }) => {
  await page.goto('/projects');
  await page.getByRole('link', { name: 'Tạo dự án', exact: true }).first().click();
  await page.getByRole('link', { name: 'Tiếp tục với tài khoản demo' }).click();
  const editor = page.getByRole('dialog', { name: 'Tạo dự án' });
  await editor.getByLabel('Tên dự án').fill('Thư viện cộng đồng');
  await editor.getByLabel('Mô tả').fill('Ứng dụng theo dõi việc mượn sách.');
  await editor.getByRole('button',{name:'Tiếp tục'}).click();
  await editor.getByLabel('Vai trò cần tuyển').fill('Frontend Developer');
  await editor.getByRole('button', { name: 'Lưu trong bản demo' }).click();
  await expect(page.getByRole('heading', { name: 'Thư viện cộng đồng' })).toBeVisible();
  await page.getByRole('button', { name: 'Theo dõi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ theo dõi', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tiến độ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tiến độ dự án' })).toBeVisible();
  await page.getByLabel('Bình luận của bạn').fill('Đã chuẩn bị bản demo.');
  await page.getByRole('button', { name: 'Đăng bình luận demo' }).click();
  await expect(page.getByText('Đã chuẩn bị bản demo.')).toBeVisible();
  await page.getByRole('link', { name: 'Về danh sách dự án' }).click();
  await page.getByRole('link', { name: 'Study Circle', exact: true }).click();
  await page.getByRole('button', { name: 'Ứng tuyển', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Rút đơn demo' })).toBeVisible();
  await page.getByRole('button',{name:'Mở menu'}).click();
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Hoạt động' }).click();
  await page.getByRole('button', { name: 'Dự án', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Thư viện cộng đồng' })).toBeVisible();
  await page.getByLabel('Tài khoản',{exact:true}).click();
  await page.getByRole('link', { name: 'Tìm đồng đội', exact:true }).click();
  await expect(page.getByRole('button', { name: 'Chưa đăng ký', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'CV của tôi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đọc bằng Gemini' })).toBeVisible();
});

test('the catalogue has usable navigation on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/welcome');
  await page.getByRole('link', { name: 'Khám phá cuộc thi' }).click();
  await expect(page.getByRole('searchbox', { name: 'Tìm cuộc thi' })).toBeVisible();
  await page.getByRole('button', { name: 'Đề xuất', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Đề xuất cuộc thi' });
  await dialog.getByLabel('Tên cuộc thi').fill('Data Challenge');
  await dialog.getByLabel('Liên kết', { exact: true }).fill('https://example.org/data');
  await dialog.getByRole('button', { name: 'Lưu trong bản demo' }).click();
  await expect(page.getByRole('status')).toHaveText('Đã lưu đề xuất trên trình duyệt.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('theme preference carries from the catalogue to Pool and the CV workspace', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Đổi giao diện sáng tối' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('searchbox',{name:'Tìm cuộc thi'}).fill('HACK@HUSTLY');
  await page.getByRole('link', { name: 'Vào Pool', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('link', { name: 'Find teammates' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Đổi giao diện sáng tối' }).click();
  await page.getByRole('link', { name: 'CV của tôi', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
