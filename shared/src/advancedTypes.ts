/**
 * 高度な文法ルール用型定義
 * Feature: advanced-grammar-rules
 * 要件: 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1, 8.1, 9.1, 10.1, 11.1
 */

import { Token, Range, Diagnostic, DiagnosticSeverity } from './types';

/**
 * 高度な文法エラータイプ
 */
export type AdvancedGrammarErrorType =
  | 'style-inconsistency'
  | 'ra-nuki'
  | 'sa-ire'
  | 'double-negation'
  | 'particle-repetition'
  | 'conjunction-repetition'
  | 'adversative-ga'
  | 'alphabet-width'
  | 'weak-expression'
  | 'comma-count'
  | 'term-notation'
  | 'kanji-opening'
  | 'redundant-expression'
  | 'tautology'
  | 'no-particle-chain'
  | 'monotonous-ending'
  | 'long-sentence'
  // Feature: remaining-grammar-rules
  | 'sahen-verb'
  | 'missing-subject'
  | 'twisted-sentence'
  | 'homophone'
  | 'honorific-error'
  | 'adverb-agreement'
  | 'modifier-position'
  | 'ambiguous-demonstrative'
  | 'passive-overuse'
  | 'noun-chain'
  | 'conjunction-misuse'
  | 'ambiguous-term'
  | 'beki-usage'
  // Extended Grammar Rules - Tasks 14-25
  | 'okurigana-variant'
  | 'orthography-variant'
  | 'number-width-mix'
  | 'katakana-chouon'
  | 'halfwidth-kana'
  | 'numeral-style-mix'
  | 'space-around-unit'
  | 'bracket-quote-mismatch'
  | 'date-format-variant'
  | 'dash-tilde-normalization'
  | 'nakaguro-usage'
  | 'symbol-width-mix'
  // Feature: sentence-ending-colon-detection
  | 'sentence-ending-colon'
  // Feature: evals-ng-pattern-expansion
  | 'punctuation-style-mix'
  | 'quotation-style-mix'
  | 'bullet-style-mix'
  | 'emphasis-style-mix'
  | 'english-case-mix'
  | 'unit-notation-mix'
  | 'pronoun-mix'
  | 'heading-level-skip'
  | 'table-column-mismatch'
  | 'code-block-language'
  // Feature: official-document-rules（公文書表記ルール）
  | 'oyobi-narabini'      // 及び/並びに使い分け
  | 'matawa-wakushikuwa'  // 又は/若しくは使い分け
  | 'jouyou-kanji'        // 常用漢字外検出
  | 'bullet-punctuation'  // 箇条書き句点運用
  // Feature: sentence-complexity-rule（文複雑度計測）
  | 'sentence-complexity'; // 文単位の複雑度スコア

/**
 * 文体タイプ
 */
export type StyleType = 'keigo' | 'joutai' | 'neutral';

/**
 * 弱い表現の検出レベル
 */
export type WeakExpressionLevel = 'strict' | 'normal' | 'loose';

/**
 * 文分割モード
 * - strict: 改行を常に文の区切りとして扱う（Markdownリスト向け）
 * - normal: 文脈を考慮して判断（推奨）
 * - loose: 段落区切り（空行）のみを文の区切りとして扱う
 */
export type SentenceSplitMode = 'strict' | 'normal' | 'loose';

/**
 * 文（Sentence）パラメータ
 */
export interface SentenceParams {
  text: string;
  tokens: Token[];
  start: number;
  end: number;
}

/**
 * 文（Sentence）クラス
 * テキストを文単位で管理する
 */
export class Sentence {
  /** 文のテキスト */
  text: string;
  /** トークンリスト */
  tokens: Token[];
  /** 開始位置 */
  start: number;
  /** 終了位置 */
  end: number;
  /** 読点の数 */
  commaCount: number;

  constructor(params: SentenceParams) {
    this.text = params.text;
    this.tokens = params.tokens;
    this.start = params.start;
    this.end = params.end;
    this.commaCount = this.countCommas();
  }

  /**
   * 読点の数をカウント
   */
  private countCommas(): number {
    return (this.text.match(/、/g) || []).length;
  }

  /**
   * 「です」「ます」で終わるかどうかを判定
   */
  endsWithDesuMasu(): boolean {
    const trimmed = this.text.trim().replace(/[。！？!?]$/, '');
    return /です$|ます$/.test(trimmed);
  }

