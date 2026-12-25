import { Token } from '../../../../shared/src/types';

// 一方向だけ判別できる動詞。格を伴う名詞、または連体修飾される名詞を要求する。
// 「魚を吊る」など文字どおりの動作も成立する場合、別の手掛かりがなければ保留する。
interface VerbFrame {
  // 同じ活用なら先頭の漢字を置換する。異なる場合は同音になる表層だけを列挙する。
  replacement: string | ReadonlyMap<string, string>;
  argument: RegExp;
  // 連体修飾の場合。格を復元して上の制約を再利用するか、より狭い語群に限定する。
  head?: RegExp | 'を' | 'が';
  evidence?: RegExp;
  exclude?: RegExp;
}

const PLANTS = /(?:草木|草花|草|芝生|芝|樹木|植木|苗木|苗|花|葉|芽|枝|木|竹|稲|松|杉|桜|梅|菊|椿|バラ|ひまわり|ヒマワリ|鉢植え|ジャガイモ|球根|野菜|植物|作物)$/u;
const BEGIN_ACTIVITY = /(?:授業|会議|会合|練習|訓練|準備|作業|仕事|勉強|掃除|調査|検討|説明|議論|試合|演奏|運動|事業|工事|開発|学習|研究|実験|講義|販売|営業|受付|配信|暮らし)を$/u;
const CUT_OBJECT = /(?:糸|ロープ|紐|ひも|枝|爪|紙|髪|段ボール|野菜|電源|回線|電話|スイッチ|期限|スタート|縁|関係)を$/u;

// 誤変換された語の一部だけが辞書語になると、原形や品詞は本来の動詞と異なる。
// 後続語の表層と格の両方が確かめられる場合だけ、その一部を修正する。
interface Fragment {
  continuation: RegExp;
  argument: RegExp;
  preferred: string;
}

export const VERB_FRAGMENTS = new Map<string, Fragment>([
  ['懲', { continuation: /^(?:る|っ[てた]|りま|らな|れば)/u, argument: /(?:肩|首筋|背中|腰|首)[がは]$/u, preferred: '凝' }],
  ['厚め', {
    continuation: /^(?:る|て|た|ない|なかっ|ま[すしせ]|れば|よう|ず)/u,
    argument: /(?:資料|記録|情報|証拠|データ|切手|写真|画像|標本|署名|回答|意見|感想|資金|募金|寄付|票|会費|参加者|人材|注目|人気|視線|支持|関心|事例|用例|答案|落ち葉)を$/u, preferred: '集め'
  }],
  ['降', {
    continuation: /^げ(?:る|て|た|ない|なかっ|ま[すしせ]|れば|よう|ず|すぎ|過ぎ)/u,
    argument: /(?:値段|価格|単価|料金|金額|税率|コスト|費用|水温|気温|室温|体温|温度|湿度|水位|血圧|水準|音量|音程|速度|高度|順位|評価|姿勢|頭|腰|声|手|旗|幕|シャッター)を$/u, preferred: '下'
  }],
  ['初めて', { continuation: /^い(?:る|た|ま[すしせ]|ない|れば)/u, argument: BEGIN_ACTIVITY, preferred: '始めて' }],
  ['初め', { continuation: /^な(?:い|かっ|く)/u, argument: BEGIN_ACTIVITY, preferred: '始め' }],
  ['着', { continuation: /^(?:っ[てた]|らな|りま)/u, argument: CUT_OBJECT, preferred: '切' }]
]);

