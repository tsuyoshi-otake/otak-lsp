import { Token } from '../../../../shared/src/types';
import { previousCase } from './homophoneCaseModifiers';
import { VERB_FRAGMENTS, VERB_FRAMES, matchVerbFrame, modifiedNoun } from './homophoneVerbArgumentsFrames';
import { EVERYDAY_FAMILIES } from './homophoneVerbEveryday';
import { predicateEvidence } from './homophonePredicateEvidence';

// 活用の種類と送り仮名が同じ動詞を、直前の格助詞と名詞句の末尾で区別する。
// 名詞句全体を登録しないため「地域史研究部の集合写真」のような修飾や複合にも対応する。
type VerbSense = readonly [lemma: string, argument: RegExp];
interface VerbFamily {
  alternatives: readonly string[];
  senses: readonly VerbSense[];
}

const FAMILIES: readonly VerbFamily[] = [
  ...EVERYDAY_FAMILIES,
  {
    alternatives: ['直す', '治す'],
    senses: [
      ['治す', /(?:病気|風邪|虫歯|けが|怪我|骨折|傷口|持病|腰痛|頭痛|症状|炎症|疾患|ねんざ|捻挫|花粉症|咳|痛み|腹痛|関節痛|歯痛|打撲|発疹|湿疹|火傷|やけど|不眠症|アレルギー|かゆみ|鼻炎|胃炎|口内炎)を$/u],
      ['直す', /(?:誤り|誤字|脱字|誤植|間違い|誤解|表記|文法|文面|書き方|姿勢|曲がり|癖|故障|機械|時計|自転車|パソコン|傘|扉|屋根|網戸|水漏れ|不具合|バグ|棚|家具|パンク|袖口|縫い目|ほつれ)を$/u],
    ],
  },
  {
    alternatives: ['直る', '治る'],
    senses: [
      ['治る', /(?:病気|風邪|虫歯|けが|怪我|骨折|傷口|持病|腰痛|頭痛|症状|炎症|疾患|ねんざ|捻挫|花粉症)が$/u],
      ['直る', /(?:誤字|誤植|間違い|姿勢|癖|故障|時計|自転車|水漏れ|不具合|バグ)が$/u],
    ],
  },
  {
    alternatives: ['撮る', '取る', '採る', '捕る', '執る', '摂る', '盗る', '獲る'],
    senses: [
      ['撮る', /(?:写真|動画|映像|映画|スナップ|ポートレート)を$/u],
      ['採る', /(?:採点方式|対策案|方策|血液|検体|標本|試料|サンプル|山菜|タケノコ|筍|キノコ)を$/u],
      ['摂る', /(?:栄養|栄養素|たんぱく質|タンパク質|カルシウム|ビタミン|食物繊維|塩分)を$/u],
      ['執る', /(?:指揮|指揮棒|教鞭|政務)を$/u],
      ['取る', /(?:出席|連絡|予約|休暇|休憩|許可|手続き|統計|記録|メモ|同意|資格|番号札|免許|睡眠|休息|距離|責任|見積もり)を$/u],
    ],
  },
  {
    alternatives: ['乗る', '載る'],
    senses: [
      ['載る', /(?:新聞|広報誌|雑誌|週刊誌|会報|名簿|辞書|教科書|ウェブサイト|ホームページ|地図|パンフレット|カタログ|時刻表|チラシ|表紙|誌面|紙面|案内書|ガイドブック)に$/u],
      ['乗る', /(?:新幹線|列車|電車|客船|船|飛行機|自転車|バス|フェリー|タクシー|路面電車|バイク|ボート|エレベーター|観覧車|ロープウェイ|モノレール|馬|相談|誘い|調子)に$/u],
    ],
  },
  {
    alternatives: ['乗せる', '載せる'],
    senses: [
      ['載せる', /(?:原稿|記事|寄稿文|広告|告知|コラム|論文|求人情報|写真|お知らせ|書評)を$/u],
      ['乗せる', /(?:乗客|旅客|乗員|子ども|子供|観光客|通勤客|利用客|避難者|同乗者)を$/u],
    ],
  },
  {
    alternatives: ['会う', '合う', '遭う', '逢う'],
    senses: [
      ['遭う', /(?:事故|被害|災害|水害|災難|盗難|詐欺|ひったくり|大雨|豪雨|夕立|雷雨|吹雪|トラブル|渋滞|困難)に$/u],
      ['合う', /(?:(?:好み|趣味|目的|条件|要件|規格|用途|季節|予算|体質|口|性格|日程|サイズ|雰囲気|料理|味付け|風味|食材|献立|服装|肌色|髪色|体形|体型|寸法|形状|形)に|(?:ピント|焦点|目盛り|波長|辻褄|息|呼吸|歩調|利害|勘定|計算|帳尻)が)$/u],
    ],
  },
  {
    alternatives: ['勤める', '務める', '努める'],
    senses: [
      ['勤める', /(?:会社|企業|銀行|役所|役場|市役所|県庁|学校|病院|大学|工場|商店|事務所|出版社|研究所|図書館|ホテル|商社|放送局|新聞社|書店|事務局|営業所|支店|支社|商工会議所|診療所|保育園|幼稚園|消防署|警察署|市立館|鉄道局|省庁|飲食店|百貨店|薬局|郵便局)に$/u],
      ['務める', /(?:代表|議長|会長|部長|社長|館長|校長|委員長|理事長|審査員|委員|幹事|役員|司会|司会者|進行役|案内役|主役|主演|講師|解説者|監督|主将|キャプテン|責任者|座長|通訳|代理|大使|世話役|審判長|審判員|団長|所長|局長|課長|店長|幹事長|委員長代行|代表者|調整役|進行係|連絡係|指揮者|書記|理事|顧問|議員|会計係|仲介役|コーチ|議長代理|コーディネーター|パネリスト)を$/u],
      ['努める', /(?:向上|改善|節約|削減|防止|促進|普及|周知|啓発|維持|確保|保護|保全|貢献|配慮|解決|強化|充実|回復|推進|育成|習得|収集|収束|徹底|軽減|発展|整備|把握|対応|遵守|順守|管理|保存)に$/u],
    ],
  },
  {
    alternatives: ['収める', '納める', '治める', '修める'],
    senses: [
      ['納める', /(?:税金|所得税|消費税|住民税|固定資産税|法人税|自動車税|相続税|保険料|授業料|会費|月謝|年貢|入学金|代金|料金|罰金|掛け金)を$/u],
      ['収める', /(?:成功|勝利|好成績|成果|利益|実績|効果|業績|好結果|優勝|黒字)を$/u],
      ['治める', /(?:領地|領土|国家|天下|藩|王国|帝国|内乱|反乱)を$/u],
      ['修める', /(?:学問|学業|学位課程|教育課程|所定課程|医学|法学|数学|文学|哲学|武道|剣術|柔術)を$/u],
    ],
  },
  {
    alternatives: ['挙げる', '上げる', '揚げる'],
    senses: [
      ['挙げる', /(?:具体例|例|理由|候補|候補者|根拠|問題点|要因|長所|短所|代表例|結婚式|式典)を$/u],
      ['揚げる', /(?:天ぷら|天麩羅|天婦羅|唐揚げ|コロッケ|フライ|とんかつ|ドーナツ|春巻き)を$/u],
      ['上げる', /(?:音量|温度|室温|速度|売上高|気温|精度|効率|比率|水準|価格|料金|給料|賃金|声|悲鳴|歓声|産声|勝ち名乗り)を$/u],
    ],
  },
  {
    alternatives: ['延ばす', '伸ばす'],
    senses: [
      ['延ばす', /(?:期間|期日|納期|期限|締切|締め切り|滞在|会期|予定日|出発日|返済日|休暇|日程|時間)を$/u],
      ['伸ばす', /(?:髪|髪の毛|前髪|背筋|手足|両手|腕|膝|ひざ|首|身長|背丈|才能|学力|長所|能力|実力|売り上げ|業績|得点|成績)を$/u],
    ],
  },
  {
    alternatives: ['答える', '応える'],
    senses: [
      ['答える', /(?:質問|設問|問い|問題|アンケート|クイズ|なぞなぞ|問診|質疑)に$/u],
      ['応える', /(?:期待|要望|希望|要請|要求|信頼|声援|歓声|呼びかけ|励まし|リクエスト|ニーズ|負託)に$/u],
    ],
  },
  {
    alternatives: ['聞く', '聴く', '効く', '利く'],
    senses: [
      ['効く', /(?:薬|薬剤|痛み止め|風邪薬|解熱剤|鎮痛剤|麻酔|注射|治療|特効薬|抗生物質|抗菌剤|ワクチン|予防策|防止策|湿布|治療法|漢方|殺虫剤|洗剤|除草剤|ブレーキ|冷房|暖房|エアコン|空調|スパイス|香辛料|冷却|カフェイン)が$/u],
      ['利く', /(?:^気|機転|融通|見通し|小回り|鼻)が$/u],
      ['聞く', /(?:噂|うわさ|道順|行き方|行き先|道案内|場所|理由|事情|経緯|都合|名前)を$/u],
    ],
  },
  {
    alternatives: ['替える', '変える', '換える', '代える'],
    senses: [
      ['変える', /(?:方針|考え方|考え|方法|計画|予定|順序|日程|方向|角度|色|形|態度|姿勢|髪型|人生|印象|設定|デザイン|行き先|進路|目的地|内容|速度|口調|見方|表情|位置|大きさ)を$/u],
      ['換える', /(?:現金|外貨|日本円|ドル|ユーロ|金券|商品券|硬貨|紙幣)に$/u],
    ],
  },
  {
    alternatives: ['泊まる', '止まる', '停まる'],
    senses: [
      ['泊まる', /(?:ホテル|旅館|宿屋|宿泊所|民宿|山小屋|ロッジ|ペンション|友人宅)に$/u],
      ['止まる', /(?:時計|心臓|呼吸|出血|笑い|涙|しゃっくり|鼻水|咳|動き|流れ)が$/u],
    ],
  },
  {
    alternatives: ['掛ける', '架ける', '賭ける', '懸ける', '駆ける'],
    senses: [
      ['架ける', /(?:橋|歩道橋|吊り橋|つり橋|桟橋)を$/u],
      ['掛ける', /(?:電話|迷惑|手間|負担|心配|声|鍵|カーテン|眼鏡|メガネ|掃除機|アイロン)を$/u],
    ],
  },
  {
    alternatives: ['付く', '着く', '就く'],
    senses: [
      ['就く', /(?:仕事|職業|職務|役職|任務|地位|教職|公職|王位)に$/u],
      ['着く', /(?:目的地|空港|停留所|バス停|駅|終点|港|自宅|会場|山頂|現地)に$/u],
    ],
  },
  {
    alternatives: ['書く', '描く', '欠く', '掻く'],
    senses: [
      ['書く', /(?:氏名|住所|名前|電話番号|郵便番号|手紙|便り|書簡|日記|作文|小説|論文|原稿|履歴書|申請書|宛名|日付|漢字|文字|答案|報告書)を$/u],
      ['描く', /(?:絵画|絵|肖像画|風景画|自画像|水彩画|油彩画|水墨画|油絵|挿絵|似顔絵|デッサン|イラスト|曲線|直線|円弧|放物線|軌跡|理想像|将来像)を$/u],
      ['欠く', /(?:配慮|礼儀|常識|公平性|正確性|信頼性|一貫性|整合性|具体性)を$/u],
    ],
  },
  {
    alternatives: ['詠む', '読む'],
    senses: [['読む', /(?:新聞|朝刊|夕刊|週刊誌|絵本|契約文|記事|手紙|メール|説明書|小説|文献|資料|漫画|空気|行間|楽譜|地図|欄|説明|解説|手引き|注意書き|注意|案内書|冊子|パンフレット|掲示|議事録|日記|記録|文書|規約|指示書|報告書|手順書|論文|書籍|雑誌|広報誌|教科書|契約書|文面|マニュアル|チラシ|見出し|説明文|取扱書|説明板|看板|添付書類)を$/u]],
  },
  {
    alternatives: ['降りる', '下りる'],
    senses: [
      ['降りる', /(?:タクシー|バス|列車|電車|自転車|乗り物|飛行機|新幹線|エレベーター)を$/u],
      ['下りる', /(?:許可|決裁|判決|指示|命令)が$/u],
    ],
  },
  {
    alternatives: ['降ろす', '下ろす', '卸す'],
    senses: [
      ['降ろす', /(?:乗客|旅客|乗員|利用客|観光客|同乗者)を$/u],
      ['下ろす', /(?:預金|貯金|現金|お金|腰|幕|旗|看板)を$/u],
      ['卸す', /(?:小売店|量販店|小売業者|問屋|百貨店)に$/u],
    ],
  },
  {
    alternatives: ['犯す', '侵す', '冒す'],
    senses: [
      ['犯す', /(?:犯罪|罪|過ち|違反|ミス|誤り)を$/u],
      ['侵す', /(?:権利|人権|主権|領土|領海|領空|自由|プライバシー)を$/u],
      ['冒す', /(?:危険|リスク|困難|風雨|暴風雨|吹雪)を$/u],
    ],
  },
  {
    alternatives: ['越える', '超える'],
    senses: [
      ['越える', /(?:峠|国境|山頂|山脈|境界線|県境|海峡|冬|年末|堤防|防波堤|城壁|柵)を$/u],
      ['超える', /(?:上限|限度|定員|基準値|許容量|予算額|制限速度|想定|予測|予想|過去最高|世界記録|定数)を$/u],
    ],
  },
  {
    alternatives: ['飼う', '買う'],
    senses: [
      ['買う', /(?:切符|乗車券|入場券|航空券|商品|服|靴|野菜|家電|自動車|家具|机|椅子|土産|みやげ|パン|食材|書籍|住宅|マンション|反感|ひんしゅく|恨み)を$/u],
    ],
  },
  {
    alternatives: ['量る', '測る', '計る', '図る', '諮る', '謀る'],
    senses: [
      ['図る', /(?:効率化|合理化|活性化|健全化|安定化|円滑化|多様化|高度化|充実|拡充|再生|両立|解決|改善|回復|強化|振興|向上|親睦|連携|軽減|削減|脱出|起死回生)を$/u],
      ['量る', /(?:重量|重さ|質量|分量|容積)を$/u],
    ],
  },
  {
    alternatives: ['変わる', '替わる', '換わる', '代わる'],
    senses: [['変わる', /(?:色合い|色|形状|顔つき|顔付き|表情|様子|態度|口調|心境|考え方|印象|雰囲気|風向き|天候|景色|様相|価値観|性質|方針|意味)が$/u]],
  },
  {
    alternatives: ['解く', '溶く', '説く'],
    senses: [
      ['溶く', /(?:卵|玉子|卵黄|卵白|みそ|味噌|絵の具|絵具|片栗粉|小麦粉|粉末)を$/u],
      ['解く', /(?:問題|難問|全問|設問|例題|練習題|文章題|計算題|応用題|謎|暗号|方程式|不等式|数式|パズル|クイズ|数独|誤解|緊張|結び目|封印|警戒|制限)を$/u],
      ['説く', /(?:重要性|必要性|教え|心得|利点|意義|道理)を$/u],
    ],
  },
  {
    alternatives: ['冷ます', '覚ます'],
    senses: [
      ['覚ます', /(?:眠気|眠け|ねむけ|目|酔い|催眠)を$/u],
      ['冷ます', /(?:粗熱|あら熱|湯|スープ|ご飯|御飯|ごはん|パン|料理|生地|煮物|鍋|牛乳|ミルク|珈琲|コーヒー|茶|焼き菓子|クッキー|ケーキ|具材|肉|卵|野菜|芋|煮汁|味噌汁|みそ汁|おかず|離乳食|ジャム|シロップ|弁当|茹で汁)を$/u],
    ],
  },
  {
    alternatives: ['乾く', '渇く'],
    senses: [
      ['渇く', /(?:喉|のど|ノド)が$/u],
      ['乾く', /(?:洗濯物|洗濯もの|洗い物|洗い髪|塗料|塗装|塗膜|ペンキ|インク|墨|墨汁|絵の具|絵具|接着剤|粘土|布|シャツ|タオル|靴|髪|皮膚|肌|路面|地面|土|空気|目)[がは]$/u],
    ],
  },
  {
    alternatives: ['習う', '倣う'],
    senses: [
      ['習う', /(?:語|語学|会話|書道|習字|茶道|華道|剣道|柔道|算数|数学|英会話|漢字|文法|料理|裁縫|舞踊|踊り|バレエ|ダンス|水泳|楽器|ピアノ|ギター|演奏|弾き方|使い方|読み方|書き方)を$/u],
      ['倣う', /(?:前例|先例|慣習|慣行|方式|手本|伝統|風習)に$/u],
    ],
  },
  {
    alternatives: ['絞る', '搾る'],
    senses: [
      ['搾る', /(?:乳|母乳|牛乳|生乳|原乳)を$/u],
      ['絞る', /(?:雑巾|ぞうきん|タオル|手ぬぐい|候補|条件|人数|範囲|焦点|対象|知恵|声|音量)を$/u],
    ],
  },
  {
    alternatives: ['写す', '移す', '映す'],
    senses: [
      ['写す', /(?:板書|写経|手本|文面)を$/u],
      ['映す', /(?:鏡|スクリーン|水面)に$/u],
      ['移す', /(?:拠点|居住地|本社|住居|本拠地|事務所|本部|本店|本籍|住民票|視線|責任|実行)を$/u],
    ],
  },
  {
    alternatives: ['履く', '吐く'],
    senses: [
      ['履く', /(?:靴|くつ|靴下|くつ下|ソックス|足袋|ブーツ|スリッパ|下駄|草履|サンダル|長靴|シューズ)を$/u],
      ['吐く', /(?:息|ため息|溜息|吐息|呼気|空気|二酸化炭素|煙|血|血液|弱音|暴言|本音|毒|嘘|食べ物|胃液)を$/u],
    ],
  },
  {
    alternatives: ['閉める', '締める'],
    senses: [
      ['閉める', /(?:門|窓|扉|ドア|雨戸|障子|引き戸|玄関|勝手口|カーテン|シャッター|図書館|美術館|博物館|商店|売店|店舗|店)を$/u],
      ['締める', /(?:ネクタイ|帯|ベルト|ひも|紐|靴ひも|ねじ|ネジ|ボルト|ナット|手綱|鉢巻き|はちまき|気|身|口元)を$/u],
    ],
  },
  {
    alternatives: ['建てる', '立てる'],
    senses: [
      ['立てる', /(?:予定|計画|目標|方針|仮説|見通し|予算|戦略|対策|作戦|段取り|声|音|波風|腹|誓い|手柄|功績|爪|襟|旗|看板)を$/u],
      ['建てる', /(?:住宅|一軒家|校舎|新居|家屋|別荘|社屋|庁舎|倉庫|工場|病院|建物|マンション|アパート|ビル|旅館|ホテル|図書館|神社|寺院|体育館|公民館|小屋|納屋|新館|^家)を$/u],
    ],
  },
];

