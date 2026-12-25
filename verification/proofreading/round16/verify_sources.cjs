// 今回の開発版でのみ実行する。将来の辞書追加で過去の集計区分を変えない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { digest } = require('../scale_records.cjs');
const sources = require('./sources.json');
const root = process.argv[2];

for (const [folder, hashes] of [['laws', sources.lawArchives], ['diet', sources.meetings]]) {
  for (const [name, expected] of Object.entries(hashes)) {
    assert.equal(digest(fs.readFileSync(join(root, folder, name))), expected, folder + '/' + name);
  }
}

require('ts-node/register/transpile-only');
const rules = join(__dirname, '../../../server/src/proofreading/rules');
const { IDIOM_HEADWORDS } = require(join(rules, 'idiomHeadwords.ts'));
const heads = new Set(IDIOM_HEADWORDS);
assert.equal(heads.size, IDIOM_HEADWORDS.length);
const families = [...new Set(require('./idiom_pairs.cjs')().map(row => row.family))];
const missing = families.filter(name => !heads.has(name));
const code = fs.readdirSync(rules).filter(name => /^idiom.*\.ts$/u.test(name) && !name.includes('.test.'))
  .map(name => fs.readFileSync(join(rules, name), 'utf8')).join('\n');
const unmentioned = missing.filter(name => !code.includes(name));
// 正用見出しがなくても、名詞と格の組み合わせから候補を組み立てる場合を分ける。
const relation = fs.readFileSync(join(rules, 'idiomNounRelation.ts'), 'utf8');
const anchors = Array.from(relation.matchAll(/^group\('([^']+)', '([^']+)'/gmu))
  .flatMap(match => match[1].split(' ').map(word => word + match[2]));
const noNominalAnchor = unmentioned.filter(name => !anchors.some(key => name.startsWith(key)));
assert.deepEqual({ count: heads.size, sha256: digest([...heads].sort().join('\n')), missing, unmentioned, noNominalAnchor },
  sources.dictionary);
console.log('法令、会議録、慣用句の正用辞書と未登録の内訳が一致しました。');
