/**
 * Katakana Chouon Rule
 * カタカナ長音チェッカー
 * Feature: remaining-grammar-rules
 * Task: 17. カタカナ長音チェッカーの実装
 * 要件: 15.1, 15.2, 15.3
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';

/**
 * 長音の揺れパターン（誤 -> 正）
 * Map<非標準形, 標準形>
 */
const CHOUON_VARIANTS: Map<string, string> = new Map([
  // 長音欠落パターン（JIS規格では長音符を付けることを推奨）
  ['サーバ', 'サーバー'],
  ['コンピュータ', 'コンピューター'],
  ['ユーザ', 'ユーザー'],
  ['ブラウザ', 'ブラウザー'],
  ['フォルダ', 'フォルダー'],
  ['プリンタ', 'プリンター'],
  ['スキャナ', 'スキャナー'],
  ['モニタ', 'モニター'],
  ['ルータ', 'ルーター'],
  ['コントローラ', 'コントローラー'],
  ['マネージャ', 'マネージャー'],
  ['エンジニア', 'エンジニアー'],  // これは議論あり、通常はエンジニアが正しい
  ['ドライバ', 'ドライバー'],
  ['メモリ', 'メモリー'],
  ['カテゴリ', 'カテゴリー'],
  ['エントリ', 'エントリー'],
  ['ディレクトリ', 'ディレクトリー'],
  ['ライブラリ', 'ライブラリー'],
  ['レジストリ', 'レジストリー'],
  ['ヒストリ', 'ヒストリー'],
  ['ストーリ', 'ストーリー'],
  ['ファクトリ', 'ファクトリー'],
  ['インベントリ', 'インベントリー'],
  ['ギャラリ', 'ギャラリー'],
  ['バッテリ', 'バッテリー'],
  ['プロパティ', 'プロパティー'],
  ['セキュリティ', 'セキュリティー'],
  ['ユーティリティ', 'ユーティリティー'],
  ['アクセサリ', 'アクセサリー'],
  ['スケジューラ', 'スケジューラー'],
  ['ハンドラ', 'ハンドラー'],
  ['コンパイラ', 'コンパイラー'],
  ['インタプリタ', 'インタプリター'],
  ['デバッガ', 'デバッガー'],
  ['エディタ', 'エディター'],
  ['クリエイタ', 'クリエイター'],
  ['オペレータ', 'オペレーター'],
  ['インジケータ', 'インジケーター'],
  ['イテレータ', 'イテレーター'],
  ['ジェネレータ', 'ジェネレーター'],
  ['シミュレータ', 'シミュレーター'],
  ['エミュレータ', 'エミュレーター'],
  ['アクセラレータ', 'アクセラレーター'],
  ['レギュレータ', 'レギュレーター'],
  ['センサ', 'センサー'],
  ['プロセッサ', 'プロセッサー'],
  ['トランジスタ', 'トランジスター'],
  ['レジスタ', 'レジスター'],
  ['フィルタ', 'フィルター'],
  ['アダプタ', 'アダプター'],
  ['コネクタ', 'コネクター'],
  ['コンバータ', 'コンバーター'],
  ['インバータ', 'インバーター'],
  ['スピーカ', 'スピーカー'],
  ['プレイヤ', 'プレイヤー'],
  ['レイヤ', 'レイヤー'],
  ['パラメタ', 'パラメーター'],
  ['パラメータ', 'パラメーター'],
  ['カウンタ', 'カウンター'],
  ['ポインタ', 'ポインター'],
  ['キャラクタ', 'キャラクター'],
  ['セパレータ', 'セパレーター'],
  ['デリミタ', 'デリミター'],
  ['マーカ', 'マーカー'],
  ['トリガ', 'トリガー'],
  ['スライダ', 'スライダー'],
  ['ホルダ', 'ホルダー'],
  ['バインダ', 'バインダー'],
  ['ローダ', 'ローダー'],
  ['リーダ', 'リーダー'],
  ['ライタ', 'ライター'],
  ['ヘルパ', 'ヘルパー'],
  ['ワーカ', 'ワーカー'],
  ['パーサ', 'パーサー'],
  ['レンダラ', 'レンダラー'],
  ['ビルダ', 'ビルダー'],
  ['ランナ', 'ランナー'],
  ['スキャナ', 'スキャナー'],
  ['プランナ', 'プランナー'],
  ['デザイナ', 'デザイナー'],
  ['コンテナ', 'コンテナー'],
  ['リスナ', 'リスナー'],
  ['オーナ', 'オーナー'],
  ['パートナ', 'パートナー'],
  ['メンバ', 'メンバー'],
  ['ナンバ', 'ナンバー'],
  ['メータ', 'メーター'],
  ['データ', 'データー'], // これは議論あり、通常はデータが正しい

  // メールの揺れ
  ['メイル', 'メール'],
  ['Ｅメイル', 'Eメール'],
  ['イーメイル', 'イーメール'],

  // その他の誤用パターン
  ['デフォルトー', 'デフォルト'],
  ['スケールー', 'スケール'],
  ['インストールー', 'インストール'],
  ['アンインストールー', 'アンインストール'],
]);

