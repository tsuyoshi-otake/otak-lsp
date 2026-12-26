// node --test --test-timeout=15000 scripts/check-proofreading-change.test.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { main, parseArgs, changedFiles, selectTests } = require('./check-proofreading-change.cjs');

const TEST = 'server/src/grammar/checker.test.ts';
const SELF = 'scripts/check-proofreading-change.test.cjs';

// 実測のために再帰的にテストを起動しない。終了値と制限時間は呼び出しの境界で検証する。
function invoke(args, replies = [], now = () => 0) {
  const calls = [];
  const messages = [];
  const write = message => messages.push(message);
  const code = main(args, {
    now, output: { log: write, warn: write, error: write },
    spawn(command, argv, options) {
      calls.push({ command, argv, options });
      return replies.shift() ?? { status: 0, stdout: '' };
    }
  });
  return { code, calls, text: messages.join('\n') };
}

test('Windows の相対パスを統一し、時間と一覧指定を受け付ける', () => {
  const args = parseArgs(['--list', '.\\server\\src\\grammar\\checker.ts', '--timeout-ms', '3200']);
  assert.deepEqual(args, { list: true, files: ['server/src/grammar/checker.ts'], timeout: 3200, help: false });
});

test('リポジトリ外の指定、存在しないファイル、誤った引数では別のテストを実行しない', () => {
  for (const command of [
    ['../test.ts'], ['x/../../test.ts'], ['/tmp/test.ts'], ['C:\\work\\file.ts'], ['\\\\host\\path'],
    ['server/src/grammar'], ['server/src/grammar/checkerMissing.ts'], ['*.test.ts'], ['--ls'], ['--list', '--list'],
    ['--timeout-ms'], ['--timeout-ms', '0'], ['--timeout-ms', '-1'], ['--timeout-ms', '1.5'], ['--timeout-ms', '2147483648']
  ]) {
    const { code, calls } = invoke(command);
    assert.equal(code, 2, JSON.stringify(command));
    assert.equal(calls.length, 0);
  }
});

test('未ステージ、ステージ済み、未追跡の3集合を日本語・空白を保って結合する', () => {
  const calls = [];
  const responses = ['作業 中.ts\0共有.ts\0', '共有.ts\0旧名.ts\0新名.ts\0', '未追跡.ts\0'];
  const files = changedFiles((command, args) => {
    assert.equal(command, 'git');
    calls.push(args);
    return responses.shift();
  });
  assert.deepEqual(files, ['作業 中.ts', '共有.ts', '旧名.ts', '新名.ts', '未追跡.ts'].sort());
  assert.ok(calls.every(args => args.includes('-z')));
  assert.ok(calls[1].includes('--cached'));
  assert.ok(calls[2].includes('--exclude-standard'));
});

test('用語・誤字・慣用句・公文書・同音語・文法の補助ファイルに実在するテストを選ぶ', () => {
  for (const [source, related] of [
    ['dictionaries/technicalRelations', 'technicalMeanings'],
    ['dictionaries/meaningSearch', 'contextualTerms'],
    ['dictionaries/technicalModifiers', 'contextualTerms'],
    ['grammar/rules/termNotationRule', 'termNotationContext'],
    ['proofreading/rules/wordUsageContext', 'wordUsageRule'],
    ['proofreading/rules/katakanaSpelling', 'kanaVerbSpelling'],
    ['proofreading/rules/spaceAfterQuestionExclamationRule', 'punctuationContextualRule'],
    ['grammar/rules/kanjiUsage', 'orthographyVariantRule'],
    ['proofreading/rules/idiomSlotUsage', 'idiomUsage'],
    ['proofreading/rules/civicFigures', 'civicUsage'],
    ['grammar/rules/nounChainCompounds', 'officialDocumentRules.property'],
    ['grammar/rules/homophonePredicateEvidence', 'homophoneVerbArguments'],
    ['grammar/rules/homophoneNounClues', 'homophoneNounFrames'],
    ['grammar/caseParticleRelations', 'predicateAgreement'],
    ['grammar/rules/honorificComposition', 'honorificErrorRule'],
    ['proofreading/rules/predicateEndings', 'verbConjugationRule']
  ]) {
    const { tests, warnings } = selectTests(['server/src/' + source + '.ts']);
    assert.deepEqual(warnings, [], source);
    assert.ok(tests.some(file => file.endsWith('/' + related + '.test.ts')), source);
  }
});

