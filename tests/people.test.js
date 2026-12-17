import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkedDate, compareCvs, cvLimits, docxType, formatDate, normalizeCv, parseDate, uploadLimit } from '../public/cv.js';
import { extractBrief, extractCv, geminiCvSchema, geminiModels, validateUpload } from '../lib/cv-reader.js';
import { createPeopleStore } from '../lib/people-store.js';

const sample = JSON.parse(readFileSync(new URL('../public/sample-cv.json', import.meta.url), 'utf8'));
const pdf = Buffer.from('%PDF-1.7\nTest fixture');
const profile = (name, listed) => ({ cv: { ...sample, name }, email: name + '@example.org', listed, registered: false });
const { interests: sampleInterests, skills: sampleSkills, ...sampleProfile } = sample;
const geminiReply = data => Response.json({
  steps: [{ type: 'thought', content: [] }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(data) }] }],
});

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
    assert.equal(input.model, 'gemini-3.5-flash-lite');
    assert.equal(input.store, false);
    assert.deepEqual(input.response_format, { type: 'text', mime_type: 'application/json', schema: geminiCvSchema });
    assert.equal(input.input[0].type, 'text');
    assert.deepEqual(input.input[1], { type: 'document', mime_type: 'application/pdf', data: pdf.toString('base64') });
    return geminiReply({ ...sampleProfile, technicalSkills: [], otherSkills: sampleSkills,
      statedInterests: sampleInterests, coreExpertise: [] });
  };
  assert.deepEqual(await extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl }), sample);
  assert.equal(calls, 1);
});

test('Gemini matching uses Technical Skills and uses Core Expertise only when stated interests are missing', async () => {
  const skills = ['C++', 'Python', 'SQL', 'PyTorch', 'TensorFlow', 'Hugging Face Transformers',
    'Scikit-learn', 'NLP', 'Consistency Models', 'Data-Driven Multimodal Learning'];
  const expertise = ['NLP', 'Consistency Models', 'Data-Driven Multimodal Learning'];
  const candidate = { skills: ['Python', 'SQL', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Docker'],
    interests: ['NLP', 'Consistency Models', 'Computer Vision'] };
  const lists = { technicalSkills: skills, otherSkills: ['ChromaDB'], statedInterests: [], coreExpertise: expertise };
  const run = overrides => extractCv(pdf, 'application/pdf', { key: 'test-only',
    fetchImpl: async () => geminiReply({ ...sampleProfile, ...lists, ...overrides }) });
  const cv = await run({});
  assert.deepEqual(cv.skills, skills);
  assert.deepEqual(cv.interests, expertise);
  assert.equal(compareCvs(cv, candidate).score, 64);
  const withProficiency = [...skills];
  withProficiency.splice(0, 3, 'C++ (Basic)', 'Python (Intermediate)', 'SQL (Basic)');
  const labeled = await run({ technicalSkills: withProficiency });
  assert.deepEqual(labeled.skills, skills);
  assert.equal(compareCvs(labeled, candidate).score, 64);
  assert.deepEqual((await run({ statedInterests: ['Robotics'] })).interests, ['Robotics']);
  assert.deepEqual((await run({ technicalSkills: [] })).skills, ['ChromaDB']);
});

test('a long Gemini project description is shortened without rejecting the CV', async () => {
  const details = 'A'.repeat(633);
  const project = { ...sample.experience[0], detail: details };
  const fetchImpl = async () => geminiReply({
    ...sampleProfile, experience: [...sample.experience, project],
    technicalSkills: sampleSkills, otherSkills: [], statedInterests: sampleInterests, coreExpertise: [],
  });
  const cv = await extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl });
  assert.deepEqual(cv.skills, sampleSkills);
  assert.deepEqual(cv.interests, sampleInterests);
  assert.deepEqual(cv.experience[0], sample.experience[0]);
  assert.equal(cv.experience[1].detail.length, cvLimits.detail);
  assert.ok(cv.experience[1].detail.endsWith('…'));
  assert.deepEqual(cv.experience[1].start, project.start);
  assert.throws(() => normalizeCv({ ...sample, experience: [project] }), /quá dài/);
});

