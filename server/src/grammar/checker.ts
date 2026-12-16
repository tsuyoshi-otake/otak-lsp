/**
 * Grammar Checker
 * 日本語文法エラーを検出する
 * Feature: japanese-grammar-analyzer
 * 要件: 3.1, 3.2, 3.3, 3.4, 3.5
 */

import { Token, Diagnostic, Range, GrammarError, GrammarErrorType } from '../../../shared/src/types';
import { computeLineStarts, offsetToLineAndCharacter } from '../utils/lineStarts';
import { isNotEmpty } from '../utils/arrayUtils';

/**
 * 文法ルールインターフェース
 */
interface GrammarRule {
  name: string;
  check(tokens: Token[], index: number): GrammarError | null;
}

/**
 * 「を」との組み合わせを確認する自動詞。起点を取る「家を出る」などは対象外。
 */
const INTRANSITIVE_VERBS = new Set([
  '行く', '来る', '帰る', '走る', '歩く', '泳ぐ', '飛ぶ', '落ちる',
  'いる', 'ある', 'なる', 'できる', '起きる', '寝る', '座る', '立つ',
  '住む', '通う', '届く', '入る', '着く', '戻る'
]);

// 移動の経路・起点を表す「を」は目的語を取らない動詞でも使える。
// 複合語は直前の語（「川沿い」の「沿い」など）で判定する。
const MOTION_ROUTES = new Map<string, RegExp>([
  ['立つ', /(?:席|座|場所|場)$/],
  ['行く', /(?:道|通り|街道|路|コース|ルート)$/],
  ['帰る', /(?:道|通り|街道|路|ルート)$/],
  ['歩く', /(?:道|通り|路|公園|街|町|中|沿い|周り|辺り|周辺|前|横|廊下|階段|橋|山|森|浜|コース|ルート|距離|キロ|メートル|歩)$/],
  ['走る', /(?:道|通り|路|公園|街|町|中|沿い|周り|周辺|廊下|階段|橋|線|区間|周|コース|トラック|マラソン|距離|キロ|メートル)$/],
  ['飛ぶ', /(?:空|空中|上|上空|中|間|距離|キロ|メートル)$/],
  ['泳ぐ', /(?:海|川|沖|湖|水中|中|コース|距離|キロ|メートル)$/]
]);

/**
 * 有効な助詞の組み合わせ（係助詞との組み合わせ）
 */
const VALID_PARTICLE_COMBINATIONS = new Set([
  'には', 'では', 'とは', 'からは', 'まで', 'への', 'からの', 'との'
]);

/**
 * 問題のある助詞の組み合わせ（格助詞同士）
 */
const PROBLEMATIC_PARTICLE_COMBINATIONS = new Set([
  'がを', 'をが', 'がに', 'にが', 'がで', 'でが', 'をに', 'にを', 'をで', 'でを'
]);

/**
 * 文法チェッカー
 */
export class GrammarChecker {
  private rules: GrammarRule[];
  private lineStarts: number[] = [0];

  constructor() {
    this.rules = [
      new DoubleParticleRule(this),
      new ParticleSequenceRule(this),
      new VerbParticleMismatchRule(this),
      new RedundantCopulaRule(this)
    ];
  }

  /**
   * オフセットから行と文字位置を取得
   */
  getLineAndChar(offset: number): { line: number; character: number } {
    return offsetToLineAndCharacter(this.lineStarts, offset);
  }

  /**
   * トークンリストをチェックして文法エラーを検出
   *
   * @param tokens トークンリスト
   * @param text 対象テキスト（位置変換のために使用）
   * @param precomputedLineStarts 既に算出済みの lineStarts。指定時は再計算しない
   */
  check(tokens: Token[], text?: string, precomputedLineStarts?: number[]): Diagnostic[] {
    if (!isNotEmpty(tokens)) {
      return [];
    }

    // 行開始位置を取得（上位で算出済みなら使い回し、なければ計算）
    if (precomputedLineStarts) {
      this.lineStarts = precomputedLineStarts;
    } else if (text) {
      this.lineStarts = computeLineStarts(text);
    }

    const diagnostics: Diagnostic[] = [];

    for (let i = 0; i < tokens.length; i++) {
      for (const rule of this.rules) {
        const error = rule.check(tokens, i);
        if (error) {
          diagnostics.push(error.toDiagnostic());
        }
      }
    }

    return diagnostics;
  }
}

