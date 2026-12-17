import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads';
import { fold, normalizeCv, parseDate } from '../public/cv.js';
import { PeopleError } from './people-store.js';

const sectionLabels = {
  summary: /^(about( me)?|profile|personal description|professional summary|career objective|summary|gioi thieu( ban than)?|tom tat|muc tieu nghe nghiep)$/,
  skills: /^(technical skills|skills( and tools)?|competencies|ky nang( chuyen mon)?|cong nghe)$/,
  interests: /^(interests|research interests|areas of interest|linh vuc quan tam|so thich)$/,
  expertise: /^(core expertise|areas of expertise|chuyen mon|linh vuc)$/,
  experience: /^(experience|professional experience|work experience|employment( history)?|language and experience|kinh nghiem( lam viec)?)$/,
  projects: /^(projects|selected projects|personal projects|portfolio|du an( ca nhan| tieu bieu)?)$/,
  other: /^(education( and training)?|achievements( and awards)?|awards( and honors)?|certifications|publications|languages|references|contact( information)?|hoc van|giai thuong|thanh tich|chung chi|ngoai ngu|lien he)$/,
};
const bullet = /^[•◦●▪–\-]\s+/;
const contact = /@|https?:\/\/|\b(?:linkedin|github|facebook)\.com\b|^(?:(?:phone|tel|mobile|dien thoai)\s*:\s*)?(?:\+?\d[\s().-]*){8,}$|\b(?:passport|cccd|can cuoc|date of birth)\b/i;
const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const monthWords = months.join('|');
const dateToken = String.raw`(?:(?:\d{1,2}[./]){1,2}\d{4}|(?:` + monthWords + String.raw`)[a-z]*[ .]+\d{4}|\d{4})`;
const present = 'present|current|now|ongoing|hiện tại|đến nay';
const dateTail = new RegExp(String.raw`(?:^|[\s,|(\u00a0])(` + dateToken + String.raw`)(?:\s*(?:[-–—]|to|đến)\s*(` + dateToken + '|' + present + String.raw`))?\s*\)?$`, 'i');

function parseMonthDate(text) {
  const monthWord = /^([a-z]+)[ .]+(\d{4})$/i.exec(text);
  try {
    if (!monthWord) return parseDate(text.replaceAll('.', '/'));
    const month = months.indexOf(monthWord[1].slice(0, 3).toLowerCase()) + 1;
    return parseDate(month + '/' + monthWord[2]);
  } catch {
    return null;
  }
}

