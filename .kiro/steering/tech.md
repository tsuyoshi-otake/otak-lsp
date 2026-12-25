---
inclusion: always
---

# 技術スタック

## アーキテクチャ

**Language Server Protocol (LSP)** ベースのクライアント/サーバーアーキテクチャ

- **クライアント**: VSCode拡張機能（extension.ts）
- **サーバー**: 言語サーバー（main.ts）
- **共有**: 型定義とインターフェース
- **MCP**: stdio MCPサーバー（LSP診断のプロキシ）

## コア技術

- **言語**: TypeScript 5.3+
- **ランタイム**: Node.js 18+
- **言語サーバーのメモリー**: 長文用にヒープ上限6,144 MiBを維持し、連続解析での増加を抑えるため `--heap-growing-percent=30` を指定する。配布版の性能試験でも `measure.cjs` を同じ引数で起動する。
- **ビルドツール**: esbuild
- **形態素解析**: kuromoji-optimized（kuromoji.jsフォーク版、IPA辞書内蔵、高速化済み）
- **名詞の文脈判定**: `server/src/contextualNouns/` の専用ワーカーが日本語ModernBERT 2種をONNX Runtime WebのWASMでローカル実行。検出は1段、候補比較は5段。ビルド時に重みの版を照合し、語彙・読みのバイナリ索引とIPADIC圧縮品詞表を生成。配布資材と再生成手順は [名詞校正](../../docs/contextual-nouns.md) を参照

## 主要ライブラリ

| ライブラリ | 用途 |
|-----------|------|
| vscode-languageserver | LSPサーバー実装 |
| vscode-languageclient | LSPクライアント実装 |
| kuromoji-optimized | 日本語形態素解析（高速化フォーク版） |

## 開発標準

### 型安全性
- TypeScript strict mode使用
- 明示的な型定義（`shared/src/types.ts`）
- `any`型の使用禁止

### コード品質
- ESLint + TypeScript ESLint
- Jest + ts-jest によるテスト
- Property-Based Testing（fast-check）

### テストパターン
- 単体テスト: `*.test.ts`
- 統合テスト: `*.integration.test.ts`
- プロパティベーステスト: `*.property.test.ts`
- PBT実行回数: 30回（fast-check numRuns: 30）

## 開発環境

### 必須ツール
- Node.js 18+
- VSCode 1.82+

### 主要コマンド
```bash
# ビルド
npm run compile

# テスト
npm test

# 開発モード（ファイル監視）
npm run watch

# パッケージ作成
npm run package

# Evals実行
npm run evals
```

## 重要な技術的決定

### 形態素解析と位置計算
- kuromoji-optimized v1.4.0 の既定の IPADIC を使い、公開APIに原文を渡す。配布用の品詞表は同版付属の packFeatures.js で圧縮する。未知語の処理とサロゲートペア・NULの扱いは解析器に任せる
- `word_position` は1始まりでサロゲートペアを1文字と数える。LSP用の0始まりのUTF-16位置は、原文とトークンの表層形を順に照合して求める

### セマンティックトークン
- 品詞タイプ: noun, verb, adjective, particle, adverb, other
- 非同期解析完了後に`workspace/semanticTokens/refresh`を発行

### 文分割モード
- strict: 改行を常に区切りとして扱う
- normal: 文脈を考慮（推奨）
- loose: 段落区切り（空行）のみ

### 段階実行（Tiered Execution）
- 入力中（typing）: 軽量ルールのみ実行（低レイテンシ）
- アイドル/保存時: 全ルールを実行（完全な解析）
- `analysisScheduler.ts`がスケジューリングを管理
- 設定: `tieredExecution.enabled`, `tieredExecution.idleDelayMs`

### 校正設定システム（Proofreading）
- 既存の `video-default`, `custom` に加え、一般文章、メール、告示・通知、解説・広報、技術文書、創作の既定値を `shared/src/proofreadingPresets.ts` で管理する。クライアントで設定の明示値を区別し、サーバーで文書ごとに反映する。
- 一括修正は同じ文書・版の公開済み診断に基づき、差分確認後に適用する。変更・設定更新・文書終了時に古い診断を修正対象から外す。
- カテゴリ別の細粒度制御（typo, termBase, expression, charType, length等）
- advanced設定との統合方式: `override`（校正優先）/ `merge`（OR統合）

### 用語図鑑（Glossary）
- 30以上のドメイン別オフラインIT用語辞書
- ホバー時にWikipediaサマリーと併せて表示
- カテゴリ単位での有効/無効制御

---
_技術標準とパターンに焦点。全依存関係のリストではない_
