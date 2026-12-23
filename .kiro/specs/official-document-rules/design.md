# Design Document: 公文書表記ルール

## Overview

公文書（公用文）作成における表記・用語ルールをチェックする機能を実装する。文化審議会建議「公用文作成の考え方」（2022年）および内閣告示を根拠とし、以下の4つのルールを追加する：

1. **「及び/並びに」使い分けルール** - 並列接続詞の階層構造チェック
2. **「又は/若しくは」使い分けルール** - 選択接続詞の階層構造チェック
3. **常用漢字外検出ルール** - 常用漢字表（2136字）に基づく検出
4. **箇条書き句点運用ルール** - 名詞句は句点なし、文は句点ありの運用チェック

これらのルールは既存の `AdvancedRulesManager` に統合し、VSCode設定で個別にON/OFF可能とする。

## Architecture

```mermaid
graph TB
    subgraph "Server Layer"
        ARM[AdvancedRulesManager]
        subgraph "Official Document Rules"
            OYR[OyobiNarabiniRule]
            MWR[MatawaWakushikuwaRule]
            JKC[JouyouKanjiRule]
            BPR[BulletPunctuationRule]
        end
    end
    
    subgraph "Shared Layer"
        AT[advancedTypes.ts]
        JKD[jouyouKanjiData.ts]
    end
    
    ARM --> OYR
    ARM --> MWR
    ARM --> JKC
    ARM --> BPR
    OYR --> AT
    MWR --> AT
    JKC --> AT
    BPR --> AT
    JKC --> JKD
```

## Components and Interfaces