export const VERB_FRAMES = new Map<string, VerbFrame>([
  ['降る', {
    replacement: '振', argument: /(?:手|腕|拳|旗|大漁旗|扇子|うちわ|団扇|ハンカチ|指揮棒|バット|ラケット|ゴルフクラブ|ペンライト|しっぽ|尻尾|サイコロ|首|頭)を$/u,
    head: /(?:旗|指揮棒|うちわ|バット|ラケット|ハンカチ|ペンライト)$/u,
    // 「土手を降る」など、経路や傾斜を表す場所には適用しない。
    exclude: /(?:土手|山手|坂下|上手|下手|船頭|橋頭)を/u
  }],
  ['留める', {
    replacement: '止', argument: /(?:自動車|車両|列車|電車|バス|タクシー|エンジン|モーター|ポンプ|時計|警報|目覚まし|アラーム|装置|機械|扇風機|換気扇|空調|運転|再生|作動|呼吸|出血|水道|電源|流れ)を$/u,
    exclude: /留め具|固定|取り付け|ねじ|ネジ|ボルト|接着|ピンで|金具|ロープ|ひも|紐|ベルト|手首|記憶|心に|胸に|記録に|印象|記念|係留|保管|拘束|留置|待機|範囲内/u
  }],
  ['写す', {
    replacement: '映', argument: /(?:映像|字幕|映画|動画|ニュース|スライド|テロップ|中継|スクリーン|番組|録画|アニメーション)を$/u,
    exclude: /カメラ|写真|レンズ|撮影|三脚|ノート|用紙|紙に|手帳|書き写|模写|コピー|複写|複製|ダビング|筆記|手書き|書き取|鉛筆|ペンで|文字で|文字に|書き起こ/u
  }],
  ['上る', {
    replacement: '登', argument: /(?:雪山|岩山|高山|山頂|稜線|岩壁|断崖|崖|絶壁|峰|岩峰|火山|山脈|頂上|裏山|山岳)[にをへ]$/u,
    // 明確な登攀の対象に限る。高度の変化、乗り物や経路の上りは別の意味になる。
    exclude: /上空|気流|雲|煙|太陽|月が|日が|朝日|夕日|飛行|航空機|気球|ヘリ|ロープウェイ|ケーブルカー|エレベーター|リフト|電車|登山鉄道|自動車|自転車|バスで|車で|道を|坂を|階段|話題|候補|数に|達する/u
  }],
  ['賭ける', {
    replacement: '掛', argument: /(?:錠|鍵|眼鏡|めがね|メガネ|サングラス|上着|コート|ジャケット|背広|帽子|衣類|スーツ|カーテン|電話|アイロン|掃除機)を$/u,
    exclude: /賭博|賭け事|勝負|勝敗|競馬|ポーカー|賭け金|賞品|ゲーム|勝ち負け|負けたら/u
  }],
  ['初める', { replacement: '始', argument: BEGIN_ACTIVITY }],
  ['空ける', { replacement: '開', argument: /(?:窓|扉|ドア|障子|雨戸|引き戸|襖|シャッター|門扉|ふた|蓋|チャック|ファスナー)を$/u }],
  ['穿く', { replacement: '履', argument: /(?:靴|くつ|スニーカー|上履き|下駄|ブーツ|サンダル|シューズ|パンプス|スリッパ|長靴|草履|ローファー|ハイヒール)を$/u }],
  ['差す', { replacement: '指', argument: /(?:行き先|目的地|現在地|場所|方角|方向|東|西|南|北|正面|時刻|時点|位置|人物|対象|意味|言葉|用語)を$/u }],
  ['成る', { replacement: '鳴', argument: /(?:笛|ベル|電話|チャイム|警報|警報器|アラーム|サイレン|鐘|太鼓|鈴|呼び出し音|着信音|雷|目覚まし時計|ブザー|クラクション)が$/u }],
  ['着る', {
    replacement: new Map([['着る', '切る'], ['着れ', '切れ']]), argument: CUT_OBJECT,
    exclude: /衣装|衣服|衣類|ドレス|仮装|身にまと/u
  }],
  ['遭う', {
    replacement: '会', argument: /(?:友人|親友|知人|友達|同僚|旧友|同級生|同窓生|同期|先輩|恩師|恋人|家族|親族|両親|祖父母|いとこ|親戚|文通相手|職員|担当者)(?:たち)?[にと]$/u,
    exclude: /偶然|ばったり|出くわ|不意|思いがけ|不幸|災難/u
  }],
  ['明ける', { replacement: '開', argument: /(?:窓|扉|戸|障子|ふすま|ドア|蓋|ふた|栓|封筒|封|傘|シャッター|カーテン|引き出し|鍵|錠|南京錠|ファスナー|チャック)を$/u }],
  ['飢える', {
    replacement: '植', argument: /(?:木|苗|竹|桜|松|杉|梅|稲|花|芝|球根|野菜|植物|果樹|草|種芋|イモ|いも|トマト|レタス|ネギ|バラ|チューリップ)を$/u,
    head: PLANTS, exclude: /(?:水|光|栄養|食料|愛|日光|刺激|知識)に/u
  }],
  ['興す', { replacement: '起こ', argument: /(?:赤ん坊|赤ちゃん|幼児|子供|子ども|息子|娘|父|母|弟|妹|兄|姉|祖父|祖母|両親|家族|友人|運転手|乗客|寝坊助|上体|事故|事件|騒ぎ|騒動|火災|奇跡)(?:全員|たち)?を$/u }],
  ['織る', {
    replacement: '折', argument: /(?:折り紙|折紙|用紙|便箋|手紙|チラシ|パンフレット|新聞紙|紙幣|鶴|折り鶴|枝|骨|指|腕|骨盤|芯|箸|チョコ|チョコレート)を$/u,
    exclude: /織機|織物|機織|糸で|模様|図柄|絹で/u
  }],
  ['勝つ', {
    replacement: new Map([['勝っ', '刈っ']]), argument: /(?:芝|芝生|稲|麦|草|牧草|雑草|毛|髪|葦|ススキ)を$/u,
    head: /(?:芝|芝生|稲|草|麦|牧草|雑草)$/u
  }],
  ['切る', {
    replacement: new Map([['切る', '着る'], ['切れ', '着れ']]),
    argument: /(?:制服|礼服|和服|着物|振袖|振り袖|ドレス|衣装|白衣|上着|浴衣|コート|シャツ|セーター|ジャケット|スーツ|ブラウス)を$/u,
    head: 'を', evidence: /(?:の[上下]に|重ねて|肌に直接|寒い|防寒|外出|式典|成人式|卒業式|入学式|結婚式|披露宴|正装|冠婚葬祭|更衣室)/u,
    exclude: /はさみ|ハサミ|鋏|刃|丈|サイズ直し|寸法|断裁|裁断|リメイク|生地|布地|ぼろ|古着|短く/u
  }],
  ['組む', { replacement: '汲', argument: /(?:水|お湯|湯|海水|温泉|井戸水|地下水|雨水|清水|汚水)を$/u }],
  ['肥える', { replacement: '越', argument: /(?:峠|山|山脈|国境|県境|境界|境界線|川|河|海|海峡|湖|冬|年|塀|壁|柵|フェンス|垣根|障害物)を$/u }],
  ['裂く', { replacement: '咲', argument: /(?:花|桜|梅|菊|椿|牡丹|蘭|水仙|スイセン|朝顔|アサガオ|あさがお|向日葵|月下美人|紫陽花|アジサイ|あじさい|ひまわり|ヒマワリ|バラ|チューリップ|コスモス|ツツジ|ユリ|タンポポ)[がは]$/u, head: 'が' }],
  ['覚める', {
    replacement: '冷', argument: /(?:(?:湯|茶|コーヒー|珈琲|スープ|汁|料理|おかず|弁当|ご飯|ごはん|パン|ケーキ|煮物|生地|牛乳|ミルク|揚げ物|鍋|麺|熱)[がは]|温度まで)$/u,
    head: 'が', exclude: /夢から|眠りから|酔い|目が|催眠/u
  }],
  ['済む', {
    replacement: '住', argument: /(?:集落|町|街|村|市内|郊外|住宅|アパート|マンション|団地|別荘|実家|寮|部屋|一軒家|長屋|山奥|田舎|島|海外|外国|地元|丘|山|高台)に$/u,
    head: /(?:家|町|街|村|住宅|アパート|マンション|団地|別荘|寮|部屋|一軒家|長屋|島|地域)$/u,
    exclude: /(?:ずに|なくて|ないで|だけで|安く|無事に|で無事|家賃|費用|支払い|手続き)/u
  }],
  ['積む', {
    replacement: '摘', argument: /(?:草|花|芽|茶葉|山菜|野草|ヨモギ|よもぎ|いちご|イチゴ|苺|ハーブ|果実|果物|ブルーベリー|ミント|スミレ|タンポポ)を$/u,
    evidence: /畑|花壇|野原|庭|公園|道端|土手|草原|菜園|農園|指先|素手|手で|かご|籠/u,
    exclude: /貨物|荷台|出荷|運搬|車|船|台車|トラック|山積み|山ほど|箱に|段ボール/u
  }],
  ['吐く', { replacement: '履', argument: /(?:靴|くつ|靴下|くつ下|足袋|ソックス|ブーツ|スリッパ|下駄|草履|サンダル|シューズ)を$/u, head: 'を', exclude: /誤飲|飲み込|胃|吐き気/u }],
  ['彫る', { replacement: '掘', argument: /(?:井戸|坑道|溝|穴|トンネル|運河|水路|堀|地面|土|根菜|大根|ジャガイモ|じゃがいも|芋|イモ|いも|タケノコ|筍|鉱石|石炭)を$/u, exclude: /彫刻|木彫|版画|彫り|のみで|ノミで|絵柄|模様/u }],
  ['剥く', { replacement: '向', argument: /(?:こちら|あちら|そちら|こっち|そっち|あっち|方向|正面|後方|背後|右|左|東|西|南|北|横|下|上|前|後ろ|反対側|向こう)を$/u, exclude: /皮|殻|実を|みかん|ミカン|リンゴ|りんご|果物|外側/u }],
  ['妬く', { replacement: '焼', argument: /(?:パン|ケーキ|クッキー|ビスケット|菓子|ピザ|餅|もち|肉|魚|野菜|卵|玉子|ステーキ|鶏|サンマ|サケ|鮭|鯛|鯖|アジ|芋|いも|トースト|陶器|茶碗|皿|壺|レンガ|炭)を$/u }],
  ['湧く', {
    replacement: '沸', argument: /(?:(?:水|湯)[がは]|温度で)$/u,
    evidence: /やかん|ヤカン|薬缶|ポット|ケトル|鍋|なべ|風呂|浴槽|沸点|加熱|火に|度[よで]|ぐらぐら|グラグラ|温度で/u,
    exclude: /温泉|源泉|地中|岩|湧き|井戸|泉|地面|地底|地下|湯元/u
  }],
  ['充てる', { replacement: '当', argument: /(?:掌|手のひら|聴診器|懐中電灯|光|日光|焦点|スポットライト|ライト|湿布|包帯|アイロン|定規|扇風機|風|クイズ|答え|正解|名前|順位|犯人)を$/u }],
  ['傷む', { replacement: '痛', argument: /(?:歯|歯茎|頭|頭部|肩|首|喉|のど|膝|ひざ|腰|背中|胸|お腹|腹|胃|指|指先|手首|足首|足|腕|関節|傷口|患部|心)[がは]$/u, exclude: /摩耗|軟骨|入れ歯|義歯|人工|部品|人形|模型|歯車|椅子|いす|机|家具|靴|テーブル/u }],
  ['煎る', {
    replacement: new Map([['煎れ', '入れ'], ['煎', '入']]),
    argument: /(?:(?:箱|袋|戸棚|ポケット|財布|かばん|鞄|引き出し|バッグ|冷蔵庫|冷凍庫|洗濯機|ロッカー|金庫|リュック|ケース|封筒)に|(?:鍵|洗剤|書類|衣類|切符|硬貨|現金|用紙|カード|荷物)を)$/u,
    exclude: /茶葉|珈琲|コーヒー|緑茶|紅茶|煎茶|お茶/u
  }],
  ['負う', { replacement: '追', argument: /(?:足取り|行方|動き|進路|足跡|背中|背影|逃走車|逃亡者|犯人|容疑者|獲物|ボール|球|選手|ランナー|先頭|ライバル|トップ)を$/u, exclude: /責任|負傷|背負|けが|怪我|傷を/u }],
  ['推す', { replacement: '押', argument: /(?:(?:ボタン|スイッチ|ブザー|呼び鈴|印鑑|判子|はんこ|スタンプ|台車|乳母車|車椅子|背もたれ|ドア|扉|手押し車)を|(?:向こう側|手前|奥|前方)へ)$/u }],
  ['帰す', { replacement: '返', argument: /(?:本|書籍|図書|雑誌|絵本|傘|かさ|鍵|かぎ|カード|かばん|財布|自転車|借金|奨学金|ローン|代金|お金|現金|釣り銭|借り物|資料|制服|レンタカー|恩|返事)を$/u }],
  ['変える', {
    replacement: new Map([['変える', '帰る'], ['変えれ', '帰れ']]),
    argument: /(?:実家|故郷|ふるさと|生家|自宅|家|我が家|郷里|巣|繁殖地|祖国|母国)[へに]$/u,
    evidence: /(?:故郷|郷里|祖国|母国|実家|終電|始発|電車|最終便|徒歩|夜行|盆|正月|渡り鳥|仕事を終え|学校から|会社から|家路)/u,
    exclude: /を|予定|計画|宛先|目的地|行き先|場所|変更|設定|送り先/u
  }],
  ['課す', { replacement: '貸', argument: /(?:消しゴム|鉛筆|ペン|傘|自転車|バイク|車|部屋|家|住宅|離れ|土地|現金|お金|資金|教科書|辞書)を$/u, head: /(?:傘|自転車|バイク|車|部屋|住宅|土地|文具|辞書)$/u }],
  ['涸れる', { replacement: '枯', argument: /(?:木|苗|桜|草|稲|花|芝|草木|鉢植え|葉|枝|植物|作物|松|杉)[がは]$/u, head: PLANTS }],
  ['障る', { replacement: '触', argument: /(?:(?:手|素手|指|指先|手袋)で|(?:展示品|作品|製品|商品|美術品|背中|肩|腕|頭|頬|機械|スイッチ|画面|ドアノブ|電線|鉄板)に)$/u, exclude: /気に|体に|身体に|癇に|かんに|耳に|健康に|神経に|仕事に/u }],
  ['勧める', { replacement: '進', argument: /(?:議事|審議|工程|歩み|歩|駒|時計|針)を$/u, exclude: /推奨|おすすめ|勉強|学生に|友人に|医師|患者/u }],
  ['攻める', { replacement: '責', argument: /(?:自分|自分自身|自身|失敗|落ち度|不注意|過失|過ち|責任|不始末|ミス|怠慢)を$/u }],
  ['絶える', { replacement: '耐', argument: /(?:重さ|重み|荷重|負荷|風圧|圧力|高温|低温|衝撃|振動|地震|災害|台風|強風|暑さ|寒さ|冷え込み|猛暑|寒波|苦しみ|苦痛|痛み|空腹|飢え|訓練|試練|困難|孤独|屈辱|逆境)に$/u }],
  ['浸かる', {
    replacement: new Map([['浸かっ', '使っ']]),
    argument: /(?:(?:箱|紙|資源|道具|工具|お金|時間|費用|予算|絵の具|材料|資材)を|(?:代|費|費用)に)$/u,
    head: /(?:はさみ|ハサミ|鋏|万年筆|ペン|鉛筆|道具|工具|器具|包丁|辞書|本|機材)$/u,
    exclude: /水|川|海|雨|風呂|温泉|プール|泥|湯|液|油|塩|たれ|汁/u
  }],
  ['吊る', {
    replacement: '釣', argument: /(?:魚|アジ|鯵|サバ|鯖|イワシ|鰯|ヤマメ|ヤマベ|イワナ|岩魚|鱒|マス|鮎|アユ|フナ|鮒|タイ|鯛|イカ|タコ|カサゴ|ニジマス|鯉|コイ|バス|大物)を$/u,
    evidence: /川|渓流|海|岸壁|堤防|漁港|湖|池|沖|船|橋|浜|波止場|餌|ルアー|釣り|竿|仕掛け/u,
    exclude: /干物|干す|干し|ロープ|天井|軒下|吊り|飾|鉤|フック|計量|水揚げ|クレーン/u
  }],
  ['突く', { replacement: '着', argument: /(?:目的地|空港|停留所|バス停|駅|終点|港|自宅|会場|山頂|現地|実家|山小屋|学校|ホテル|宿|旅館|会社|職場|病院|ゴール)に$/u }],
  ['寝る', { replacement: new Map([['寝る', '練る'], ['寝れ', '練れ']]), argument: /(?:生地|粘土|すり身|練り物|練り粉|小麦粉|白玉粉|あん|餡|そば粉|うどん|構想|計画|作戦|対策|案|戦略)を$/u }],
  ['引く', { replacement: '弾', argument: /(?:ピアノ|鍵盤|ギター|ベースギター|三味線|バイオリン|ヴァイオリン|チェロ|ビオラ|ヴィオラ|ウクレレ|マンドリン|ハープ|琴|箏|オルガン|楽器|弦楽器|協奏曲|練習曲)を$/u, exclude: /移動|運搬|台車|ロープ|引っ越|リヤカー|手前に|床を|重い|運ぶ/u }],
  ['振る', { replacement: '降', argument: /(?:雨|雪|あられ|霰|ひょう|雹|みぞれ|霙|火山灰|粉雪|吹雪|花びら|落ち葉)[がは]$/u }]
]);

