import { Token } from '../../../../shared/src/types';
import { IDIOM_ALTERNATIVES, IDIOM_SCENES } from './idiomCollocations';
import { contextAround, IDIOM_SLOT_HEADWORDS } from './idiomSlotUsage';
import { IdiomSense } from './idiomSenses';

interface Form {
  phrase: string;
  stem: string;
  ending: RegExp;
}

interface Entry extends Form {
  senses: IdiomSense[];
  explicit: boolean;
  // 「目の色を変える」では「目の色を」までを残し、動詞は活用語尾より前を調べる。
  anchor: string;
  predicate: string;
}

interface Hit {
  phrase: string;
  replacement: string;
  end: number;
}

const HAN = /[一-龠々]/u;
const KANA = /^[ぁ-ゖ]+$/u;
const CHARS = /^[一-龠々ぁ-ゖァ-ヶー]+$/u;
const CASE = /[をがにのもでへは]/u;
const NAME = /固有名詞|人名|組織/u;
const NUMBER = /^[一二三四五六七八九十百千万億〇零]+$/u;
const ORDINARY = /^(?:後輩|後任|後継|部下|仲間|先輩|相手|後継者|右手|左手|本心|人手|本日|背中|主役|本人|相棒|部長|後方|身分|本人|役割|上司|家族|知人|前任|将来|立場|経緯|結果|全員|運動|活動|本線|左右|前後)$/u;
const NEGATIVE = /例えば|という語|という単語|意図的に|もじって|もじった|もじり|言葉遊び|ことば遊び|駄洒落|しゃれで|パロディ|字義通り|直訳|単語帳|誤字の例|仮名遣い|表記例|商標|登録名|固有名詞|法人名|製品名|文字列|テストケース|を入力|入力欄|スペースキー|読み方|引用文|出題|問題文|(?:例文|誤用例|見本|例示)(?:では|として|にある|の中)/u;
const FREQUENT_VERB = /^(?:し|入れ|出|取|上げ|下げ|かけ|掛け|変え|増や|示|集め|言|持|使|待|立て|聞|切|送|食べ|閉じ|見|書|つけ|付け|出し|無く|振|着|受け|な|覚え|働|積|伸ば|運|決め|進め|入|守|戻|送|作|入れ替え)$/u;
const SIMPLE_NOUN = /^(?:人|者|子|親|金|時|物|品|事|声|音|名|方|先|上|下|前|後|中|用|味|案|話|言|目|手|足|耳|口|声|心|色|皆|誰|頭|字|家|学校|先生|会社|電車|写真|作品|荷物|書類|料理|文書|時間|大人|機会|生徒|学生|家族|現場|仕事|車|会場|路地|方向|理由|事情|意見|指摘|意思|権利|問題|内容|結果|発表|候補|代表|相手|本人|資料|責任|気分|予定|業務|作業|指導|委員|必要|最初|全部|全員|風景|土地|面積|意向|場所|説明|質問|検査|確認|不足|思い|仕組み|台所|車両|番号|食事|希望|記録|財産|要望|行動|姿勢|様子|不満|情報|安全|承認|位置|本体|本人|姿勢|挨拶|制度|案件|作成|提案|思考)$/u;

// 部分の種類だけを定義する。同じ組であっても動詞や文脈が割れる場合は採用しない。
const WORD_DOMAINS = [
  '目耳口舌顎眉額頬顔鼻唇歯首頭喉脇手腕肘指掌肩腰足脚膝腹胸背尻爪骨肌髪肝胆腸脳心身肢胴筋',
  '水湯油汗血涙息唾酒汁液泡氷霧雲雨風雪露火煙',
  '火水風土空気霧雲雨煙雪雷波光闇影音声色味香',
  '赤青白黒黄緑橙紫茶金銀灰紅紺桃',
  '東西南北上下左右前後奥縦横内外表裏逆正斜深浅高低遠近大小太細長短端中先末間側方角面進退',
  '一二三四五六七八九十百千万億半両数幾全多少',
  '朝昼夕夜晩時月日年春夏秋冬今日明後先間刻分秒頃',
  '声音色味気香息力心熱意感知恵思情運身名勢胆魂命運夢望霊光影景形顔理手足合',
  '舟船橋梯道車輪馬航灯車竿楫波岸港水',
  '台棒柱箱袋壺皿札器紙符板石玉粒筒鍵釘杖刃刀刃矢糸紐針布紋印蓋幕',
  '犬猫狐狸猿馬鹿象虎龍竜兎魚鯛鯉鷹鳩鶴鴨鶏鴉鳥蛇犬狗狼牛羊虫',
  '人者男女性主客王神鬼仏僧頭首親子母父姉兄弟妹友夫敵役席',
  '道方向路先筋頭首目耳手足口元端間',
  '文句言声音話語節詞字札句符詩音楽曲意見',
  '起立舞躍跳踊走踏歩進退巡転回周行',
  '閉塞封鍵開解固締縛',
  '長短深浅高低太細大小強弱軽重左右上下内外広狭明暗濃薄多少厚薄遠近早遅新旧',
  '穴口窓戸扉門溝道通隙間橋路線川岸海山里土瀬壁',
  '心気身念思知考運意信望感想記憶録情声音夢願熱星光香美',
  '枝花草種根芽木土地岩石布紙糸竹筋棒板柱材',
  '器台机棚床場所席座位位置隅柱箱袋札皿印粒',
  '始発起転回終了進退入出立歩座寝食飲動静走飛歩止',
];
const RELATED = new Map<string, Set<string>>();
for (const domain of WORD_DOMAINS) {
  for (const word of domain) {
    const set = RELATED.get(word) ?? new Set<string>();
    for (const synonym of domain) set.add(synonym);
    RELATED.set(word, set);
  }
}

