/**
 * AdverbAgreementRule
 * 副詞の呼応の誤りを検出する
 * Feature: remaining-grammar-rules
 * 要件: 6.1, 6.2, 6.3
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  AdverbAgreementError,
  Sentence
} from '../../../../shared/src/advancedTypes';
import { isEmpty } from '../../utils/arrayUtils';
import { buildMaskedTextByMaskRanges, normalizeRanges } from '../../utils/rangeSweep';
import { honorificNaruStem } from './honorificErrorRule';
import { verbContinuative } from './honorificInflection';
import { isTypoInsideBracket, typoBracketRanges } from './typoBracketScope';

/**
 * 副詞と呼応する文末表現のルール
 */
interface AdverbAgreementPattern {
  adverb: string;
  requiredEndings: string[];
  forbiddenEndings: string[];
  correctExample: string;
}

const DECISIVE = '決して';
const ADVERB_AGREEMENT_RULES: AdverbAgreementPattern[] = [
  {
    adverb: DECISIVE,
    requiredEndings: ['ない', 'ません', 'なかった', 'ませんでした'],
    forbiddenEndings: ['ます'],
    correctExample: '文末の「ます」を「ません」に変更する'
  },
  {
    adverb: '全く',
    requiredEndings: ['ない', 'ません', 'なかった', 'ませんでした'],
    forbiddenEndings: ['ます'],
    correctExample: '全く分かりません'
  },
  {
    adverb: '必ずしも',
    requiredEndings: ['ない', 'ません', 'とは限らない', 'わけではない'],
    forbiddenEndings: ['ます', 'です'],
    correctExample: '必ずしも正しいとは限らない'
  },
  {
    adverb: 'たぶん',
    requiredEndings: ['だろう', 'でしょう', 'かもしれない', 'と思う'],
    forbiddenEndings: ['ません'],
    correctExample: 'たぶん行くでしょう'
  },
  {
    adverb: 'おそらく',
    requiredEndings: ['だろう', 'でしょう', 'かもしれない', 'と思われる'],
    forbiddenEndings: ['ません'],
    correctExample: 'おそらく正しいでしょう'
  },
  {
    adverb: 'もし',
    requiredEndings: ['なら', 'たら', 'ば', 'と'],
    forbiddenEndings: ['ない'],
    correctExample: 'もし晴れたら行きます'
  }
];

const RARELY = new Set(['めったに', '滅多に']);
const STRICT_NEGATION = new Set([...RARELY, 'しか', 'ちっとも', '皆目', '一向に', '少しも']);
const DEGREE = new Set(['どんなに', 'どれほど', 'いくら', 'たとえ', '例え', 'よしんば']);
const CONDITIONAL = new Set(['万一', '万が一', '仮に']);
const NEGATIVE_ADVERBS = new Set([...STRICT_NEGATION, 'ろくに', '碌に', '到底', 'なかなか', 'ほとんど',
  'まったく', 'さっぱり', 'まるで', 'よほどのことがない限り', 'びくとも', '毛頭', '断じて',
  'みじんも', '微塵も', 'たりとも', 'とても', '露ほども', 'つゆほども', 'ついぞ', 'さらさら', '一切']);
const MODAL_CUES = new Set(['ぜひとも', 'まさか', 'いったい', '今にも', 'あいにく', 'もしかすると', 'もしかしたら']);
const CONTEXTUAL_CUES = new Set(['とても', '一切', 'さらさら', 'あいにく', 'ぜひとも', '今にも']);
const CONTEXTUAL_NEGATION = new Map([
  ['なかなか', /湿|乾|決ま|治|終|進|寝|覚え|見つか|動|解け|開/u],
  ['ほとんど', /見かけ|出会|現れ|来|売れ|利用/u],
  ['まったく', /気づ|気付|知|理解|分か|わか|思い出|覚え/u],
  ['さっぱり', /分か|わか|覚え|思い出|理解/u],
  ['まるで', /覚え|思い出|分か|わか|理解/u],
  ['よほどのことがない限り', /迷|遅れ|失敗|間違|壊れ|中止|故障/u]
]);
const REQUEST_INTRODUCTIONS = new Set(['どうぞ', 'どうか', 'よろしければ']);
const STATE_PREDICATES = new Set(['ある', 'いる', 'おる', 'なる', 'できる', '見える', '聞こえる', '分かる', 'わかる', '治る', '直る', '助かる']);
const NEGATION = new Set(['ない', 'ん', 'ぬ', 'ず']);
const POLITE_NEGATIVE = new Map([['ます', 'ません'], ['ました', 'ませんでした']]);
const GODAN_NEGATIVE = new Map([
  ['う', 'わ'], ['く', 'か'], ['ぐ', 'が'], ['す', 'さ'], ['つ', 'た'],
  ['ぬ', 'な'], ['ぶ', 'ば'], ['む', 'ま'], ['る', 'ら']
]);

