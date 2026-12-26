const assert = require('node:assert/strict');
const { test } = require('node:test');
const { counters, checkAllocation } = require('./score.cjs');
const { hash } = require('../independent.cjs');

const correct = { hits: [{ a: 0, b: 3, suggestions: ['圧縮機'], fixes: [] }], control: 0 };
const row = { id: 'T', category: '技術文書', kind: '用語の取り違え',
  family: '用語の取り違え・圧縮機→送風機', bad: '送風機を動かす。', good: '圧縮機を動かす。', after: correct };

test('最終版の全件集計に比較対象のない文を含め、既出の語と訂正内容を区別する', () => {
  const sums = counters([{ bad: '圧縮機お起動。', good: '圧縮機を起動。' }]);
  sums.add(row);
  sums.add({ ...row, after: { hits: [{ a: 0, b: 3, suggestions: ['扇風機'], fixes: [] }], control: 1 } });
  const totals = sums.result();
  assert.deepEqual(totals.全体, {
    n: 2, position: 2, correct: 1, control: 1, clean: 1,
    changes: 1, families: 1, smallest: 2, largest: 2, fullFamilies: 0, missedFamilies: 0,
    semantic: { suggested: 0, correct: 0, only: 0, control: 0 }
  });
  const { semantic, ...rest } = totals.全体;
  assert.deepEqual(totals.用語既出数1, rest);
  assert.deepEqual(totals['技術文書・未出'], rest);
  assert.deepEqual(totals['用語の取り違え・未出'].semantic, semantic);
  const old = counters([row]);
  old.add(row);
  assert.equal(old.result()['全体・未出'], undefined);
});

test('分野と内訳の名称が重なっても分野別の和が全体と一致する', () => {
  const sums = counters([]);
  sums.add({ ...row, category: '同音異義語', kind: '名詞の誤変換' });
  sums.add({ ...row, family: '別の型', category: '告示・通知', kind: '同音異義語' });
  const totals = sums.result();
  assert.equal(totals.同音異義語.n, 1);
  assert.equal(totals['内訳・同音異義語'].n, 1);
  assert.equal(totals.全体.n, totals.同音異義語.n + totals['告示・通知'].n);
  assert.equal(totals['同音異義語・未出'].n, 1);
});

test('同じ修正を別規則も提示した場合は意味判定だけの成果にしない', () => {
  const sums = counters([]);
  const hit = { ...correct.hits[0], code: 'term-notation', message: '前後の説明には「圧縮機」がよく合います。' };
  sums.add({ ...row, after: { hits: [hit], control: 1, controlHits: [hit] } });
  sums.add({ ...row, after: { hits: [hit, ...correct.hits], control: 0 } });
  assert.deepEqual(sums.result()['用語の取り違え・未出'].semantic,
    { suggested: 2, correct: 2, only: 1, control: 1 });
});

test('分野と出題用の用語表記に矛盾があれば中断する', () => {
  const sums = counters([]);
  assert.throws(() => sums.add({ ...row, family: '用語の取り違え・送風機→圧縮機' }));
  assert.throws(() => checkAllocation([{ ...row, category: 'その他' }]));
  assert.throws(() => checkAllocation([{ ...row, paired: true }]));
});

test('測定対象の層別抽出を入力と区画順から再現し、比較対象の差し替えを検出する', () => {
  const groups = [['誤字脱字', 50000], ['同音異義語', 50000], ['慣用句', 50000], ['文法・敬語', 50000],
    ['技術文書', 30000, '用語の取り違え'], ['技術文書', 20000, '専門用語の誤記'], ['告示・通知', 40000], ['解説・広報', 10000]];
  const parts = Array.from({ length: 50 }, () => []);
  for (const [category, size, kind] of groups) {
    const sorted = Array.from({ length: size }, (_, j) => {
      const id = (kind ?? category) + j;
      return { id, key: hash('r26' + id) };
    }).sort((a, b) => a.key.localeCompare(b.key));
    sorted.forEach(({ id }, i) => parts[i % 50].push({ id, category, kind, paired: i < size / 10 }));
  }
  const items = parts.flat();
  checkAllocation(items);
  items[0].paired = false;
  assert.throws(() => checkAllocation(items));
});