const BODY = /^[目耳口舌顎眉額頬顔鼻唇歯首頭喉脇手腕肘指掌肩腰足脚膝腹胸背尻爪骨肌髪肝胆腸脳心身]$/u;
const SENSORY = /^(?:疑|細め|澄ま|澄ませ|そばだて|見張|傾け|凝ら|配|奪われ|光らせ|向け|引き締め|白黒させ|真っ赤に|丸く|呑|巻|貸|すくめ|弾ませ|躍らせ|膨らませ|踊らせ)$/u;
const VALID_PAIRS = /^(?:首を左右に振|首を上下に振|首を前に振|首を後ろに振|目の前を|声の色を|口の中|胸の中|手の中|手の上|話の中|顔の色を変え|目の向きを変え|口の形を変え|目の形を変え|髪の色を変え|声の調子|目を大きく|目を赤く|目を青く|目を白く|目を黒く|満面に|お湯を|腕を高く|話を聞|指を貸|指を差|耳を細く|首を長く伸ば|気を変え|顔を出|言葉を選|力を借り|気合いを|人手を|大声を|本音を|声を上げ|文を|足を洗|手を洗|汗をか|手をたた|水をかけ|力を抜|目を閉じ|耳をふさ|頭を下げ|体を動か|息を止め|声を落と|言葉を発|進路を変え|船を出|両手を|顔を上げ|服を|商品を|命を懸け|氏名を|仕事に|手を使|手を差し出|胸を反ら|足を出|考えを|目を開|感想を|疑問を|関心を|一部を|指示を出|目線を|目標を|一方に|契約を|成果を|結果を|意見を|材料を|時間を|書類を|二人で|一人で)/u;

// 実物に対する動作。人や抽象物が目的語のとき、適切な動作は成句の場面から選ぶ。
// 本来結びつく「顔を洗う」「手を貸す」などまで訂正しないよう、目的語と動作の両方を見る。
const HANDLING = /^(?:洗|拭|焼|炊|煮|茹で|蒸|冷や|温め|凍ら|汚|ぬら|濡ら|撒|切り刻|削|掘|耕|練|塗|吊|縫|包|巻き付け|植え|生や|剥が|磨|混ぜ|かぶ|握|結|縛|詰め|積み上げ|投げ込|拾|いじ|つま|挟|持ち帰|売り払|買い戻|貸し出|取り寄せ|仕入れ|押し込|吸い込|しまい込|背負|取り外|運び出|流し込|流し入れ|差し入れ|積み込|盛り付け|積み替え)$/u;
const MOVEMENT = /^(?:走|歩|登|渡|転が|泳|滑|巡|飛び出|踏み込|流れ出|降り|跳ね|飛ば|滑り込|沈め|突き刺|仕舞|運び入れ|飛び乗|転がり込)$/u;
const CHANGE = /^(?:細め|広め|狭め|伸ば|高め|低め|深め|強め|硬め|縮め|緩め|ゆるめ|固め|傾け|すぼめ|そろえ|向け|ひね|ねじ|曲げ|広げ|延ば|尖らせ|丸め|丸く|すくめ|そらせ|反らせ|上げ|下げ)$/u;
const EXPRESSION = /^(?:奏で|吹き鳴ら|演じ|踊|唱え|記|書き込|繰り返|響かせ|声に出|歌い上げ|鳴ら|打ち鳴ら|吹き込|吹き出|聴かせ|叫|奏|並べ)$/u;
const ABSTRACT = /^(?:言葉|話|お茶|精|熱|力|活|声援|エール|気合い?|心|知恵|勇気|気持ち|首尾|物議|期待|社運|決意|大勝負|勝負|調子|異|異議|指揮|名|信頼|絆|足並み|名誉|気配|意見|注目|興味|計画|好機|機会|涙|気力|意欲|関心|思い|希望|不安|感銘|口実|経験|場数|愛情|契機|気分|勢い|意地|意志|手柄|怒り|手段|魂|記憶|決断|終止符|成果|疑問符|名声|議論|勇気|才能|希望|力点|手応え|噂|不満|不平|愚痴|文句|夢|光明|自信|希望|悔しさ|主導権|印象|責任|気概|権勢|苦労)[をに]$/u;
const LITERAL_ACTION = /^(?:言葉を(?:磨|練|拾|並べ|結|繰り返)|話を(?:練|聞|つな|広げ|詰め|進め)|熱を(?:冷や|下げ|測)|力を(?:緩め|強め|込め|高め|抜)|心を(?:磨|閉ざ|開|広げ|固め|向け|動か)|知恵を(?:絞|磨)|声援を(?:受け|浴び|叫)|名を(?:記|刻|書|残|連ね|名乗|呼|挙げ|並べ)|首を(?:振|回|締め|絞|伸ば|曲げ|すくめ|ひね)|頬を(?:緩め|寄せ|染め|膨らませ)|口を(?:開|閉じ|すぼめ|丸め|広げ|尖らせ|とがらせ)|話を(?:蒸し返|持ち出)|涙を(?:拭|ぬぐ|流|飲)|肩を(?:寄せ|すくめ|上げ|回)|手を(?:握|洗|上げ|下げ|貸|出|伸ば|動か|広げ|取|組)|運を|自信を深め|関心を向け|議論を深め|計画を練|意見を並べ|経験を積|疑問を投げ|不安を広げ|声を高め|声を出|息を吸|言葉を選|目を細め|耳を傾け)/u;
const AUXILIARY = /^(?:き|い|お|み|くれ|くださ|いただ|もら|しま|ゆ|ほし|ほう|ながら|だっ|です|よう|そう|なかっ|られ|させ|たが|まし|かけ|たく|始め|続け|切れ|すぎ|過ぎ|終え|込め|出し|直し|切っ)/u;