// 過去・継続・形式名詞を挟む連体修飾も、表層が連続している場合に限る。
function modifiedNoun(tokens: readonly Token[], index: number, text: string): string | undefined {
  const verb = tokens[index];
  let i = index + 1;
  let end = verb.end;
  if (verb.conjugationForm !== '基本形' && !/^(?:た|だ|て|で)$/u.test(tokens[i]?.surface)) return;
  while (i < tokens.length && i - index <= 6 && tokens[i].start === end) {
    const t = tokens[i];
    if (t.pos === '名詞' && !/^(?:はず|ばかり)$/u.test(t.surface)) {
      if (t.posDetail1 === '固有名詞') return;
      const prefix = text.slice(verb.end, t.start);
      if (!/^(?:[てで]い(?:た|る)|[ただ])?(?:(?:はず|ばかり)の)?$/u.test(prefix)) return;
      let noun = t.surface;
      while (i + 1 < tokens.length && tokens[i + 1].pos === '名詞' && tokens[i + 1].start === tokens[i].end &&
             tokens[i + 1].end - t.start <= 12) noun += tokens[++i].surface;
      if (text.slice(t.start, tokens[i].end) === noun) return noun;
      return;
    }
    if (!/^(?:た|だ|て|で|い|いる|ばかり|はず|の)$/u.test(t.surface)) return;
    end = t.end;
    i++;
  }
  return;
}

