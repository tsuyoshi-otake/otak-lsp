// 名詞句の末尾と述語の組。異なる格を取り得る場合は対象や相手を絞り込む。
// 「で」だけでは道具・場所・理由を区別できないので、動詞のみでは判定しない。
interface ArgumentFrame {
  noun: RegExp;
  verb: RegExp;
  wrong: RegExp;
}

const DIRECT_OBJECTS: readonly ArgumentFrame[] = [
  { noun: /(?:新聞|朝刊|夕刊|雑誌|切符|乗車券|入場券|弁当|飲み物|土産|日用品|食材|野菜|果物|パン|牛乳|卵|薬|切手)$/u,
    verb: /^(?:買う|買い求める|購入|買い足す)$/u, wrong: /^[にへ]$/u },
  { noun: /(?:紐|ひも|リボン|ロープ|帯|ネクタイ|靴紐|結び目)$/u,
    verb: /^(?:結ぶ|結び直す|解く|ほどく|締め直す)$/u, wrong: /^へ$/u },
  { noun: /(?:枝|毛先|髪|髪の毛|前髪|爪|長さ|切り口|端|縁)$/u,
    verb: /^(?:切りそろえる|切り揃える|切り詰める|整える)$/u, wrong: /^[にへ]$/u },
  { noun: /(?:見出し|表題|題名|字幕|校正刷り|記載内容|記事|要綱|規程|規則|計画案|原稿|資料|答案|解答|設問)$/u,
    verb: /^(?:見直す|読み直す|見返す|再検討|推敲)$/u, wrong: /^[にへで]$/u },
  { noun: /(?:数|数量|人数|個数|金額|日付|温度|気温|時刻|時間|濃度|高さ|長さ|重さ|深さ|位置|状態|有無|真偽|結果|状況|行き先|残高)$/u,
    verb: /^(?:確かめる|確認|数える|調べる|計測|測定|記録)$/u, wrong: /^[にへ]$/u },
  { noun: /(?:草花|木々|植物|動物|昆虫|野鳥|星空|雲|空|細胞|微生物|結晶|生態|動き|成長|経過|様子|変化)$/u,
    verb: /^(?:観察|観測|記録|撮影|眺める)$/u, wrong: /^[へ]$/u },
  { noun: /(?:うろこ|鱗|さび|錆|汚れ|ほこり|埃|不純物|異物|欠片|がれき|雑草|水分|余分|障害物|小骨|種|皮)$/u,
    verb: /^(?:取り除く|取り去る|取り外す|落とす|除去|拭き取る)$/u, wrong: /^[にへ]$/u },
  { noun: /(?:希望|意見|回答|要望|提案|質問|集計結果|情報|感想|意向|調査結果|アンケート)$/u,
    verb: /^(?:取りまとめる|取り纏める|まとめる|集計|整理|集める)$/u, wrong: /^[にへ]$/u },
  { noun: /(?:ガラス|窓|鏡|机|テーブル|床|食器|皿|棚|画面|レンズ|手|汗|水滴|汚れ|表面)$/u,
    verb: /^(?:拭く|拭き取る|拭き上げる|磨く|乾かす)$/u, wrong: /^[にへ]$/u },
  { noun: /(?:鍵|荷物|小包|傘|かばん|鞄|財布|携帯電話|手荷物|落とし物|忘れ物|貴重品|書類|原本|図書|本|冊子|器材|機材|道具|備品|カード|身分証|免許証)$/u,
    verb: /^(?:返却|返す|預ける|預かる|受け取る|保管|回収|引き渡す|返送)$/u, wrong: /^[にへで]$/u }
];
const DESTINATION = /(?:学校|大学|高校|学院|学園|教室|塾|予備校|保育園|幼稚園|病院|診療所|医院|クリニック|職場|勤務地|工場|研究所|図書館|体育館|稽古場|道場|ジム|スクール|工房|専門校|養成所|音楽院|施設|喫茶店)$/u;
const GROUP = /(?:集団|隊|団|組|会|委員会|協会|組合|部|クラブ|チーム|グループ|一行|仲間|輪|列|活動|議論|訓練|練習|プロジェクト|事業)$/u;
const CONSULTANT = /(?:コーチ|指導者|顧問|相談員|弁護士|税理士|医師|主治医|専門家|担任|先生|担当者|上司|監督|友人|先輩|後輩|同僚|家族|両親|父|母|さん)$/u;
const RECEIVER = /(?:親戚|親族|家族|知人|親友|同僚|先生|教授|コーチ|先輩|後輩|職員|隊員|係員|全員|各員|皆様|学生|生徒|児童|来賓|観客|聴衆|選手|演者|奏者|出演者|参加者|指導者|講演者|読者|相手|取引先|友人|お客様|会員|担当者|窓口|受付|係|宛先|事務局|委員会|委員|家|社|会社|学校|本部|部署|警察|役所|施設|管理人|番人|管理者|上司|部長|祖父母|兄弟|両親|兄|姉|弟|妹|父|母|さん|君|氏)$/u;
const INSTRUMENT = /(?:やすり|ヤスリ|鑢|ブラシ|布|雑巾|タオル|研磨剤|スポンジ|紙|たわし|ヘラ|機械|洗剤|器具|道具)$/u;
const SITE = /(?:庭|砂場|校庭|公園|広場|グラウンド|坂道|競技場|会場|教室|部屋|図書館|体育館|講堂|運動場|道場|観測所|測候所|研究所|試験場|実験室|工房|畑|農園|温室|果樹園|農場|花壇|牧場|会議室|工場|作業場|工事現場|施設|河原|河川敷|広間|ホール|体育室|舞台|スタジオ|劇場|敷地|港|海岸|空き地|山頂|屋上|店|市場)$/u;
const PLANTING = /(?:畑|農園|温室|花壇|鉢|庭|田|苗床|プランター|土|地面)$/u;
const RELOCATION_ITEM = /(?:荷物|家具|机|椅子|鉢|植木|鉢植え|棚|箱|器材|資料|機材|備品|車両|書類|荷台|容器|植物|水槽)$/u;
const RELOCATION_GOAL = /(?:内|外|隣|部屋|室|倉庫|庭|棚|場所|車庫|倉|階|玄関|事務所|会場|建物|屋上)$/u;