function agreementError(adverb: string, expectedEnding: string, actualEnding: string,
  start: number, end: number, suggestion: string): AdverbAgreementError {
  return {
    adverb, expectedEnding, actualEnding, suggestion,
    range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
  };
}

function concessiveEnding(conditional: Token, stem: Token): { start: number; suggestion: string } | undefined {
  if (stem.end !== conditional.start || conditional.conjugation !== '特殊・タ' ||
      (conditional.surface !== 'たら' && conditional.surface !== 'だら')) return undefined;

  if (stem.surface === 'だっ' && stem.conjugation === '特殊・ダ') return { start: stem.start, suggestion: 'でも' };
  if ((stem.pos === '形容詞' || stem.conjugation === '特殊・ナイ') && stem.surface.endsWith('かっ')) {
    return { start: stem.start, suggestion: stem.surface.slice(0, -2) + 'くても' };
  }
  if (stem.pos === '動詞') return { start: conditional.start, suggestion: conditional.surface === 'たら' ? 'ても' : 'でも' };
  return undefined;
}

function plainNegative(verb: Token, past: boolean): string | undefined {
  const suffix = past ? 'なかった' : 'ない';
  const word = verb.baseForm;
  if (word === 'ある' || word === '有る' || word === '在る') return suffix;
  if (verb.conjugation.startsWith('一段') && word.endsWith('る')) return word.slice(0, -1) + suffix;
  if (verb.conjugation.startsWith('サ変') && word.endsWith('する')) return word.slice(0, -2) + 'し' + suffix;
  if (verb.conjugation.startsWith('カ変') && word === '来る') return '来' + suffix;
  if (verb.conjugation.startsWith('カ変') && word === 'くる') return 'こ' + suffix;
  const ending = GODAN_NEGATIVE.get(word.slice(-1));
  return ending !== undefined && verb.conjugation.startsWith('五段') ? word.slice(0, -1) + ending + suffix : undefined;
}

function rarelyEnding(token: Token, previous: Token | undefined, next: Token | undefined):
  { start: number; end: number; replacement: string } | undefined {
  if (token.conjugation === '特殊・マス') {
    const past = token.surface === 'まし' && next?.surface === 'た' &&
      next.conjugation === '特殊・タ' && token.end === next.start;
    const replacement = POLITE_NEGATIVE.get(past ? 'ました' : token.surface);
    return replacement ? { start: token.start, end: past ? next.end : token.end, replacement } : undefined;
  }
  const past = token.conjugation === '特殊・タ' && (token.surface === 'た' || token.surface === 'だ') &&
    previous?.end === token.start;
  const verb = past ? previous : token;
  if (verb.pos !== '動詞' || (!past && verb.conjugationForm !== '基本形')) return undefined;
  const replacement = plainNegative(verb, past);
  return replacement ? { start: verb.start, end: token.end, replacement } : undefined;
}

function teForm(verb: Token): string | undefined {
  const word = verb.baseForm;
  if (verb.pos !== '動詞' || verb.conjugationForm !== '基本形') return undefined;
  if (verb.conjugation.startsWith('一段') && word.endsWith('る')) return word.slice(0, -1) + 'て';
  if (verb.conjugation.startsWith('サ変') && word.endsWith('する')) return word.slice(0, -2) + 'して';
  if (verb.conjugation.startsWith('カ変') && word === '来る') return '来て';
  if (verb.conjugation.startsWith('カ変') && word === 'くる') return 'きて';
  if (!verb.conjugation.startsWith('五段')) return undefined;
  if (verb.conjugation.includes('促音便') && word.endsWith('く')) return word.slice(0, -1) + 'って';
  const last = word.slice(-1);
  const ending = /[うつる]/u.test(last) ? 'って' : /[ぬぶむ]/u.test(last) ? 'んで' :
    last === 'く' ? 'いて' : last === 'ぐ' ? 'いで' : last === 'す' ? 'して' : undefined;
  return ending && word.slice(0, -1) + ending;
}

