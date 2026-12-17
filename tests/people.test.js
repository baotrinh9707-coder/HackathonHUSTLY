import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkedDate, compareCvs, cvSchema, docxType, formatDate, normalizeCv, parseDate, uploadLimit } from '../public/cv.js';
import { extractCv, validateUpload } from '../lib/cv-reader.js';
import { createPeopleStore } from '../lib/people-store.js';

const sample = JSON.parse(readFileSync(new URL('../public/sample-cv.json', import.meta.url), 'utf8'));
const pdf = Buffer.from('%PDF-1.7\nTest fixture');
const profile = (name, listed) => ({ cv: { ...sample, name }, email: name + '@example.org', listed, registered: false });

test('CV dates preserve day, month or year precision and validate leap years', () => {
  for (const value of ['', '2025', '03/2025', '29/02/2024']) assert.equal(formatDate(parseDate(value)), value);
  assert.deepEqual(parseDate('2024'), { year: 2024, month: null, day: null });
  for (const invalid of ['29/02/2025', '00/2024', '31/04/2025', '2024-ish']) assert.throws(() => parseDate(invalid));
  assert.throws(() => checkedDate({ year: 2025, month: null, day: 3 }));
  const experience = [{ ...sample.experience[0], start: parseDate('12/2025'), end: parseDate('2025') }];
  assert.deepEqual(normalizeCv({ ...sample, experience }).experience, experience);
  experience[0].end = parseDate('11/2025');
  assert.throws(() => normalizeCv({ ...sample, experience }), /kết thúc/);
  assert.deepEqual(normalizeCv(sample), sample);
});

test('similarity explains shared evidence, resolves aliases and ignores personal fields', () => {
  const left = { skills: ['React.js', 'Python'], interests: ['Giáo dục'], name: 'A' };
  const right = { skills: ['React', 'SQL'], interests: ['EdTech'], name: 'B' };
  assert.deepEqual(compareCvs(left, right), { score: 65, skills: ['React'], interests: ['EdTech'] });
  assert.equal(compareCvs(right, left).score, 65);
  assert.equal(compareCvs({ ...right, name: 'A' }, left).score, 65);
  assert.equal(compareCvs({ ...left, interests: [] }, { ...right, interests: [] }).score, 50);
  assert.equal(compareCvs({ skills: [], interests: [] }, { skills: [], interests: [] }).score, 0);
});

test('Gemini receives an inline document and JSON schema and returns an editable draft', async () => {
  let calls = 0;
  const fetchImpl = async (url, options) => {
    calls++;
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
    assert.equal(options.headers['x-goog-api-key'], 'test-only');
    const input = JSON.parse(options.body);
    assert.equal(input.model, 'test-model');
    assert.equal(input.store, false);
    assert.deepEqual(input.response_format, { type: 'text', mime_type: 'application/json', schema: cvSchema });
    assert.equal(input.input[0].type, 'text');
    assert.deepEqual(input.input[1], { type: 'document', mime_type: 'application/pdf', data: pdf.toString('base64') });
    return Response.json({ steps: [{ type: 'thought', content: [] }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(sample) }] }] });
  };
  assert.deepEqual(await extractCv(pdf, 'application/pdf', { key: 'test-only', model: 'test-model', fetchImpl }), sample);
  assert.equal(calls, 1);
});

test('CV reader rejects invalid files, missing configuration and unreadable upstream results', async () => {
  assert.throws(() => validateUpload(Buffer.alloc(uploadLimit + 1), 'application/pdf'), { status: 413 });
  assert.throws(() => validateUpload(pdf, 'image/png'), { status: 415 });
  assert.throws(() => validateUpload(Buffer.alloc(0), 'image/png'), { status: 400 });
  assert.doesNotThrow(() => validateUpload(Buffer.from('89504e470d0a1a0a', 'hex'), 'image/png'));
  assert.doesNotThrow(() => validateUpload(Buffer.from('ffd8ff', 'hex'), 'image/jpeg'));
  assert.throws(() => validateUpload(Buffer.from('PK\x03\x04regular.zip'), docxType), { status: 415 });
  assert.doesNotThrow(() => validateUpload(Buffer.from('PK\x03\x04word/document.xml'), docxType));
  await assert.rejects(extractCv(pdf, 'application/pdf', {}), { status: 503 });
  for (const [reply, status] of [[new Response(null, { status: 429 }), 429], [new Response(null, { status: 503 }), 503], [Response.json({ steps: [] }), 422]]) {
    await assert.rejects(extractCv(pdf, 'application/pdf', { key: 'test', model: 'test', fetchImpl: async () => reply }), { status });
  }
});

test('opt-in, two-way contact, withdrawals and privacy survive reopening the local store', t => {
  const dir = mkdtempSync(join(tmpdir(), 'hustly-people-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'people.json');
  let store = createPeopleStore(file);
  const alice = profile('Alice', false), bob = profile('Bob', true);
  store.saveProfile('owner-a', alice);
  store.saveProfile('owner-b', bob);
  const idA = store.view('owner-a').me.id, idB = store.view('owner-b').me.id;
  const person = (owner, id) => store.view(owner).people.find(p => p.id === id);
  assert.equal(person('owner-b', idA), undefined);
  assert.throws(() => store.choose('owner-b', idA, 'like'), { status: 404 });
  assert.throws(() => store.choose('owner-a', idB, 'like'), { status: 409 });
  store.saveProfile('owner-a', { ...alice, listed: true });
  store.choose('owner-a', idB, 'like');
  assert.equal(person('owner-b', idA).incoming, true);
  assert.equal(person('owner-a', idB).email, null);
  store.choose('owner-b', idA, 'like');
  store = createPeopleStore(file);
  assert.equal(person('owner-a', idB).email, bob.email);
  assert.equal(person('owner-b', idA).email, alice.email);
  assert.equal(person('stranger', idB).email, null);
  store.choose('owner-a', idB, 'clear');
  assert.equal(person('owner-b', idA).email, null);
  store.saveProfile('owner-a', alice);
  assert.equal(person('owner-b', idA), undefined);
  store.saveProfile('owner-a', { ...alice, listed: true });
  assert.equal(person('owner-b', idA).choice, null);
  assert.equal(person('owner-a', idB).incoming, false);
});
