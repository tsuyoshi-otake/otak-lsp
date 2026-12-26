// 校正ルールの実装中に使う短い検証。全体の検証手順は docs/proofreading-development.md を参照。
const { spawnSync } = require('node:child_process');
const { existsSync, statSync } = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const ROOT = path.resolve(__dirname, '..');
const USAGE = 'node scripts/check-proofreading-change.cjs [--list] [--timeout-ms 120000] [変更ファイル ...]';
const SELF_TEST = 'scripts/check-proofreading-change.test.cjs';
const RULES = 'server/src/grammar/rules/';
const GRAMMAR = 'server/src/grammar/';
const PROOF = 'server/src/proofreading/rules/';
const DICT = 'server/src/dictionaries/';

// 同名のテストを持たない語彙や補助関数は、辞書の読み手と実際の診断までを確認する。
// この表には全件を列挙せず、各分野の代表テストだけを登録する。
const RELATED = [
  [/^(?:(?:resources|scripts)\/technical-context\/|server\/src\/dictionaries\/(?:technical(?:Prediction|Composition)|termContextWeights))/, [DICT + 'technicalPrediction', DICT + 'contextualTerms']],
  [/^server\/src\/dictionaries\/(?:technical|termNotation)/, [DICT + 'technicalMeanings', DICT + 'technicalSpelling', RULES + 'termNotationContext']],
  [/^server\/src\/dictionaries\/(?:meaningSearch|technical(?:Modifiers|Glossary|\w*Meanings))/, [DICT + 'contextualTerms']],
  [/^server\/src\/dictionaries\/technical(?:ContextFeatures|Location|RelationsGenerator|Dimensions|Attributes|Components|Sequence|Aggregation|Meter|Units)/, [DICT + 'technicalPrediction', DICT + 'technicalDimensions', DICT + 'technicalComposition', DICT + 'technicalLocation', DICT + 'technicalRelationsGenerator', DICT + 'contextualTerms']],
  [/^server\/src\/grammar\/rules\/termNotation/, [RULES + 'termNotationContext', RULES + 'termNotationSpelling']],
  [/^server\/src\/proofreading\/rules\/(?:wordUsage|compoundSpelling|kanaVerbSpelling|typo)/, [PROOF + 'wordUsageRule', PROOF + 'wordUsageSpelling']],
  [/^server\/src\/proofreading\/rules\/(?:kanaSpelling|localKanaSpelling|katakanaSpelling)/, [PROOF + 'kanaVerbSpelling']],
  [/^server\/src\/proofreading\/rules\/(?:punctuationEvenCount|spaceAfterQuestionExclamation)/, [PROOF + 'punctuationContextualRule']],
  [/^server\/src\/proofreading\/rules\/idiom/, [PROOF + 'idiomUsage', PROOF + 'idiomSpelling']],
  [/^server\/src\/proofreading\/rules\/civic/, [PROOF + 'civicUsage', PROOF + 'civicNotation']],
  [/^server\/src\/grammar\/(?:documentReferences|rules\/(?:officialDocument|jouyouKanji|nounChain|numeralStyle|orthography|okurigana|particleRepetition))/, [GRAMMAR + 'documentReferences', RULES + 'officialDocumentRules.property']],
  [/^server\/src\/grammar\/rules\/kanjiUsage/, [RULES + 'orthographyVariantRule']],
  [/^server\/src\/grammar\/rules\/homophone/, [RULES + 'homophoneRule', RULES + 'homophoneSemanticMatcher']],
  [/^server\/src\/grammar\/rules\/homophone(?:Verb|Predicate|Case)/, [RULES + 'homophoneVerbArguments']],
  [/^server\/src\/grammar\/rules\/homophoneNoun/, [RULES + 'homophoneNounFrames']],
  [/^server\/src\/grammar\/(?:caseParticle|contextualParticle|checker)/, [GRAMMAR + 'contextualParticleRule', RULES + 'predicateAgreement']],
  [/^server\/src\/grammar\/rules\/(?:honorific|adverbAgreement)/, [RULES + 'predicateAgreement', RULES + 'honorificErrorRule']],
  [/^server\/src\/proofreading\/rules\/(?:verbConjugation|predicateEnding)/, [PROOF + 'verbConjugationRule', RULES + 'predicateAgreement']],
];

function normalizeFile(file) {
  if (!file || /[\0\r\n*?]/u.test(file) || /^[a-z]:/iu.test(file) || path.isAbsolute(file) || file.startsWith('\\')) {
    throw new Error('リポジトリからの相対ファイル名を指定してください。' + file);
  }
  const normalized = path.posix.normalize(file.replaceAll('\\', '/'));
  if (/^(?:\.\.?$|\.\.\/|-)/u.test(normalized) || normalized.endsWith('/')) {
    throw new Error('リポジトリ内のファイルを指定してください。' + file);
  }
  return normalized;
}