const SENSES_BY_LEMMA = new Map(FAMILIES.flatMap(({ alternatives, senses }) =>
  alternatives.map(lemma => [lemma, senses] as const)
));

// 「引ける」「写せる」のように可能動詞で辞書が独立した原形を返すことがある。
// 五段動詞として確認できる語だけを索引に入れ、一段動詞の「着る」「寝る」等と区別する。
const POTENTIAL_BASES = new Map<string, string>();
const GODAN_RU = /^(?:撮|取|採|捕|執|摂|盗|獲|乗|載|図|量|測|計|諮|謀|上|昇|登|降|振|掘|彫|釣|吊|折|織|貼|張|送|贈|反|剃|切|狩|煎|要|帰|返|直|治|泊ま|止ま|停ま|変わ|代わ|替わ|換わ)る$/u;
for (const lemma of [...SENSES_BY_LEMMA.keys(), ...VERB_FRAMES.keys()]) {
  const tail = lemma.slice(-1);
  const row = 'うくぐすつぬぶむ'.indexOf(tail);
  if (row !== -1) POTENTIAL_BASES.set(lemma.slice(0, -1) + 'えけげせてねべめ'[row] + 'る', lemma);
  else if (GODAN_RU.test(lemma)) POTENTIAL_BASES.set(lemma.slice(0, -1) + 'れる', lemma);
}

