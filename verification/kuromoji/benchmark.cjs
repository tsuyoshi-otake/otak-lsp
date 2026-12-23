// 更新前後の MeCabAnalyzer を、辞書と依存ライブラリを含めて独立したプロセスで比較する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const { createRequire } = require('node:module');

function snapshot(dir) {
  // このスクリプトを別の場所から呼んだ場合も、カレントディレクトリの依存版を使う。
  const local = createRequire(path.resolve('package.json'));
  const name = 'kuromoji-optimized';
  const engine = local(name + '/package.json').version;
  const lock = local('./package-lock.json').packages['node_modules/' + name];
  assert.equal(lock.version, engine);
  fs.mkdirSync(dir);
  fs.cpSync(path.resolve('node_modules', name, 'dict'), path.join(dir, 'node_modules', name, 'dict'), { recursive: true });
  const bundle = local('esbuild').buildSync({
    entryPoints: ['server/src/mecab/analyzer.ts'], bundle: true, minify: true, platform: 'node',
    format: 'cjs', outfile: path.resolve(dir, 'server/out/analyzer.cjs'), metafile: true, logLevel: 'silent'
  });
  assert.ok(Object.keys(bundle.metafile.inputs).some(p => p.includes(name)));
  fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ engine, node: process.version, resolved: lock.resolved }));
}

function inputs() {
  const fixture = file => fs.readFileSync(path.join(__dirname, '../vscode/fixtures', file), 'utf8').replace(/\r\n/g, '\n');
  const report = fixture('report.txt');
  const guide = fixture('guide.md');
  return [
    ['report', report, 80],
    ['guide', guide, 80],
    ['long', (report + '\n' + guide + '\n').repeat(8), 12],
    ['unicode', '😀🍣🍺東京、𠮷野家で昼食。家族👨‍👩‍👧と駅へ向かう。\0次の予定を確認した。\n'.repeat(40), 60],
    ['unknown', '前' + '\uE000'.repeat(130000) + '後', 4]
  ];
}

async function sample(directory) {
  const dir = path.resolve(directory);
  const entry = path.join(dir, 'server/out/analyzer.cjs');
  // VSIXと同様に同梱辞書を使う。上位ディレクトリから別の辞書を拾う配置は拒否する。
  assert.throws(() => createRequire(entry).resolve('kuromoji-optimized'), { code: 'MODULE_NOT_FOUND' },
    '保存先をプロジェクトや node_modules の外にしてください。');
  const { MeCabAnalyzer } = require(entry);
  const { engine, node } = require(path.join(dir, 'version.json'));
  assert.equal(node, process.version);
  const analyzer = new MeCabAnalyzer();
  assert.ok((await analyzer.getVersion()).includes(engine));
  const data = inputs();
  const mib = bytes => bytes / 1024 / 1024;
  global.gc();
  const start = performance.now();
  await analyzer.initialize();
  const initMs = performance.now() - start;
  global.gc();
  const initRssMiB = mib(process.memoryUsage().rss);
  const runs = {};
  for (const [id, input, loops] of data) {
    const once = async () => {
      MeCabAnalyzer.clearCache();
      return analyzer.analyze(input);
    };
    const tokens = await once();
    assert.equal(tokens.map(t => t.surface).join(''), input);
    for (const token of tokens) assert.equal(input.slice(token.start, token.end), token.surface);
    for (let i = 0; i < 3; i++) await once();
    global.gc();
    const t = performance.now();
    for (let i = 0; i < loops; i++) await once();
    const ms = (performance.now() - t) / loops;
    assert.deepEqual(MeCabAnalyzer.getCacheStats(), { hits: 0, misses: 1, size: 1 });
    runs[id] = { length: input.length, tokens: tokens.length, ms };
  }
  const peakRssMiB = process.resourceUsage().maxRSS / 1024;
  console.log(JSON.stringify({ engine, initMs, initRssMiB, peakRssMiB, runs }));
}

function compare(left, right) {
  const groups = [[], []];
  // 各回で起動順を逆にして、他プロセスの負荷やファイルキャッシュの偏りを軽減する。
  for (let round = 0; round < 16; round++) {
    for (const i of (round % 2 === 0 ? [0, 1] : [1, 0])) {
      const out = execFileSync(process.execPath, [
        '--expose-gc', '--max-old-space-size=512', __filename, 'sample', [left, right][i]
      ], { encoding: 'utf8', timeout: 90000, windowsHide: true });
      groups[i].push(JSON.parse(out));
    }
  }
  const median = values => {
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  for (const data of groups) {
    const first = data[0];
    const summary = { engine: first.engine };
    for (const field of ['initMs', 'initRssMiB', 'peakRssMiB']) summary[field] = median(data.map(row => row[field]));
    for (const id of Object.keys(first.runs)) {
      summary[id] = { ...first.runs[id], ms: median(data.map(row => row.runs[id].ms)) };
    }
    console.log(JSON.stringify({ summary, data }));
  }
}

const [mode, first, second] = process.argv.slice(2);
if (mode === 'snapshot' && first) snapshot(first);
else if (mode === 'compare' && first && second) compare(first, second);
else if (mode === 'sample' && first && global.gc) sample(first).catch(error => { console.error(error); process.exitCode = 1; });
else throw new Error('snapshot <保存先> または compare <更新前> <更新後> を指定してください。');