function misappliedAction(anchor: string, expected: string, actual: string): boolean {
  if (LITERAL_ACTION.test(anchor + actual)) return false;
  if (anchor.endsWith('に') && expected.endsWith('られ') && actual.endsWith('われ')) {
    return HANDLING.test(actual.slice(0, -2));
  }
  if (ABSTRACT.test(anchor) && (HANDLING.test(actual) || MOVEMENT.test(actual))) return true;
  if (/^(?:旗|あっけ|呆気|身|口|手)[をに]$/u.test(anchor) && HANDLING.test(actual)
      && /^(?:振|取られ|入れ|挟|出|貸)$/u.test(expected)) return true;
  if (/^(?:頬|息|へそ|眉|表情|緊張)を$/u.test(anchor) && CHANGE.test(actual)
      && /^(?:緩め|詰め|曲げ|ひそめ|和らげ|解)$/u.test(expected)) return true;
  if (/^(?:異|異議|異論|反論|異説|疑問|疑義)を$/u.test(anchor) && EXPRESSION.test(actual)) return true;
  return false;
}

function meaningfulDifference(expected: string, actual: string): boolean {
  if (expected === actual || !CHARS.test(actual)) return false;
  const length = Math.min(expected.length, actual.length);
  let left = 0;
  while (left < length && expected[left] === actual[left]) left++;
  let right = 0;
  while (right < length - left && expected[expected.length - right - 1] === actual[actual.length - right - 1]) right++;
  const removed = expected.slice(left, expected.length - right);
  const inserted = actual.slice(left, actual.length - right);
  if (!removed && inserted.length === 1 && left > 0 && right > 0 && KANA.test(expected) && KANA.test(actual)) return true;
  if (!inserted || !removed || Math.max(removed.length, inserted.length) > 3) return false;
  if (right >= 1 && left === 0 && removed.length === 1 && inserted.length === 1
      && RELATED.get(removed)?.has(inserted) && HAN.test(removed)) return true;
  if (right >= 2 && left === 0 && HAN.test(removed) && KANA.test(inserted) && inserted.length >= 2) return true;
  if (left >= 1 && right === 0 && HAN.test(expected[0])
      && /^[ぁ-ゖ][一-龠][ぁ-ゖ]?$/u.test(removed) && /^[ぁ-ゖ][一-龠][ぁ-ゖ]?$/u.test(inserted)) return true;
  if (left >= 2 && right === 0 && /^[一-龠][ぁ-ゖ]$/u.test(removed) && /^[一-龠][ぁ-ゖ]$/u.test(inserted)) return true;
  if (left + right < 2) return false;
  if (right >= 2 && /^[赤青白黒黄緑橙紫茶金銀灰紅紺桃]{1,2}$/u.test(removed) && /^[赤青白黒黄緑橙紫茶金銀灰紅紺桃]{1,2}$/u.test(inserted)) return true;
  if (KANA.test(actual) && KANA.test(expected)) return (right >= 1 && left >= 1) || (length >= 4 && right >= 2);
  if (CASE.test(removed) || CASE.test(inserted)) return false;
  if (expected.length < 3 || actual.length < 3) return false;
  if (/^[一-龠][ぁ-ゖ]*$/u.test(inserted) && /^[一-龠][ぁ-ゖ]*$/u.test(removed)) {
    return left >= 1 && right >= 1 || right >= 2;
  }
  return false;
}

function matchesAction(entry: Entry, actual: string): boolean {
  const { predicate, anchor } = entry;
  if (predicate === actual || !actual || AUXILIARY.test(actual)) return false;
  if (actual.startsWith(predicate) && actual.endsWith('出') && actual.length >= predicate.length + 2
      && /^(?:手|肩|力|知恵)を$/u.test(anchor) && predicate === '貸') return true;
  if (LITERAL_ACTION.test(anchor + actual)) return false;
  if (misappliedAction(anchor, predicate, actual)) return true;
  if (entry.phrase.endsWith('ない') && anchor.endsWith('も') && predicate.endsWith('ら') && actual.endsWith('ら')
      && HANDLING.test(actual.slice(0, -1))) return true;
  // 活用を除いた動詞が残る複合動詞。身体動作や実物の操作としても自然な場合は保留する。
  if (actual.endsWith(predicate) && actual.length > predicate.length
      && /^(?:上げ|下げ|入れ|出|返|替え|切|込|並べ|取|渡|持|振|送|抜|伸ば|乗)$/u.test(predicate)) {
    return /^(?:[一-龠][ぁ-ゖ]{1,2})$/u.test(actual.slice(0, -predicate.length))
      && (ABSTRACT.test(anchor) || /^(?:身|本腰|肩の荷|指揮|旗|白旗|幕|矛先|口|けり)を$/u.test(anchor));
  }
  return meaningfulDifference(predicate, actual);
}

