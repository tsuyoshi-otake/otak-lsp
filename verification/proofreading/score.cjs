// node verification/proofreading/score.cjs [--round31 など] [人工例のJSONL] [公文書のJSONL] [第11回のみ補助試験のJSONL]
// --compare 旧版.jsonl 新版.jsonl で、measure.cjs の出力のうち時間以外が同一か確認する。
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

// 同じ入力での再比較では、初回の比較対象を固定し、otak-lsp の結果だけを差し替える。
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

// 測定前に固定した入力の順序・文面・出典を照合する。改行コードの差は無視する。
const inputHashes = {
  round12: {
    pairs: '94334c8e5a2d12363ecb78cea1ba63f3c9a0e660743438b33964b02d26cb998f',
    passages: '221630781ccf698bbdb66502a16d52c287c986467723d2419bf8db8de6813e5a',
    sources: '28d49921f2959c81a18a095d5adb3fc7e72a9b2f33bf1483175fac339ed5cc4d'
  },
  round18: {
    pairs: '79af79c895afd98d87a78a687567ffdeb3f8d07acf2397e0b6e791684adce8f1',
    passages: '43dd6b9e5c0c16a647d48dcb138c6d69c30eb4acd9b49da061eafc8be997a3b9',
    sources: '8f4c851c6bae4f5bf07a783d1f01a696d8f2cb14fc67c18fe7d559ff54382c00'
  },
  round20: {
    pairs: '46db16c1b07e0dd5b3e3919a5179a8f1c7ee50fdf8d24f171b3e2bc938686755',
    passages: 'ea5b7fa61f0b4c0f79f78f66c8f0e0117a1dd03e8f8aad7454c06e7ad14aa9b1',
    sources: '768b122643f99063efbe9597ea7e83d465c749d9429f5085dcdc4d02b80a2d3e'
  },
  round22: {
    pairs: '290801e4bbbf11b56067b205f93d3e40404fb01d811c05a0209622f9d64e5e00',
    passages: '9f4eedc02ec5dab5e274d9ae5d72f7d29d814a494f7b552a01a90a9a889cc40a',
    sources: '5bc48ec1bf4a8c701a5517caccf5ab38d5c41d6a68b9c221633eb87d6276c4be'
  },
  round31: {
    pairs: '8e437a3f27228555d20d53084224fde65f2941cdaec738fbe0d5eeaaf338c3bc',
    passages: '119c11fd1d69723deb5cd60bdd235813cec7ebcc421228a884b507fc9fb5541b',
    sources: 'a000ee29dc9c54c6e1099720c7f832c73afa2e98c7828625dab473d41f7b68f6',
    novelIds: '8fef95c1d8dbab2e3ae7e048c854f1f2ae7711dc3acfd94b6d971da147d4451c'
  }
};

