// node verification/proofreading/score.cjs [--round11|--round12|--round13|--round17] [人工例のJSONL] [公文書のJSONL] [第11回のみ補助試験のJSONL]
// 引数なしでは記録済みの初回値を集計する。比較用の文や判断は言語サーバーには渡さない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const load = file => fs.readFileSync(file, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const data = (name, round) => load(path.join(__dirname, round, name + '.jsonl'));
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

function validateResult(row, { otak, jr }, isPublic) {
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
    // 選択範囲に複数の指摘が重なる場合、画面で確認した追加の見出しは末尾に記録する。
    assert(jr.ranges.length <= jr.hits.length && jr.hits.length <= jr.n, row.id);
    assert.equal(jr.ranges.length === 0, jr.n === 0, row.id);
    for (const h of jr.hits.slice(jr.ranges.length)) {
      assert.equal(h.additional, true, row.id);
      assert(jr.hits.slice(0, jr.ranges.length).some(p => overlaps([p.a, p.b], h)), row.id);
    }
    jr.ranges.forEach(([a, b], i) => {
      const hit = jr.hits[i];
      assert.equal(hit.additional, undefined, row.id);
      // 文頭で選択が空なら、指摘欄から確認した語の右端だけを補完する。
      assert.equal(a, hit.a, row.id);
      if (a || b) assert.equal(b, hit.b, row.id);
    });
  }
}

// 第13回と第17回では比較対象を第12回に固定し、otak-lsp の結果だけを差し替える。
// 測定値が欠けているときに他の回の診断や判定を補わない。
function attachResults(original, results, isPublic, fixedComparator = false) {
  assert.equal(results.length, original.length);
  const map = new Map(results.map(row => [row.id, row]));
  return original.map(row => {
    const result = map.get(row.id);
    assert(result, row.id);
    const hash = isPublic ? row.sha256 : digest(JSON.stringify([row.bad, row.good]));
    assert.equal(result.sha256, hash, row.id);
    if (fixedComparator) assert(!('jr' in result), row.id);
    const measured = { otak: result.otak, jr: fixedComparator ? row.jr : result.jr };
    validateResult(row, measured, isPublic);
    return { ...row, ...measured };
  });
}

// 改善後に固定した入力の順序・文面・出典を照合する。改行コードの差は無視する。
function validateRound12(rows, publicRows, sources) {
  const hashLines = list => digest(list.map(r => JSON.stringify(r)).join('\n') + '\n');
  assert.equal(hashLines(rows.map(({ id, category, kind, bad, good }) => ({ id, category, kind, bad, good }))),
    '94334c8e5a2d12363ecb78cea1ba63f3c9a0e660743438b33964b02d26cb998f', '人工例の入力が変わっています');
  assert.equal(hashLines(publicRows.map(({ id, source, location, length, sha256 }) =>
    ({ id, source, location, length, sha256 }))),
    '221630781ccf698bbdb66502a16d52c287c986467723d2419bf8db8de6813e5a', '原文の参照情報が変わっています');
  assert.equal(digest(JSON.stringify(sources)),
    '28d49921f2959c81a18a095d5adb3fc7e72a9b2f33bf1483175fac339ed5cc4d', '出典が変わっています');
  const expected = { 技術文書: modes[1], '告示・通知': modes[2], '解説・広報': modes[3] };
  for (const row of rows) {
    assert.equal(row.otak.preset, expected[row.category] ?? modes[0], row.id);
    validateResult(row, row, false);
  }
  for (const row of publicRows) validateResult(row, row, true);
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
  const round = args[0]?.startsWith('--') ? args.shift().slice(2) : 'round10';
  assert(['round10', 'round11', 'round12', 'round13', 'round17'].includes(round), '指定した比較回はありません');
  const repeat = round === 'round11';
  const fixedComparator = round === 'round13' || round === 'round17';
  const parent = fixedComparator ? 'round12' : repeat ? 'round10' : round;
  const read = (name, isPublic) => parent === round ? data(name, round) :
    attachResults(data(name, parent), data(name, round), isPublic, fixedComparator);
  const rows = read('pairs', false);
  const publicRows = read('public', true);
  const sources = require('./' + parent + '/sources.json');
  if (parent === 'round12') validateRound12(rows, publicRows, sources);
  if (fixedComparator) {
    assert.equal(digest(JSON.stringify([...rows, ...publicRows].map(r => r.jr))),
      'ab2c26437337c5dceb88cb5b3b80f16c037fc3803da5bbd905bcf267a0ca60f1', '比較対象の実測値が変わっています');
    console.log('Just Right!7 は同じ入力での第12回の実測値を使用。');
  }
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
      if (round !== 'round10') assert.equal(digest(JSON.stringify(hit.hits)), r.otak.diagnosticHash, r.id + ' は要再判定');
    }
    console.log('公文書の原文ハッシュと診断を照合。目視判定は ' + round + ' の記録を使用。');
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
