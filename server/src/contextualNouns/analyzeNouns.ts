import { Diagnostic, DiagnosticSeverity, Token } from '../../../shared/src/types';
import { BracketRangeDetector } from '../proofreading/bracketRangeDetector';
import { offsetToLineAndCharacter } from '../utils/lineStarts';
import { anyRangeOverlaps, buildMaskedTextByMaskRanges, normalizeRanges } from '../utils/rangeSweep';
import type { NounSentence, NounService, NounSuggestion } from './types';

// モデル側のトークン上限とは別に、極端に長い文はワーカーに転送しない。
const MAX_SENTENCE_LENGTH = 1024;
const MAX_SENTENCES = 32;
const KANJI = /^[\p{Script=Han}々]+$/u;
const READING = /^[ァ-ヺー]+$/u;

/** 本文と位置順の形態素を一度ずつたどる。文中の位置も文書と同じ UTF-16 単位。 */
function nounSentences(text: string, tokens: readonly Token[]): NounSentence[] {
  const sentences: NounSentence[] = [];
  let index = 0;
  for (const match of text.matchAll(/[^\r\n。！？]+[。！？]?/gu)) {
    const sentence = match[0];
    if (sentence.length > MAX_SENTENCE_LENGTH) continue;
    const start = match.index!;
    const end = start + sentence.length;
    const nouns: NounSentence['nouns'] = [];
    while (index < tokens.length && tokens[index].start < end) {
      const token = tokens[index++];
      if (token.start < start || token.end > end || token.pos !== '名詞' || token.posDetail1 === '固有名詞' ||
          !KANJI.test(token.surface) || !READING.test(token.reading) ||
          text.slice(token.start, token.end) !== token.surface) continue;
      nouns.push({ a: token.start - start, b: token.end - start, reading: token.reading });
    }
    if (nouns.length) sentences.push({ start, text: sentence, nouns });
    if (sentences.length === MAX_SENTENCES) break;
  }
  return sentences;
}

export async function analyzeNouns(
  service: NounService, uri: string, text: string, tokens: readonly Token[], checkInBrackets: boolean
): Promise<NounSuggestion[]> {
  if (!checkInBrackets) {
    // 括弧内の語は前後の名詞を判定する根拠にも使わない。
    const brackets = new BracketRangeDetector().detect(text);
    if (brackets.length) text = buildMaskedTextByMaskRanges(text, brackets);
  }
  const sentences = nounSentences(text, tokens);
  if (!sentences.length) return [];
  const results = await service.check(uri, sentences);
  if (!results.length) return [];

  // 推論に渡した名詞の範囲と一致する候補だけを、文書の位置順に採用する。
  const byStart = new Map(results.map(result => [result.a, result]));
  const accepted: NounSuggestion[] = [];
  for (const { start, nouns } of sentences) {
    for (const noun of nouns) {
      const a = start + noun.a;
      const b = start + noun.b;
      const result = byStart.get(a);
      if (!result || result.b !== b || !Array.isArray(result.suggestions)) continue;
      const original = text.slice(a, b);
      const suggestions = [...new Set(result.suggestions.filter(word =>
        typeof word === 'string' && word.trim().length > 0 && word !== original
      ))].slice(0, 3);
      if (suggestions.length) accepted.push({ a, b, suggestions });
    }
  }
  return accepted;
}

/** 基本・高度・校正・辞書のどの診断とも重ならない箇所だけに候補を示す。 */
export function nounDiagnostics(
  results: readonly NounSuggestion[], text: string, lineStarts: number[], existing: readonly Pick<Diagnostic, 'range'>[]
): Diagnostic[] {
  const occupied = normalizeRanges(existing.map(({ range: { start, end } }) => ({
    start: lineStarts[start.line] + start.character,
    end: lineStarts[end.line] + end.character,
  })));
  const diagnostics: Diagnostic[] = [];
  for (const { a, b, suggestions } of results) {
    if (anyRangeOverlaps(occupied, a, b)) continue;
    diagnostics.push({
      code: 'homophone', source: 'otak-lsp-proofreading', severity: DiagnosticSeverity.Information,
      range: { start: offsetToLineAndCharacter(lineStarts, a), end: offsetToLineAndCharacter(lineStarts, b) },
      message: `「${text.slice(a, b)}」の変換を確認してください。文脈からは「${suggestions.join('」「')}」も考えられます。`,
      suggestions,
    });
  }
  return diagnostics;
}
