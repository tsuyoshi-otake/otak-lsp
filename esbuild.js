const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');
const { buildPackedDictionary } = require('./scripts/contextual-nouns/kuromoji.cjs');

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

// 用語図鑑は本体と校正ワーカーで同じ配布ファイルを読み込む。
// ソース側の相対パスはバンドル後の server/out では使えない。
const sharedGlossary = {
  name: 'shared-glossary',
  setup(build) {
    build.onResolve({ filter: /^(\.\/|\.\.\/hover\/)generatedGlossaryData$/ }, () => ({
      path: './generatedGlossaryData', external: true
    }));
  }
};

/**
 * Server build configuration
 */
async function buildServer() {
  const ctx = await esbuild.context({
    entryPoints: {
      main: 'server/src/main.ts',
      generatedGlossaryData: 'server/src/hover/generatedGlossaryData.ts',
      contextualNounsWorker: 'server/src/contextualNouns/worker.ts',
    },
    bundle: true,
    format: 'cjs',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'node',
    outdir: 'server/out',
    define: { OTAK_PACKED_IPADIC: 'true' },
    // ブラウザー向けの内蔵ローダーを避け、WASM 専用の CommonJS 版を固定する。
    alias: { 'onnxruntime-web/wasm': require.resolve('onnxruntime-web/wasm') },
    external: ['vscode', 'kuromoji'],
    plugins: [sharedGlossary],
    logLevel: 'warning'
  });

  if (watch) {
    await ctx.watch();
    console.log('[server] watching for changes...');
  } else {
    await ctx.rebuild();
    await ctx.dispose();
    console.log('[server] build complete');
  }
}

/**
 * Advanced Rules Worker build configuration
 * Feature: parallel-advanced-rules
 *
 * worker_threads ベースの並列ルール実行 worker。
 * main bundle と別の独立 bundle として `server/out/advancedRulesWorker.js` に出力する。
 * vscode-languageserver / kuromoji 等の重量級依存は include しないため、軽量。
 */
async function buildAdvancedRulesWorker() {
  const ctx = await esbuild.context({
    entryPoints: ['server/src/workers/advancedRulesWorker.ts'],
    bundle: true,
    format: 'cjs',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'node',
    outfile: 'server/out/advancedRulesWorker.js',
    external: ['vscode', 'kuromoji'],
    plugins: [sharedGlossary],
    logLevel: 'warning'
  });

  if (watch) {
    await ctx.watch();
    console.log('[advancedRulesWorker] watching for changes...');
  } else {
    await ctx.rebuild();
    await ctx.dispose();
    console.log('[advancedRulesWorker] build complete');
  }
}

/** 辞書正規表現の隔離実行用Worker。 */
async function buildDictionaryWorker() {
  const ctx = await esbuild.context({
    entryPoints: ['server/src/workers/dictionaryWorker.ts'],
    bundle: true,
    format: 'cjs',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'node',
    outfile: 'server/out/dictionaryWorker.js',
    plugins: [{
      name: 'english-dictionary',
      setup(build) {
        build.onResolve({ filter: /^otak-english-dictionary$/ }, () => ({ path: 'english-dictionary', namespace: 'otak-dictionary' }));
        build.onLoad({ filter: /.*/, namespace: 'otak-dictionary' }, () => {
          const directory = path.dirname(require.resolve('dictionary-en'));
          const aff = path.join(directory, 'index.aff');
          const dic = path.join(directory, 'index.dic');
          return {
            contents: `export const aff = ${JSON.stringify(fs.readFileSync(aff, 'utf8'))}; export const dic = ${JSON.stringify(fs.readFileSync(dic, 'utf8'))};`,
            loader: 'js',
            watchFiles: [aff, dic],
          };
        });
      },
    }],
    logLevel: 'warning'
  });
  if (watch) {
    await ctx.watch();
    console.log('[dictionaryWorker] watching for changes...');
  } else {
    await ctx.rebuild();
    await ctx.dispose();
    console.log('[dictionaryWorker] build complete');
  }
}

/**
 * Client build configuration
 */
async function buildClient() {
  const ctx = await esbuild.context({
    entryPoints: ['client/src/extension.ts'],
    bundle: true,
    format: 'cjs',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'node',
    outfile: 'client/out/extension.js',
    external: ['vscode'],
    logLevel: 'warning'
  });

  if (watch) {
    await ctx.watch();
    console.log('[client] watching for changes...');
  } else {
    await ctx.rebuild();
    await ctx.dispose();
    console.log('[client] build complete');
  }
}

async function verifyTechnicalWeights() {
  const { createHash } = require('node:crypto');
  const base = path.join(__dirname, 'resources/technical-context');
  const expected = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json'), 'utf8'));
  for (const name of ['weights.bin', 'usage.bin', 'weights.ids']) {
    const digest = createHash('sha256');
    for await (const bytes of fs.createReadStream(path.join(base, name))) digest.update(bytes);
    if (digest.digest('hex') !== expected[name]) throw new Error(name + ' の用語予測資材が一致しません。');
  }
}

async function buildNounAssets() {
  // モデルと、各行列のファイル内位置を記録した配置情報の取り違えを防ぐ。
  const { createHash } = require('node:crypto');
  for (const name of ['detector', 'mlm']) {
    const base = path.join(__dirname, 'resources/contextual-nouns', name);
    const digest = createHash('sha256');
    for await (const bytes of fs.createReadStream(base + '.onnx')) digest.update(bytes);
    if (digest.digest('hex') !== JSON.parse(fs.readFileSync(base + '.json', 'utf8')).sha256) {
      throw new Error(name + ' の重みと配置情報が一致しません。layout.py で再生成してください。');
    }
  }
  await require('./scripts/contextual-nouns/readings.cjs')();
  const dist = path.dirname(require.resolve('onnxruntime-web/wasm'));
  for (const extension of ['mjs', 'wasm']) {
    const file = 'ort-wasm-simd-threaded.' + extension;
    fs.copyFileSync(path.join(dist, file), path.join(__dirname, 'server/out', file));
  }
}

async function main() {
  try {
    await Promise.all([buildServer(), buildNounAssets(), verifyTechnicalWeights(), buildPackedDictionary(), buildAdvancedRulesWorker(), buildDictionaryWorker(), buildClient()]);
    if (!watch) {
      console.log('Build completed successfully');
    }
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

main();