// 「引き続ける」など、前の動作の開始・継続・完了を表す後項だけは格を共有する。
const ASPECT = /^(?:始める|続ける|終える|終わる|すぎる|過ぎる|直す|なおす|かける|切る|きる|出す|だす)$/u;

interface Argument {
  first: number;
  phrase: string;
  marker: string;
}

// 数量詞や頻度の副詞は格を取らずに動詞を修飾する。「二冊」「一時間ほど」など。
function caseBeforeQuantity(tokens: readonly Token[], index: number): number {
  let i = previousCase(tokens, index);
  if (tokens[i]?.surface === 'と' && tokens[i - 1]?.pos === '副詞') i -= 2;
  // 「荷重に」のように格助詞が副詞化と判定される名詞を読み飛ばさない。
  if (tokens[index - 1]?.surface === 'に' &&
      (tokens[index - 2]?.surface === '荷重' || tokens[index].baseForm === '絶える')) return index - 1;
  if (tokens[i]?.surface === '一方' && tokens[i + 1]?.surface === '的') i--;
  // 「もう三枚ずつ」「二日間だけ」「駅にさえ」など。単独の係助詞を「を」とはみなさない。
  for (let step = 0; step < 3 && i > 0 && index - i <= 12; step++) {
    let end = i;
    while (end > 0 && i - end < 3 && /^(?:ずつ|ほど|くらい|ぐらい|ばかり|も|だけ|のみ|しか|さえ|こそ|は)$/u.test(tokens[end].surface)) end--;
    if (end < i && /^(?:を|に|で|へ|から|と|まで)$/u.test(tokens[end].surface)) return end;
    if (tokens[end]?.surface === '間' && tokens[end - 1]?.posDetail1 === '接尾') end--;
    if (tokens[end]?.posDetail1 === '接尾' && tokens[end - 1]?.posDetail1 === '数') {
      end--;
      while (end > 0 && index - end <= 12 && tokens[end - 1].posDetail1 === '数') end--;
    } else if (!/^(?:[一二三四五六七八九]つ|毎年|毎月|毎週|毎日|毎朝|毎晩|全部|手際|一度|一枚|何度|何回)$/u.test(tokens[end]?.surface)) {
      if (end < i && tokens[end]?.pos === '副詞') return previousCase(tokens, end + 1);
      break;
    }
    i = previousCase(tokens, end);
  }
  return i;
}