export interface CaseFrame {
  head: string;
  marker: string;
  extra?: string;
  verb: string;
  argument: string;
  argumentMarker?: string;
}

export interface CaseChoice {
  replacement: string;
  reason: string;
}

function doubleObject({ head, verb, argument }: CaseFrame): CaseChoice | undefined {
  if (RECEIVER.test(head)) {
    if (/^(?:受け取る|受取る|受けとる|受領|借りる|譲り受ける|預かる|受ける|もらう|教わる)$/u.test(verb)) {
      return { replacement: 'から', reason: '品物や情報を受け取る相手は「から」で示します。' };
    }
    if (/^(?:送る|贈る|届ける|渡す|渡しに行く|手渡す|配る|配布|提出|報告|連絡|通知|伝える|知らせる|尋ねる|求める|預ける|託す|依頼|頼む|返却|返す|教える|差し出す)$/u.test(verb) ||
        (/(?:電話|声|言葉)$/u.test(argument) && /^(?:かける|掛ける)$/u.test(verb))) {
      return { replacement: 'に', reason: '届け先や依頼の相手は「に」で示し、対象の「を」と区別します。' };
    }
    if (verb === 'する' && /(?:食事|昼食|夕食|会食|打合せ|打ち合わせ|相談|会話|協議|練習|旅行|散歩|約束|契約)$/u.test(argument)) {
      return { replacement: 'と', reason: '一緒に行動する相手は「と」で示します。' };
    }
  }
  if (INSTRUMENT.test(head) && /^(?:磨く|洗う|拭く|こする|削る|清掃|研磨|整える)$/u.test(verb)) {
    return { replacement: 'で', reason: '作業に使う道具や材料は「で」で示します。' };
  }
  if (PLANTING.test(head) && /(?:種|種子|苗|球根|苗木|花|肥料|水)$/u.test(argument) &&
      /^(?:まく|播く|蒔く|植える|植え付ける|植えつける|やる|与える)$/u.test(verb)) {
    return { replacement: 'に', reason: '種をまいたり苗を植えたりする先は「に」で示します。' };
  }
  if (SITE.test(head) && (/^(?:作る|つくる|造る|育てる|栽培|鍛える|測る|計る|測定|記録|観察|観測|開く|開催|練習|行う|実施|研究|調べる|調査|撮る|撮影|採集)$/u.test(verb) ||
      (verb === 'する' && /(?:練習|運動|準備|作業|実験|調査|観測|発表|演奏|発表会|演技|試合|体操|会議|稽古|勉強)$/u.test(argument)))) {
    return { replacement: 'で', reason: '作業や活動を行う場所は「で」で示します。' };
  }
  return undefined;
}

export function expectedCase(frame: CaseFrame): CaseChoice | undefined {
  const { head, marker, extra, verb, argument, argumentMarker } = frame;
  if (argumentMarker === 'を') {
    if (marker !== 'を' && !extra) return undefined;
    return doubleObject(frame);
  }
  if (argumentMarker) {
    if (argumentMarker === 'へ' && (marker === 'へ' || extra) && RELOCATION_GOAL.test(argument) &&
        RELOCATION_ITEM.test(head) && /^(?:移す|動かす|運ぶ|移動|移転|移送)$/u.test(verb)) {
      return { replacement: 'を', reason: '移動させる物は「を」で示し、移動先の「へ」と区別します。' };
    }
    return undefined;
  }
  if ((marker === 'を' || extra) && ((verb === '通う' && DESTINATION.test(head)) ||
      (/^(?:加わる|参加|加入|入会|所属|出席|合流)$/u.test(verb) && GROUP.test(head)))) {
    return { replacement: 'に', reason: '通う先や参加する集団は「に」で示します。' };
  }
  if ((marker === 'で' || extra) && CONSULTANT.test(head) && !/(?:家族|両親|全員|一同|同士|複数|たち|達)$/u.test(head) &&
      /^(?:相談|協議|打ち合わせ|話し合う)$/u.test(verb)) {
    return { replacement: 'と', reason: '話し合う相手を示す意味なら「と」を使います。' };
  }
  if (DIRECT_OBJECTS.some(pair => pair.verb.test(verb) && pair.noun.test(head) && (extra || pair.wrong.test(marker)))) {
    return { replacement: 'を', reason: '動作の直接の対象は「を」で示します。' };
  }
  return undefined;
}