// 「データ」「エンジニア」など、長音なしが正しいもの（除外リスト）
const EXCEPTIONS: Set<string> = new Set([
  'データ',
  'エンジニア',
  'アイデア',
  'エリア',
  'メディア',
  'クリア',
  'インテリア',
  'フロンティア',
  'ボランティア',
  'キャリア',
]);

// 製品名の一部や画面で選ぶラベルを本文の表記に合わせて変更しない。
function isLabel(text: string, start: number, end: number): boolean {
  if (/[A-Za-zＡ-Ｚａ-ｚ]/u.test(text[start - 1] ?? '') ||
      /[A-Za-zＡ-Ｚａ-ｚ0-9０-９]/u.test(text[end] ?? '')) return true;
  const before = text.slice(Math.max(0, start - 24), start);
  const after = text.slice(end, end + 24);
  if (!/[「『【［\[][^「『【［\]］】』」。\n]*$/u.test(before)) return false;
  return /^[^「『【［\]］】』」。\n]*[」』】］\]](?:ボタン|タブ|メニュー|欄|画面|を(?:選|押|クリック|タップ|開)|から(?:選|開))/u.test(after);
}

/**
 * カタカナ長音チェッカー
 */
export class KatakanaChouonRule implements AdvancedGrammarRule {
  name = 'katakana-chouon';
  description = 'カタカナ長音の欠落・過剰を検出し、標準形を提案します';

  /**
   * 標準形を取得
   */
  getStandardForm(variant: string): string | null {
    // 除外リストに含まれる場合はnullを返す
    if (EXCEPTIONS.has(variant)) {
      return null;
    }
    return CHOUON_VARIANTS.get(variant) ?? null;
  }

  /**
   * テキスト内の長音の揺れを検出
   */
  detectVariants(text: string): Array<{ variant: string; standard: string; index: number }> {
    const results: Array<{ variant: string; standard: string; index: number }> = [];

    // 語の一部だけを直すと、未知の派生語や製品名の途中に長音を挿入してしまう。
    // 連続する表記全体を一度ずつ照合すれば、包含関係の探索や重複除去も要らない。
    for (const match of text.matchAll(/Ｅ?[ァ-ヺー]+/gu)) {
      const standard = this.getStandardForm(match[0]);
      if (standard && !isLabel(text, match.index, match.index + match[0].length)) {
        results.push({ variant: match[0], standard, index: match.index });
      }
    }
    return results;
  }

  /**
   * 文法チェックを実行
   */
  check(_tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const variants = this.detectVariants(context.documentText);

    // 語中の全角ハイフンと長音符の取り違え。同じ語の通常表記が併存するときだけ促す。
    const text = context.documentText;
    // 長音の有無を両方許す業界用語には、同一文書に両表記が現れた場合のみ統一を提案する。
    const words = [...text.matchAll(/[ァ-ヺー]{3,}/gu)]
      .filter(m => !isLabel(text, m.index, m.index + m[0].length));
    const forms = new Set(words.map(m => m[0]));
    for (const match of words) {
      if (!match[0].endsWith('ー') && !CHOUON_VARIANTS.has(match[0]) && !EXCEPTIONS.has(match[0]) &&
          forms.has(match[0] + 'ー')) {
        diagnostics.push(new AdvancedDiagnostic({
          range: {
            start: { line: 0, character: match.index! },
            end: { line: 0, character: match.index! + match[0].length }
          },
          message: '同じ語の末尾に長音符のある表記も使われています。統一するか確認してください。',
          severity: DiagnosticSeverity.Information,
          code: 'katakana-chouon',
          ruleName: this.name,
          suggestions: [match[0] + 'ー']
        }));
      }
    }
    if (text.includes('－')) {
      const forms = new Set<string>();
      for (const match of text.matchAll(/(?=([ァ-ヴー]{2}ー[ァ-ヴ]))/gu)) forms.add(match[1]);
      for (const match of text.matchAll(/([ァ-ヴー]{2})－(?=[ァ-ヴ])/gu)) {
        const index = match.index! + match[1].length;
        if (forms.has(match[1] + 'ー' + text[index + 1]) && !isLabel(text, match.index, index + 2)) {
          variants.push({ variant: '－', standard: 'ー', index });
        }
      }
    }
    for (const item of variants) {
      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: item.index },
          end: { line: 0, character: item.index + item.variant.length }
        },
        message: `カタカナ表記「${item.variant}」は「${item.standard}」が標準的です。`,
        code: 'katakana-chouon',
        ruleName: this.name,
        suggestions: [`「${item.standard}」に変更する`]
      }));
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableKatakanaChouon;
  }
}