test('Gemini ongoing entries with an end date and minor date quirks are normalized cleanly', async () => {
  const fetchImpl = async () => Response.json({
    steps: [{ type: 'model_output', content: [{ type: 'text', text: '```json\n' + JSON.stringify({
      ...sampleProfile,
      summary: null,
      experience: [
        { title: 'Research Assistant', detail: 'VNUHCM', start: { year: 2025, month: 11, day: null }, end: { year: 2025, month: 11, day: null }, ongoing: true },
        { title: 'Bad day entry', detail: 'Desc', start: { year: 2025, month: 2, day: 29 }, end: { year: 2024, month: 1, day: null }, ongoing: false },
        { title: '   ', detail: 'Ignored blank title', start: null, end: null, ongoing: false },
      ],
      technicalSkills: [...sampleSkills, null, ''], otherSkills: [], statedInterests: sampleInterests, coreExpertise: [],
    }) + '\n```' }] }],
  });
  const cv = await extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl });
  assert.equal(cv.summary, '');
  assert.deepEqual(cv.skills, sampleSkills);
  assert.equal(cv.experience.length, 2);
  assert.deepEqual(cv.experience[0], {
    title: 'Research Assistant', detail: 'VNUHCM',
    start: { year: 2025, month: 11, day: null }, end: null, ongoing: true,
  });
  assert.deepEqual(cv.experience[1].start, { year: 2025, month: 2, day: null });
  assert.equal(cv.experience[1].end, null);
});

test('competition autofill uses its own schema and ignores invalid contacts and dates', async () => {
  const fetchImpl = async (_,options) => {
    const {schema} = JSON.parse(options.body).response_format;
    assert.ok(schema.required.includes('host'));
    assert.ok(!schema.required.includes('technicalSkills'));
    const fields = Object.fromEntries(schema.required.map(key => [key,'']));
    return geminiReply({...fields,title:'Campus Sprint',start:'2027-01-01',end:'January',contact:'invalid'});
  };
  assert.deepEqual(await extractBrief(pdf, 'application/pdf', {key:'test-only',fetchImpl}), {title:'Campus Sprint',start:'2027-01-01'});
});

test('Gemini retries overload twice and keeps the same request until it succeeds', async () => {
  const requests = [];
  const fetchImpl = async (_, options) => {
    requests.push(options);
    if (requests.length === 1) return new Response('busy', { status: 503 });
    if (requests.length === 2) return new Response('rate limit', { status: 429, headers: { 'Retry-After': '1' } });
    return geminiReply({ ...sampleProfile, technicalSkills: sampleSkills, otherSkills: [],
      statedInterests: sampleInterests, coreExpertise: [] });
  };
  assert.deepEqual(await extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl }), sample);
  assert.equal(requests.length, 3);
  assert.ok(requests.every(request => request === requests[0]));
});

test('Gemini switches to the fallback model when the first model stays overloaded', async () => {
  const models = [];
  const fetchImpl = async (_, options) => {
    const { model } = JSON.parse(options.body);
    models.push(model);
    if (model === geminiModels[0]) return new Response(null, { status: 503 });
    return geminiReply({ ...sampleProfile, technicalSkills: sampleSkills, otherSkills: [],
      statedInterests: sampleInterests, coreExpertise: [] });
  };
  assert.deepEqual(await extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl }), sample);
  assert.deepEqual(models, [geminiModels[0], geminiModels[0], geminiModels[0], geminiModels[1]]);
});

test('Gemini stops after repeated overload and skips retries that exceed its deadline', async () => {
  let attempts = 0;
  const fetchImpl = async () => {
    attempts++;
    return new Response(null, { status: 503 });
  };
  await assert.rejects(extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl }), { status: 503 });
  assert.equal(attempts, 3 * geminiModels.length);
  attempts = 0;
  const busy = async () => {
    attempts++;
    return new Response(null, { status: 429, headers: { 'Retry-After': '120' } });
  };
  await assert.rejects(extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl: busy }), {
    status: 429, message: /sau 120 giây/, retryAfter: 120,
  });
  assert.equal(attempts, geminiModels.length);
});

test('Gemini distinguishes a timeout and stops retries when the client disconnects', async () => {
  const expired = async () => { throw new DOMException('Deadline expired', 'TimeoutError'); };
  await assert.rejects(extractCv(pdf, 'application/pdf', { key: 'test-only', fetchImpl: expired }), { status: 504 });

  const client = new AbortController();
  let attempts = 0;
  const interrupted = async (_, request) => {
    attempts++;
    client.abort();
    assert.equal(request.signal.aborted, true);
    return new Response(null, { status: 503 });
  };
  await assert.rejects(extractCv(pdf, 'application/pdf', {
    key: 'test-only', clientSignal: client.signal, fetchImpl: interrupted,
  }), { status: 502 });
  assert.equal(attempts, 1);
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
  for (const [reply, status] of [[new Response(null, { status: 403 }), 502], [Response.json({ steps: [] }), 422]]) {
    await assert.rejects(extractCv(pdf, 'application/pdf', { key: 'test', fetchImpl: async () => reply }), { status });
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