// 動作の様態を表す連用句。「靴下を二枚重ねて履く」のように直前の述語と
// 目的語を共有する組み合わせだけを許し、任意の接続助詞は越えない。
function sharedObjectCase(tokens: readonly Token[], index: number, cursor: number): number {
  if (tokens[cursor]?.surface !== 'て') return cursor;
  const predicate = tokens[cursor - 1];
  const base = tokens[index].baseForm;
  // 「カメラを使って撮る」の道具を目的語と取り違えない。
  if (/^(?:使う|用いる)$/u.test(predicate?.baseForm) && tokens[cursor - 2]?.surface === 'を') {
    return cursor - 2;
  }
  if (base === '吐く' && predicate?.baseForm === '重ねる') {
    return caseBeforeQuantity(tokens, cursor - 1);
  }
  // 「線に沿って」のように手順を表す句は、直前の目的語に対する操作を補足する。
  if (base === '咲く' && predicate?.baseForm === '沿う' && tokens[cursor - 2]?.surface === 'に') {
    return cursor - 2;
  }
  return cursor;
}

// 格の直後の副詞・形容詞連用形・副詞化の「に」は修飾として読み飛ばす。
// 候補になる述語ごとに見直す距離は一定にし、改行・句読点や別の述語を越えない。
function argumentBefore(tokens: readonly Token[], index: number, text: string): Argument | undefined {
  const end = tokens[index].start;
  // 「ほうき」の「き」を助動詞と判定するなど、格助詞までが分割・結合された道具名。
  // 表層形全体と格助詞、前後の形態素境界が一致する場合だけ復元する。
  const split = /(?:竹ぼうき|座敷ぼうき|ほうき|物干しざお|おけ|くい|くぎ|もや|ひげ|やぐら|まぶた|とんかつ)([をがでに])$/u.exec(text.slice(Math.max(0, end - 10), end));
  if (split) {
    const start = end - split[0].length;
    let first = index - 1;
    while (first > 0 && tokens[first].start > start) first--;
    if (tokens[first]?.start === start && tokens.slice(first, index).map(t => t.surface).join('') === split[0]) {
      return { first, phrase: split[0], marker: split[1] };
    }
  }
  const preceding = caseBeforeQuantity(tokens, index);
  let cursor = sharedObjectCase(tokens, index, preceding);
  if (tokens[cursor]?.surface === 'に' && tokens[cursor - 1]?.pos === '副詞' &&
      tokens[cursor - 2]?.surface === 'を' && /^(?:咲く|着る)$/u.test(tokens[index].baseForm)) cursor -= 2;
  const instrument = cursor === preceding - 2 && tokens[preceding]?.surface === 'て' &&
    /^(?:使う|用いる)$/u.test(tokens[preceding - 1]?.baseForm);
  const marker = instrument ? { ...tokens[cursor], surface: 'で' } : tokens[cursor];
  if (marker?.pos !== '助詞' || !/^(?:を|に|が|は|も|だけ|しか|で|として|と|から|へ|まで)$/u.test(marker.surface)) return;
  if (/^(?:だけ|のみ|ばかり)$/u.test(tokens[cursor - 1]?.surface)) cursor--;
  const head = tokens[cursor - 1];
  // 仮名の気象語が「みぞ／れ」「あら／れ」と解析された場合も連続した名詞として扱う。
  if (tokens[index].baseForm === '振る' && marker.surface === 'が' && head?.surface === 'れ' && cursor >= 2) {
    const weather = tokens[cursor - 2];
    const surface = tokens.slice(cursor - 2, index).map(t => t.surface).join('');
    if (/^(?:みぞ|あら)$/u.test(weather.surface) && surface === text.slice(weather.start, end)) {
      return { first: cursor - 2, phrase: weather.surface + 'れが', marker: 'が' };
    }
  }
  if (head?.pos !== '名詞' || end - head.start > 32) return;
  // 「清水」「港町」「ゴマ」は地名・姓とも解析される。原形と格で絞り、
  // さらに場所や方法を要求するフレームにだけ渡す。
  if (head.posDetail1 === '固有名詞' &&
      !((head.posDetail2 === '地域' || /(?:町|村|市|島|郡|区|県)$/u.test(head.surface)) &&
        marker.surface === 'に' && tokens[index].baseForm === '澄む') &&
      !(head.surface === '清水' && marker.surface === 'が' && tokens[index].baseForm === '沸く') &&
      !(head.surface === '港町' && marker.surface === 'を' && tokens[index].baseForm === '尋ねる') &&
      !(head.surface === 'ゴマ' && marker.surface === 'を' && tokens[index].baseForm === '要る')) return;
  let start = cursor - 1;
  if ((head.surface === 'さ' && tokens[start - 1]?.pos === '形容詞') ||
      (head.surface === '方' && tokens[start - 1]?.pos === '動詞')) {
    start--;
  }
  while (start > 0 && cursor - start < 4 && /^(?:名詞|接頭詞)$/u.test(tokens[start - 1].pos) &&
    !(tokens[index].baseForm === '挙げる' && tokens[start - 1].surface.endsWith('を')) &&
    tokens[start - 1].end === tokens[start].start && end - tokens[start - 1].start <= 32) start--;
  const phrase = tokens.slice(start, index).map(token => token.surface).join('');
  if (phrase !== text.slice(tokens[start].start, end) || /[\r\n]/u.test(phrase)) return;
  let noun = text.slice(tokens[start].start, head.end);
  // 容器や家具の移動と、指先で物をはじく動作を、車輪の有無で区別する。
  if (tokens[index].baseForm === '弾く') {
    const wheels = /(?:車輪|キャスター|タイヤ|ローラー)(?:付きの?|の付いた|が付いた)$/u
      .exec(text.slice(Math.max(0, tokens[start].start - 12), tokens[start].start));
    if (wheels) noun = wheels[0] + noun;
  }
  // 「膝の外側が」の部位を格の意味に含める。単なる「外側が」では絞り込まない。
  if (/^(?:内側|外側|後ろ|付け根|あたり|周辺|辺り|上|下|ふもと)$/u.test(noun) &&
      (/^(?:傷む|済む)$/u.test(tokens[index].baseForm) || tokens[index].surface === '懲')) {
    const location = text.slice(Math.max(0, tokens[start].start - 10), tokens[start].start);
    const parent = /(?:胸|腰|膝|ひざ|足|肩|首|腕|背中|指|腹|山|丘|高台|坂)の(?:どの)?$/u.exec(location);
    if (parent) noun = parent[0].split('の')[0];
  }
  // 「写真を教室のスクリーンに写す」の「教室の」は行き先の一部。
  // 格の選択には末尾を使い、前の格を探すときだけ連体修飾の範囲を含める。
  let first = start;
  // 「縫い針」「押しピン」などの連用形＋名詞では、目的語より前の格を失わない。
  const part = tokens[first - 1];
  if (tokens[index].baseForm === '指す' && /(?:針|ピン|串)$/u.test(noun) &&
      part?.pos === '動詞' && part.conjugationForm === '連用形' && part.end === tokens[first].start &&
      part.surface === text.slice(part.start, part.end)) first--;
  while (first >= 2 && start - first < 6 && tokens[first - 1].surface === 'の' &&
      tokens[first - 1].posDetail1 === '連体化' && tokens[first - 2].pos === '名詞' &&
      tokens[first - 2].posDetail1 !== '非自立') {
    let parent = first - 2;
    while (parent > 0 && start - parent < 6 && tokens[parent - 1].pos === '名詞') parent--;
    const span = tokens[start].start - tokens[parent].start;
    if (span > 24 || tokens.slice(parent, start).map(t => t.surface).join('') !== text.slice(tokens[parent].start, tokens[start].start)) break;
    first = parent;
  }
  // 「白い衣の天ぷら」「大きな鏡」など、名詞句の先頭の修飾語を一つだけ含める。
  // 先行する格が隣接する場合に限り、述語や読点はまたがない。
  const adjective = tokens[first - 1];
  if (adjective && (adjective.pos === '連体詞' || (adjective.pos === '形容詞' && adjective.conjugationForm === '基本形')) &&
      adjective.end === tokens[first].start && tokens[first - 2]?.posDetail1 === '格助詞' &&
      tokens[first - 2].end === adjective.start && adjective.surface === text.slice(adjective.start, adjective.end)) first--;
  // 「口」や「傷」は、それが何に属するかで意味が異なる。確認済みの連体修飾だけを残す。
  if (first < start && /^(?:駆ける|直す)$/u.test(tokens[index].baseForm) &&
      /^(?:口|縁|ふち|端|角|先|先端|刃|取っ手|底|表面|傷|きず)$/u.test(noun)) {
    noun = text.slice(tokens[first].start, head.end);
  }
  return { first, phrase: noun + marker.surface, marker: marker.surface };
}

