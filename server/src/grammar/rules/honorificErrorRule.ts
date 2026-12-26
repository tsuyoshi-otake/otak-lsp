/**
 * HonorificErrorRule
 * 敬語の誤用を検出する
 * Feature: remaining-grammar-rules
 * 要件: 5.1, 5.2, 5.3
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { detectHonorificCompositions } from './honorificComposition';
import { detectHonorificDirectionPatterns, humbleAction } from './honorificDirectionPatterns';
import { isTypoInsideBracket, typoBracketRanges } from './typoBracketScope';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  HonorificError
} from '../../../../shared/src/advancedTypes';

// 「お／ご〜になる」として使う語幹。接頭辞だけを条件にすると「ご病気になる」も含まれる。
const NARU_HONORIFIC_STEMS = [
  'ご覧', 'お見え', 'お越し', 'おいで', 'お帰り', 'お戻り', 'お召し上がり',
  'お読み', 'お書き', 'お聞き', 'お入り', 'お出かけ', 'お待ち', 'お休み',
  'お尋ね', 'おたずね', 'お訊き', 'お見せ', 'お伝え', 'お教え', 'お貸し', 'お借り', 'ご紹介',
  'お立ち', 'お座り', 'お掛け', 'おかけ', 'お乗り', 'お降り', 'お使い', 'お選び', 'お会い',
  'お受け取り', 'お申し込み', 'お話し', 'お答え', 'お呼び', 'お集まり', 'お買い', 'お持ち',
  'お決め', 'お考え', 'お渡し', 'お付け', 'お出し', 'お受け', 'お取り', 'お泊まり', 'ご出発',
  'ご利用', 'ご確認', 'ご説明', 'ご記入', 'ご案内', 'ご予約', 'ご参加', 'ご出席', 'ご相談', 'ご連絡'
];
const NARU_HONORIFIC_STEM_ALTERNATIVES = NARU_HONORIFIC_STEMS.join('|');
const NARU_HONORIFIC_STEM_AT_END = new RegExp(`(?:${NARU_HONORIFIC_STEM_ALTERNATIVES})$`, 'u');
const MAX_NARU_HONORIFIC_STEM_LENGTH = Math.max(...NARU_HONORIFIC_STEMS.map(stem => stem.length));
const DOUBLE_HONORIFIC = new RegExp(`(おっしゃ|いらっしゃ|なさ|くださ|召し上が|召しあが|お目にかか|(?:${NARU_HONORIFIC_STEM_ALTERNATIVES})にな)られ`, 'gu');

/** 「研究室にお戻りになる」の後ろの「に」のように、尊敬語の一部かどうかを判定する。 */
export function isHonorificNaruParticle(particle: Token, next: Token | undefined, text: string): boolean {
  return honorificNaruStem(particle, next, text) !== undefined;
}

/** 形態素の分割にかかわらず、隣接する「お／ご〜になる」の語幹を取得する。 */
export function honorificNaruStem(particle: Token | undefined, verb: Token | undefined, text: string, textStart = 0): string | undefined {
  if (particle?.surface !== 'に' || particle.pos !== '助詞' || verb?.start !== particle.end ||
      verb.pos !== '動詞' || verb.baseForm !== 'なる') return undefined;

  const offset = particle.start - textStart;
  return NARU_HONORIFIC_STEM_AT_END.exec(text.slice(Math.max(0, offset - MAX_NARU_HONORIFIC_STEM_LENGTH), offset))?.[0];
}

interface Inflection {
  suffix: RegExp;
  ending: string;
  preserveSuffix?: boolean;
  ossharuEnding?: string;
}

// 「られ」の直後で活用を判定する。「たい」「たがる」は過去形の「た」より先に照合する。
const INFLECTIONS: Inflection[] = [
  { suffix: /ます|ました|まして|ましょう|ません|ませ/y, ending: 'り', preserveSuffix: true, ossharuEnding: 'い' },
  { suffix: /た(?:い|く|が|けれ|かっ|さ)|ながら|つつ|そう|やす|にく|づら|すぎ|(?=[、，,])/y, ending: 'り', preserveSuffix: true },
  { suffix: /な(?:い|く|けれ|かっ)|ず|ぬ/y, ending: 'ら', preserveSuffix: true },
  { suffix: /[たて]/y, ending: 'っ', preserveSuffix: true },
  { suffix: /る|れば/y, ending: '', preserveSuffix: true },
  { suffix: /よう/y, ending: 'ろう' }
];