export function matchVerbFrame(frame: VerbFrame, tokens: readonly Token[], index: number, text: string,
  phrases: readonly (string | undefined)[]) {
  const token = tokens[index];
  const preferred = typeof frame.replacement === 'string'
    ? frame.replacement + token.surface.slice(1)
    : frame.replacement.get(token.surface);
  if (!preferred || !token.surface.startsWith(token.baseForm[0])) return;
  if (token.baseForm === '煎る' && !/^れ(?:る|た|て|ま|な|ず)/u.test(text.slice(token.start + 1, token.end + 2))) return;
  let argument = phrases.find(phrase => phrase && frame.argument.test(phrase));
  if (!argument && frame.head && !phrases.some(phrase => phrase?.endsWith('を'))) {
    const noun = modifiedNoun(tokens, index, text);
    if (noun && (typeof frame.head === 'string' ? frame.argument.test(noun + frame.head) : frame.head.test(noun))) argument = noun;
  }
  if (!argument) return;
  if (frame.evidence || frame.exclude) {
    const before = text.slice(Math.max(0, token.start - 32), token.start).split(/[。！？、\s「」]/u).pop() ?? '';
    const after = text.slice(token.end, token.end + 16).split(/[。！？、\s「」]/u)[0];
    const context = before + token.surface + after;
    // null は同じ候補を格だけで再提案してはいけない場合。undefined は該当する格がない場合。
    if ((frame.evidence && !frame.evidence.test(context)) || frame.exclude?.test(context)) return null;
  }
  return { preferred, argument };
}
