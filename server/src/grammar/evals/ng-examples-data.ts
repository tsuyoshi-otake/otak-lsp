/**
 * NG Examples Data for Evals
 * Feature: advanced-grammar-rules
 * Task: 23. NG例データファイルの作成
 *
 * 全43カテゴリのNG例を構造化データとして定義
 * 2025-12-10時点の全NG例を含む
 */

/**
 * NG例のステータス
 */
export type NGExampleStatus = 'IMPLEMENTED' | 'NOT_IMPL';

/**
 * NG例カテゴリ
 */
export interface NGExampleCategory {
  /** カテゴリID */
  id: string;
  /** カテゴリ名 */
  name: string;
  /** 説明 */
  description: string;
  /** 期待されるルールコード */
  expectedRule: string;
  /** 検出期待（未指定の場合はtrue） */
  expectedDetection?: boolean;
  /** 実装ステータス */
  status: NGExampleStatus;
  /** NG例のリスト */
  examples: NGExample[];
}

/**
 * NG例
 */
export interface NGExample {
  /** 例文（NG） */
  text: string;
  /** 正しい例文（あれば） */
  correctText?: string;
  /** 検出期待（未指定の場合はカテゴリに従う） */
  expectedDetection?: boolean;
  /** 説明 */
  description?: string;
}

/**
 * 全NG例カテゴリデータ
 */
