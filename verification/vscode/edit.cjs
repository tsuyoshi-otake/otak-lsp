// VS Codeのエディター上で入力、保存、クイックフィックスの適用を確認する。
const vscode = require('vscode');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ambiguousSubject = '田中さんは見積書を作成し、佐藤さんは承認しました。取引先に見積書を送りました。';

async function waitForDiagnostics(doc, expected, requireAdvanced = false) {
  // 診断が空のままでも通る検証を避けるため、必ず対照の二重助詞と位置まで照合する。
  const read = () => vscode.languages.getDiagnostics(doc.uri).filter(d => d.source?.startsWith('otak-lsp'));
  const matches = diagnostics => diagnostics.filter(d => d.code === 'double-particle')
    .map(d => [d.range.start.line, d.range.start.character, doc.getText(d.range)]);
  return new Promise((resolve, reject) => {
    const subscription = vscode.languages.onDidChangeDiagnostics(event => {
      if (event.uris.some(uri => uri.toString() === doc.uri.toString())) check();
    });
    const timer = setTimeout(() => {
      subscription.dispose();
      reject(new Error('診断の更新待ち ' + JSON.stringify({ expected, actual: matches(read()) })));
    }, 15000);
    function check() {
      const diagnostics = read();
      if (requireAdvanced && !diagnostics.some(d => d.code === 'missing-subject')) return;
      if (JSON.stringify(matches(diagnostics)) === JSON.stringify(expected)) {
        clearTimeout(timer);
        subscription.dispose();
        resolve(diagnostics);
      }
    }
    check();
  });
}

async function open(name) {
  const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, name);
  return vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri));
}

// 途中の行を実際に編集し、後続行の診断が移動した時点で同じ版の高度診断も確認する。
async function editLongDocument(name, fixture, anchor, mistake, correction) {
  const editor = await open(name);
  const doc = editor.document;
  const text = fs.readFileSync(path.join(__dirname, 'fixtures', fixture), 'utf8').trimEnd();
  const control = '\n\n' + ambiguousSubject + '\n私はは写真を保存した。';
  assert(await editor.edit(builder => {
    builder.replace(new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), text + control);
  }));
  const lastError = () => [doc.lineCount - 1, 1, 'はは'];
  const initial = await waitForDiagnostics(doc, [lastError()], true);
  const line = doc.positionAt(doc.getText().indexOf(anchor)).line;
  assert(line > 0 && line < doc.lineCount - 1);
  const checkProse = diagnostics => {
    for (const code of ['particle-repetition', 'period-before-close-bracket', 'quotation-style-mix', 'verb-particle-mismatch']) {
      assert(!diagnostics.some(d => d.code === code), fixture + ' ' + code);
    }
    assert.deepEqual(diagnostics.filter(d => d.code === 'missing-subject').map(d => d.range.start.line), [doc.lineCount - 2]);
  };
  checkProse(initial);
  assert(!initial.some(d => d.code === 'ra-nuki'));
  const start = new vscode.Position(line, 0);
  editor.selection = new vscode.Selection(start, start);
  await vscode.commands.executeCommand('type', { text: mistake + '\n' });
  assert.equal(doc.lineAt(line).text, mistake);
  const duplicate = doc.languageId === 'markdown'
    ? [line, '😀私は**'.length, 'は'] : [line, '😀私'.length, 'はは'];
  const updated = await waitForDiagnostics(doc, [duplicate, lastError()], true);
  assert.deepEqual(updated.filter(d => d.code === 'ra-nuki').map(d => doc.getText(d.range)), ['見れ', '来れ']);
  const punctuation = updated.filter(d => d.code === 'duplicate-punctuation');
  assert.deepEqual(punctuation.map(d => d.range.start.character), [mistake.length - 1]);
  editor.selection = new vscode.Selection(start, doc.lineAt(line).rangeIncludingLineBreak.end);
  await vscode.commands.executeCommand('type', { text: correction + '\n\n' });
  assert(await doc.save());
  await vscode.commands.executeCommand('otakLsp.analyzeCurrentFile');
  const fixed = await waitForDiagnostics(doc, [lastError()], true);
  checkProse(fixed);
  assert(!fixed.some(d => d.code === 'ra-nuki' || d.code === 'duplicate-punctuation'));
  assert.equal(doc.lineAt(line).text, correction);
  return text.length;
}

