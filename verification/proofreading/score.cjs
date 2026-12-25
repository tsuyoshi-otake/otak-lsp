// node verification/proofreading/score.cjs [--round11] [人工例のJSONL] [公文書のJSONL] [補助試験のJSONL]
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

// 問題文、対照文、出典は初回のものを共有する。製品ごとの結果は丸ごと入れ替え、
// 今回の記録が欠けているときに初回の診断や判定を混ぜない。
function attachResults(original, results, isPublic) {
  assert.equal(results.length, original.length);
  const map = new Map(results.map(row => [row.id, row]));
  return original.map(row => {
    const result = map.get(row.id);
    assert(result, row.id);
    const { otak, jr } = result;
    const hash = isPublic ? row.sha256 : digest(JSON.stringify([row.bad, row.good]));
    assert.equal(result.sha256, hash, row.id);
    const preset = isPublic ? (row.source <= 25 ? modes[2] : modes[3]) : row.otak.preset;
    assert.equal(otak.preset, preset, row.id);
    assert.equal(jr.mode, preset === modes[2] ? 4 : preset === modes[3] ? 5 : 0, row.id);
    for (const n of [jr.n, jr.v, jr.b]) assert(Number.isInteger(n) && n >= 0, row.id);
    if (isPublic) {
      for (const result of [otak, jr]) {
        assert(['なし', '参考', '保留', '誤'].includes(result.status), row.id);
        assert(Number.isFinite(result.ms) && result.ms >= 0, row.id);
      }
    } else {
      for (const result of [otak, jr]) {
        assert(Number.isInteger(result.control) && result.control >= 0, row.id);
        for (const h of result.hits) {
          assert(Number.isInteger(h.a) && Number.isInteger(h.b) && h.a >= 0 &&
            h.a < h.b && h.b <= row.bad.length, row.id);
        }
      }
      assert.equal(jr.ranges.length, jr.hits.length, row.id);
      jr.ranges.forEach(([a, b], i) => {
        const hit = jr.hits[i];
        // 文頭で選択が空なら、指摘欄から確認した語の右端だけを補完する。
        assert.equal(a, hit.a, row.id);
        if (a || b) assert.equal(b, hit.b, row.id);
      });
    }
    return { ...row, otak, jr };
  });
}

function scoreProbes(fresh) {
  const directory = path.join(__dirname, 'round11');
  const inputs = load(path.join(directory, 'context-probes.jsonl'));
  const records = load(fresh || path.join(directory, 'probe-results.jsonl'));
  const results = new Map(records.map(r => [r.key, r]));
  assert.equal(records.length, 36);
  assert.equal(results.size, 36);
  function lookup(key, text, preset) {
    const record = results.get(key);
    assert(record, key);
    if (fresh) assert.equal(record.text, text, key);
    assert.equal(record.preset, preset, key);
    return record.hits;
  }
  const pairs = [], official = [];
  for (const row of inputs) {
    if (row.bad !== undefined) {
      const hits = lookup(row.id + 'b', row.bad, 'general');
      const control = lookup(row.id + 'g', row.good, 'general').length;
      pairs.push({ ...row, otak: { hits, control } });
    } else {
      official.push(lookup(row.id, row.text, Number(row.id.slice(1)) <= 400 ? modes[2] : modes[3]));
    }
  }
  assert.equal(pairs.length, 12);
  assert.equal(official.length, 12);
  console.log('補助試験 otak-lsp 同音異義語12組（位置・候補・対照文）', summarize(pairs, 'otak'),
    '公文書想定12文の指摘あり', official.filter(hits => hits.length > 0).length);
}

function run() {
  const args = process.argv.slice(2);
  const repeat = args[0] === '--round11';
  if (repeat) args.shift();
  const read = (name, isPublic) => repeat ? attachResults(data(name),
    load(path.join(__dirname, 'round11', name + '.jsonl')), isPublic) : data(name);
  const rows = read('pairs', false);
  const publicRows = read('public', true);
  const sources = require('./round10/sources.json');
  assert.equal(rows.length, 3000);
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
  assert.equal(new Set(rows.flatMap(r => [r.bad, r.good])).size, rows.length * 2);
  assert.equal(publicRows.length, 300);
  assert.equal(new Set(publicRows.map(r => r.sha256)).size, 300);
  assert.equal(new Set(sources.map(r => r.url)).size, 50);
  for (const s of sources) assert.equal(publicRows.filter(r => r.source === s.source).length, 6);
  assert(args.length <= (repeat ? 3 : 2), '引数が多すぎます');
  const [fresh, publicInput, probes] = args;
  if (fresh) {
    const records = load(fresh);
    assert.equal(records.length, 6000);
    const latest = new Map(records.map(r => [r.key, r]));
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
    const records = load(publicInput);
    assert.equal(records.length, 300);
    const latest = new Map(records.map(r => [r.key, r]));
    assert.equal(latest.size, publicRows.length);
    for (const r of publicRows) {
      const hit = latest.get(r.id);
      assert.equal(digest(hit.text), r.sha256);
      assert.equal(hit.preset, r.source <= 25 ? 'official-notice' : 'public-relations');
      assert.deepEqual(hit.hits.map(h => h.code), r.otak.codes, r.id + ' は要再判定');
      if (repeat) assert.equal(digest(JSON.stringify(hit.hits)), r.otak.diagnosticHash, r.id + ' は要再判定');
    }
    console.log('公文書の原文ハッシュと診断を照合。目視判定は' + (repeat ? '再比較分。' : '初回分。'));
  }
  if (repeat) scoreProbes(probes);
  console.log('otak-lsp 単独修正で一致', rows.filter(r => r.otak.hits.some(h =>
    h.fixes.some(s => r.bad.slice(0, h.a) + s + r.bad.slice(h.b) === r.good))).length);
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
module.exports = { difference, overlaps, flags, summarize, quantiles, attachResults };