/**
 * トークン範囲からLSP Rangeを作成するヘルパー
 */
function createTokenRange(checker: GrammarChecker, start: Token, end: Token): Range {
  const startPos = checker.getLineAndChar(start.start);
  const endPos = checker.getLineAndChar(end.end);
  return { start: startPos, end: endPos };
}

/**
 * 二重助詞検出ルール
 * 同じ助詞が連続して出現する場合を検出
 */
class DoubleParticleRule implements GrammarRule {
  name = 'double-particle';
  private checker: GrammarChecker;

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(tokens: Token[], index: number): GrammarError | null {
    const current = tokens[index];
    const next = tokens[index + 1];

    if (!current || !next || current.end !== next.start) {
      return null;
    }

    // 両方が助詞で、同じ表層形の場合
    if (current.isParticle() && next.isParticle() && current.surface === next.surface) {
      const range = createTokenRange(this.checker, current, next);
      return new GrammarError({
        type: 'double-particle',
        tokens: [current, next],
        range,
        message: `二重助詞「${current.surface}${next.surface}」が検出されました。「${current.surface}」を1つにしてください。`,
        suggestion: `「${current.surface}」を1つにする`
      });
    }

    return null;
  }
}

/**
 * 助詞連続検出ルール
 * 不適切な助詞の連続を検出
 */
class ParticleSequenceRule implements GrammarRule {
  name = 'particle-sequence';
  private checker: GrammarChecker;

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(tokens: Token[], index: number): GrammarError | null {
    const current = tokens[index];
    const next = tokens[index + 1];

    if (!current || !next || current.end !== next.start) {
      return null;
    }

    // パターン1: 両方が助詞の場合
    if (current.isParticle() && next.isParticle()) {
      return this.checkParticleSequence(current, next);
    }

    // パターン2: 副詞の末尾が助詞で、次が助詞の場合
    // 例: 「本に」(副詞) + 「を」(助詞) → 「にを」の連続
    if (current.isAdverb() && next.isParticle()) {
      return this.checkAdverbParticleSequence(current, next);
    }

    return null;
  }

  /**
   * 助詞同士の連続をチェック
   */
  private checkParticleSequence(current: Token, next: Token): GrammarError | null {
    // 同じ助詞の連続は DoubleParticleRule で処理
    if (current.surface === next.surface) {
      return null;
    }

    const combination = current.surface + next.surface;

    // 有効な組み合わせは許可
    if (VALID_PARTICLE_COMBINATIONS.has(combination)) {
      return null;
    }

    // 問題のある組み合わせを検出
    if (PROBLEMATIC_PARTICLE_COMBINATIONS.has(combination)) {
      const range = createTokenRange(this.checker, current, next);
      return new GrammarError({
        type: 'particle-sequence',
        tokens: [current, next],
        range,
        message: `不適切な助詞連続「${combination}」が検出されました。文の構造を見直してください。`,
        suggestion: `助詞の使い方を見直す`
      });
    }

    return null;
  }

  /**
   * 副詞の末尾助詞と次の助詞の連続をチェック
   * 例: 「本に」(副詞) + 「を」(助詞) → 「にを」
   */
  private checkAdverbParticleSequence(adverb: Token, particle: Token): GrammarError | null {
    // 副詞の末尾が助詞かチェック
    const lastChar = adverb.surface.slice(-1);
    const particles = ['に', 'で', 'と', 'へ', 'から', 'まで', 'より'];
    
    if (!particles.includes(lastChar)) {
      return null;
    }

    const combination = lastChar + particle.surface;

    // 問題のある組み合わせを検出
    if (PROBLEMATIC_PARTICLE_COMBINATIONS.has(combination)) {
      // 副詞トークン全体と次の助詞を範囲とする
      const range = createTokenRange(this.checker, adverb, particle);
      return new GrammarError({
        type: 'particle-sequence',
        tokens: [adverb, particle],
        range,
        message: `不適切な助詞連続「${combination}」が検出されました。「${adverb.surface}${particle.surface}」の構造を見直してください。`,
        suggestion: `助詞の使い方を見直す`
      });
    }

    return null;
  }
}

