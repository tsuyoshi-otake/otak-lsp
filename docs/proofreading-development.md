# 校正ルールを変更したときの短い検証

リポジトリ直下で次を実行すると、変更に関係するテストを選び、重複を除いて順番に実行します。

```sh
npm run check:proofreading-change
```

対象はステージ前・ステージ済み・未追跡のファイルです。Git で無視した未追跡ファイルは除きます。コミット済みの変更や、共同作業中に自分が触る範囲だけを確認するときはファイルを明示してください。

## 小さく直して確かめる

1. 実装ファイルを指定して、実行対象と警告を確認します。

   ```sh
   npm run check:proofreading-change -- --list server/src/grammar/caseParticleRelations.ts
   ```

2. 失敗を再現するテストと、誤指摘を避けたい正用例を追加し、そのテストだけ実行します。

   ```sh
   npm run check:proofreading-change -- server/src/grammar/rules/predicateAgreement.test.ts
   ```

3. 修正後は実装ファイルを指定し、周辺のテストを含めて再確認します。空白区切りで複数のファイルも指定できます。

   ```sh
   npm run check:proofreading-change -- server/src/grammar/caseParticleRelations.ts server/src/grammar/checker.ts
   ```

ファイル指定時は Git 差分を使いません。リポジトリからの相対パスを指定します。Windows の `\` 区切りも使用できます。PowerShell で npm の実行ポリシーに制約がある場合は `npm.cmd` を使えます。

## テストの選び方

実装と同名の `.test.ts` と `.property.test.ts` に加え、次の分野では利用側の代表テストも選びます。テストファイル自体を指定した場合は、そのファイルだけを選びます。

| 変更対象 | 代表テストの例 |
| --- | --- |
| 技術用語と用語辞書 | `technicalMeanings`、`technicalSpelling`、`termNotationContext` |
| [辞書外の用語予測](technical-context.md)・計算と測定条件 | `technicalPrediction`、`technicalDimensions`、`contextualTerms` など。変更対象に応じて選択 |
| 誤字・脱字、慣用句 | `wordUsageRule`、`wordUsageSpelling`、`idiomUsage`、`idiomSpelling` |
| 公文書 | `civicUsage`、`civicNotation`、`documentReferences`、`officialDocumentRules.property` |
| 同音異義語 | `homophoneRule`、`homophoneSemanticMatcher`、名詞・動詞の用例テスト |
| 助詞・活用・敬語 | `contextualParticleRule`、`predicateAgreement`、`verbConjugationRule`、`honorificErrorRule` |

ファイル名と対応表から選ぶので、間接的な依存関係は網羅しません。警告に出た変更には、関連するテストを明示して補ってください。新しい分野を追加するときは [対応表](../scripts/check-proofreading-change.cjs) と [選択テスト](../scripts/check-proofreading-change.test.cjs) を一緒に更新します。

## 実行時間と終了値

Jest は `--runInBand` と `--runTestsByPath` で一度だけ起動します。テストケースごとの既定上限は20秒、Git と全テストを合わせた上限は120秒です。終了時に経過時間を表示します。全体の上限はミリ秒で変更できます。

```sh
npm run check:proofreading-change -- --timeout-ms 180000
```

| 終了値 | 意味 |
| --- | --- |
| 0 | 選択したテストが成功。一覧表示だけの場合と Git 差分が空の場合も 0 で終了します。 |
| 2 | 引数エラー、起動エラー、変更があるのに対象テストが 0 件のいずれかです。 |
| 124 | 制限時間を超えたため実行を打ち切りました。 |
| 子プロセスの終了値 | Git またはテストが失敗しました。シグナルによる終了は 1 とします。 |

一部のファイルだけが未対応の場合は警告して、選択できたテストを実行します。**この結果だけで全体の回帰確認は完了しません。** 変更を仕上げる際は [開発ガイド](../CONTRIBUTING.md) に従い、次の検証を実行します。

```sh
npm run lint
npm run check:consistency
npm test
```

## 訂正の種類ごとに1組だけ測る

実際の診断まで短時間で確認するには、ビルド後に次を実行します。第26回の技術用語の取り違えなら、30,000組から各型の先頭の1組を取り出し、誤文と対照文を合わせた800文書を現行の言語サーバーで解析します。

```powershell
npm.cmd run compile
node --max-old-space-size=6144 --heap-growing-percent=30 verification/proofreading/representatives.cjs 26 用語の取り違え
```

分割保存した回の番号と、分野または誤りの種類を指定します。最後の引数を省くと全分野が対象です。ハッシュを確認してから、保存した当時の診断と今回の診断を比較します。`gained` は今回だけ一致した組、`lost` は以前だけ一致した組、`control` は対照文に指摘が出た組です。解析中の一時ファイルは終了時に削除します。

繰り返し調整した問題は開発用として扱います。同じ型でも周辺語によって成否が変わるため、少数の例から全体の一致率や新しい文での精度は推定できません。

## 同じ原稿で大規模な測定を続ける

[第29回の検証手順](proofreading-round29.md)に従って第28回の入力を一度だけ復元します。ファイル名は `part-000.jsonl` などとし、1行を1組とします。初回は全区画を測定します。次回以降は、同じ入出力フォルダーを指定すると、完了した区画のハッシュを照合して未完了分や壊れた出力だけを再測定します。

```powershell
$dir = Join-Path $HOME 'tmp/otak-round28'
node --max-old-space-size=6144 --heap-growing-percent=30 verification/proofreading/batch.cjs "$dir/input" "$dir/cache" 4
```

- 最後の数値は同時に起動する言語サーバーの上限です。1～10で指定でき、省略時は3です。メモリーに余裕がなければ減らしてください。
- 変更を反映するには先に `npm run compile` を実行します。ビルド、辞書、モデル、測定スクリプト、ロックファイル、Node.jsの版や起動引数が変わると別の保存先になります。測定中の再ビルドや同じ保存先への同時実行は避けてください。
- 完了すると区画順に結果を並べたJSONファイルのパスを `record` として出力します。中断時には書きかけのファイルを完了分として使いません。実行時間やメモリーを測り直す目的なら、未使用の保存先を指定してください。
- キャッシュには入力原文と診断が含まれます。リポジトリの外に保存し、検証終了後は不要な作業用フォルダーを片付けます。