接続詞の使い分けは、[文化審議会「公用文作成の考え方」Ⅱ－1](https://www.bunka.go.jp/seisaku/bunkashingikai/kokugo/hokoku/pdf/93651301_01.pdf#page=33) に従い、同列の項目と階層のある項目を区別する。

両ルールは `officialConjunctions.ts` で同一文内の接続詞を調べ、漢字と仮名の両方を使い分けの判定に含める。形態素がない場合は漢字表記の単独使用のみを調べる。`otakLsp.official.preferKanjiConjunctions` は既定で無効。有効時は仮名書きに漢字を提案し、単独の「ならびに」「もしくは」にはそれぞれ「及び」「又は」の一案に絞る。各ルールの無効設定を優先する。

名詞に挟まれた「並び／に」や、助詞と解析された「および」も接続表現として扱う。形態素の位置が途切れる箇所では結合しない。

### 1. OyobiNarabiniRule（及び/並びに使い分けルール）

```typescript
// server/src/grammar/rules/oyobiNarabiniRule.ts

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  Sentence
} from '../../../../shared/src/advancedTypes';

/**
 * 「及び」「並びに」の使い分けをチェックするルール
 * 
 * 公用文のルール:
 * - 「及び」: 同列の要素の最後を結ぶ（3項以上なら「A、B及びC」）
 * - 「並びに」: 大きな並列（「及び」で結ばれたグループ同士を結ぶ）
 * - 「並びに」は「及び」と組み合わせて使う
 * - 同じ文に「及び」がない「並びに」を指摘する
 */
export class OyobiNarabiniRule implements AdvancedGrammarRule {
  name = 'oyobi-narabini';
  description = '「及び」「並びに」の使い分けをチェックします';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[];
  isEnabled(config: AdvancedRulesConfig): boolean;
}
```

### 2. MatawaWakushikuwaRule（又は/若しくは使い分けルール）

```typescript
// server/src/grammar/rules/matawaWakushikuwaRule.ts

/**
 * 「又は」「若しくは」の使い分けをチェックするルール
 * 
 * 公用文のルール:
 * - 「又は」: 最上位の選択肢の最後を結ぶ（3項以上なら「A、B又はC」）
 * - 「若しくは」: 小さな選択（下位の選択肢を結ぶ）
 * - 「若しくは」は「又は」と組み合わせて使う
 * - 同じ文に「又は」がない「若しくは」を指摘する
 */
export class MatawaWakushikuwaRule implements AdvancedGrammarRule {
  name = 'matawa-wakushikuwa';
  description = '「又は」「若しくは」の使い分けをチェックします';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[];
  isEnabled(config: AdvancedRulesConfig): boolean;
}
```

### 3. JouyouKanjiRule（常用漢字外検出ルール）

```typescript
// server/src/grammar/rules/jouyouKanjiRule.ts

/**
 * 常用漢字表にない漢字を検出するルール
 * 
 * 根拠: 常用漢字表（平成22年内閣告示第2号）
 * - 2136字の常用漢字を基準
 * - 固有名詞は除外オプションあり
 */
export class JouyouKanjiRule implements AdvancedGrammarRule {
  name = 'jouyou-kanji';
  description = '常用漢字表にない漢字を検出します';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[];
  isEnabled(config: AdvancedRulesConfig): boolean;
}
```

### 4. BulletPunctuationRule（箇条書き句点運用ルール）

```typescript
// server/src/grammar/rules/bulletPunctuationRule.ts

import { Token, DiagnosticSeverity } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';
import { stripMarkdownBlockquotePrefix } from '../../../../shared/src/markdownSyntax';

/**
 * 箇条書き句点運用をチェックするルール
 *
 * 公用文の運用（実例・スタイルガイドの整理）:
 * - 名詞句の箇条書き: 句点「。」は付けない
 * - 文の箇条書き: 句点「。」を付ける
 * - 判定が曖昧な場合は診断しない
 * - 末尾が「：」や括弧/引用符閉じの場合は診断しない
 */
export class BulletPunctuationRule implements AdvancedGrammarRule {
  name = 'bullet-punctuation';
  description = '箇条書き項目の句点運用をチェックします';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[];
  isEnabled(config: AdvancedRulesConfig): boolean;
}
```

判定手順の概要：

- 行単位で箇条書きマーカーを検出し、項目本文を抽出する。「-」「*」「+」「番号.」の直後には空白を必要とする。行頭の「・」の直後には空白がなくても検出する
- 複数行にまたがる項目は曖昧とみなし診断しない
- 末尾が「：」「:」または括弧/引用符閉じの場合は診断しない
- トークン列の末尾から有効トークンを取得し、動詞/形容詞/助動詞（です/ます/だ/である等）で文、名詞で名詞句、その他は曖昧として扱う

### 5. 常用漢字データ

```typescript
// shared/src/jouyouKanjiData.ts

/**
 * 常用漢字表（平成22年内閣告示第2号）
 * 2136字
 */
export const JOUYOU_KANJI_SET: Set<string>;

/**
 * 常用漢字外の漢字に対する代替提案
 * key: 常用漢字外の漢字
 * value: { hiragana: ひらがな表記, alternative?: 代替漢字 }
 */
export const NON_JOUYOU_ALTERNATIVES: Map<string, {
  hiragana: string;
  alternative?: string;
}>;
```

### 6. 設定型の拡張

```typescript
// shared/src/advancedTypes.ts に追加

// エラータイプ追加
export type AdvancedGrammarErrorType =
  | ... // 既存のタイプ
  | 'oyobi-narabini'      // 及び/並びに使い分け
  | 'matawa-wakushikuwa'  // 又は/若しくは使い分け
  | 'jouyou-kanji'        // 常用漢字外
  | 'bullet-punctuation'; // 箇条書き句点運用

// 設定追加
export interface AdvancedRulesConfig {
  // ... 既存の設定
  
  // 公文書ルール（Feature: official-document-rules）
  enableOyobiNarabini: boolean;
  enableMatawaWakushikuwa: boolean;
  preferKanjiConjunctions: boolean;
  enableJouyouKanji: boolean;
  enableBulletPunctuation: boolean;
  excludeProperNounsFromJouyouKanji: boolean;
}
```

デフォルト設定では `enableBulletPunctuation` を `true` とし、必要に応じて無効化できるようにする。

## Data Models

### 接続詞検出結果

```typescript
interface ConjunctionMatch {
  type: 'oyobi' | 'narabini' | 'matawa' | 'wakushikuwa';
  position: number;
  length: number;
}
```

### 常用漢字外検出結果

```typescript
interface NonJouyouKanji {
  kanji: string;
  position: number;
  isProperNoun: boolean;
  suggestion?: {
    hiragana: string;
    alternative?: string;
  };
}
```

### 箇条書き項目の検出結果

```typescript
interface BulletItem {
  text: string;
  start: number;
  end: number;
  hasPeriod: boolean;
  classification: 'noun-phrase' | 'sentence' | 'ambiguous';
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: 接続詞検出の完全性

*For any* テキストに「及び」「並びに」「又は」「若しくは」が含まれる場合、該当するルールが有効であれば、すべての出現箇所が検出される。

**Validates: Requirements 1.1, 2.1**

### Property 2: 単独使用警告の正確性

*For any* 文において、「並びに」が含まれ「及び」が含まれない場合、警告が出力される。同様に「若しくは」が含まれ「又は」が含まれない場合も警告が出力される。

**Validates: Requirements 1.3, 2.3**

### Property 3: 常用漢字判定の正確性

*For any* 漢字について、常用漢字表（2136字）に含まれるかどうかの判定が正しい。常用漢字表に含まれる漢字は警告されず、含まれない漢字は警告される。

**Validates: Requirements 3.1, 3.2**

### Property 4: 固有名詞除外オプションの動作

*For any* 固有名詞（人名・地名・組織名）に含まれる常用漢字外の漢字について、除外オプションが有効な場合は警告が抑制される。

**Validates: Requirements 3.4**

### Property 5: 設定によるルール有効/無効の切り替え

*For any* ルールについて、設定でdisabledにした場合は診断が出力されず、enabledにした場合は診断が出力される。

**Validates: Requirements 4.1**

### Property 6: 診断メッセージの品質

*For any* 検出された問題について、診断メッセージには(1)問題の説明、(2)修正案、(3)根拠となる基準名が含まれる。

**Validates: Requirements 1.5, 2.5, 5.1, 5.2, 5.3**

### Property 7: 診断の重要度

*For any* 公文書ルールによる診断は、重要度が「情報」（DiagnosticSeverity.Information）である。

**Validates: Requirements 5.4**

### Property 8: 箇条書き項目の検出

*For any* テキストに箇条書き項目（「-」「*」「+」「番号.」と後続の空白、または行頭の「・」）が含まれる場合、該当ルールが有効であれば項目が検出される。「・」の直後の空白は任意とする。

**Validates: Requirements 6.1**

### Property 9: 名詞句の句点抑制

*For any* 名詞句と判定された箇条書き項目が句点「。」で終わる場合、警告が出力される。

**Validates: Requirements 6.2**

### Property 10: 文の句点要求

*For any* 文と判定された箇条書き項目が句点「。」で終わらない場合、警告が出力される。

**Validates: Requirements 6.3**

### Property 11: 曖昧判定と例外の除外

*For any* 名詞句/文の判定が曖昧な項目、または末尾が「：」や括弧/引用符閉じで終わる項目については診断が出力されない。

**Validates: Requirements 6.4, 6.5**

## Error Handling

### 入力エラー

- 空のテキスト: 診断なしで正常終了
- 日本語以外のテキスト: 該当箇所なしとして処理
- 箇条書き項目の判定が曖昧、または末尾が例外記号の場合: 診断を出力しない

### 設定エラー

- 不正な設定値: デフォルト値にフォールバック
- 設定未定義: デフォルト値（公文書ルールは無効）を使用

### 常用漢字データエラー

- データ読み込み失敗: ルールを無効化し、エラーログを出力

## Testing Strategy

### 単体テスト

各ルールに対して以下のテストを実施：

1. **OyobiNarabiniRule**
   - 「及び」のみの文: 警告なし
   - 「並びに」単独使用: 警告あり
   - 「及び」と「並びに」の正しい組み合わせ: 警告なし
   - 同列の3項以上を「A、B及びC」の形で並列: 警告なし
   - 前の文に「及び」、次の文に「並びに」のみを使用: 次の文の「並びに」を警告

2. **MatawaWakushikuwaRule**
   - 「又は」のみの文: 警告なし
   - 「若しくは」単独使用: 警告あり
   - 「又は」と「若しくは」の正しい組み合わせ: 警告なし
   - 同列の3項以上を「A、B又はC」の形で並列: 警告なし
   - 前の文に「又は」、次の文に「若しくは」のみを使用: 次の文の「若しくは」を警告

3. **JouyouKanjiRule**
   - 常用漢字のみ: 警告なし
   - 常用漢字外を含む: 警告あり
   - 固有名詞除外オプション: 設定に応じた動作

4. **BulletPunctuationRule**
   - 行頭の「・」の直後が空白あり、なしのいずれでも句点の診断が一致
   - 名詞句の箇条書き + 句点あり: 警告あり
   - 名詞句の箇条書き + 句点なし: 警告なし
   - 文の箇条書き + 句点なし: 警告あり
   - 文の箇条書き + 句点あり: 警告なし
   - 末尾が「：」や括弧/引用符閉じ: 診断なし

### プロパティベーステスト

fast-checkを使用し、各プロパティに対して30回のテストを実施：

- **Property 1**: ランダムなテキストに接続詞を挿入し、検出を確認
- **Property 2**: 「並びに」「若しくは」を含むが対応する接続詞を含まないテキストで警告を確認
- **Property 3**: ランダムな漢字に対して常用漢字判定を確認
- **Property 5**: 設定のON/OFFを切り替えて診断の有無を確認
- **Property 6**: 診断メッセージの内容を確認
- **Property 7**: 診断のseverityを確認
- **Property 8**: 箇条書き項目の検出を確認
- **Property 9**: 名詞句の句点抑制を確認
- **Property 10**: 文の句点要求を確認
- **Property 11**: 曖昧判定と例外除外を確認