// 「塩を水で溶く」のように、目的語だけでなく手段や移動先も必要な場合。
// 名詞単体では意味の広い語を、格がそろった場合に限って候補にする。
function coupledSense(base: string, near: Argument, far: Argument | undefined): string | undefined {
  const object = far?.phrase ?? '';
  if (base === '解ける' && far) {
    const solute = /(?:塩|糖|粉末|粉|結晶|顆粒|錠剤|薬剤|染料)[がは]$/u;
    const solvent = /(?:水|湯|茶|液|油|牛乳|溶媒|アルコール)に$/u;
    if ((solute.test(object) && solvent.test(near.phrase)) || (solute.test(near.phrase) && solvent.test(object))) return '溶ける';
  }
  if (base === '就く' && /(?:港|駅|停留所|空港|岸|終点|乗り場)に$/u.test(object) &&
      /(?:船|便|列車|電車|バス|飛行機|フェリー)[がは]$/u.test(near.phrase)) return '着く';
  // 媒体と掲載物、鏡と映る物にはそれぞれ異なる格が付く。語順はどちらでもよい。
  if (base === '乗る' && far) {
    const media = /(?:新聞|誌|紙|会報|広報|公報|冊子|カタログ|パンフレット|雑誌|機関誌|年鑑|名簿|図鑑|教科書|辞典|ホームページ|ウェブサイト|サイト|ページ|ブログ|掲示板|ポスター|チラシ|メールマガジン|ニュースレター)に$/u;
    const content = /(?:記事|写真|作品|投書|案内|特集|原稿|文|随筆|エッセイ|小説|原画|広告|報告|報告書|批評|挿絵|イラスト|インタビュー|名前|氏名|情報|告知|お知らせ|記録|書評|予定|日程|詩|短歌|俳句|漫画|求人|連載|解説|結果)[がは]$/u;
    if ((media.test(object) && content.test(near.phrase)) || (content.test(object) && media.test(near.phrase))) return '載る';
  }
  if (base === '移す' && /(?:鏡|ガラス|水面|窓ガラス|ショーウィンドウ)に$/u.test(object) &&
      /(?:顔|姿|表情|口元|目元|頬|瞳|髪|髪型|髪形|身体|上半身|全身|横姿|身なり|自分|手元|服装)を$/u.test(near.phrase)) return '映す';
  if (base === '挙げる' && object.endsWith('を') &&
      /(?:(?:天ぷら|天麩羅|天婦羅|唐揚げ|空揚げ|竜田揚げ|素揚げ|かき揚げ|フライ|カツ|フリット|フリッター)に|(?:油|フライヤー|高温|低温)で)$/u.test(near.phrase) &&
      /(?:肉|魚|貝|イカ|エビ|海老|えび|いか|カキ|牡蠣|芋|いも|イモ|ナス|なす|茄子|タマネギ|玉ねぎ|玉葱|ピーマン|カボチャ|かぼちゃ|野菜|タケノコ|アジ|鮭|レンコン|切り身|鶏|手羽先|豆腐|パン|生地|コロッケ|とんかつ|ドーナツ|春巻き|具材|食材)を$/u.test(object)) return '揚げる';
  // 矢印で針を指し示す用法には適用しない。針を受ける側の格を要求する。
  if (base === '指す' && /(?:針|ピン|画鋲|画びょう|がびょう|くし|串|つまようじ|爪楊枝|フォーク)を$/u.test(near.phrase) &&
      /(?:山|針刺し|刺し|布|布地|生地|地図|紙|板|ボード|壁|人形|ぬいぐるみ|札|襟|胸元|服|帽子|料理|食材|肉|果物|団子)に$/u.test(object)) return '刺す';
  if (base === '会う' && /(?:大きさ|長さ|高さ|太さ|幅|丈|サイズ|寸法|形|形状|深さ|広さ|厚さ|角度)[がは]$/u.test(object) &&
      /(?:足|手|頭|腕|脚|指|顔|体|身体|身長|体格|体形|体型|首|形|長さ|高さ|太さ|幅|寸法|サイズ)に$/u.test(near.phrase)) return '合う';
  if (base === '図る' && /(?:案|事業|案件|規則|改定|改正|人事|方針|計画|是非|可否|処分|承認|選任|予算|条文|議題|導入)を$/u.test(object) &&
      /(?:議会|委員会|理事会|役員会|取締役会|総会|会議|閣議|会合|審査会|検討会|学会|組合|有識者|専門家|上司|全員)に$/u.test(near.phrase)) return '諮る';
  if (base === '移す' && /(?:カメラ|一眼レフ|望遠レンズ)で$/u.test(near.phrase) && object.endsWith('を') &&
      !/(?:データ|ファイル|画像|写真|視点|動画)を$/u.test(object)) return '写す';
  if (base === '移す' && /(?:字|語句|文|古文書|記号|式|番号|板書|図|図形|模様|柄|地図|図面|印刷物|数値|数字|書体)を$/u.test(object) &&
      /(?:帳|ノート|紙|用紙|便箋|黒板|ボード|葉書|はがき|画用紙|キャンバス)に$/u.test(near.phrase)) return '写す';
  if (base === '移す' && /(?:写真|動画|映像|景色|画像|姿|光景)を$/u.test(object) &&
      /(?:画面|モニター|テレビ|スクリーン)に$/u.test(near.phrase)) return '映す';
  if (base === '帰る' && /(?:本|書籍|書類|資料|品|財布|荷物|鍵|現金|金|代金|会費|保証金|小銭|カード|自転車|かばん|鞄)[がは]$/u.test(object) &&
      /(?:手元|持ち主|所有者|貸主|本人)に$/u.test(near.phrase)) return '返る';
  if (base === '撮る' && /(?:水|液|粉|油|土|泥|砂|岩|血|細胞|組織|毛髪|唾液|菌|花粉|試料|検体|一部|葉|種子|花弁|鉱石|試薬|気体)を$/u.test(object) &&
      /(?:(?:試料|標本|検体|サンプル)として|(?:試料|標本|分析|検査|研究|測定|実験|調査)用に|(?:試験管|容器|袋|瓶|ビン|チューブ|ボトル|シャーレ|フラスコ|ビーカー)に)$/u.test(near.phrase)) return '採る';
  return;
}