// 同一の語に漢字書きと仮名書きの両方があるとき、入力の書き方を維持する。
const KANA_PREDICATES = new Map([
  ['尖らせ', 'とがらせ'], ['潜め', 'ひそめ'], ['澄ま', 'すま'], ['巡ら', 'めぐら'],
  ['握', 'にぎ'], ['絞', 'しぼ'], ['逸ら', 'そら'], ['凝ら', 'こら'], ['閉ざ', 'とざ'],
  ['膨らませ', 'ふくらませ'], ['浮かべ', 'うかべ'], ['零', 'こぼ'], ['覚え', 'おぼえ'],
]);

// 一語丸ごと別の語が入った場合でも、名詞の前半・格・述語が揃えば元の語を絞れる。
// 活用や一般の複合語を巻き込まないように、語尾・品詞と、場面を独立に確認する。
const DISPLACED = /^(?:[一-龠](?:[ぁ-ゖ]{1,3}|[一-龠])?|[ぁ-ゖ]{2,4})$/u;
const PHYSICAL = /(?:本物|現物|服装|姿勢|人体|指先|右手|片手|左手|動物|分類|生態|細胞|臓器|筋肉|食材|飼育|模型|ぬいぐるみ|玩具|アニメ|登山|水族館|魚類|料理人|動物園|鳥類|病院|症状|測量|床面|寸法|図面|工事|道路|展示品|素材|編み物|衣類|植物|栽培|駅前|帳簿|時計|実物|耳なし|パンの耳|図形|家具|重量|部品|表記例)/u;
const VALID_COMPOUND = /^(?:通り|顔色|足音|足元|足首|耳元|目元|目尻|眉間|頬骨|口元|手元|身の上|身の丈|身の回り|身の危険|身の安全|背中|背骨|舌先|首筋|肩幅|頭上|身長|立場|立ち位置|役割|一命|本音|後ろ姿|後ろ足|後ろ髪|足場|難問|土台|生活|寸法|感情|料理|調子|布団|席順|事故|活動|機会|課題|利益|危険|時刻|当日|現場|都合|事情|光景|一人|一日|進路|体力|経験|真剣|行動|水面|風景|目線|実績|全体|全身|全力|地面|人気|会場)$/u;

function replacedNoun(
  entry: Entry, observed: string, tokens: readonly Token[], tokenIndex: number, start: number,
): boolean {
  const { stem, anchor, predicate } = entry;
  const expected = anchor.slice(0, -1);
  const marker = anchor.slice(-1);
  const noun = observed.slice(0, -predicate.length - 1);
  if (noun === expected || !/^[をがにで]$/u.test(marker) || !observed.endsWith(marker + predicate)) return false;
  if (noun.length < 2 || !CHARS.test(noun) || ORDINARY.test(noun) || VALID_COMPOUND.test(noun)
      || SIMPLE_NOUN.test(noun) || VALID_PAIRS.test(observed)) return false;
  const limit = Math.min(expected.length, noun.length);
  let shared = 0;
  while (shared < limit && noun[shared] === expected[shared]) shared++;
  if (!shared || shared === limit || (shared === 1 && !HAN.test(noun[0]))) return false;
  const from = expected.slice(shared), to = noun.slice(shared);
  // 長い語の先頭がたまたま一字重なるだけでは「試作品」と「試行錯誤」の区別がつかない。
  // 共通部分が一字のときは、少なくとも一方が二字であることを要求する。
  if (shared === 1 && (expected.length >= 4 || (from.length > 1 && to.length > 1))) return false;
  if (shared === 1 && /^(?:な|い|ある|お|し|出|入|立|作|書|受け|迎え|続け)$/u.test(predicate)) return false;
  if (from.length > 4 || to.length > 4 || !DISPLACED.test(to)) return false;
  if (/[をはへが]/u.test(to) || ORDINAL.test(from + to)) return false;
  if (shared === 1 && !HAN.test(from + to) && Math.min(from.length, to.length) < 2) return false;
  const evidence = nounEvidence(tokens, tokenIndex, start, start + noun.length);
  if (evidence === 'name') return false;
  const fixed = shared + predicate.length;
  if (fixed < 2 || stem.length < 4) return false;
  // 契約書や日常文に普通に現れる「名詞＋する」「名詞＋言う」は分割だけで決めない。
  if (FREQUENT_VERB.test(predicate) && shared < 2 && (noun.length < 3 || evidence === 'word')) return false;
  if (evidence === 'word' && noun.length === 2 && !/^(?:期|陥|買|漏ら|携え|食ら|掘|損な|立たされ|飾|潰|担|くじ|注|固め|追い込まれ)$/u.test(predicate)) return false;
  if (evidence === 'unknown' && shared === 1 && noun.length === 2 && !RELATED.get(from[0])?.has(to[0])) return false;
  return true;
}

// 固い名詞の内部を別の語にしてしまったかを実際の分割で調べる。
// 「調査を始めた」のように辞書に一語で載る名詞は、文字が一つ近いだけでは変えない。
function nounEvidence(tokens: readonly Token[], index: number, start: number, end: number): 'unknown' | 'split' | 'word' | 'name' {
  if (tokens.length === 0) return 'unknown';
  while (index < tokens.length && tokens[index].end <= start) index++;
  if (tokens[index]?.start !== start) return 'name';
  const first = index;
  while (index < tokens.length && tokens[index].start < end) {
    if (NAME.test(tokens[index].posDetail1) || tokens[index].end > end) return 'name';
    index++;
  }
  if (index === first || tokens[index - 1].end !== end) return 'unknown';
  if (index - first > 1 || tokens[first].reading === '*') return 'split';
  return 'word';
}