function clauseEnding(adverb: string, token: Token, previous: Token | undefined, next: Token | undefined,
  stem: Token | undefined, nominal: Token | undefined): { start: number; end: number; replacement: string } | undefined {
  if (!previous || previous.end !== token.start || !next || next.start !== token.end) return undefined;
  const causal = token.surface === 'ので' || token.surface === 'ため' || (token.surface === 'から' && token.posDetail1 === '接続助詞');
  // 読点のない譲歩節も扱う。「からといって」「からこそ」のような後続部は保つ。
  const continuingClause = next.isNoun() || next.isVerb() || next.isAdverb() || next.pos === '連体詞' || next.pos === '接頭詞';
  if (next.posDetail1 !== '読点' && !(DEGREE.has(adverb) && continuingClause && /^(?:ので|のに|から)$/u.test(token.surface))) return;
  if (DEGREE.has(adverb) && token.surface === 'のに' && previous.pos === '形容詞' && previous.conjugationForm === '基本形') {
    const stem = previous.surface === 'いい' ? 'よ' : previous.surface.slice(0, -1);
    return { start: previous.start, end: token.end, replacement: stem + 'くても' };
  }
  if (causal && previous.conjugation === '特殊・タ' && /^[ただ]$/u.test(previous.surface) && stem?.end === previous.start) {
    if (CONDITIONAL.has(adverb)) return { start: previous.start, end: token.end, replacement: previous.surface + 'ら' };
    // この「いくら」が金額を表すときは程度の譲歩として扱わない。
    if (adverb === 'いくら' && /払|かか|買|売|稼|足り|掛か/u.test(stem.baseForm)) return undefined;
    if (stem.baseForm === 'ない' && stem.surface.endsWith('かっ')) {
      return { start: stem.start, end: token.end, replacement: stem.surface.slice(0, -2) + 'くても' };
    }
    if (stem.pos !== '動詞') return undefined;
    const te = previous.surface === 'た' ? 'て' : 'で';
    const continuing = /^(?:晴れる|凍る|積もる)$/u.test(stem.baseForm) || (stem.baseForm === 'する' &&
      nominal?.end === stem.start && /^(?:渋滞|混雑|停電)$/u.test(nominal.surface));
    return { start: previous.start, end: token.end, replacement: te + (continuing ? 'いても' : 'も') };
  }
  if (CONDITIONAL.has(adverb)) return undefined;
  if ((token.surface === 'が' || causal) && token.posDetail1 === '接続助詞') {
    const te = teForm(previous);
    if (te) return { start: previous.start, end: token.end, replacement: te + 'も' };
  }
  const conditional = concessiveEnding(token, previous);
  return conditional && { start: conditional.start, end: token.end, replacement: conditional.suggestion };
}

function affirmativeRequest(tokens: Token[], index: number): { start: number; end: number; replacement: string } | undefined {
  const request = tokens[index];
  const connective = tokens[index - 1];
  const verb = tokens[index - 2];
  if (request.pos !== '動詞' || request.posDetail1 !== '非自立' || request.conjugationForm !== '命令ｉ' ||
      (request.surface !== 'ください' && request.surface !== '下さい') ||
      connective?.end !== request.start || connective.posDetail1 !== '接続助詞' ||
      (connective.surface !== 'て' && connective.surface !== 'で') ||
      verb?.pos !== '動詞' || verb.end !== connective.start) return undefined;

  const goal = tokens[index - 4];
  const particle = tokens[index - 3];
  if (verb.baseForm === 'する' && particle?.surface === 'に' && particle.end === verb.start &&
      goal?.surface === 'よう' && goal.pos === '名詞' && goal.end === particle.start) {
    // 「連絡するようにしてください」は目的の動詞を否定し、依頼表現を保つ。
    const target = tokens[index - 5];
    if (target?.pos !== '動詞' || target.conjugationForm !== '基本形' || target.end !== goal.start) return undefined;
    const replacement = plainNegative(target, false);
    return replacement ? { start: target.start, end: target.end, replacement } : undefined;
  }

  const negative = plainNegative(verb, false);
  return negative ? { start: verb.start, end: request.end, replacement: negative + 'で' + request.surface } : undefined;
}

function requestIntroduction(token: Token, previous: Token | undefined, beforePrevious: Token | undefined): string | undefined {
  if (token.isAdverb() && REQUEST_INTRODUCTIONS.has(token.surface)) return token.surface;
  // 読点の前では「どう／か」に分かれる。間接疑問の「行くかどうか」と区別する。
  if (token.surface === 'か' && token.pos === '助詞' && previous?.surface === 'どう' &&
      previous.isAdverb() && previous.end === token.start &&
      (!beforePrevious || beforePrevious.posDetail1 === '読点')) return 'どうか';
  if (token.surface === 'ば' && token.posDetail1 === '接続助詞' && previous?.end === token.start &&
      previous.pos === '形容詞' && previous.baseForm === 'よろしい') return 'よろしければ';
  return undefined;
}

