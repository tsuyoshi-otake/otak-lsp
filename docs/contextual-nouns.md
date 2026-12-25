# 名詞の誤変換を文脈から調べる

otak-lsp v1.0.35 では、同じ読みの名詞を取り違えた可能性が高いときに、修正候補を最大3件表示します。候補は一括修正の対象外です。モデルは拡張機能に含まれ、原稿の送信も初回のダウンロードもありません。ホバー時の Wikipedia 検索は[別の設定](../README.md#設定)です。

## 使い方と制限

既定で有効です。メモリーを抑える場合は次の設定を使います。辞書やルールによる同音異義語チェックを引き続き利用できます。

```json
{
  "otakLsp.proofreading.typo.contextualNouns": false
}
```

- 文法、誤字、同音異義語の各チェックが有効なときに動きます。入力中の軽量解析では起動しません。引用やコードなどの除外指定と行単位の抑制が適用されます。
- 改行・句点・感嘆符・疑問符で区切り、対象名詞を含む先頭32文までを処理します。1,024 UTF-16単位を超える文は抽出せず、先頭・末尾の記号を含め128トークンを超える文は推論しません。通常のルールはこれらの上限の影響を受けません。
- 漢字の名詞と同じ読みの候補を IPADIC から探します。固有名詞や熟語の漢字1文字だけの置換を避けます。正しい表記が辞書にない場合や読みが異なる技術用語の混同は、この方法だけでは直せません。

## 第21回の実測結果

2026年12月25日、Windows x64 で配布用 VSIX を展開し、言語サーバーの公開診断とコードアクションを測定しました。問題文と対照文は別々の文書です。修正候補の上位3件または単独で適用できる修正のどれかで、問題文を1箇所だけ直して対照文と完全一致する組を数えました。1位だけの一致率や指摘の適合率とは異なります。

### 改善に使っていない追加60組

実装や過去の出題を見ていない別担当が、30種類の名詞の組み合わせについて2文脈ずつ作成しました。一般文・技術文・公用文を各20組、すべて一般文章の設定で測定しました。120文に過去の直接比較・追加試験との全文重複はありません。さらに第20回までの比較に同じ訂正の最小差分がない組を分けて集計しました。

| 試験 | モデル無効 | モデル有効 |
| --- | ---: | ---: |
| 候補一致 | 11/60 | 46/60 |
| うち同じ訂正が未出の組 | 1/29 | 22/29 |
| 対照文に何らかの指摘 | 1/60 | 1/60 |

独自に作成した小規模な試験で、モデルの学習語彙にないことを保証するものではありません。追加60組では Just Right!7 は測定していません。

### 第20回と同じ3,000組・公文書300箇所

[第20回の入力と判定基準](just-right-7-round20.md)を使用しました。Just Right!7 は保存済みの同じ入力での実測値です。第20回の資料は方式選定と調整に使っています。[Issue #31](https://github.com/tsuyoshi-otake/otak-lsp/issues/31) の試算とは分けて、以下には組み込み後の測定値を掲載します。

| 項目 | otak-lsp v1.0.35 | Just Right!7（前回） |
| --- | ---: | ---: |
| 候補一致 | 1,375/3,000 | 569/3,000 |
| 名詞の誤変換 | 276/350 | 147/350 |
| うち第20回より前に同じ訂正が未出の名詞 | 103/155 | 66/155 |
| 対照文に何らかの指摘 | 163/3,000 | 379/3,000 |
| 公文書の誤検出 | 22/300 | 39/300 |

名詞155組は31種類の差分を5文脈で試したものです。モデル導入前の18組から103組に増えました。全3,000組の対照文では、従来の161文に加えて「兄弟」に「橋台」、「火気」に「火器」を提案する誤りがありました。

公文書は国・自治体の50資料を再取得しました。公開前の最終確認では9ページで全体のハッシュが変わっていましたが、抜粋300箇所の本文と公開診断は前回のハッシュと全件一致しました。前回の目視判定を引き継いでいます。試作で見つかった「自家処理」に「時下」を提案する誤りは、置換後の再判定で抑えました。

### 処理時間とメモリー

2026年12月25日、Windows x64、Ryzen 7 9700X、Node.js 26.15.1 で測定しました。比較したのは Issue #31 の名詞判定を組み込んだ直後の開発版と、メモリーを最適化した開発版です。どちらも名詞判定を有効にし、同じ2モデルと同じ判定基準を使いました。6,300文書すべてで本文・設定・診断の位置と内容・修正候補の順序・適用できる修正が一致しました。

| 言語サーバーの測定値 | 3,000組の最適化前 | 最適化後 | 公文書300箇所の最適化前 | 最適化後 |
| --- | ---: | ---: | ---: | ---: |
| ピーク RSS（MiB） | 895.2 | **551.5** | 857.8 | **564.4** |
| 待機時 RSS（MiB） | 717.5 | **214.8** | 688.5 | **199.0** |
| 平均（ms） | 12.49 | 11.80 | 25.10 | 24.55 |
| 中央値（ms） | 9.24 | 9.04 | 20.54 | 20.17 |
| 95パーセンタイル（ms） | 46.63 | 37.61 | 47.98 | 47.24 |

- 人工例は問題文と対照文を分けた6,000文書を1回、公文書は同じ300文書を3回測りました。毎回、新旧の配布用ビルドを起動し、準備用の1文に続いて同じ入力を1文書ずつ処理しました。文書ごとに先に解析する版を入れ替え、同時には解析させていません。
- 公文書では初回の95パーセンタイルが51.96 → 53.83 msと延びたため、同じ条件で2回再測定しました。2回目は44.20 → 41.76 ms、3回目は47.97 → 45.23 msでした。表の時間は3回分の全900件から計算し、メモリーは各項目の最大値を取りました。誤検出の分母は重複を除いた300箇所です。
- 時間は全文解析要求から応答までです。測定中の候補モデルの初回読み込みを含み、文書の開閉とコードアクションの取得は除きました。端末の負荷や文の長さによって変動します。
- RSS はワーカーを含む言語サーバー1プロセスの物理メモリー使用量で、VS Code 本体を含みません。最大値は `process.resourceUsage().maxRSS`、待機時は最後の文書を閉じて33.5秒後の終了処理直前に、250 ms間隔で採取した `process.memoryUsage.rss()` の直近値です。GC は強制していません。最適化前は120秒、最適化後は30秒でワーカーが停止するので、この時点で旧版のワーカーは稼働中です。測定値はあらゆる入力での上限を保証するものではありません。

### v1.0.35 の連続解析

新旧の処理を交互に行う比較とは別に、v1.4.0 の辞書を組み込んだ言語サーバーだけで同じ3,000組を連続処理しました。起動設定を調整する前の2回はピークが648.8 MiB、632.8 MiBでした。技術文の解析中にメモリー使用量が増えたため、長文用のヒープ上限は維持し、V8 がメモリーを回収するまでのヒープの増加率を調整しました。

v1.0.35 の起動設定での再測定では、3,000組でピーク585.3 MiB、待機時213.8 MiB、公文書300箇所でピーク538.8 MiB、待機時199.6 MiBでした。起動設定の調整前と比較して、6,300文書の指摘と修正候補はすべて一致しました。これらは各1回の測定値です。

起動設定の影響を調べるため、同じ配布用サーバーを2つ起動し、両方で上限を6,144 MiBに設定して3,000組を交互に解析しました。ヒープの増加率だけを既定値から30に変えると、1文書あたりの中央値は10.08 → 10.49 ms、平均は13.44 → 14.22 ms、95パーセンタイルは41.08 → 41.02 msでした。この設定にはメモリー回収の負担があり、すべての条件で解析が速くなるわけではありません。

### 変更した処理

- kuromoji-optimized では IPADIC の品詞と重複文字列を共有し、展開後の品詞表を36,028,025バイトから16,022,690バイトに縮小しました。39万2,126語の全属性を照合しています。語彙と読みの検索ではバイナリ索引から必要な部分を参照し、用語図鑑は最初のホバー検索で読み込みます。このため、初回の用語検索には初期化時間が加わります。
- 検出器は必要な語だけを読み、ワーカーの存続中にファイルと2 MiBの行キャッシュを再利用します。候補比較モデルは5段に分けて読み込み、8ビットの語彙行列を入力と最終計算で共有します。全表記が同じ長さのときは原語と候補に絞り、長さが異なるときは全語彙で正規化します。元の量子化済み ONNX に対し、入力長5種類で検出と候補の全82万1,612個の出力値を照合しました。
- 30秒の待機でワーカーが停止すると、次に対象の文を解析する際にモデルを読み直します。連続して解析する場合よりも再開時の待ち時間が長くなります。

### 辞書単体と待機後の動作

kuromoji-optimized 単体でも、付属の `test/resource/wagahai.txt` を解析しました。全19,685トークンで属性が一致しました。別々の Node.js プロセスを各6回起動し、辞書の初期化と GC の後で測った RSS 増分の中央値は67.1 MiBから48.0 MiBになりました。単体の処理時間にはばらつきがあります。同じ長文を22回解析した時間の中央値は185.2 → 193.9 ms、同一プロセスで実行順を交互に変えた16回の計測では7回分の中央値が57.9 → 58.1 msでした。

展開した VSIX で用語図鑑を検索したところ、初回は56.9 ms、2回目は1.2 msでした。文書を閉じて約33秒後の RSS は200.2 MiB、待機を挟んだ試験全体のピークは577.9 MiBです。再開直後の「火事」を「家事」に直す文の解析には約1.45秒かかり、候補と順序は待機前と一致しました。いずれもこの端末での追加試験1回の結果です。

## 判定と障害時の挙動

1. マスク済みの本文と形態素から、名詞の UTF-16 位置と読みを取り出します。別の文書の用例は使いません。
2. [SB Intuitions の誤字検出モデル](https://www.sbintuitions.co.jp/blog/entry/2026/11/25/170000)で誤変換の開始・継続確率を合算します。対象語と重なるトークンの最大値が0.50以上なら候補を比較します。
3. 同じマスク数ごとに [ModernBERT-ja-30m](https://huggingface.co/sbintuitions/modernbert-ja-30m) で原語と同音語を採点します。1トークン当たりの平均対数確率が原語より2.0以上高い候補を得点順に最大3件選びます。バイト分割された表記は比較しません。
4. 候補を入れた文を分割し直し、置換範囲での誤変換確率がすべて0.20未満のものを残します。比較の予測と置換後の再判定は各8回までです。既存の指摘と重なる候補は表示しません。

推論は言語サーバーごとに専用ワーカー1個、待ち文書は最大8件です。同じ文書の重複要求をまとめ、旧版への応答は破棄します。各要求は待ち時間を含めて8秒が上限です。エラーや実行中の時間切れでは従来の診断を返し、一定時間後の新しい要求で再起動します。待機が30秒続くか言語サーバーが終了するとワーカーを停止します。次の全文解析で必要になったモデルを読み直します。

## 再集計

リポジトリ直下で次のコマンドを実行します。第20回の入力と Just Right!7 の測定記録をハッシュで照合します。

```sh
node verification/proofreading/score.cjs --round21
node verification/proofreading/round21/holdout.cjs
```

追加試験をやり直す場合は、未使用の出力先を指定します。次の例は PowerShell です。

```powershell
npm run compile
$dir = Join-Path $HOME ("tmp/otak-nouns-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
$inputFile = "verification/proofreading/round21/holdout.jsonl"
node verification/proofreading/measure.cjs $inputFile "$dir/off.jsonl" --no-contextual-nouns
node verification/proofreading/measure.cjs $inputFile "$dir/on.jsonl"
node verification/proofreading/round21/holdout.cjs "$dir/off.jsonl" "$dir/on.jsonl"
```

3,000組・300箇所は第20回の手順で入力を復元し、`node verification/proofreading/score.cjs --round21 <人工例の測定JSONL> <公文書の測定JSONL>` で確認できます。公文書の診断が変わった場合は目視で再判定してください。

同じ文書で最適化前後を測る場合は、両方の配布用ビルドを別の場所に用意し、上記の `$dir` に復元した公文書を `public.json` として保存してください。旧版と新版の言語サーバーのパスを指定します。出力ファイルは上書きしません。

```powershell
$old = "$dir/before/server/out/main.js"
$new = "$dir/after/server/out/main.js"
$runner = "verification/proofreading/measure.cjs"
$score = "verification/proofreading/score.cjs"
node $runner --paired verification/proofreading/round20/pairs.jsonl "$dir/old.jsonl" "$dir/new.jsonl" $old $new --memory
node $runner --paired "$dir/public.json" "$dir/old-public.jsonl" "$dir/new-public.jsonl" $old $new --memory
node $score --compare "$dir/old.jsonl" "$dir/new.jsonl"
node $score --compare "$dir/old-public.jsonl" "$dir/new-public.jsonl"
node $score --round21 "$dir/new.jsonl" "$dir/new-public.jsonl"
```

v1.0.35 と同じヒープ設定で連続解析を再現するには、上記の `$runner` と `$new` を使い、以下のように起動します。

```powershell
node --max-old-space-size=6144 --heap-growing-percent=30 $runner verification/proofreading/round20/pairs.jsonl "$dir/continuous.jsonl" $new --memory
node --max-old-space-size=6144 --heap-growing-percent=30 $runner "$dir/public.json" "$dir/continuous-public.jsonl" $new --memory
node $score --round21 "$dir/continuous.jsonl" "$dir/continuous-public.jsonl"
```

## 資材を更新する開発者向け

通常のビルドは変換済みファイルを使います。`npm run compile` はモデル本体と配置情報の SHA-256 を照合し、語彙と読みのバイナリ索引、圧縮版 IPADIC、WASM 本体とローダーを `server/out/` に配置します。ライセンスと取得元は [THIRD_PARTY_NOTICES.txt](../THIRD_PARTY_NOTICES.txt) にあります。

otak-lsp v1.0.35 は [kuromoji-optimized v1.4.0](https://github.com/tsuyoshi-otake/kuromoji-optimized/releases/tag/v1.4.0) を使用します。`scripts/contextual-nouns/kuromoji.cjs` が同じパッケージに入っている辞書と `packFeatures.js` から圧縮品詞表を生成します。上のメモリー比較では、この圧縮処理を v1.2.0 に組み込んだ開発版を使いました。公開版では辞書の読み込みも v1.4.0 に集約し、開発中に使った差し替えを削除しました。

ビルド後に、圧縮版の全語、代表的な入力長での検出器と候補比較モデルの全得点を元データと照合できます。

```sh
node --test --test-concurrency=1 --test-timeout=90000 scripts/contextual-nouns/kuromoji.test.cjs scripts/contextual-nouns/model.test.cjs
```

重みの再生成だけに Python 3.13 と uv が必要です。Windows x64 で確認した手順です。元モデルの版とファイルを以下に固定し、変換前に SHA-256 を照合します。

```powershell
$dir = Join-Path $HOME ("tmp/otak-export-" + [guid]::NewGuid())
$models = @{
  detector = "ja-typo-detector-modernbert-ja-base-30m/resolve/8d640720bddeb64c89dc1fa7780c3ea29fa523e8"
  mlm = "modernbert-ja-30m/resolve/8cb03f54cb9e30e72459e5f1cedc6d89c7d8dcb5"
}
foreach ($name in $models.Keys) {
  New-Item -ItemType Directory -Path "$dir/$name" | Out-Null
  foreach ($file in "config.json", "model.safetensors", "tokenizer.json") {
    curl.exe -fsSL --max-time 180 "https://huggingface.co/sbintuitions/$($models[$name])/$file" -o "$dir/$name/$file"
    if ($LASTEXITCODE) { throw $file }
  }
}
uv venv --python 3.13 "$dir/venv"
$python = "$dir/venv/Scripts/python.exe"
uv pip install --python $python --torch-backend cpu --exclude-newer 3d --require-hashes --only-binary :all: -r scripts/contextual-nouns/requirements.txt
& $python scripts/contextual-nouns/export.py $dir
& $python scripts/contextual-nouns/layout.py
node scripts/contextual-nouns/vocabulary.cjs $dir
```

検出・比較モデルは8ビットに量子化します。変換時には元のモデルと出力の確率差を検査し、文脈付き固定例では最上位の一致も検査します。マスク1個だけの境界試験では最上位語が変わるため、確率差だけを検査します。元モデルとすべての予測が同じになる保証はありません。
