import {
  CodeAction, CodeActionKind, Command, Diagnostic, OptionalVersionedTextDocumentIdentifier,
  Position, TextDocumentEdit, TextEdit,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

/** クライアントが返した候補を編集に使わず、サーバーが発行した診断そのものを特定する。 */
function diagnosticKey(d: Diagnostic): string {
  const { start, end } = d.range;
  const data = d.data as { documentVersion?: unknown; suggestions?: unknown } | undefined;
  return JSON.stringify([
    d.source, d.code, d.message, d.severity, start.line, start.character, end.line, end.character,
    data?.documentVersion, data?.suggestions,
  ]);
}

export function matchPublishedDiagnostics(
  requested: readonly Diagnostic[],
  published: readonly Diagnostic[]
): Diagnostic[] {
  const keys = new Set(requested.map(diagnosticKey));
  return published.filter(d => keys.delete(diagnosticKey(d)));
}

interface Correction extends TextEdit {
  oldText: string;
}

interface Candidate {
  diagnostic: Diagnostic;
  start: number;
  end: number;
  edit: Correction;
  group: string;
  label: string;
}

// 語の意味の推測は行わず、1文字の挿入・脱落・置換、または隣接文字の転置だけを許す。
function nearbySpelling(word: string, replacement: string): boolean {
  if (!/^[a-z]{3,24}$/i.test(word) || !/^[a-z]+(?:-[a-z]+)?$/i.test(replacement)) return false;
  if (Math.abs(word.length - replacement.length) > 1) return false;
  const a = word.toLowerCase();
  const b = replacement.toLowerCase();
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.length > b.length
    ? a.slice(i + 1) === b.slice(i)
    : a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

const closeBracket = /^[」』）】〉》〕｝］]$/u;
const japaneseWord = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+$/u;
const technicalTerm = /^[A-Za-z0-9]+(?:[. -][A-Za-z0-9]+)*$/u;

/** 候補の自由記述を原稿に書き込まず、ルールごとに対象と指示を照合して編集内容を決める。 */
function replacementFor(
  diagnostic: Diagnostic,
  oldText: string,
  suggestions: readonly string[],
  before: string,
  after: string
): string | undefined {
  const [hint] = suggestions;
  if (diagnostic.source === 'otak-lsp-proofreading') {
    if (diagnostic.code === 'spell-unknown-word') {
      // 辞書に複数の近い候補がある場合は人が選ぶ必要がある。
      const options = suggestions.filter(s => nearbySpelling(oldText, s));
      return options.length === 1 ? options[0] : undefined;
    }
    if (suggestions.length !== 1) return undefined;
    if (diagnostic.code === 'duplicate-punctuation' && hint === '削除する') {
      if (/^(?:、、|、、、|。。|：：)$/u.test(before + oldText)) return '';
      if (/^[ \t　]+$/u.test(oldText) && /^[、。]$/u.test(after)) return '';
      if (oldText === '。' && /^[」』]$/u.test(before) && /^[とっ]$/u.test(after)) return '';
    }
    if (diagnostic.code === 'period-before-close-bracket') {
      if (closeBracket.test(oldText) && hint === '。' + oldText && before !== '。') return hint;
      if (oldText === '。' && hint === '削除する' && closeBracket.test(after)) return '';
    }
    return undefined;
  }

  if (diagnostic.source !== 'otak-lsp' && diagnostic.source !== 'otak-lsp-advanced') return undefined;
  if (suggestions.length !== 1) return undefined;
  switch (diagnostic.code) {
    case 'double-particle': {
      const particle = /^([ぁ-ん]{1,4})\1$/u.exec(oldText)?.[1];
      return particle && hint === '「' + particle + '」を1つにする' ? particle : undefined;
    }
    case 'bullet-punctuation':
      if (hint === '句点「。」を削除する' && oldText === '。') return '';
      if (hint === '句点「。」を追加する' && japaneseWord.test(oldText)) return oldText + '。';
      return undefined;
    case 'bracket-quote-mismatch':
      if ((/^[にと]$/u.test(oldText) && /^[」』][にと]$/u.test(hint) ||
          /^[」』】]$/u.test(oldText) && /^[）)][」』】]$/u.test(hint)) && hint.endsWith(oldText)) return hint;
      if (oldText === '。' && /^。[)）]$/u.test(hint)) return hint;
      if (closeBracket.test(oldText) && closeBracket.test(hint)) return hint;
      if (hint === '不要な括弧を削除する' && (closeBracket.test(oldText) || /^[「『（【〈《〔｛［]$/u.test(oldText))) return '';
      return undefined;
    case 'term-notation': {
      const term = /^「(.+)」に変更する$/u.exec(hint)?.[1];
      // 用途の取り違えや任意のカスタム置換は対象外。英字・数字の並びは保存する。
      const fold = (s: string) => s.toLowerCase().replace(/[. -]/g, '');
      return term && technicalTerm.test(oldText) && technicalTerm.test(term) && fold(oldText) === fold(term)
        ? term : undefined;
    }
    case 'okurigana-variant':
    case 'orthography-variant': {
      const word = /^「(.+)」に変更する$/u.exec(hint)?.[1] ??
        (diagnostic.code === 'orthography-variant' && diagnostic.message.startsWith('近くで「') ? hint : undefined);
      return word && japaneseWord.test(oldText) && japaneseWord.test(word) ? word : undefined;
    }
    default:
      return undefined;
  }
}