function honorificRequest(sentence: Sentence, verb: Token, previous: Token | undefined, next: Token | undefined):
  { start: number; end: number; replacement: string } | undefined {
  const stem = honorificNaruStem(previous, verb, sentence.text, sentence.start);
  // 「お見えになる」は「お見えください」という依頼形にできない。
  if (!stem || stem === 'お見え') return undefined;

  const polite = verb.surface === 'なり' && next?.surface === 'ます' && next.pos === '助動詞' && next.start === verb.end;
  if (!(verb.surface === 'なる' || polite)) return undefined;
  const end = polite ? next.end : verb.end;
  if (!/^[。！!\s]*$/u.test(sentence.text.slice(end - sentence.start))) return undefined;

  return { start: verb.start - 'に'.length - stem.length, end, replacement: stem + 'ください' };
}

function scopedCue(sentence: Sentence, tokens: Token[], index: number): string | undefined {
  const token = tokens[index];
  // 限定の係助詞だけを対象にする。名詞の「しか」や「もしかすると」は除く。
  if (token.surface === 'しか' && token.posDetail1 === '係助詞' && tokens[index - 1]?.end === token.start &&
      (tokens[index - 1].isNoun() || /^(?:に|で|へ|まで|から)$/u.test(tokens[index - 1].surface) ||
        tokens[index - 1].isVerb() && tokens[index - 1].conjugationForm === '基本形' && tokens[index + 1]?.baseForm === 'ある') &&
      (tokens[index + 1]?.isVerb() || tokens[index + 1]?.posDetail1 === 'サ変接続')) return 'しか';
  const end = token.end - sentence.start;
  const tail = sentence.text.slice(Math.max(0, end - 11), end);
  const suffix = tail.match(/(?:びくとも|[み微]じんも|微塵も|(?:露|つゆ)ほども|もしかすると|もしかしたら|万が一)$/u)?.[0];
  if (suffix) return suffix;
  if (tail.endsWith('たりとも') && tokens.slice(Math.max(0, index - 5), index).some(part =>
    part.pos === '名詞' && (part.posDetail1 === '数' || /^[\d０-９一二三四五六七八九十百]+つ$/u.test(part.surface)))) return 'たりとも';
  return (token.isAdverb() || token.posDetail1 === '副詞可能') &&
    (NEGATIVE_ADVERBS.has(token.surface) || MODAL_CUES.has(token.surface) || CONDITIONAL.has(token.surface)) ? token.surface : undefined;
}

function modalEnding(adverb: string, sentence: Sentence, index: number, cueStart: number): AdverbAgreementError | undefined {
  const { tokens, text, start } = sentence;
  const token = tokens[index];
  const previous = tokens[index - 1];
  const next = tokens[index + 1];
  if (token.pos !== '助動詞') return undefined;
  const end = token.end - start;
  const after = text.slice(end);
  const before = text.slice(cueStart - start, end);
  const terminal = /^[。！!\s]*$/u.test(after);

  if (adverb === 'あいにく' && token.surface === 'ます' && token.conjugation === '特殊・マス' &&
      next?.surface === 'ので' && token.end === next.start && /空い|空き|残っ|残り|余っ|余り|足り|使え|開い/u.test(before) &&
      /できません|できない|致しかね|いたしかね|お断り|不能/u.test(after)) {
    return agreementError(adverb, '不都合な事情', token.surface, token.start, token.end, 'ません');
  }
  if (!terminal) return undefined;
  if (adverb === 'まさか' && previous?.surface === 'はず' && token.surface === 'です' && previous.end === token.start) {
    return agreementError(adverb, 'はずがありません', 'はずです', previous.start, token.end, 'はずがありません');
  }
  if (adverb === 'いったい' && /何[時日人件分円種類]?|いつ|どこ|どれ|どう|なぜ|誰/u.test(before.slice(adverb.length)) &&
      token.pos === '助動詞' && /^(?:ます|です)$/u.test(token.surface)) {
    return agreementError(adverb, 'ますか、ですか', token.surface, token.start, token.end, token.surface + 'か');
  }
  if (/^もしか/u.test(adverb) && token.surface === 'う' && before.endsWith('ことにしましょう')) {
    const suffix = 'ことにしましょう';
    return agreementError(adverb, 'かもしれません', suffix, token.end - suffix.length, token.end, 'かもしれません');
  }
  if (token.conjugation !== '特殊・タ' || !/^[ただ]$/u.test(token.surface) || previous?.end !== token.start || previous.pos !== '動詞') return undefined;
  if (adverb === '今にも') {
    const stem = verbContinuative(previous);
    return stem ? agreementError(adverb, 'そうだ', previous.surface + token.surface, previous.start, token.end, stem + 'そうだ') : undefined;
  }
  if (adverb === 'ぜひとも' && /次(?:の|回)|今度|今後|来[週月年]|明日|翌[週月年日]/u.test(text.slice(0, cueStart - start))) {
    const stem = verbContinuative(previous);
    return stem ? agreementError(adverb, 'たい', previous.surface + token.surface, previous.start, token.end, stem + 'たい') : undefined;
  }
  return undefined;
}

