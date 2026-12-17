import { test, expect } from '@playwright/test';
import { poolPath } from '../../public/data.js';

test('member mode shows the locked application and participation by round', async ({ page }) => {
  await page.goto(poolPath+'?tab=teams');
  await page.getByRole('button', { name:'Settings' }).click();
  await page.getByRole('menuitem', { name:'Try member mode' }).click();

  const team = page.getByRole('tabpanel', { name:'My team' });
  await expect(team.getByRole('heading', { name:'Team workspace' })).toBeVisible();
  await team.getByRole('button', { name:'View registration' }).click();
  const application = page.getByRole('dialog', { name:'View registration' });
  await expect(application.getByText('Read-only application')).toBeVisible();
  await application.getByText('Mai Sample', { exact:false }).click();
  await expect(application.getByText('Product design')).toBeVisible();
  await application.getByRole('button', { name:'Close' }).click();

  await team.getByRole('button', { name:'View in Teams' }).click();
  await expect(page.getByRole('dialog', { name:'Studio Comet' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name:'My team' }).click();
  await team.getByRole('button', { name:'View submission' }).click();
  const rounds = page.getByRole('tabpanel', { name:'Rounds & submit' });
  await expect(rounds.getByText('Not submitted', { exact:true })).toBeVisible();
  await expect(rounds.getByText('Not taking part in this round', { exact:true })).toBeVisible();
  await expect(rounds.getByRole('button', { name:'Add rule' })).toHaveCount(0);
  await rounds.getByRole('link', { name:'Open the prototype checklist' }).click();
  await expect(page).toHaveURL(/\/demo\?member=1$/);
  await page.getByRole('link', { name:'Về Rounds & submit' }).click();
  await expect(page.getByRole('tab', { name:'My team' })).toBeVisible();
  await expect(rounds).toBeVisible();

  await page.getByRole('button', { name:'Settings' }).click();
  await page.getByRole('menuitem', { name:'Back to guest view' }).click();
  await expect(page.getByRole('tab', { name:'My team' })).toHaveCount(0);
});

test('opening a round announcement reduces the unread count across reloads', async ({ page }) => {
  await page.goto(poolPath+'?tab=rounds&member=1');
  await expect(page.getByRole('button', { name:'Announcements, 3 unread' })).toBeVisible();
  const rounds = page.getByRole('tabpanel', { name:'Rounds & submit' });
  await rounds.getByRole('button', { name:/Build Phase brief/ }).click();
  const brief = page.getByRole('dialog', { name:'Build Phase brief' });
  await expect(brief.getByRole('link', { name:/drive.google.com/ })).toBeVisible();
  await brief.getByRole('button', { name:'Close' }).click();
  await expect(page.getByRole('button', { name:'Announcements, 2 unread' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name:'Announcements, 2 unread' })).toBeVisible();
});

test('member publishes an anonymous local topic, comments and toggles reactions', async ({ page }) => {
  await page.goto(poolPath+'?tab=discussion&member=1');
  await page.getByRole('button', { name:'New topic' }).click();
  const editor = page.getByRole('dialog', { name:'New topic' });
  await editor.getByLabel('Category').selectOption('Rules Q&A');
  await editor.getByLabel('Title').fill('Local submission question');
  await editor.getByLabel('Content').fill('Where can I see the checklist?');
  await editor.getByRole('checkbox', { name:'Post anonymously' }).check();
  await editor.getByRole('button', { name:'Post locally' }).click();

  const topic = page.getByRole('dialog', { name:'Local submission question' });
  await expect(topic.getByText('Anonymous', { exact:true })).toBeVisible();
  const comment = topic.getByRole('textbox', { name:'Write a comment' });
  await expect(topic.getByRole('button', { name:'Send' })).toBeDisabled();
  await comment.fill('Open the prototype checklist in Build Phase.');
  const like = topic.getByRole('button', { name:'Like topic' });
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed','true');
  await expect(comment).toHaveValue('Open the prototype checklist in Build Phase.');
  await topic.getByRole('button', { name:'Send' }).click();
  await expect(topic.getByText('Open the prototype checklist in Build Phase.')).toBeVisible();
  await topic.getByRole('button', { name:'Like comment 1' }).click();

  await page.reload();
  await page.getByRole('button', { name:/Local submission question/ }).click();
  await expect(topic.getByText('Anonymous', { exact:true })).toBeVisible();
  await expect(topic.getByText('Open the prototype checklist in Build Phase.')).toBeVisible();
  await expect(topic.getByRole('button', { name:'Like comment 1' })).toHaveAttribute('aria-pressed','true');
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed','false');
});
