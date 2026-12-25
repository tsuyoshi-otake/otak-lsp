// 正用辞書に同一の見出しがない慣用句だけで、先行する正用の有無を比較する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const idiomPairs = require('./idiom_pairs.cjs');
const { summarize } = require('../score.cjs');
const { digest, lookup } = require('../scale_records.cjs');

function build(missing) {
  const families = new Set(missing);
  const rows = idiomPairs();
  const out = [];
  for (let i = 0; i < rows.length; i += 1000) {
    const family = rows[i].family;
    if (!families.has(family)) continue;
    // 別の人物・別の場面の正用を二つ選び、検査する末尾の文は変えない。
    const examples = rows[i + 110].good + rows[i + 220].good;
    for (const t of rows.slice(i, i + 5)) {
      for (const [condition, prefix] of [['単独', ''], ['二例', examples]]) {
        out.push({ id: 'X' + out.length, family, condition, kind: t.kind,
          bad: prefix + t.bad, good: prefix + t.good });
      }
    }
  }
  assert.equal(out.length, families.size * 10);
  return out;
}

function score(rows, file) {
  const raw = lookup(file, rows.length * 2);
  const groups = {};
  for (const row of rows) {
    const hits = raw.hits(row.id + 'b', row.bad, 'general');
    const control = raw.hits(row.id + 'g', row.good, 'general').length;
    (groups[row.condition + '/' + row.kind] ??= []).push({ ...row, otak: { hits, control } });
  }
  const detail = Object.fromEntries(Object.entries(groups).map(([name, items]) => {
    const [position, correct, control] = summarize(items, 'otak');
    return [name, { count: items.length, position, correct, control }];
  }));
  return { inputs: digest(JSON.stringify(rows)), diagnostics: raw.hash.digest('hex'), detail };
}

if (require.main === module) {
  const results = require('./results.json');
  const rows = build(results.dictionary.missing);
  const [file, mode] = process.argv.slice(2);
  if (!mode) fs.writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n') + '\n', { flag: 'wx' });
  else {
    assert.equal(mode, '--verify');
    const output = score(rows, file);
    assert.deepEqual(output, results.idiomContext);
    console.log(JSON.stringify(output));
  }
}
module.exports = { build, score };