exports.run = async () => {
  const extension = vscode.extensions.getExtension('odangoo.otak-lsp');
  const report = { vscode: vscode.version, passed: false };
  try {
    await extension.activate();
    report.extension = extension.packageJSON.version;
    const plain = await open('sample.txt');
    const prose = [
      'いつもお世話になっております。田中と申します。よろしくお願いします。',
      '私は公園を歩きます。空を飛ぶ鳥を見た。彼は川沿いを走った。私は家を出た。',
      '開始は2026年12月16日（水）12時30分15秒です。少しづつ進めます。先生がご覧になられました。',
      '私は学校を行く。昨日、買いました。' + ambiguousSubject, '私はは学生です。'
    ];
    await vscode.commands.executeCommand('type', { text: prose.join('\n') });
    const diagnostics = await waitForDiagnostics(plain.document, [[4, 1, 'はは']], true);
    const lines = code => diagnostics.filter(d => d.code === code).map(d => d.range.start.line);
    assert.deepEqual(lines('verb-particle-mismatch'), [3]);
    assert.deepEqual(lines('missing-subject'), [3]);
    assert.deepEqual(lines('kana-usage'), [2]);
    assert.deepEqual(diagnostics.filter(d => d.code === 'honorific-error')
      .map(d => plain.document.getText(d.range)), ['ご覧になられました']);
    assert.deepEqual(lines('noun-chain'), []);
    assert(await plain.document.save());

    const editor = await open('sample.md');
    const doc = editor.document;
    const prefix = '😀「https://example.org/日本語（解説）」私';
    const markdown = [
      '# 手順', '', '1. 設定を開きます。', '2. 値を選択します。', '- [ ] 変更を保存します。',
      ambiguousSubject, prefix + 'はは学生です。', '例は`私はは学生です。`です。', '私はは出発した。'
    ];
    assert(await editor.edit(builder => builder.insert(new vscode.Position(0, 0), markdown.join('\n'))));
    const first = await waitForDiagnostics(doc, [[6, prefix.length, 'はは'], [8, 1, 'はは']], true);
    assert.deepEqual(first.filter(d => d.code === 'missing-subject').map(d => d.range.start.line), [5]);
    for (const code of ['monotonous-ending', 'bracket-quote-mismatch']) {
      assert(!first.some(d => d.code === code), code);
    }

    // 本文の2件をまとめて提案し、コード中の同じ表現を含めないこと。
    const firstRange = first.find(d => d.code === 'double-particle' && d.range.start.line === 6).range;
    const proposals = await vscode.commands.executeCommand('vscode.executeCodeActionProvider', doc.uri, firstRange);
    assert(proposals.some(a => a.title.startsWith('修正をプレビュー')));
    assert(proposals.some(a => a.title.startsWith('同じ修正を一括プレビュー（2件）')));

    // 一文字だけをエディターで削除し、保存や手動再解析を待たず診断が消えること。
    editor.selection = new vscode.Selection(6, prefix.length, 6, prefix.length + 1);
    await vscode.commands.executeCommand('deleteLeft');
    assert.equal(doc.lineAt(6).text, prefix + 'は学生です。');
    await waitForDiagnostics(doc, [[8, 1, 'はは']]);

    const inline = doc.lineAt(7).text;
    editor.selection = new vscode.Selection(7, inline.indexOf('`'), 7, inline.lastIndexOf('`') + 1);
    await vscode.commands.executeCommand('type', { text: '私はは学生です。' });
    const updated = await waitForDiagnostics(doc, [[7, 3, 'はは'], [8, 1, 'はは']]);
    const target = updated.find(d => d.code === 'double-particle' && d.range.start.line === 7);
    const actions = await vscode.commands.executeCommand('vscode.executeCodeActionProvider', doc.uri, target.range);
    const suppression = actions.find(action => action.title.includes('抑制') && action.title.includes('double-particle'));
    assert(suppression?.edit);
    assert(await vscode.workspace.applyEdit(suppression.edit));
    assert(await doc.save());
    const control = doc.lineCount - 1;
    assert.equal(doc.lineAt(control).text, markdown[8]);
    await vscode.commands.executeCommand('otakLsp.analyzeCurrentFile');
    const remaining = await waitForDiagnostics(doc, [[control, 1, 'はは']]);
    const lastRange = remaining.find(d => d.code === 'double-particle' && d.range.start.line === control).range;
    const lastActions = await vscode.commands.executeCommand('vscode.executeCodeActionProvider', doc.uri, lastRange);
    assert(!lastActions.some(a => a.title.startsWith('同じ修正を一括プレビュー')));
    const quickFix = lastActions.find(a => a.title.startsWith('修正を適用'));
    assert(quickFix?.edit);
    assert(await vscode.workspace.applyEdit(quickFix.edit));
    assert.equal(doc.lineAt(control).text, '私は出発した。');
    assert(doc.getText().includes('例は私はは学生です。'));
    assert(await doc.save());
    report.plaintext = await editLongDocument('sample.txt', 'report.txt', '参加者には、',
      '😀私はは写真が見れます。明日も来れます。。', '😀私は写真が見られます。明日も来られます。');
    report.markdown = await editLongDocument('sample.md', 'guide.md', '## 説明文の編集',
      '😀私は**は**写真が見れます。明日も来れます。。', '😀私は**写真**が見られます。明日も来られます。');
    report.passed = true;
  } catch (error) {
    report.error = error.stack;
    throw error;
  } finally {
    fs.writeFileSync(path.join(process.env.OTAK_EDITOR_DIR, 'result.json'), JSON.stringify(report));
  }
};