  /**
   * 「である」で終わるかどうかを判定
   */
  endsWithDearu(): boolean {
    const trimmed = this.text.trim().replace(/[。！？!?]$/, '');
    return /である$/.test(trimmed);
  }
}

/**
 * 文体の不整合情報
 */
export interface StyleInconsistency {
  sentence: Sentence;
  detectedStyle: StyleType;
  dominantStyle: StyleType;
  range: Range;
}

/**
 * ら抜き言葉の情報
 */
export interface RaNukiInfo {
  verb: Token;
  raNukiForm: string;
  correctForm: string;
  range: Range;
}

/**
 * 二重否定の情報
 */
export interface DoubleNegation {
  tokens: Token[];
  pattern: string;
  range: Range;
  positiveForm?: string;
}

/**
 * 全角半角混在の情報
 */
export interface WidthInconsistency {
  text: string;
  width: 'full' | 'half';
  dominantWidth: 'full' | 'half';
  range: Range;
}

/**
 * 冗長表現の情報
 * Feature: additional-grammar-rules
 */
export interface RedundantExpression {
  pattern: string;
  redundantPart: string;
  suggestion: string;
  range: Range;
}

/**
 * 重複表現（同語反復）の情報
 * Feature: additional-grammar-rules
 */
export interface Tautology {
  pattern: string;
  duplicatedElement: string;
  suggestions: string[];
  range: Range;
}

/**
 * 助詞「の」連続使用の情報
 * Feature: additional-grammar-rules
 */
export interface NoParticleChain {
  tokens: Token[];
  chainLength: number;
  range: Range;
  suggestions: string[];
}

/**
 * 文末表現の単調さの情報
 * Feature: additional-grammar-rules
 */
export interface MonotonousEnding {
  endingPattern: string;
  sentences: Sentence[];
  consecutiveCount: number;
  range: Range;
  variations: string[];
}

/**
 * 長文の情報
 * Feature: additional-grammar-rules
 */
export interface LongSentence {
  sentence: Sentence;
  characterCount: number;
  threshold: number;
  range: Range;
  splitSuggestions: string[];
}

// ==========================================
// Feature: sentence-complexity-rule
// ==========================================

/**
 * 文複雑度メトリクス
 * Feature: sentence-complexity-rule
 *
 * 5つの要素を重み付けして総合スコアを算出する
 */
export interface ComplexityMetrics {
  /** 文字数 */
  characterCount: number;
  /** 読点数 */
  commaCount: number;
  /** 従属節の深さ（推定値） */
  clauseDepth: number;
  /** 助詞「の」連続の最大長 */
  maxNoChainLength: number;
  /** 名詞連続の最大長 */
  maxNounChainLength: number;
  /** 総合複雑度スコア（0-100） */
  score: number;
}

/**
 * 文複雑度検出結果
 * Feature: sentence-complexity-rule
 */
export interface SentenceComplexity {
  sentence: Sentence;
  metrics: ComplexityMetrics;
  range: Range;
  suggestions: string[];
}

// ==========================================
// Feature: remaining-grammar-rules
// ==========================================

/**
 * サ変動詞の誤用情報
 */
export interface SahenVerbError {
  pattern: string;
  unnecessaryParticle: string;
  suggestion: string;
  range: Range;
}

/**
 * ねじれ文の情報
 */
export interface TwistedSentence {
  sentence: Sentence | null;
  subjectPart: string;
  predicatePart: string;
  range: Range;
  suggestions: string[];
}

/**
 * 同音異義語の誤用情報
 */
export interface HomophoneError {
  used: string;
  expected: string[];
  reading: string;
  range: Range;
  context: string;
}

/**
 * 敬語の誤用情報
 */
export interface HonorificError {
  expression: string;
  errorType: 'double-honorific' | 'misuse' | 'inconsistent';
  correction: string;
  range: Range;
}

/**
 * 副詞の呼応エラー情報
 */
export interface AdverbAgreementError {
  adverb: string;
  expectedEnding: string;
  actualEnding: string;
  range: Range;
  suggestion: string;
}

/**
 * 修飾語位置の問題情報
 */
export interface ModifierPositionError {
  modifier: string;
  modified: string;
  suggestedOrder: string;
  range: Range;
}

