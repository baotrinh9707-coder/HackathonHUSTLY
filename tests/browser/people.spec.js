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
  await expect(page.getByRole('link', { name: 'Tải JSON mẫu' })).toBeHidden();
  await page.getByLabel('Chọn tệp CV').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-test') });
  await expect(page.getByRole('button', { name: 'Đọc PDF trên máy' })).toHaveCount(0);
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

test('canceling a Gemini read preserves the draft and lets another file be read', async ({ page }) => {
  await page.route('**/api/people', route => route.fulfill({ json: { geminiEnabled: true, people: [], me: null } }));
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  let attempts = 0;
  await page.route('**/api/people/parse', async route => {
    if (++attempts === 1) {
      await wait;
      await route.fulfill({ json: { cv: { ...sample, name: 'Kết quả cũ đến muộn' }, source: 'gemini' } }).catch(() => {});
    } else {
      await route.fulfill({ json: { cv: sample, source: 'gemini' } });
    }
  });
  await page.goto('/people#cv');
  const name = page.getByLabel('Tên hiển thị');
  await name.fill('Bản nháp ban đầu');
  const selector = page.getByLabel('Chọn tệp CV');
  const upload = fileName => selector.setInputFiles({ name: fileName, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-test') });
  await upload('first.pdf');
  const read = page.getByRole('button', { name: 'Đọc bằng Gemini' });
  await read.click();
  await expect.poll(() => attempts).toBe(1);
  await expect(page.getByText(/Có thể mất tới 30 giây/)).toBeVisible();
  await page.getByRole('button', { name: 'Hủy đọc CV' }).click();
  await expect(name).toHaveValue('Bản nháp ban đầu');
  await expect(selector).toBeEnabled();
  await upload('second.pdf');
  await read.click();
  await expect(name).toHaveValue(sample.name);
  release();
  await expect(page.locator('#draft-source')).toHaveText('Đã nhập từ second.pdf · Đọc bằng Gemini');
  await expect(name).toHaveValue(sample.name);
});

test('a delayed Gemini retry is explicit, cancellable and scoped to the selected file', async ({page}) => {
  await page.clock.install();
  await page.route('**/api/people', route => route.fulfill({json:{people:[],geminiEnabled:true,me:null}}));
  const attempts = [];
  await page.route('**/api/people/parse', route => {
    attempts.push(route.request().postDataBuffer().toString());
    if (attempts.length < 3) return route.fulfill({status:503,headers:{'Retry-After':'30'},json:{error:'Gemini 503'}});
    return route.fulfill({json:{cv:sample,source:'gemini'}});
  });
  await page.goto('/people#cv');
  const upload = id => page.getByLabel('Chọn tệp CV').setInputFiles({name:id+'.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-'+id)});
  const read = page.locator('#parse-file');
  await upload('one');
  await read.click();
  await expect(read).toHaveText('Thử lại bằng Gemini');
  await read.click();
  await expect(read).toBeDisabled();
  await page.getByRole('button',{name:'Hủy đọc CV'}).click();
  await page.clock.fastForward(31000);
  expect(attempts).toEqual(['%PDF-one']);
  await read.click();
  await expect(read).toHaveText('Thử lại bằng Gemini');
  await read.click();
  await upload('two');
  await page.clock.fastForward(15000);
  await read.click();
  await expect(page.getByText(/Đã hẹn đọc lại/)).toBeVisible();
  expect(attempts).toHaveLength(2);
  await page.clock.fastForward(16000);
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue(sample.name);
  expect(attempts).toEqual(['%PDF-one','%PDF-one','%PDF-two']);
});

test('unconfigured OCR and unsupported uploads have explicit API errors', async ({ request }) => {
  const missing = await request.post('/api/people/parse', { headers: { 'Content-Type': 'application/pdf' }, data: Buffer.from('%PDF-sample') });
  expect(missing.status()).toBe(503);
  const invalid = await request.post('/api/people/parse', { headers: { 'Content-Type': 'image/png' }, data: Buffer.from('wrong format') });
  expect(invalid.status()).toBe(415);
});

test('the reviewed JSON downloads with the edited date precision on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/people#cv');
  await page.getByText('Dữ liệu mẫu (tùy chọn)', { exact: true }).click();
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
