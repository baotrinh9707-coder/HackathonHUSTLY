// A repeatable, interactive local demo. Uses the normal Hustly sign-in,
// profile editor and inbox in two separate, dedicated Chrome profiles.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { poolPath } from '../public/data.js';

const origin = 'http://127.0.0.1:4173';
const profiles = [
  { key:'captain', name:'Minh Khuê', tribe:'Ocea', domain:'Product Design', province:'Đà Nẵng',
    skills:'UX Research, Figma, Prototyping', university:'Đại học Bách khoa Đà Nẵng',
    bio:'Mình đang tìm đồng đội thích giải quyết vấn đề của sinh viên bằng thiết kế và dữ liệu.' },
  { key:'teammate', name:'Khánh An', tribe:'Ferno', domain:'Business, Entrepreneurship, Startup Strategy', province:'Hà Nội',
    skills:'Data Analysis, Product Strategy, SQL', university:'Đại học Bách khoa Hà Nội',
    bio:'Mình thích biến dữ liệu thành những quyết định sản phẩm có thể kiểm chứng. Đang tìm một đội để cùng làm thử ý tưởng mới.',
    avatar:true },
];

async function prepare(context, p) {
  const page = context.pages()[0] || await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(origin + '/auth/login?next=/user/member');
  await page.getByRole('link', { name:'Tiếp tục với tài khoản demo' }).click();
  const current = await page.getByRole('heading', { level:1 }).innerText();
  if (current === 'Trình Bảo') {
    await page.locator('.profile-head .primary[data-edit]').click();
    const form = page.locator('.profile-editor');
    for (const key of ['name','university','province','domain','skills','bio']) {
      await form.locator('[name=' + key + ']').fill(p[key]);
    }
    await form.locator('[name=tribe]').selectOption(p.tribe);
    if (p.avatar) {
      await form.locator('[name=avatar]').setInputFiles(fileURLToPath(new URL('../public/assets/organizer.png', import.meta.url)));
      await form.locator('[name=birthday]').fill('2003-03-01');
      await form.locator('[name=showAge]').check();
    }
    await form.locator('[name=project]').first().check();
    await form.locator('[data-add]').click();
    await form.locator('fieldset [name=title]').fill('Campus Sprint');
    await form.locator('fieldset [name=role]').fill(p.avatar ? 'Phân tích dữ liệu' : 'Thiết kế sản phẩm');
    await form.locator('fieldset [name=award]').fill('Top 10');
    await form.getByRole('button', { name:'Lưu thay đổi' }).last().click();
    await page.getByRole('heading', { level:1, name:p.name }).waitFor();
  }
  await page.goto(origin + '/messages?member=1');
  await page.locator('#contacts .team-row').first().waitFor();
  return page;
}

const contexts = [];
const prepareOnly = process.argv.includes('--prepare');
try {
  const response = await fetch(origin + '/messages');
  if (!response.ok || !(await response.text()).includes('messages.js')) throw new Error('Hãy chạy npm start trên cổng 4173 trước.');
  for (const p of profiles) {
    const dir = fileURLToPath(new URL('../.local-data/demo-' + p.key + '/', import.meta.url));
    const context = await chromium.launchPersistentContext(dir, { channel:'chrome', headless:prepareOnly, viewport:null });
    contexts.push(context);
    const page = await prepare(context, p);
    console.log('Hustly local · ' + await page.locator('#account .clip').innerText());
    if (p.key === 'captain') await page.goto(origin + poolPath + '?member=1&tab=teams');
    else await page.goto(origin + '/messages?member=1&tab=invites');
  }
  if (!prepareOnly) {
    console.log('Thử mời từ cửa sổ Pool rồi phản hồi ở cửa sổ hộp thư. Đóng hai cửa sổ khi hoàn tất.');
    await Promise.all(contexts.map(ctx => new Promise(resolve => ctx.once('close', resolve))));
  }
} finally {
  await Promise.all(contexts.map(context => context.close()));
}
