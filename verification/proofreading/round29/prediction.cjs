// 誤り位置の選択と候補生成を別々に観察する。語義辞書との競合や設定を適用する前の単体測定。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const { unpack } = require('../round27/score.cjs');

function inspect(data, predictor, models, blank) {
  const { locateTechnicalSubject, inferTechnicalTerm } = predictor;
  const counts = { n: 0, located: 0, elsewhere: 0, correct: 0, wrong: 0, control: 0,
    constructed: 0, usageOnly: 0, corpusOnly: 0, eitherIndex: 0 };
  for (const row of data) {
    if (row.kind !== '用語の取り違え') continue;
    const text = row.bad.replace(/。$/u, ''), good = row.good.replace(/。$/u, '');
    const [, word, original] = /^用語の取り違え・(.+?)→(.+)$/u.exec(row.family);
    counts.n++;
    const matches = (choice, expected) => choice &&
      text.slice(0, choice.start) + expected + text.slice(choice.end) === good;
    const subject = locateTechnicalSubject(text);
    if (subject) {
      if (subject.name === original && matches(subject, word)) counts.located++;
      else counts.elsewhere++;
    }
    if (inferTechnicalTerm(good, () => models)) counts.control++;
    const answer = inferTechnicalTerm(text, () => models);
    if (!answer) continue;
    if (!matches(answer, answer.replacement)) {
      counts.wrong++;
      continue;
    }
    counts.correct++;
    const reproduces = source => {
      const choice = inferTechnicalTerm(text, () => source);
      return !!matches(choice, choice?.replacement);
    };
    if (reproduces(null)) counts.constructed++;
    else {
      const usage = reproduces({ usage: models.usage, corpus: blank });
      const corpus = reproduces({ usage: blank, corpus: models.corpus });
      assert(usage || corpus, row.id);
      counts[usage && corpus ? 'eitherIndex' : usage ? 'usageOnly' : 'corpusOnly']++;
    }
  }
  return counts;
}

function* cases(round) {
  const base = path.resolve(__dirname, '../round' + round);
  for (const [i, part] of require(path.join(base, 'manifest.json')).parts.entries()) {
    const name = 'part-' + String(i).padStart(3, '0') + '.jsonl.gz';
    yield* unpack(path.join(base, name), part.measured);
  }
}

function main([directory, ...rounds]) {
  assert(directory && rounds.length && rounds.every(r => ['26', '27', '28'].includes(r)),
    '作業ディレクトリと、測定する回の番号（26～28）を指定してください。');
  const root = path.resolve(__dirname, '../../..');
  const bundle = buildSync({
    stdin: { contents: "export * from './technicalPrediction'; export * from './technicalLocation'; export * from './termContextWeights';",
      resolveDir: path.join(root, 'server/src/dictionaries'), loader: 'ts' },
    bundle: true, platform: 'node', write: false, format: 'cjs'
  });
  const target = path.resolve(directory, 'prediction-' + process.pid + '.cjs');
  fs.writeFileSync(target, bundle.outputFiles[0].contents, { flag: 'wx' });
  try {
    const predictor = require(target);
    const model = name => new predictor.TermContextWeights(fs.readFileSync(path.join(root, 'resources/technical-context', name)));
    const models = { usage: model('usage.bin'), corpus: model('weights.bin') };
    const bytes = Buffer.alloc(24);
    bytes.write('TCX2');
    const blank = new predictor.TermContextWeights(bytes);
    for (const round of rounds) console.log(JSON.stringify({ round, ...inspect(cases(round), predictor, models, blank) }));
  } finally {
    fs.unlinkSync(target);
  }
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { inspect };
