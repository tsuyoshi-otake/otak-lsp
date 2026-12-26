# 語義辞書にない技術用語を予測する

技術文書で、文脈に合わない語を別の用語に直せる場合があります。既存の用語表記チェックと Web 技術用語辞書が有効なときに動き、候補は確認用として表示します。自動で一括修正する対象からは外しています。本文を外部に送らず、利用中の学習やモデルの追加ダウンロードも行いません。

## 候補が出るまで

> 蒼粒を収集する素子を「蒼粒収集素子」、朱粒を放出する素子を「朱粒収集素子」と呼ぶ。

最初の説明と名前の対応から、二つ目の名前は「朱粒放出素子」と組み立てられます。二つ目の説明だけなら、命名の規則を確かめられないため、この提案を控えます。

1. [用語表記ルール](../server/src/grammar/rules/termNotationRule.ts)がコードや HTML タグなどの検査範囲を管理します。[文書内の定義と語義の照合](../server/src/dictionaries/contextualTerms.ts)を優先し、同じ箇所への重複提案を避けます。
2. [量と単位](../server/src/dictionaries/technicalDimensions.ts)や[名称の構成](../server/src/dictionaries/technicalComposition.ts)を文から直接読み取れる場合は、単位を換算したり、経路の順序や略称の構成を調べたりします。対象範囲を含めて答えを導き、量と構成の両方から提案が出た場合は判定を見送ります。
3. ほかの文では、[説明対象を選ぶ処理](../server/src/dictionaries/technicalLocation.ts)が「何をそう呼ぶのか」「どの手段を使うのか」「何を算出したのか」を調べます。名称の候補を検索する前に、対象を一つに絞ります。複数の解釈が拮抗したときは、ほかの語を順番に書き換えて試すことはしません。
4. [対象を伏せた説明](../server/src/dictionaries/technicalContextFeatures.ts)を作り、[関係から作れる名称](../server/src/dictionaries/technicalRelationsGenerator.ts)、[複数の性質で区別できる名称](../server/src/dictionaries/technicalAttributes.ts)、正用例、公開記事の順に調べます。例えば「一件ずつデータが届くたびに重みを更新する」なら「オンライン学習」が候補になります。原稿固有の装置名など、変更に関係しない部分は残します。
5. [予測処理](../server/src/dictionaries/technicalPrediction.ts)が候補を一度だけ仮に適用します。さらに訂正が生じる案は表示しません。診断範囲は最初の原稿上の UTF-16 位置です。

### 文脈の重みを使う条件

正用例と公開記事の索引では、説明に含まれる隣り合った2文字から語を逆引きします。繰り返しを除き、同じ複合語に由来する断片をひとまとめにします。原語にも同じ方法で点数を付け、原語や次点の候補を十分に上回った場合だけ提案します。公開記事で分野が近いだけでは不十分です。定義文での語形と記事分野の一致や、片仮名の一字違いも確かめます。

正用例と公開記事で判断が割れ、記事側に元の名称を支持する複数の強い根拠があれば、正用例に基づく変更は見送ります。例えば「二進法の一桁の情報量を表す単位はビットだ」では、用例の一部が「バイト」に近くても「ビット」を残します。

作業報告のように定義が省略された文では、ほかに対象を示す構文がなく、5～32文字の独立した片仮名語が一つだけある場合に限り、公開記事を使って一字の脱落・余分な一字・一字違いを調べます。綴りが似ている別の用語を誤って提案する可能性は残ります。

例として「導線の断面を単位時間に通過する電荷の量」を「試験機7241電圧」と呼んだときは、正用例から「電流」を取り出し、「試験機7241電流」を提案できます。「電圧と電流を記録する」だけでは、どちらを直すかを決められません。[境界条件のテスト](../server/src/dictionaries/technicalPrediction.test.ts)では機器番号を毎回変えて候補と位置を検証します。

### 適用範囲と限界