/**
 * 曖昧な指示語の情報
 */
export interface AmbiguousDemonstrative {
  demonstrative: string;
  possibleReferents: string[];
  range: Range;
  suggestion: string;
}

/**
 * 受身表現多用の情報
 */
export interface PassiveOveruse {
  passiveExpressions: string[];
  count: number;
  threshold: number;
  range: Range;
  suggestions: string[];
}

/**
 * 名詞連続の情報
 */
export interface NounChain {
  nouns: Token[];
  chainLength: number;
  range: Range;
  suggestion: string;
}

/**
 * 接続詞誤用の情報
 */
export interface ConjunctionMisuse {
  conjunction: string;
  expectedType: 'adversative' | 'additive' | 'causal' | 'sequential';
  actualRelation: string;
  range: Range;
  suggestion: string;
}

/**
 * 段階実行設定
 * Feature: advanced-rules-tiered-execution
 *
 * 入力中は軽量ルールのみ実行し、アイドル時に重いルールを実行する
 */
export interface TieredExecutionConfig {
  /** 段階実行の有効/無効 */
  enabled: boolean;
  /** アイドル判定までの遅延時間（ミリ秒） */
  idleDelayMs: number;
}

/**
 * デフォルトの段階実行設定
 * Feature: advanced-rules-tiered-execution
 */
export const DEFAULT_TIERED_EXECUTION_CONFIG: TieredExecutionConfig = {
  enabled: true,
  idleDelayMs: 1200
};

/**
 * 並列ルール実行設定
 * Feature: parallel-advanced-rules
 *
 * worker_threads ベースで高度ルールを物理コア数までスケールさせる。
 * 既定では無効。有効化すると AdvancedRulesManager が worker pool を lazy 起動し、
 * `checkTextParallel` / `checkLightweightRulesParallel` が並列実行される。
 *
 * - `enabled`: 並列実行の有効/無効
 * - `maxWorkers`: 起動する worker 数の上限。未指定なら `max(1, cpus().length - 1)`
 * - `workerScript`: worker bundle の絶対パス。未指定なら `path.join(__dirname, 'advancedRulesWorker.js')` で解決される
 */
export interface ParallelExecutionConfig {
  enabled: boolean;
  maxWorkers?: number;
  workerScript?: string;
}

/**
 * デフォルトの並列実行設定
 * Feature: parallel-advanced-rules
 */
export const DEFAULT_PARALLEL_EXECUTION_CONFIG: ParallelExecutionConfig = {
  enabled: false
};

/**
 * 高度な文法ルール設定
 */
export interface AdvancedRulesConfig {
  // ルールの有効/無効
  enableStyleConsistency: boolean;
  proofreadingPreferPolite?: boolean;
  enableRaNukiDetection: boolean;
  enableSaIreDetection: boolean;
  /** 校正設定で指定した括弧内の誤字チェック。未指定なら検査する。 */
  proofreadingCheckInBrackets?: boolean;
  enableDoubleNegation: boolean;
  enableParticleRepetition: boolean;
  enableConjunctionRepetition: boolean;
  enableAdversativeGa: boolean;
  enableAlphabetWidth: boolean;
  /** 校正設定から指定された英字の優先幅。未指定時は従来の多数派判定。 */
  proofreadingPreferredAlphabet?: 'full' | 'half';
  enableWeakExpression: boolean;
  enableCommaCount: boolean;
  enableTermNotation: boolean;
  enableKanjiOpening: boolean;

  // 追加文法ルールの有効/無効
  // Feature: additional-grammar-rules
  enableRedundantExpression: boolean;
  enableTautology: boolean;
  enableNoParticleChain: boolean;
  enableMonotonousEnding: boolean;
  enableLongSentence: boolean;

  // 残り文法ルールの有効/無効
  // Feature: remaining-grammar-rules
  enableSahenVerb: boolean;
  enableMissingSubject: boolean;
  enableTwistedSentence: boolean;
  enableHomophone: boolean;
  enableHonorificError: boolean;
  enableAdverbAgreement: boolean;
  enableModifierPosition: boolean;
  enableAmbiguousDemonstrative: boolean;
  enablePassiveOveruse: boolean;
  enableNounChain: boolean;
  enableConjunctionMisuse: boolean;
  enableAmbiguousTerm: boolean;
  enableBekiUsage: boolean;