/**
 * 副詞呼応エラー検出ルール
 */
export class AdverbAgreementRule implements AdvancedGrammarRule {
  name = 'adverb-agreement';
  description = '副詞と述語の呼応の誤りを検出します';

  /**
   * 文から副詞呼応エラーを検出
   * @param sentence 文
   * @returns 検出された副詞呼応エラーのリスト
   */
  detectAdverbAgreementErrors(sentence: Sentence): AdverbAgreementError[] {
    const results: AdverbAgreementError[] = [];

    const trimmed = sentence.text.trim();
    if (!trimmed) {
      return results;
    }

    // 文末記号を除外して文末表現を判定
    const sentenceWithoutPunctuation = trimmed.replace(/[。！？!?]$/, '');

    for (const rule of ADVERB_AGREEMENT_RULES) {
      const adverbTokens = sentence.tokens.filter((token) =>
        token.surface === rule.adverb && token.isAdverb()
      );
      if (isEmpty(adverbTokens)) {
        continue;
      }

      // 禁止されている文末表現をチェック
      for (const forbidden of rule.forbiddenEndings) {
        if (sentenceWithoutPunctuation.endsWith(forbidden)) {
          const adverbToken = adverbTokens[adverbTokens.length - 1];
          // 「必ずしも十分とは言えない状況です」の呼応は、連体節の中で完結する。
          // 前の節の否定や「ない」を含む別の単語は数えない。
          if (rule.requiredEndings.includes('ない') && sentence.tokens.some(token =>
            token.start >= adverbToken.end && (token.pos === '助動詞' || token.pos === '形容詞') &&
            NEGATION.has(token.baseForm))) break;
          results.push({
            adverb: rule.adverb,
            expectedEnding: rule.requiredEndings.join('、'),
            actualEnding: forbidden,
            range: {
              start: { line: 0, character: adverbToken.start },
              end: { line: 0, character: adverbToken.end }
            },
            suggestion: rule.correctExample
          });
          break;
        }
      }
    }

    return results.concat(this.detectLocalAgreementErrors(sentence));
  }

