import type { NounContext } from './homophoneNounClues';
import { sceneField } from './homophoneNounScene';

// 対象の属性を目的語に取る場合（「冷蔵庫の庫内の温度を測る」など）は、
// 属性とその後ろの動作を組にして照合する。属性を伴わない「測る」だけでは弱い。
interface AttributeUse {
  matches(context: NounContext): boolean;
  // 地名にもなる普通名詞。語義のある部品が明示されたときだけ判定する。
  geographicAlias?: string;
}

const uses = new Map<string, AttributeUse[]>();

function register(
  word: string, field: RegExp, attribute: RegExp, use: RegExp, geographicAlias?: string
): void {
  const inField = sceneField(field);
  const link = new RegExp('^(?:の|内の|にある|に付いた|に取り付けた|に備わる|が持つ|の中の)' +
    '(?:[一-龯ァ-ヺー]{1,6}の)?(?:' + attribute.source + ')(?:を|が|は|も)' +
    '(?:改めて|実際に|詳しく|定期的に|順番に|丁寧に|それぞれ|一つずつ|正確に)?(?:' + use.source + ')', 'u');
  const matches = (context: NounContext) => inField(context) && link.test(context.right);
  uses.set(word, [...(uses.get(word) ?? []), { matches, geographicAlias }]);
}

const vehicle = /鉄道|電車|地下鉄|列車|新幹線|路面電車|貨物|機関車|通勤用|旅客用|鉄道用|新型|旧型|貨車|二階建て/u;
const inspection = /点検|検査|修理|確認|交換|取り替|取替|整備|調べ|修繕|清掃|洗浄|測定|撮影|外[しす]|取り付け|取付|補修|取[りる]外|分解/u;
const electricity = /電源|電圧|回路|電線|電力|交流|直流|電気|電池|電子|発電|蓄電|送電/u;
const measurement = /変化|変動|推移|分布|差|値|上昇|低下|最大値|最小値|平均値|最高値|最低値|振れ幅|範囲/u;
const material = /建設|資材|工場|設備|部品|工業|工事|食品|機械|生産|製造|加工|農業|建築|梱包/u;

register('車両', vehicle, /台車|座席|乗降口|車輪|車軸|車体|車内|扉|窓ガラス|パンタグラフ|連結器|ブレーキ/u, inspection, '社領');
register('船舶', /大型|小型|貨物|調査用|民間|外国籍|停泊中|入港する|港に入る|輸送用|航行中|沖合|海上/u,
  /位置|現在位置|航路|進路|軌跡|航跡|針路/u, /海図|海域図|航海|レーダー|衛星|無線|船員|港湾/u);
register('線路', /鉄道|列車|駅構内|新幹線|地下鉄|電車|鉄橋の上|トンネル内|単線区間|山間|軌道|駅|列車が走る/u,
  /上|下|両側|周辺|端|脇|中央|幅|継ぎ目/u, /列車|電車|保守車両|レール|枕木|鉄道|軌道|専用車|機関車|点検車/u);
register('競技', /水上|馬術|陸上|水泳|冬季|五輪|射撃|体操|自転車|団体|個人|球技|スキー|新体操|競泳|陸上競技/u,
  /会場|ルール|種目|日程|コース|開催地|順番|結果/u, /選手|審判|監督|競技者|観客|コーチ|大会|オリンピック|チーム/u);
register('温度', /水|湯|外気|空気|室内|部屋|風呂|冷蔵庫|油|温泉|液体|海面|大気|表面|地中|地表|冷却液/u,
  measurement, /(?:[一二三四五六七八九十0-9０-９.．]+度|度刻み|摂氏|華氏|温度計|サーモグラフィ|熱電対|センサー)/u);
register('回路', electricity, /消費電力|電圧|抵抗値|電流|発熱|信号|波形|配線/u,
  /オシロスコープ|テスター|電流計|電圧計|測定|測[るりっ]|計測|増幅|シミュレーション/u);
register('機械', material, /部品|制御盤|歯車|駆動部|回転軸|ベルト|モーター|操作盤|配線/u, inspection);
register('機器', /制御|精密|電子|電気|医療|通信|無線|計測|音響|映像/u,
  /電源|消費電力|製造番号|型式|センサー|配線|液晶|基板|バッテリー/u, inspection);
register('機関', /蒸気|内燃|原動|ディーゼル|発動|推進/u,
  /燃費|熱効率|ピストン|バルブ|出力|駆動部|回転数|排気量/u, inspection);
register('工場', material, /出荷額|生産額|生産量|稼働率|生産性|製造設備|生産ライン|操業時間|出荷量/u,
  /前年|月別|年度|現地|工場|調べ|比較|見学|集計|確認|記録|測定|計算|視察|見直/u);
register('血管', /心臓|脳|肺|皮膚|腕|手首|脚|毛細|眼底|網膜|首|腹部|筋肉/u,
  /太さ|走行|断面|壁|血流|内径|狭窄/u, /超音波|画像|顕微鏡|造影|測定|観察|検査/u);

// 一般名詞にもなる姓・地名には、通常の読み候補だけを使わない。
// 採掘するものと施設固有の属性の双方がそろうときだけ普通名詞の意味を考える。
register('鉱山',
  /(?:鉱石|鉱物|金|銀|銅|鉄|水銀|鉄鉱石|石炭|石灰石|石英|亜鉛|ニッケル|ウラン|ダイヤモンド)(?:を|が)(?:採掘|産出|採取)(?:す[るべ]|した|してい[るた]|され[たる]|されてい[るた])/u,
  /埋蔵量|採掘量|産出量|鉱脈|規模|坑道|坑口|閉山時期|操業期間|生産量|鉱床/u,
  /分か|わか|知[るりっ]|調べ|記録|推定|確認|測定|見積も|見学|探[しす]|比較|増[え加]|減[っ少]/u,
  '高山');

// 元号・地名の「安政」は医療上の指示と状態の程度の両方があるときだけ再検討する。
uses.set('安静', [{
  geographicAlias: '安政',
  matches: ({ leftClause, right }) => /(?:絶対|絶対的な|完全な)$/u.test(leftClause) &&
    /^(?:を(?:指示|命じ|勧め|求め|保)|が必要|に(?:する|して))/u.test(right)
}]);

// 地名と同じ読みでも、前の節が通知の対象を、後の格がその信号の扱いを示す場合に限る。
uses.set('合図', [{
  geographicAlias: '会津',
  matches: ({ surface, leftClause, right }) => surface === '会津' &&
    /(?:発車|出発|出航|乗船|開始|終了|到着|交代)を(?:知らせる|告げる|示す)$/u.test(leftClause) &&
    /^(?:を(?:出|送|待|確認|聞|見|[一-龯]{1,6}に)|が(?:鳴|出|あ[るりっ])|で(?:開始|出発|動き出))/u.test(right)
}]);
export function hasCommonNounReading(word: string, observed: string, expected: string): boolean {
  return (word === '高山' && observed === 'タカヤマ' && expected === 'コウザン') ||
    (word === '会津' && (observed === 'アイヅ' || observed === 'アイズ') && expected === 'アイズ');
}

export function matchesAttribute(word: string, context: NounContext, region?: string): boolean {
  return uses.get(word)?.some(use => (!region || use.geographicAlias === region) && use.matches(context)) ?? false;
}