function contextualSense(base: string, near: Argument, following: string): string | undefined {
  if (base === '会う' && (/(?:大きさ|厚さ|長さ|太さ|高さ|丈|服|生地|靴|帽子)に$|(?:都合|予定|時間|日程)が$/u.test(near.phrase) ||
      /^(?:気|気質|性格|趣味|話|息|意見|考え方|波長|好み|相性|呼吸)が$/u.test(near.phrase))) return '合う';
  if (base === '就く' && /^(?:家|我が家|わが家|実家|宿|旅館)に$/u.test(near.phrase)) return '着く';
  // 「友人に合う服」「先生に合った教材」は適合の意味。出会いの明確な文脈だけを扱う。
  if (base === '合う' && /(?:友人|友達|友だち|知人|恩師|先生|親友|同僚|同級生|旧友|先輩|後輩|親戚|祖母|祖父|両親)に$/u.test(near.phrase) &&
      /^(?:た(?:時(?!期|間|代|刻)|とき|日(?!程)|翌日|頃|ころ|ので|ところ|ことがあ|ばかり)|て(?:話|挨拶)|たい)/u.test(following)) return '会う';
  if (base === '会う' && /^せ/u.test(following) &&
      /(?:(?:時報|拍子|合図|歩調|テンポ|リズム|音楽|基準|寸法|規格)に|(?:端|縁|目盛り|針|高さ|歩調|声|呼吸|焦点|寸法|長さ)を)$/u.test(near.phrase)) return '合う';
  // 演奏形式や鑑賞の対象がはっきりしているときは「聴く」を優先する。
  // 一般的な「曲を聞く」も正しいため、聞く・聴く同士の置換はしない。
  if (base === '効く' && /(?:歌|交響曲|協奏曲|管弦楽曲|歌曲|舞曲|行進曲|練習曲|室内楽曲|楽曲|民謡|演奏|伴奏|独奏|合奏|独唱|合唱|重奏|音色|歌声|歌唱|響き|ジャズ|クラシック|ロック|メロディー|旋律|コンサート|オペラ|ライブ|楽章|レコード|アルバム|ピアノ|ギター|バイオリン|ヴァイオリン)を$/u.test(near.phrase)) return '聴く';
  if (base === '効く' && /(?:話|音|声|曲|音楽|雷鳴|悲鳴|歓声|放送|ラジオ|説明|講演|意見|感想|知らせ|ニュース|返事|証言)を$/u.test(near.phrase)) return '聞く';
  if (base === '裂く' && /(?:時間|労力|紙幅|紙面|誌面|人員|人手|人材|予算|資金|資源|余力|工数|日数|スペース|ページ|リソース)を$/u.test(near.phrase)) return '割く';
  if (base === '駆ける' &&
      /(?:歯|刃|(?:器|皿|茶碗|茶わん|お椀|鉢|丼|どんぶり|カップ|マグ|グラス|湯飲み|湯呑み|コップ|急須|花瓶|ガラス|瓶|タイル|石|包丁|ナイフ|刃物)の(?:口|縁|ふち|端|角|先|先端|刃|取っ手|底|表面))[がは]$/u.test(near.phrase)) return '欠ける';
  if (base === '直す' &&
      /(?:指|腕|足|手|脚|爪|肩|肘|膝|ひざ|頭|顔|頬|皮膚|背中|体|身体|胸|口元|唇|鼻|耳|腹)の(?:傷|きず)を$/u.test(near.phrase)) return '治す';
  // 「測る」「計る」のどちらも許容される測定には相互の置換を提案しない。
  if (/^(?:図る|諮る)$/u.test(base) && /(?:距離|水深|深さ|長さ|高さ|標高|身長|座高|幅|面積|角度|気温|気圧|湿度|温度|体温|血圧|風速|速度|寸法|直径|半径|厚さ|水位|奥行き)を$/u.test(near.phrase)) return '測る';
  if (base === '図る' && /(?:時間|秒数|分数|日数|タイム|時刻|持ち時間)を$/u.test(near.phrase)) return '計る';
  if (base === '聞く' && /(?:痛|痛み|風邪|かぜ|頭痛|炎症|病気|便秘|不眠|咳|せき|症状|花粉症|肩こり|冷え性|発熱|アレルギー)に$/u.test(near.phrase)) return '効く';
  return;
}

