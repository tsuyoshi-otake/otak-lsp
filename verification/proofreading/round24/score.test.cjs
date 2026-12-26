const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { pairEvidence, publicEvidence, summarize, validateInputs } = require('./score.cjs');

const problem = { id: 'T00001', category: '技術文書', kind: '専門用語の誤記', family: '例',
  bad: '📦プロコトル', good: '📦プロトコル' };
const bad = { key: problem.id + 'b', text: problem.bad, hits: [], preset: 'technical' };
const good = { ...bad, key: problem.id + 'g', text: problem.good };
const hit = { a: 4, b: 6, suggestions: ['コト', 'トコ'], fixes: [] };

test('正誤をまたいだ重複と記号・全半角の違いだけの再利用を拒否する', () => {
  validateInputs([problem], []);
  assert.throws(() => validateInputs([problem], [{ bad: 'ﾌﾟﾛﾄｺﾙ。', good: '別の文' }]));
  assert.throws(() => validateInputs([problem, { ...problem, id: 'T00002', good: '別の文' }], []));
});

test('順不同の結果を本文と設定で照合し、重複・欠落・取り違えを拒否する', () => {
  assert.equal(pairEvidence([problem], [good, bad]).length, 1);
  for (const docs of [[good, good], [bad], [bad, { ...good, text: bad.text }], [good, { ...bad, preset: 'general' }]]) {
    assert.throws(() => pairEvidence([problem], docs));
  }
});

test('候補一致と位置一致、対照文の助言、改善と後退を区別する', () => {
  const miss = { hits: [{ ...hit, suggestions: ['違', '誤', '否', 'トコ'] }], control: 0 };
  const match = { hits: [hit], control: 2 };
  const up = { ...problem, before: miss, after: match };
  const down = { ...problem, before: match, after: miss };
  const single = summarize([up]);
  assert.deepEqual(single.before, { position: 1, correct: 0, control: 0, clean: 0 });
  assert.deepEqual(single.after, { position: 1, correct: 1, control: 1, clean: 0 });
  const both = summarize([up, down]);
  assert.deepEqual([both.gained, both.lost, both.added, both.removed], [1, 1, 1, 1]);
  assert.deepEqual([both.families, both.gainedFamilies, both.lostFamilies, both.fullFamilies, both.missedFamilies],
    [1, 1, 1, 0, 0]);
});

test('公文書の照合では本文と診断を検査し、処理時間は含めない', () => {
  const doc = { key: 'R0001', text: '原文。', hits: [], preset: 'official-notice', ms: 4 };
  const row = { id: doc.key, source: 1, sha256: createHash('sha256').update(doc.text).digest('hex') };
  const result = publicEvidence(row, doc);
  assert.deepEqual(publicEvidence(row, { ...doc, ms: 11 }), result);
  assert.notDeepEqual(publicEvidence(row, { ...doc, hits: [{ code: '例' }] }), result);
  assert.throws(() => publicEvidence(row, { ...doc, text: '別の文。' }));
});
