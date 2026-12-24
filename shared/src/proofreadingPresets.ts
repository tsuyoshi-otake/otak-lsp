import type { AdvancedRulesConfig } from './advancedTypes';

/** 文書の用途ごとに変わる既定値。キーは各設定セクションからの相対パス。 */
interface DocumentPresetSettings {
  readonly proofreading: Readonly<Record<string, string | boolean | number>>;
  readonly official?: Partial<AdvancedRulesConfig>;
  readonly advanced?: Partial<AdvancedRulesConfig>;
}

// VS Code が補う既定値と明示値を区別できるのはクライアントだけなので、
// 対象キーをここで共有し、実際の値はサーバーが文書ごとに適用する。
export const DOCUMENT_PRESETS = {
  general: {
    proofreading: { 'termBase.jouyouKanji': false, 'termBase.kanjiOpening': false },
    official: { enableBulletPunctuation: false },
  },
  'business-email': {
    proofreading: {
      'expression.preferPolite': true,
      'termBase.jouyouKanji': false,
      'length.sentence': 100,
    },
    official: { enableBulletPunctuation: false },
  },
  'official-notice': {
    proofreading: { 'termBase.okuriganaMode': 'public-text-honkoku' },
    official: { preferKanjiConjunctions: true },
  },
  'public-relations': {
    proofreading: { 'expression.preferPolite': true, 'length.sentence': 80, 'length.comma': 3 },
  },
  technical: {
    proofreading: {
      'spell.enable': true,
      'spell.checkUppercase': true,
      'termBase.jouyouKanji': false,
    },
  },
  creative: {
    proofreading: {
      'typo.checkInBrackets': false,
      'expression.enable': false,
      'termBase.enable': false,
      'length.enable': false,
      'charType.enable': false,
      'notationVariant.enable': false,
      'punctuation.periodBeforeCloseBracket': false,
    },
    advanced: {
      enableWeakExpression: false,
      enableAmbiguousTerm: false,
      enableMissingSubject: false,
      enableMonotonousEnding: false,
      enableSentenceComplexity: false,
      enablePassiveOveruse: false,
      enablePronounMix: false,
    },
    official: { enableBulletPunctuation: false, enableOyobiNarabini: false, enableMatawaWakushikuwa: false },
  },
} as const satisfies Record<string, DocumentPresetSettings>;

export type DocumentPreset = keyof typeof DOCUMENT_PRESETS;

export function isDocumentPreset(value: unknown): value is DocumentPreset {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(DOCUMENT_PRESETS, value);
}

export function getDocumentPreset(value: unknown): DocumentPresetSettings | undefined {
  return isDocumentPreset(value) ? DOCUMENT_PRESETS[value] : undefined;
}