function fitsNoun(
  entry: Entry, observed: string, at: number, tokens: readonly Token[], index: number, start: number, hasCue: boolean,
): boolean {
  const { stem, predicate, anchor } = entry;
  const from = stem[at], to = observed[at];
  if (VALID_PAIRS.test(observed) || /^(?:目から(?:涙|汗|水|血|目やに|火)|[手足指膝肘]に(?:たこ|タコ|胼胝)が)/u.test(observed)) return false;
  if (KANA.test(from) && KANA.test(to)) {
    return hasCue && at >= 2 && anchor.length >= 4 && at < anchor.length - 1
      && !CASE.test(from) && !CASE.test(to) && (KANA.test(stem[at - 1]) || KANA.test(stem[at + 1]));
  }
  if (CASE.test(from) || CASE.test(to) || !HAN.test(from) || !HAN.test(to)) return false;
  if (!anchor && stem.length < 4) return false;
  const fieldEnd = anchor ? anchor.length - 1 : stem.length;
  if (at >= fieldEnd && !/^[一-龠々]{2,}/u.test(predicate)) return false;
  const related = RELATED.get(from)?.has(to) === true;
  if (at === 0 && fieldEnd === 1) {
    if (!hasCue || !BODY.test(to) || !BODY.test(from) || (!SENSORY.test(predicate) && predicate.length < 5)) return false;
    if (/^(?:向け|貸|配|引き締め|すくめ)$/u.test(predicate)) return false;
    if (/^(?:耳|目)を疑/u.test(stem)) return false;
    return true;
  }
  if (fieldEnd <= 0 || !hasCue) return false;
  if (NUMBER.test(to) || NUMBER.test(from)) {
    if (!NUMBER.test(to) || !NUMBER.test(from) || !hasCue || stem.length < 5) return false;
    if (/[日週年月時分秒個回人度番点件章条項通冊つ本]/u.test(stem[at + 1])) return false;
  }
  // 範囲は誤字の属する名詞まで。文字だけを見ると名詞をまたいで別の成句に見える場合がある。
  let left = at, right = at + 1;
  while (left > 0 && HAN.test(stem[left - 1])) left--;
  while (right < stem.length && HAN.test(stem[right])) right++;
  const field = observed.slice(left, right);
  if (ORDINARY.test(field)) return false;
  const evidence = nounEvidence(tokens, index, start + left, start + right);
  if (evidence === 'name' || right - left > 5) return false;
  if (field.length === 1) {
    if (BODY.test(from) && BODY.test(to)) return related && (hasCue || stem.length >= 7);
    if (stem.length < 5) return hasCue && related && anchor.length >= 4 && at > 0;
    return related || (hasCue && stem.length >= 6 && (stem.match(/[一-龠]/gu)?.length ?? 0) >= 3);
  }
  if (SIMPLE_NOUN.test(field)) return false;
  if (stem.length === 4 && !anchor) return hasCue && (related || evidence !== 'word');
  if (stem.length >= 6 && hasCue) return true;
  if (at === 0 && field.length === 2 && FREQUENT_VERB.test(predicate) && !related) return false;
  if (evidence === 'word' && FREQUENT_VERB.test(predicate) && !related) return false;
  if (field.length === 2 && at === 0 && !related && evidence === 'word') return false;
  return hasCue && (related || evidence === 'split'
    || (/^[一-龠]{2,}$/u.test(field) && isDistinctivePredicate(predicate, field, evidence)));
}

function isDistinctivePredicate(predicate: string, field: string, evidence: string): boolean {
  return !FREQUENT_VERB.test(predicate) && (field.length > 2 || evidence === 'unknown'
    || /^(?:漏ら|差し伸べ|醸|窮|抜かれ|こぼ|執|立て|の|のみ|呑|振る|突|かけ|唱え|返|懸け|訴え|込め|開か)$/u.test(predicate));
}

function candidateDomain(entry: Entry, outside: string): 'allow' | 'weak' | 'reject' {
  let hasCue = false;
  for (const sense of entry.senses) {
    if (sense.literal?.test(outside)) return 'reject';
    if (sense.cues.test(outside)) hasCue = true;
  }
  return hasCue ? 'allow' : 'weak';
}