  // 拡張文法ルール（Tasks 14-25）
  enableOkuriganaVariant: boolean;
  proofreadingOkuriganaMode?: 'public-text' | 'public-text-honkoku' | 'custom';
  /** 公文書の読点と句点はそれぞれの役割の中で統一を調べる。 */
  proofreadingOfficialPunctuation?: boolean;
  enableOrthographyVariant: boolean;
  /** 校正の表記ゆれ対象をカタカナ語に限定する。 */
  proofreadingNotationKatakanaOnly?: boolean;
  enableNumberWidthMix: boolean;
  /** 校正設定から指定された数字の優先幅。mixは混在を許容する。 */
  proofreadingPreferredNumeral?: 'full' | 'half' | 'mix';
  enableKatakanaChouon: boolean;
  enableHalfwidthKana: boolean;
  /** 半角カナ診断をカタカナ語に限定する。 */
  proofreadingHalfwidthKanaWordsOnly?: boolean;
  enableNumeralStyleMix: boolean;
  enableSpaceAroundUnit: boolean;
  enableBracketQuoteMismatch: boolean;
  enableDateFormatVariant: boolean;
  enableDashTildeNormalization: boolean;
  enableNakaguroUsage: boolean;
  enableSymbolWidthMix: boolean;

  // 文末コロン検出（Feature: sentence-ending-colon-detection）
  enableSentenceEndingColon: boolean;

  // 混在検出ルール（Feature: evals-ng-pattern-expansion）
  enablePunctuationStyleMix: boolean;
  enableQuotationStyleMix: boolean;
  enableBulletStyleMix: boolean;
  enableEmphasisStyleMix: boolean;
  enableEnglishCaseMix: boolean;
  enableUnitNotationMix: boolean;
  enablePronounMix: boolean;
  // Markdown構造ルール（Feature: evals-ng-pattern-expansion）
  enableHeadingLevelSkip: boolean;
  enableTableColumnMismatch: boolean;
  enableCodeBlockLanguage: boolean;

  // 公文書ルール（Feature: official-document-rules）
  enableOyobiNarabini: boolean;
  enableMatawaWakushikuwa: boolean;
  /** 告示・通知などで平仮名の接続詞に漢字表記を提案する。 */
  preferKanjiConjunctions?: boolean;
  enableJouyouKanji: boolean;
  /** 校正設定で旧字体だけを選択したとき、常用漢字外のその他の字を除外する。 */
  proofreadingOldKanjiOnly?: boolean;
  /** 校正設定で旧字体の参考字体を照合し、常用漢字表の見出しを候補にする。 */
  proofreadingOldKanjiSuggestions?: boolean;
  enableBulletPunctuation: boolean;

  // 文複雑度ルール（Feature: sentence-complexity-rule）
  enableSentenceComplexity: boolean;
  excludeProperNounsFromJouyouKanji: boolean;
  /** 人名用漢字・旧字体姓を常用漢字チェックから除外 */
  excludeJinmeiKanji: boolean;
  /** 地名を常用漢字チェックから除外 */
  excludePlaceNames: boolean;

  // 技術用語辞典の有効/無効
  enableWebTechDictionary: boolean;
  enableGenerativeAIDictionary: boolean;
  enableAWSDictionary: boolean;
  enableAzureDictionary: boolean;
  enableOCIDictionary: boolean;

  // Untitledファイルや拡張子なしファイルの処理
  enableUntitledFiles: boolean;
  enableContentBasedDetection: boolean;
  excludedLanguageIds: string[];

  // その他の設定
  commaCountThreshold: number;
  weakExpressionLevel: WeakExpressionLevel;
  customNotationRules: Map<string, string>;
  sentenceSplitMode: SentenceSplitMode;

  // 追加文法ルールの設定
  // Feature: additional-grammar-rules
  noParticleChainThreshold: number;
  monotonousEndingThreshold: number;
  longSentenceThreshold: number;

  // 残り文法ルールの設定
  // Feature: remaining-grammar-rules
  nounChainThreshold: number;
  passiveOveruseThreshold: number;

  // 文複雑度ルールの設定
  // Feature: sentence-complexity-rule
  sentenceComplexityThreshold: number;

  // 段階実行設定
  // Feature: advanced-rules-tiered-execution
  tieredExecution: TieredExecutionConfig;

