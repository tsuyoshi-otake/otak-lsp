# コントリビューションガイド

## 開発を始める

1. `npm ci` でロックファイルに従って依存関係をインストールします。
2. `npm run compile` で拡張機能をビルドします。
3. VS Code でリポジトリを開き、F5 キーで拡張機能の開発ホストを起動します。

クライアントの入口は `client/src/extension.ts`、言語サーバーの入口は `server/src/main.ts`、共通型は `shared/src/` にあります。VSIX を作成するには `npm run package` を実行します。

## 校正ルールを反復して確認する

`npm run check:proofreading-change -- --list` で変更に関連するテストを確認し、`npm run check:proofreading-change` で実行できます。ファイルを指定した短い確認と大規模な測定の再開手順は[校正の開発ガイド](docs/proofreading-development.md)を参照してください。

## ドキュメントの更新

| ドキュメント | 参照元 | 生成 | 検証 |
|---|---|---|---|
| `docs/configuration.md`（全設定） | `package.json` の `contributes.configuration` | `npm run docs:config` | `npm run check:config` |
| `docs/rules.md`（全ルール） | `server/src/grammar/advancedRuleRegistry.ts` / `checker.ts` | `npm run docs:rules` | `npm run check:rules` |
| 用語図鑑カテゴリ（README表） | `server/src/hover/generatedGlossaryData/` ほか辞書データ | （手動） | `npm run audit:glossary -- --strict` |
| [README の評価例](README.md#開発と評価) | `server/src/grammar/evals/ng-examples-data.ts` | `npm run evals:update-readme` | `npm run evals` |

`npm run check:consistency` で設定・ルール・用語図鑑をまとめて検証できます。README の評価例は `<!-- EVALS-START -->` と `<!-- EVALS-END -->` の間が自動更新されます。

## よくある変更の手順

### 設定（`otakLsp.*`）を追加・変更したとき

1. `package.json` の `contributes.configuration.properties` に追加する
2. `npm run docs:config` で `docs/configuration.md` を再生成する
3. ランタイム既定値（`shared/src/**` の DEFAULT_*）と package.json の `default` が一致しているか確認する
4. 代表的な設定なら README の設定表にも追記する（完全版は生成物に任せる）

### 文法ルールを追加・変更したとき

1. ルール実装を追加し、`advancedRuleRegistry.ts` の `createDefaultAdvancedRules()` に登録する
2. ルールの `isEnabled()` が参照する設定キーを `package.json` に追加する
3. `npm run docs:rules` で `docs/rules.md` を再生成する
4. ルール数が変わる場合は README の「高度ルールN種」も更新する
   （`rulesCount.readme.test.ts` が一致を強制します）
5. `ng-examples-data.ts` に評価例を追加し、`npm run evals:update-readme` で README に反映する

### 用語図鑑カテゴリを追加・変更したとき

1. 辞書データ（`generatedGlossaryData/` など）と `GlossaryId` 型・`GLOSSARY_GROUPS` を追加する
2. `package.json` の `enabledGlossaries` enum と README の用語図鑑表を更新する
3. `npm run audit:glossary` で 型/データ/enum/README の整合性を確認する
   - データを伴わない「整備中」カテゴリは `scripts/audit-glossary.ts` の `KNOWN_EMPTY_TYPED`
     allowlist に入れる。データを追加したら allowlist から外す（`--strict` が残置を検出します）

## コミット前のチェック

```bash
npm run lint
npm run check:consistency
npm test
```

README 自体も文法チェックの回帰テストに使います。編集前に次のテストが通ることを確認してください。

```bash
npm test -- --runInBand --runTestsByPath server/src/grammar/readme.regression.test.ts
```

編集後にテストが失敗したら、`npm run check:readme` で指摘箇所を確認します。行番号の移動や例文の変更など、差分を説明できる場合だけ上のコマンドに `--updateSnapshot` を加えて更新します。

## 大きな機能追加

このリポジトリは Kiro 流の仕様駆動開発（`.kiro/specs/`）を採用しています。
新しい文法ルール群のような、診断の挙動を大きく変える機能は、
`/kiro:spec-init` から仕様→設計→タスクの順で進めることを推奨します。

## インライン抑制ディレクティブ

[インライン抑制](README.md#インライン抑制)は `server/src/grammar/suppressionDirectives.ts` が原文から読み取ります。
拡張機能本体（`documentAnalyzer`）と README の診断（`check-readme`、`readme.regression`）は同じ抑制処理を使います。