// 個別の場面にまだ登録していない正用句は、成句中の語から意味の分野を絞る。
// 具体的な語を含むので、作業や身体動作そのものを説明する文を除外する。
const SEMANTIC_FIELDS = [
  {
    inside: /言葉|物言い|口|舌|耳|声|話|鼻|喉|歯|聞|言う|語る|返事|議論|弁|説明|注文/u,
    cues: /意見|発言|相談|反論|説得|注意|何度も|警告|忠告|約束|会議|指摘|非難|戒め|会話|言い争|不満|本音|秘密|失言|驚い|聞いた|話し合|質問|報道|記者|返答|答え|伝え/u,
    literal: /食べ|口元|口腔|鼻水|のど|歯科|聴力|音楽|発声|痛み|発音|方言|歯磨|味覚|出血|口笛/u,
  },
  {
    inside: /腹|頭|顔|額|胸|目|心|涙|気|肩|眉|肝|身|背|血|手|足|息|命|骨|腸|皮/u,
    cues: /憤|怒|焦|驚|喜|悲|悔|怖|うれし|嬉し|恥ずかし|心配|感動|感心|感謝|不安|絶望|緊張|失望|情けな|残念|理不尽|あきれ|泣い|笑っ|びっくり|待ち遠し|反省|寂し|反発|苛立|我慢|期待|安心|幸せ|ほっと|無事|信じられ|まさか/u,
    literal: /出血|汗|血液|痛み|具合|体調|体重|救急|筋力|治療|負傷|手術|医師|洗う|化粧|見た目|呼吸|まぶた|涙を拭|たこ|タコ|火傷|痣|患部|身長|血管|応急|止血|楽器|入浴/u,
  },
  {
    inside: /風|道|山|空|雲|雨|火|水|波|石|花|根|実|種|草|芽|葉|光|道|船|糸|壁|糧|灯|旗|岩|雪|雷|影|坂|峠|柱|土|歯車/u,
    cues: /時代|転機|苦労|困難|行き詰|計画|不況|経営|景気|支援|仲間|協力|仕事|再出発|再建|目標|組織|失敗|成功|成果|努力|問題|解決|挑戦|復活|成長|新規|退職|評判|実現|期待|不祥事|報道|発言|批判|反発/u,
    literal: /天気|台風|雪崩|降水|地震|登山|山道|峠道|天候|天文|気象|花見|写真|川|海|森林|植物|水道|庭|防災|建築|工事|消防|火災|土木|園芸|電気|自然|土壌|花壇|農業|農家|水面|屋外|屋根|航海|帆船|造船|船長|農作業|火力|溶接/u,
  },
  {
    inside: /身|知恵|頭|才|人|名|立場|力|身の|足|手|先|指|肩|腕|胸|腰|骨|脇|膝|心/u,
    cues: /上司|先輩|後輩|師匠|新人|社員|部下|信頼|不信|協力|仲間|努力|実力|長年|腕前|未熟|経験|教え|技術|手伝|知識|訓練|任せ|助け|指導|得意|苦戦|優勝|競争|失敗|勝負|対立|決意|覚悟|勉強|復帰|嫉妬|恨み|困難|練習|尊敬|失望/u,
    literal: /関節|骨折|脱臼|外科|痛み|運動|手足|出血|接触|負傷|診察|測定|筋力|柔軟|ダンス|走り方|泳ぎ|持ち方|フォーム|たこ|タコ|重心|体重|写真|健康|生物|服装|衣服|袖口|止血/u,
  },
  {
    inside: /戦|陣|勝|負|刀|刀剣|兜|剣|弓|矢|旗|武|道|刃|軍|鞘|一騎|弾|敵|馬|兵|城|砦|駒|槍|金|冠|盾|鉄|場/u,
    cues: /競争|経営|進出|発表|評判|仕事|企画|業績|不況|事業|チーム|対戦|大会|対決|決勝|勝負|選手|互角|勝利|対立|試合|競技|逆転|挑戦|交渉|代表|対抗|選挙|優勝|討論|契約|ライバル|敗退|敗北/u,
    literal: /歴史|時代劇|戦争|戦場|軍隊|武将|騎兵|乗馬|競馬|将棋|城跡|弓道|剣道|武具|武器|武士|火薬|刀剣|実弾|隊列|軍事|観光/u,
  },
];

function inferSenses(phrase: string): IdiomSense[] {
  return SEMANTIC_FIELDS.filter(field => field.inside.test(phrase))
    .map(({ cues, literal }) => ({ expressions: phrase, cues, literal }));
}

// 語彙の分野を付与していない長い見出しも、前後が十分に残っていれば照合する。
// 変化は一続きの名詞に限る。数字や地名、修飾節、活用だけの違いは復元しない。
const CONCRETE = /実物|実際に|手順|図面|地図|位置|部品|装置|道具|工事|室内|屋外|水面|荷物|車両|足元|服装|病院|医師|症状|痛み|骨折|出血|義手|たこ|タコ|道路|看板|標識|左右|方向|左右対称|文字通り|撮影|飼育|観察|記号|日付|住所|数値|価格|数量|請求額|法令|条例|規定|条文/u;
const ORDINAL = /[〇零一二三四五六七八九十百千万億年月日週時分秒条項号]/u;
const WORD_ONLY = /^[一-龠]{1,3}$/u;

// 「醸す」「喫する」など目的語が限られる述語は、場面語のない見出しでも
// 名詞が解析上分断され、一部が一致し、同じ格を取るときだけ手掛かりにする。
const SELECTIVE = /^(?:醸す|喫する|博する|ひそめる|かみしめる|ひるがえす|もたげる|くぐり抜ける|成し遂げる|鳴り響く|押し殺す|かき立てる|かきたてる|巻き起こす|生み出す|立ちはだかる|震え上がる|乗り上げる|そばだてる|報いる|据える|拝する|執る|唱える|遂げる|覆す|踏み出す|打ち立てる|塗り替える|惜しむ|発揮する|射る|風靡する|凝らす|極める|ひけらかす|企てる|弄する|貫く|取り持つ|傾ける|見いだす)$/u;

