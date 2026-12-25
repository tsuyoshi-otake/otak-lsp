/**
 * Numeral Style Mix Rule
 * 数字表記混在バリデーター
 * Feature: remaining-grammar-rules
 * Task: 19. 数字表記混在バリデーターの実装
 * 要件: 17.1, 17.2, 17.3
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';
import { isEmpty } from '../../utils/arrayUtils';

/**
 * 漢数字からアラビア数字への変換マップ
 */
const KANJI_TO_ARABIC: Map<string, string> = new Map([
  ['〇', '0'], ['零', '0'],
  ['一', '1'], ['壱', '1'],
  ['二', '2'], ['弐', '2'],
  ['三', '3'], ['参', '3'],
  ['四', '4'],
  ['五', '5'],
  ['六', '6'],
  ['七', '7'],
  ['八', '8'],
  ['九', '9'],
  ['十', '10'],
  ['百', '100'],
  ['千', '1000'],
  ['万', '10000'],
  ['億', '100000000'],
]);

/**
 * 漢数字のパターン
 */
const KANJI_NUMERAL_PATTERN = /[〇零一壱二弐三参四五六七八九十百千万億]+/g;

/**
 * アラビア数字のパターン
 */
const ARABIC_NUMERAL_PATTERN = /[0-9０-９]+/g;
const ATTACHED_PLACE_VALUE = /^(?:[十百千][万億]?|[万億])$/;
const ANNEX_PREFIX = /(?:別表|様式|付表|附表|別紙)第?$/u;

function isAnnexNumber(text: string, start: number, end: number): boolean {
  return ANNEX_PREFIX.test(text.slice(Math.max(0, start - 3), start)) &&
    /^[（(][0-9０-９]+[）)]/u.test(text.slice(end, end + 10));
}

/** 単位が複合語の中で基準量を表す場合を、日付や独立した個数と区別する。 */
function isRateUnit(text: string, start: number, end: number): boolean {
  return text[start] === '一' && /[一-龯]/u.test(text[start - 1] ?? '') &&
    /^(?:日|週|月|年|時間|人|回|台|件)[一-龯]{1,8}(?:量|率|額|数|費|高|値|限度)/u.test(text.slice(end, end + 12));
}

/**
 * 数字表記混在バリデーター
 */
export class NumeralStyleMixRule implements AdvancedGrammarRule {
  name = 'numeral-style-mix';
  description = '漢数字とアラビア数字の混在を検出し、統一を提案します';

  /**
   * 漢数字かどうかを判定
   */
  isKanjiNumeral(char: string): boolean {
    return KANJI_TO_ARABIC.has(char);
  }

