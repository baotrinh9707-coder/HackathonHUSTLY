import {test,expect} from '@playwright/test';
import {poolPath} from '../../public/data.js';

test('Pool exits navigate within the local site and preserve the intended return location', async ({page, baseURL}) => {
  await page.goto(poolPath + '?tab=discussion&member=1');
  await page.getByRole('button', {name:'Back',exact:true}).click();
  await expect(page).toHaveURL(new URL('/?member=1', baseURL).href);

  const guestDiscussion = poolPath + '?tab=discussion&prototype=1';
  await page.goto(guestDiscussion);
  await page.getByRole('button', {name:'Sign in',exact:true}).click();
  const login = new URL('/auth/login', baseURL);
  login.searchParams.set('next', guestDiscussion);
  await expect(page).toHaveURL(login.href);
  await page.goBack();
  await page.getByRole('button', {name:'Back',exact:true}).click();
  await expect(page).toHaveURL(new URL('/', baseURL).href);
});

test('announcements, modal, gallery, bell and event info',async({page})=>{
  await page.goto(poolPath+'?tab=announcements');
  const panel=page.getByRole('tabpanel',{name:'Announcements'});
  await expect(panel.getByRole('heading',{level:3})).toHaveCount(3);
  await panel.getByRole('button',{name:/Make sure to join our Discord/}).click();
  const story=page.getByRole('dialog',{name:/Kickoff happens there/});
  await expect(story.getByText(/Every team member/)).toBeVisible();
  await story.getByRole('button',{name:'Open image 1 of 1'}).click();
  await expect(page.getByRole('img',{name:/Image 1 of 1/})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(story).toBeVisible();
  await story.getByRole('button',{name:'Close'}).click();
  await page.getByRole('button',{name:'HACK@HUSTLY',exact:true}).click();
  await expect(page.getByRole('dialog').getByRole('link',{name:'Go to event page'})).toHaveAttribute('href','/c/6Egf9ne6yu');
  await page.keyboard.press('Escape');
  await page.getByRole('tab',{name:'Discussion'}).click();
  await page.getByRole('button',{name:'Announcements, 0 unread'}).click();
  await expect(panel).toBeVisible();
});

test('team search, pagination, filters, profile and visitor restriction',async({page})=>{
  await page.goto(poolPath+'?tab=teams');
  await expect(page.getByText('73 of 73 teams')).toBeVisible();
  await page.getByRole('button',{name:/Show more · 49 left/}).click();
  await expect(page.getByRole('button',{name:/Show more · 25 left/})).toBeVisible();
  await page.getByRole('searchbox',{name:'Search teams'}).fill('cosmic');
  await expect(page.getByText('2 of 73 teams')).toBeVisible();
  await expect(page).toHaveURL(/q=cosmic/);
  await page.getByRole('button',{name:/Cosmic Raiders/}).click();
  await expect(page.getByRole('button',{name:'Request to join'})).toBeDisabled();
  await page.getByRole('button',{name:'Member 1'}).click();
  await expect(page.getByRole('dialog',{name:'Member 1'})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Filter',exact:true}).click();
  await page.getByRole('button',{name:'2+',exact:true}).click();
  await page.getByRole('button',{name:'See 0 teams'}).click();
  await expect(page.getByText('No teams match your filters.')).toBeVisible();
  await page.getByRole('button',{name:/^Filter 1$/}).click();
  await page.getByRole('button',{name:'Reset'}).click();
  await page.getByRole('button',{name:'See 2 teams'}).click();
  await expect(page.getByText('2 of 73 teams')).toBeVisible();
});

test('round switching and local rule edits persist across reload',async({page})=>{
  await page.goto(poolPath+'?tab=rounds');
  await page.getByRole('button',{name:/Registration .*Completed/}).click();
  await expect(page.getByText('No rules published for this round.')).toBeVisible();
  await page.getByRole('button',{name:/Demo day .*Upcoming/}).click();
  await expect(page.getByText('Rules will be published when the round opens.')).toBeVisible();
  await page.getByRole('button',{name:/Build Phase .*Ongoing/}).click();
  await page.getByRole('button',{name:'Add rule'}).click();
  await page.getByRole('textbox',{name:'New rule'}).fill('Local test rule');
  await page.getByRole('button',{name:'Add',exact:true}).click();
  await page.getByText('Local test rule',{exact:true}).getByRole('button',{name:'Edit rule'}).click();
  await page.getByRole('textbox',{name:'Rule',exact:true}).fill('Local revised rule');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.reload();
  await expect(page.getByText('Local revised rule',{exact:true})).toBeVisible();
});

test('discussion search and categories preserve guest editing boundary',async({page})=>{
  await page.goto(poolPath+'?tab=discussion');
  await page.getByRole('button',{name:'Rules Q&A',exact:true}).click();
  await expect(page.getByText('No topics yet.')).toBeVisible();
  await page.getByRole('button',{name:'Find teammates',exact:true}).click();
  await page.getByRole('button',{name:'Popular'}).click();
  const results=page.locator('#forum-results').getByRole('listitem');
  await expect(results.nth(1)).toContainText('how to use this thing');
  await page.getByRole('textbox',{name:'Search topics'}).fill('discord');
  await expect(results).toHaveCount(2);
  await page.getByRole('button',{name:/IMPORTANT UPDATE/}).click();
  await expect(page.getByText('You are viewing as a guest. Sign in to join the discussion.')).toBeVisible();
  await page.getByRole('button',{name:'Like topic'}).click();
  await expect(page.getByRole('status')).toHaveText('Sign in to join the discussion.');
});

test('tour switches tabs, and support exposes observed channels',async({page})=>{
  await page.goto(poolPath+'?tab=announcements');
  await page.getByRole('button',{name:'Settings'}).click();
  await page.getByRole('menuitem',{name:'How this pool works'}).click();
  const guide=page.getByRole('dialog',{name:'How this pool works'});
  await expect(guide).toContainText('Step 1/5');
  await guide.getByRole('button',{name:'Next'}).click();
  await expect(guide).toContainText('Find teammates');
  await guide.getByRole('button',{name:'Step 5'}).click();
  await expect(page.getByRole('tab',{name:'Discussion'})).toHaveAttribute('aria-selected','true');
  await guide.getByRole('button',{name:'Got it'}).click();
  await expect(guide).toHaveCount(0);
  await page.getByRole('button',{name:'Support'}).click();
  await expect(page.getByRole('link',{name:/Discord Preferred/})).toHaveAttribute('href','https://discord.gg/vmutnbA5b');
});

test('desktop summary, placeholder tab, theme and Vietnamese controls',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto(poolPath+'?tab=announcements');
  await expect(page.getByRole('heading',{name:'MY TEAM',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'Coming soon'}).click();
  await expect(page.getByRole('heading',{name:'Project library'})).toBeVisible();
  await page.getByRole('button',{name:'Toggle theme'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.getByRole('button',{name:'Change language / Đổi ngôn ngữ'}).click();
  await expect(page.getByRole('tab',{name:'Sắp ra mắt'})).toHaveAttribute('aria-selected','true');
  await page.getByRole('button',{name:'Xem tất cả →'}).click();
  await expect(page.getByRole('tabpanel',{name:'Thông báo'})).toBeVisible();
});

test('enhanced round leads to demo, blocks incomplete draft then confirms sample',async({page})=>{
  await page.goto(poolPath+'?tab=rounds&prototype=1');
  await page.getByRole('link',{name:'Rà hồ sơ',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Rà hồ sơ trước khi nộp'})).toBeVisible();
  await expect(page.getByText(/Rounds hiển thị 21:00/)).toBeVisible();
  await page.getByRole('button',{name:'Rà hồ sơ',exact:true}).click();
  await expect(page.getByText('7 mục hồ sơ cần bổ sung · 5 mục memo cần xem lại')).toBeVisible();
  await expect(page.getByRole('button',{name:'Xác nhận hồ sơ demo'})).toBeDisabled();
  await page.getByRole('button',{name:'Sửa hồ sơ'}).click();
  await page.getByRole('button',{name:'Dùng hồ sơ mẫu'}).click();
  await expect(page.getByRole('textbox',{name:'Tên đội'})).toHaveValue('TeamABC');
  await page.getByRole('button',{name:'Rà hồ sơ',exact:true}).click();
  await expect(page.getByText('0 mục hồ sơ cần bổ sung · 0 mục memo cần xem lại')).toBeVisible();
  await page.getByRole('button',{name:'Xác nhận hồ sơ demo'}).click();
  await expect(page.getByRole('heading',{name:'Đã xác nhận hồ sơ demo'})).toBeVisible();
});

test('review endpoint returns bounded demo evidence',async({request})=>{
  const response=await request.post('/api/review',{data:{memo:'Vấn đề quan sát: Ảnh minh họa trang Rounds có hạn nộp khác booklet.'}});
  expect(response.status()).toBe(200);
  const body=await response.json();
  expect(body.mode).toBe('demo');
  expect(body.items).toHaveLength(5);
  expect(body.items.find(item=>item.id==='problem')?.label).toBe('found');
});

