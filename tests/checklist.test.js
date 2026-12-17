import test from 'node:test';
import assert from 'node:assert/strict';
import {blankDraft,exampleDraft,normalizeDraft,checkFiles,reviewSample,validateReview,questions} from '../public/checklist.js';

test('empty and malformed drafts produce only actionable checks',()=>{
  assert.deepEqual(normalizeDraft(null),blankDraft);
  assert.equal(normalizeDraft({shared:'true'}).shared,false);
  assert.equal(checkFiles(blankDraft).filter(check=>check.ok).length,0);
  assert.ok(reviewSample(blankDraft).every(item=>item.label==='missing'));
});
test('example satisfies all seven submission checks and reviews all five questions',()=>{
  assert.ok(checkFiles(exampleDraft).every(item=>item.ok));
  const result=reviewSample(exampleDraft);
  assert.equal(result.length,5);
  assert.ok(result.every(item=>item.label==='found'&&exampleDraft.memo.includes(item.evidence)));
});
test('deadline checklist rejects unsupported links and oversize submissions',()=>{
  const result=checkFiles({...exampleDraft,folder:'https://drive.google.com.example/drive/folders/x',prototype:'javascript:alert(0)',memoPages:'2',videoMinutes:'3.1'});
  assert.equal(result.filter(item=>!item.ok).length,4);
});
test('valid prototype URL must occur in the first memo line',()=>{
  const draft={...exampleDraft,memo:'TeamABC\n'+exampleDraft.memo};
  assert.equal(checkFiles(draft).find(item=>item.title.includes('dòng đầu')).ok,false);
  const differentLink={...exampleDraft,memo:exampleDraft.memo.replace(exampleDraft.prototype,exampleDraft.prototype+'-v2')};
  assert.equal(checkFiles(differentLink).find(item=>item.title.includes('dòng đầu')).ok,false);
});
test('model review marks fabricated evidence as unclear',()=>{
  const unverified=questions.map(({id})=>({id,label:'found',evidence:'Invented evidence',detail:'Check this'}));
  assert.ok(validateReview(unverified,exampleDraft.memo).every(item=>item.label==='unclear'&&item.evidence===''));
  assert.throws(()=>validateReview(unverified.slice(1),exampleDraft.memo));
});

