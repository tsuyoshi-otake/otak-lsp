import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { kanaSpellingAt, typingVariants, voicingVariants } from './kanaSpellingIndex';
import { katakanaSpellings } from './katakanaSpelling';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 「を…た」「の…を」など、前後の助詞や活用語尾が同じ箇所どうしを照合する。
// 長さを固定し、文書中の全単語の組合せを総当たりしない。
const MAX_LENGTH = 14;
const LEFT_PARTICLE = /^(?:を|が|は|も|に|の|へ|で|から|まで|と)$/u;
const RIGHT_AUXILIARY = /^(?:た|だ|たら|たり|ます|まし|ませ|ない|なかっ|たい|です)$/u;
const KANA = /^[ぁ-ゖー]+$/u;

interface Spelling {
  start: number;
  count: number;
  inDictionary: boolean;
}

// 副詞は動作や状態を修飾する位置に限る。辞書で別の語として成立する形には適用しない。
const adverbs = [
  'あっさり', 'あらかじめ', 'いきなり', 'いつのまにか', 'うっかり', 'うっとり', 'おそらく',
  'おもいきり', 'おもわず', 'かならず', 'がっかり', 'きちんと', 'きっちり', 'ぐっすり',
  'こっそり', 'さっそく', 'しっかり', 'しばらく', 'じっくり', 'すっかり', 'すっきり',
  'せっかく', 'ぞくぞく', 'たっぷり', 'たとえば', 'ちょうど', 'ちゃんと', 'とうとう',
  'ときどき', 'なかなか', 'なるべく', 'はっきり', 'びっくり', 'ぴったり', 'ふたたび',
  'ほとんど', 'ますます', 'まっすぐ', 'もうすぐ', 'ゆっくり', 'ようやく', 'わざわざ',
];

function adverbSpellings(): ReadonlyMap<string, string | null> {
  const forms = new Map<string, string | null>(adverbs.map(word => [word, null]));
  for (const word of adverbs) {
    for (const variant of typingVariants(word)) {
      if (variant.length < 3) continue;
      const previous = forms.get(variant);
      forms.set(variant, previous === undefined || previous === word ? word : null);
    }
  }
  return forms;
}
const ADVERB_VARIANTS = adverbSpellings();

function leftContext(previous: Token | undefined): string | undefined {
  if (!previous || previous.pos === '記号') return '';
  if (previous.pos === '助詞' && LEFT_PARTICLE.test(previous.surface)) return previous.surface;
  return undefined;
}

function rightContext(next: Token): string | undefined {
  if (next.pos === '助詞' && (LEFT_PARTICLE.test(next.surface) || next.surface === 'て')) return next.surface;
  if (next.pos === '助動詞' && RIGHT_AUXILIARY.test(next.surface)) return next.surface;
  if (next.pos === '動詞' || next.pos === '形容詞') return '用言';
  return undefined;
}

