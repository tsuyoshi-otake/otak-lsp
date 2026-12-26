// 評価した時点の語義辞書・用語図鑑と予測器の出力語を完全一致で調べる。
// 入力は --input で復元できる。原稿や用語を校正器に渡す処理はここにはない。
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const { load } = require('../independent.cjs');

function coverage(directory) {
  const terms = new Set();
  for (const name of fs.readdirSync(directory).sort()) {
    if (!/^part-[0-9]{3}\.jsonl$/.test(name)) continue;
    for (const { family, kind } of load(path.join(directory, name))) {
      if (kind !== '用語の取り違え') continue;
      const [, good, bad] = /^用語の取り違え・(.+?)→(.+)$/u.exec(family);
      terms.add(good);
      terms.add(bad);
    }
  }
  return lookupTerms(directory, terms);
}

function lookupTerms(directory, terms) {
  if (!terms.size) throw new Error('入力に技術用語がありません。');
  const file = path.join(directory, 'coverage-model-' + process.pid + '.cjs');
  if (fs.existsSync(file)) throw new Error('作業用ファイルが残っています。');
  const root = path.resolve(__dirname, '../../..');
  const bundle = buildSync({
    stdin: { contents: "export * from './technicalMeanings'; export * from './technicalGlossary'; export * from './termContextWeights';",
      resolveDir: path.join(root, 'server/src/dictionaries'), loader: 'ts' },
    bundle: true, platform: 'node', write: false, format: 'cjs'
  });
  fs.writeFileSync(file, bundle.outputFiles[0].contents, { flag: 'wx' });
  try {
    const { technicalMeanings, glossarySources, TermContextWeights } = require(file);
    const lexicon = new Set(technicalMeanings.flatMap(e => [e.term, ...e.aliases ?? []]));
    for (const { entries } of glossarySources()) for (const { term } of entries) lexicon.add(term);
    const weights = name => new TermContextWeights(fs.readFileSync(path.join(root, 'resources/technical-context', name)));
    const usage = weights('usage.bin'), corpus = weights('weights.bin');
    return Object.fromEntries([...terms].sort().map(term => [term, {
      lexicon: lexicon.has(term), usage: usage.lookup(term) >= 0, corpus: corpus.lookup(term) >= 0
    }]));
  } finally {
    fs.unlinkSync(file);
  }
}

if (require.main === module) console.log(JSON.stringify(coverage(path.resolve(process.argv[2])), null, 2));
module.exports = { coverage, lookupTerms };
