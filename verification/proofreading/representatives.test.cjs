const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { representatives, compare } = require('./representatives.cjs');
const { hash, pack, load } = require('./independent.cjs');

const row = { id: 'T00001', category: '技術文書', kind: '用語の取り違え', family: '種類1',
  bad: '青空値を測る。', good: '星空値を測る。', after: { hits: [], control: 0, controlHits: [] } };

test('型の先頭例だけを分割順に採用し、対象外の区画でも保存記録の破損を検出する', t => {
  const root = path.join(os.homedir(), 'tmp');
  fs.mkdirSync(root, { recursive: true });
  const folder = fs.mkdtempSync(path.join(root, 'representatives-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const groups = [[row], [{ ...row, id: 'T00002' }, { ...row, id: 'T00003', family: '種類2', kind: '専門用語の誤記' }]];
  const parts = groups.map((rows, i) => {
    const raw = pack(rows);
    fs.writeFileSync(path.join(folder, 'part-00' + i + '.jsonl.gz'), gzipSync(raw));
    return { measured: hash(raw) };
  });
  fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ parts }));
  assert.deepEqual(representatives(folder, '技術文書').map(r => r.id), ['T00001', 'T00003']);
  assert.deepEqual(representatives(folder, '用語の取り違え'), [row]);
  assert.throws(() => representatives(folder, '未知の分類'), /対象例/u);
  fs.writeFileSync(path.join(folder, 'part-000.jsonl.gz'), gzipSync(pack([])));
  assert.throws(() => representatives(folder, '専門用語の誤記'), /part-000/u);
});

test('以前の診断を入力に混ぜず、今回の公開診断を基準に一致の増減を調べる', async () => {
  let folder;
  const result = await compare([row], async function* ([input, output]) {
    folder = path.dirname(input);
    assert.equal('after' in load(input)[0], false);
    const hit = { a: 0, b: 3, code: 'term-notation', suggestions: ['星空値'], fixes: [] };
    fs.writeFileSync(output, pack([
      { key: row.id + 'b', text: row.bad, preset: 'technical', hits: [hit] },
      { key: row.id + 'g', text: row.good, preset: 'technical', hits: [] }
    ]));
    yield { last: false };
    yield { last: true };
  });
  assert.equal(result.gained, 1);
  assert.equal(result.after.correct, 1);
  assert.equal(fs.existsSync(folder), false);
});

test('言語サーバーが途中で終了した場合や完了を重複通知した場合には集計しない', async () => {
  for (const last of [false, true]) {
    let folder;
    await assert.rejects(compare([row], async function* ([input]) {
      folder = path.dirname(input);
      yield { last };
      yield { last };
    }), last ? /追加/u : /完了しません/u);
    assert.equal(fs.existsSync(folder), false);
  }
});