test('語義辞書外の予測に使うモデルや学習スクリプトの変更だけでも関連テストを選ぶ', () => {
  for (const source of ['scripts/technical-context/contexts.cjs', 'scripts/technical-context/train.py',
    'resources/technical-context/weights.bin', 'server/src/dictionaries/technicalLocation.ts',
    'server/src/dictionaries/technicalContextFeatures.ts', 'server/src/dictionaries/technicalComposition.ts',
    'server/src/dictionaries/technicalAttributes.ts', 'server/src/dictionaries/technicalSequence.ts',
    'server/src/dictionaries/technicalMeter.ts', 'server/src/dictionaries/technicalRelationsGenerator.ts']) {
    const { tests, warnings } = selectTests([source]);
    assert.deepEqual(warnings, [], source);
    assert.ok(tests.includes('server/src/dictionaries/technicalPrediction.test.ts'), source);
    assert.ok(tests.includes('server/src/dictionaries/contextualTerms.test.ts'), source);
  }
});

test('同名テストとプロパティテストを優先し、重なったテストは一度だけ列挙する', () => {
  const { tests } = selectTests(['server/src/grammar/checker.ts', TEST, TEST]);
  assert.ok(tests.includes(TEST));
  assert.ok(tests.includes('server/src/grammar/checker.property.test.ts'));
  assert.equal(new Set(tests).size, tests.length);
  assert.deepEqual(selectTests([TEST]).tests, [TEST]);
});

test('対応漏れと一覧に登録したテストの消失を区別して報告する', () => {
  const { tests, warnings } = selectTests(['unknown.ts', TEST], () => false);
  assert.deepEqual(tests, []);
  assert.match(warnings[0], /未登録 unknown/);
  assert.match(warnings[1], /見つかりません.*checker/);
  assert.equal(invoke(['package.json']).code, 2);
});

test('一覧では Git も Jest も起動せず、対象外だけを警告する', () => {
  const { code, calls, text } = invoke(['--list', 'package.json', TEST]);
  assert.equal(code, 0);
  assert.deepEqual(calls, []);
  assert.match(text, /警告 .*package.json/);
  assert.ok(text.includes(TEST));
  assert.match(text, /全体試験/);
});

test('Git 差分なしを失敗と区別し、Git のエラー時はテストを起動しない', () => {
  const clean = invoke([]);
  assert.equal(clean.code, 0);
  assert.equal(clean.calls.length, 3);
  assert.match(clean.text, /差分がない/);
  const failed = invoke([], [{ status: 128 }]);
  assert.equal(failed.code, 128);
  assert.equal(failed.calls.length, 1);
});

test('Git から選んだテストを Node 経由で逐次実行し、失敗時も経過時間と終了値を返す', () => {
  const { code, calls, text } = invoke([], [{ status: 0, stdout: TEST + '\0' }, { status: 0, stdout: '' },
    { status: 0, stdout: '' }, { status: 7 }]);
  const jest = calls[3];
  assert.equal(code, 7);
  assert.equal(jest.command, process.execPath);
  assert.equal(jest.options.shell, false);
  assert.ok(jest.argv.includes('--runInBand'));
  assert.deepEqual(jest.argv.slice(-2), ['--runTestsByPath', TEST]);
  assert.match(text, /経過時間/);
});

test('複数の実行で制限時間を共有し、中断後に残りのテストを始めない', () => {
  let elapsed = 0;
  const timed = invoke(['--timeout-ms', '100', SELF, TEST], [{ status: 0 }, { error: { code: 'ETIMEDOUT' } }], () => elapsed += 20);
  assert.equal(timed.code, 124);
  assert.deepEqual(timed.calls.map(call => call.options.timeout), [80, 60]);
  assert.match(timed.text, /制限時間/);
  const stopped = invoke([SELF, TEST], [{ status: null, signal: 'SIGINT' }]);
  assert.equal(stopped.code, 1);
  assert.equal(stopped.calls.length, 1);
  assert.equal(invoke([TEST], [{ error: new Error('起動不可') }]).code, 2);
});