/**
 * 動詞-助詞不整合検出ルール
 * 自動詞と「を」の組み合わせなど不自然な組み合わせを検出
 */
class VerbParticleMismatchRule implements GrammarRule {
  name = 'verb-particle-mismatch';
  private checker: GrammarChecker;

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(tokens: Token[], index: number): GrammarError | null {
    const current = tokens[index];
    const next = tokens[index + 1];

    if (!current || !next || current.end !== next.start) {
      return null;
    }

    // 「を」+ 動詞のパターンをチェック
    if (current.isParticle() && current.surface === 'を' && next.isVerb()) {
      const verb = INTRANSITIVE_VERBS.has(next.baseForm) ? next.baseForm : next.surface;
      const previous = tokens[index - 1];
      if (previous?.end === current.start && MOTION_ROUTES.get(verb)?.test(previous.surface)) {
        return null;
      }
      if (INTRANSITIVE_VERBS.has(verb)) {
        const range = createTokenRange(this.checker, current, next);
        return new GrammarError({
          type: 'verb-particle-mismatch',
          tokens: [current, next],
          range,
          message: `動詞「${next.surface}」は自動詞のため、助詞「を」との組み合わせが不自然です。「に」や「へ」を使用してください。`,
          suggestion: `「を」を「に」または「へ」に変更する`
        });
      }
    }

    return null;
  }
}

/**
 * 冗長な助動詞検出ルール
 * 「でです」「にます」のような不自然な組み合わせを検出
 */
class RedundantCopulaRule implements GrammarRule {
  name = 'redundant-copula';
  private checker: GrammarChecker;

  // 問題のある組み合わせパターン
  private static readonly PROBLEMATIC_PATTERNS: Array<{
    firstType: 'particle' | 'auxiliary';
    first: string;
    second: string;
    message: string;
  }> = [
    // 助詞 + 助動詞のパターン
    { firstType: 'particle', first: 'で', second: 'です', message: '「でです」は冗長です。「です」のみにしてください。' },
    { firstType: 'particle', first: 'で', second: 'ます', message: '「でます」は不自然です。文の構造を見直してください。' },
    { firstType: 'particle', first: 'に', second: 'です', message: '「にです」は不自然です。文の構造を見直してください。' },
    // 助動詞 + 助動詞のパターン（「だ」の連用形「で」+ 「です」「ます」）
    { firstType: 'auxiliary', first: 'で', second: 'です', message: '「でです」は冗長です。「です」のみにしてください。' },
    { firstType: 'auxiliary', first: 'で', second: 'ます', message: '「でます」は不自然です。文の構造を見直してください。' },
  ];

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(tokens: Token[], index: number): GrammarError | null {
    const current = tokens[index];
    const next = tokens[index + 1];

    if (!current || !next || current.end !== next.start) {
      return null;
    }

    // 次のトークンが助動詞でない場合はスキップ
    if (next.pos !== '助動詞') {
      return null;
    }

    // パターン1: 助詞 + 助動詞
    if (current.isParticle()) {
      return this.checkPattern(current, next, 'particle');
    }

    // パターン2: 助動詞 + 助動詞（「で」+「です」「ます」）
    if (current.pos === '助動詞' && current.surface === 'で') {
      return this.checkPattern(current, next, 'auxiliary');
    }

    return null;
  }

  /**
   * パターンをチェック
   */
  private checkPattern(
    current: Token,
    next: Token,
    firstType: 'particle' | 'auxiliary'
  ): GrammarError | null {
    // 問題のあるパターンを検索
    for (const pattern of RedundantCopulaRule.PROBLEMATIC_PATTERNS) {
      if (
        pattern.firstType === firstType &&
        current.surface === pattern.first &&
        next.surface === pattern.second
      ) {
        const range = createTokenRange(this.checker, current, next);
        return new GrammarError({
          type: 'redundant-copula' as GrammarErrorType,
          tokens: [current, next],
          range,
          message: pattern.message,
          suggestion: `「${pattern.first}」を削除する`
        });
      }
    }

    return null;
  }
}
