import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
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
      } else if (token.pos === '名詞' && token.surface === '並び' && next.surface === 'に' &&
                 next.pos === '助詞' && tokens[i + 2]?.pos === '名詞' && next.end === tokens[i + 2].start) {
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

export function checkOfficialConjunctions(
  { config, sentences, documentText }: RuleContext,
  { code, primary, secondary }: OfficialConjunctions
): AdvancedDiagnostic[] {
  const diagnostics: AdvancedDiagnostic[] = [];
  // 読替規定の引用は接続の前後が省略されている。引用の内外を一続きに判定しない。
  const quoted = new Set<number>();
  const pairs = /「[^「」\r\n]*」とある(?:のは|のを|を)[、 　]*「[^「」\r\n]*」/gu;
  for (const match of documentText.matchAll(pairs)) {
    for (let j = 1; j < match[0].length - 1; j++) quoted.add(match.index + j);
  }
  for (let i = 0; i < sentences.length; i++) {
    let sentence = sentences[i];
    const conjunctions = getConjunctions(sentence, primary, secondary);
    // 法令の「…（…に限る。）の規定により…」では括弧内の句点で文が分割される。
    // 補足に続いて本文が再開する場合に限り、前後の接続詞を一緒に調べる。
    while (sentences[i + 1]?.start === sentence.end &&
        /[（(][^()（）]*。$/u.test(sentence.text) &&
        /^[）)](?:の|に|を|が|は|と|で|から|まで|及び|又は|並びに|若しくは|、)/u.test(sentences[i + 1].text)) {
      sentence = sentences[++i];
      for (const item of getConjunctions(sentence, primary, secondary)) conjunctions.push(item);
    }
    const hasPrimary = conjunctions.some(({ surface, start }) => !quoted.has(start) &&
      (surface === primary.kanji || surface === primary.hiragana));

    for (const { surface, start, end } of conjunctions) {
      if (quoted.has(start)) continue;
      const isPrimaryHiragana = surface === primary.hiragana;
      const isSecondaryHiragana = surface === secondary.hiragana;
      const isHiragana = isPrimaryHiragana || isSecondaryHiragana;
      const needsPrimary = !hasPrimary && (surface === secondary.kanji || isSecondaryHiragana);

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
  }
  return diagnostics;
}
