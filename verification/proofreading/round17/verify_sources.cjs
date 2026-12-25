// 第16回と同じ原典か、測定時と同じ見出し分類かをそれぞれ検査する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { digest } = require('../scale_records.cjs');
const { holdout } = require('./cases.cjs');
const previous = require('../round16/sources.json');
const root = process.argv[2];

for (const [folder, hashes] of [['laws', previous.lawArchives], ['diet', previous.meetings]]) {
  for (const [name, expected] of Object.entries(hashes)) {
    assert.equal(digest(fs.readFileSync(join(root, folder, name))), expected, folder + '/' + name);
  }
}
require('ts-node/register/transpile-only');
const { IDIOM_HEADWORDS } = require('../../../server/src/proofreading/rules/idiomHeadwords.ts');
const heads = new Set(IDIOM_HEADWORDS);
assert.equal(heads.size, IDIOM_HEADWORDS.length);
for (const name of previous.dictionary.missing) assert(heads.has(name), name);
const missing = new Set(holdout().filter(row => row.category === '慣用句' && !heads.has(row.family)).map(row => row.family));
assert.deepEqual({ count: heads.size, sha256: digest([...heads].sort().join('\n')), missing: [...missing] },
  require('./dictionary.json'));
console.log('法令、国会会議録、辞書および追加例の見出し分類が一致しました。');
