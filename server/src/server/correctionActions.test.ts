import { CodeAction, Diagnostic, TextDocumentEdit } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { buildCodeActions } from './codeActionProvider';

const makeDoc = (text: string, language = 'plaintext') =>
  TextDocument.create('file:///example.txt', language, 9, text);

function mark(
  doc: TextDocument, code: string, target: string, suggestions: string[],
  index = doc.getText().indexOf(target), source = 'otak-lsp',
): Diagnostic {
  return {
    range: { start: doc.positionAt(index), end: doc.positionAt(index + target.length) },
    code, source, message: '診断', severity: 2,
    data: { documentVersion: doc.version, suggestions },
  };
}

function corrections(actions: CodeAction[]) {
  return actions.filter(a => a.title.startsWith('修正を適用') || a.command?.command === 'otakLsp.previewFixes');
}

function preview(actions: CodeAction[], batch = false) {
  const title = batch ? '同じ修正を一括プレビュー' : '修正をプレビュー';
  return actions.find(a => a.title.startsWith(title))?.command?.arguments?.[0];
}

describe('公開した診断に基づく修正', () => {
  const cases = [
    ['double-particle', '私はは帰ります。', 'はは', '「は」を1つにする', '私は帰ります。'],
    ['duplicate-punctuation', '帰ります。。', '。', '削除する', '帰ります。'],
    ['duplicate-punctuation', 'まず　、', '　', '削除する', 'まず、'],
    ['period-before-close-bracket', '（記録します）', '）', '。）', '（記録します。）'],
    ['bracket-quote-mismatch', '『新刊」', '」', '』', '『新刊』'],
    ['bracket-quote-mismatch', '会員（家族を含む。は無料', '。', '。）', '会員（家族を含む。）は無料'],
    ['bracket-quote-mismatch', '「林」を「森に変更', 'に', '」に', '「林」を「森」に変更'],
    ['bracket-quote-mismatch', '『朝（午前中』', '』', '）』', '『朝（午前中）』'],
    ['bullet-punctuation', '・記録する', 'る', '句点「。」を追加する', '・記録する。'],
    ['bullet-punctuation', '・領収書。', '。', '句点「。」を削除する', '・領収書'],
    ['spell-unknown-word', 'reciept', 'reciept', 'receipt', 'receipt'],
    ['spell-unknown-word', 'prgram', 'prgram', 'program', 'program'],
    ['okurigana-variant', '表わす。', '表わす', '「表す」に変更する', '表す。'],
    ['orthography-variant', '出来る。', '出来る', '「できる」に変更する', 'できる。'],
    ['term-notation', 'Nodejsの仕様', 'Nodejs', '「Node.js」に変更する', 'Node.jsの仕様'],
  ];
  it.each(cases)('%sで「%s」の修正内容とプレビューは一致し、抑制と説明も残る',
    (code, text, target, hint, expected) => {
      const doc = makeDoc('例\r\n😀' + text);
      const source = /^(duplicate-punctuation|period-before-close-bracket|spell-)/.test(code)
        ? 'otak-lsp-proofreading' : 'otak-lsp';
      const diag = mark(doc, code, target, [hint], doc.getText().lastIndexOf(target), source);
      const actions = buildCodeActions(doc, [JSON.parse(JSON.stringify(diag))], [diag]);
      const single = corrections(actions)[0];
      const change = single.edit?.documentChanges?.[0];
      if (!TextDocumentEdit.is(change)) throw new Error('修正操作がありません。');
      expect(change.textDocument).toEqual({ uri: doc.uri, version: doc.version });
      expect(TextDocument.applyEdits(doc, change.edits)).toBe('例\r\n😀' + expected);
      expect(preview(actions)).toMatchObject({
        uri: doc.uri, version: doc.version, edits: [{ ...change.edits[0], oldText: target }],
      });
      expect(preview(actions, true)).toBeUndefined();
      expect(actions.some(a => a.title.includes('抑制'))).toBe(true);
      expect(actions.some(a => a.command?.command === 'otakLsp.showSuggestion')).toBe(true);
    });

  it('表記を統一する一括プレビューは未選択の同じ表記揺れも含め、重複・別の語・古い版を除く', () => {
    const doc = makeDoc('Javascript\r\n😀Javascript\r\nJavaScript Nodejs Javascript');
    const text = doc.getText();
    const issue = (i: number) => mark(doc, 'term-notation', 'Javascript', ['「JavaScript」に変更する'], i);
    const first = issue(0);
    const second = issue(text.indexOf('Javascript', 1));
    const stale = issue(text.lastIndexOf('Javascript'));
    stale.data.documentVersion--;
    const another = mark(doc, 'term-notation', 'Nodejs', ['「Node.js」に変更する']);
    const published = [second, first, second, stale, another];
    const actions = buildCodeActions(doc, [second], published);
    const batch = preview(actions, true);
    expect(batch.edits).toHaveLength(2);
    expect(TextDocument.applyEdits(doc, batch.edits)).toBe('JavaScript\r\n😀JavaScript\r\nJavaScript Nodejs Javascript');
    expect(preview(actions).edits[0].range).toEqual(second.range);
    expect(buildCodeActions(doc, [first, second], published).filter(a => a.title.includes('一括'))).toHaveLength(1);
  });

  it('診断を偽装した場合、公開済み一覧がない場合、文書の版がずれた場合は編集しない', () => {
    const doc = makeDoc('Javascript Javascript');
    const issue = mark(doc, 'term-notation', 'Javascript', ['「JavaScript」に変更する']);
    for (const altered of [
      { code: 'orthography-variant' }, { source: 'otak-lsp-advanced' }, { message: '違う説明' }, { severity: 1 as const },
      { data: { ...issue.data, suggestions: ['「JAVASCRIPT」に変更する'] } },
      { data: { ...issue.data, documentVersion: 8 } },
      { range: { start: doc.positionAt(11), end: doc.positionAt(21) } },
    ]) expect(buildCodeActions(doc, [{ ...issue, ...altered }], [issue])).toEqual([]);
    expect(corrections(buildCodeActions(doc, [issue]))).toEqual([]);
    expect(buildCodeActions(doc, [issue], [])).toEqual([]);
    for (const version of [undefined, 8]) {
      const stale = { ...issue, data: { ...issue.data, documentVersion: version } };
      expect(corrections(buildCodeActions(doc, [stale], [stale]))).toEqual([]);
    }
  });

  it('語義が変わる場合、複数のスペル候補、説明文、数値の変更、対象外ルールは説明のままにする', () => {
    const doc = makeDoc('REST fil file 最低でも100人。');
    for (const diag of [
      mark(doc, 'term-notation', 'REST', ['「SOAP」に変更する']),
      mark(doc, 'term-notation', 'REST', ['「Rest\n」に変更する']),
      mark(doc, 'term-notation', 'REST', ['RESTについて確認してください']),
      mark(doc, 'spell-unknown-word', 'fil', ['file', 'fill'], undefined, 'otak-lsp-proofreading'),
      mark(doc, 'duplicate-punctuation', '。', ['削除する'], undefined, 'otak-lsp-proofreading'),
      mark(doc, 'numeral-style-mix', '100', ['「10」に変更する']),
      mark(doc, 'dictionary-rule', 'fil', ['file'], undefined, 'otak-lsp-proofreading'),
    ]) {
      const actions = buildCodeActions(doc, [diag], [diag]);
      expect(corrections(actions)).toEqual([]);
      expect(actions.some(a => a.command?.command === 'otakLsp.showSuggestion')).toBe(true);
    }
  });

  it('重なり合う候補は競合を解消できるまで適用しない', () => {
    const doc = makeDoc('取り扱う');
    const a = mark(doc, 'okurigana-variant', '取り扱う', ['「取扱う」に変更する']);
    const b = mark(doc, 'okurigana-variant', '取り扱', ['「取扱」に変更する']);
    expect(corrections(buildCodeActions(doc, [a], [a, b]))).toEqual([]);
  });

  it('異なる語尾でも句点を追加する操作だけをまとめる', () => {
    const doc = makeDoc('・書く\r\n・確認する\r\n・領収書。');
    const add = (s: string) => mark(doc, 'bullet-punctuation', s, ['句点「。」を追加する']);
    const first = add('く');
    const published = [first, add('る'), mark(doc, 'bullet-punctuation', '。', ['句点「。」を削除する'])];
    const batch = preview(buildCodeActions(doc, [first], published), true);
    expect(TextDocument.applyEdits(doc, batch.edits)).toBe('・書く。\r\n・確認する。\r\n・領収書。');
  });

  it.each([
    ['markdown', '`Javascript`', false],
    ['markdown', '```js\nJavascript\n```', false],
    ['markdown', '[参照](https://example.org/Javascript)', false],
    ['markdown', '<!-- Javascript -->', false],
    ['plaintext', 'https://Javascript.com', false],
    ['plaintext', 'Javascript.txt', false],
    ['plaintext', 'Javascript@example.org', false],
    ['typescript', 'const x = "Javascript";', false],
    ['python', '"""Javascript"""', false],
    ['typescript', '// Javascript', true],
    ['python', '# Javascript', true],
  ] as const)('%sの「%s」で許可された範囲だけを編集する', (language, text, expected) => {
    const doc = makeDoc(text, language);
    const diag = mark(doc, 'term-notation', 'Javascript', ['「JavaScript」に変更する']);
    const actions = buildCodeActions(doc, [diag], [diag]);
    expect(corrections(actions).length > 0).toBe(expected);
  });
});
