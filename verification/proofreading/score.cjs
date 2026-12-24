// node verification/proofreading/score.cjs [再測定した人工例のJSONL] [再測定した公文書のJSONL]
// 引数なしでは記録済みの初回値を集計する。比較用の文や判断は言語サーバーには渡さない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const load = file => fs.readFileSync(file, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const data = name => load(path.join(__dirname, 'round10', name + '.jsonl'));
const modes = ['general', 'technical', 'official-notice', 'public-relations'];
const categories = ['誤字脱字', '同音異義語', '慣用句', '文法・敬語', '技術文書', '告示・通知', '解説・広報'];
const digest = s => crypto.createHash('sha256').update(s).digest('hex');

// 共通接頭辞と接尾辞を独立に比較し、同じ文字の重複はどちらの指摘も許す。
// 脱字は長さ0の境界に接した場合も数える。指摘理由の正誤はこの値から判断できない。
function difference(bad, good) {
  assert.notEqual(bad, good);
  let left = 0, suffix = 0;
  while (left < bad.length && bad[left] === good[left]) left++;
  while (suffix < bad.length && bad[bad.length - 1 - suffix] === good[good.length - 1 - suffix]) suffix++;
  // 接頭辞を先に確定したときの右端と、接尾辞を先に確定したときの左端をとる。
  // 短い方の文字列を両側で二重に消費しない。
  const limit = Math.min(bad.length, good.length);
  return [Math.min(left, limit - suffix), bad.length - Math.min(suffix, limit - left)];
}

function overlaps([x, y], { a, b }) {
  if (x === y) return a <= x && b >= x;
  return a < y && b > x;
}

function candidates(h) {
  const words = h.suggestions.slice(0, 3).map(s => s.replace(/^「(.+)」に変更する$/u, '$1'));
  return [...new Set([...h.fixes, ...words])];
}

function flags(row, product) {
  const { bad, good } = row;
  const diff = difference(bad, good);
  const r = row[product];
  const hits = r.hits;
  let position = false, correct = false;
  for (const h of hits) {
    assert(Number.isInteger(h.a) && Number.isInteger(h.b) && h.a >= 0 && h.a <= h.b && h.b <= bad.length, row.id);
    if (overlaps(diff, h)) position = true;
    const choices = product === 'otak' ? candidates(h) : h.match === undefined ? [] : [h.match];
    const matches = choices.some(s => bad.slice(0, h.a) + s + bad.slice(h.b) === good);
    if (product === 'jr' && h.match !== undefined) assert(matches, row.id);
    if (matches) correct = true;
  }
  assert(!correct || position, row.id);
  return { position, correct, control: r.control > 0 };
}

function summarize(rows, product) {
  const flagsByPair = rows.map(r => flags(r, product));
  return ['position', 'correct', 'control'].map(key => flagsByPair.filter(f => f[key]).length);
}

function quantiles(ms) {
  assert(ms.every(t => Number.isFinite(t) && t >= 0));
  ms.sort((a, b) => a - b);
  return [0.5, 0.95].map(q => ms[Math.ceil(ms.length * q) - 1].toFixed(2)).join(' / ');
}

function run() {
  const rows = data('pairs');
  const publicRows = data('public');
  const sources = require('./round10/sources.json');
  assert.equal(rows.length, 3000);
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
  assert.equal(new Set(rows.flatMap(r => [r.bad, r.good])).size, rows.length * 2);
  assert.equal(publicRows.length, 300);
  assert.equal(new Set(publicRows.map(r => r.sha256)).size, 300);
  assert.equal(new Set(sources.map(r => r.url)).size, 50);
  for (const s of sources) assert.equal(publicRows.filter(r => r.source === s.source).length, 6);
  const [fresh, publicInput] = process.argv.slice(2);
  if (fresh) {
    const latest = new Map(load(fresh).map(r => [r.key, r]));
    assert.equal(latest.size, 6000);
    for (const row of rows) {
      const bad = latest.get(row.id + 'b'), good = latest.get(row.id + 'g');
      assert.equal(bad.text, row.bad);
      assert.equal(good.text, row.good);
      assert.equal(bad.preset, row.otak.preset);
      assert.equal(good.preset, row.otak.preset);
      row.otak = { ...row.otak, hits: bad.hits, control: good.hits.length, ms: [bad.ms, good.ms] };
    }
  }
  for (const r of rows) {
    assert(categories.includes(r.category));
    assert(modes.includes(r.otak.preset));
    assert.equal(r.jr.mode, r.otak.preset === modes[2] ? 4 : r.otak.preset === modes[3] ? 5 : 0);
    assert(r.jr.n >= r.jr.hits.length && (r.jr.n === 0) === (r.jr.hits.length === 0), r.id);
    for (const p of ['otak', 'jr']) assert.equal(r[p].ms.length, 2);
  }
  console.log('分野 / 組数 / otak-lsp（位置・候補・対照文） / Just Right!7（同順）');
  for (const [i, category] of [...categories, '全体'].entries()) {
    const list = category === '全体' ? rows : rows.filter(r => r.category === category);
    assert.equal(list.length, [500, 500, 500, 500, 500, 400, 100, 3000][i]);
    console.log(category, list.length, summarize(list, 'otak'), summarize(list, 'jr'));
  }
  if (publicInput) {
    const latest = new Map(load(publicInput).map(r => [r.key, r]));
    assert.equal(latest.size, publicRows.length);
    for (const r of publicRows) {
      const hit = latest.get(r.id);
      assert.equal(digest(hit.text), r.sha256);
      assert.equal(hit.preset, r.source <= 25 ? 'official-notice' : 'public-relations');
      assert.deepEqual(hit.hits.map(h => h.code), r.otak.codes, r.id + ' は要再判定');
    }
    console.log('公文書の原文ハッシュと診断コードが一致。目視判定は初回分。');
  }
  for (const p of ['otak', 'jr']) {
    console.log(p, '人工例の中央値 / p95 (ms)', quantiles(rows.flatMap(r => r[p].ms)));
    for (const r of publicRows) {
      const v = r[p];
      assert.equal(v.status === 'なし', (p === 'jr' ? v.n + v.b + v.v : v.codes.length) === 0);
      assert.equal(v.status === '誤', v.reason.length > 0);
    }
    for (const part of [publicRows.slice(0, 150), publicRows.slice(150), publicRows]) {
      console.log(p, '公文書', part.length, '指摘・誤・保留',
        part.filter(r => r[p].status !== 'なし').length,
        part.filter(r => r[p].status === '誤').length,
        part.filter(r => r[p].status === '保留').length);
    }
  }
}

if (require.main === module) run();
module.exports = { difference, overlaps, flags, summarize, quantiles };