function samePosition(a: Position, b: Position): boolean {
  return a.line === b.line && a.character === b.character;
}

function candidateFor(
  document: TextDocument, text: string, diagnostic: Diagnostic,
  canEdit: (start: number, end: number) => boolean,
): Candidate | undefined {
  const data = diagnostic.data as { documentVersion?: unknown; suggestions?: unknown } | undefined;
  if (data?.documentVersion !== document.version || !Array.isArray(data.suggestions) ||
      !data.suggestions.length || data.suggestions.length > 3 ||
      !data.suggestions.every(s => typeof s === 'string' && s.length > 0 && s.length <= 100)) return undefined;
  const { range } = diagnostic;
  if (range.start.line !== range.end.line) return undefined;
  const start = document.offsetAt(range.start);
  const end = document.offsetAt(range.end);
  if (start >= end || end - start > 80 || !canEdit(start, end) ||
      !samePosition(range.start, document.positionAt(start)) ||
      !samePosition(range.end, document.positionAt(end))) return undefined;
  const oldText = text.slice(start, end);
  // プレーンテキストやコード内のコメントで、URL・ファイル名・識別子の一部を書き換えない。
  if ((diagnostic.code === 'term-notation' || diagnostic.code === 'spell-unknown-word') &&
      (/[a-zA-Z0-9_@/#.\\-]/.test(text[start - 1] ?? '') || /^[a-zA-Z0-9_@/#\\-]|^\.[a-zA-Z0-9]/.test(text.slice(end, end + 2)))) {
    return undefined;
  }
  const newText = replacementFor(diagnostic, oldText, data.suggestions, text[start - 1] ?? '', text[end] ?? '');
  if (newText === undefined || newText === oldText) return undefined;
  const notation = diagnostic.code === 'term-notation' || diagnostic.code === 'orthography-variant' ||
    diagnostic.code === 'okurigana-variant';
  // 箇条書きの文末に追加する句点は、直前の文字にかかわらず同じ操作。
  const appendPeriod = diagnostic.code === 'bullet-punctuation' && newText === oldText + '。';
  const group = appendPeriod ? 'append-bullet-period' :
    JSON.stringify([diagnostic.code, notation ? null : oldText, newText]);
  const label = appendPeriod ? '箇条書きの文末に句点を追加' :
    notation ? '「' + newText + '」に統一' :
      newText ? '「' + oldText + '」→「' + newText + '」' : '「' + oldText + '」を削除';
  return { diagnostic, start, end, edit: { range, oldText, newText }, group, label };
}

/** 重なりのある区間をひとまとまりとして、同一編集以外の競合は両方とも適用対象から外す。 */
function unambiguous(candidates: Candidate[], requested: Set<Diagnostic>): Candidate[] {
  candidates.sort((a, b) => a.start - b.start || a.end - b.end);
  const result: Candidate[] = [];
  for (let i = 0; i < candidates.length;) {
    let first = candidates[i++];
    let end = first.end;
    let conflict = false;
    while (i < candidates.length && candidates[i].start < end) {
      const next = candidates[i++];
      end = Math.max(end, next.end);
      if (next.start !== first.start || next.end !== first.end || next.edit.newText !== first.edit.newText) {
        conflict = true;
      } else if (requested.has(next.diagnostic)) first = next;
    }
    if (!conflict) result.push(first);
  }
  return result;
}

/** 編集の有効範囲はこの要求の文書・版のみ。一括適用は必ずクライアントの差分プレビューを通す。 */
export function buildCorrectionActions(
  document: TextDocument,
  requested: readonly Diagnostic[],
  published: readonly Diagnostic[],
  canEdit: (start: number, end: number) => boolean,
): CodeAction[] {
  const text = document.getText();
  const selected = new Set(requested);
  const candidates: Candidate[] = [];
  for (const diag of published) {
    const candidate = candidateFor(document, text, diag, canEdit);
    if (candidate) candidates.push(candidate);
  }
  const fixes = unambiguous(candidates, selected);
  const groups = new Map<string, Correction[]>();
  for (const { group, edit } of fixes) {
    const edits = groups.get(group) ?? [];
    edits.push(edit);
    groups.set(group, edits);
  }
  const actions: CodeAction[] = [];
  for (const { diagnostic, edit, group, label } of fixes) {
    if (!selected.has(diagnostic)) continue;
    const base = { kind: CodeActionKind.QuickFix, diagnostics: [diagnostic] };
    const { uri, version } = document;
    actions.push({
      ...base, title: '修正を適用: ' + label,
      edit: { documentChanges: [TextDocumentEdit.create(
        OptionalVersionedTextDocumentIdentifier.create(uri, version), [TextEdit.replace(edit.range, edit.newText)]
      )] }
    });
    const preview = (title: string, edits: Correction[]): CodeAction => ({
      ...base, title,
      command: Command.create(title, 'otakLsp.previewFixes', { uri, version, edits, title }),
    });
    actions.push(preview('修正をプレビュー: ' + label, [edit]));
    const batch = groups.get(group);
    if (batch && batch.length > 1) {
      actions.push(preview('同じ修正を一括プレビュー（' + batch.length + '件）: ' + label, batch));
      groups.delete(group);
    }
  }
  return actions;
}