  private detectLocalAgreementErrors(sentence: Sentence): AdverbAgreementError[] {
    const errors: AdverbAgreementError[] = [];
    const { tokens } = sentence;
    let adverb: string | undefined;
    let adverbStart = 0;
    let requestHasComplement = false;
    // 程度を尋ねる疑問文などでは、条件形「たら」をそのまま使える。
    const question = /[？?]|(?:のか|でしょうか|だろうか|かどうか)|か[。！!\s]*$/u.test(sentence.text);

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const previous = tokens[index - 1];
      const next = tokens[index + 1];
      const openingComma = token.posDetail1 === '読点' && previous &&
        (requestIntroduction(previous, tokens[index - 2], tokens[index - 3]) || previous.surface === '到底' ||
          (adverb && (CONDITIONAL.has(adverb) || MODAL_CUES.has(adverb) || NEGATIVE_ADVERBS.has(adverb)) &&
            previous.end === adverbStart + adverb.length));
      if ((token.pos === '記号' && !openingComma) || (previous && previous.end !== token.start)) adverb = undefined;
      // 「しか～し得ない」「しか～できず」のような後続の別の節へ持ち越さない。
      if (adverb === 'しか' && !token.isVerb() && token.pos !== '助動詞' &&
          !(token.posDetail1 === 'サ変接続' && previous?.surface === 'しか' && next?.isVerb())) adverb = undefined;

      const surface = previous?.end === token.start && token.pos === '助詞'
        ? previous.surface + token.surface : token.surface;
      const exceptional = 'よほどのことがない限り';
      const relativeEnd = token.end - sentence.start;
      if (!question && (token.baseForm === '言える' || token.baseForm === '限る') && token.surface === token.baseForm &&
          /^(?:[。！？!]|と(?:[聞教思習言]|いう)|$)/u.test(sentence.text.slice(relativeEnd, relativeEnd + 3))) {
        const local = sentence.text.slice(Math.max(0, relativeEnd - token.surface.length - 40), relativeEnd - token.surface.length);
        const cue = /(?:必ずしも[^、。\s「」]{1,32}とは|(?:とは)?一概に)$/u.exec(local);
        const negative = plainNegative(token, false);
        if (cue && negative && (token.baseForm === '言える' || cue[0].endsWith('とは'))) {
          errors.push(agreementError(cue[0].startsWith('必ずしも') ? '必ずしも' : '一概に', negative, token.surface,
            token.start, token.end, negative));
        }
      }
      // 否定を要求するのは回数の「一度も」と経験の「たことがある」が同じ節にある場合。
      // 「一度も間違えなかったことがある」のように経験の内容が否定ならそのまま残す。
      if (!question && token.surface === 'ある' && token.isVerb() && /^(?:[。！!]|が[一-龠]|$)/u.test(sentence.text.slice(relativeEnd, relativeEnd + 2))) {
        const local = sentence.text.slice(Math.max(0, relativeEnd - 48), relativeEnd);
        const experience = /(一度も|一回も|一遍も)([^、。！？\s「」]{1,32})[ただ]ことがある$/u.exec(local);
        if (experience && !/ない|なかっ|ず|ぬ|ません|なく|無かっ/u.test(experience[2])) {
          // 「一度もらったことがある」の「も」は動詞の語頭。
          const end = token.end - experience[0].length + experience[1].length;
          let particle = index - 1;
          while (particle >= 0 && tokens[particle].end > end) particle--;
          if (tokens[particle]?.end === end && tokens[particle].surface === 'も' && tokens[particle].isParticle()) {
            errors.push(agreementError(experience[1], 'ない', token.surface, token.start, token.end, 'ない'));
          }
        }
      }
      const cue = scopedCue(sentence, tokens, index);
      // 数量と目的語が明示された肯定文では、述語を否定せず限定の助詞を直す方法もある。
      const past = tokens[index + 2];
      if (cue === 'しか' && !question && previous?.posDetail1 === '接尾' &&
          tokens[index - 2]?.posDetail1 === '数' && next?.isVerb() && next.end === past?.start &&
          past.conjugation === '特殊・タ' && /^[ただ]$/u.test(past.surface) &&
          /を[一二三四五六七八九十百千万0-9０-９]+[^\s。、]{1,3}しか$/u.test(sentence.text.slice(Math.max(0, relativeEnd - 16), relativeEnd)) &&
          /^(?:らしい|そうだ)?[。！!\s]*$/u.test(sentence.text.slice(past.end - sentence.start))) {
        errors.push(agreementError(cue, 'ない', 'しか', token.start, token.end, 'だけ'));
        adverb = undefined;
        continue;
      }
      if (token.surface === '限り' && sentence.text.slice(Math.max(0, relativeEnd - exceptional.length), relativeEnd) === exceptional) {
        adverb = exceptional;
        adverbStart = token.end - exceptional.length;
      } else if (cue) {
        adverb = cue;
        adverbStart = token.end - cue.length;
      } else if ((token.isAdverb() || token.pos === '助詞') && NEGATIVE_ADVERBS.has(surface)) {
        adverb = surface;
        adverbStart = token.end - surface.length;
      } else if (token.isAdverb() &&
          (token.surface === DECISIVE || DEGREE.has(token.surface) || /^(?:おそらく|たぶん|必ず)$/u.test(token.surface))) {
        adverb = token.surface;
        adverbStart = token.start;
      } else {
        const request = requestIntroduction(token, previous, tokens[index - 2]);
        if (request) {
          adverb = request;
          adverbStart = token.end - request.length;
          requestHasComplement = false;
        }
      }

      if (!adverb) continue;
      // 主題があり、比喩の連体形の直後で文が終わる場合だけ終止形を提案する。
      if (adverb === 'まるで' && !question && token.surface === 'な' && token.baseForm === 'だ' &&
          previous?.surface === 'よう' && tokens[index - 2]?.surface === 'の' && tokens[index - 3]?.isNoun() &&
          /[はが]$/u.test(sentence.text.slice(Math.max(0, adverbStart - sentence.start - 1), adverbStart - sentence.start)) &&
          /^。\s*$/u.test(sentence.text.slice(relativeEnd))) {
        errors.push(agreementError(adverb, 'ようだ', 'ような', previous.start, token.end, 'ようだ'));
        adverb = undefined;
        continue;
      }
      if (REQUEST_INTRODUCTIONS.has(adverb)) {
        // 他の人の行動を述べる文は、読み手への依頼と判断しない。
        if (token.pos === '助詞' && (token.surface === 'が' || token.surface === 'は') && previous?.pos === '名詞') {
          adverb = undefined;
          continue;
        }
        // 「資料を読む」「最後まで読む」のように、目的語または動作の到達点を手掛かりにする。
        if (token.pos === '助詞' && (token.surface === 'を' || token.surface === 'まで')) requestHasComplement = true;
        const respectfulStem = honorificNaruStem(previous, token, sentence.text, sentence.start);
        const plain = !respectfulStem && requestHasComplement && token.pos === '動詞' && token.posDetail1 === '自立' &&
          !STATE_PREDICATES.has(token.baseForm) && /^[。！!\s]*$/u.test(sentence.text.slice(relativeEnd)) ? teForm(token) : undefined;
        const ending = honorificRequest(sentence, token, previous, next) ??
          (plain ? { start: token.start, end: token.end, replacement: plain + 'ください' } : undefined);
        if (ending) {
          const expression = sentence.text.slice(ending.start - sentence.start, ending.end - sentence.start);
          errors.push(agreementError(adverb, 'お／ご〜ください', expression, ending.start, ending.end, ending.replacement));
          adverb = undefined;
        }
        continue;
      }
      if ((adverb === DECISIVE || NEGATIVE_ADVERBS.has(adverb)) && (token.pos === '助動詞' || token.pos === '形容詞') &&
          NEGATION.has(token.baseForm)) {
        adverb = undefined;
        continue;
      }

      if (adverb === DECISIVE) {
        const ending = affirmativeRequest(tokens, index);
        if (ending && /^(?:ね|よ)?[。！!\s]*$/u.test(sentence.text.slice(token.end - sentence.start))) {
          const expression = sentence.text.slice(ending.start - sentence.start, ending.end - sentence.start);
          errors.push(agreementError(adverb, 'ないでください、ないようにしてください', expression, ending.start, ending.end, ending.replacement));
          adverb = undefined;
        }
        // 丁寧な現在形は従来の文末チェックが担当する。
        if (adverb && !question && token.isVerb() && /^[。！!\s]*$/u.test(sentence.text.slice(relativeEnd))) {
          const negative = rarelyEnding(token, previous, next);
          if (negative) errors.push(agreementError(adverb, 'ない', token.surface, token.start, token.end, negative.replacement));
        }
        continue;
      }

      if (MODAL_CUES.has(adverb)) {
        if (adverb === '今にも' && token.surface === 'そう' && previous?.isVerb() && previous.end === token.start) {
          // 「今にも消えそうな光を見た」の「見た」にまで「今にも」を掛けない。
          adverb = undefined;
          continue;
        }
        const error = modalEnding(adverb, sentence, index, adverbStart);
        if (error) {
          errors.push(error);
          adverb = undefined;
        }
      } else if (NEGATIVE_ADVERBS.has(adverb)) {
        // 文末より前の述語には、後続する否定が掛かる可能性がある。
        const dependent = STRICT_NEGATION.has(adverb) && next?.start === token.end &&
          (/^(?:ので|そう)$/u.test(next.surface) || next.surface === 'と' && next.posDetail1 === '格助詞' ||
            next.posDetail1 === '一般' && /^(?:が|は|だ|です)$/u.test(tokens[index + 2]?.surface ?? ''));
        const ending = !question && (dependent || !next || next.pos === '記号' || token.surface === 'まし')
          ? rarelyEnding(token, previous, next) : undefined;
        if (ending && (dependent || /^[。！!\s]*$/u.test(sentence.text.slice(ending.end - sentence.start)))) {
          const expression = sentence.text.slice(ending.start - sentence.start, ending.end - sentence.start);
          const context = sentence.text.slice(adverbStart - sentence.start, ending.end - sentence.start);
          const evidence = CONTEXTUAL_NEGATION.get(adverb);
          const complement = context.slice(adverb.length);
          const leading = sentence.text.slice(Math.max(0, adverbStart - sentence.start - 24), adverbStart - sentence.start);
          const negativeContext = adverb === 'とても' ? /では|には|なんて/u.test(complement) :
            adverb === 'さらさら' ? /(?:つもり|意思|意図|気)(?:は|が|など)?$/u.test(leading) :
            adverb === '一切' ? /(?:以外|他|ほか)(?:は|を|には)$/u.test(leading) : true;
          if (negativeContext && (!evidence || (evidence.test(context) && !/よう(?:に|な)|みたい|ほど|毎|いつも|全員|大半|^の|^(?:よく|良く|とした)/u.test(complement)))) {
            errors.push(agreementError(adverb, 'ない、ません、ませんでした', expression, ending.start, ending.end, ending.replacement));
          }
          adverb = undefined;
        }
      } else if (CONDITIONAL.has(adverb) || (!question && DEGREE.has(adverb))) {
        if (token.surface === 'も' && (previous?.surface === 'て' || previous?.surface === 'で')) adverb = undefined;
        if (adverb) {
          const ending = clauseEnding(adverb, token, previous, next, tokens[index - 2], tokens[index - 3]);
          if (ending) {
            const expression = sentence.text.slice(ending.start - sentence.start, ending.end - sentence.start);
            errors.push(agreementError(adverb, CONDITIONAL.has(adverb) ? 'たら、なら' : 'ても、でも', expression,
              ending.start, ending.end, ending.replacement));
            adverb = undefined;
          }
        }
      } else if (adverb === '必ず' && token.surface === 'ん' && token.pos === '助動詞' &&
          previous?.surface === 'ませ' && previous.conjugation === '特殊・マス' && previous.end === token.start &&
          /た以上[、，,]/u.test(sentence.text.slice(0, adverbStart - sentence.start)) &&
          /^(?:必ず).*(?:責任を|約束を|最後まで)/u.test(sentence.text.slice(adverbStart - sentence.start, previous.start - sentence.start)) &&
          /^[。！!\s]*$/u.test(sentence.text.slice(relativeEnd))) {
        errors.push(agreementError(adverb, 'ます', 'ません', previous.start, token.end, 'ます'));
      } else if ((adverb === 'おそらく' || adverb === 'たぶん') && token.surface === 'う' &&
          previous?.surface === 'ましょ' && previous.conjugation === '特殊・マス' && previous.end === token.start &&
          /^[。！!\s]*$/u.test(sentence.text.slice(relativeEnd))) {
        const verb = tokens[index - 2];
        if (verb?.pos === '動詞' && verb.end === previous.start) {
          const action = tokens[index - 3]?.surface === 'に' && verb.baseForm === 'する' ? 'なる' : verb.baseForm;
          errors.push(agreementError(adverb, 'でしょう、だろう', sentence.text.slice(verb.start - sentence.start, relativeEnd),
            verb.start, token.end, action + 'でしょう'));
        }
      }
    }