function parseArgs(argv) {
  const files = [];
  const flags = new Set();
  let timeout = 120_000;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('-')) {
      files.push(normalizeFile(arg));
      continue;
    }
    if (flags.has(arg)) throw new Error('オプションが重複しています。' + arg);
    flags.add(arg);
    if (arg === '--list' || arg === '--help') continue;
    if (arg !== '--timeout-ms') throw new Error('未対応のオプションです。' + arg);
    const value = argv[++i];
    if (!/^[1-9]\d*$/u.test(value) || Number(value) > 2_147_483_647) {
      throw new Error('--timeout-ms には 1 から 2147483647 までの整数を指定してください。');
    }
    timeout = Number(value);
  }
  return { files, timeout, list: flags.has('--list'), help: flags.has('--help') };
}

function selectTests(files, exists = file => existsSync(path.join(ROOT, file))) {
  const selected = new Set();
  const warnings = [];
  for (const file of new Set(files)) {
    const candidates = new Set();
    if (file === SELF_TEST || file === 'scripts/check-proofreading-change.cjs') {
      candidates.add(SELF_TEST);
    } else if (/^(?:server\/src|client\/src|shared\/__tests__|scripts)\/.*\.test\.ts$/u.test(file)) {
      candidates.add(file);
    } else {
      if (/^(?:server\/src|client\/src|scripts)\/.*\.ts$/u.test(file)) {
        const stem = file.slice(0, -3);
        for (const suffix of ['.test.ts', '.property.test.ts']) {
          if (exists(stem + suffix)) candidates.add(stem + suffix);
        }
      }
      // 予測の重みや学習スクリプトの変更も、読み手のテストを必要とする。
      for (const [pattern, related] of RELATED) {
        if (pattern.test(file)) for (const suite of related) candidates.add(suite + '.test.ts');
      }
    }
    if (!candidates.size) warnings.push('関連テスト未登録 ' + file);
    for (const test of candidates) {
      if (exists(test)) selected.add(test);
      else warnings.push('テストが見つかりません ' + test + ' (' + file + ')');
    }
  }
  return { tests: [...selected].sort(), warnings };
}

// 作業ツリーとステージで変更が相殺される場合があるため、それぞれ別に取得する。
function changedFiles(run) {
  const files = new Set();
  for (const args of [
    ['diff', '--name-only', '--no-renames', '-z', '--'],
    ['diff', '--cached', '--name-only', '--no-renames', '-z', '--'],
    ['ls-files', '--others', '--exclude-standard', '-z', '--'],
  ]) {
    for (const file of run('git', args, true).split('\0')) {
      if (file) files.add(file);
    }
  }
  return [...files].sort();
}

function main(argv, { spawn = spawnSync, now = () => performance.now(), output = console } = {}) {
  const start = now();
  let code = 0;
  let parsed;
  try {
    parsed = parseArgs(argv);
    if (parsed.help) {
      output.log(USAGE);
      return 0;
    }
    // Git とテストで時間枠を共有。Windows でも .cmd やシェルを介さず、引数を分けて渡す。
    function run(command, args, capture = false) {
      const remaining = Math.floor(parsed.timeout - (now() - start));
      const result = remaining < 1 ? null : spawn(command, args, {
        cwd: ROOT, windowsHide: true, shell: false, encoding: 'utf8', timeout: remaining,
        killSignal: 'SIGKILL', maxBuffer: 16 * 1024 * 1024, stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
      });
      if (!result || result.error?.code === 'ETIMEDOUT') {
        code = 124;
        throw new Error('制限時間 ' + parsed.timeout + ' ms を超えたため中止しました。');
      }
      if (result.error) throw result.error;
      if (result.status !== 0) {
        code = result.status || 1;
        throw new Error(command + ' が失敗しました。終了値 ' + (result.signal || code));
      }
      return result.stdout;
    }
    for (const file of parsed.files) {
      if (!statSync(path.join(ROOT, file), { throwIfNoEntry: false })?.isFile()) {
        throw new Error('指定したファイルが見つかりません。' + file);
      }
    }
    const files = parsed.files.length ? parsed.files : changedFiles(run);
    if (!files.length) {
      output.log('Git 差分がないためテストを実行しません。');
      return 0;
    }
    const { tests, warnings } = selectTests(files);
    for (const warning of warnings) output.warn('警告 ' + warning);
    if (!tests.length) throw new Error('実行対象がありません。テストファイルを直接指定できます。');
    output.log('対象 ' + tests.length + ' 件。全体試験は別途実行してください。');
    for (const test of tests) output.log('  ' + test);
    if (parsed.list) return 0;
    if (tests.includes(SELF_TEST)) run(process.execPath, [SELF_TEST]);
    const jestTests = tests.filter(file => file !== SELF_TEST);
    if (jestTests.length) {
      run(process.execPath, [require.resolve('jest/bin/jest'), '--config', 'jest.config.js', '--runInBand',
        '--verbose=false', '--testTimeout=20000', '--runTestsByPath', ...jestTests]);
    }
  } catch (error) {
    output.error(error.message);
    if (!parsed) output.error(USAGE);
    return code || 2;
  } finally {
    if (parsed && !parsed.help) output.log('経過時間 ' + ((now() - start) / 1000).toFixed(2) + ' 秒');
  }
  return 0;
}

module.exports = { main, parseArgs, changedFiles, selectTests };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
