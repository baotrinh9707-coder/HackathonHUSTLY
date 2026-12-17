import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { poolPath } from '../../public/data.js';

const sample = JSON.parse(readFileSync(new URL('../../public/sample-cv.json', import.meta.url), 'utf8'));

test('visit from Pool, search unsigned competitors and read their project history', async ({ page }) => {
  await page.goto(poolPath + '?tab=myTeam&member=1');
  await page.getByRole('link', { name: 'Find teammates' }).click();
  await expect(page.getByRole('link', { name: 'Pool · HACK@HUSTLY' })).toHaveAttribute('href', /member=1/);
  await page.getByRole('button', { name: 'Chưa đăng ký', exact: true }).click();
  await page.getByRole('searchbox').fill('ha my');
  await page.getByRole('button', { name: 'Xem hồ sơ Hà My' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hà My' });
  await expect(dialog.getByText('Lớp mở')).toBeVisible();
  await expect(dialog.getByText('10/2025 – Hiện tại')).toBeVisible();
  await expect(dialog.getByText('@example.org', { exact: false })).toHaveCount(0);
  await dialog.getByRole('link', { name: 'Thêm CV để liên hệ' }).click();
  await expect(page.getByRole('button', { name: 'Đọc bằng Gemini' })).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('import JSON, review dates and use the swipe deck with undo and a sample match', async ({ page }) => {
  await page.goto('/people#cv');
  await page.getByLabel('Chọn tệp CV').setInputFiles({
    name: 'profile.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)),
  });
  await page.getByRole('button', { name: 'Nhập tệp JSON' }).click();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue(sample.name);
  await expect(page.getByLabel('Bắt đầu')).toHaveValue('09/2025');
  await expect(page.getByLabel('Kết thúc')).toHaveValue('18/01/2026');
  await page.getByText('Xem dữ liệu JSON').click();
  await expect(page.locator('pre')).toContainText('"day": null');
  await page.getByLabel('Bắt đầu').fill('31/02/2025');
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click();
  await expect(page.getByRole('alert')).toHaveText(/Mốc thời gian không hợp lệ/);
  await page.getByLabel('Bắt đầu').fill('2025');
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click();
  const card = page.getByRole('article', { name: 'Thẻ ghép CV của Hà My' });
  await expect(card.getByText('100% tương đồng')).toBeVisible();
  await card.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác bỏ qua' }).click();
  await expect(card).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 30, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 145, box.y + 42, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('status').first()).toContainText('Đã kết nối với Hà My');
  await page.getByRole('link', { name: 'Kết nối', exact: true }).click();
  await expect(page.getByText('Kết nối mẫu · ha-my@example.org')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Kết nối mẫu · ha-my@example.org')).toBeVisible();
});

test('two browser sessions can exchange invitations and only mutual interest opens contact', async ({ page, browser, baseURL }) => {
  const otherContext = await browser.newContext({ baseURL });
  try {
    const other = await otherContext.newPage();
    for (const [tab, name, email] of [[page, 'Người A local', 'nguoi-a@example.org'], [other, 'Người B local', 'nguoi-b@example.org']]) {
      await tab.goto('/people#cv');
      await tab.getByLabel('Tên hiển thị').fill(name);
      await tab.getByLabel('Kỹ năng', { exact: true }).fill('Python');
      await tab.getByLabel('Email liên hệ').fill(email);
      await tab.getByLabel('Hiển thị hồ sơ để người khác tìm và mời tôi thi cùng').check();
      await tab.getByRole('button', { name: 'Lưu hồ sơ' }).click();
      await expect(tab).toHaveURL(/#match$/);
    }
    await page.getByRole('link', { name: 'Khám phá', exact: true }).click();
    await page.getByRole('button', { name: 'Xem hồ sơ Người B local' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Quan tâm' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Rút lời mời' })).toBeVisible();
    await expect(page.getByText('nguoi-b@example.org', { exact: true })).toHaveCount(0);
    await other.getByRole('link', { name: 'Kết nối', exact: true }).click();
    await other.getByRole('button', { name: 'Đồng ý kết nối' }).click();
    await expect(other.getByRole('link', { name: 'nguoi-a@example.org' })).toHaveAttribute('href', 'mailto:nguoi-a@example.org');
    await page.getByRole('button', { name: 'Đóng hồ sơ' }).click();
    await page.getByRole('link', { name: 'Kết nối', exact: true }).click();
    await expect(page.getByRole('link', { name: 'nguoi-b@example.org' })).toBeVisible();
    await other.getByRole('link', { name: 'CV của tôi', exact: true }).click();
    await other.getByLabel('Hiển thị hồ sơ để người khác tìm và mời tôi thi cùng').uncheck();
    await other.getByRole('button', { name: 'Lưu hồ sơ' }).click();
    await expect(other).toHaveURL(/#match$/);
    await page.getByRole('button', { name: 'Làm mới' }).click();
    await expect(page.getByRole('link', { name: 'nguoi-b@example.org' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Khám phá', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Xem hồ sơ Người B local' })).toHaveCount(0);
  } finally { await otherContext.close(); }
});

test('file OCR is explicit, preserves the draft on error and fills editable JSON on success', async ({ page }) => {
  await page.route('**/api/people', async route => {
    const response = await route.fetch();
    await route.fulfill({ json: { ...await response.json(), geminiEnabled: true } });
  });
  let uploads = 0;
  await page.route('**/api/people/parse', async route => {
    uploads++;
    expect(route.request().headers()['content-type']).toBe('application/pdf');
    expect(route.request().postDataBuffer().subarray(0, 5).toString()).toBe('%PDF-');
    if (uploads === 1) return route.fulfill({ status: 429, json: { error: 'Gemini đang giới hạn lượt đọc CV.' } });
    await route.fulfill({ json: { cv: sample, source: 'gemini' } });
  });
  await page.goto('/people#cv');
  await page.getByLabel('Tên hiển thị').fill('Bản nháp');
  await page.getByLabel('Chọn tệp CV').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-test') });
  expect(uploads).toBe(0);
  await page.getByRole('button', { name: 'Đọc bằng Gemini' }).click();
  await expect(page.getByText('Gemini đang giới hạn lượt đọc CV.')).toBeVisible();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue('Bản nháp');
  await page.getByRole('button', { name: 'Đọc bằng Gemini' }).click();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue(sample.name);
  await expect(page.locator('#draft-source')).toHaveText('Đã nhập từ scan.pdf · Đọc bằng Gemini');
  await expect(page.getByLabel('Kết thúc')).toHaveValue('18/01/2026');
  await expect(page.getByLabel('Hiển thị hồ sơ để người khác tìm và mời tôi thi cùng')).not.toBeChecked();
  await page.getByText('Xem dữ liệu JSON').click();
  const preview = page.locator('#json-preview pre');
  await expect(preview).toContainText(sample.name);
  expect(JSON.parse(await preview.innerText())).toEqual(sample);
});

test('unconfigured OCR and unsupported uploads have explicit API errors', async ({ request }) => {
  const missing = await request.post('/api/people/parse', { headers: { 'Content-Type': 'application/pdf' }, data: Buffer.from('%PDF-sample') });
  expect(missing.status()).toBe(503);
  const invalid = await request.post('/api/people/parse', { headers: { 'Content-Type': 'image/png' }, data: Buffer.from('wrong format') });
  expect(invalid.status()).toBe(415);
});

test('reading a selectable PDF locally replaces the sample draft and identifies the source', async ({ page, context }) => {
  const writer = await context.newPage();
  await writer.setContent('<h1>Minh An</h1><p>minh-an@example.org</p><h2>Technical Skills</h2>' +
    '<p>Languages: Python (Intermediate), SQL (Basic).</p><h2>Experience</h2>' +
    '<p>Data Analyst Intern – Jun 2024 - Sep 2024</p><p>• Built a reporting dashboard.</p>' +
    '<h2>Projects</h2><p>Mobility dashboard 2025</p><p>• Aggregated bus data.</p>');
  const pdf = await writer.pdf();
  await writer.close();
  await page.goto('/people#cv');
  await page.getByRole('button', { name: 'Dùng CV mẫu' }).click();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue(sample.name);
  await page.getByLabel('Chọn tệp CV').setInputFiles({ name: 'my-resume.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.locator('#draft-source')).toContainText('CV mẫu');
  await page.getByRole('button', { name: 'Đọc PDF trên máy' }).click();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue('Minh An');
  await expect(page.getByLabel('Kỹ năng', { exact: true })).toHaveValue('Python, SQL');
  await expect(page.locator('#draft-source')).toHaveText('Đã nhập từ my-resume.pdf · Đọc trên máy');
  await page.getByText('Xem dữ liệu JSON').click();
  const preview = page.locator('#json-preview pre');
  await expect(preview).toContainText('Data Analyst Intern');
  const cv = JSON.parse(await preview.innerText());
  expect(cv.experience.map(({ title }) => title)).toEqual(['Data Analyst Intern', 'Mobility dashboard']);
  expect(cv.experience[0].start).toEqual({ year: 2024, month: 6, day: null });
  expect(cv.experience[0].end).toEqual({ year: 2024, month: 9, day: null });
  expect(JSON.stringify(cv)).not.toContain('@example.org');
});

test('the reviewed JSON downloads with the edited date precision on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/people#cv');
  await page.getByRole('button', { name: 'Dùng CV mẫu' }).click();
  await expect(page.getByLabel('Bắt đầu')).toHaveValue('09/2025');
  await page.getByLabel('Bắt đầu').fill('2025');
  await page.getByText('Xem dữ liệu JSON').click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải CV dạng JSON' }).click();
  const downloaded = await downloading;
  const actual = JSON.parse(readFileSync(await downloaded.path(), 'utf8'));
  expect(downloaded.suggestedFilename()).toBe('cv-dong-doi.json');
  expect(actual.experience[0].start).toEqual({ year: 2025, month: null, day: null });
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await page.getByRole('link', { name: 'Khám phá', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Khám phá hồ sơ' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole('link', { name: 'CV của tôi', exact: true }).click();
    await expect(page.getByLabel('Bắt đầu')).toHaveValue('2025');
  }
});