const FIRST_PERSON = new Set(['私', 'わたし', 'わたくし', '僕', 'ぼく', '私ども']);
const VISIT_HONORIFICS = new Set(['お越し', 'お見え', 'おいで']);
const RECIPIENT_HONORIFICS = new Set(['お聞き', 'お会い', 'お話し', 'お答え', 'ご説明', 'ご案内', 'ご相談', 'ご連絡']);
const PERSONAL_ACTIONS = new Set(['お書き', 'お読み', 'お選び', 'お使い', 'お買い', 'お決め', 'お考え']);
const REQUEST_AUXILIARIES = new Set(['いただく', '頂く', 'もらう', '貰う', 'くださる', '下さる', 'ほしい', '欲しい']);
const HUMBLE_FORMS = new Map([
  ['なる', { visit: '伺う', suru: 'する', ending: /(?:)/y }],
  ['なり', { visit: '伺い', suru: 'し', ending: /ませんでした|ましょう|ません|まして|ました|ます|たい/y }],
  ['なっ', { visit: '伺っ', suru: 'し', ending: /[たて]/y }],
  ['なら', { visit: '伺わ', suru: 'し', ending: /な(?:かった|く|ければ|い)|ず|ぬ/y }],
  ['なれ', { visit: '伺え', suru: 'すれ', ending: /ば/y }],
  ['なろ', { visit: '伺お', suru: 'しよ', ending: /う/y }]
]);

/**
 * 敬語誤用検出ルール
 */
export class HonorificErrorRule implements AdvancedGrammarRule {
  name = 'honorific-error';
  description = '敬語の誤用（二重敬語など）を検出します';

  /**
   * テキストから敬語の誤用を検出
   * @param text テキスト
   * @returns 検出された敬語エラーのリスト
   */
  detectHonorificErrors(text: string): HonorificError[] {
    const results: HonorificError[] = [];

    for (const match of text.matchAll(DOUBLE_HONORIFIC)) {
      const [expressionStart, stem] = match;
      const start = match.index!;
      const suffixStart = start + expressionStart.length;
      for (const { suffix, ending, preserveSuffix, ossharuEnding } of INFLECTIONS) {
        suffix.lastIndex = suffixStart;
        const matchedSuffix = suffix.exec(text)?.[0];
        if (matchedSuffix === undefined) continue;

        const specialHonorific = /^(?:おっしゃ|いらっしゃ|なさ|くださ)$/u.test(stem);
        const inflectedEnding = specialHonorific ? ossharuEnding ?? ending : ending;
        const end = suffixStart + matchedSuffix.length;
        results.push({
          expression: text.slice(start, end),
          errorType: 'double-honorific',
          correction: stem + inflectedEnding + (preserveSuffix ? matchedSuffix : ''),
          range: {
            start: { line: 0, character: start },
            end: { line: 0, character: end }
          }
        });
        break;
      }
    }

    return results;
  }

  private detectHonorificDirection(tokens: Token[], text: string): HonorificError[] {
    const results: HonorificError[] = [];
    let firstPersonSubject = false;

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const previous = tokens[index - 1];
      // 別の節や引用に主語を持ち越さない。除外範囲を挟む場合も同じ扱いにする。
      // 「私が来週、先生に〜」のように時を示す名詞の直後の読点では主語を保つ。
      const timeComma = token.posDetail1 === '読点' && previous?.pos === '名詞' && previous.posDetail1 === '副詞可能';
      if ((token.pos === '記号' && !timeComma) || (previous && previous.end !== token.start)) firstPersonSubject = false;
      if (token.pos === '助詞' && (token.surface === 'は' || token.surface === 'が' || token.surface === 'も') &&
          previous?.pos === '名詞' && previous.end === token.start) {
        const root = tokens[index - 2];
        firstPersonSubject = FIRST_PERSON.has(previous.surface) ||
          (/^(?:ども|たち)$/u.test(previous.surface) && root?.end === previous.start && FIRST_PERSON.has(root.surface));
      }
      if (token.pos !== '動詞') continue;

      // 「お／聞き／に／なる」と分かれる場合も、一つの述語として主語に結び付ける。
      const next = tokens[index + 1];
      const afterNext = tokens[index + 2];
      if (firstPersonSubject && token.end === next?.start && honorificNaruStem(next, afterNext, text)) continue;
      if (firstPersonSubject && token.baseForm === 'なる') {
        const stem = honorificNaruStem(previous, token, text);
        const error = stem && this.correctFirstPersonHonorific(stem, token, next, afterNext, text);
        if (error) results.push(error);
      }
      firstPersonSubject = false;
    }