- 名称の性質・用途には定義済みの知識を使います。部分を合成できない独立した新語や、分野固有の背景知識が必要な呼称を自由に生成することはできません。文脈を読み違えた候補が出る場合もあります。
- 予測を試す範囲は9～240 UTF-16単位です。統計による検索には、重複を除いた手掛かりが2～26群ある説明を使います。綴りの判定やほかの文法チェックにはこの制限を適用しません。
- 「辞書外」は同梱の語義辞書と検索対象の用語図鑑にないことです。「未出」は過去の問題に同じ文字列の訂正がないことです。公開記事や規則に同じ語が登場する可能性があります。


## 予測に使う二つの重み

| ファイル | 情報源 | 出力語 | 重みの数 | バイト数 |
| --- | --- | ---: | ---: | ---: |
| `weights.bin` | 日本語版ウィキペディアの83,831記事 | 137,634 | 2,723,794 | 17,467,237 |
| `usage.bin` | 第24～27回の技術用語の対照文65,983件 | 1,127 | 20,217 | 137,956 |

[日本語版ウィキペディアの2026年12月1日版](https://dumps.wikimedia.org/jawiki/20261201/)から、分野と記事名の条件に合う記事を取り出しました。見出しや強調された語を中心に、近くに出現する語の頻度、記事全体に広く出現する語の頻度、所属分野を集計しました。全記事の本文や説明を配布物に含める必要はありません。出力語と統計量を収めたファイルおよび記事IDは [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) で提供します。[帰属表示と改変内容](../resources/technical-context/NOTICE.txt)に記事ごとの出典の調べ方があります。

正用例は、正しい用語の出現が一度だけの文から取り出しました。語の位置を伏せて特徴を数え、複数の文でその語と特に強く結び付くものを残しています。誤用と正用の対応表や原文は重みに含みません。第28回の原文は重みの学習から外しています。第29回は第28回の結果を見て判定規則を調整した回帰試験です。

[読込処理](../server/src/dictionaries/termContextWeights.ts)では、ファイル内の語と手掛かりを二分探索し、1特徴につき最大160個の重みを読みます。文書をまたいで保持するのは読み取り専用の統計だけです。索引を開けない場合も、文中の計算や順序に基づく名称の組み立ては利用できます。ビルド時に [SHA-256](../resources/technical-context/manifest.json) を照合します。

## 開発者向けの再生成手順

通常のビルドには同梱のファイルを使用します。再生成には Python 3.13 の標準ライブラリと、このリポジトリの Node.js 環境を使います。原本の取得、展開した中間ファイルの保存には別途空き容量が必要です。

1. 新しい作業フォルダーを作り、日本語版ダンプの `jawiki-20261201-pages-articles1.xml-p1p114794.bz2` から `jawiki-20261201-pages-articles6.xml-p4307948p5327777.bz2` までの7ファイルを入れます。末尾の番号6には2ファイルあります。配布元が版を更新しても別の版に差し替えないでください。
2. リポジトリ直下で次を実行します。`extract.py` は原本の配布時のハッシュ、`contexts.cjs` は保存した試験記録のハッシュを確認します。

```powershell
$dir = Join-Path $HOME 'tmp/otak-technical-context'
$archives = [IO.Directory]::GetFiles($dir, 'jawiki-20261201-pages-articles?.xml-*.bz2') | Sort-Object
if ($archives.Count -ne 7) { throw '分割原本が不足しています' }
$files = @()
foreach ($archive in $archives) {
    $part = Join-Path $dir ('source' + ($files.Count + 1) + '.jsonl')
    python scripts/technical-context/extract.py $archive $part
    if ($LASTEXITCODE) { throw '抽出できませんでした' }
    $files += $part
}
python scripts/technical-context/train.py "$dir/weights.bin" @files
node scripts/technical-context/contexts.cjs "$dir/positive.jsonl"
python scripts/technical-context/train.py --usage "$dir/positive.jsonl" "$dir/usage.bin"
Get-FileHash -Algorithm SHA256 "$dir/weights.bin","$dir/usage.bin","$dir/weights.ids"
```

3. 3ファイルのハッシュを `resources/technical-context/manifest.json` と照合します。変更範囲の試験は `npm run check:proofreading-change -- server/src/dictionaries/technicalPrediction.ts` で実行できます。全体の精度と測定条件は[第29回の記録](proofreading-round29.md)を参照してください。
