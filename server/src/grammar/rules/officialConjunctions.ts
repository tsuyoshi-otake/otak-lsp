import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { legislativeQuotes } from './legislativeQuotes';
import { AdvancedDiagnostic, AdvancedGrammarErrorType, RuleContext, Sentence } from '../../../../shared/src/advancedTypes';

interface ConjunctionSpelling {
  kanji: string;
  hiragana: string;
}

interface OfficialConjunctions {
  code: AdvancedGrammarErrorType;
  primary: ConjunctionSpelling;
  secondary: ConjunctionSpelling;
}

type ConjunctionOccurrence = Pick<Token, 'surface' | 'start' | 'end'>;

// 列挙を結ぶ「並び／に」は名詞列と格助詞の境界にもなる。
// 「席順の並びに」のような名詞用法は含めない。
export function isSplitNarabini(tokens: readonly Token[], index: number): boolean {
  const prev = tokens[index - 1];
  const token = tokens[index];
  const next = tokens[index + 1];
  const head = tokens[index + 2];
  return token.surface === '並び' && token.pos === '名詞' && prev?.pos === '名詞' &&
    prev.end === token.start && token.end === next?.start && next.surface === 'に' && next.pos === '助詞' &&
    next.end === head?.start && (head.pos === '名詞' || head.pos === '接頭詞');
}

function getConjunctions(
  sentence: Sentence,
  primary: ConjunctionSpelling,
  secondary: ConjunctionSpelling
): ConjunctionOccurrence[] {
  const tokens = sentence.tokens;
  if (tokens.length > 0) {
    const found: ConjunctionOccurrence[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const prev = tokens[i - 1];
      const next = tokens[i + 1];
      if (token.pos === '接続詞') {
        // 「席順の並びに疑問がある」のように、名詞の「並び」が続く場合を除く。
        if (token.surface === '並びに' && prev?.surface === 'の' && prev.end === token.start) continue;
        found.push(token);
        continue;
      }
      // 「申請書並びに添付書類」では「並び／に」、「申請書および添付書類」では
      // 助詞と解析されることがある。前後の名詞と連続する場合だけ接続とみなす。
      if (prev?.pos !== '名詞' || prev.end !== token.start || token.end !== next?.start) continue;
      if (token.pos === '助詞' && token.surface === primary.hiragana && next.pos === '名詞') {
        found.push(token);
      } else if (isSplitNarabini(tokens, i)) {
        found.push({ surface: '並びに', start: token.start, end: next.end });
      }
    }
    return found;
  }

  // トークンを持たない呼び出しでは、従来の漢字表記に限って文面から判定する。
  const pattern = new RegExp(`${primary.kanji}|${secondary.kanji}`, 'gu');
  return Array.from(sentence.text.matchAll(pattern), match => {
    const start = sentence.start + (match.index ?? 0);
    const surface = match[0];
    return { surface, start, end: start + surface.length };
  });
}

// 注記内に複数の句点があっても、閉じ括弧の後で本文が再開すれば元の列挙に戻る。
// 中の別文の接続詞は本文の階層を決める根拠にはしない。
function scopedConjunctions(
  sentences: readonly Sentence[], primary: ConjunctionSpelling, secondary: ConjunctionSpelling,
  quoted: ReadonlySet<number>
) {
  type Scope = { hasPrimary: boolean };
  const result: Array<{ item: ConjunctionOccurrence; scope: Scope }> = [];
  const stack: Array<{ close: string; sentence: number; outer: Scope }> = [];
  for (const [index, sentence] of sentences.entries()) {
    if (sentences[index - 1]?.end !== sentence.start) stack.length = 0;
    let scope: Scope = { hasPrimary: false };
    const items = getConjunctions(sentence, primary, secondary);
    let cursor = 0;
    const appendUntil = (end: number) => {
      while (cursor < items.length && items[cursor].start < end) {
        const item = items[cursor++];
        if (quoted.has(item.start)) continue;
        if (item.surface === primary.kanji || item.surface === primary.hiragana) scope.hasPrimary = true;
        // 注記の前後で同じ判定結果を参照し、診断は元の出現順に返す。
        result.push({ item, scope });
      }
    };
    for (const match of sentence.text.matchAll(/[（()）]/gu)) {
      appendUntil(sentence.start + match.index);
      const bracket = match[0];
      if (bracket === '（' || bracket === '(') {
        stack.push({ close: bracket === '（' ? '）' : ')', sentence: index, outer: scope });
        scope = { hasPrimary: false };
      } else {
        const parent = stack.pop();
        if (!parent || parent.close !== bracket) {
          stack.length = 0;
          continue;
        }
        const after = sentence.text.slice(match.index + 1, match.index + 6);
        const resumes = /^(?:の|に|を|が|は|と|で|から|まで|及び|又は|並びに|若しくは|および|または|ならびに|もしくは|、|[）)])/u.test(after);
        scope = parent.sentence === index || resumes ? parent.outer : { hasPrimary: false };
      }
    }
    appendUntil(sentence.end);
  }
  return result;
}

export function checkOfficialConjunctions(
  { config, sentences, documentText }: RuleContext,
  { code, primary, secondary }: OfficialConjunctions
): AdvancedDiagnostic[] {
  const diagnostics: AdvancedDiagnostic[] = [];
  // 読替規定の引用は接続の前後が省略されている。引用の内外を一続きに判定しない。
  const quoted = new Set<number>();
  for (const match of legislativeQuotes(documentText)) {
    for (let j = 1; j < match[0].length - 1; j++) quoted.add(match.index + j);
  }
  for (const { item: { surface, start, end }, scope } of scopedConjunctions(sentences, primary, secondary, quoted)) {
    const isPrimaryHiragana = surface === primary.hiragana;
    const isSecondaryHiragana = surface === secondary.hiragana;
    const isHiragana = isPrimaryHiragana || isSecondaryHiragana;
    const needsPrimary = !scope.hasPrimary && (surface === secondary.kanji || isSecondaryHiragana);

    if (isHiragana ? !config.preferKanjiConjunctions : !needsPrimary) {
      continue;
    }

    const suggested = needsPrimary || isPrimaryHiragana ? primary.kanji : secondary.kanji;
    const message = needsPrimary
      ? `「${secondary.kanji}」は「${primary.kanji}」と組み合わせて使用します。単独で使用する場合は「${primary.kanji}」を使用してください。`
      : `告示・通知向けの文書では「${surface}」を「${suggested}」と表記します。`;

    diagnostics.push(new AdvancedDiagnostic({
      range: { start: { line: 0, character: start }, end: { line: 0, character: end } },
      message: `${message}（根拠: 公用文作成の考え方）`,
      code,
      ruleName: code,
      suggestions: [`「${suggested}」に変更する`],
      severity: DiagnosticSeverity.Information
    }));
  }
  return diagnostics;
}