  // 並列実行設定
  // Feature: parallel-advanced-rules
  parallelExecution?: ParallelExecutionConfig;
}

/**
 * デフォルトの高度な文法ルール設定
 */
export const DEFAULT_ADVANCED_RULES_CONFIG: AdvancedRulesConfig = {
  enableStyleConsistency: true,
  enableRaNukiDetection: true,
  enableSaIreDetection: true,
  enableDoubleNegation: true,
  enableParticleRepetition: true,
  enableConjunctionRepetition: true,
  enableAdversativeGa: true,
  enableAlphabetWidth: true,
  enableWeakExpression: true,
  enableCommaCount: true,
  enableTermNotation: true,
  enableKanjiOpening: true,

  // 追加文法ルール（Feature: additional-grammar-rules）
  enableRedundantExpression: true,
  enableTautology: true,
  enableNoParticleChain: true,
  enableMonotonousEnding: true,
  enableLongSentence: true,

  // 残り文法ルール（Feature: remaining-grammar-rules）
  enableSahenVerb: true,
  enableMissingSubject: true,
  enableTwistedSentence: true,
  enableHomophone: true,
  enableHonorificError: true,
  enableAdverbAgreement: true,
  enableModifierPosition: true,
  enableAmbiguousDemonstrative: true,
  enablePassiveOveruse: true,
  enableNounChain: true,
  enableConjunctionMisuse: true,
  enableAmbiguousTerm: true,
  enableBekiUsage: true,

  // 拡張文法ルール（Tasks 14-25）はすべて有効
  enableOkuriganaVariant: true,
  proofreadingOkuriganaMode: 'public-text',
  enableOrthographyVariant: true,
  enableNumberWidthMix: true,
  enableKatakanaChouon: true,
  enableHalfwidthKana: true,
  enableNumeralStyleMix: true,
  enableSpaceAroundUnit: true,
  enableBracketQuoteMismatch: true,
  enableDateFormatVariant: true,
  enableDashTildeNormalization: true,
  enableNakaguroUsage: true,
  enableSymbolWidthMix: true,

  // 文末コロン検出（Feature: sentence-ending-colon-detection）
  enableSentenceEndingColon: true,

  // 混在検出ルール（Feature: evals-ng-pattern-expansion）
  enablePunctuationStyleMix: true,
  enableQuotationStyleMix: true,
  enableBulletStyleMix: true,
  enableEmphasisStyleMix: true,
  enableEnglishCaseMix: true,
  enableUnitNotationMix: true,
  enablePronounMix: true,
  // Markdown構造ルール（Feature: evals-ng-pattern-expansion）
  enableHeadingLevelSkip: true,
  enableTableColumnMismatch: true,
  enableCodeBlockLanguage: true,

  // 公文書ルール（Feature: official-document-rules）
  // 常用漢字チェックは既定で有効、固有名詞除外は有効（要件 4.5）
  enableOyobiNarabini: true,
  enableMatawaWakushikuwa: true,
  preferKanjiConjunctions: false,
  enableJouyouKanji: true,
  enableBulletPunctuation: true,

  // 文複雑度ルール（Feature: sentence-complexity-rule）
  enableSentenceComplexity: true,
  excludeProperNounsFromJouyouKanji: true,
  // 人名用漢字・旧字体姓・地名はデフォルトで除外（誤検知防止）
  excludeJinmeiKanji: true,
  excludePlaceNames: true,

  // 技術用語辞典はすべて有効
  enableWebTechDictionary: true,
  enableGenerativeAIDictionary: true,
  enableAWSDictionary: true,
  enableAzureDictionary: true,
  enableOCIDictionary: true,

  // Untitledファイルや拡張子なしファイルも有効
  enableUntitledFiles: true,
  enableContentBasedDetection: true,
  excludedLanguageIds: [],

  commaCountThreshold: 4,
  weakExpressionLevel: 'normal',
  customNotationRules: new Map(),
  sentenceSplitMode: 'normal',

  // 追加文法ルールの閾値設定（Feature: additional-grammar-rules）
  noParticleChainThreshold: 3,
  monotonousEndingThreshold: 3,
  longSentenceThreshold: 120,

  // 残り文法ルールの閾値設定（Feature: remaining-grammar-rules）
  nounChainThreshold: 5,
  passiveOveruseThreshold: 3,

  // 文複雑度ルールの閾値設定（Feature: sentence-complexity-rule）
  sentenceComplexityThreshold: 60,

  // 段階実行設定（Feature: advanced-rules-tiered-execution）
  tieredExecution: { ...DEFAULT_TIERED_EXECUTION_CONFIG },

  // 並列実行設定（Feature: parallel-advanced-rules）
  parallelExecution: { ...DEFAULT_PARALLEL_EXECUTION_CONFIG }
};

