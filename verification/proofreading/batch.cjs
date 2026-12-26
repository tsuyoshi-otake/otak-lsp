// 分割ごとに独立した言語サーバーを使う。完了記録を書けた区画だけを再利用する。
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { measure } = require('./measure.cjs');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function identity(bundle) {
  const out = path.dirname(bundle);
  const models = path.resolve(out, '../../resources/contextual-nouns');
  const files = [__filename, require.resolve('./measure.cjs'), path.resolve(__dirname, '../../package-lock.json'), bundle];
  const technical = path.resolve(out, '../../resources/technical-context');
  const directories = [out, path.join(out, 'ipadic'), models];
  if (fs.existsSync(technical)) directories.push(technical);
  for (const directory of directories) {
    for (const name of fs.readdirSync(directory).sort()) {
      if (/\.(?:js|mjs|json|bin|gz|wasm|onnx)$/.test(name)) files.push(path.join(directory, name));
    }
  }
  const sha = createHash('sha256');
  sha.update(JSON.stringify([process.version, process.platform, process.arch, process.execArgv]));
  for (const file of new Set(files)) {
    sha.update(JSON.stringify([path.basename(file), digest(fs.readFileSync(file))]));
  }
  return sha.digest('hex');
}

function save(file, content) {
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temporary, content, { flag: 'wx' });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

async function evaluate(input, cache, jobs, bundle, run = measure, revision = identity) {
  assert(Number.isInteger(jobs) && jobs >= 1 && jobs <= 10, '並列数は1～10を指定してください。');
  assert.notEqual(path.resolve(input), path.resolve(cache));
  const files = fs.readdirSync(input).filter(f => /^part-\d+\.jsonl$/.test(f)).sort();
  assert(files.length, 'part-000.jsonl などの測定用入力がありません。');
  fs.mkdirSync(cache, { recursive: true });
  const version = revision(bundle);
  const directory = path.join(cache, version);
  fs.mkdirSync(directory, { recursive: true });
  const started = Date.now();
  const results = [];
  const created = new Set();
  let next = 0, reused = 0, completed = 0, failure;

  async function worker() {
    while (!failure && next < files.length) {
      const index = next++;
      const name = files[index];
      const file = path.join(input, name);
      const source = digest(fs.readFileSync(file));
      const target = path.join(directory, name.slice(0, -6) + '-' + source);
      const output = target + '.jsonl';
      const marker = target + '.sha256';
      let hash;
      if (fs.existsSync(output) && fs.existsSync(marker)) {
        const actual = digest(fs.readFileSync(output));
        if (fs.readFileSync(marker, 'utf8').trim() === actual) hash = actual;
      }
      if (hash) reused++;
      else {
        const temporary = target + '.' + randomUUID() + '.tmp';
        try {
          let finished = false;
          for await (const result of run([file, temporary, bundle])) {
            assert(!finished, '完了済み区画に追加出力があります。');
            finished = result.last;
          }
          assert(finished, name + ' が未完了です。');
          assert.equal(digest(fs.readFileSync(file)), source, name + ' の入力が測定途中で変わりました。');
          hash = digest(fs.readFileSync(temporary));
          fs.renameSync(temporary, output);
          save(marker, hash + '\n');
          created.add(marker);
        } finally {
          fs.rmSync(temporary, { force: true });
        }
      }
      results[index] = { name, source, file: path.basename(output), hash };
      console.log(new Date().toISOString(), name, ++completed + '/' + files.length);
    }
  }

  const workers = Array.from({ length: Math.min(jobs, files.length) }, () =>
    worker().catch(error => { failure ??= error; }));
  await Promise.all(workers);
  try {
    assert.equal(revision(bundle), version, '解析資材が変更されました。再ビルド後に再測定してください。');
  } catch (error) {
    // 測定中に別ビルドが混入した可能性のある区画は再利用しない。
    for (const marker of created) fs.rmSync(marker, { force: true });
    throw error;
  }
  if (failure) throw failure;
  const manifest = { version, results };
  const record = path.join(directory, digest(JSON.stringify(manifest)) + '.json');
  save(record, JSON.stringify(manifest, null, 2) + '\n');
  return { record, reused, total: results.length, ms: Date.now() - started };
}

if (require.main === module) {
  const [input, cache, jobs = '3', bundle = path.resolve(__dirname, '../../server/out/main.js')] = process.argv.slice(2);
  evaluate(input, cache, Number(jobs), bundle).then(data => console.log(JSON.stringify(data)))
    .catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { evaluate, identity };