function retainedNoun(
  expected: string, observed: string, tokens: readonly Token[], tokenIndex: number, start: number, hasCue: boolean,
): boolean {
  if (VALID_PAIRS.test(observed) || expected === observed || !CHARS.test(observed)) return false;
  const limit = Math.min(expected.length, observed.length);
  let left = 0;
  while (left < limit && expected[left] === observed[left]) left++;
  let right = 0;
  while (left + right < limit && expected[expected.length - 1 - right] === observed[observed.length - 1 - right]) right++;
  if (left < 1 || right < 2 || left + right < (hasCue ? 5 : 6) || left + right >= limit) return false;
  const removed = expected.slice(left, -right), inserted = observed.slice(left, -right);
  if (!WORD_ONLY.test(removed) || !WORD_ONLY.test(inserted) || ORDINAL.test(removed + inserted)) return false;
  const before = expected.slice(0, left), after = expected.slice(-right);
  // 後続の助詞・用言のまとまりを残す。単なる「名詞＋する」の類似字は対象外。
  if (!/^[一-龠々]{0,2}(?:から|まで|より|[をのへにとはもがで])/u.test(after)) return false;
  const stable = before + after;
  if ((stable.match(/[一-龠]/gu)?.length ?? 0) < 2 || !CASE.test(stable)) return false;
  const repeated = before.includes(removed) || after.includes(removed);
  const related = RELATED.get(removed[0])?.has(inserted[0]) === true;
  const a = left - (/[一-龠々]+$/u.exec(before)?.[0].length ?? 0);
  const b = observed.length - right + (/^[一-龠々]+/u.exec(after)?.[0].length ?? 0);
  const noun = observed.slice(a, b);
  if (ORDINARY.test(noun)) return false;
  if (noun.length > 5 || (noun.length > 1 && SIMPLE_NOUN.test(noun))) return false;
  const evidence = nounEvidence(tokens, tokenIndex, start + a, start + b);
  if (evidence === 'name') return false;
  if (repeated && removed.length === 1 && related && left >= 2) {
    // 道と路、舟と船のような異表記も成り立つ名詞は正用の反復に寄せない。
    return !/^(?:道路|路道|舟船|船舟|首頭|頭首|足脚|脚足|目眼|眼目|時刻|刻時)$/u.test(removed + inserted);
  }
  // 一字の名称は自由に置き換えられることが多いので、明示された手掛かりを要求する。
  if (noun.length === 1) {
    if (!related || BODY.test(removed) || NUMBER.test(noun)) return false;
    return hasCue && left + right >= 7;
  }
  if (evidence === 'word' || (!related && !hasCue)) return false;
  return evidence === 'split' || (related && left + right >= 7 && left >= 2);
}