// 否定と組み合わせた「～ずに済む」は名詞の格ではない。近くに居住の文脈があれば保留。
function nonNominalSense(token: Token, text: string) {
  const before = text.slice(Math.max(0, token.start - 32), token.start).split(/[。！？、\s「」]/u).pop() ?? '';
  if (token.baseForm === '負う' && !/責任|負傷|背負|傷|けが|怪我|おんぶ/u.test(before) &&
      /(?:(?:逃げ|逃走|走り去|遠ざか|先を行|飛び去).{0,7}(?:人|車|犬|猫|仲間|泥棒|船|バス|動物|鳥)を|(?:鳥|人|車|選手|犬|船|動き|姿|行方)を(?:目|視線|双眼鏡|カメラ)で)$/u.test(before)) {
    return { preferred: '追' + token.surface.slice(1), argument: before.slice(-10) };
  }
  if (token.baseForm === '住む' && /(?:ずに|なくて|ないで)$/u.test(before) &&
      !/(?:家|賃|宅|寮|町|市|村|部屋|物件|マンション|アパート|引っ越|暮ら|地元)/u.test(before)) {
    return { preferred: '済' + token.surface.slice(1), argument: before.slice(-6) };
  }
  if (token.baseForm === '履く' && /(?:吐き気|気分が悪|気持ちが悪|酔った|乗り物酔い|船酔い|高熱|胃腸炎|腹痛)/u.test(before) &&
      !/(?:靴|足|履物|サンダル|ズボン|服|ソックス|を)/u.test(before)) {
    return { preferred: '吐' + token.surface.slice(1), argument: before.slice(-8) };
  }
  // 動作主が人でも、動物のまねや楽器の音の描写なら「鳴く」が成立する。
  if (token.baseForm === '鳴く' && !/(?:鳥|猫|犬|動物|虫|獣|まね|真似|ように|ものまね|声色|楽器|音色|声真似|物まね)/u.test(before) &&
      /(?:(?:赤ちゃん|赤ん坊|乳児|幼児|子供|子ども|少年|少女|男の子|女の子|先生|両親|父|母|息子|娘|弟|妹|祖父|祖母|選手|友人|観客|私)(?:たち)?[がは](?:声を上げて|声をあげて|大声で|大きな声で|静かに|人目もはばからず|人目をはばからず|しくしく|わんわん|泣きながら|思わず|つい)?|(?:感動|感激|安心|号泣|嗚咽)して|(?:悔しく|悲しく|嬉しく|寂しく|うれしく|つらく)て(?:一晩中|ずっと)?|(?:別れ|感動|悲しみ|再会)の場面で(?:思わず|つい)|涙を流して|抱き合って)$/u.test(before)) {
    return { preferred: '泣' + token.surface.slice(1), argument: before.slice(-8) };
  }
  // 判断や手順の誤りではなく、相手への謝罪を示す動作・発話に限る。
  if (token.baseForm === '誤る' &&
      /(?:(?:頭を下げて|手を合わせて|両手を合わせて|ごめんなさいと|すみませんと|申し訳ないと|申し訳ありませんと|非を認めて|謝罪の言葉を述べて)(?:何度も|何回も|何度となく|深く|丁寧に)?|(?:遅刻|失礼|失言|約束を破った|傷つけた|取り違えた|間違えた)(?:した)?ことを)$/u.test(before)) {
    return { preferred: '謝' + token.surface.slice(1), argument: before.slice(-8) };
  }
  return;
}

// 連体節で目的語が後置されたときや係助詞が格を兼ねたときに限る。
// 「水を取った写真」「撮った記録」のような別の目的語や意味の広い名詞は除く。
function implicitObject(base: string, noun: string): boolean {
  switch (base) {
    case '取る': case '採る': case '捕る': case '執る':
      return /(?:写真|動画|映像|ポートレート|スナップショット)$/u.test(noun);
    case '書く': return /(?:似顔絵|風景画|自画像|水彩画|油絵|肖像画|イラスト|挿絵)$/u.test(noun);
    case '描く': return /(?:氏名|住所|手紙|履歴書|申請書|報告書|郵便番号)$/u.test(noun);
    case '直す': return /(?:風邪|虫歯|病気|骨折|持病|炎症|疾患|けが|怪我|腰痛)$/u.test(noun);
    case '治す': return /(?:誤字|脱字|誤植|故障|機械|自転車|時計|パソコン|不具合)$/u.test(noun);
    case '空ける': case '明ける': return /(?:窓|扉|ドア|雨戸|引き戸|障子|ファスナー|ふた|蓋)$/u.test(noun);
    case '締める': return /(?:窓|扉|ドア|雨戸|引き戸|障子)$/u.test(noun);
    case '閉める': return /(?:ネクタイ|ベルト|靴紐|ボルト|ナット)$/u.test(noun);
    case '乗せる': return /(?:広告|記事|書評|コラム|論文|お知らせ)$/u.test(noun);
    case '載せる': return /(?:乗客|旅客|観光客|同乗者)$/u.test(noun);
    case '測る': case '量る': case '図る': case '計る':
      return /(?:体温|血圧|気温|水温|身長|距離|長さ|比重|湿度|直径|深さ|厚さ)$/u.test(noun);
    case '履く': return /(?:息|本音|弱音|暴言|ため息)$/u.test(noun);
    case '吐く': return /(?:靴|サンダル|靴下|ブーツ|スニーカー|ズボン)$/u.test(noun);
    default: return false;
  }
}

// 漢字の後ろに読みの一部が現れる語でも、活用語尾には触れない。
function inflectionStem(lemma: string): string {
  if (lemma === '押さえる') return '押さ';
  if (lemma === '起こる') return '起こ';
  return lemma.replace(/[ぁ-ゖ]+$/u, '');
}