function validateInputs(rows, publicRows, sources, hashes) {
  const hashLines = list => digest(list.map(r => JSON.stringify(r)).join('\n') + '\n');
  assert.equal(hashLines(rows.map(({ id, category, kind, bad, good }) => ({ id, category, kind, bad, good }))),
    hashes.pairs, '人工例の入力が変わっています');
  assert.equal(hashLines(publicRows.map(({ id, source, location, length, sha256 }) =>
    ({ id, source, location, length, sha256 }))),
    hashes.passages, '原文の参照情報が変わっています');
  assert.equal(digest(JSON.stringify(sources)), hashes.sources, '出典が変わっています');
  if (hashes.novelIds) {
    assert(rows.every(r => typeof r.novel === 'boolean'), '未出判定がありません');
    assert.equal(digest(JSON.stringify(rows.filter(r => r.novel).map(r => r.id))), hashes.novelIds,
      '過去の問題にない最小差分の対象が変わっています');
  }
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

function compareRuns(before, after) {
  assert.ok(before.length, '比較する文書がありません');
  assert.equal(before.length, after.length, '文書数が異なります');
  const keys = new Set();
  for (let i = 0; i < before.length; i++) {
    const { ms: oldMs, ...a } = before[i];
    const { ms: newMs, ...b } = after[i];
    assert.ok(a.key && !keys.has(a.key) && Array.isArray(a.hits), '測定記録が不正です');
    keys.add(a.key);
    assert.ok(Number.isFinite(oldMs) && Number.isFinite(newMs), '測定時間が不正です');
    assert.deepEqual(a, b, a.key + ' の入力・設定・診断・候補・修正に差があります');
  }
  return [before, after].map(rows => {
    const ms = rows.map(row => row.ms);
    const total = ms.reduce((sum, t) => sum + t, 0);
    return { documents: rows.length, meanMs: (total / rows.length).toFixed(2), medianAndP95Ms: quantiles(ms) };
  });
}

function run() {
  const args = process.argv.slice(2);
  if (args[0] === '--compare') {
    assert.equal(args.length, 3, '--compare 旧版.jsonl 新版.jsonl');
    const [before, after] = compareRuns(load(args[1]), load(args[2]));
    console.log('時間以外の全項目が一致', { before, after });
    return;
  }
  const round = args[0]?.startsWith('--') ? args.shift().slice(2) : 'round10';
  assert(['round10', 'round11', 'round12', 'round13', 'round17', 'round18', 'round19', 'round20', 'round21', 'round22', 'round23', 'round30', 'round31'].includes(round), '指定した比較回はありません');
  const repeat = round === 'round11';
  const parent = ({ round11: 'round10', round13: 'round12', round17: 'round12', round19: 'round18',
    round21: 'round20', round23: 'round22', round30: 'round22' })[round] ?? round;
  const fixedComparator = parent !== round && !repeat;
  const read = (name, isPublic) => parent === round ? data(name, round) :
    attachResults(data(name, parent), data(name, round), isPublic, fixedComparator);
  const rows = read('pairs', false);
  const publicRows = read('public', true);
  const sources = require('./' + parent + '/sources.json');
  if (inputHashes[parent]) validateInputs(rows, publicRows, sources, inputHashes[parent]);
  if (round === 'round20') {
    for (const row of rows) validateResult(row, row, false);
    for (const row of publicRows) validateResult(row, row, true);
  }
  if (fixedComparator) {
    const expected = {
      round12: 'ab2c26437337c5dceb88cb5b3b80f16c037fc3803da5bbd905bcf267a0ca60f1',
      round18: 'e4c2d3721ace18ff43bf38954b2b51d8a63663a6406fc53bd1264f2cfb368b5c',
      round20: '4796e4231cca8ad3aad660d55723816210087f729b63986da0e0a33ec906d83c',
      round22: '8e836b02e477040bcb8aecb3e8733aef82262e999932f2583d50aef7f2bcf17d',
    }[parent];
    assert.equal(digest(JSON.stringify([...rows, ...publicRows].map(r => r.jr))), expected, '比較対象の実測値が変わっています');
    console.log('Just Right!7 は同じ入力での第' + parent.slice(5) + '回の実測値を使用。');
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
      if (['round23', 'round30', 'round31'].includes(round)) {
        // 同点でも診断の位置や候補順が変わったら、保存した結果とは別の測定になる。
        const hits = bad.hits.map(({ code, level, a, b, suggestions, fixes }) =>
          ({ code, level, a, b, suggestions, fixes }));
        assert.deepEqual(hits, row.otak.hits, row.id + ' は診断または修正候補が変更されています');
        assert.equal(good.hits.length, row.otak.control, row.id + ' は対照文の指摘数が変更されています');
        if (round === 'round30' || round === 'round31') {
          assert.equal(digest(JSON.stringify([bad.hits, good.hits])), row.otak.diagnosticHash,
            row.id + ' は誤文または対照文の診断内容が変更されています');
        }
      }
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
  if (round === 'round21' || parent === 'round22') {
    const { splitChanges } = require('./round20/changes.cjs');
    const extraHistory = parent === 'round22' ? [...data('pairs', 'round20'), ...data('holdout', 'round21')] : [];
    for (const row of splitChanges(rows, summarize, extraHistory).filter(item => item[1] === '未出')) console.log(...row);
  }
  if (round === 'round31') {
    // 未出は正誤文の共通の先頭と末尾を除いた差分で判定する。語彙の既知・未知とは別。
    for (const group of ['全体', ...categories, '名詞の誤変換', '技術用語の取り違え', '語句の重複']) {
      const part = rows.filter(r => group === '全体' || r.category === group || r.kind === group);
      for (const novel of [false, true]) {
        const subset = part.filter(r => r.novel === novel);
        console.log(group, novel ? '未出' : '既出', subset.length, summarize(subset, 'otak'), summarize(subset, 'jr'));
      }
    }
  }
  if (['round18', 'round20', 'round22'].includes(parent)) {
    for (const [name, list] of [
      ['名詞の誤変換', rows.filter(r => r.category === '同音異義語' && r.kind.startsWith('名詞・'))],
      ['語句の重複', rows.filter(r => r.kind === '語句の重複')],
      ['用語の取り違え', rows.filter(r => r.kind === '用語の取り違え')],
    ]) console.log(name, list.length, summarize(list, 'otak'), summarize(list, 'jr'));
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
module.exports = { difference, overlaps, flags, summarize, quantiles, attachResults, compareRuns };