    return errors;
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const brackets = typoBracketRanges(context);
    const mergedBrackets = normalizeRanges(brackets);

    for (const sentence of context.sentences) {
      let low = 0;
      let high = mergedBrackets.length;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (mergedBrackets[mid].end <= sentence.start) low = mid + 1;
        else high = mid;
      }
      const localRanges: Array<{ start: number; end: number }> = [];
      for (let i = low; i < mergedBrackets.length && mergedBrackets[i].start < sentence.end; i++) {
        const range = mergedBrackets[i];
        localRanges.push({ start: Math.max(0, range.start - sentence.start), end: Math.min(sentence.text.length, range.end - sentence.start) });
      }
      const scoped = localRanges.length === 0 ? sentence : new Sentence({
        text: buildMaskedTextByMaskRanges(sentence.text, localRanges),
        tokens: sentence.tokens.filter(token => !isTypoInsideBracket(token.start, brackets)),
        start: sentence.start,
        end: sentence.end,
      });
      const errors = this.detectAdverbAgreementErrors(scoped);

      for (const error of errors) {
        const location = DEGREE.has(error.adverb) || CONDITIONAL.has(error.adverb) || error.adverb === 'あいにく' ? '従属節の' :
          STRICT_NEGATION.has(error.adverb) || error.actualEnding === '言える' ? '述語の' : '現在の文末';
        const contextual = CONTEXTUAL_NEGATION.has(error.adverb) || CONTEXTUAL_CUES.has(error.adverb) || error.adverb === '必ず' || error.adverb === 'いくら';
        diagnostics.push(new AdvancedDiagnostic({
          range: error.range,
          message: error.adverb === 'しか' && error.suggestion === 'だけ'
            ? '「しか」は否定と呼応します。肯定形で数量を限定する場合は「だけ」を使えます。'
            : `${error.adverb === 'しか' ? '係助詞' : '副詞'}「${error.adverb}」は「${error.expectedEnding}」などと呼応します。${location}「${error.actualEnding}」との呼応を確認してください。`,
          code: 'adverb-agreement',
          ruleName: this.name,
          severity: contextual ? DiagnosticSeverity.Information : undefined,
          suggestions: [error.suggestion]
        }));
      }
    }

    return diagnostics;
  }

  /**
   * ルールが有効かどうかを確認
   * @param config 設定
   * @returns 有効な場合true
   */
  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableAdverbAgreement;
  }
}