/**
 * 高度な診断情報パラメータ
 */
export interface AdvancedDiagnosticParams {
  range: Range;
  message: string;
  code: AdvancedGrammarErrorType;
  ruleName: string;
  suggestions?: string[];
  severity?: DiagnosticSeverity;
}

/**
 * 高度な診断情報クラス
 */
export class AdvancedDiagnostic {
  range: Range;
  severity: DiagnosticSeverity;
  message: string;
  code: AdvancedGrammarErrorType;
  source: string;
  ruleName: string;
  suggestions: string[];

  constructor(params: AdvancedDiagnosticParams) {
    this.range = params.range;
    this.severity = params.severity ?? DiagnosticSeverity.Warning;
    this.message = params.message;
    this.code = params.code;
    this.source = 'otak-lsp-advanced';
    this.ruleName = params.ruleName;
    this.suggestions = params.suggestions ?? [];
  }

  /**
   * Diagnostic形式に変換
   */
  toDiagnostic(): Diagnostic {
    return {
      range: this.range,
      severity: this.severity,
      message: this.message,
      code: this.code,
      source: this.source,
      suggestions: this.suggestions.length > 0 ? [...this.suggestions] : undefined
    };
  }
}

/**
 * コード範囲
 * Feature: advanced-rules-shared-preprocessing-cache
 */
export interface CodeRange {
  start: number;
  end: number;
}

/**
 * 高度ルール用共有コンテキスト
 * Feature: advanced-rules-shared-preprocessing-cache
 *
 * 複数のルールで共通して使用する前処理結果を保持し、
 * 1回の解析サイクルで再利用できるようにする。
 */
export interface AdvancedRuleSharedContext {
  /** フェンスコードブロック範囲（```...```） */
  codeBlockRanges: CodeRange[];
  /** インラインコード範囲（`...`） */
  inlineCodeRanges: CodeRange[];
  /** コードブロック + インラインコードの結合範囲 */
  codeRanges: CodeRange[];
  /** 行開始位置配列 */
  lineStarts: number[];
  /** 行テキスト配列（必要なルールのみ利用） */
  lines: string[];
}

/**
 * ルールコンテキスト
 */
export interface RuleContext {
  documentText: string;
  sentences: Sentence[];
  /** 表の行をまたぐ連続検出で既存の代表セル選択を維持する文列。 */
  sequenceSentences?: Sentence[];
  config: AdvancedRulesConfig;
  /** 長文判定で表示文字数から除くMarkdownリンク構文の範囲。元文書のオフセット。 */
  hiddenTextRanges?: CodeRange[];
  /** 共有コンテキスト（解析サイクル内で再利用可能な前処理結果） */
  shared?: AdvancedRuleSharedContext;
}

/**
 * 高度な文法ルールインターフェース
 */
export interface AdvancedGrammarRule {
  name: string;
  description: string;
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[];
  isEnabled(config: AdvancedRulesConfig): boolean;
}

/**
 * ルール別計測エントリ
 * Feature: advanced-rules-profiling
 * 各ルールの実行時間・診断件数・成否を保持する
 */
export interface RuleProfilingEntry {
  /** ルール名 */
  ruleName: string;
  /** 実行時間（ミリ秒） */
  executionTimeMs: number;
  /** 診断件数 */
  diagnosticsCount: number;
  /** 実行成否（例外発生の有無） */
  success: boolean;
  /** 例外があれば簡易なエラーメッセージ */
  errorMessage?: string;
}

/**
 * ルール別計測コレクタ
 * Feature: advanced-rules-profiling
 * ルール別計測が有効な場合のみ渡され、計測結果を収集する
 */
export interface RuleProfilingCollector {
  /** 各ルールの計測エントリ */
  entries: RuleProfilingEntry[];
  /** 高度ルール全体の合計時間（ミリ秒） */
  totalTimeMs: number;
}