/** 同じ活用の語に限り、辞書形の共通の送り仮名を除いた部分だけを差し替える。 */
export function* verbArgumentHomophones(tokens: readonly Token[], text: string) {
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (token.pos === '形容詞' || token.pos === '動詞' || token.pos === '接続詞') {
      const usage = predicateEvidence(token, text);
      if (usage) {
        yield { token, ...usage };
        continue;
      }
    }
    if (token.surface === '狩り' && token.pos === '名詞' && next?.surface === 'に' &&
        next.start === token.end && text.slice(token.start, next.end) === '狩りに') {
      const frame = VERB_FRAMES.get('狩る');
      const object = argumentBefore(tokens, i, text);
      const suggestion = frame && object && matchVerbFrame(frame, tokens, i, text, [object.phrase]);
      if (suggestion) yield { token, ...suggestion };
    }
    // 連用形が同音の名詞に変換された場合。後続動詞と目的語をともに要求する。
    if (token.pos === '名詞' && token.reading === 'カキ' && token.surface !== '書き' &&
        token.posDetail1 !== '固有名詞' && next?.pos === '動詞' &&
        next.start === token.end && /^(?:始める|終える|続ける|直す|込む|出す|上げる)$/u.test(next.baseForm) &&
        text.slice(token.start, next.end) === token.surface + next.surface) {
      const object = argumentBefore(tokens, i, text);
      if (object && /(?:文章|作文|手紙|原稿|文字|漢字|題字|小説|論文|日記|記事|詩|短歌|答案|氏名|書類|報告書|台詞|楽譜)を$/u.test(object.phrase)) {
        yield { token, preferred: '書き', argument: object.phrase };
      }
    }
    const fragment = VERB_FRAGMENTS.get(token.surface);
    if (fragment && next?.start === token.end && fragment.continuation.test(text.slice(token.end, token.end + 6)) &&
        text.slice(token.start, next.end) === token.surface + next.surface) {
      const argument = argumentBefore(tokens, i, text);
      if (argument && fragment.argument.test(argument.phrase) && (!fragment.prior ||
          fragment.prior.test(text.slice(Math.max(0, token.start - 32), token.start).split(/[。！？、\s「」]/u).pop() ?? ''))) {
        yield { token, preferred: fragment.preferred, argument: argument.phrase };
        continue;
      }
    }
    // 五段の可能形が「掬／える」のような名詞と動詞に分かれたときにも、
    // 既存の原形索引と格の条件を使い、送り仮名は元の位置に残す。
    if (token.pos === '名詞' && token.posDetail1 !== '固有名詞' && next?.baseForm === 'える' &&
        next.pos === '動詞' && next.start === token.end && token.surface.length === 1 &&
        text.slice(token.start, next.end) === token.surface + next.surface) {
      const lemma = POTENTIAL_BASES.get(token.surface + next.baseForm);
      const frame = lemma && VERB_FRAMES.get(lemma);
      if (frame) {
        const object = argumentBefore(tokens, i, text);
        if (object?.marker === 'を') {
          const suggestion = matchVerbFrame(frame, tokens, i, text, [object.phrase]);
          if (suggestion) yield { token, ...suggestion };
        }
      }
    }
    if (token.pos !== '動詞' || token.posDetail1 === '非自立') continue;
    const potential = token.conjugation === '一段' && !SENSES_BY_LEMMA.has(token.baseForm) &&
      !VERB_FRAMES.has(token.baseForm) ? POTENTIAL_BASES.get(token.baseForm) : undefined;
    // 「降り」は「降る」の連用形でもある。「降りる」「降りた」には適用しない。
    const continuative = token.surface === '降り' && token.baseForm === '降りる' && next?.start === token.end &&
      (ASPECT.test(next.baseForm) || /^(?:ます|ながら|たい|つつ)$/u.test(next.baseForm));
    const base = continuative ? '降る' : potential ?? token.baseForm;
    const senses = SENSES_BY_LEMMA.get(base);
    const frame = VERB_FRAMES.get(base);
    const specialSense = /^(?:住む|履く|鳴く|誤る|負う)$/u.test(token.baseForm);
    if ((!senses && !frame && token.baseForm !== '帰る' && !specialSense) || text.slice(token.start, token.end) !== token.surface) continue;
    // 「取り寄せる」など、直後の別動詞と結び付く複合動詞は対象外。
    if (next?.pos === '動詞' && next.start === token.end && next.posDetail1 === '自立' && !ASPECT.test(next.baseForm) &&
        !(token.conjugationForm === '基本形' && next.surface === 'こ' && text.startsWith('こつ', next.start))) continue;
    if (specialSense) {
      const special = nonNominalSense(token, text);
      if (special) {
        yield { token, ...special };
        continue;
      }
    }
    let near = argumentBefore(tokens, i, text);
    const far = near && (near.marker !== 'を' || base === '指す' || base === '移す') ? argumentBefore(tokens, near.first, text) : undefined;
    const outer = far && far.marker !== 'を' ? argumentBefore(tokens, far.first, text) : undefined;
    const handling = base === '取る' && [near, far, outer].some(arg => arg &&
      /(?:手に|両手で|棚から|机から|袋から|箱から|中から|封筒から|アルバムから)$/u.test(arg.phrase));
    if (handling) continue;
    if (senses && near?.marker !== 'を' && far?.marker !== 'を' && outer?.marker !== 'を') {
      const topic = near && /^(?:は|も|だけ|しか)$/u.test(near.marker)
        ? near.phrase.slice(0, -near.marker.length) : undefined;
      const noun = topic && implicitObject(base, topic) ? topic : modifiedNoun(tokens, i, text);
      if (noun && implicitObject(base, noun)) near = { first: i, phrase: noun + 'を', marker: 'を' };
    }
    // 「写真が取れた」「氷が溶けた」のような自動詞とも取れる形は保留する。
    if (potential && near?.marker !== 'を' && far?.marker !== 'を' && outer?.marker !== 'を' &&
        !(near?.marker === 'に' && /^(?:乗る|載る|上る)$/u.test(base))) continue;
    if (frame) {
      const suggestion = matchVerbFrame(frame, tokens, i, text, [near?.phrase, far?.phrase, outer?.phrase]);
      if (suggestion === null) continue;
      if (suggestion) {
        yield { token, ...suggestion };
        continue;
      }
    }
    if (!near) continue;
    // 「動物が姿を現す」と「将来の姿を表す」を区別する。後者は図や象徴の表現を含む。
    if (base === '表す' && near.phrase.endsWith('姿を') &&
        /(?:の|目指す|あるべき|望ましい|理想的な|象徴する|描いた|将来|未来)姿を$/u.test(text.slice(Math.max(0, token.start - 16), token.start))) continue;
    // 候補や具体例を列挙する「挙げる」では、目的語が料理名でも正用となる。
    if (base === '挙げる' && /(?:候補|好物|例|一つ|ひとつ|名物|好きな食べ物|代表|献立|選択肢|料理)(?:として|に|には|なら)/u
      .test(text.slice(Math.max(0, token.start - 32), token.start).split(/[。！？、\s「」]/u).pop() ?? '')) continue;
    const object = far && /^(?:で|から|に|へ)$/u.test(far.marker) && outer?.marker === 'を' ? outer : far;
    const coupled = coupledSense(base, near, object);
    const governing = object && ((object.marker === 'を' && /^(?:で|から|に|へ)$/u.test(near.marker) &&
      !senses?.some(([, required]) => required.test(near.phrase))) ||
      (near.marker === 'まで' && (token.baseForm === '渇く' ||
        (base === '効く' && object.marker === 'を' && /(?:最後|終わり|終盤|途中)まで$/u.test(near.phrase))))) ? object : near;
    const argument = coupled && object ? object.phrase + near.phrase : governing.phrase;
    const candidates = senses?.filter(([, required]) => required.test(governing.phrase)) ?? [];
    const target = coupled ?? contextualSense(base, governing, text.slice(token.end, token.end + 8)) ??
      (candidates.length === 1 ? candidates[0][0] : undefined);
    // 計器で測る重さには「測る」も使われる。
    if (!target || target === base || (target === '量る' && base === '測る')) continue;
    const originalStem = inflectionStem(base);
    const targetStem = inflectionStem(target);
    if (!token.surface.startsWith(originalStem) || target.slice(targetStem.length) !== base.slice(originalStem.length)) continue;
    yield { token, preferred: targetStem + token.surface.slice(originalStem.length), argument };
  }
}
