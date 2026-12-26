const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { evaluate, identity } = require('./batch.cjs');

test('用語モデルを追加、更新、撤去したときは過去の結果を流用しない', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'otak-lsp-assets-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const out = path.join(root, 'server', 'out');
  const bundle = path.join(out, 'main.js');
  const model = path.join(root, 'resources', 'technical-context', 'usage.bin');
  fs.mkdirSync(path.join(out, 'ipadic'), { recursive: true });
  fs.mkdirSync(path.join(root, 'resources', 'contextual-nouns'), { recursive: true });
  fs.writeFileSync(bundle, '測定用サーバー');
  const before = identity(bundle);
  fs.mkdirSync(path.dirname(model));
  fs.writeFileSync(model, '初版');
  const first = identity(bundle);
  assert.notEqual(first, before);
  fs.writeFileSync(model, '新版');
  assert.notEqual(identity(bundle), first);
  fs.unlinkSync(model);
  assert.equal(identity(bundle), before);
});

function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'otak-lsp-batch-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cache = path.join(root, 'cache');
  const input = path.join(root, 'input');
  fs.mkdirSync(input);
  const file = n => path.join(input, 'part-' + n + '.jsonl');
  for (const n of [1, 2, 3]) fs.writeFileSync(file(n), n + '\n');
  async function* run([from, to]) {
    fs.copyFileSync(from, to);
    yield { last: true };
  }
  const check = (measure = run, id = () => 'v1', workers = 2) =>
    evaluate(input, cache, workers, 'main.js', measure, id);
  return { check, file, cache, run };
}

test('同一ビルドでは入力と出力の両方が一致する分割のみ省略する', async t => {
  const { check, file, cache } = setup(t);
  const first = await check();
  assert.equal(first.reused, 0);
  assert.equal(first.total, 3);
  assert.equal((await check()).reused, 3);
  const data = JSON.parse(fs.readFileSync(first.record, 'utf8'));
  assert.deepEqual(data.results.map(r => r.name), ['part-1.jsonl', 'part-2.jsonl', 'part-3.jsonl']);
  fs.writeFileSync(file(2), 'changed');
  fs.writeFileSync(path.join(cache, 'v1', data.results[0].file), 'truncated');
  assert.equal((await check()).reused, 1);
  assert.equal((await check(undefined, () => 'v2')).reused, 0);
});

test('異常終了した区画を省略せず、成功した区画を再利用できる', async t => {
  const { check, run } = setup(t);
  let attempted = 0;
  async function* fail(args) {
    if (++attempted === 2) {
      fs.writeFileSync(args[1], '途中');
      throw new Error('中断');
    }
    yield* run(args);
  }
  await assert.rejects(check(fail, undefined, 1), /中断/);
  assert.equal(attempted, 2);
  assert.equal((await check()).reused, 1);
});

test('不完全な終了、入力の書き換え、測定中の再ビルドを検出する', async t => {
  const { check, run, file } = setup(t);
  async function* partial() { yield { last: false }; }
  await assert.rejects(check(partial), /未完了/);
  async function* replace(args) {
    yield* run(args);
    fs.writeFileSync(file(1), '別の入力');
  }
  await assert.rejects(check(replace, undefined, 1), /入力が測定途中/);
  let changed = false;
  await assert.rejects(check(undefined, () => {
    if (changed) return 'v2';
    changed = true;
    return 'v1';
  }), /解析資材が変更/);
  assert.equal((await check()).reused, 0);
  for (const n of [0, 11, NaN, 1.25]) await assert.rejects(check(undefined, undefined, n), /並列数/);
});