    return results;
  }

  private correctFirstPersonHonorific(stem: string, verb: Token, next: Token | undefined, afterNext: Token | undefined,
    text: string): HonorificError | undefined {
    const form = HUMBLE_FORMS.get(verb.surface);
    const visit = VISIT_HONORIFICS.has(stem);
    const personal = verb.surface === 'なり' && PERSONAL_ACTIONS.has(stem);
    if ((!visit && !personal && !RECIPIENT_HONORIFICS.has(stem)) || !form || (verb.surface === 'なる' && next?.pos === '名詞')) return undefined;

    form.ending.lastIndex = verb.end;
    const ending = form.ending.exec(text)?.[0];
    if (ending === undefined) return undefined;
    // 「お越しになっていただく」では訪問するのは相手なので、この候補は出さない。
    if (ending === 'て' && afterNext && REQUEST_AUXILIARIES.has(afterNext.baseForm)) return undefined;

    const start = verb.start - stem.length - 'に'.length;
    const end = verb.end + ending.length;
    if (/^(?:と(?:[答思尋言聞]|いう)|って|か(?:[？?。]|と|$))/u.test(text.slice(end, end + 4))) return undefined;
    // 自分だけの動作は普通の連用形に戻す。面会相手が明示された丁寧な申し出には専用の謙譲語を使う。
    const meeting = stem === 'お会い' && verb.surface === 'なり' && text[start - 1] === 'に';
    const specific = verb.surface === 'なり' ? humbleAction(stem, text.slice(Math.max(0, start - 50), start)) : undefined;
    const base = specific ?? (personal ? stem.slice(1) : meeting ? 'お目にかかり' : visit ? form.visit : stem + form.suru);
    return {
      expression: text.slice(start, end),
      errorType: personal || meeting || specific ? 'inconsistent' : 'misuse',
      correction: base + ending,
      range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
    };
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const text = context.documentText;
    const brackets = typoBracketRanges(context);
    const scopedTokens = brackets.length === 0 ? tokens : tokens.filter(token => !isTypoInsideBracket(token.start, brackets));
    const errors = [
      ...this.detectHonorificErrors(text),
      ...this.detectHonorificDirection(scopedTokens, text),
      ...detectHonorificDirectionPatterns(text),
      ...detectHonorificCompositions(scopedTokens, text)
    ];

    const diagnosed = new Set<number>();
    for (const error of errors) {
      const { start, end } = error.range;
      if (isTypoInsideBracket(start.character, brackets)) continue;
      let overlaps = false;
      for (let position = start.character; position < end.character; position++) {
        if (diagnosed.has(position)) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      for (let position = start.character; position < end.character; position++) diagnosed.add(position);
      const message = error.errorType === 'double-honorific'
        ? `二重敬語「${error.expression}」が検出されました。「${error.correction}」が正しい形式です。`
        : `「${error.expression}」は動作主や相手との関係に合うか確認してください。文脈に応じて「${error.correction}」と表現できます。`;

      diagnostics.push(new AdvancedDiagnostic({
        range: error.range,
        message,
        code: 'honorific-error',
        ruleName: this.name,
        severity: error.errorType === 'inconsistent' ? DiagnosticSeverity.Information : undefined,
        suggestions: [error.correction]
      }));
    }

    return diagnostics;
  }

  /**
   * ルールが有効かどうかを確認
   * @param config 設定
   * @returns 有効な場合true
   */
  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableHonorificError;
  }
}