export const NG_EXAMPLE_CATEGORIES: NGExampleCategory[] = [
  // ==========================================
  // 実装済みルール（15カテゴリ）
  // ==========================================

  // 1. 二重助詞
  {
    id: 'double-particle',
    name: '二重助詞',
    description: '同じ助詞が連続して出現する誤り',
    expectedRule: 'double-particle',
    status: 'IMPLEMENTED',
    examples: [
      { text: '私がが行く', correctText: '私が行く', description: '「が」の重複' },
      { text: '本をを読む', correctText: '本を読む', description: '「を」の重複' },
      { text: '学校にに行く', correctText: '学校に行く', description: '「に」の重複' },
      { text: '彼とと話す', correctText: '彼と話す', description: '「と」の重複' }
    ]
  },

  // 2. 助詞連続
  {
    id: 'particle-sequence',
    name: '助詞連続',
    description: '不適切な助詞の連続使用',
    expectedRule: 'particle-sequence',
    status: 'IMPLEMENTED',
    examples: [
      { text: '彼がを見た', description: '「がを」の不適切な連続' },
      { text: '私をが呼んだ', description: '「をが」の不適切な連続' },
      { text: '本にを置く', description: '「にを」の不適切な連続' },
      { text: '橋の補修は来月からを始めます。', correctText: '橋の補修は来月から始めます。' },
      { text: '橋の補修は来月から始めます。', expectedDetection: false }
    ]
  },

  // 3. 動詞-助詞不整合
  {
    id: 'verb-particle-mismatch',
    name: '動詞-助詞不整合',
    description: '自動詞と「を」の不自然な組み合わせ',
    expectedRule: 'verb-particle-mismatch',
    status: 'IMPLEMENTED',
    examples: [
      { text: '駅で到着しました。', correctText: '駅に到着しました。' },
      { text: '駅に到着しました。', expectedDetection: false },
      { text: '公園を行く', correctText: '公園に行く', description: '「行く」は自動詞' },
      { text: '家を帰る', correctText: '家に帰る', description: '「帰る」は自動詞' },
      { text: 'プールを泳ぐ', correctText: 'プールで泳ぐ', description: '「泳ぐ」は自動詞' },
      { text: '出張の帰りに美術館を行った。', correctText: '出張の帰りに美術館に行った。' },
      { text: '出張の帰りに美術館に行った。', expectedDetection: false },
      { text: '休憩中は庭を歩いたり、絵を描いたりします。', expectedDetection: false },
      { text: '保育士が園児に水筒が渡した。', correctText: '保育士が園児に水筒を渡した。' },
      { text: '保育士が園児に水筒を渡した。', expectedDetection: false },
      { text: '昼休みに同僚と駅前の喫茶店を待ち合わせた。', correctText: '昼休みに同僚と駅前の喫茶店で待ち合わせた。' },
      { text: '昼休みに同僚と駅前の喫茶店で待ち合わせた。', expectedDetection: false },
      { text: '配達員が事務所へ予備の鍵に届けた。', correctText: '配達員が事務所へ予備の鍵を届けた。' },
      { text: '配達員が事務所へ予備の鍵を届けた。', expectedDetection: false },
      { text: '受付の係員が明日の予定で知らせた。', correctText: '受付の係員が明日の予定を知らせた。' },
      { text: '受付の係員が明日の予定を知らせた。', expectedDetection: false },
      { text: '診察券は会計を済ませてから、受付を返してください。', correctText: '診察券は会計を済ませてから、受付に返してください。' },
      { text: '診察券は会計を済ませてから、受付に返してください。', expectedDetection: false }
    ]
  },

  // 4. 冗長な助動詞
  {
    id: 'redundant-copula',
    name: '冗長な助動詞',
    description: '助詞と助動詞の不自然な組み合わせ',
    expectedRule: 'redundant-copula',
    status: 'IMPLEMENTED',
    examples: [
      { text: '問題でです', correctText: '問題です', description: '「でです」は冗長' },
      { text: '原因でます', correctText: '原因です', description: '「でます」は不自然' },
      { text: 'そこにです', correctText: 'そこです', description: '「にです」は不自然' }
    ]
  },

  // 5. 文体混在
  {
    id: 'style-inconsistency',
    name: '文体混在',
    description: '敬体（です・ます調）と常体（である調）の混在',
    expectedRule: 'style-inconsistency',
    status: 'IMPLEMENTED',
    examples: [
      {
        text: 'これは素敵です。あれは平凡である。',
        description: '「です」と「である」の混在'
      },
      {
        text: 'システムは正常に動作します。しかし、問題が残っている。',
        description: '「ます」と常体の混在'
      },
      { text: '朝の便は七時に出発する。乗り場は駅の東口です。', correctText: '朝の便は七時に出発する。乗り場は駅の東口だ。' },
      { text: '朝の便は七時に出発する。乗り場は駅の東口だ。', expectedDetection: false },
      { text: '机の上には見本を並べました。裏面には色の番号が書いてある。', correctText: '机の上には見本を並べました。裏面には色の番号が書いてあります。' },
      { text: '机の上には見本を並べました。裏面には色の番号が書いてあります。', expectedDetection: false }
    ]
  },

  // 6. ら抜き言葉
  {
    id: 'ra-nuki',
    name: 'ら抜き言葉',
    description: '可能の助動詞「られる」から「ら」を省略した表現',
    expectedRule: 'ra-nuki',
    status: 'IMPLEMENTED',
    examples: [
      { text: '食べれる', correctText: '食べられる', description: '一段活用動詞のら抜き' },
      { text: '見れる', correctText: '見られる', description: '一段活用動詞のら抜き' },
      { text: '起きれる', correctText: '起きられる', description: '一段活用動詞のら抜き' },
      { text: '考えれる', correctText: '考えられる', description: '一段活用動詞のら抜き' }
    ]
  },

  {
    id: 'sa-ire',
    name: 'さ入れ表現',
    description: '五段動詞の使役形に余分な「さ」を加えた表現',
    expectedRule: 'sa-ire',
    status: 'IMPLEMENTED',
    examples: [
      { text: '休まさせていただきます。', correctText: '休ませていただきます。' },
      { text: '帰らさせてください。', correctText: '帰らせてください。' },
      { text: '伺わさせます。', correctText: '伺わせます。' },
      { text: '読まさせていただきます。', correctText: '読ませていただきます。' },
      { text: '見させてください。', expectedDetection: false },
      { text: '生かさせる。', expectedDetection: false }
    ]
  },

  // 7. 二重否定
  {
    id: 'double-negation',
    name: '二重否定',
    description: '否定表現が二重に使用される表現',
    expectedRule: 'double-negation',
    status: 'IMPLEMENTED',
    examples: [
      { text: '参加できないわけではありません。', correctText: '参加できます。' },
      { text: '参加できます。', expectedDetection: false },
      { text: 'できないわけではない', correctText: 'できる', description: '典型的な二重否定' },
      { text: '知らないことはない', correctText: '知っている', description: '「ないことはない」パターン' },
      { text: '行かないとは言えない', description: '「ないとは言えない」パターン' },
      { text: '嫌いではなくはない', description: '「ではなくはない」パターン' }
    ]
  },

  // 8. 同じ助詞の連続使用
  {
    id: 'particle-repetition',
    name: '同じ助詞の連続使用',
    description: '同一文内で同じ助詞が繰り返し使用される',
    expectedRule: 'particle-repetition',
    status: 'IMPLEMENTED',
    examples: [
      { text: '私は本を彼は読む', description: '「は」が2回出現' },
      { text: '東京の会社の社長の息子', description: '「の」が3回連続' },
      { text: '私が彼が正しいと思う', description: '「が」が2回出現' },
      { text: '出張の帰りに美術館に行った。', expectedDetection: false },
      { text: '所長は先ほど研究室にお戻りになりました。', expectedDetection: false },
      { text: '仕上げに生地の表面に卵黄を塗りました。', expectedDetection: false },
      { text: 'どうぞ、席にお掛けください。', expectedDetection: false },
      { text: '傘を持っていくかどうか、朝の天気予報を見て決めた。', expectedDetection: false },
      { text: '決勝の接戦に観客は手に汗を握った。', expectedDetection: false },
      { text: '工事の影響で、ここ三日間は北口は閉まっています。', expectedDetection: false },
      { text: '車内で携帯電話で通話するのはお控えください。', expectedDetection: false },
      { text: '視察先で熟練の職人が一瞬で部品を組み上げるのを見て、舌を巻いた。', expectedDetection: false },
      { text: '働かずに大金を手にする濡れ手で粟のような話は信用しない。', expectedDetection: false },
      { text: '鍵の紛失又は破損を確認した利用者は、その日のうちに管理人に報告する。', expectedDetection: false },
      { text: '専用様式若しくは任意の様式による書面又は録音による申述を認める。', expectedDetection: false },
      { text: '感染症にかかった職員は、出勤前に所属長に連絡する。', expectedDetection: false }
    ]
  },

  // 9. 接続詞連続使用
  {
    id: 'conjunction-repetition',
    name: '接続詞連続使用',
    description: '同じ接続詞が連続する文で使用される',
    expectedRule: 'conjunction-repetition',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'しかし、Aです。しかし、Bです。', description: '「しかし」の連続' },
      { text: 'また、これは正しい。また、あれも正しい。', description: '「また」の連続' },
      { text: 'そして、出発した。そして、到着した。', description: '「そして」の連続' }
    ]
  },

  // 10. 逆接「が」連続使用
  {
    id: 'adversative-ga',
    name: '逆接「が」連続使用',
    description: '逆接の「が」が連続する文で使用される',
    expectedRule: 'adversative-ga',
    status: 'IMPLEMENTED',
    examples: [
      { text: '行きますが、Aです。行きますが、Bです。', description: '逆接「が」の連続' },
      { text: '分かりますが、難しいです。分かりますが、時間がかかります。', description: '逆接「が」の連続' }
    ]
  },

  // 11. 全角半角混在
  {
    id: 'alphabet-width',
    name: '全角半角アルファベット混在',
    description: '全角と半角のアルファベットが混在している',
    expectedRule: 'alphabet-width',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これはＡＢＣとabcの混在です', correctText: 'これはABCとabcです（どちらかに統一）', description: '全角と半角の混在' },
      { text: 'ＴＥＳＴとtest', description: '全角TESTと半角testの混在' }
    ]
  },

  // 12. 弱い表現
  {
    id: 'weak-expression',
    name: '弱い表現',
    description: '曖昧で弱い表現',
    expectedRule: 'weak-expression',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これは正しいかもしれない', correctText: 'これは正しい可能性がある', description: '「かもしれない」は弱い' },
      { text: 'そうだと思われる', correctText: 'そうだと考えられる', description: '「と思われる」は弱い' },
      { text: 'ような気がする', correctText: 'と推測される', description: '「気がする」は弱い' }
    ]
  },

  // 13. 読点過多
  {
    id: 'comma-count',
    name: '読点過多',
    description: '1文中の読点が多すぎる',
    expectedRule: 'comma-count',
    status: 'IMPLEMENTED',
    examples: [
      { text: '私は、今日、朝、昼、夜、と、食事をしました。', description: '読点が6個（閾値超過）' },
      { text: '彼は、急いで、駅に、向かい、電車に、乗り、会社に、着いた。', description: '読点が7個（閾値超過）' }
    ]
  },

  // 14. 技術用語表記
  {
    id: 'term-notation',
    name: '技術用語表記',
    description: '技術用語の誤った表記',
    expectedRule: 'term-notation',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'Javascriptを使用します', correctText: 'JavaScriptを使用します' },
      { text: '地図を QGSI で開いた。', correctText: '地図を QGIS で開いた。' },
      { text: '地図を QGIS で開いた。', expectedDetection: false },
      { text: 'Githubで公開します', correctText: 'GitHubで公開します' },
      { text: 'chatgptで生成する', correctText: 'ChatGPTで生成する' },
      { text: 'awsのサービス', correctText: 'AWSのサービス' },
      { text: 'azureを使う', correctText: 'Azureを使う' },
      { text: 'typescriptで開発', correctText: 'TypeScriptで開発' },
      { text: '資料はPowerpointで作成してください。', correctText: '資料はPowerPointで作成してください。' },
      { text: '資料はPowerPointで作成してください。', expectedDetection: false },
      { text: 'CSVを取り込み、csvに書き出す。', correctText: 'CSVを取り込み、CSVに書き出す。' },
      { text: 'CSVを取り込み、CSVに書き出す。', expectedDetection: false },
      { text: '研修ではPostgreSqlで売上データを集計した。', correctText: '研修ではPostgreSQLで売上データを集計した。' },
      { text: '研修ではPostgreSQLで売上データを集計した。', expectedDetection: false },
      { text: '資料の集計にはMicrosoft excelを使った。', correctText: '資料の集計にはMicrosoft Excelを使った。' },
      { text: '資料の集計にはMicrosoft Excelを使った。', expectedDetection: false },
      { text: '館内のWiFiは受付で配布するパスワードで利用できる。', correctText: '館内のWi-Fiは受付で配布するパスワードで利用できる。' },
      { text: '館内のWi-Fiは受付で配布するパスワードで利用できる。', expectedDetection: false },
      { text: '画面の表示を画像として記録するため、スクリーンセーバーを撮った。', correctText: '画面の表示を画像として記録するため、スクリーンショットを撮った。' },
      { text: '画面の表示を画像として記録するため、スクリーンショットを撮った。', expectedDetection: false },
      { text: 'この画像の横幅は800バイトです。', correctText: 'この画像の横幅は800ピクセルです。' },
      { text: 'この画像の横幅は800ピクセルです。', expectedDetection: false },
      { text: '各地点の緯度と経度をGpsで記録した。', correctText: '各地点の緯度と経度をGPSで記録した。' },
      { text: '各地点の緯度と経度をGPSで記録した。', expectedDetection: false },
      { text: '共有ライブラリの型定義を TypeScritp で書き直した。', correctText: '共有ライブラリの型定義を TypeScript で書き直した。' },
      { text: '共有ライブラリの型定義を TypeScript で書き直した。', expectedDetection: false },
      { text: '波形の変換処理をメモリ安全な Ruts に移した。', correctText: '波形の変換処理をメモリ安全な Rust に移した。' },
      { text: '波形の変換処理をメモリ安全な Rust に移した。', expectedDetection: false },
      { text: '先に届いた依頼から処理できるよう、未処理の依頼はスタックに入れる。', correctText: '先に届いた依頼から処理できるよう、未処理の依頼はキューに入れる。' },
      { text: '先に届いた依頼から処理できるよう、未処理の依頼はキューに入れる。', expectedDetection: false },
      { text: 'ログイン時に利用者が本人かを確かめる手続きを認可と呼ぶ。', correctText: 'ログイン時に利用者が本人かを確かめる手続きを認証と呼ぶ。' },
      { text: 'ログイン時に利用者が本人かを確かめる手続きを認証と呼ぶ。', expectedDetection: false },
      { text: '登録がすべて成功した場合にだけ、トランザクションをロールバックして変更を確定する。', correctText: '登録がすべて成功した場合にだけ、トランザクションをコミットして変更を確定する。' },
      { text: '登録がすべて成功した場合にだけ、トランザクションをコミットして変更を確定する。', expectedDetection: false }
    ]
  },

  // 15. 漢字開き
  {
    id: 'kanji-opening',
    name: '漢字開き',
    description: 'ひらがなで書くべき漢字',
    expectedRule: 'kanji-opening',
    status: 'IMPLEMENTED',
    examples: [
      { text: '確認して下さい', correctText: '確認してください' },
      { text: 'それは出来る', correctText: 'それはできる' },
      { text: '有難うございます', correctText: 'ありがとうございます' },
      { text: '宜しくお願いします', correctText: 'よろしくお願いします' },
      { text: '頂きます', correctText: 'いただきます' },
      { text: '約物を制御します。', expectedDetection: false, description: '複合語の一部は形式名詞ではない' },
      { text: 'アイドル時に実行する。', expectedDetection: false, description: '接尾語「時」は「とき」ではない' },
      { text: 'あの時の写真はどこにあるのだろう……。', expectedDetection: false },
      { text: '式典には凡そ百人が出席した。', correctText: '式典にはおよそ百人が出席した。' },
      { text: '式典にはおよそ百人が出席した。', expectedDetection: false },
      { text: '実施者は平日に連絡が取れ、且つ、市内への出張が可能であることを要する。', correctText: '実施者は平日に連絡が取れ、かつ、市内への出張が可能であることを要する。' },
      { text: '実施者は平日に連絡が取れ、かつ、市内への出張が可能であることを要する。', expectedDetection: false },
      { text: 'この措置は利用を制限するものではなく、寧ろ利用者の安全を確保するためのものである。', correctText: 'この措置は利用を制限するものではなく、むしろ利用者の安全を確保するためのものである。' },
      { text: 'この措置は利用を制限するものではなく、むしろ利用者の安全を確保するためのものである。', expectedDetection: false }
    ]
  },

  // ==========================================
  // 未実装ルール（16カテゴリ）＋追加8カテゴリ
  // ==========================================

  // 16. 冗長表現 (Feature: additional-grammar-rules - IMPLEMENTED)
  {
    id: 'redundant-expression',
    name: '冗長表現',
    description: '重複した意味を持つ表現',
    expectedRule: 'redundant-expression',
    status: 'IMPLEMENTED',
    examples: [
      { text: '結果を見ることができます。', correctText: '結果を見られます。' },
      { text: '結果を見られます。', expectedDetection: false },
      { text: '馬から落馬する', correctText: '落馬する', description: '「馬から」と「落馬」が重複' },
      { text: '後で後悔する', correctText: '後悔する', description: '「後で」と「後悔」が重複' },
      { text: '一番最初', correctText: '最初', description: '「一番」と「最初」が重複' },
      { text: '各々それぞれ', correctText: 'それぞれ', description: '「各々」と「それぞれ」が重複' },
      { text: '停電に備えて、あらかじめ事前にデータを退避します。', correctText: '停電に備えて、事前にデータを退避します。' },
      { text: '停電に備えて、事前にデータを退避します。', expectedDetection: false },
      { text: '予算はおよそ30万円程度です。', correctText: '予算はおよそ30万円です。' },
      { text: '予算はおよそ30万円です。', expectedDetection: false },
      { text: '新入社員が初めての初出張から戻った。', correctText: '新入社員が初出張から戻った。' },
      { text: '新入社員が初出張から戻った。', expectedDetection: false },
      { text: '古い校舎を再び再利用する計画がある。', correctText: '古い校舎を再利用する計画がある。' },
      { text: '古い校舎を再利用する計画がある。', expectedDetection: false },
      { text: '交換用の電池は前もって事前に用意してください。', correctText: '交換用の電池は事前に用意してください。' },
      { text: '交換用の電池は事前に用意してください。', expectedDetection: false },
      { text: '濡れた上着はそのままの状態のままで紙袋に入れないでください。', correctText: '濡れた上着はそのまま紙袋に入れないでください。' },
      { text: '濡れた上着はそのまま紙袋に入れないでください。', expectedDetection: false },
      { text: '週末の演奏会は午後3時に開演開始です。', correctText: '週末の演奏会は午後3時に開演です。' },
      { text: '週末の演奏会は午後3時に開演です。', expectedDetection: false },
      { text: '棚の奥で偶然たまたま古い切符を見つけた。', correctText: '棚の奥でたまたま古い切符を見つけた。' },
      { text: '棚の奥でたまたま古い切符を見つけた。', expectedDetection: false },
      { text: '包みの中身は後であとから確かめよう。', correctText: '包みの中身はあとから確かめよう。' },
      { text: '包みの中身はあとから確かめよう。', expectedDetection: false },
      { text: '係員が利用者に無料で整理券を無償配布した。', correctText: '係員が利用者に無料で整理券を配布した。' },
      { text: '係員が利用者に無料で整理券を配布した。', expectedDetection: false },
      { text: '保護者の方におかれましては、記名の上でご提出ください。', correctText: '保護者の方は、記名の上でご提出ください。' },
      { text: '保護者の方は、記名の上でご提出ください。', expectedDetection: false },
      { text: 'この資料は作業の手順を順序立てて順番に説明している。', correctText: 'この資料は作業の手順を順序立てて説明している。' },
      { text: 'この資料は作業の手順を順序立てて説明している。', expectedDetection: false },
      { text: '運動会は午後四時に終了して終わります。', correctText: '運動会は午後四時に終了します。' },
      { text: '運動会は午後四時に終了します。', expectedDetection: false },
      { text: '暗く暗転した舞台に、一本の光が差した。', correctText: '暗転した舞台に、一本の光が差した。' },
      { text: '暗転した舞台に、一本の光が差した。', expectedDetection: false },
      { text: '夜が明ける頃、恩師の訃報の知らせを受けた。', correctText: '夜が明ける頃、恩師の訃報を受けた。' },
      { text: '夜が明ける頃、恩師の訃報を受けた。', expectedDetection: false },
      { text: '端子は二本あるが、片方の一方だけに印が付いている。', correctText: '端子は二本あるが、片方だけに印が付いている。' },
      { text: '端子は二本あるが、片方だけに印が付いている。', expectedDetection: false },
      { text: 'この寝台列車を利用する場合においては、乗車券のほかに寝台券が要る。', correctText: 'この寝台列車を利用する場合は、乗車券のほかに寝台券が要る。' },
      { text: 'この寝台列車を利用する場合は、乗車券のほかに寝台券が要る。', expectedDetection: false }
    ]
  },

  // 17. 重複表現（同語反復） (Feature: additional-grammar-rules - IMPLEMENTED)
  {
    id: 'tautology',
    name: '重複表現（同語反復）',
    description: '同じ意味の言葉を重ねた表現',
    expectedRule: 'tautology',
    status: 'IMPLEMENTED',
    examples: [
      { text: '頭痛が痛い', correctText: '頭が痛い / 頭痛がする', description: '「頭」と「痛い」が重複' },
      { text: '違和感を感じる', correctText: '違和感がある', description: '「感」が重複' },
      { text: '被害を被る', correctText: '被害を受ける', description: '「被」が重複' },
      { text: '犯罪を犯す', correctText: '罪を犯す', description: '「犯」が重複' }
    ]
  },

  // 18. サ変動詞の誤用 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'sahen-verb',
    name: 'サ変動詞',
    description: 'サ変動詞の使い方の問題',
    expectedRule: 'sahen-verb',
    status: 'IMPLEMENTED',
    examples: [
      { text: '勉強をする', correctText: '勉強する', description: '「を」は不要（場合による）' },
      { text: '料理をする', correctText: '料理する', description: '「を」は不要（場合による）' }
    ]
  },

  // 19. 主語の欠如 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'missing-subject',
    name: '主語の欠如',
    description: '文の主語が不明確',
    expectedRule: 'missing-subject',
    status: 'IMPLEMENTED',
    examples: [
      { text: '田中さんは見積書を作成し、佐藤さんは承認しました。取引先に見積書を送りました。', description: '前文のどちらが送ったのか不明' },
      { text: '昨日、買いました。', expectedDetection: false, description: '単独の短文から動作主の曖昧さを推測しない' },
      { text: 'とても嬉しかったです。', expectedDetection: false, description: '感想では主語の省略が自然' }
    ]
  },

  // 20. ねじれ文 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'twisted-sentence',
    name: 'ねじれ文',
    description: '主語と述語が対応していない文',
    expectedRule: 'twisted-sentence',
    status: 'IMPLEMENTED',
    examples: [
      { text: '私の夢は医者になりたいです', correctText: '私の夢は医者になることです', description: '主語「夢は」と述語「なりたい」が不対応' },
      { text: '彼の特技は絵を上手です', correctText: '彼の特技は絵を描くことです', description: '主語と述語のねじれ' }
    ]
  },

  // 21. 長すぎる文 (Feature: additional-grammar-rules - IMPLEMENTED)
  {
    id: 'long-sentence',
    name: '長すぎる文',
    description: '一文が長すぎて読みにくい',
    expectedRule: 'long-sentence',
    status: 'IMPLEMENTED',
    examples: [
      {
        text: '私は昨日の朝早く起きて朝食を食べてから会社に向かい午前中は会議に出席して午後は資料を作成し夕方には上司に報告して帰宅したが、その日はとても忙しくて大変だったので、帰宅後はすぐに寝てしまい、翌朝目覚めたときには疲れが残っていたのでコーヒーを飲んだ。',
        description: '一文が長すぎる（分割が必要）'
      }
    ]
  },

  // 22. 同音異義語 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'homophone',
    name: '同音異義語',
    description: '同じ読みで異なる意味の言葉の誤用',
    expectedRule: 'homophone',
    status: 'IMPLEMENTED',
    examples: [
      { text: '休憩所で急速を取った。', correctText: '休憩所で休息を取った。' },
      { text: '休憩所で休息を取った。', expectedDetection: false },
      { text: '部長に以外な事実を伝えました。', correctText: '部長に意外な事実を伝えました。' },
      { text: '部長に意外な事実を伝えました。', expectedDetection: false },
      { text: '機械があれば参加します。', correctText: '機会があれば参加します。' },
      { text: '機会があれば参加します。', expectedDetection: false },
      { text: '風邪を引いて熱が出たので病院で受信しました。', correctText: '風邪を引いて熱が出たので病院で受診しました。' },
      { text: '風邪を引いて熱が出たので病院で受診しました。', expectedDetection: false },
      { text: '意志が低い', correctText: '意識が低い / 志が低い', description: '「意志」と「意識」の混同' },
      { text: '移動の辞令を受け取る', correctText: '異動の辞令を受け取る', description: '人事の辞令' },
      { text: '完了の報告をします。', expectedDetection: false, description: '正常な報告' },
      { text: '家庭で作る料理。', expectedDetection: false, description: '正常な家庭の用例' },
      { text: '移動の制約があります。', expectedDetection: false, description: '物理的な移動の制約' },
      { text: '異動の制約があります。', expectedDetection: false, description: '人事異動の制約' },
      { text: '過程が良い。', expectedDetection: false, description: 'プロセスの評価' },
      { text: '被害は東京以外に多い。', expectedDetection: false, description: '東京を除く地域についての説明' },
      { text: '結果は以外に多い。', correctText: '結果は意外に多い。', description: '予想外の意味' },
      { text: '部長の決済を得てから発注します。', correctText: '部長の決裁を得てから発注します。' },
      { text: '部長の決裁を得てから発注します。', expectedDetection: false },
      { text: '本調査の対照は全社員です。', correctText: '本調査の対象は全社員です。' },
      { text: '本調査の対象は全社員です。', expectedDetection: false },
      { text: '移行先には同じ構成のサーバーを二代用意します。', correctText: '移行先には同じ構成のサーバーを二台用意します。' },
      { text: '移行先には同じ構成のサーバーを二台用意します。', expectedDetection: false },
      { text: '保険会社が水害による損失を保証した。', correctText: '保険会社が水害による損失を補償した。' },
      { text: '保険会社が水害による損失を補償した。', expectedDetection: false },
      { text: '図書館で古い地図を閲覧するには、事前の予約が必用です。', correctText: '図書館で古い地図を閲覧するには、事前の予約が必要です。' },
      { text: '図書館で古い地図を閲覧するには、事前の予約が必要です。', expectedDetection: false },
      { text: '運送中の荷物の破損による損害を保証する。', correctText: '運送中の荷物の破損による損害を補償する。' },
      { text: '運送中の荷物の破損による損害を補償する。', expectedDetection: false },
      { text: '新しい学習計画を後悔したところ、反響があった。', correctText: '新しい学習計画を公開したところ、反響があった。' },
      { text: '新しい学習計画を公開したところ、反響があった。', expectedDetection: false },
      { text: '強い雨で外壁の塗装が剥がれ、補習が必要になった。', correctText: '強い雨で外壁の塗装が剥がれ、補修が必要になった。' },
      { text: '強い雨で外壁の塗装が剥がれ、補修が必要になった。', expectedDetection: false },
      { text: '予約客意外は控室に入れません。', correctText: '予約客以外は控室に入れません。' },
      { text: '予約客以外は控室に入れません。', expectedDetection: false },
      { text: '来月から路線バスの運賃を改訂する。', correctText: '来月から路線バスの運賃を改定する。' },
      { text: '来月から路線バスの運賃を改定する。', expectedDetection: false },
      { text: '採用の可否は書類と面接を踏まえて先行委員会が決める。', correctText: '採用の可否は書類と面接を踏まえて選考委員会が決める。' },
      { text: '採用の可否は書類と面接を踏まえて選考委員会が決める。', expectedDetection: false }
    ]
  },

  // 23. 敬語の誤用 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'honorific-error',
    name: '敬語の誤用',
    description: '敬語の使い方の誤り',
    expectedRule: 'honorific-error',
    status: 'IMPLEMENTED',
    examples: [
      { text: '社長がおっしゃられました。', correctText: '社長がおっしゃいました。' },
      { text: '社長がおっしゃいました。', expectedDetection: false },
      { text: '先生がご覧になられました。', correctText: '先生がご覧になりました。' },
      { text: '先生がご覧になりました。', expectedDetection: false },
      { text: 'お客様がおっしゃられました', correctText: 'お客様がおっしゃいました', description: '二重敬語' },
      { text: 'ご覧になられる', correctText: 'ご覧になる', description: '二重敬語' },
      { text: '部長がお見えになられる', correctText: '部長がお見えになる', description: '二重敬語' },
      { text: '所長は先ほど研究室にお戻りになられました。', correctText: '所長は先ほど研究室にお戻りになりました。' },
      { text: '所長は先ほど研究室にお戻りになりました。', expectedDetection: false },
      { text: '明日は私が先生の研究室にお越しになります。', correctText: '明日は私が先生の研究室に伺います。' },
      { text: '明日は私が先生の研究室に伺います。', expectedDetection: false },
      { text: '私が来週、詳しい事情を先生にお聞きになります。', correctText: '私が来週、詳しい事情を先生にお聞きします。' },
      { text: '私が来週、詳しい事情を先生にお聞きします。', expectedDetection: false },
      { text: '先生はもう新しい職員室へ伺いましたか。', correctText: '先生はもう新しい職員室へいらっしゃいましたか。' },
      { text: '先生はもう新しい職員室へいらっしゃいましたか。', expectedDetection: false },
      { text: '私も後ほど、部長が書いた原稿をご覧になります。', correctText: '私も後ほど、部長が書いた原稿を拝見します。' },
      { text: '私も後ほど、部長が書いた原稿を拝見します。', expectedDetection: false }
    ]
  },

  // 24. 副詞の呼応 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'adverb-agreement',
    name: '副詞の呼応',
    description: '副詞と述語の呼応の誤り',
    expectedRule: 'adverb-agreement',
    status: 'IMPLEMENTED',
    examples: [
      { text: '決して行きます', correctText: '決して行きません', description: '「決して」は否定文と呼応' },
      { text: 'たぶん行きません', correctText: 'たぶん行くでしょう', description: '「たぶん」は肯定推量と呼応' },
      { text: 'もし晴れたら行かない', correctText: 'もし晴れたら行く', description: '「もし」は仮定の帰結と呼応' },
      { text: 'この食堂では、めったに揚げ物を出します。', correctText: 'この食堂では、めったに揚げ物を出しません。' },
      { text: 'この食堂では、めったに揚げ物を出しません。', expectedDetection: false },
      { text: 'どんなに急いでいたら、交差点では一時停止してください。', correctText: 'どんなに急いでいても、交差点では一時停止してください。' },
      { text: 'どんなに急いでいても、交差点では一時停止してください。', expectedDetection: false },
      { text: '公演中は決して携帯電話を操作してください。', correctText: '公演中は決して携帯電話を操作しないでください。' },
      { text: '公演中は決して携帯電話を操作しないでください。', expectedDetection: false },
      { text: 'どうぞ、席にお掛けになる。', correctText: 'どうぞ、席にお掛けください。' },
      { text: 'どうぞ、席にお掛けください。', expectedDetection: false },
      { text: '平日の朝、この駅ではほとんど乗客を見かけます。', correctText: '平日の朝、この駅ではほとんど乗客を見かけません。' },
      { text: '平日の朝、この駅ではほとんど乗客を見かけません。', expectedDetection: false }
    ]
  },

  // 25. 助詞「の」の連続 (Feature: additional-grammar-rules - IMPLEMENTED)
  {
    id: 'no-particle-chain',
    name: '助詞「の」の連続',
    description: '「の」が連続して使用される',
    expectedRule: 'no-particle-chain',
    status: 'IMPLEMENTED',
    examples: [
      { text: '東京の会社の部長の息子の友達', description: '「の」が4回連続' },
      { text: '彼の家の庭の花', description: '「の」が3回連続' }
    ]
  },

  // 26. 修飾語の位置 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'modifier-position',
    name: '修飾語の位置',
    description: '修飾語の配置が不適切',
    expectedRule: 'modifier-position',
    status: 'IMPLEMENTED',
    examples: [
      { text: '赤い大きな花', correctText: '大きな赤い花', description: '大きさの修飾語は色より前' },
      { text: '古い素敵な本', correctText: '素敵な古い本', description: '主観的修飾語は前' }
    ]
  },

  // 27. 曖昧な指示語 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'ambiguous-demonstrative',
    name: '曖昧な指示語',
    description: '指示語の参照先が不明確',
    expectedRule: 'ambiguous-demonstrative',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'それは問題だ。しかし、それも重要だ。', description: '「それ」が何を指すか不明' },
      { text: 'これについては、あれを参照してください。', description: '「これ」「あれ」が不明確' }
    ]
  },

  // 27.5. 曖昧語 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'ambiguous-term',
    name: '曖昧語',
    description: '曖昧で具体性のない表現',
    expectedRule: 'ambiguous-term',
    status: 'IMPLEMENTED',
    examples: [
      { text: '早めに提出してください。', description: '期限が具体的でない' },
      { text: 'だいたい1週間で届きます。', expectedDetection: false, description: '所要日数を概数で示している' },
      { text: 'だいたい同じ日数で届きます。', description: '日数の目安が示されていない' },
      { text: '少人数で実施します。', description: '人数が曖昧' },
      { text: '予算はおよそ30万円です。', expectedDetection: false }
    ]
  },

  // 27.6. 「べき」用法 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'beki-usage',
    name: '「べき」用法',
    description: '「するべき」や文末「べき」の用法',
    expectedRule: 'beki-usage',
    status: 'IMPLEMENTED',
    examples: [
      { text: '申請者は本人確認書類を提出するべき。', description: '「するべき」＋文末止め' },
      { text: '申請者は本人確認書類を提出するべきです。', description: '「するべき」を検出' }
    ]
  },

  // 28. 受身の多用 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'passive-overuse',
    name: '受身の多用',
    description: '受身表現の使いすぎ',
    expectedRule: 'passive-overuse',
    status: 'IMPLEMENTED',
    examples: [
      {
        text: '報告書が作成された。結果が分析された。結論が導かれた。',
        correctText: '報告書を作成した。結果を分析した。結論を導いた。',
        description: '受身が連続'
      }
    ]
  },

  // 29. 名詞の連続 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'noun-chain',
    name: '名詞の連続',
    description: '名詞が連続して読みにくい',
    expectedRule: 'noun-chain',
    status: 'IMPLEMENTED',
    examples: [
      { text: '東京都渋谷区松濤一丁目住所', description: '名詞が連続' },
      { text: '品質管理体制強化計画書', description: '名詞が連続で読みにくい' },
      { text: '補助事業の実績は、令和元年8月分から順に開示する。', expectedDetection: false },
      { text: '河川敷の利用申請を電子化したのは令和元年6月である。', expectedDetection: false }
    ]
  },

  // 30. 接続詞の誤用 (Feature: remaining-grammar-rules - IMPLEMENTED)
  {
    id: 'conjunction-misuse',
    name: '接続詞の誤用',
    description: '接続詞の使い方が文脈に合わない',
    expectedRule: 'conjunction-misuse',
    status: 'IMPLEMENTED',
    examples: [
      { text: '晴れた。しかし、外出した。', correctText: '晴れた。そこで、外出した。', description: '逆接の接続詞が不適切' },
      { text: '忙しい。だから、暇だ。', description: '順接の接続詞が不適切' }
    ]
  },

  // 31. 文末表現の単調さ (Feature: additional-grammar-rules - IMPLEMENTED)
  {
    id: 'monotonous-ending',
    name: '文末表現の単調さ',
    description: '同じ文末表現が繰り返される',
    expectedRule: 'monotonous-ending',
    status: 'IMPLEMENTED',
    examples: [
      {
        text: 'Aです。Bです。Cです。Dです。',
        description: '「です」が連続して単調'
      },
      {
        text: '行きました。食べました。見ました。帰りました。',
        description: '「ました」が連続して単調'
      }
    ]
  },

  // 32. 送り仮名の揺れ
  {
    id: 'okurigana-variant',
    name: '送り仮名の揺れ',
    description: '送り仮名の表記方針への提案と不要な指摘の区別',
    expectedRule: 'okurigana-variant',
    status: 'IMPLEMENTED',
    examples: [
      { text: '愛でる心を表わす', description: '「表わす」は許容形。本則への表記統一の提案' },
      { text: '結果を現わす', description: '「現わす」は許容形。本則への表記統一の提案' },
      { text: '今月の売上げ', expectedDetection: false, description: '公用文で使われる名詞の省略形を許容する' },
      { text: '感謝の贈物', expectedDetection: false, description: '公用文で使われる名詞の省略形を許容する' },
      { text: '気持ちを表す', expectedDetection: false, description: '本則の表記' },
      { text: 'データの取り扱い', expectedDetection: false, description: '本則の表記' },
      { text: '感じて戴きたい', correctText: '感じていただきたい', description: '補助動詞「いただく」の送り誤り' },
      { text: '質問に答えた。', expectedDetection: false, description: '同じ送り仮名への変更は不要' },
      { text: 'データと一致しています。', expectedDetection: false, description: '「一致し」を補助動詞「致し」と誤認しない' },
      { text: 'お問い合わせを受け付けた後、お問合せ番号をメールで知らせます。', correctText: 'お問い合わせを受け付けた後、お問い合わせ番号をメールで知らせます。' },
      { text: 'お問い合わせを受け付けた後、お問い合わせ番号をメールで知らせます。', expectedDetection: false }
    ]
  },

  // 33. 表記ゆれ（異形態統一）
  {
    id: 'orthography-variant',
    name: '表記ゆれ',
    description: '同一語の漢字/かな/混在が統一されていない',
    expectedRule: 'orthography-variant',
    status: 'IMPLEMENTED',
    examples: [
      { text: '出来るだけ早く対応します', correctText: 'できるだけ早く対応します' },
      { text: 'ご対応下さい', correctText: 'ご対応ください' },
      { text: 'ご連絡致します', correctText: 'ご連絡いたします' },
      { text: 'アイドル時に実行する。', expectedDetection: false, description: '接尾語「時」は「とき」ではない' },
      { text: 'この食堂では、めったに揚げ物を出しません。', expectedDetection: false },
      { text: 'あの時の写真はどこにあるのだろう……。', expectedDetection: false },
      { text: '受付の案内に従って、代替バスに乗り換えてください。', expectedDetection: false }
    ]
  },

  // 34. 全角半角数字・記号混在
  {
    id: 'number-width-mix',
    name: '全角半角数字・記号混在',
    description: '同一文書内で数字・記号の全角半角が混在',
    expectedRule: 'number-width-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '２０２５年に25件の案件を受注', correctText: '2025年に25件の案件を受注' },
      { text: 'エラーコード：123、対応策は１２３です', correctText: 'エラーコード:123、対応策は123です' }
    ]
  },

  // 35. カタカナ長音の欠落/過剰
  {
    id: 'katakana-chouon',
    name: 'カタカナ長音',
    description: '外来語の長音記号の欠落または過剰',
    expectedRule: 'katakana-chouon',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'メイルを送る', correctText: 'メールを送る', description: '長音の欠落' },
      { text: 'デフォルトー値を設定', correctText: 'デフォルト値を設定', description: '長音の過剰' },
      { text: '端末のネットワーク名は、ネットワ－ク設定の画面から確認できる。', correctText: '端末のネットワーク名は、ネットワーク設定の画面から確認できる。' },
      { text: '端末のネットワーク名は、ネットワーク設定の画面から確認できる。', expectedDetection: false }
    ]
  },

  // 36. 半角カナ
  {
    id: 'halfwidth-kana',
    name: '半角カナ',
    description: '和文中に半角カナが出現',
    expectedRule: 'halfwidth-kana',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'ﾃｽﾄｱｶｳﾝﾄを作成', correctText: 'テストアカウントを作成' },
      { text: 'ｼｽﾃﾑを再起動', correctText: 'システムを再起動' }
    ]
  },

  // 37. 数字表記の混在
  {
    id: 'numeral-style-mix',
    name: '数字表記の混在',
    description: '同一文脈で漢数字とアラビア数字が混在',
    expectedRule: 'numeral-style-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '二〇二五年に20件受注', correctText: '2025年に20件受注' },
      { text: '十五人で5本の飲料を買った', correctText: '15人で5本の飲料を買った' },
      { text: '三人で5本の飲料を買った', correctText: '3人で5本の飲料を買った' },
      { text: '一方、2人が出発した。', expectedDetection: false, description: '「一方」は数詞ではない' },
      { text: '一人で5本を買う。', expectedDetection: false, description: '慣用表記「一人」は除外する' },
      { text: '予算はおよそ30万円です。', expectedDetection: false }
    ]
  },

  // 38. 不要/欠落スペース（英字・単位前後）
  {
    id: 'space-around-unit',
    name: 'スペースと単位',
    description: '英字と数字、数字と単位の間のスペースが過不足',
    expectedRule: 'space-around-unit',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'CPUは3.2GHzで動作', correctText: 'CPUは 3.2 GHz で動作', description: '数字と単位の間にスペース' },
      { text: 'Version1.2を使用', correctText: 'Version 1.2 を使用', description: '英字と数字の間にスペース' }
    ]
  },

  // 39. カッコ・引用符の不一致
  {
    id: 'bracket-quote-mismatch',
    name: '括弧・引用符の不一致',
    description: '開き括弧/引用符と閉じが対応しない',
    expectedRule: 'bracket-quote-mismatch',
    status: 'IMPLEMENTED',
    examples: [
      { text: '彼は「すぐ戻ると言った。', correctText: '彼は「すぐ戻る」と言った。' },
      { text: '（重要なお知らせです。', correctText: '（重要なお知らせです）' }
    ]
  },

  // 40. 日付表記ゆれ
  {
    id: 'date-format-variant',
    name: '日付表記ゆれ',
    description: '西暦/和暦や区切り記号が統一されていない',
    expectedRule: 'date-format-variant',
    status: 'IMPLEMENTED',
    examples: [
      { text: '2025/12/11のデータと2025年12月10日を比較', correctText: '2025年12月11日と2025年12月10日を比較' },
      { text: '令和7年と2025-12-11', correctText: '令和7年と令和7年12月11日', description: '和暦と西暦ハイフン形式の混在' }
    ]
  },

  // 41. ハイフン/ダッシュ/チルダの不統一
  {
    id: 'dash-tilde-normalization',
    name: 'ハイフン・ダッシュ・チルダ不統一',
    description: '範囲や接続で記号種が混在',
    expectedRule: 'dash-tilde-normalization',
    status: 'IMPLEMENTED',
    examples: [
      { text: '受付時間 9:00-18:00', correctText: '受付時間 9:00〜18:00' },
      { text: 'ページ 10–15 を参照', correctText: 'ページ 10〜15 を参照' }
    ]
  },

  // 42. 中黒の過不足
  {
    id: 'nakaguro-usage',
    name: '中黒の過不足',
    description: '並列表記で中黒「・」の入れ忘れ/入れ過ぎ',
    expectedRule: 'nakaguro-usage',
    status: 'IMPLEMENTED',
    examples: [
      { text: '設計・・実装・テスト', correctText: '設計・実装・テスト', description: '中黒が連続' },
      { text: '企画・・・開発', correctText: '企画・開発', description: '中黒が3つ連続' }
    ]
  },

  // 43. 全角記号混在（コロン/スラッシュ）
  {
    id: 'symbol-width-mix',
    name: '全角記号混在',
    description: 'コロン・スラッシュなどが全角と半角で混在',
    expectedRule: 'symbol-width-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '時間：10時/場所:会議室', correctText: '時間:10時/場所:会議室', description: 'コロンの全角半角混在' },
      { text: 'A/BとC／Dを比較', correctText: 'A/BとC/Dを比較', description: 'スラッシュの全角半角混在' },
      { text: '品番はA-12とB－14で、末尾の数字が色を示す。', correctText: '品番はA-12とB-14で、末尾の数字が色を示す。' },
      { text: '品番はA-12とB-14で、末尾の数字が色を示す。', expectedDetection: false }
    ]
  },

  // 44. 文末コロン（Feature: sentence-ending-colon-detection）
  {
    id: 'sentence-ending-colon',
    name: '文末コロン',
    description: '日本語文の末尾に全角コロンが使用されている',
    expectedRule: 'sentence-ending-colon',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これはテストです：', correctText: 'これはテストです。', description: '基本的な文末コロン' },
      { text: '今日の予定：', correctText: '今日の予定は以下の通りです。', description: '文末コロン（箇条書きなし）' },
      { text: '結論は次の通り：', correctText: '結論は次の通りです。', description: '文末コロン（続きなし）' }
    ]
  },

  // ==========================================
  // Feature: evals-ng-pattern-expansion
  // 混在検出とMarkdown構造ルール
  // ==========================================

  // 45. 句読点スタイルの混在
  {
    id: 'punctuation-style-mix',
    name: '句読点スタイルの混在',
    description: '、。と，．が混在している',
    expectedRule: 'punctuation-style-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これは例文です。しかし，これは混在している。', correctText: 'これは例文です。しかし、これは混在しています。', description: '。と，の混在' },
      { text: '私は行きます，彼も来ます。', correctText: '私は行きます、彼も来ます。', description: '，と。の混在' },
      { text: '明日は晴れです．でも、風は強い。', correctText: '明日は晴れです。でも、風は強い。', description: '．と、と。の混在' }
    ]
  },

  // 46. 引用符スタイルの混在
  {
    id: 'quotation-style-mix',
    name: '引用符スタイルの混在',
    description: '「」と""と\'\'が混在している',
    expectedRule: 'quotation-style-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '彼は「こんにちは」と言った。彼女は"さようなら"と答えた。', correctText: '彼は「こんにちは」と言った。彼女は「さようなら」と答えた。', description: '「」と""の混在' },
      { text: '"Hello"と「世界」を組み合わせる。', correctText: '「Hello」と「世界」を組み合わせる。', description: '"と「」の混在' },
      { text: '\'単一引用符\'と「括弧」の混在。', correctText: '「単一引用符」と「括弧」の混在。', description: '\'\'と「」の混在' }
    ]
  },

  // 47. 箇条書き記号の混在
  {
    id: 'bullet-style-mix',
    name: '箇条書き記号の混在',
    description: '・と-と*が混在している',
    expectedRule: 'bullet-style-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '・項目1\n- 項目2\n* 項目3', correctText: '・項目1\n・項目2\n・項目3', description: '・と-と*の混在' },
      { text: '- 最初の項目\n・次の項目', correctText: '- 最初の項目\n- 次の項目', description: '-と・の混在' },
      { text: '* タスク1\n- タスク2', correctText: '* タスク1\n* タスク2', description: '*と-の混在' }
    ]
  },

  // 48. 強調記号の混在
  {
    id: 'emphasis-style-mix',
    name: '強調記号の混在',
    description: '**と__が混在している',
    expectedRule: 'emphasis-style-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '**太字**と__下線強調__の混在。', correctText: '**太字**と**下線強調**の混在。', description: '**と__の混在' },
      { text: 'これは__重要__で、**緊急**です。', correctText: 'これは**重要**で、**緊急**です。', description: '__と**の混在' }
    ]
  },

  // 49. 英語表記の大文字小文字混在
  {
    id: 'english-case-mix',
    name: '英語表記の大文字小文字混在',
    description: '同じ英単語が異なる大文字小文字で表記されている',
    expectedRule: 'english-case-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'APIを使用します。apiの設計は重要です。', correctText: 'APIを使用します。APIの設計は重要です。', description: 'API/apiの混在' },
      { text: 'Jsonデータを解析する。JSONのフォーマットを確認。', correctText: 'JSONデータを解析する。JSONのフォーマットを確認。', description: 'Json/JSONの混在' },
      { text: 'htmlを書く。HTMLの基礎。Htmlタグ。', correctText: 'HTMLを書く。HTMLの基礎。HTMLタグ。', description: 'html/HTML/Htmlの混在' }
    ]
  },

  // 50. 単位表記の混在
  {
    id: 'unit-notation-mix',
    name: '単位表記の混在',
    description: '記号表記とカタカナ表記が混在している',
    expectedRule: 'unit-notation-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '速度は100km/hで、距離は50キロメートルです。', correctText: '速度は100km/hで、距離は50kmです。', description: 'km/hとキロメートルの混在' },
      { text: '重さは5kgで、体重は60キログラムです。', correctText: '重さは5kgで、体重は60kgです。', description: 'kgとキログラムの混在' },
      { text: '10cmの長さと20センチメートルの幅。', correctText: '10cmの長さと20cmの幅。', description: 'cmとセンチメートルの混在' }
    ]
  },

  // 51. 人称代名詞の混在
  {
    id: 'pronoun-mix',
    name: '人称代名詞の混在',
    description: '私/僕/自分/当方などが混在している',
    expectedRule: 'pronoun-mix',
    status: 'IMPLEMENTED',
    examples: [
      { text: '私は開発者です。僕はプログラミングが好きです。', correctText: '私は開発者です。私はプログラミングが好きです。', description: '私と僕の混在' },
      { text: '当方は担当者です。私が対応します。', correctText: '当方は担当者です。当方が対応します。', description: '当方と私の混在' },
      { text: '自分は学生です。私は日本人です。', correctText: '私は学生です。私は日本人です。', description: '自分と私の混在' }
    ]
  },

  // 52. 見出しレベルの飛び
  {
    id: 'heading-level-skip',
    name: '見出しレベルの飛び',
    description: '見出しレベルが連続していない（h1の次にh3など）',
    expectedRule: 'heading-level-skip',
    status: 'IMPLEMENTED',
    examples: [
      { text: '# タイトル\n### サブセクション', correctText: '# タイトル\n## サブセクション', description: 'h1からh3への飛び' },
      { text: '## セクション\n#### 詳細', correctText: '## セクション\n### 詳細', description: 'h2からh4への飛び' },
      { text: '# 章\n#### 小節', correctText: '# 章\n## 節\n### 小節', description: 'h1からh4への飛び' }
    ]
  },

  // 53. テーブル列数の不一致
  {
    id: 'table-column-mismatch',
    name: 'テーブル列数の不一致',
    description: 'Markdownテーブルの列数が行ごとに異なる',
    expectedRule: 'table-column-mismatch',
    status: 'IMPLEMENTED',
    examples: [
      { text: '| A | B | C |\n|---|---|\n| 1 | 2 | 3 |', correctText: '| A | B | C |\n|---|---|---|\n| 1 | 2 | 3 |', description: 'ヘッダー行と区切り行の列数不一致' },
      { text: '| A | B |\n|---|---|\n| 1 | 2 | 3 |', correctText: '| A | B | C |\n|---|---|---|\n| 1 | 2 | 3 |', description: 'データ行の列数が多い' },
      { text: '| A | B | C |\n|---|---|---|\n| 1 | 2 |', correctText: '| A | B | C |\n|---|---|---|\n| 1 | 2 | - |', description: 'データ行の列数が少ない' }
    ]
  },

  // 54. コードブロック言語指定の欠落
  {
    id: 'code-block-language',
    name: 'コードブロック言語指定の欠落',
    description: 'コードブロックに言語指定がない',
    expectedRule: 'code-block-language',
    status: 'IMPLEMENTED',
    examples: [
      { text: '```\nconst x = 1;\n```', correctText: '```javascript\nconst x = 1;\n```', description: '言語指定のないコードブロック' },
      { text: '```\ndef hello():\n    pass\n```', correctText: '```python\ndef hello():\n    pass\n```', description: 'Pythonコードの言語指定欠落' },
      { text: '```\nSELECT * FROM users;\n```', correctText: '```sql\nSELECT * FROM users;\n```', description: 'SQLコードの言語指定欠落' }
    ]
  },

  // ==========================================
  // Feature: official-document-rules
  // 公文書表記ルール
  // ==========================================

  // 55. 「及び/並びに」使い分け
  {
    id: 'oyobi-narabini',
    name: '「及び/並びに」使い分け',
    description: '公用文における「及び」「並びに」の使い分けルール',
    expectedRule: 'oyobi-narabini',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'A並びにBを確認する', correctText: 'A及びBを確認する', description: '「並びに」の単独使用（「及び」なし）' },
      { text: '書類並びに資料を提出してください', correctText: '書類及び資料を提出してください', description: '「並びに」の単独使用' },
      { text: '報告書並びに議事録を作成する', correctText: '報告書及び議事録を作成する', description: '「並びに」の単独使用' },
      { text: 'A、B及びCを確認する', expectedDetection: false, description: '同列の要素は最後を「及び」で結ぶ' },
      { text: '甲、乙及び丙の三者で協議する', expectedDetection: false, description: '同列の要素は最後を「及び」で結ぶ' },
      { text: '設計、開発及びテストを実施する', expectedDetection: false, description: '同列の要素は最後を「及び」で結ぶ' }
    ]
  },

  // 56. 「又は/若しくは」使い分け
  {
    id: 'matawa-wakushikuwa',
    name: '「又は/若しくは」使い分け',
    description: '公用文における「又は」「若しくは」の使い分けルール',
    expectedRule: 'matawa-wakushikuwa',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'A若しくはBを選択する', correctText: 'A又はBを選択する', description: '「若しくは」の単独使用（「又は」なし）' },
      { text: '電話若しくはメールで連絡してください', correctText: '電話又はメールで連絡してください', description: '「若しくは」の単独使用' },
      { text: '承認若しくは却下を決定する', correctText: '承認又は却下を決定する', description: '「若しくは」の単独使用' },
      { text: 'A、B又はCを選択する', expectedDetection: false, description: '同列の選択肢は最後を「又は」で結ぶ' },
      { text: '赤、青又は緑のいずれかを選ぶ', expectedDetection: false, description: '同列の選択肢は最後を「又は」で結ぶ' },
      { text: '月曜、水曜又は金曜に実施する', expectedDetection: false, description: '同列の選択肢は最後を「又は」で結ぶ' }
    ]
  },

  // 57. 常用漢字外使用
  {
    id: 'jouyou-kanji',
    name: '常用漢字外使用',
    description: '常用漢字表にない漢字の使用',
    expectedRule: 'jouyou-kanji',
    status: 'IMPLEMENTED',
    examples: [
      // 基本的な常用漢字外（8例）
      { text: '斡旋を依頼する', correctText: 'あっせんを依頼する', description: '「斡」は常用漢字外' },
      { text: '繋がりを大切にする', correctText: 'つながりを大切にする', description: '「繋」は常用漢字外' },
      { text: '嘘をつかない', correctText: 'うそをつかない', description: '「嘘」は常用漢字外' },
      { text: '噂が広まる', correctText: 'うわさが広まる', description: '「噂」は常用漢字外' },
      { text: '齟齬が生じた', correctText: 'そごが生じた', description: '「齟」「齬」は常用漢字外' },
      { text: '瑕疵がある', correctText: 'かしがある', description: '「瑕」「疵」は常用漢字外' },
      { text: '躊躇する', correctText: 'ちゅうちょする', description: '「躊」「躇」は常用漢字外' },
      { text: '顛末を説明する', correctText: 'てんまつを説明する', description: '「顛」は常用漢字外' },
      // 日常生活で使われる常用漢字外（16例）
      { text: '呟きを投稿する', correctText: 'つぶやきを投稿する', description: '「呟」は常用漢字外' },
      { text: '絆を深める', correctText: 'きずなを深める', description: '「絆」は常用漢字外' },
      { text: '罠にかかる', correctText: 'わなにかかる', description: '「罠」は常用漢字外' },
      { text: '靄がかかる', correctText: 'もやがかかる', description: '「靄」は常用漢字外' },
      { text: '鰯を焼く', correctText: 'いわしを焼く', description: '「鰯」は常用漢字外' },
      { text: '鯛を釣る', correctText: 'たいを釣る', description: '「鯛」は常用漢字外' },
      { text: '鷹が飛ぶ', correctText: 'たかが飛ぶ', description: '「鷹」は常用漢字外' },
      { text: '麹で作る', correctText: 'こうじで作る', description: '「麹」は常用漢字外' },
      { text: '齧り付く', correctText: 'かじり付く', description: '「齧」は常用漢字外' },
      { text: '鑛山で働く', correctText: '鉱山で働く', description: '「鑛」は「鉱」の旧字体' },
      { text: '眩しい光', correctText: 'まぶしい光', description: '「眩」は常用漢字外' },
      { text: '皺が増えた', correctText: 'しわが増えた', description: '「皺」は常用漢字外' },
      { text: '痒い場所', correctText: 'かゆい場所', description: '「痒」は常用漢字外' },
      { text: '歪んだ形', correctText: 'ゆがんだ形', description: '「歪」は常用漢字外' },
      { text: '溜まった水', correctText: 'たまった水', description: '「溜」は常用漢字外' },
      { text: '掴む力', correctText: 'つかむ力', description: '「掴」は常用漢字外' },
      // ビジネス・公文書で使われる常用漢字外（8例）
      { text: '贅沢な暮らし', correctText: 'ぜいたくな暮らし', description: '「贅」は常用漢字外' },
      { text: '稀な事例', correctText: 'まれな事例', description: '「稀」は常用漢字外' },
      { text: '煽る発言', correctText: 'あおる発言', description: '「煽」は常用漢字外' },
      { text: '牽引する', correctText: 'けんいんする', description: '「牽」は常用漢字外' },
      { text: '窺う機会', correctText: 'うかがう機会', description: '「窺」は常用漢字外' },
      { text: '捉える視点', description: '「捉」は常用漢字', expectedDetection: false },
      { text: '鸚鵡を飼う', correctText: 'おうむを飼う', description: '「鸚」「鵡」は常用漢字外' },
      { text: '餡子を作る', correctText: 'あんこを作る', description: '「餡」は常用漢字外' },
      // 旧字体・異体字（8例）
      { text: '澤田さん', correctText: '沢田さん', description: '「澤」は「沢」の旧字体' },
      { text: '濱口さん', correctText: '浜口さん', description: '「濱」は「浜」の旧字体' },
      { text: '廣瀬さん', correctText: '広瀬さん', description: '「廣」は「広」の旧字体' },
      { text: '齋藤さん', correctText: '斎藤さん', description: '「齋」は「斎」の旧字体' },
      { text: '邊野さん', correctText: '辺野さん', description: '「邊」は「辺」の旧字体' },
      { text: '國分さん', correctText: '国分さん', description: '「國」は「国」の旧字体' },
      { text: '龍の絵', correctText: '竜の絵', description: '「龍」は「竜」の旧字体' },
      { text: '鐵道会社', correctText: '鉄道会社', description: '「鐵」は「鉄」の旧字体' },
      { text: '職員による記録の改竄を防ぐ。', correctText: '職員による記録の改ざんを防ぐ。' },
      { text: '職員による記録の改ざんを防ぐ。', expectedDetection: false },
      { text: '花壇の土はよく篩にかけてから使います。', correctText: '花壇の土はよくふるいにかけてから使います。' },
      { text: '花壇の土はよくふるいにかけてから使います。', expectedDetection: false },
      { text: '市は下水道の敷設に伴い、側溝の浚渫を実施する。', correctText: '市は下水道の敷設に伴い、側溝のしゅんせつを実施する。' },
      { text: '市は下水道の敷設に伴い、側溝のしゅんせつを実施する。', expectedDetection: false },
      { text: '利用者によるごみの投棄が屡々見られます。', correctText: '利用者によるごみの投棄がしばしば見られます。' },
      { text: '利用者によるごみの投棄がしばしば見られます。', expectedDetection: false },
      { text: '複数の申請窓口を一箇所に纏めます。', correctText: '複数の申請窓口を一箇所にまとめます。' },
      { text: '複数の申請窓口を一箇所にまとめます。', expectedDetection: false },
      { text: '同順位の候補者が複数あるときは、公開の抽籤で順位を決める。', correctText: '同順位の候補者が複数あるときは、公開の抽選で順位を決める。' },
      { text: '同順位の候補者が複数あるときは、公開の抽選で順位を決める。', expectedDetection: false },
      { text: '採取した水を濾過し、繊維や微粒子を取り除く。', correctText: '採取した水をろ過し、繊維や微粒子を取り除く。' },
      { text: '採取した水をろ過し、繊維や微粒子を取り除く。', expectedDetection: false }
    ]
  },

  // 58. 常用漢字外使用（除外）
  {
    id: 'jouyou-kanji-exclusion',
    name: '常用漢字外使用（除外）',
    description: '固有名詞・地名など除外対象の常用漢字外は検出しない',
    expectedRule: 'jouyou-kanji',
    expectedDetection: false,
    status: 'IMPLEMENTED',
    examples: [
      { text: '澤田さん', description: '人名の旧字体は除外' },
      { text: '濱口さん', description: '人名の旧字体は除外' },
      { text: '廣瀬さん', description: '人名の旧字体は除外' },
      { text: '齋藤さん', description: '人名の旧字体は除外' },
      { text: '邊野さん', description: '人名の旧字体は除外' },
      { text: '國分さん', description: '人名の旧字体は除外' },
      { text: '横濱で集合する', description: '有名地名は除外' },
      { text: '金澤で開催する', description: '有名地名は除外' },
      { text: '澁谷に行く', description: '有名地名は除外' }
    ]
  },

  // ==========================================
  // 校正設定互換ルール（Feature: proofreading-settings-compat）
  // ==========================================

  // 和暦初年の統一
  {
    id: 'era-first-year',
    name: '和暦初年の統一',
    description: '和暦の1年を元年に統一',
    expectedRule: 'era-first-year',
    status: 'IMPLEMENTED',
    examples: [
      { text: '令和1年に設立', correctText: '令和元年に設立', description: '令和1年 → 令和元年' },
      { text: '平成1年の記録', correctText: '平成元年の記録', description: '平成1年 → 平成元年' },
      { text: '昭和1年生まれ', correctText: '昭和元年生まれ', description: '昭和1年 → 昭和元年' },
      { text: '令和１年開始', correctText: '令和元年開始', description: '全角数字も対象' }
    ]
  },

  // ひらがな連続
  {
    id: 'hiragana-run-length',
    name: 'ひらがな連続',
    description: 'ひらがなが連続しすぎる場合の警告',
    expectedRule: 'hiragana-run-length',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これはとてもながいひらがなのれんぞくぶんしょうでありますがこのぶんしょうはさらにながくつづきますのでもうすこしながくします', description: '51文字以上のひらがな連続' }
    ]
  },

  // カタカナ連続
  {
    id: 'katakana-run-length',
    name: 'カタカナ連続',
    description: 'カタカナが連続しすぎる場合の警告',
    expectedRule: 'katakana-run-length',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'コレハトテモナガイカタカナノレンゾクブンショウデアリマスモット', description: '31文字以上のカタカナ連続' }
    ]
  },

  // 漢字連続
  {
    id: 'kanji-run-length',
    name: '漢字連続',
    description: '漢字が連続しすぎる場合の警告',
    expectedRule: 'kanji-run-length',
    status: 'IMPLEMENTED',
    examples: [
      { text: '東京都渋谷区松濤一丁目', description: '10文字以上の漢字連続' }
    ]
  },

  // 二点リーダ偶数
  {
    id: 'even-leader',
    name: '二点・三点リーダーの個数',
    description: '二点・三点リーダーを偶数個で使用',
    expectedRule: 'even-leader',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これは‥テストです', correctText: 'これは‥‥テストです', description: '二点リーダが1個（奇数）' },
      { text: 'あれは‥‥‥です', description: '二点リーダが3個（奇数）' },
      { text: 'まだ間に合うだろうか…。', correctText: 'まだ間に合うだろうか……。' },
      { text: 'まだ間に合うだろうか……。', expectedDetection: false }
    ]
  },

  // ダッシュ偶数
  {
    id: 'even-dash',
    name: 'ダッシュ偶数',
    description: 'ダッシュは偶数個で使用',
    expectedRule: 'even-dash',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'これは―テストです', correctText: 'これは――テストです', description: 'ダッシュが1個（奇数）' },
      { text: 'あれは———です', description: 'ダッシュが3個（奇数）' }
    ]
  },

  // 疑問符/感嘆符後の空白
  {
    id: 'space-after-question-exclamation',
    name: '疑問符/感嘆符後の空白',
    description: '疑問符/感嘆符の後に空白がない',
    expectedRule: 'space-after-question-exclamation',
    status: 'IMPLEMENTED',
    examples: [
      { text: '申請期限を知っていますか？次のページをご覧ください。', description: '空白がない' },
      { text: '大丈夫ですか！至急確認してください。', description: '空白がない' }
    ]
  },

  // 括弧内句点
  {
    id: 'period-before-close-bracket',
    name: '括弧内句点',
    description: '括弧内が文の場合の句点有無',
    expectedRule: 'period-before-close-bracket',
    status: 'IMPLEMENTED',
    examples: [
      { text: '（以下「基本計画」という）', description: '括弧内の文に句点がない' },
      { text: '国立科学博物館（上野。）', description: '括弧内が語句なのに句点がある' }
    ]
  },

  // 括弧の入れ子深さ
  {
    id: 'bracket-depth',
    name: '括弧の入れ子深さ',
    description: '括弧の入れ子が深すぎる場合の警告',
    expectedRule: 'bracket-depth',
    status: 'IMPLEMENTED',
    examples: [
      { text: '（（（（深い括弧））））', description: '4階層以上の括弧（閾値3超過）' },
      { text: '「「「「深い括弧」」」」', description: '4階層以上の鉤括弧（閾値3超過）' }
    ]
  },

  // 箇条書き句点運用
  {
    id: 'bullet-punctuation',
    name: '箇条書き句点運用',
    description: '箇条書き項目の句点運用チェック（名詞句は句点なし、文は句点あり）',
    expectedRule: 'bullet-punctuation',
    status: 'IMPLEMENTED',
    examples: [
      { text: '・申請書の写し。', correctText: '・申請書の写し' },
      { text: '・申請書の写し', expectedDetection: false },
      { text: '・必要事項を記入する', correctText: '・必要事項を記入する。' },
      { text: '・必要事項を記入する。', expectedDetection: false },
      // 名詞句に句点がある（不要な句点）
      { text: '- 項目。', description: '名詞句に不要な句点' },
      { text: '* 設定値。', description: '名詞句に不要な句点（*マーカー）' },
      { text: '+ 機能一覧。', description: '名詞句に不要な句点（+マーカー）' },
      { text: '1. 概要。', description: '名詞句に不要な句点（番号マーカー）' },
      { text: '・ データ。', description: '名詞句に不要な句点（中黒マーカー）' },
      // 文に句点がない（句点欠落）
      { text: '- 実行します', description: '文に句点がない' },
      { text: '* 処理を開始する', description: '文に句点がない（*マーカー）' },
      { text: '+ 設定を変更した', description: '文に句点がない（+マーカー）' },
      { text: '1. データを保存する', description: '文に句点がない（番号マーカー）' },
      { text: '・ 結果を確認する', description: '文に句点がない（中黒マーカー）' }
    ]
  },

  // 文複雑度（Feature: sentence-complexity-rule）
  {
    id: 'sentence-complexity',
    name: '文複雑度',
    description: '文の複雑度が高すぎる場合の警告（文字数、読点数、従属節深さ、助詞連続、名詞連続を総合評価）',
    expectedRule: 'sentence-complexity',
    status: 'IMPLEMENTED',
    examples: [
      {
        text: '本契約に基づき甲が乙に対して負担する債務の履行に関連して生じた損害については、甲は乙に対して、その損害の発生原因の如何を問わず、一切の責任を負わないものとする。',
        description: '法律文書的な複雑な文（長文+読点多+修飾関係複雑）'
      },
      {
        text: '私の友人の妹の会社の社長の息子の学校の先生の家の庭の木の葉が落ちた。',
        description: '「の」連続が多い複雑な文'
      },
      {
        text: '東京都港区六本木一丁目交差点付近高層ビル群地下駐車場入口案内標識設置工事完了報告書',
        description: '名詞連続が多い複雑な表現'
      },
      {
        text: '昨日私が買った本を読んでいた彼女が言っていたことを聞いた友人が教えてくれた情報によると、来週開催される予定のイベントは中止になるらしい。',
        description: '従属節が深くネストしている複雑な文'
      },
      {
        text: '資料を確認して、担当者に結果を連絡してください。',
        expectedDetection: false,
        description: '短い依頼文は複雑な文として警告しない'
      },
      {
        text: '昨日は友人と図書館に行き、新しい本を借りました。',
        expectedDetection: false,
        description: '短い日常文は複雑な文として警告しない'
      },
      {
        text: '私の友人の妹の会社の社長の息子の学校の先生の家の庭の木の葉が落ち、東京大阪京都名古屋福岡横浜広島仙台神戸奈良金沢長野の工事報告書を確認し、同時に、申請し、登録し、検査し、整理し、保管し、共有し、再度確認した。',
        description: '長さ・読点・複数の連続指標が既定閾値を超える文'
      }
    ]
  },
  {
    id: 'kana-usage',
    name: '仮名遣い・誤記',
    description: '挨拶や依頼などの表記を確認する',
    expectedRule: 'kana-usage',
    status: 'IMPLEMENTED',
    examples: [
      { text: 'つずら折りの山道を歩いた。', correctText: 'つづら折りの山道を歩いた。' },
      { text: 'つづら折りの山道を歩いた。', expectedDetection: false },
      { text: '少しづつ進めます。', correctText: '少しずつ進めます。' },
      { text: '少しずつ進めます。', expectedDetection: false },
      { text: 'こんにちわ。', correctText: 'こんにちは。' },
      { text: 'こんにちは。', expectedDetection: false },
      { text: '会議はやむおえず中止しました。', correctText: '会議はやむを得ず中止しました。' },
      { text: '会議はやむを得ず中止しました。', expectedDetection: false },
      { text: 'よろしくお願いいたしまう。', correctText: 'よろしくお願いいたします。' },
      { text: 'よろしくお願いいたします。', expectedDetection: false },
      { text: '添付の見積書をご確人ください。', correctText: '添付の見積書をご確認ください。' },
      { text: '添付の見積書をご確認ください。', expectedDetection: false },
      { text: '障害の原因がわかたら共有します。', correctText: '障害の原因がわかったら共有します。' },
      { text: '障害の原因がわかったら共有します。', expectedDetection: false },
      { text: '対応状況は明日までにご連絡しまうす。', correctText: '対応状況は明日までにご連絡します。' },
      { text: '対応状況は明日までにご連絡します。', expectedDetection: false },
      { text: 'この端末は意外と使いずらい。', correctText: 'この端末は意外と使いづらい。' },
      { text: 'この端末は意外と使いづらい。', expectedDetection: false },
      { text: '紙の地図を持っていれば道に迷わづに済みます。', correctText: '紙の地図を持っていれば道に迷わずに済みます。' },
      { text: '紙の地図を持っていれば道に迷わずに済みます。', expectedDetection: false },
      { text: '煮汁を味見して、少しだけ塩を足すた。', correctText: '煮汁を味見して、少しだけ塩を足した。' },
      { text: '煮汁を味見して、少しだけ塩を足した。', expectedDetection: false },
      { text: '参加者には入館の許化が必要です。', correctText: '参加者には入館の許可が必要です。' },
      { text: '参加者には入館の許可が必要です。', expectedDetection: false },
      { text: '橋の修復工事は来年の春に完両する。', correctText: '橋の修復工事は来年の春に完了する。' },
      { text: '橋の修復工事は来年の春に完了する。', expectedDetection: false },
      { text: '空き瓶は中をすすいでから回収箱に入れください。', correctText: '空き瓶は中をすすいでから回収箱に入れてください。' },
      { text: '空き瓶は中をすすいでから回収箱に入れてください。', expectedDetection: false },
      { text: '仕上げに生地の表面に卵黄を塗りまし。', correctText: '仕上げに生地の表面に卵黄を塗りました。' },
      { text: '仕上げに生地の表面に卵黄を塗りました。', expectedDetection: false },
      { text: '昼食の準備が済むまで、絵本のつずきを読んだ。', correctText: '昼食の準備が済むまで、絵本のつづきを読んだ。' },
      { text: '昼食の準備が済むまで、絵本のつづきを読んだ。', expectedDetection: false },
      { text: '納品書と請求書を一枚づつ印刷してください。', correctText: '納品書と請求書を一枚ずつ印刷してください。' },
      { text: '納品書と請求書を一枚ずつ印刷してください。', expectedDetection: false },
      { text: '食べきれなかったパンは冷凍庫にしまうった。', correctText: '食べきれなかったパンは冷凍庫にしまった。' },
      { text: '食べきれなかったパンは冷凍庫にしまった。', expectedDetection: false },
      { text: '回覧板は次の世帯へ順番に回してくだいさ。', correctText: '回覧板は次の世帯へ順番に回してください。' },
      { text: '回覧板は次の世帯へ順番に回してください。', expectedDetection: false },
      { text: '保冷剤を冷凍庫で一晩冷やしておいてくだい。', correctText: '保冷剤を冷凍庫で一晩冷やしておいてください。' },
      { text: '保冷剤を冷凍庫で一晩冷やしておいてください。', expectedDetection: false },
      { text: '団地の掲示板に停電の予定を貼り出しまた。', correctText: '団地の掲示板に停電の予定を貼り出しました。' },
      { text: '団地の掲示板に停電の予定を貼り出しました。', expectedDetection: false },
      { text: '窓辺に一輪づつ花を飾った。', correctText: '窓辺に一輪ずつ花を飾った。' },
      { text: '窓辺に一輪ずつ花を飾った。', expectedDetection: false },
      { text: '子どものころは、この池でよく泳ぎた。', correctText: '子どものころは、この池でよく泳いだ。' },
      { text: '子どものころは、この池でよく泳いだ。', expectedDetection: false },
      { text: '傘を持っていくかどうか、朝の天気予方を見て決めた。', correctText: '傘を持っていくかどうか、朝の天気予報を見て決めた。' },
      { text: '傘を持っていくかどうか、朝の天気予報を見て決めた。', expectedDetection: false },
      { text: '封筒の裏面に差出人の住所を書いてくさい。', correctText: '封筒の裏面に差出人の住所を書いてください。' },
      { text: '封筒の裏面に差出人の住所を書いてください。', expectedDetection: false },
      { text: '道の向こうから配達員がちかずいてきた。', correctText: '道の向こうから配達員がちかづいてきた。' },
      { text: '道の向こうから配達員がちかづいてきた。', expectedDetection: false },
      { text: '券売機が故障して、切符が買いえなかった。', correctText: '券売機が故障して、切符が買えなかった。' },
      { text: '券売機が故障して、切符が買えなかった。', expectedDetection: false },
      { text: '受付の案奈意に従って、代替バスに乗り換えてください。', correctText: '受付の案内に従って、代替バスに乗り換えてください。' },
      { text: '受付の案内に従って、代替バスに乗り換えてください。', expectedDetection: false },
      { text: '翌月の注文は月抹までに受け付ける。', correctText: '翌月の注文は月末までに受け付ける。' },
      { text: '翌月の注文は月末までに受け付ける。', expectedDetection: false },
      { text: '荷物の下に養生シートを敷ておく。', correctText: '荷物の下に養生シートを敷いておく。' },
      { text: '荷物の下に養生シートを敷いておく。', expectedDetection: false },
      { text: 'まだ先頭との差があったが、そこじからで追い上げた。', correctText: 'まだ先頭との差があったが、そこぢからで追い上げた。' },
      { text: 'まだ先頭との差があったが、そこぢからで追い上げた。', expectedDetection: false },
      { text: '聞き役の弟は机にほおずえをついていた。', correctText: '聞き役の弟は机にほおづえをついていた。' },
      { text: '聞き役の弟は机にほおづえをついていた。', expectedDetection: false }
    ]
  },
  {
    id: 'idiom-usage',
    name: '慣用句の確認',
    description: '意味に応じて選べる慣用句の別表現を示す',
    expectedRule: 'idiom-usage',
    status: 'IMPLEMENTED',
    examples: [
      { text: '急がば走れと考えた。', correctText: '急がば回れと考えた。' },
      { text: '急がば回れと考えた。', expectedDetection: false },
      { text: '彼の発言は的を得ています。', correctText: '彼の発言は的を射ています。' },
      { text: '彼の発言は的を射ています。', expectedDetection: false },
      { text: '相手に足元をすくわれました。', correctText: '相手に足をすくわれました。' },
      { text: '相手に足をすくわれました。', expectedDetection: false },
      { text: 'お客様に愛想を振りまきます。', correctText: 'お客様に愛嬌を振りまきます。' },
      { text: 'お客様に愛嬌を振りまきます。', expectedDetection: false },
      { text: '先方は協議に応じず、取りつく暇もありませんでした。', correctText: '先方は協議に応じず、取りつく島もありませんでした。' },
      { text: '先方は協議に応じず、取りつく島もありませんでした。', expectedDetection: false },
      { text: '保守費用が読めず、導入に二の足を引いています。', correctText: '保守費用が読めず、導入に二の足を踏んでいます。' },
      { text: '保守費用が読めず、導入に二の足を踏んでいます。', expectedDetection: false },
      { text: '選考委員長として佐藤さんに白羽の矢が刺さった。', correctText: '選考委員長として佐藤さんに白羽の矢が立った。' },
      { text: '選考委員長として佐藤さんに白羽の矢が立った。', expectedDetection: false },
      { text: '緊張して話の間が持たなかった。', correctText: '緊張して話の間が持てなかった。' },
      { text: '緊張して話の間が持てなかった。', expectedDetection: false },
      { text: '講師の説明を聞いて、ようやく疑問が腑に落ち着いた。', correctText: '講師の説明を聞いて、ようやく疑問が腑に落ちた。' },
      { text: '講師の説明を聞いて、ようやく疑問が腑に落ちた。', expectedDetection: false },
      { text: '何度頼んでも聞き流す兄には、馬の目に念仏だ。', correctText: '何度頼んでも聞き流す兄には、馬の耳に念仏だ。' },
      { text: '何度頼んでも聞き流す兄には、馬の耳に念仏だ。', expectedDetection: false },
      { text: '新入部員は監督の指導に耳を傾げた。', correctText: '新入部員は監督の指導に耳を傾けた。' },
      { text: '新入部員は監督の指導に耳を傾けた。', expectedDetection: false },
      { text: '苦労が実を結び、ようやく肩の荷が取れた。', correctText: '苦労が実を結び、ようやく肩の荷が下りた。' },
      { text: '苦労が実を結び、ようやく肩の荷が下りた。', expectedDetection: false },
      { text: '初対面の人に囲まれ、弟は借りてきた犬のように静かだった。', correctText: '初対面の人に囲まれ、弟は借りてきた猫のように静かだった。' },
      { text: '初対面の人に囲まれ、弟は借りてきた猫のように静かだった。', expectedDetection: false },
      { text: '二人は仲直りした。雨降って土固まるというところだ。', correctText: '二人は仲直りした。雨降って地固まるというところだ。' },
      { text: '二人は仲直りした。雨降って地固まるというところだ。', expectedDetection: false },
      { text: '決勝の接戦に観客は手に水を握った。', correctText: '決勝の接戦に観客は手に汗を握った。' },
      { text: '決勝の接戦に観客は手に汗を握った。', expectedDetection: false },
      { text: '大差で負けていたチームが逆転したと聞いて、耳を怪しんだ。', correctText: '大差で負けていたチームが逆転したと聞いて、耳を疑った。' },
      { text: '大差で負けていたチームが逆転したと聞いて、耳を疑った。', expectedDetection: false },
      { text: '帰省した兄は台所で腕を振り回し、家族の好物を作ってくれた。', correctText: '帰省した兄は台所で腕を振るい、家族の好物を作ってくれた。' },
      { text: '帰省した兄は台所で腕を振るい、家族の好物を作ってくれた。', expectedDetection: false },
      { text: '不正に関わり、推薦してくれた恩師の顔に土を塗った。', correctText: '不正に関わり、推薦してくれた恩師の顔に泥を塗った。' },
      { text: '不正に関わり、推薦してくれた恩師の顔に泥を塗った。', expectedDetection: false }
    ]
  },
  {
    id: 'tari-missing',
    name: '「たり」の脱落',
    description: '動作の列挙で後の「たり」「だり」が省かれた箇所を確認する',
    expectedRule: 'tari-missing',
    status: 'IMPLEMENTED',
    examples: [
      { text: '休日は本を読んだり、映画を見ます。', correctText: '休日は本を読んだり、映画を見たりします。' },
      { text: '休日は本を読んだり、映画を見たりします。', expectedDetection: false },
      { text: '休日には川で泳いだり、山に登ります。', correctText: '休日には川で泳いだり、山に登ったりします。' },
      { text: '休日には川で泳いだり、山に登ったりします。', expectedDetection: false },
      { text: 'ミシンが苦手な叔父は、布を手で縫ったり、接着剤で貼るという。', correctText: 'ミシンが苦手な叔父は、布を手で縫ったり、接着剤で貼ったりするという。' },
      { text: 'ミシンが苦手な叔父は、布を手で縫ったり、接着剤で貼ったりするという。', expectedDetection: false }
    ]
  }
];

/**
 * 実装済みカテゴリを取得
 */
export function getImplementedCategories(): NGExampleCategory[] {
  return NG_EXAMPLE_CATEGORIES.filter(c => c.status === 'IMPLEMENTED');
}

/**
 * 未実装カテゴリを取得
 */
export function getNotImplementedCategories(): NGExampleCategory[] {
  return NG_EXAMPLE_CATEGORIES.filter(c => c.status === 'NOT_IMPL');
}

/**
 * 全例文数を取得
 */
export function getTotalExampleCount(): number {
  return NG_EXAMPLE_CATEGORIES.reduce((sum, c) => sum + c.examples.length, 0);
}

/**
 * 実装済み例文数を取得
 */
export function getImplementedExampleCount(): number {
  return getImplementedCategories().reduce((sum, c) => sum + c.examples.length, 0);
}