function dateLine(text) {
  const match = dateTail.exec(text);
  if (!match) return null;
  const start = parseMonthDate(match[1]);
  const ongoing = Boolean(match[2] && new RegExp('^(?:' + present + ')$', 'i').test(match[2]));
  const end = match[2] && !ongoing ? parseMonthDate(match[2]) : null;
  if (!start || (end && (end.year < start.year || (end.year === start.year
      && (end.month ?? 12) * 32 + (end.day ?? 31) < (start.month ?? 1) * 32 + (start.day ?? 1))))) return null;
  return { title: text.slice(0, match.index).replace(/[\s,|(\-–—]+$/, ''), start, end, ongoing };
}

function components(items) {
  const visible = items.filter(item => item.str?.trim() && item.transform);
  visible.sort((a, b) => b.transform[5] - a.transform[5]);
  const rows = [];
  for (const item of visible) {
    const row = rows.at(-1);
    const y = item.transform[5];
    if (row && Math.abs(y - row.y) < 2) row.items.push(item);
    else rows.push({ y, items: [item] });
  }
  return rows.map(({ items }) => {
    items.sort((a, b) => a.transform[4] - b.transform[4]);
    const groups = [];
    let right = -Infinity;
    for (const item of items) {
      const x = item.transform[4];
      const space = x - right;
      if (space > 33) groups.push(item.str.trim());
      else groups[groups.length - 1] += (space > 0.6 ? ' ' : '') + item.str;
      right = Math.max(right, x + item.width);
    }
    return { lead: groups[0].trim(), text: groups.join(' ').replace(/\s+/g, ' ').trim() };
  });
}

function organize(rows) {
  const sections = { header: [], summary: [], skills: [], interests: [], expertise: [], experience: [], projects: [], other: [] };
  let current = 'header';
  for (const row of rows) {
    const clean = fold(row.text).replace(/[&/]+/g, ' and ').replace(/\s+/g, ' ').replace(/:$/, '').trim();
    const label = Object.keys(sectionLabels).find(key => sectionLabels[key].test(clean));
    if (label) current = label;
    else if (!contact.test(fold(row.text))) {
      const prefix = clean.split(':', 1)[0].trim();
      const inline = clean.includes(':') && ['interests', 'expertise'].find(key => sectionLabels[key].test(prefix));
      sections[inline || current].push(row);
    }
  }
  return sections;
}
const stripBullet = text => text.replace(bullet, '').trim();
const clip = (text, max) => text.trim().slice(0, max).trimEnd();
function tags(rows) {
  return rows.flatMap(({ text }) => stripBullet(text).replace(/^[^:]{1,38}:\s*/, '').split(/[,;|•]+/))
    .map(text => clip(text.trim().replace(/[.!]+$/, '')
      .replace(/\s*\((?:basic|intermediate|advanced|beginner|proficient)\)\s*$/i, '')
      .replace(/(\p{L})\s+-\s+(\p{L})/gu, '$1-$2'), 64))
    .filter(Boolean).slice(0, 32);
}
function interestTags(sections) {
  const explicit = tags(sections.interests);
  return explicit.length ? explicit : tags(sections.expertise);
}

function experience(rows) {
  const entries = [];
  for (const { text, lead } of rows) {
    const heading = !bullet.test(text) && dateLine(text);
    const previous = entries.at(-1);
    if (heading?.title) {
      entries.push({ ...heading, title: clip(heading.title, 160), detail: '' });
    } else if (previous && !/^(?:link|url|portfolio)\s*:/i.test(text)) {
      const separation = bullet.test(text) ? '\n' : ' ';
      previous.detail = clip(previous.detail + separation + stripBullet(bullet.test(text) ? text : lead), 600);
    }
  }
  return entries;
}

function cvFromSections(sections) {
  const names = sections.header.slice(0, 5).map(row => row.text).filter(text =>
    /^[\p{L}\p{M}][\p{L}\p{M} .’'-]+$/u.test(text) && text.split(/\s+/).length <= 7
    && !/^(?:cv|resume|curriculum vitae|portfolio)(?:\s|$)/i.test(text));
  const name = names[0] ?? '';
  const summary = clip(sections.summary.map(row => row.text).join(' '), 1200);
  const target = /(?:\bas\s+an?\b|\bpositions?\s+(?:as|of)\b|vai trò|vị trí)\s+([^,.]{3,90})(?=[,.]|$)/iu.exec(summary)?.[1];
  const headline = names[1] ?? target ?? '';
  const skills = tags([...sections.skills, ...sections.expertise]);
  const interests = interestTags(sections);
  const entries = [...experience(sections.experience).filter(e => !/ielts|toeic|toefl/i.test(e.title)), ...experience(sections.projects)].slice(0, 24);
  if (!(name && (skills.length || entries.length || summary))) {
    throw new PeopleError(422, 'Chưa nhận diện được hồ sơ từ lớp văn bản PDF. Thử Đọc bằng Gemini hoặc điền tay.');
  }
  return normalizeCv({ name: clip(name, 100), headline: clip(headline, 160), summary, skills, interests, experience: entries });
}

export function extractPdfCv(bytes) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: bytes, execArgv: [] });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new PeopleError(422, 'Mất quá nhiều thời gian để đọc PDF. Thử tệp ngắn hơn.'));
    }, 12000);
    worker.once('message', result => {
      clearTimeout(timer);
      if (result.error) reject(new PeopleError(result.status, result.error));
      else resolve(result.value);
    });
    worker.once('error', () => {
      clearTimeout(timer);
      reject(new PeopleError(422, 'Không mở được lớp văn bản PDF. Kiểm tra tệp hoặc thử Đọc bằng Gemini.'));
    });
    worker.once('exit', () => {
      clearTimeout(timer);
      reject(new PeopleError(422, 'Không hoàn thành được việc đọc PDF.'));
    });
  });
}

async function readPdfSections(bytes) {
  const { getDocumentProxy } = await import('unpdf');
  const document = await getDocumentProxy(bytes, { isEvalSupported: false, enableXfa: false, maxImageSize: 16_777_216 });
  try {
    if (document.numPages > 15) throw new PeopleError(413, 'Đọc PDF trên máy hỗ trợ tối đa 15 trang.');
    const pages = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      if (content.items.length > 12000) throw new PeopleError(413, 'Trang PDF có quá nhiều dữ liệu.');
      pages.push(content.items);
    }
    return organize(pages.flatMap(components));
  } finally {
    await document.loadingTask.destroy();
  }
}

if (!isMainThread) {
  try {
    const sections = await readPdfSections(workerData);
    parentPort.postMessage({ value: cvFromSections(sections) });
  }
  catch (error) {
    parentPort.postMessage(error instanceof PeopleError ? { error: error.message, status: error.status }
      : { error: 'Không mở được lớp văn bản PDF. Kiểm tra tệp hoặc thử Đọc bằng Gemini.', status: 422 });
  }
}