/** 解析中の原稿だけを参照し、書き手が使った語形を同じ位置に戻す候補を探す。 */
export function checkLocalKanaSpelling(
  ctx: ProofreadingRuleContext, tokens: readonly Token[], diagnosed: ReadonlySet<number>
): ProofreadingDiagnostic[] {
  const groups = new Map<string, Map<string, Spelling>>();
  function record(key: string, word: string, start: number, inDictionary: boolean) {
    let entries = groups.get(key);
    if (!entries) {
      entries = new Map();
      groups.set(key, entries);
    }
    const seen = entries.get(word);
    if (seen) {
      seen.count++;
      seen.inDictionary ||= inDictionary;
    } else {
      entries.set(word, { start, count: 1, inDictionary });
    }
  }

  const proposals = new Map<number, { word: string; preferred: string; reason: string; alternative?: string } | null>();
  function propose(start: number, word: string, preferred: string, reason: string, alternative?: string) {
    if (diagnosed.has(start)) return;
    const existing = proposals.get(start);
    if (existing === undefined) proposals.set(start, { word, preferred, reason, alternative });
    else if (existing && (existing.preferred !== preferred || existing.word !== word)) proposals.set(start, null);
  }

  for (let i = 0; i < tokens.length - 1; i++) {
    const first = tokens[i];
    const previous = tokens[i - 1];
    const left = leftContext(previous);
    if (left === undefined || (previous && previous.end !== first.start) || first.surface.length > MAX_LENGTH) continue;
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(first.start, ctx.bracketRanges)) continue;
    if (!KANA.test(first.surface)) {
      // 「慰めた」のように、漢字で書かれた動詞の読みも同じ活用のひらがなに利用する。
      // 原形をあて推量せず、当該位置で辞書が返した読みだけを参照する。
      const end = tokens[i + 1];
      if (first.isVerb() && first.conjugationForm.startsWith('連用') &&
          first.end === end.start && (end.pos === '助動詞' || end.posDetail1 === '接続助詞') &&
          /^[ァ-ヶ]{4,14}$/u.test(first.reading) && ctx.text.startsWith(first.surface, first.start)) {
        const right = rightContext(end);
        if (right) {
          const reading = first.reading.replace(/[ァ-ヶ]/gu, letter => String.fromCharCode(letter.charCodeAt(0) - 0x60));
          record(left + '/' + right, reading, first.start, true);
        }
      }
      continue;
    }
    for (let j = i + 1; j < tokens.length && j <= i + MAX_LENGTH; j++) {
      const current = tokens[j - 1];
      const next = tokens[j];
      const length = next.start - first.start;
      if (length > MAX_LENGTH || current.end !== next.start || !KANA.test(current.surface) ||
          !ctx.text.startsWith(current.surface, current.start)) break;
      // 「語を選ぶ」で「語」と「語を」の両方を候補にすると置換範囲を特定できない。
      if (j > i + 1 && current.pos === '助詞' && LEFT_PARTICLE.test(current.surface)) break;
      const right = rightContext(next);
      if (length < 3 || right === undefined) continue;
      const word = ctx.text.slice(first.start, next.start);
      const inDictionary = j === i + 1 && first.baseForm !== '*';
      if (right === '用言' && !inDictionary) {
        const adverb = ADVERB_VARIANTS.get(word);
        if (adverb) propose(first.start, word, adverb, '動作や状態を表す語の前の仮名を確認してください。');
      }
      record(left + '/' + right, word, first.start, inDictionary);
    }
  }

  for (const entries of groups.values()) {
    if (entries.size < 2) continue;
    for (const [preferred, source] of entries) {
      // 短い断片や、一度しか現れない未登録語を正解と見なさない。
      if (preferred.length < 4 || (!source.inDictionary && (source.count < 2 || preferred.length < 5))) continue;
      for (const variant of typingVariants(preferred)) {
        const target = entries.get(variant);
        if (!target || target.count !== 1 || target.inDictionary) continue;
        propose(target.start, variant, preferred, '同じ文書で前後の語の使い方が似ています。仮名の順序や過不足を確認してください。');
      }
      // 清濁だけが違う別語もあるため、辞書語でも原稿内の複数の用例を求める。
      if (source.count < 2) continue;
      for (const variant of voicingVariants(preferred)) {
        const target = entries.get(variant);
        if (!target || target.count !== 1 || target.inDictionary) continue;
        propose(target.start, variant, preferred, '同じ文書の用例と比べて、濁点・半濁点を確認してください。');
      }
    }
  }

  // 辞書で誤字の箇所が別の語尾と結合する場合もある。既存の活用・文書内照合を優先する。
  const starts = new Map(tokens.map(token => [token.start, token]));
  if (tokens.length) {
    for (const { start, word, preferred } of katakanaSpellings(ctx, starts)) {
      propose(start, word, preferred, 'カタカナ語の文字の過不足や順序、大小を確認してください。');
    }
    for (let start = 0; start < ctx.text.length; start++) {
      if (diagnosed.has(start) || proposals.has(start)) continue;
      const suggestion = kanaSpellingAt(ctx.text, start, starts);
      if (!suggestion) continue;
      if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
      propose(start, suggestion.input, suggestion.word, '仮名や送り仮名の過不足・順序・表記を確認してください。', suggestion.alternative);
      start += suggestion.input.length - 1;
    }
  }

  const result: ProofreadingDiagnostic[] = [];
  for (const [start, candidate] of proposals) {
    if (!candidate) continue;
    result.push({
      code: 'kana-usage', severity: DiagnosticSeverity.Information,
      message: candidate.reason,
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(start + candidate.word.length) },
      suggestions: candidate.alternative ? [candidate.preferred, candidate.alternative] : [candidate.preferred],
    });
  }
  return result;
}
