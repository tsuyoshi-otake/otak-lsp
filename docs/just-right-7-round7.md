# 第7回　校正ルール修正後の再試験

[当時の集計](just-right-7-history.md#第7回の修正確認)を、[第6回の原文・対照文](just-right-7-round6.md)と共通の番号で追えます。第6回の見逃しと誤検出を調べてから同じ入力で調整した結果です。この再試験から未知の文書での検出率や製品の優劣は推定できません。

## 試験方法

- 2026-12-23、Windows 上で otak-lsp 1.0.30 を基にした開発版を使用しました。第6回の表から640組を抽出し、原文と対照文をそれぞれ独立したプレーンテキストとして入力しました。修正前の指摘件数を全1,280文書について前回と照合しました。Just Right!7 は同じ入力・設定で取得済みの第6回の値をそのまま掲載しています。
- otak-lsp は一般文・技術文では既定の設定を使いました。告示・通知は接続詞の漢字表記と送り仮名の省略、解説・広報は敬体を指定しました。詳細は[第6回の試験条件](just-right-7-round6.md#試験条件)にあります。G321～G400 は別途、英語検査と先頭大文字の検査も有効にしました。
- 実際の言語サーバーで解析完了・診断通知・UTF-16の範囲・コードアクションの候補を照合しました。対象と異なる指摘は検出に数えません。文体統一の方向が対照文と逆でも、混在そのものを指摘していれば検出に含めます。
- **一致**は対象の診断範囲を表示候補の上位3件のいずれかで1回置換し、原文全体が対照文と完全一致することです。`「語」に変更する` 形式は置換語だけを使いました。複数箇所の修正、削除や挿入を説明するだけの候補、意味の通る別案は一致に含めません。自動修正の成功件数ではありません。

## 分野別の結果

| 範囲 | 分野 | 組 | 修正前 | 修正後 | うち参考情報のみ | うち一致 | Just Right!7 前回 | 対照への指摘（前→後） |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| G001～G080 | 助詞・活用・敬語・呼応 | 80 | 9 | 80 | 32 | 79 | 9 | 4→1 |
| G081～G100 | 同音語 | 20 | 0 | 20 | 9 | 20 | 6 | 1→1 |
| G101～G120 | 誤変換 | 20 | 0 | 20 | 1 | 20 | 1 | 1→0 |
| G121～G140 | 脱字・誤字 | 20 | 0 | 20 | 3 | 20 | 0 | 0→0 |
| G141～G160 | 仮名遣い | 20 | 0 | 20 | 2 | 20 | 11 | 1→1 |
| G161～G200 | 慣用句 | 40 | 0 | 40 | 40 | 40 | 0 | 6→5 |
| G201～G240 | 重複表現 | 40 | 0 | 40 | 40 | 39 | 3 | 1→1 |
| G241～G280 | 簡潔化・たり・文体 | 40 | 17 | 40 | 20 | 31 | 13 | 2→1 |
| G281～G320 | 約物・括弧 | 40 | 32 | 40 | 22 | 19 | 24 | 2→1 |
| G321～G360 | 技術名・技術語の意味 | 40 | 0 | 40 | 10 | 40 | 10 | 3→3 |
| G361～G380 | 表記揺れ・字幅 | 20 | 13 | 20 | 4 | 18 | 8 | 1→1 |
| G381～G400 | 英単語の綴り | 20 | 0 | 0 | 0 | 0 | 19 | 0→0 |
| P001～P040 | 接続詞 | 40 | 40 | 40 | 40 | 40 | 20 | 4→1 |
| P041～P100 | 仮名書き・補助動詞など | 60 | 49 | 60 | 2 | 60 | 53 | 1→0 |
| P101～P120 | 表外字 | 20 | 20 | 20 | 20 | 16 | 20 | 1→0 |
| P121～P140 | 箇条書き | 20 | 20 | 20 | 20 | 0 | 0 | 0→0 |
| P141～P160 | 数字幅・元年 | 20 | 20 | 20 | 10 | 20 | 11 | 8→0 |
| P161～P200 | 送り仮名 | 40 | 39 | 40 | 40 | 40 | 40 | 0→0 |
| P201～P240 | 広報の敬体 | 40 | 40 | 40 | 40 | 40 | 40 | 0→0 |
| G001～P240 | 合計 | 640 | 299 | 620 | 355 | 562 | 288 | 36→16 |

一般文の同音語・誤変換・誤字脱字・仮名遣い・慣用句（G081～G200）は、120組すべてに対照文と一致する候補が出ました。このうち55組は文脈次第で元の表現も使えるなどの理由から参考情報だけです。意味を変える可能性がある候補は、前後を読んだ上で選んでください。

英語検査を追加した場合、G321～G400 の対象指摘は60組から80組、一致は58組から78組に増えました。全体では対象指摘640組、一致582組です。対照文への指摘は16文書で変わりません。

## 誤検出と表記方針

前回の対照文で出た助詞の反復、日付の分割、動詞と接続詞の混同などを見直しました。今回も指摘が出た対照文は次のとおりです。意図した箇所を直しても別の観点が残ることがあるため、これらを一律に誤検出とは数えていません。

| ルール | 指摘が残る対照文 |
| --- | --- |
| `jouyou-kanji` | G029、G096、G150、G177、G193、G197、G200、G238、G303、P005 |
| `no-particle-chain` | G184 |
| `monotonous-ending` | G278 |
| `katakana-chouon` | G321、G324、G340 |
| `numeral-style-mix` | G361 |

## 公開された公文書等48箇所

[前回の原典と誤検出の判定基準](just-right-7-round6-public.md)を使いました。保存した本文から計算した照合値が48箇所すべてで前回と一致しました。正式な名称を分割する提案は7番で2件、8番で1件なくなりました。残る指摘はすべて前回も同じ箇所に出ていたもので、新たな指摘はありません。

国の通知等は24箇所中16箇所、市の案内は24箇所中3箇所に表記や読みやすさの提案が残っています。同じ基準で文脈に合わない指摘が出た箇所は前回2、今回0、Just Right!7 の前回実測7です。限られた抜粋での目視判定であり、文書全体の無誤検出を保証する値ではありません。

| 第6回の番号 | 指摘件数（前→後） | 修正後のルール |
| ---: | ---: | --- |
| 1 | 0→0 | — |
| 2 | 0→0 | — |
| 3 | 0→0 | — |
| 4 | 3→3 | `comma-count`、`long-sentence`、`sentence-complexity` |
| 5 | 5→5 | `comma-count`、`long-sentence`、`sentence-complexity`、`kanji-run-length` |
| 6 | 0→0 | — |
| 7 | 9→7 | `no-particle-chain`、`comma-count`、`long-sentence`、`sentence-complexity`、`kanji-run-length` |
| 8 | 8→7 | `comma-count`、`long-sentence`、`sentence-complexity`、`kanji-opening`、`orthography-variant`、`kanji-run-length` |
| 9 | 3→3 | `comma-count`、`long-sentence`、`sentence-complexity` |
| 10 | 1→1 | `sentence-complexity` |
| 11 | 0→0 | — |
| 12 | 0→0 | — |
| 13 | 1→1 | `matawa-wakushikuwa` |
| 14 | 2→2 | `matawa-wakushikuwa` |
| 15 | 1→1 | `matawa-wakushikuwa` |
| 16 | 5→5 | `kanji-run-length`、`comma-count`、`long-sentence`、`sentence-complexity` |
| 17 | 2→2 | `comma-count`、`sentence-complexity` |
| 18 | 0→0 | — |
| 19 | 4→4 | `comma-count`、`long-sentence`、`jouyou-kanji`、`particle-repetition` |
| 20 | 3→3 | `comma-count`、`sentence-complexity` |
| 21 | 0→0 | — |
| 22 | 1→1 | `ambiguous-term` |
| 23 | 4→4 | `long-sentence`、`sentence-complexity`、`number-width-mix` |
| 24 | 3→3 | `kanji-opening`、`okurigana-variant`、`orthography-variant` |
| 25 | 0→0 | — |
| 26 | 0→0 | — |
| 27 | 0→0 | — |
| 28 | 0→0 | — |
| 29 | 3→3 | `kanji-opening`、`okurigana-variant`、`orthography-variant` |
| 30 | 0→0 | — |
| 31 | 0→0 | — |
| 32 | 0→0 | — |
| 33 | 0→0 | — |
| 34 | 0→0 | — |
| 35 | 1→1 | `monotonous-ending` |
| 36 | 0→0 | — |
| 37 | 0→0 | — |
| 38 | 0→0 | — |
| 39 | 0→0 | — |
| 40 | 0→0 | — |
| 41 | 1→1 | `comma-count` |
| 42 | 0→0 | — |
| 43 | 0→0 | — |
| 44 | 0→0 | — |
| 45 | 0→0 | — |
| 46 | 0→0 | — |
| 47 | 0→0 | — |
| 48 | 0→0 | — |

## 640組の再試験記録

前回の両製品の列では、○は対象の問題を説明したか対照文と一致する候補を示した場合、△は該当箇所に反応したものの原因を絞れなかった場合、— は無反応または別の観点だけの指摘です。前回の検出数には○だけを含めました。

「一致」は1回の置換で対照文と一致、「指摘」は対象を検出したものの一致する置換がない場合、「—」は対象を検出しない場合です。「参考」は対象が情報レベルだけの例です。候補欄は一致するものを優先し、なければ最初の候補を示します。英語検査を追加した場合の結果はG321～G400の右端に併記します。

### G001～G080　助詞・活用・敬語・呼応

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G001 | — | 一致 | `verb-particle-mismatch` `を` → `に` | — |
| G002 | — | 一致 | `verb-particle-mismatch` `を` → `の` | — |
| G003 | — | 一致（参考） | `verb-particle-mismatch` `が` → `に` | — |
| G004 | — | 一致 | `verb-particle-mismatch` `に` → `を` | — |
| G005 | — | 一致 | `particle-sequence` `をまで` → `まで` | △ |
| G006 | — | 一致（参考） | `verb-particle-mismatch` `に` → `の` | — |
| G007 | — | 一致 | `verb-particle-mismatch` `へ` → `で` | — |
| G008 | — | 一致（参考） | `verb-particle-mismatch` `で` → `の` | — |
| G009 | — | 一致（参考） | `verb-particle-mismatch` `で` → `を` | — |
| G010 | — | 一致 | `verb-particle-mismatch` `へ` → `の` | — |
| G011 | — | 一致（参考） | `verb-particle-mismatch` `と` → `で` | — |
| G012 | — | 一致 | `verb-particle-mismatch` `に当たり` → `当たり` | — |
| G013 | — | 一致（参考） | `verb-particle-mismatch` `で` → `が` | — |
| G014 | — | 一致 | `verb-particle-mismatch` `に` → `が` | — |
| G015 | — | 一致（参考） | `verb-particle-mismatch` `で` → `に` | — |
| G016 | — | 一致（参考） | `verb-particle-mismatch` `を` → `に` | — |
| G017 | — | 一致（参考） | `verb-particle-mismatch` `では` → `は` | — |
| G018 | — | 一致（参考） | `verb-particle-mismatch` `に` → `の` | — |
| G019 | — | 一致 | `verb-particle-mismatch` `で` → `を` | — |
| G020 | — | 一致 | `verb-particle-mismatch` `を` → `で` | — |
| G021 | ○ | 一致 | `ra-nuki` `入れれる` → `入れられる` | ○ |
| G022 | ○ | 一致 | `ra-nuki` `広げれる` → `広げられる` | ○ |
| G023 | ○ | 一致 | `ra-nuki` `見せれる` → `見せられる` | ○ |
| G024 | — | 一致（参考） | `kana-usage` `買いえ` → `買え` | — |
| G025 | — | 一致 | `kana-usage` `もらいった` → `もらった` | △ |
| G026 | — | 一致 | `kana-usage` `磨いたた` → `磨いた` | △ |
| G027 | — | 一致 | `kana-usage` `咲きた` → `咲いた` | △ |
| G028 | — | 一致 | `kana-usage` `入れるた` → `入れた` | △ |
| G029 | — | 一致 | `kana-usage` `濡れるた` → `濡れた` | △ |
| G030 | — | 一致（参考） | `kana-usage` `閉めらる` → `閉める` | △ |
| G031 | ○ | 一致 | `sa-ire` `結ばさせ` → `結ばせ` | ○ |
| G032 | ○ | 一致 | `sa-ire` `飲まさせ` → `飲ませ` | ○ |
| G033 | ○ | 一致 | `sa-ire` `話ささせ` → `話させ` | ○ |
| G034 | ○ | 一致 | `sa-ire` `取り出ささせ` → `取り出させ` | ○ |
| G035 | — | 一致 | `kana-usage` `待ったない` → `待たない` | — |
| G036 | — | 一致 | `kana-usage` `なくて` → `ないで` | — |
| G037 | — | 一致（参考） | `kana-usage` `乾かった` → `乾かなかった` | △ |
| G038 | — | 一致 | `kana-usage` `行かないます` → `行きません` | — |
| G039 | — | 一致 | `kana-usage` `拭くいた` → `拭いた` | ○ |
| G040 | — | 一致 | `kana-usage` `歩くいて` → `歩いて` | ○ |
| G041 | — | 一致（参考） | `honorific-error` `申して` → `おっしゃって` | — |
| G042 | — | 一致（参考） | `honorific-error` `拝見して` → `ご覧になって` | — |
| G043 | — | 一致（参考） | `honorific-error` `伺いました` → `いらっしゃいました` | — |
| G044 | — | 一致（参考） | `honorific-error` `いただきました` → `召し上がりました` | — |
| G045 | — | 一致（参考） | `honorific-error` `いらっしゃいます` → `伺います` | — |
| G046 | — | 一致 | `honorific-error` `お目にかかられました` → `お目にかかりました` | — |
| G047 | — | 一致 | `honorific-error` `ご覧になります` → `拝見します` | — |
| G048 | — | 一致 | `honorific-error` `拝受してください` → `ご記入ください` | — |
| G049 | — | 一致 | `honorific-error` `お待ちいたしてください` → `お待ちください` | — |
| G050 | — | 一致 | `honorific-error` `お集まりいたします` → `お集まりくださいます` | — |
| G051 | — | 一致 | `honorific-error` `お預けいたしてください` → `お預けください` | — |
| G052 | — | 一致 | `honorific-error` `お座りいたしてください` → `お掛けください` | — |
| G053 | — | 一致 | `honorific-error` `お召し上がりいたしてください` → `お召し上がりください` | — |
| G054 | — | 一致（参考） | `honorific-error` `おつなぎなさいます` → `おつなぎします` | — |
| G055 | — | 一致 | `honorific-error` `おっしゃいました` → `申し上げました` | — |
| G056 | — | 一致（参考） | `honorific-error` `いらっしゃいます` → `伺います` | — |
| G057 | — | 一致（参考） | `honorific-error` `ご来場してくださり` → `ご来場くださり` | — |
| G058 | — | 一致 | `honorific-error` `ご説明なさいます` → `ご説明いたします` | — |
| G059 | — | 一致（参考） | `honorific-error` `お返しくださいます` → `お返しします` | — |
| G060 | — | 一致（参考） | `honorific-error` `お申し上げください` → `お申し出ください` | — |
| G061 | — | 一致（参考） | `adverb-agreement` `湿った` → `湿らなかった` | — |
| G062 | — | 一致 | `adverb-agreement` `いる` → `いない` | — |
| G063 | — | 一致 | `adverb-agreement` `解けた` → `解けなかった` | — |
| G064 | — | 一致（参考） | `adverb-agreement` `ます` → `ません` | — |
| G065 | — | 一致（参考） | `adverb-agreement` `気づいた` → `気づかなかった` | — |
| G066 | ○ | 指摘 | `adverb-agreement` `決して` → `文末の「ます」を「ません」に変更する` | — |
| G067 | — | 一致 | `adverb-agreement` `いる` → `いない` | — |
| G068 | ○ | 一致 | `adverb-agreement` `する` → `しない` | — |
| G069 | — | 一致（参考） | `adverb-agreement` `迷う` → `迷わない` | — |
| G070 | — | 一致 | `adverb-agreement` `見えた` → `見えなかった` | — |
| G071 | — | 一致（参考） | `adverb-agreement` `分かった` → `分からなかった` | — |
| G072 | — | 一致（参考） | `adverb-agreement` `たので` → `ても` | — |
| G073 | — | 一致 | `adverb-agreement` `冷え込むが` → `冷え込んでも` | — |
| G074 | — | 一致（参考） | `adverb-agreement` `たので` → `ていても` | — |
| G075 | — | 一致 | `adverb-agreement` `たため` → `ていても` | — |
| G076 | — | 一致 | `adverb-agreement` `しましょう` → `なるでしょう` | — |
| G077 | — | 一致 | `adverb-agreement` `見渡せる` → `見渡せない` | — |
| G078 | — | 一致（参考） | `adverb-agreement` `ません` → `ます` | — |
| G079 | — | 一致 | `adverb-agreement` `たので` → `たら` | — |
| G080 | — | 一致（参考） | `adverb-agreement` `思い出せる` → `思い出せない` | — |

### G081～G100　同音語

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G081 | — | 一致 | `homophone` `意外` → `以外` | — |
| G082 | — | 一致（参考） | `homophone` `交代` → `後退` | — |
| G083 | — | 一致（参考） | `homophone` `観賞` → `鑑賞` | — |
| G084 | — | 一致 | `homophone` `改訂` → `改定` | ○ |
| G085 | — | 一致（参考） | `homophone` `対照` → `対称` | ○ |
| G086 | — | 一致 | `homophone` `講演` → `公園` | ○ |
| G087 | — | 一致 | `homophone` `寄生` → `規制` | ○ |
| G088 | — | 一致（参考） | `homophone` `輸送` → `郵送` | — |
| G089 | — | 一致（参考） | `homophone` `追求` → `追及` | ○ |
| G090 | — | 一致 | `homophone` `完走` → `乾燥` | — |
| G091 | — | 一致 | `homophone` `感性` → `慣性` | — |
| G092 | — | 一致（参考） | `homophone` `清算` → `精算` | — |
| G093 | — | 一致 | `homophone` `帰省` → `既製` | — |
| G094 | — | 一致 | `homophone` `性格` → `正確` | — |
| G095 | — | 一致 | `homophone` `掲示` → `刑事` | — |
| G096 | — | 一致（参考） | `homophone` `思考` → `嗜好` | — |
| G097 | — | 一致（参考） | `homophone` `先行` → `選考` | ○ |
| G098 | — | 一致（参考） | `homophone` `休養` → `急用` | — |
| G099 | — | 一致 | `homophone` `意志` → `医師` | — |
| G100 | — | 一致 | `homophone` `体制` → `耐性` | — |

### G101～G120　誤変換

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G101 | — | 一致 | `kana-usage` `確忍` → `確認` | △ |
| G102 | — | 一致 | `kana-usage` `注紋` → `注文` | △ |
| G103 | — | 一致 | `kana-usage` `転棄` → `転記` | △ |
| G104 | — | 一致 | `kana-usage` `登緑` → `登録` | △ |
| G105 | — | 一致 | `kana-usage` `社断` → `遮断` | △ |
| G106 | — | 一致 | `kana-usage` `縮借` → `縮尺` | △ |
| G107 | — | 一致 | `kana-usage` `案奈意` → `案内` | △ |
| G108 | — | 一致 | `kana-usage` `向条心` → `向上心` | △ |
| G109 | — | 一致 | `kana-usage` `隊避` → `退避` | △ |
| G110 | — | 一致 | `kana-usage` `暗賞` → `暗証` | — |
| G111 | — | 一致 | `kana-usage` `敬続` → `継続` | △ |
| G112 | — | 一致 | `kana-usage` `月抹` → `月末` | △ |
| G113 | — | 一致 | `kana-usage` `投評` → `投票` | △ |
| G114 | — | 一致 | `kana-usage` `非難` → `避難` | — |
| G115 | — | 一致 | `kana-usage` `座席漂` → `座席表` | △ |
| G116 | — | 一致 | `kana-usage` `現菌` → `現金` | — |
| G117 | — | 一致 | `kana-usage` `意県` → `意見` | — |
| G118 | — | 一致（参考） | `kana-usage` `起働` → `起動` | △ |
| G119 | — | 一致 | `kana-usage` `対柵` → `対策` | ○ |
| G120 | — | 一致 | `kana-usage` `年幹` → `年間` | △ |

### G121～G140　脱字・誤字

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G121 | — | 一致 | `kana-usage` `わて` → `わせて` | △ |
| G122 | — | 一致 | `kana-usage` `回て` → `回して` | — |
| G123 | — | 一致（参考） | `kana-usage` `ら` → `から` | △ |
| G124 | — | 一致 | `kana-usage` `て` → `いて` | — |
| G125 | — | 一致 | `kana-usage` `やく` → `やすく` | — |
| G126 | — | 一致 | `kana-usage` `ずず` → `ず` | △ |
| G127 | — | 一致（参考） | `kana-usage` `てて` → `て` | — |
| G128 | — | 一致 | `kana-usage` `うまくく` → `うまく` | △ |
| G129 | — | 一致 | `kana-usage` `い` → `てい` | — |
| G130 | — | 一致 | `kana-usage` `さ` → `され` | △ |
| G131 | — | 一致 | `kana-usage` `な` → `ない` | — |
| G132 | — | 一致（参考） | `kana-usage` `にくし` → `にくくし` | — |
| G133 | — | 一致 | `kana-usage` `げげ` → `げ` | △ |
| G134 | — | 一致 | `kana-usage` `しばく` → `しばらく` | — |
| G135 | — | 一致 | `kana-usage` `だた` → `だった` | △ |
| G136 | — | 一致 | `kana-usage` `そ` → `そう` | — |
| G137 | — | 一致 | `kana-usage` `くだい` → `ください` | △ |
| G138 | — | 一致 | `kana-usage` `りり` → `り` | △ |
| G139 | △ | 一致 | `kana-usage` `いまて` → `いて` | — |
| G140 | — | 一致 | `kana-usage` `からから` → `から` | — |

### G141～G160　仮名遣い

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G141 | — | 一致 | `kana-usage` `ちじ` → `ちぢ` | ○ |
| G142 | — | 一致 | `kana-usage` `はなじ` → `はなぢ` | △ |
| G143 | — | 一致 | `kana-usage` `そこじから` → `そこぢから` | — |
| G144 | — | 一致 | `kana-usage` `こずつみ` → `こづつみ` | ○ |
| G145 | — | 一致 | `kana-usage` `ひずけ` → `ひづけ` | △ |
| G146 | — | 一致 | `kana-usage` `ずえ` → `づえ` | ○ |
| G147 | — | 一致 | `kana-usage` `くちずけ` → `くちづけ` | ○ |
| G148 | — | 一致 | `kana-usage` `よこずな` → `よこづな` | △ |
| G149 | — | 一致 | `kana-usage` `みじか` → `みぢか` | — |
| G150 | — | 一致 | `kana-usage` `みぢん` → `みじん` | ○ |
| G151 | — | 一致 | `kana-usage` `おおえん` → `おうえん` | — |
| G152 | — | 一致 | `kana-usage` `おうき` → `おおき` | ○ |
| G153 | — | 一致（参考） | `kana-usage` `きゅーけい` → `きゅうけい` | △ |
| G154 | — | 一致 | `kana-usage` `こおちゃ` → `こうちゃ` | △ |
| G155 | — | 一致（参考） | `kana-usage` `ゆーぐれ` → `ゆうぐれ` | △ |
| G156 | — | 一致 | `kana-usage` `おとおと` → `おとうと` | ○ |
| G157 | — | 一致 | `kana-usage` `とうり` → `とおり` | ○ |
| G158 | — | 一致 | `kana-usage` `とうく` → `とおく` | ○ |
| G159 | — | 一致 | `kana-usage` `おうぜい` → `おおぜい` | ○ |
| G160 | — | 一致 | `kana-usage` `ほのう` → `ほのお` | ○ |

### G161～G200　慣用句

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G161 | — | 一致（参考） | `idiom-usage` `落ちる` → `下がる` | — |
| G162 | — | 一致（参考） | `idiom-usage` `あんこ` → `ぼた餅` | — |
| G163 | — | 一致（参考） | `idiom-usage` `怪しんだ` → `疑った` | — |
| G164 | — | 一致（参考） | `idiom-usage` `鼻` → `眉` | — |
| G165 | — | 一致（参考） | `idiom-usage` `鉄棒` → `金棒` | — |
| G166 | — | 一致（参考） | `idiom-usage` `晴ら` → `明か` | △ |
| G167 | — | 一致（参考） | `idiom-usage` `折ら` → `割ら` | — |
| G168 | — | 一致（参考） | `idiom-usage` `舌` → `口` | — |
| G169 | — | 一致（参考） | `idiom-usage` `広げた` → `巻いた` | — |
| G170 | — | 一致（参考） | `idiom-usage` `腕` → `手` | — |
| G171 | — | 一致（参考） | `idiom-usage` `起き` → `立た` | — |
| G172 | — | 一致（参考） | `idiom-usage` `下ろ` → `落と` | — |
| G173 | — | 一致（参考） | `idiom-usage` `赤` → `青` | — |
| G174 | — | 一致（参考） | `idiom-usage` `振り回し` → `振るい` | — |
| G175 | — | 一致（参考） | `idiom-usage` `肩` → `腕` | — |
| G176 | — | 一致（参考） | `idiom-usage` `まね` → `こまね` | — |
| G177 | — | 一致（参考） | `idiom-usage` `稲` → `粟` | — |
| G178 | — | 一致（参考） | `idiom-usage` `なで上げた` → `なで下ろした` | — |
| G179 | — | 一致（参考） | `idiom-usage` `腹` → `胸` | — |
| G180 | — | 一致（参考） | `idiom-usage` `前` → `後` | — |
| G181 | — | 一致（参考） | `idiom-usage` `背` → `腹` | — |
| G182 | — | 一致（参考） | `idiom-usage` `土` → `泥` | — |
| G183 | — | 一致（参考） | `idiom-usage` `置いて` → `据えて` | — |
| G184 | — | 一致（参考） | `idiom-usage` `砕いた` → `折った` | — |
| G185 | — | 一致（参考） | `idiom-usage` `板` → `棒` | — |
| G186 | — | 一致（参考） | `idiom-usage` `預けて` → `置いて` | — |
| G187 | — | 一致（参考） | `idiom-usage` `沈める` → `流す` | — |
| G188 | — | 一致（参考） | `idiom-usage` `買って` → `売って` | — |
| G189 | — | 一致（参考） | `idiom-usage` `水` → `油` | — |
| G190 | — | 一致（参考） | `idiom-usage` `箸` → `さじ` | — |
| G191 | — | 一致（参考） | `idiom-usage` `草履` → `下駄` | — |
| G192 | — | 一致（参考） | `idiom-usage` `ぬるま湯` → `煮え湯` | — |
| G193 | — | 一致（参考） | `idiom-usage` `米` → `ぬか` | — |
| G194 | — | 一致（参考） | `idiom-usage` `肩` → `腕` | — |
| G195 | — | 一致（参考） | `idiom-usage` `橋` → `船` | — |
| G196 | — | 一致（参考） | `idiom-usage` `砂` → `石` | — |
| G197 | — | 一致（参考） | `idiom-usage` `池` → `井` | — |
| G198 | — | 一致（参考） | `idiom-usage` `上` → `下` | — |
| G199 | — | 一致（参考） | `idiom-usage` `湯` → `水` | — |
| G200 | — | 一致（参考） | `idiom-usage` `鯛` → `鯉` | — |

### G201～G240　重複表現

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G201 | — | 一致（参考） | `redundant-expression` `暗く暗転` → `暗転` | — |
| G202 | — | 一致（参考） | `redundant-expression` `同時に同時進行で` → `同時に` | — |
| G203 | — | 一致（参考） | `redundant-expression` `両方の両端` → `両端` | — |
| G204 | — | 一致（参考） | `redundant-expression` `三つの三項目` → `三項目` | — |
| G205 | — | 一致（参考） | `redundant-expression` `無言で黙って` → `黙って` | — |
| G206 | — | 一致（参考） | `redundant-expression` `未使用の、まだ使っていない` → `未使用の` | — |
| G207 | — | 一致（参考） | `redundant-expression` `の完了を終えた` → `を完了した` | — |
| G208 | — | 一致（参考） | `redundant-expression` `誤って間違って` → `誤って` | — |
| G209 | — | 一致（参考） | `redundant-expression` `互いに相互に` → `互いに` | — |
| G210 | △ | 一致（参考） | `redundant-expression` `一人で単独で` → `単独で` | △ |
| G211 | — | 一致（参考） | `redundant-expression` `二度目の二回目` → `二回目` | — |
| G212 | — | 一致（参考） | `redundant-expression` `隣り合って隣接` → `隣接` | — |
| G213 | — | 一致（参考） | `redundant-expression` `半分に半減した` → `半分に減った` | — |
| G214 | — | 一致（参考） | `redundant-expression` `それぞれ各自で` → `各自で` | — |
| G215 | — | 一致（参考） | `redundant-expression` `押印して印を押した` → `押印した` | — |
| G216 | — | 一致（参考） | `redundant-expression` `追記して書き加えた` → `追記した` | — |
| G217 | — | 一致（参考） | `redundant-expression` `訃報の知らせ` → `訃報` | ○ |
| G218 | — | 一致（参考） | `redundant-expression` `売り切れて完売` → `完売` | — |
| G219 | — | 一致（参考） | `redundant-expression` `封を開けて開封した` → `封を開けた` | — |
| G220 | — | 一致（参考） | `redundant-expression` `返却して返した` → `返却した` | — |
| G221 | — | 一致（参考） | `redundant-expression` `試着して着てみた` → `試着した` | — |
| G222 | — | 一致（参考） | `redundant-expression` `徒歩で歩いた` → `歩いた` | — |
| G223 | — | 一致（参考） | `redundant-expression` `参加団体の全ての団体` → `全ての参加団体` | — |
| G224 | — | 一致（参考） | `redundant-expression` `片方の一方` → `片方` | — |
| G225 | — | 一致（参考） | `redundant-expression` `前に前進` → `前進` | ○ |
| G226 | — | 一致（参考） | `redundant-expression` `優先的に優先` → `優先` | — |
| G227 | — | 一致（参考） | `redundant-expression` `新たに新設` → `新設` | ○ |
| G228 | — | 一致（参考） | `redundant-expression` `戻して復元` → `復元` | — |
| G229 | △ | 指摘（参考） | `redundant-expression` `手書きで手で書いた` → `手で書いた` | △ |
| G230 | — | 一致（参考） | `redundant-expression` `遠隔でリモート操作` → `遠隔操作` | — |
| G231 | — | 一致（参考） | `redundant-expression` `無色で色が付いていない` → `無色だ` | — |
| G232 | — | 一致（参考） | `redundant-expression` `不在でその場にいなかった` → `その場にいなかった` | — |
| G233 | △ | 一致（参考） | `redundant-expression` `下記に以下に` → `以下に` | — |
| G234 | — | 一致（参考） | `redundant-expression` `直後のすぐあとに` → `直後に` | — |
| G235 | — | 一致（参考） | `redundant-expression` `直ちにすぐに` → `直ちに` | — |
| G236 | — | 一致（参考） | `redundant-expression` `円形の丸い` → `円形の` | — |
| G237 | — | 一致（参考） | `redundant-expression` `通過して通り過ぎた` → `通過した` | — |
| G238 | △ | 一致（参考） | `redundant-expression` `等間隔に同じ間隔で` → `等間隔に` | — |
| G239 | — | 一致（参考） | `redundant-expression` `まとめて一括で` → `一括で` | — |
| G240 | — | 一致（参考） | `redundant-expression` `中止して取りやめ` → `取りやめ` | — |

### G241～G280　簡潔化・たり・文体

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G241 | △ | 一致（参考） | `redundant-expression` `出航前に燃料の補給を事前に` → `出航前に燃料の補給を` | — |
| G242 | ○ | 一致（参考） | `redundant-expression` `開けることができます` → `開けられます` | ○ |
| G243 | — | 一致（参考） | `redundant-expression` `水槽の清掃を実施しました` → `水槽を清掃しました` | — |
| G244 | — | 一致（参考） | `redundant-expression` `について調査を行った` → `を調査した` | — |
| G245 | — | 一致（参考） | `redundant-expression` `するようにしてください` → `してください` | — |
| G246 | — | 一致（参考） | `redundant-expression` `への交換が可能です` → `に交換できます` | — |
| G247 | — | 一致（参考） | `redundant-expression` `することをお願いします` → `してください` | — |
| G248 | — | 一致（参考） | `redundant-expression` `もう一度繰り返す` → `もう一度行う` | ○ |
| G249 | — | 一致（参考） | `redundant-expression` `場合においては` → `場合は` | ○ |
| G250 | — | 一致（参考） | `redundant-expression` `いただくことは可能でしょうか` → `いただけますか` | — |
| G251 | ○ | 一致（参考） | `tari-missing` `戻る` → `戻ったりする` | ○ |
| G252 | ○ | 一致（参考） | `tari-missing` `分けました` → `分けたりしました` | ○ |
| G253 | — | 一致（参考） | `tari-missing` `貼る` → `貼ったりする` | ○ |
| G254 | ○ | 一致（参考） | `tari-missing` `変える` → `変えたりする` | ○ |
| G255 | — | 一致（参考） | `tari-missing` `結び直します` → `結び直したりします` | ○ |
| G256 | ○ | 一致（参考） | `tari-missing` `下げて` → `下げたりして` | ○ |
| G257 | ○ | 一致（参考） | `tari-missing` `取り替える` → `取り替えたりする` | ○ |
| G258 | ○ | 一致（参考） | `tari-missing` `移す` → `移したりする` | ○ |
| G259 | ○ | 一致（参考） | `tari-missing` `加えて` → `加えたりして` | ○ |
| G260 | ○ | 一致（参考） | `tari-missing` `する` → `したりする` | ○ |
| G261 | ○ | 一致 | `style-inconsistency` `済ませる` → `済ませます` | — |
| G262 | — | 指摘 | `style-inconsistency` `いた` → `いました` | — |
| G263 | — | 指摘 | `style-inconsistency` `いない` → `いません` | — |
| G264 | — | 一致 | `style-inconsistency` `ある` → `あります` | — |
| G265 | — | 指摘 | `style-inconsistency` `した` → `しました` | — |
| G266 | ○ | 一致 | `style-inconsistency` `だ` → `です` | — |
| G267 | ○ | 指摘 | `style-inconsistency` `ある` → `あります` | — |
| G268 | — | 指摘 | `style-inconsistency` `押さえた` → `押さえました` | — |
| G269 | — | 一致 | `style-inconsistency` `ならない` → `なりません` | — |
| G270 | — | 指摘 | `style-inconsistency` `あった` → `ありました` | — |
| G271 | — | 指摘 | `style-inconsistency` `する` → `します` | — |
| G272 | — | 指摘 | `style-inconsistency` `整える` → `整えます` | — |
| G273 | ○ | 指摘 | `style-inconsistency` `始める` → `始めます` | — |
| G274 | ○ | 一致 | `style-inconsistency` `異なる` → `異なります` | — |
| G275 | ○ | 一致 | `style-inconsistency` `れます` → `れる` | — |
| G276 | ○ | 一致 | `style-inconsistency` `出る` → `出ます` | — |
| G277 | — | 一致 | `style-inconsistency` `でした` → `だった` | — |
| G278 | ○ | 一致 | `style-inconsistency` `ある` → `あります` | — |
| G279 | — | 一致 | `style-inconsistency` `なかった` → `ありませんでした` | — |
| G280 | — | 一致 | `style-inconsistency` `取り除きました` → `取り除いた` | — |

### G281～G320　約物・括弧

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| G281 | ○ | 指摘（参考） | `duplicate-punctuation` `、` → `削除する` | ○ |
| G282 | ○ | 指摘（参考） | `duplicate-punctuation` `、` → `削除する` | ○ |
| G283 | — | 指摘（参考） | `duplicate-punctuation` `、、` → `削除する` | ○ |
| G284 | ○ | 指摘（参考） | `duplicate-punctuation` `。` → `削除する` | ○ |
| G285 | ○ | 指摘（参考） | `duplicate-punctuation` `。` → `削除する` | ○ |
| G286 | — | 一致（参考） | `duplicate-punctuation` `。` → `、` | — |
| G287 | — | 一致 | `punctuation-style-mix` `,` → `、` | — |
| G288 | — | 一致（参考） | `duplicate-punctuation` `、` → `。` | — |
| G289 | ○ | 指摘（参考） | `duplicate-punctuation` `。` → `削除する` | ○ |
| G290 | — | 指摘（参考） | `duplicate-punctuation` `：` → `削除する` | — |
| G291 | ○ | 指摘 | `bracket-quote-mismatch` `（` → `対応する「）」を追加する` | ○ |
| G292 | ○ | 指摘 | `bracket-quote-mismatch` `「` → `対応する「」」を追加する` | ○ |
| G293 | ○ | 指摘 | `bracket-quote-mismatch` `『` → `対応する「』」を追加する` | ○ |
| G294 | ○ | 指摘 | `bracket-quote-mismatch` `【` → `対応する「】」を追加する` | ○ |
| G295 | ○ | 指摘 | `bracket-quote-mismatch` `（` → `対応する「）」を追加する` | ○ |
| G296 | ○ | 指摘 | `bracket-quote-mismatch` `」` → `対応する「「」を追加するか、不要な「」」を削除する` | ○ |
| G297 | ○ | 一致 | `bracket-quote-mismatch` `〕` → `）` | ○ |
| G298 | ○ | 一致 | `bracket-quote-mismatch` `）` → `〕` | ○ |
| G299 | ○ | 一致 | `bracket-quote-mismatch` `］` → `】` | ○ |
| G300 | ○ | 一致 | `bracket-quote-mismatch` `』` → `」` | ○ |
| G301 | ○ | 一致 | `bracket-quote-mismatch` `」` → `』` | ○ |
| G302 | ○ | 一致 | `bracket-quote-mismatch` `）】` → `】）` | ○ |
| G303 | ○ | 指摘 | `bracket-quote-mismatch` `）` → `不要な括弧を削除する` | ○ |
| G304 | ○ | 指摘 | `bracket-quote-mismatch` `〉` → `不要な括弧を削除する` | ○ |
| G305 | ○ | 指摘 | `bracket-quote-mismatch` `」` → `不要な括弧を削除する` | ○ |
| G306 | ○ | 指摘 | `bracket-quote-mismatch` `『` → `不要な括弧を削除する` | ○ |
| G307 | ○ | 指摘 | `bracket-quote-mismatch` `（` → `不要な括弧を削除する` | ○ |
| G308 | ○ | 一致（参考） | `space-after-question-exclamation` `？` → `？　` | — |
| G309 | ○ | 一致（参考） | `space-after-question-exclamation` `！` → `！　` | — |
| G310 | ○ | 一致（参考） | `space-after-question-exclamation` `？` → `？　` | — |
| G311 | ○ | 一致（参考） | `space-after-question-exclamation` `！` → `！　` | — |
| G312 | ○ | 一致（参考） | `space-after-question-exclamation` `？` → `？　` | — |
| G313 | ○ | 一致（参考） | `even-leader` `…` → `……` | — |
| G314 | ○ | 一致（参考） | `even-leader` `…` → `……` | — |
| G315 | ○ | 一致（参考） | `even-leader` `………` → `……` | — |
| G316 | ○ | 一致（参考） | `even-dash` `―` → `――` | — |
| G317 | ○ | 一致（参考） | `even-dash` `―――` → `――` | — |
| G318 | — | 指摘（参考） | `duplicate-punctuation` `。` → `削除する` | — |
| G319 | — | 指摘（参考） | `duplicate-punctuation` ` ` → `削除する` | — |
| G320 | — | 指摘（参考） | `duplicate-punctuation` `。` → `削除する` | ○ |

### G321～G360　技術名・技術語の意味

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 | 英語検査追加 |
| --- | --- | --- | --- | --- | --- |
| G321 | — | 一致 | `term-notation` `TypeScritp` → `「TypeScript」に変更する` | △ | 一致 |
| G322 | — | 一致 | `term-notation` `Pyhton` → `「Python」に変更する` | ○ | 一致 |
| G323 | — | 一致 | `term-notation` `Rbuy` → `「Ruby」に変更する` | ○ | 一致 |
| G324 | — | 一致 | `term-notation` `Ruts` → `「Rust」に変更する` | — | 一致 |
| G325 | — | 一致 | `term-notation` `Kotiln` → `「Kotlin」に変更する` | △ | 一致 |
| G326 | — | 一致 | `term-notation` `Veu.js` → `「Vue.js」に変更する` | △ | 一致 |
| G327 | — | 一致 | `term-notation` `Recat` → `「React」に変更する` | ○ | 一致 |
| G328 | — | 一致 | `term-notation` `Angluar` → `「Angular」に変更する` | ○ | 一致 |
| G329 | — | 一致 | `term-notation` `Sveltte` → `「Svelte」に変更する` | ○ | 一致 |
| G330 | — | 一致 | `term-notation` `NmuPy` → `「NumPy」に変更する` | △ | 一致 |
| G331 | — | 一致 | `term-notation` `pandsa` → `「pandas」に変更する` | ○ | 一致 |
| G332 | — | 一致 | `term-notation` `FsatAPI` → `「FastAPI」に変更する` | △ | 一致 |
| G333 | — | 一致 | `term-notation` `GrahpQL` → `「GraphQL」に変更する` | △ | 一致 |
| G334 | — | 一致 | `term-notation` `SQlitee` → `「SQLite」に変更する` | △ | 一致 |
| G335 | — | 一致 | `term-notation` `MaraDB` → `「MariaDB」に変更する` | △ | 一致 |
| G336 | — | 一致 | `term-notation` `Redsi` → `「Redis」に変更する` | △ | 一致 |
| G337 | — | 一致 | `term-notation` `GitHbu` → `「GitHub」に変更する` | △ | 一致 |
| G338 | — | 一致 | `term-notation` `GitLba` → `「GitLab」に変更する` | △ | 一致 |
| G339 | — | 一致 | `term-notation` `Jenkisn` → `「Jenkins」に変更する` | ○ | 一致 |
| G340 | — | 一致 | `term-notation` `Kubernets` → `「Kubernetes」に変更する` | △ | 一致 |
| G341 | — | 一致 | `term-notation` `Promethues` → `「Prometheus」に変更する` | ○ | 一致 |
| G342 | — | 一致 | `term-notation` `Grafnaa` → `「Grafana」に変更する` | △ | 一致 |
| G343 | — | 一致 | `term-notation` `Terrafomr` → `「Terraform」に変更する` | △ | 一致 |
| G344 | — | 一致 | `term-notation` `Ansbile` → `「Ansible」に変更する` | △ | 一致 |
| G345 | — | 一致 | `term-notation` `Elasticseach` → `「Elasticsearch」に変更する` | △ | 一致 |
| G346 | — | 一致 | `term-notation` `OepnSearch` → `「OpenSearch」に変更する` | △ | 一致 |
| G347 | — | 一致 | `term-notation` `Playwirght` → `「Playwright」に変更する` | ○ | 一致 |
| G348 | — | 一致 | `term-notation` `Rufff` → `「Ruff」に変更する` | ○ | 一致 |
| G349 | — | 一致 | `term-notation` `CMeak` → `「CMake」に変更する` | △ | 一致 |
| G350 | — | 一致 | `term-notation` `Pancod` → `「Pandoc」に変更する` | △ | 一致 |
| G351 | — | 一致（参考） | `term-notation` `スタック` → `キュー` | — | 一致 |
| G352 | — | 一致（参考） | `term-notation` `ロールフォワード` → `ロールバック` | — | 一致 |
| G353 | — | 一致（参考） | `term-notation` `レイテンシ` → `スループット` | — | 一致 |
| G354 | — | 一致（参考） | `term-notation` `認可` → `認証` | — | 一致 |
| G355 | — | 一致（参考） | `term-notation` `非可逆圧縮` → `可逆圧縮` | — | 一致 |
| G356 | — | 一致（参考） | `term-notation` `正規化` → `重複排除` | — | 一致 |
| G357 | — | 一致（参考） | `term-notation` `非同期` → `同期` | — | 一致 |
| G358 | — | 一致（参考） | `term-notation` `ウォッチ式` → `ブレークポイント` | — | 一致 |
| G359 | — | 一致（参考） | `term-notation` `最頻値` → `中央値` | — | 一致 |
| G360 | — | 一致（参考） | `term-notation` `ロールバック` → `コミット` | — | 一致 |

### G361～G380　表記揺れ・字幅

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 | 英語検査追加 |
| --- | --- | --- | --- | --- | --- |
| G361 | ○ | 一致 | `number-width-mix` `２` → `「2」に変更して統一する` | — | 一致 |
| G362 | ○ | 一致 | `number-width-mix` `３` → `「3」に変更して統一する` | — | 一致 |
| G363 | ○ | 一致 | `number-width-mix` `４０` → `「40」に変更して統一する` | — | 一致 |
| G364 | ○ | 一致 | `alphabet-width` `Ｂ` → `「B」に変更する` | — | 一致 |
| G365 | ○ | 一致 | `alphabet-width` `ＰＤＦ` → `「PDF」に変更する` | — | 一致 |
| G366 | ○ | 一致 | `alphabet-width` `ＵＲＬ` → `「URL」に変更する` | — | 一致 |
| G367 | ○ | 一致 | `symbol-width-mix` `％` → `「%」に変更して統一する` | — | 一致 |
| G368 | ○ | 指摘 | `halfwidth-kana` `｢` → `「「」に変更する` | — | 指摘 |
| G369 | ○ | 指摘 | `symbol-width-mix` `：` → `「:」に変更して統一する` | — | 指摘 |
| G370 | — | 一致 | `symbol-width-mix` `－` → `「-」に変更して統一する` | — | 一致 |
| G371 | ○ | 一致 | `katakana-chouon` `サーバ` → `「サーバー」に変更する` | ○ | 一致 |
| G372 | ○ | 一致 | `katakana-chouon` `プリンタ` → `「プリンター」に変更する` | ○ | 一致 |
| G373 | — | 一致 | `katakana-chouon` `－` → `「ー」に変更する` | △ | 一致 |
| G374 | ○ | 一致 | `katakana-chouon` `ユーザ` → `「ユーザー」に変更する` | ○ | 一致 |
| G375 | — | 一致 | `katakana-chouon` `－` → `「ー」に変更する` | △ | 一致 |
| G376 | ○ | 一致 | `halfwidth-kana` `ｴﾚﾍﾞｰﾀｰ` → `「エレベーター」に変更する` | ○ | 一致 |
| G377 | — | 一致（参考） | `okurigana-variant` `問合せ` → `「問い合わせ」に変更する` | ○ | 一致 |
| G378 | — | 一致（参考） | `okurigana-variant` `見積り` → `「見積もり」に変更する` | ○ | 一致 |
| G379 | — | 一致（参考） | `okurigana-variant` `打合せ` → `「打ち合わせ」に変更する` | ○ | 一致 |
| G380 | — | 一致（参考） | `okurigana-variant` `申込み` → `「申し込み」に変更する` | ○ | 一致 |

### G381～G400　英単語の綴り

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 | 英語検査追加 |
| --- | --- | --- | --- | --- | --- |
| G381 | — | — | — | ○ | 一致 `spell-unknown-word` `configuraiton` → `configuration` |
| G382 | — | — | — | ○ | 一致 `spell-unknown-word` `exampel` → `example` |
| G383 | — | — | — | ○ | 一致 `spell-unknown-word` `compleated` → `completed` |
| G384 | — | — | — | ○ | 一致 `spell-unknown-word` `updatee` → `update` |
| G385 | — | — | — | ○ | 一致 `spell-unknown-word` `downlaod` → `download` |
| G386 | — | — | — | ○ | 一致 `spell-unknown-word` `comfirmation` → `confirmation` |
| G387 | — | — | — | ○ | 一致 `spell-unknown-word` `contarct` → `contact` |
| G388 | — | — | — | ○ | 一致 `spell-unknown-word` `formatt` → `format` |
| G389 | — | — | — | ○ | 一致 `spell-unknown-word` `widht` → `width` |
| G390 | — | — | — | ○ | 一致 `spell-unknown-word` `descirption` → `description` |
| G391 | — | — | — | ○ | 一致 `spell-unknown-word` `avaiable` → `available` |
| G392 | — | — | — | ○ | 一致 `spell-unknown-word` `requierd` → `required` |
| G393 | — | — | — | ○ | 一致 `spell-unknown-word` `locaiton` → `location` |
| G394 | — | — | — | ○ | 一致 `spell-unknown-word` `cler` → `clear` |
| G395 | — | — | — | ○ | 一致 `spell-unknown-word` `serach` → `search` |
| G396 | — | — | — | ○ | 一致 `spell-unknown-word` `refernece` → `reference` |
| G397 | — | — | — | ○ | 一致 `spell-unknown-word` `faield` → `failed` |
| G398 | — | — | — | △ | 一致 `spell-unknown-word` `timestmap` → `timestamp` |
| G399 | — | — | — | ○ | 一致 `spell-unknown-word` `distnace` → `distance` |
| G400 | — | — | — | ○ | 一致 `spell-unknown-word` `attachemnt` → `attachment` |

### P001～P040　接続詞

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P001 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P002 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P003 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P004 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P005 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P006 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P007 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P008 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P009 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P010 | ○ | 一致（参考） | `oyobi-narabini` `並びに` → `「及び」に変更する` | — |
| P011 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P012 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P013 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P014 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P015 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P016 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P017 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P018 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P019 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P020 | ○ | 一致（参考） | `matawa-wakushikuwa` `若しくは` → `「又は」に変更する` | — |
| P021 | ○ | 一致（参考） | `oyobi-narabini` `および` → `「及び」に変更する` | ○ |
| P022 | ○ | 一致（参考） | `oyobi-narabini` `および` → `「及び」に変更する` | ○ |
| P023 | ○ | 一致（参考） | `oyobi-narabini` `および` → `「及び」に変更する` | ○ |
| P024 | ○ | 一致（参考） | `oyobi-narabini` `および` → `「及び」に変更する` | ○ |
| P025 | ○ | 一致（参考） | `oyobi-narabini` `および` → `「及び」に変更する` | ○ |
| P026 | ○ | 一致（参考） | `oyobi-narabini` `および` → `「及び」に変更する` | ○ |
| P027 | ○ | 一致（参考） | `matawa-wakushikuwa` `または` → `「又は」に変更する` | ○ |
| P028 | ○ | 一致（参考） | `matawa-wakushikuwa` `または` → `「又は」に変更する` | ○ |
| P029 | ○ | 一致（参考） | `matawa-wakushikuwa` `または` → `「又は」に変更する` | ○ |
| P030 | ○ | 一致（参考） | `matawa-wakushikuwa` `または` → `「又は」に変更する` | ○ |
| P031 | ○ | 一致（参考） | `matawa-wakushikuwa` `または` → `「又は」に変更する` | ○ |
| P032 | ○ | 一致（参考） | `matawa-wakushikuwa` `または` → `「又は」に変更する` | ○ |
| P033 | ○ | 一致（参考） | `oyobi-narabini` `ならびに` → `「並びに」に変更する` | ○ |
| P034 | ○ | 一致（参考） | `oyobi-narabini` `ならびに` → `「並びに」に変更する` | ○ |
| P035 | ○ | 一致（参考） | `oyobi-narabini` `ならびに` → `「並びに」に変更する` | ○ |
| P036 | ○ | 一致（参考） | `oyobi-narabini` `ならびに` → `「並びに」に変更する` | ○ |
| P037 | ○ | 一致（参考） | `matawa-wakushikuwa` `もしくは` → `「若しくは」に変更する` | ○ |
| P038 | ○ | 一致（参考） | `matawa-wakushikuwa` `もしくは` → `「若しくは」に変更する` | ○ |
| P039 | ○ | 一致（参考） | `matawa-wakushikuwa` `もしくは` → `「若しくは」に変更する` | ○ |
| P040 | ○ | 一致（参考） | `matawa-wakushikuwa` `もしくは` → `「若しくは」に変更する` | ○ |

### P041～P100　仮名書き・補助動詞など

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P041 | ○ | 一致 | `kanji-opening` `但し` → `「ただし」に変更する` | ○ |
| P042 | ○ | 一致 | `kanji-opening` `但し` → `「ただし」に変更する` | ○ |
| P043 | ○ | 一致 | `kanji-opening` `但し` → `「ただし」に変更する` | ○ |
| P044 | ○ | 一致 | `kanji-opening` `尚` → `「なお」に変更する` | ○ |
| P045 | ○ | 一致 | `kanji-opening` `尚` → `「なお」に変更する` | ○ |
| P046 | ○ | 一致 | `orthography-variant` `又` → `「また」に変更する` | ○ |
| P047 | ○ | 一致 | `orthography-variant` `又` → `「また」に変更する` | ○ |
| P048 | ○ | 一致 | `kanji-opening` `従って` → `「したがって」に変更する` | ○ |
| P049 | ○ | 一致 | `kanji-opening` `従って` → `「したがって」に変更する` | ○ |
| P050 | — | 一致 | `kanji-opening` `且つ` → `「かつ」に変更する` | ○ |
| P051 | ○ | 一致 | `kanji-opening` `予め` → `「あらかじめ」に変更する` | ○ |
| P052 | ○ | 一致 | `kanji-opening` `概ね` → `「おおむね」に変更する` | ○ |
| P053 | ○ | 一致 | `kanji-opening` `凡そ` → `「およそ」に変更する` | ○ |
| P054 | ○ | 一致 | `kanji-opening` `丁度` → `「ちょうど」に変更する` | ○ |
| P055 | ○ | 一致 | `kanji-opening` `是非` → `「ぜひ」に変更する` | — |
| P056 | ○ | 一致 | `kanji-opening` `予め` → `「あらかじめ」に変更する` | ○ |
| P057 | ○ | 一致 | `kanji-opening` `概ね` → `「おおむね」に変更する` | ○ |
| P058 | ○ | 一致 | `kanji-opening` `沢山` → `「たくさん」に変更する` | ○ |
| P059 | ○ | 一致 | `kanji-opening` `色々` → `「いろいろ」に変更する` | ○ |
| P060 | ○ | 一致 | `kanji-opening` `直ぐ` → `「すぐ」に変更する` | ○ |
| P061 | ○ | 一致 | `kanji-opening` `下さい` → `「ください」に変更する` | ○ |
| P062 | ○ | 一致 | `kanji-opening` `頂く` → `「いただく」に変更する` | ○ |
| P063 | ○ | 一致 | `kanji-opening` `致します` → `「いたします」に変更する` | ○ |
| P064 | ○ | 一致 | `orthography-variant` `見て` → `「みて」に変更する` | — |
| P065 | ○ | 一致 | `orthography-variant` `置く` → `「おく」に変更する` | ○ |
| P066 | — | 一致 | `kanji-opening` `来た` → `「きた」に変更する` | ○ |
| P067 | — | 一致 | `kanji-opening` `行く` → `「いく」に変更する` | ○ |
| P068 | — | 一致 | `kanji-opening` `仕舞う` → `「しまう」に変更する` | ○ |
| P069 | ○ | 一致 | `orthography-variant` `有る` → `「ある」に変更する` | ○ |
| P070 | ○ | 一致 | `orthography-variant` `居る` → `「いる」に変更する` | ○ |
| P071 | ○ | 一致 | `kanji-opening` `事` → `「こと」に変更する` | ○ |
| P072 | ○ | 一致 | `kanji-opening` `事` → `「こと」に変更する` | ○ |
| P073 | ○ | 一致 | `kanji-opening` `事` → `「こと」に変更する` | ○ |
| P074 | ○ | 一致 | `kanji-opening` `事` → `「こと」に変更する` | ○ |
| P075 | ○ | 一致 | `kanji-opening` `時` → `「とき」に変更する` | ○ |
| P076 | ○ | 一致 | `kanji-opening` `時` → `「とき」に変更する` | ○ |
| P077 | ○ | 一致 | `kanji-opening` `時` → `「とき」に変更する` | ○ |
| P078 | ○ | 一致 | `kanji-opening` `物` → `「もの」に変更する` | — |
| P079 | ○ | 一致 | `kanji-opening` `所` → `「ところ」に変更する` | — |
| P080 | ○ | 一致 | `kanji-opening` `為` → `「ため」に変更する` | ○ |
| P081 | ○ | 一致 | `kanji-opening` `予め` → `「あらかじめ」に変更する` | ○ |
| P082 | ○ | 一致 | `kanji-opening` `概ね` → `「おおむね」に変更する` | ○ |
| P083 | ○ | 一致 | `kanji-opening` `殆ど` → `「ほとんど」に変更する` | ○ |
| P084 | — | 一致 | `kanji-opening` `何卒` → `「なにとぞ」に変更する` | — |
| P085 | ○ | 一致 | `kanji-opening` `凡そ` → `「およそ」に変更する` | ○ |
| P086 | — | 一致 | `kanji-opening` `如何に` → `「いかに」に変更する` | ○ |
| P087 | — | 一致 | `kanji-opening` `寧ろ` → `「むしろ」に変更する` | ○ |
| P088 | ○ | 一致（参考） | `jouyou-kanji` `屡々` → `「しばしば」に変更する` | ○ |
| P089 | ○ | 一致 | `kanji-opening` `下さい` → `「ください」に変更する` | ○ |
| P090 | ○ | 一致 | `kanji-opening` `致します` → `「いたします」に変更する` | ○ |
| P091 | ○ | 一致 | `kanji-opening` `頂きます` → `「いただきます」に変更する` | ○ |
| P092 | ○ | 一致 | `orthography-variant` `置いて` → `「おいて」に変更する` | ○ |
| P093 | ○ | 一致 | `orthography-variant` `見て` → `「みて」に変更する` | — |
| P094 | — | 一致 | `kanji-opening` `行きます` → `「いきます」に変更する` | ○ |
| P095 | — | 一致 | `kanji-opening` `来ました` → `「きました」に変更する` | ○ |
| P096 | ○ | 一致 | `kanji-opening` `参ります` → `「まいります」に変更する` | — |
| P097 | — | 一致 | `kanji-opening` `在る` → `「ある」に変更する` | ○ |
| P098 | — | 一致 | `kanji-opening` `欲しい` → `「ほしい」に変更する` | ○ |
| P099 | ○ | 一致（参考） | `jouyou-kanji` `貰う` → `「もらう」に変更する` | ○ |
| P100 | ○ | 一致 | `kanji-opening` `出来る` → `「できる」に変更する` | ○ |

### P101～P120　表外字

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P101 | ○ | 一致（参考） | `jouyou-kanji` `抽籤` → `「抽選」に変更する` | ○ |
| P102 | ○ | 指摘（参考） | `jouyou-kanji` `罹患` → `「り患」に変更する` | ○ |
| P103 | ○ | 指摘（参考） | `jouyou-kanji` `脆弱` → `「ぜい弱」に変更する` | ○ |
| P104 | ○ | 一致（参考） | `jouyou-kanji` `濾過` → `「ろ過」に変更する` | ○ |
| P105 | ○ | 指摘（参考） | `jouyou-kanji` `梱包` → `「こん包」に変更する` | ○ |
| P106 | ○ | 一致（参考） | `jouyou-kanji` `洩` → `「えい」に変更する` | ○ |
| P107 | ○ | 一致（参考） | `jouyou-kanji` `蝿` → `「ハエ」に変更する` | ○ |
| P108 | ○ | 一致（参考） | `jouyou-kanji` `碍子` → `「がい子」に変更する` | ○ |
| P109 | ○ | 一致（参考） | `jouyou-kanji` `鋲` → `「びょう」に変更する` | ○ |
| P110 | ○ | 一致（参考） | `jouyou-kanji` `雛` → `「ひな」に変更する` | ○ |
| P111 | ○ | 一致（参考） | `jouyou-kanji` `黴` → `「カビ」に変更する` | ○ |
| P112 | ○ | 一致（参考） | `jouyou-kanji` `水溜まり` → `「水たまり」に変更する` | ○ |
| P113 | ○ | 指摘（参考） | `jouyou-kanji` `灌水` → `「かん水」に変更する` | ○ |
| P114 | ○ | 一致（参考） | `jouyou-kanji` `紐` → `「ひも」に変更する` | ○ |
| P115 | ○ | 一致（参考） | `jouyou-kanji` `摺り見本` → `「印刷見本」に変更する` | ○ |
| P116 | ○ | 一致（参考） | `jouyou-kanji` `檻` → `「おり」に変更する` | ○ |
| P117 | ○ | 一致（参考） | `jouyou-kanji` `梯子` → `「はしご」に変更する` | ○ |
| P118 | ○ | 一致（参考） | `jouyou-kanji` `取り纏め` → `「取りまとめ」に変更する` | ○ |
| P119 | ○ | 一致（参考） | `jouyou-kanji` `箒` → `「ほうき」に変更する` | ○ |
| P120 | ○ | 一致（参考） | `jouyou-kanji` `斡旋` → `「あっせん」に変更する` | ○ |

### P121～P140　箇条書き

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P121 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P122 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P123 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P124 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P125 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P126 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P127 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P128 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P129 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P130 | ○ | 指摘（参考） | `bullet-punctuation` `。` → `句点「。」を削除する` | — |
| P131 | ○ | 指摘（参考） | `bullet-punctuation` `る` → `句点「。」を追加する` | — |
| P132 | ○ | 指摘（参考） | `bullet-punctuation` `い` → `句点「。」を追加する` | — |
| P133 | ○ | 指摘（参考） | `bullet-punctuation` `た` → `句点「。」を追加する` | — |
| P134 | ○ | 指摘（参考） | `bullet-punctuation` `す` → `句点「。」を追加する` | — |
| P135 | ○ | 指摘（参考） | `bullet-punctuation` `い` → `句点「。」を追加する` | — |
| P136 | ○ | 指摘（参考） | `bullet-punctuation` `ん` → `句点「。」を追加する` | — |
| P137 | ○ | 指摘（参考） | `bullet-punctuation` `す` → `句点「。」を追加する` | — |
| P138 | ○ | 指摘（参考） | `bullet-punctuation` `る` → `句点「。」を追加する` | — |
| P139 | ○ | 指摘（参考） | `bullet-punctuation` `す` → `句点「。」を追加する` | — |
| P140 | ○ | 指摘（参考） | `bullet-punctuation` `た` → `句点「。」を追加する` | — |

### P141～P160　数字幅・元年

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P141 | ○ | 一致 | `number-width-mix` `１９` → `「19」に変更して統一する` | — |
| P142 | ○ | 一致 | `number-width-mix` `３` → `「3」に変更して統一する` | — |
| P143 | ○ | 一致 | `number-width-mix` `３０` → `「30」に変更して統一する` | — |
| P144 | ○ | 一致 | `number-width-mix` `２` → `「2」に変更して統一する` | ○ |
| P145 | ○ | 一致 | `number-width-mix` `１` → `「1」に変更して統一する` | — |
| P146 | ○ | 一致 | `number-width-mix` `１２０` → `「120」に変更して統一する` | — |
| P147 | ○ | 一致 | `number-width-mix` `５` → `「5」に変更して統一する` | — |
| P148 | ○ | 一致 | `number-width-mix` `４５` → `「45」に変更して統一する` | — |
| P149 | ○ | 一致 | `number-width-mix` `１` → `「1」に変更して統一する` | — |
| P150 | ○ | 一致 | `number-width-mix` `１` → `「1」に変更して統一する` | — |
| P151 | ○ | 一致（参考） | `era-first-year` `令和1年` → `令和元年` | ○ |
| P152 | ○ | 一致（参考） | `era-first-year` `令和1年` → `令和元年` | ○ |
| P153 | ○ | 一致（参考） | `era-first-year` `令和1年` → `令和元年` | ○ |
| P154 | ○ | 一致（参考） | `era-first-year` `令和1年` → `令和元年` | ○ |
| P155 | ○ | 一致（参考） | `era-first-year` `平成1年` → `平成元年` | ○ |
| P156 | ○ | 一致（参考） | `era-first-year` `平成1年` → `平成元年` | ○ |
| P157 | ○ | 一致（参考） | `era-first-year` `平成1年` → `平成元年` | ○ |
| P158 | ○ | 一致（参考） | `era-first-year` `昭和1年` → `昭和元年` | ○ |
| P159 | ○ | 一致（参考） | `era-first-year` `大正1年` → `大正元年` | ○ |
| P160 | ○ | 一致（参考） | `era-first-year` `大正1年` → `大正元年` | ○ |

### P161～P200　送り仮名

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P161 | ○ | 一致（参考） | `okurigana-variant` `預かり金` → `「預り金」に変更する` | ○ |
| P162 | ○ | 一致（参考） | `okurigana-variant` `植え付け` → `「植付け」に変更する` | ○ |
| P163 | ○ | 一致（参考） | `okurigana-variant` `受け皿` → `「受皿」に変更する` | ○ |
| P164 | ○ | 一致（参考） | `okurigana-variant` `受け持ち` → `「受持ち」に変更する` | ○ |
| P165 | ○ | 一致（参考） | `okurigana-variant` `受け渡し` → `「受渡し」に変更する` | ○ |
| P166 | ○ | 一致（参考） | `okurigana-variant` `打ち切り` → `「打切り」に変更する` | ○ |
| P167 | ○ | 一致（参考） | `okurigana-variant` `埋め立て` → `「埋立て」に変更する` | ○ |
| P168 | ○ | 一致（参考） | `okurigana-variant` `売り出し` → `「売出し」に変更する` | ○ |
| P169 | ○ | 一致（参考） | `okurigana-variant` `売り場` → `「売場」に変更する` | ○ |
| P170 | ○ | 一致（参考） | `okurigana-variant` `帯留め` → `「帯留」に変更する` | ○ |
| P171 | ○ | 一致（参考） | `okurigana-variant` `買い取り` → `「買取り」に変更する` | ○ |
| P172 | ○ | 一致（参考） | `okurigana-variant` `格付け` → `「格付」に変更する` | ○ |
| P173 | ○ | 一致（参考） | `okurigana-variant` `貸し切り` → `「貸切り」に変更する` | ○ |
| P174 | ○ | 一致（参考） | `okurigana-variant` `貸し出し` → `「貸出し」に変更する` | ○ |
| P175 | ○ | 一致（参考） | `okurigana-variant` `貸し付け` → `「貸付け」に変更する` | ○ |
| P176 | ○ | 一致（参考） | `okurigana-variant` `借り入れ` → `「借入れ」に変更する` | ○ |
| P177 | ○ | 一致（参考） | `okurigana-variant` `期限付き` → `「期限付」に変更する` | ○ |
| P178 | ○ | 一致（参考） | `okurigana-variant` `切り上げ` → `「切上げ」に変更する` | ○ |
| P179 | ○ | 一致（参考） | `okurigana-variant` `切り下げ` → `「切下げ」に変更する` | ○ |
| P180 | ○ | 一致（参考） | `okurigana-variant` `切り捨て` → `「切捨て」に変更する` | ○ |
| P181 | ○ | 一致（参考） | `okurigana-variant` `切り取り` → `「切取り」に変更する` | ○ |
| P182 | ○ | 一致（参考） | `okurigana-variant` `組み替え` → `「組替え」に変更する` | ○ |
| P183 | ○ | 一致（参考） | `okurigana-variant` `組み立て` → `「組立て」に変更する` | ○ |
| P184 | ○ | 一致（参考） | `okurigana-variant` `繰り越し` → `「繰越し」に変更する` | ○ |
| P185 | ○ | 一致（参考） | `okurigana-variant` `差し止め` → `「差止め」に変更する` | ○ |
| P186 | ○ | 一致（参考） | `okurigana-variant` `仕分け` → `「仕分」に変更する` | ○ |
| P187 | ○ | 一致（参考） | `okurigana-variant` `据え置き` → `「据置き」に変更する` | ○ |
| P188 | ○ | 一致（参考） | `okurigana-variant` `据え付け` → `「据付け」に変更する` | ○ |
| P189 | ○ | 一致（参考） | `okurigana-variant` `立ち入り` → `「立入り」に変更する` | ○ |
| P190 | ○ | 一致（参考） | `okurigana-variant` `積み立て` → `「積立て」に変更する` | ○ |
| P191 | ○ | 一致（参考） | `okurigana-variant` `釣り銭` → `「釣銭」に変更する` | ○ |
| P192 | ○ | 一致（参考） | `okurigana-variant` `取り決め` → `「取決め」に変更する` | ○ |
| P193 | ○ | 一致（参考） | `okurigana-variant` `取り締まり` → `「取締り」に変更する` | ○ |
| P194 | ○ | 一致（参考） | `okurigana-variant` `取り付け` → `「取付け」に変更する` | ○ |
| P195 | ○ | 一致（参考） | `okurigana-variant` `乗り換え` → `「乗換え」に変更する` | ○ |
| P196 | ○ | 一致（参考） | `okurigana-variant` `貼り付け` → `「貼付け」に変更する` | ○ |
| P197 | ○ | 一致（参考） | `okurigana-variant` `引き渡し` → `「引渡し」に変更する` | ○ |
| P198 | ○ | 一致（参考） | `okurigana-variant` `未払い` → `「未払」に変更する` | ○ |
| P199 | ○ | 一致（参考） | `okurigana-variant` `持ち込み` → `「持込み」に変更する` | ○ |
| P200 | — | 一致（参考） | `okurigana-variant` `譲り渡し` → `「譲渡し」に変更する` | ○ |

### P201～P240　広報の敬体

| ID | 前回 otak-lsp | 今回 | 範囲と候補 | Just Right!7 前回 |
| --- | --- | --- | --- | --- |
| P201 | ○ | 一致（参考） | `style-inconsistency` `開く` → `開きます` | ○ |
| P202 | ○ | 一致（参考） | `style-inconsistency` `選べる` → `選べます` | ○ |
| P203 | ○ | 一致（参考） | `style-inconsistency` `調べる` → `調べます` | ○ |
| P204 | ○ | 一致（参考） | `style-inconsistency` `届く` → `届きます` | ○ |
| P205 | ○ | 一致（参考） | `style-inconsistency` `渡す` → `渡します` | ○ |
| P206 | ○ | 一致（参考） | `style-inconsistency` `並ぶ` → `並びます` | ○ |
| P207 | ○ | 一致（参考） | `style-inconsistency` `配る` → `配ります` | ○ |
| P208 | ○ | 一致（参考） | `style-inconsistency` `受け付ける` → `受け付けます` | ○ |
| P209 | ○ | 一致（参考） | `style-inconsistency` `伝える` → `伝えます` | ○ |
| P210 | ○ | 一致（参考） | `style-inconsistency` `貼る` → `貼ります` | ○ |
| P211 | ○ | 一致（参考） | `style-inconsistency` `学べる` → `学べます` | ○ |
| P212 | ○ | 一致（参考） | `style-inconsistency` `する` → `します` | ○ |
| P213 | ○ | 一致（参考） | `style-inconsistency` `止まる` → `止まります` | ○ |
| P214 | ○ | 一致（参考） | `style-inconsistency` `貸す` → `貸します` | ○ |
| P215 | ○ | 一致（参考） | `style-inconsistency` `見守る` → `見守ります` | ○ |
| P216 | ○ | 一致（参考） | `style-inconsistency` `持つ` → `持ちます` | ○ |
| P217 | ○ | 一致（参考） | `style-inconsistency` `使える` → `使えます` | ○ |
| P218 | ○ | 一致（参考） | `style-inconsistency` `見える` → `見えます` | ○ |
| P219 | ○ | 一致（参考） | `style-inconsistency` `巡る` → `巡ります` | ○ |
| P220 | ○ | 一致（参考） | `style-inconsistency` `戻る` → `戻ります` | ○ |
| P221 | ○ | 一致（参考） | `style-inconsistency` `見つかった` → `見つかりました` | ○ |
| P222 | ○ | 一致（参考） | `style-inconsistency` `集まった` → `集まりました` | ○ |
| P223 | ○ | 一致（参考） | `style-inconsistency` `した` → `しました` | ○ |
| P224 | ○ | 一致（参考） | `style-inconsistency` `写した` → `写しました` | ○ |
| P225 | ○ | 一致（参考） | `style-inconsistency` `届けた` → `届けました` | ○ |
| P226 | ○ | 一致（参考） | `style-inconsistency` `歩いた` → `歩きました` | ○ |
| P227 | ○ | 一致（参考） | `style-inconsistency` `並べた` → `並べました` | ○ |
| P228 | ○ | 一致（参考） | `style-inconsistency` `始まった` → `始まりました` | ○ |
| P229 | ○ | 一致（参考） | `style-inconsistency` `決まった` → `決まりました` | ○ |
| P230 | ○ | 一致（参考） | `style-inconsistency` `楽しんだ` → `楽しみました` | ○ |
| P231 | ○ | 一致（参考） | `style-inconsistency` `増えた` → `増えました` | ○ |
| P232 | ○ | 一致（参考） | `style-inconsistency` `建った` → `建ちました` | ○ |
| P233 | ○ | 一致（参考） | `style-inconsistency` `広がった` → `広がりました` | ○ |
| P234 | ○ | 一致（参考） | `style-inconsistency` `生まれた` → `生まれました` | ○ |
| P235 | ○ | 一致（参考） | `style-inconsistency` `乗った` → `乗りました` | ○ |
| P236 | ○ | 一致（参考） | `style-inconsistency` `読んだ` → `読みました` | ○ |
| P237 | ○ | 一致（参考） | `style-inconsistency` `進んだ` → `進みました` | ○ |
| P238 | ○ | 一致（参考） | `style-inconsistency` `残った` → `残りました` | ○ |
| P239 | ○ | 一致（参考） | `style-inconsistency` `なった` → `なりました` | ○ |
| P240 | ○ | 一致（参考） | `style-inconsistency` `だ` → `です` | ○ |
