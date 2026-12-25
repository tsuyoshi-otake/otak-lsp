// 正用の見出しを35種類除いた計測専用のバンドルを作る。製品のソース・出力は変更しない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const { dictionary } = require('../round16/sources.json');

async function build(folder) {
  const output = path.resolve(folder);
  fs.mkdirSync(output);
  const normal = path.join(__dirname, '../../../server/out');
  fs.copyFileSync(path.join(normal, 'dictionaryWorker.js'), path.join(output, 'dictionaryWorker.js'));
  const names = dictionary.missing;
  assert.equal(new Set(names).size, 35);
  let filtered = false;
  await esbuild.build({
    entryPoints: { main: 'server/src/main.ts', advancedRulesWorker: 'server/src/workers/advancedRulesWorker.ts' },
    outdir: output, platform: 'node', bundle: true, format: 'cjs', external: ['vscode', 'kuromoji'],
    plugins: [{
      name: 'omit-idiom-headwords',
      setup(api) {
        api.onLoad({ filter: /[/\\]idiomHeadwords\.ts$/ }, args => {
          const source = fs.readFileSync(args.path, 'utf8');
          const declaration = 'export const IDIOM_HEADWORDS:';
          assert.equal(source.split(declaration).length, 2);
          filtered = true;
          return {
            loader: 'ts',
            contents: source.replace(declaration, 'const ALL_HEADWORDS:') +
              '\nconst excluded = new Set(' + JSON.stringify(names) + ');\n' +
              'export const IDIOM_HEADWORDS = ALL_HEADWORDS.filter(name => !excluded.has(name));\n' +
              'if (ALL_HEADWORDS.length - IDIOM_HEADWORDS.length !== excluded.size) throw Error("見出し不足");\n'
          };
        });
      }
    }]
  });
  assert(filtered);
}

if (require.main === module) build(process.argv[2]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