  /**
   * テキスト内の数字を検出
   */
  findNumerals(text: string, tokens: readonly Token[] = []): {
    kanji: Array<{ value: string; index: number }>;
    arabic: Array<{ value: string; index: number }>;
  } {
    const kanji: Array<{ value: string; index: number }> = [];
    const arabic: Array<{ value: string; index: number }> = [];
    const tokensByStart = new Map(tokens.map(token => [token.start, token]));

    // 漢数字の検出
    let match: RegExpExecArray | null;
    const kanjiPattern = new RegExp(KANJI_NUMERAL_PATTERN.source, 'g');
    while ((match = kanjiPattern.exec(text)) !== null) {
      // 「30万」「２億」「5百万」では、算用数字に続く位取りを独立した数字とみなさない。
      const preceding = text[match.index - 1] ?? '';
      if (/[0-9０-９]/.test(preceding) && ATTACHED_PLACE_VALUE.test(match[0])) continue;

      const token = tokensByStart.get(match.index);
      // 一文字は数詞として独立したトークンだけを対象にする。
      // 慣用表記、複合語の接頭辞、住所の丁目と「第」に続く序数は除外する。
      const next = match.index + match[0].length;
      if (preceding === '第' && /^[条項号編章節款目]/u.test(text[next] ?? '')) continue;
      if (isAnnexNumber(text, match.index, next)) continue;
      // 異なる階層を示す漢数字と枝番号は、それぞれの表記を維持する。
      if (/^の[0-9０-９]+(?:の|[をがはにでと、。）」]|$)/u.test(text.slice(next, next + 12)) &&
          (!preceding || /[第、。\s（「]/u.test(preceding))) continue;
      const fixedExpression = (match[0] === '一' && ['人', 'つ', '度'].includes(text[next])) ||
        (match[0] === '二' && (text.startsWith('重', next) || text.startsWith('点リーダ', next))) ||
        text.startsWith('丁目', next) || isRateUnit(text, match.index, next);
      const singleNumber = match[0].length === 1 && token?.surface === match[0] &&
        token.pos === '名詞' && token.posDetail1 === '数' && text[match.index - 1] !== '第' &&
        !fixedExpression;
      if (match[0].length >= 2 || singleNumber) {
        kanji.push({ value: match[0], index: match.index });
      }
    }

    // アラビア数字の検出
    const arabicPattern = new RegExp(ARABIC_NUMERAL_PATTERN.source, 'g');
    while ((match = arabicPattern.exec(text)) !== null) {
      const before = text.slice(Math.max(0, match.index - 5), match.index);
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 2);
      // 項の先頭の番号と、イ（１）のような細目の参照は本文の数量とは独立している。
      if ((!before || /[\r\n]$/u.test(before)) && after.startsWith('　')) continue;
      // 表の「１の一、二」などは、項とその中の区分を異なる数字で参照する。
      const end = match.index + match[0].length;
      // 「別表第十（３）」や「（３）の欄」は他の項目と照合するための符号。
      // 括弧付きの数量（定員（３）名など）まで一律に除外しない。
      if (/[（(]$/u.test(before) && /^[）)]/u.test(after) &&
          (ANNEX_PREFIX.test(text.slice(Math.max(0, match.index - 12), match.index - 1)
            .replace(/[〇一二三四五六七八九十百千]{1,8}$/u, '')) ||
           /^[）)](?:算式|計算式|の(?:表|項|欄|号|規定|区分|部分|細目))/u.test(text.slice(end, end + 6)))) continue;
      if (/^の[一二三四五六七八九十百]+(?:、|及び|又は|から|に掲げ)/u.test(text.slice(end, end + 16)) &&
          /(?:^|[　、，\n]|及び|又は|並びに|若しくは)$/u.test(before)) continue;
      if (/[（(]$/u.test(before) && /^[）)]/u.test(after) &&
          (before.length === 1 || /(?:[イロハニホヘトチリヌルヲの]|当該|前記|下記|及び|若しくは|又は|[）)](?:、|から|と))[（(]$/u.test(before))) continue;
      if (/(?:別表|備考|様式|注|条の|項の|号の)$/u.test(before) && /^[のにをはが、。]/u.test(after)) continue;
      arabic.push({ value: match[0], index: match.index });
    }

    return { kanji, arabic };
  }

  /**
   * 桁数字または万・億までの位取り表記を変換。不正・曖昧な表記は変換しない。
   */
  kanjiToArabic(kanjiNum: string): string | null {
    if (!kanjiNum || [...kanjiNum].some(char => !KANJI_TO_ARABIC.has(char))) return null;
    if (!/[十百千万億]/.test(kanjiNum)) {
      return [...kanjiNum].map(char => KANJI_TO_ARABIC.get(char)).join('');
    }

    const smallUnits: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
    const largeUnits: Record<string, number> = { 万: 10000, 億: 100000000 };
    let total = 0;
    let group = 0;
    let pending: number | null = null;
    let previousSmall = 10000;
    let previousLarge = Infinity;
    for (const char of kanjiNum) {
      const digit = KANJI_TO_ARABIC.get(char)!;
      if (digit.length === 1) {
        if (digit === '0' || pending !== null) return null;
        pending = Number(digit);
      } else if (smallUnits[char]) {
        const unit = smallUnits[char];
        if (unit >= previousSmall) return null;
        group += (pending ?? 1) * unit;
        pending = null;
        previousSmall = unit;
      } else {
        const unit = largeUnits[char];
        if (!unit || unit >= previousLarge) return null;
        group += pending ?? 0;
        if (group === 0) return null;
        total += group * unit;
        group = 0;
        pending = null;
        previousSmall = 10000;
        previousLarge = unit;
      }
    }
    return String(total + group + (pending ?? 0));
  }

  /**
   * アラビア数字を通常の桁数字表記に変換する。
   */
  arabicToKanji(arabicNum: string): string | null {
    if (!/^[0-9０-９]+$/.test(arabicNum)) return null;
    const digits = '〇一二三四五六七八九';
    // 全角数字を半角に変換
    const normalized = arabicNum.replace(/[０-９]/g, (char) => {
      return String.fromCharCode(char.charCodeAt(0) - 0xFEE0);
    });

    return [...normalized].map(char => digits[Number(char)]).join('');
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const { kanji, arabic } = this.findNumerals(context.documentText, tokens);

    // 漢数字とアラビア数字の両方が存在するかチェック
    if (isEmpty(kanji) || isEmpty(arabic)) {
      return diagnostics;
    }

    // 多数派を判定
    const kanjiTotalLength = kanji.reduce((sum, k) => sum + k.value.length, 0);
    const arabicTotalLength = arabic.reduce((sum, a) => sum + a.value.length, 0);
    const dominantIsKanji = kanjiTotalLength > arabicTotalLength;

    // 少数派を警告
    if (dominantIsKanji) {
      // アラビア数字を警告
      for (const num of arabic) {
        const following = context.documentText[num.index + num.value.length] ?? '';
        // 位取りが続くときは「30万」→「三〇万」のような桁数字の候補を出さない。
        const suggestion = ATTACHED_PLACE_VALUE.test(following) ? null : this.arabicToKanji(num.value);
        diagnostics.push(new AdvancedDiagnostic({
          range: {
            start: { line: 0, character: num.index },
            end: { line: 0, character: num.index + num.value.length }
          },
          message: `数字「${num.value}」はアラビア数字ですが、文書内では漢数字が多く使用されています。表記を統一することを推奨します。`,
          code: 'numeral-style-mix',
          ruleName: this.name,
          suggestions: suggestion === null ? [] : [`漢数字「${suggestion}」に変更して統一する`]
        }));
      }
    } else {
      // 漢数字を警告
      for (const num of kanji) {
        const suggestion = this.kanjiToArabic(num.value);
        diagnostics.push(new AdvancedDiagnostic({
          range: {
            start: { line: 0, character: num.index },
            end: { line: 0, character: num.index + num.value.length }
          },
          message: `数字「${num.value}」は漢数字ですが、文書内ではアラビア数字が多く使用されています。表記を統一することを推奨します。`,
          code: 'numeral-style-mix',
          ruleName: this.name,
          suggestions: suggestion === null ? [] : [`アラビア数字「${suggestion}」に変更して統一する`]
        }));
      }
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableNumeralStyleMix;
  }
}