// 成句を一つずつ全件走査せず、最初の二字と、最初の二字が変わったときの次の二字で候補を絞る。
export function createIdiomSenseMatcher(forms: ReadonlyMap<string, Form>, modifier: RegExp, literal: RegExp) {
  const sensesByPhrase = new Map<string, IdiomSense[]>();
  for (const sense of IDIOM_SCENES) {
    for (const phrase of sense.expressions.split(' ')) {
      const senses = sensesByPhrase.get(phrase) ?? [];
      senses.push(sense);
      sensesByPhrase.set(phrase, senses);
    }
  }
  const fixed = new Set([...IDIOM_ALTERNATIVES, ...forms.keys()]);
  const specific = new Set(IDIOM_SLOT_HEADWORDS);
  const familiar = new Set<string>();
  const familiarNoun = new Set<string>();
  const byCase = new Map<string, Entry[]>();
  const initials = new Set<string>();
  const byFirst = new Map<string, Entry[]>();
  const byNext = new Map<string, Entry[]>();
  function index(map: Map<string, Entry[]>, key: string, entry: Entry): void {
    const bucket = map.get(key) ?? [];
    bucket.push(entry);
    map.set(key, bucket);
  }
  for (const form of forms.values()) {
    const { stem, phrase } = form;
    familiar.add(stem);
    const knownNoun = /^(.{2,8})[をがにで](?=.)/u.exec(stem)?.[1];
    if (knownNoun) familiarNoun.add(knownNoun);
    if (stem.length < 3 || !HAN.test(stem)) continue;
    const explicit = sensesByPhrase.get(phrase);
    // 既に語ごとの字義用法を判定するルールには、分野を推測した弱い候補を重ねない。
    const selective = /^[一-龠々]{2,5}を(.+)$/u.exec(phrase);
    const distinctive = !!selective && SELECTIVE.test(selective[1]);
    if (!explicit && (specific.has(phrase) || (!distinctive && stem.length < 5) || !/[をにがのへではも]/u.test(stem))) continue;
    const senses = explicit ?? inferSenses(phrase);
    if (!distinctive && !senses.length && stem.length < 7) continue;
    // 仮名の動詞に含まれる「が」「で」を、二つ目の格助詞として切らない。
    const anchor = /^([一-龠々]{1,6}を)[ぁ-ゖ]{2,}$/u.exec(stem)?.[1]
      ?? /^(.{1,10}[をがにでもは])(?=.)/u.exec(stem)?.[0] ?? '';
    const entry = { ...form, senses, explicit: !!explicit, anchor, predicate: stem.slice(anchor.length) };
    index(byFirst, stem.slice(0, 2), entry);
    if (stem.length >= 4 && HAN.test(stem.slice(0, 2))) index(byNext, stem.slice(2, 4), entry);
    if ((explicit || distinctive) && anchor.length >= 3 && anchor.length <= 9 && HAN.test(anchor.slice(0, 2))) {
      initials.add(stem[0]);
      index(byCase, stem[0] + anchor.slice(-1) + entry.predicate[0], entry);
    }
  }

  return (text: string, start: number, tokens: readonly Token[], tokenIndex: number): Hit | undefined => {
    const first = byFirst.get(text.slice(start, start + 2));
    const next = byNext.get(text.slice(start + 2, start + 4));
    if (!first && (!next || !HAN.test(text[start])) && !initials.has(text[start])) return;
    let found: Hit | undefined;
    let nearby: string | undefined;
    const use = (entry: Entry, end: number, replacement: string): boolean => {
      if (found) {
        const limit = Math.max(found.end, end);
        if (found.replacement + text.slice(found.end, limit) !== replacement + text.slice(end, limit)) return false;
        if (found.end >= end) return true;
      }
      found = { phrase: entry.phrase, replacement, end };
      return true;
    };
    if (initials.has(text[start])) {
      for (let pos = start + 2; pos < Math.min(start + 9, text.length - 1); pos++) {
        if (!/[をがにで]/u.test(text[pos])) continue;
        const entries = byCase.get(text[start] + text[pos] + text[pos + 1]);
        if (!entries || familiarNoun.has(text.slice(start, pos))) continue;
        for (const entry of entries) {
          const end = pos + 1 + entry.predicate.length;
          if (!text.startsWith(entry.predicate, pos + 1) || !entry.ending.test(text.slice(end, end + 6))) continue;
          const observed = text.slice(start, end);
          if (familiar.has(observed) || fixed.has(observed) || !replacedNoun(entry, observed, tokens, tokenIndex, start)) continue;
          nearby ??= contextAround(text, start, start, 80);
          const outside = nearby.replace(observed, ' ');
          if (PHYSICAL.test(outside) || NEGATIVE.test(outside)) continue;
          const domain = candidateDomain(entry, outside);
          if (domain === 'reject') continue;
          if (domain !== 'allow') {
            const noun = text.slice(start, pos);
            if (literal.test(nearby) || CONCRETE.test(outside) || !SELECTIVE.test(entry.phrase.slice(entry.anchor.length))
                || !WORD_ONLY.test(noun) || noun.length !== entry.anchor.length - 1
                || nounEvidence(tokens, tokenIndex, start, pos) !== 'split') continue;
          }
          if (!use(entry, end, entry.stem)) return;
        }
      }
    }
    // 活用が一致する箇所だけを述語の終端とし、助動詞は選択範囲外に残す。
    for (const bucket of [first, next]) {
      if (!bucket) continue;
      for (const entry of bucket) {
        const { stem, anchor, predicate, ending } = entry;
        const fromNext = bucket === next;
        if (fromNext && text.startsWith(stem.slice(0, 2), start)) continue;
        const head = text.startsWith(anchor, start);
        const verb = head && anchor && !fromNext && entry.senses.length > 0;
        const gap = start + anchor.length;
        // 長さが異なる名詞の混交にも、先頭の二字と末尾の格・動詞を索引として使う。
        if (!fromNext && (!anchor || !head) && stem.length >= 6 && !text.startsWith(stem, start)) {
          for (let size = stem.length - 2; size <= stem.length + 2; size++) {
            const end = start + size;
            if (end > text.length || !text.startsWith(stem.slice(-2), end - 2)
                || !ending.test(text.slice(end, end + 6))) continue;
            const observed = text.slice(start, end);
            if (familiar.has(observed) || fixed.has(observed)) continue;
            nearby ??= contextAround(text, start, start, 80);
            if (literal.test(nearby) || NEGATIVE.test(nearby) || CONCRETE.test(nearby)) continue;
            const domain = candidateDomain(entry, nearby.replace(observed, ' '));
            if (domain === 'reject' || (entry.explicit && domain !== 'allow')) continue;
            if (!retainedNoun(stem, observed, tokens, tokenIndex, start, domain === 'allow')) continue;
            if (!use(entry, end, stem)) return;
          }
        }
        if (verb) {
          const adverb = modifier.exec(text.slice(gap, gap + 18))?.[0] ?? '';
          const begins = gap + adverb.length;
          if (text.startsWith(predicate, begins) && ending.test(text.slice(begins + predicate.length, begins + predicate.length + 6))) return;
          if (!/^[をにも]$/u.test(anchor.slice(-1)) || predicate.length > 7) continue;
          const length = Math.min(7, text.length - begins);
          for (let width = 1; width <= length; width++) {
            const end = begins + width;
            if (!ending.test(text.slice(end, end + 6))) continue;
            const actual = text.slice(begins, end);
            if (!CHARS.test(actual) || /[をはのにも]/u.test(actual) || !matchesAction(entry, actual)) continue;
            const kana = KANA_PREDICATES.get(predicate);
            if (kana && KANA.test(actual) && familiar.has(anchor + kana) && meaningfulDifference(kana, actual)) continue;
            const surface = anchor + actual;
            if (fixed.has(surface) || familiar.has(surface) || fixed.has(surface + entry.phrase.slice(stem.length))) continue;
            nearby ??= contextAround(text, start, start, 80);
            if (literal.test(nearby) || NEGATIVE.test(nearby)) return;
            const outside = nearby.replace(text.slice(start, end), ' ');
            if (candidateDomain(entry, outside) !== 'allow') continue;
            if (!use(entry, end, anchor + adverb + predicate)) return;
          }
          continue;
        }
        const end = start + stem.length;
        if (end > text.length || !ending.test(text.slice(end, end + 6))) continue;
        const observed = text.slice(start, end);
        if (familiar.has(observed) || fixed.has(observed) || !CHARS.test(observed)) continue;
        let at = 0;
        while (at < stem.length && stem[at] === observed[at]) at++;
        if (at === stem.length || observed.slice(at + 1) !== stem.slice(at + 1)) continue;
        nearby ??= contextAround(text, start, start, 80);
        if (literal.test(nearby) || NEGATIVE.test(nearby)) return;
        const domain = candidateDomain(entry, nearby.replace(observed, ' '));
        if (domain === 'reject' || !fitsNoun(entry, observed, at, tokens, tokenIndex, start, domain === 'allow')) continue;
        if (!use(entry, end, stem)) return;
      }
    }
    return found;
  };
}
