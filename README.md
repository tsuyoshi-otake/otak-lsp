# otak-lsp

[![VS Marketplace](https://img.shields.io/visual-studio-marketplace/v/odangoo.otak-lsp?label=Marketplace&color=1d4ed8)](https://marketplace.visualstudio.com/items?itemName=odangoo.otak-lsp)
[![VS Code engine](https://img.shields.io/badge/VS%20Code-%5E1.82.0-007acc)](https://code.visualstudio.com/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

VS Code で Markdown やソースコードのコメントを書きながら、日本語の文法や表記をチェックできます。単語は品詞ごとに色分けされ、マウスを重ねると読み・原形・用語の解説が表示されます。

v1.0.32 では、一般文の形態素解析が前版の1.90倍の速さになり、解析プロセスのピークメモリー使用量が45.7%減りました。[測定条件と結果を見る](#形態素解析の速度とメモリー使用量)

> **640組の校正比較で、otak-lsp の検出率（96.7%）は Just Right!7 の検出率（42.7%）を上回りました。**
>
> otak-lsp の校正ルールの改善に使った一般文・技術文と公文書での結果です。未見の文書での優劣は未検証です。
>
> [比較条件と結果を見る](#just-right7-との校正比較) · [例文ごとの判定と見逃しを確認する](docs/just-right-7-round9.md)

## インストールと動作確認

VS Code **1.82.0** 以上で使えます。形態素解析エンジン（kuromoji-optimized）と IPA 辞書を内蔵しているため、MeCab のインストールや API キーの設定は不要です。

**外部通信について**　文法チェック・校正・用語図鑑はローカルで動作します。既定では、単語にマウスを重ねると日本語版 Wikipedia で対象語を検索します。外部への送信を避ける場合は、文書を開く前に [Wikipedia の検索を停止してください](#ホバーと外部通信)。

1. [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=odangoo.otak-lsp) から **otak-lsp** をインストールします。
2. `.md` または `.txt` ファイルに `私はは図書館へ行きます。` と入力します。
3. VS Code の「問題」パネルで、二重助詞 `はは` の指摘を確認します。
4. 「は」を1文字削除すると、保存前に指摘が消えます。

ターミナルからインストールする場合は、次のコマンドを使います。

```sh
code --install-extension odangoo.otak-lsp
```

オフライン環境では、[GitHub Releases](https://github.com/tsuyoshi-otake/otak-lsp/releases/latest) で入手した VSIX ファイルを使えます。拡張機能ビューの「…」から「VSIX からのインストール」を選択してください。

![Markdown の日本語を品詞ごとに色分けした VS Code の編集画面](images/01.png)

## 解析の対象

| ファイル | 既定で解析する範囲 |
| --- | --- |
| Markdown | 本文、見出し、表、コードブロック。インラインコードや URL は除外します。 |
| プレーンテキスト | 文書全体 |
| JavaScript、TypeScript、C、C++、Java、Rust | コメント |
| Python | `#` コメントとドキュメント文字列 |

基本文法に加え、**高度ルール58種**で文体や表記、公文書の書き方、Markdown の構造をチェックします。校正機能では誤字や句読点の重複も検出します。

| チェック項目 | 指摘の例 | 書き換え例 |
| --- | --- | --- |
| 二重助詞 | `私は**は**図書館へ行きます。` | `私は図書館へ行きます。` |
| ら抜き言葉 | `写真が見れます。` | `写真が見られます。` |
| 句点の重複 | `明日も来ます。。` | `明日も来ます。` |
| 見出しの階層 | `# 概要` の直後に `### 手順` | `## 手順` |

指摘に修正案がある場合は、クイックフィックスの「修正案」で内容を確認し、本文を編集します。引用などで原文を残したい場合は、[行ごとに指摘を抑制](#インライン抑制)できます。

[文法ルール一覧](docs/rules.md) · [校正辞書の使い方](docs/proofreading-dictionaries.md) · [全設定と既定値](docs/configuration.md)

## 設定

VS Code の設定で `@ext:odangoo.otak-lsp` を検索すると、この拡張機能の設定だけを表示できます。

### ホバーと外部通信

Wikipedia の検索を無効にするには、`settings.json` に次の設定を追加します。品詞・読み・原形とオフライン用語図鑑は引き続き表示されます。

```json
{
  "otakLsp.hover.enableWikipedia": false
}
```

検索が有効でも、通信に失敗した場合は Wikipedia の要約だけを省略します。拡張機能独自のテレメトリは送信しません。

### Markdown の表とコードブロックを除外する

次の設定で表とコードブロック内の日本語をチェック対象から外せます。片方だけ除外するときは、対象の行だけを指定します。

```json
{
  "otakLsp.markdown.analyzeCodeBlocks": false,
  "otakLsp.markdown.analyzeTables": false
}
```

### よく使う設定

| 設定 | 既定値 | 用途 |
| --- | --- | --- |
| `otakLsp.enableGrammarCheck` | `true` | 文法チェックを切り替えます。 |
| `otakLsp.enableSemanticHighlight` | `true` | 品詞による色分けを切り替えます。 |
| `otakLsp.hover.enableGlossary` | `true` | ホバーに用語図鑑の解説を表示します。 |
| `otakLsp.proofreading.punctuation.duplicatePunctuation` | `true` | 句点や読点が2つ続いたときに指摘します。記号だけの引用と3つ以上の繰り返しは除きます。 |
| `otakLsp.proofreading.punctuation.evenLeader` | `true` | 二点・三点リーダーが奇数個の場合に同じ記号を一つ足す候補を示します。 |
| `otakLsp.proofreading.typo.wordUsage` | `true` | 仮名遣い、誤記、慣用句を確認します。 |
| `otakLsp.proofreading.expression.tariMissing` | `true` | 動作を並べた文で、後の「たり」「だり」の脱落を確認します。 |
| `otakLsp.proofreading.expression.preferPolite` | `false` | 文体の統一チェックで、解説・広報向けに敬体を提案します。 |
| `otakLsp.official.preferKanjiConjunctions` | `false` | 告示・通知向けに接続詞の漢字表記を提案します。 |
| `otakLsp.proofreading.termBase.okuriganaMode` | `public-text` | 複合名詞の送り仮名を文書の種類に合わせます。[公文書の比較例](#公文書の結果) |
| `otakLsp.advanced.tieredExecution.enabled` | `true` | 入力中は軽いルールを実行し、入力が止まったら全ルールを実行します。 |
| `otakLsp.maxDocumentChars` | `1000000` | 解析する文書の文字数の上限です。 |
| `otakLsp.maxNumberOfProblems` | `2000` | 1文書に表示する診断数の上限です。 |

### 用語図鑑カテゴリー（オフライン）

ホバーに表示する分野は `otakLsp.hover.enabledGlossaries` で指定します。

<details>
<summary>用語図鑑と設定用の ID を見る</summary>

| ID | 名称 | 説明 |
|---|---|---|
| `it` | IT用語図鑑 | 開発・運用の基本IT用語（ツール/プロトコル/手法など）。 |
| `otakLspSettings` | otak-lsp設定用語図鑑 | 拡張機能の設定キー/挙動に関する用語。 |
| `cloud` | クラウド用語図鑑 | クラウド全般の概念（IaaS/PaaS、リージョン/AZ、ネットワーク等）。 |
| `backend` | バックエンド用語図鑑 | サーバー/API/バッチ/分散処理などバックエンド実装の用語。 |
| `frontend` | フロントエンド用語図鑑 | ブラウザー/DOM/CSS/ビルドなどフロントエンド実装の用語。 |
| `ddd` | DDD用語図鑑 | ドメイン駆動設計（ユビキタス言語、境界づけられたコンテキスト等）。 |
| `tdd` | TDD用語図鑑 | テスト手法（TDD、モック、テストピラミッド等）。 |
| `pmbok` | PMBOK用語図鑑 | プロジェクト管理（スコープ/品質/リスク/調達など）。 |
| `java` | Java用語図鑑 | Java言語/エコシステム（JVM、Spring等）の用語。 |
| `nextjs` | Next.js用語図鑑 | Next.js固有の概念（ルーティング、RSC等）の用語。 |
| `dotnet` | .NET用語図鑑 | .NET/ASP.NET/CLRなど .NET エコシステムの用語。 |
| `pip` | pip・Python用語図鑑 | Python/pip（パッケージ管理、仮想環境等）の用語。 |
| `npm` | npm用語図鑑 | npm（パッケージ管理、scripts、依存解決等）の用語。 |
| `git` | Git用語図鑑 | Git（ブランチ、マージ、リベース等）の用語。 |
| `security` | セキュリティ用語図鑑 | 脅威/対策の基本（暗号、脆弱性、攻撃手法など）。 |
| `networkHttp` | ネットワーク・HTTP用語図鑑 | ネットワーク/HTTPの基礎（DNS、TLS、ヘッダ等）。 |
| `dbSqlTx` | DB・SQL・トランザクション用語図鑑 | DB/SQL/トランザクション/インデックス等の用語。 |
| `oracle` | Oracle用語図鑑 | Oracle Database（PL/SQL、表領域等）の用語。 |
| `apiDesign` | API設計用語図鑑 | API設計の用語（REST、エラーハンドリング、バージョニング等）。 |
| `devopsCicd` | DevOps・CI/CD・リリース用語図鑑 | CI/CD、リリース、運用改善（DevOps）の用語。 |
| `containersK8s` | コンテナ・Kubernetes用語図鑑 | Kubernetes（Pod、Service、Ingress等）と関連技術の用語。 |
| `linux` | Linux用語図鑑 | Linux（シェル、プロセス、パーミッション等）の用語。 |
| `windows` | Windows用語図鑑 | Windows（PowerShell、レジストリー、サービス等）の用語。 |
| `observabilitySre` | 監視・Observability・SRE用語図鑑 | 監視/ログ/トレースとSRE（SLI/SLO等）の用語。 |
| `distributedSystems` | 分散システム用語図鑑 | 分散システムの基礎（整合性、レプリケーション等）の用語。 |
| `enterpriseArch` | エンタープライズアーキテクチャ用語図鑑 | 全体最適/ガバナンス/標準化などEAの用語。 |
| `performanceCache` | パフォーマンス・キャッシュ用語図鑑 | 性能/キャッシュ（レイテンシ、スループット等）の用語。 |
| `architecturePatterns` | 設計パターン・アーキテクチャ用語図鑑 | 設計パターン/アーキテクチャ（レイヤード、CQRS等）の用語。 |
| `agileProduct` | アジャイル・Scrum・プロダクト用語図鑑 | アジャイル/Scrum/プロダクト開発（Backlog等）の用語。 |
| `aiLlm` | AI/LLM用語図鑑 | AI/LLMの基礎用語（プロンプト、埋め込み等）。 |
| `contractLegal` | 契約・法務（準委任・請負・SLA等）用語図鑑 | 開発委託/契約・法務（SLA、責任分界等）の用語。 |
| `iotEmbedded` | IoT・組み込み用語図鑑 | IoT/組み込み（センサー、通信、MCU等）の用語。 |
| `awsServices` | AWSサービス用語図鑑 | AWSのサービス名と代表的なコンソール用語（リソース/設定項目等）。 |
| `azureServices` | Azureサービス用語図鑑 | Azureのサービス名と代表的なコンソール用語（リソース/設定項目等）。 |
| `gcpServices` | GCPサービス用語図鑑 | GCPのサービス名と代表的なコンソール用語（リソース/設定項目等）。 |
| `ociServices` | OCIサービス用語図鑑 | OCIのサービス名と代表的なコンソール用語（リソース/設定項目等）。 |

</details>

## インライン抑制

指摘を残したくない行では、クイックフィックスの「この行の診断を抑制」を選びます。対象の診断コードを指定したコメントが挿入されます。

手動で書く場合、次の例では直後の1行だけ二重助詞（`double-particle`）の指摘を抑えます。

```markdown
<!-- otak-lsp-disable-next-line double-particle -- 誤文の例をそのまま掲載 -->
私はは図書館へ行きます。
```

| ディレクティブ | 効果 |
| --- | --- |
| `otak-lsp-disable-next-line [コード ...]` | 次の行の診断を抑制 |
| `otak-lsp-disable-line [コード ...]` | 同じ行の診断を抑制 |
| `otak-lsp-disable [コード ...]` | この行以降を抑制 |
| `otak-lsp-enable [コード ...]` | 抑制を解除 |

- 診断コードは空白で区切って複数指定できます。省略すると全コードが対象です。` -- ` の後ろには理由を書けます。
- Markdown では HTML コメント、ソースコードではコメントの先頭に書きます。プレーンテキストでは行頭に書けます。Markdown のコードブロックやソースコードの文字列に書いた例は指示として扱いません。
- コードを指定した `otak-lsp-enable` は同じコードの抑制だけを解除します。全コードを一括で抑制した場合は、コードを省略して解除します。
- コードの書式が不正な場合は指示全体が無効になり、`otak-lsp-invalid-directive` が表示されます。

Markdown の表やコードブロックでは、クイックフィックスが直前に `<!-- otak-lsp-block-line 3 double-particle -->` のようなコメントを挿入します。表の見出し行または開始フェンスを1行目として、指定行の1コードだけを抑制します。行の追加・削除後は行番号を確認してください。

## コマンド

コマンドパレットで `otak-lsp` を検索します。ステータスバーからもオン・オフを切り替えられます。

| コマンド | ID | 動作 |
| --- | --- | --- |
| otak-lsp: ON/OFF切り替え | `otakLsp.toggle` | 文法チェックと色分けをまとめて停止し、再開時に元の組み合わせに戻します。 |
| otak-lsp: 現在のファイルを解析 | `otakLsp.analyzeCurrentFile` | 開いているファイルに全ルールをすぐに適用します。 |
| otak-lsp: セマンティックテーマを選択 | `otakLsp.selectTheme` | `default`、`pastel`、`vivid`、`monochrome`、`nature` から配色を選びます。 |
| otak-lsp: セマンティックテーマを設定 | `otakLsp.setTheme` | 引数でテーマ ID を指定できます。省略すると選択画面が開きます。 |
| otak-lsp: ステータス表示 | `otakLsp.showStatus` | 出力パネルに現在の設定とファイルの情報を表示します。 |
| otak-lsp: サーバーを再起動 | `otakLsp.restartServer` | 言語サーバーを再起動します。 |

## トラブルシューティング

| 症状 | 確認すること |
| --- | --- |
| 指摘が出ない | `otakLsp.enableGrammarCheck` と、`otakLsp.targetLanguages` に対象の言語 ID が含まれるかを確認します。 |
| 色分けされない | `otakLsp.enableSemanticHighlight` と VS Code の `editor.semanticHighlighting.enabled` を確認します。 |
| 長い文書で解析や指摘が省略される | ステータスバーと出力パネルで文字数や診断数の上限に達していないかを確認します。 |
| 解析の状態を調べたい | `otak-lsp: ステータス表示` を実行します。詳細なログは `otakLsp.debugLog` を `true` にして出力パネルの「otak-lsp」で確認します。 |

[不具合や誤検出を報告する](https://github.com/tsuyoshi-otake/otak-lsp/issues)際は、個人情報や機密情報を除いた再現例、ファイルの種類、期待した結果、実際の指摘を添えてください。

## 開発と評価

ビルド、テスト、設定やルールの追加手順は[開発ガイド](CONTRIBUTING.md)にまとめています。

<details>
<summary>文法ルールの評価結果と例文を見る</summary>

<!-- EVALS-START -->
## Evals（評価例）

![評価例一致率](https://img.shields.io/badge/evals-100%25-brightgreen)

評価例の期待結果との一致: 570/570（検出期待 369例、非検出期待 201例）。未実装 0カテゴリは一致率に含めません。

この一致率はコード網羅率や実文書での誤検出率を示すものではありません。
評価は各ルールを直接実行します。常用漢字の検出期待例では固有名詞・人名・地名の除外を無効にしています。表内の例文の改行は空白で表示します。

| Category | Status | Example |
|----------|--------|---------|
| 二重助詞 | PASS | 私がが行く |
| 助詞連続 | PASS | 彼がを見た |
| 動詞-助詞不整合 | PASS | 駅で到着しました。 |
| 冗長な助動詞 | PASS | 問題でです |
| 文体混在 | PASS | これは素敵です。あれは平凡である。 |
| ら抜き言葉 | PASS | 食べれる |
| さ入れ表現 | PASS | 休まさせていただきます。 |
| 二重否定 | PASS | 参加できないわけではありません。 |
| 同じ助詞の連続使用 | PASS | 私は本を彼は読む |
| 接続詞連続使用 | PASS | しかし、Aです。しかし、Bです。 |
| 逆接「が」連続使用 | PASS | 行きますが、Aです。行きますが、Bです。 |
| 全角半角アルファベット混在 | PASS | これはＡＢＣとabcの混在です |
| 弱い表現 | PASS | これは正しいかもしれない |
| 読点過多 | PASS | 私は、今日、朝、昼、夜、と、食事をしました。 |
| 技術用語表記 | PASS | Javascriptを使用します |
| 漢字開き | PASS | 確認して下さい |
| 冗長表現 | PASS | 結果を見ることができます。 |
| 重複表現（同語反復） | PASS | 頭痛が痛い |
| サ変動詞 | PASS | 勉強をする |
| 主語の欠如 | PASS | 田中さんは見積書を作成し、佐藤さんは承認しました。取引先に見積書を送りました。 |
| ねじれ文 | PASS | 私の夢は医者になりたいです |
| 長すぎる文 | PASS | 私は昨日の朝早く起きて朝食を食べてから会社に向かい午前中は会議に出席して午後は資料を作成し夕方には上司に報告して帰宅したが、その日はとても忙しくて大変だったので、帰宅後はすぐに寝てしまい、翌朝目覚めたときには疲れが残っていたのでコーヒーを飲んだ。 |
| 同音異義語 | PASS | 休憩所で急速を取った。 |
| 敬語の誤用 | PASS | 社長がおっしゃられました。 |
| 副詞の呼応 | PASS | 決して行きます |
| 助詞「の」の連続 | PASS | 東京の会社の部長の息子の友達 |
| 修飾語の位置 | PASS | 赤い大きな花 |
| 曖昧な指示語 | PASS | それは問題だ。しかし、それも重要だ。 |
| 曖昧語 | PASS | 早めに提出してください。 |
| 「べき」用法 | PASS | 申請者は本人確認書類を提出するべき。 |
| 受身の多用 | PASS | 報告書が作成された。結果が分析された。結論が導かれた。 |
| 名詞の連続 | PASS | 東京都渋谷区松濤一丁目住所 |
| 接続詞の誤用 | PASS | 晴れた。しかし、外出した。 |
| 文末表現の単調さ | PASS | Aです。Bです。Cです。Dです。 |
| 送り仮名の揺れ | PASS | 愛でる心を表わす |
| 表記ゆれ | PASS | 出来るだけ早く対応します |
| 全角半角数字・記号混在 | PASS | ２０２５年に25件の案件を受注 |
| カタカナ長音 | PASS | メイルを送る |
| 半角カナ | PASS | ﾃｽﾄｱｶｳﾝﾄを作成 |
| 数字表記の混在 | PASS | 二〇二五年に20件受注 |
| スペースと単位 | PASS | CPUは3.2GHzで動作 |
| 括弧・引用符の不一致 | PASS | 彼は「すぐ戻ると言った。 |
| 日付表記ゆれ | PASS | 2025/12/11のデータと2025年12月10日を比較 |
| ハイフン・ダッシュ・チルダ不統一 | PASS | 受付時間 9:00-18:00 |
| 中黒の過不足 | PASS | 設計・・実装・テスト |
| 全角記号混在 | PASS | 時間：10時/場所:会議室 |
| 文末コロン | PASS | これはテストです： |
| 句読点スタイルの混在 | PASS | これは例文です。しかし，これは混在している。 |
| 引用符スタイルの混在 | PASS | 彼は「こんにちは」と言った。彼女は"さようなら"と答えた。 |
| 箇条書き記号の混在 | PASS | ・項目1 - 項目2 * 項目3 |
| 強調記号の混在 | PASS | **太字**と__下線強調__の混在。 |
| 英語表記の大文字小文字混在 | PASS | APIを使用します。apiの設計は重要です。 |
| 単位表記の混在 | PASS | 速度は100km/hで、距離は50キロメートルです。 |
| 人称代名詞の混在 | PASS | 私は開発者です。僕はプログラミングが好きです。 |
| 見出しレベルの飛び | PASS | # タイトル ### サブセクション |
| テーブル列数の不一致 | PASS | \| A \| B \| C \| \|---\|---\| \| 1 \| 2 \| 3 \| |
| コードブロック言語指定の欠落 | PASS | ``` const x = 1; ``` |
| 「及び/並びに」使い分け | PASS | A並びにBを確認する |
| 「又は/若しくは」使い分け | PASS | A若しくはBを選択する |
| 常用漢字外使用 | PASS | 斡旋を依頼する |
| 常用漢字外使用（除外） | PASS | 澤田さん |
| 和暦初年の統一 | PASS | 令和1年に設立 |
| ひらがな連続 | PASS | これはとてもながいひらがなのれんぞくぶんしょうでありますがこのぶんしょうはさらにながくつづきますのでもうすこしながくします |
| カタカナ連続 | PASS | コレハトテモナガイカタカナノレンゾクブンショウデアリマスモット |
| 漢字連続 | PASS | 東京都渋谷区松濤一丁目 |
| 二点・三点リーダーの個数 | PASS | これは‥テストです |
| ダッシュ偶数 | PASS | これは―テストです |
| 疑問符/感嘆符後の空白 | PASS | 申請期限を知っていますか？次のページをご覧ください。 |
| 括弧内句点 | PASS | （以下「基本計画」という） |
| 括弧の入れ子深さ | PASS | （（（（深い括弧）））） |
| 箇条書き句点運用 | PASS | ・申請書の写し。 |
| 文複雑度 | PASS | 本契約に基づき甲が乙に対して負担する債務の履行に関連して生じた損害については、甲は乙に対して、その損害の発生原因の如何を問わず、一切の責任を負わないものとする。 |
| 仮名遣い・誤記 | PASS | つずら折りの山道を歩いた。 |
| 慣用句の確認 | PASS | 急がば走れと考えた。 |
| 「たり」の脱落 | PASS | 休日は本を読んだり、映画を見ます。 |

Last updated: 2026-12-23
<!-- EVALS-END -->

</details>

### Just Right!7 との校正比較

問題を含む文と、その問題を直した文を1組とし、各製品が対象の問題を指摘できた割合を比べました。

| 用途（組数） | otak-lsp | Just Right!7 |
| --- | ---: | ---: |
| 一般文・技術文（400組） | 95.0%（380組） | 22.3%（89組） |
| 告示・通知（200組） | 99.5%（199組） | 72.0%（144組） |
| 解説・広報（40組） | 100%（40組） | 100%（40組） |
| **合計（640組）** | **96.7%（619組）** | **42.7%（273組）** |

otak-lsp が指摘した619組のうち、359組は参考情報としての指摘だけでした。

問題を直した文にも指摘が出たのは、640文のうち otak-lsp が22文、Just Right!7 が94文でした。表記の提案なども含みます。

#### 実際の公文書での誤検出

国の通知や市の案内など10件から抜き出した48箇所のうち、文脈に合わない指摘があったのは **otak-lsp が0箇所、Just Right!7 が10箇所** でした。

比較対象は otak-lsp の改善に使った例文と公文書です。otak-lsp は 2026-12-23 の最終測定値、Just Right!7 は同じ文書での前回の実測値です。

[判定方法・640組の明細](docs/just-right-7-round9.md) ・ [公文書の判定と出典](docs/just-right-7-round9.md#実際の公文書と住民向け案内)

### 形態素解析の速度とメモリー使用量

otak-lsp v1.0.32 では、内蔵の kuromoji-optimized を v1.0.0 から v1.1.0 に更新しました。絵文字や NUL を置き換えずに原文を解析できるようになり、改行直後の絵文字も空白と区別します。

| 測定項目 | v1.0.31 | v1.0.32 | 速度比・削減率 |
| --- | ---: | ---: | ---: |
| 辞書の初期化 | 288.93 ms | 129.28 ms | 2.23倍 |
| 一般文（1,372字） | 1.621 ms | 0.855 ms | 1.90倍 |
| Markdown 原文（1,548字） | 1.416 ms | 0.849 ms | 1.67倍 |
| 長文（23,376字） | 28.62 ms | 12.65 ms | 2.26倍 |
| 辞書の初期化後のメモリー使用量 | 360.1 MiB | 138.6 MiB | 61.5%減 |
| ピークメモリー使用量 | 397.4 MiB | 215.7 MiB | 45.7%減 |

同じ Windows PC で新旧の解析器を交互に各16回起動し、中央値を比較しました。毎回キャッシュを消して1文書当たりの解析時間を測り、解析プロセスの常駐メモリー（RSS）を記録しました。VS Code 全体の使用量や、校正結果が画面に表示されるまでの時間は測定に含みません。

[測定環境・入力文・再現手順](verification/kuromoji/README.md)

## ライセンス

[MIT License](LICENSE) · [第三者の著作物に関する表記](THIRD_PARTY_NOTICES.txt)

[GitHub リポジトリ](https://github.com/tsuyoshi-otake/otak-lsp) · [同じ発行元の拡張機能](https://marketplace.visualstudio.com/publishers/odangoo)
