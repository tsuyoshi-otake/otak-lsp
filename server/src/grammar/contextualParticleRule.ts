import { DiagnosticSeverity, Token } from '../../../shared/src/types';
import { expectedCase, requiresDative } from './caseParticleFrames';
import { relatedCase } from './caseParticleRelations';

export interface ParticleTokenContext {
  tokens: readonly Token[];
  index: number;
  formattingGaps?: ReadonlyMap<number, number>;
}

interface ParticleFinding {
  start: number;
  end: number;
  suggestion: string;
  message: string;
  code: 'verb-particle-mismatch' | 'particle-sequence';
  severity: DiagnosticSeverity;
}

type Direction = -1 | 1;

export function areAdjacent(left: Token, right: Token, formattingGaps?: ReadonlyMap<number, number>): boolean {
  return left.end === right.start || formattingGaps?.get(left.end) === right.start;
}

function step({ tokens, formattingGaps }: ParticleTokenContext, index: number, direction: Direction = 1): number {
  const other = index + direction;
  const left = tokens[Math.min(index, other)];
  const right = tokens[Math.max(index, other)];
  return left && right && areAdjacent(left, right, formattingGaps) ? other : -1;
}

/** 読点・引用・除外範囲に達するまで、連続する名詞と所有関係をたどる。 */
function nominal(context: ParticleTokenContext, boundary: number, direction: Direction, includeGenitive = false) {
  const parts: string[] = [];
  let edge = step(context, boundary, direction);
  if (context.tokens[edge]?.pos !== '名詞') {
    return { surface: '', edge };
  }
  while (edge >= 0) {
    const token = context.tokens[edge];
    if (token.pos !== '名詞' && !(includeGenitive && token.isParticle() && token.surface === 'の')) {
      break;
    }
    parts.push(token.surface);
    edge = step(context, edge, direction);
  }
  return { surface: (direction === 1 ? parts : parts.reverse()).join(''), edge };
}

function particleAt(context: ParticleTokenContext, index: number, ...surfaces: string[]): boolean {
  const token = context.tokens[index];
  return !!token?.isParticle() && surfaces.includes(token.surface);
}

/** サ変名詞は後続の「する」を確認し、複合名詞や語の言及と区別する。 */
function predicateAt(context: ParticleTokenContext, index: number): string | undefined {
  const token = context.tokens[index];
  if (token?.isVerb()) {
    return token.baseForm;
  }
  if (token?.pos === '名詞' && context.tokens[step(context, index)]?.baseForm === 'する') {
    return token.surface;
  }
  return undefined;
}

function mainPredicateEnds(context: ParticleTokenContext, index: number, allowSuffix = false): boolean {
  let i = step(context, index);
  while (i >= 0) {
    const token = context.tokens[i];
    if (/^[。！？!?]$/u.test(token.surface)) {
      return true;
    }
    const auxiliaryVerb = token.isVerb() && (token.posDetail1 === '非自立' || (allowSuffix && token.posDetail1 === '接尾'));
    if (token.pos !== '助動詞' && !auxiliaryVerb && !particleAt(context, i, 'て', 'で')) {
      return false;
    }
    i = step(context, i);
  }
  return false;
}

function fix(token: Token, suggestion: string, message: string, information = false, end = token.end): ParticleFinding {
  return {
    start: token.start, end, suggestion, message,
    code: 'verb-particle-mismatch',
    severity: information ? DiagnosticSeverity.Information : DiagnosticSeverity.Warning,
  };
}

const PERSON = /(?:員|担当者|案内人|指導者|教師|先生|講師|監督|店主|管理人|客|兄|姉|弟|妹|父|母|祖父|祖母|夫|妻|彼|彼女|友人|知人|同僚|部下|上司|新人|さん|氏|君)$/u;
const RECEPTION = /(?:受付|窓口|事務局|事務所|案内所|管理室|管理所|交番|図書館|売店)$/u;
const TRAVEL_PLACE = /(?:受付|窓口|会場|売店|事務所|事務局|駅|商店|店|店舗|図書館|病院|公共施設|カウンター)$/u;
const GUIDANCE = /^(?:案内|説明|指示|指導|助言|紹介|推薦|指図)$/u;
const FROM_OBJECT = /(?:包帯|ガーゼ|絆創膏|手袋|鍵|本|工具|部品|電池|切符|カード|硬貨|写真|眼鏡|資料|領収書)$/u;
const STRUCTURE = /(?:橋|校舎|道路|街路|車道|歩道|水道|建物|堤防|工場|駅|高架|施設|屋根|外壁|階段)$/u;
const WORK = /(?:工事|補修|改修|復旧|点検|修理|修繕|取り壊し|撤去)$/u;
const WORK_STATE = new Set(['続く', '長引く', '始まる', '終わる', '進む']);
const CONTAINER = /(?:箱|容器|瓶|びん|筒|ボトル|ケース|鍋|ポット|水筒|やかん)$/u;
const PART = /^(?:蓋|ふた|栓|キャップ|取っ手|取手|持ち手)$/u;
const SCHEDULED = /(?:出発|到着|発売|公開|発表|開催|納品|締め切り|締切|期限|開演|上演|開幕|受付開始)$/u;
const DURATION = /^[0-9０-９〇零一二三四五六七八九十百千万数半]+(?:分|時間|日|日間|週|週間|か月|ヶ月|カ月|月|年|年間)$/u;
const LANDSCAPE = /(?:海辺|山間|山あい|海岸|湖畔|河畔|川辺|山麓|山裾|高原|丘陵|平野|沿岸|内陸|下町|郊外)$/u;
const SETTLEMENT = /^(?:町|街|市|村|集落|団地|住宅地|地区|地域|住宅街)$/u;
const LANDMARK = /(?:入口|入り口|出口|正門|改札口|改札|玄関|広場|会場|展望台|階段|噴水|鐘楼|ロビー|門前|橋のたもと|公園|駅前)$/u;
const COUNT_UNIT = /^[0-9０-９〇零一二三四五六七八九十百千万]+(?:人|名|個|枚|冊|台|回|世帯|泊|件|日|本|組|袋|箱|時間)$/u;
const AMOUNT = /^[0-9０-９〇零一二三四五六七八九十百千万億]/u;
const INDIVIDUAL_ROLE = /(?:店主|店長|館長|園長|校長|院長|会長|委員長|社長|持ち主|支配人)$/u;
const QUANTIFIABLE = /(?:温度|気温|湿度|水位|高さ|深さ|気圧|濃度|料金|値段|価格|速度|風速|音量|明るさ)$/u;
const DIMENSION = new Set(['高い', '低い', '強い', '弱い', '短い', '長い', '深い', '浅い', '速い', '遅い', '大きい', '小さい', '明るい', '暗い', '濃い', '薄い']);
const FORM = /(?:用紙|書類|契約書|同意書|申込書|申請書|受領書|署名欄|記名欄|欄外|台帳|名簿|帳票)$/u;
const ACCESS = /(?:[東西南北]口|入口|入り口|出口|出入口|門|扉|ドア|シャッター|窓)$/u;
const RELATIVE_PLACE = /^(?:向かい|向こう|対岸|正面|隣|反対側)$/u;
const GEOGRAPHY = /(?:山|丘|島|峰|半島|岬)$/u;
const VIEW_PART = /^(?:頂上|山頂|稜線|姿|輪郭|斜面|頂|灯り)$/u;
const PHONE = /(?:電話|スマホ|スマートフォン|携帯端末|端末|子機|無線機|トランシーバー|インターホン)$/u;
const MEASUREMENT = /^[0-9０-９〇零一二三四五六七八九十百千万半]+(?:歳|才|分|時間|日|週|か月|ヶ月|月|年|割|パーセント|％|円|人|名|個|本|枚|グラム|キロ(?:グラム|メートル)?|ミリ(?:メートル)?|センチ(?:メートル)?|メートル|度|リットル)$/u;
const USE_PURPOSE = /(?:散水|灌水|洗浄|洗濯|清掃|冷却|消毒|加熱|照明|栽培)$/u;
const ATTACHMENT_SITE = /(?:穴|壁|面|天井|支柱|床|枠|台座|ばね受け)$/u;
const ROUTE_ENDPOINT = /(?:駅|会場|施設|広場|住宅|自宅|町|村|市|空港|港|学校|病院|公園|店|ビル|入口|出口|口|前)$/u;
const ROUTE_EXTENT = /^(?:分|区間|距離|道のり|所要時間|交通費|運賃|乗車券)$/u;
const STANDARD = /(?:矢印|指示|手順|案内|標識|規則|規程|規約|基準|順序|指針|命令|指図)$/u;
const STANDARD_PREDICATE = /^(?:従う|基づく|もとづく|即する|準じる|則る)$/u;
const ATTAINMENT_POINT = /(?:線|点|上限|下限|水準|目盛り|温度|速度|高度|数量|数|額|値|距離|頂上|終点|レベル)$/u;
const EXPLANATORY_TOPIC = /(?:原因|理由|要因|根拠|責任|問題|論点|焦点|狙い|重点|真意)$/u;
// 「期間を限り」は期間そのものに上限を設ける他動詞の用法なので除く。
const LIMITED_TIME = /(?:時|日|時間帯|シーズン|年度|曜日)$/u;
const DEADLINE = /(?:(?:当日|翌日|本日|今日|明日|今週|今月|今季|今期|今年|今学期|営業時間|受付時間|勤務時間)中|(?:年|月|週|日)内)$/u;
const COMPLETION = /^(?:仕上げる|終える|終わる|納める|返す|届ける|出す|送る|支払う|提出|納品|返信|返却|返送|完了|精算|発送|決済)$/u;
const PRECEDING_EVENT = /^(?:郵送|発送|配布|配達|提出|送信|印刷|公開|発表|開封|締結|改訂|処分|廃棄)$/u;
const DECISION = /^(?:断念|中止|延期|取り消し|取消し|見送り)$/u;
const ASSISTANCE = /^(?:協力|援助|支援|助力|応援|手助け)$/u;
const SERVICE_ROLE = /(?:運転手|船員|消防士|整備士|警備員|看護師|管理会社)$/u;

function checkNounObject(context: ParticleTokenContext, token: Token, head: string, next: number, predicate?: string): ParticleFinding | undefined {
  const { tokens } = context;
  if (STANDARD_PREDICATE.test(predicate ?? '') ||
      (/^(?:達する|達す)$/u.test(predicate ?? '') && ATTAINMENT_POINT.test(head))) {
    return fix(token, 'に', '従う基準や到達点は「に」で示します。');
  }
  if (predicate === 'ある') {
    const topicMarker = nominal(context, context.index, -1, true).edge;
    if (particleAt(context, topicMarker, 'は') && EXPLANATORY_TOPIC.test(nominal(context, topicMarker, -1).surface)) {
      return fix(token, 'に', '原因や理由がどこにあるかを述べる場合は「に」を使います。');
    }
  }
  if (predicate === '限る' && tokens[next].surface === '限り' && LIMITED_TIME.test(head) && tokens[step(context, next)]?.surface === '、') {
    return fix(token, 'に', '適用する時期を「その時だけ」と限定する場合は「に限り」を使います。', true);
  }
  if (predicate && DEADLINE.test(head)) {
    const aspect = tokens[step(context, next)];
    if (COMPLETION.test(predicate) || /^(?:きる|切る|終える|終わる)$/u.test(aspect?.baseForm ?? '')) {
      return fix(token, 'に', '行為を終える期限を示す場合は「に」を使います。', true);
    }
  }
  // 「加熱を利用する」など方式そのものを対象に取る場合もある。用途の直後の「利用する」は含めない。
  if (predicate && USE_PURPOSE.test(head) && /^(?:使う|用いる)$/u.test(predicate)) {
    return fix(token, 'に', '材料や道具の用途を示す場合は「に」を使います。', true);
  }
  if (predicate && ATTACHMENT_SITE.test(head) && /^(?:取り付ける|取りつける|取付ける|固定|装着|取り付け)$/u.test(predicate)) {
    return fix(token, 'に', '部品などを取り付ける先を示す場合は「に」を使います。', true);
  }
  if (/^(?:比べる|較べる|比較)$/u.test(predicate ?? '') && /^(?:前回|前日|前月|前年|前年度|昨年|従来|平年)$/u.test(head)) {
    if (particleAt(context, nominal(context, context.index, -1, true).edge, 'と', 'や', 'に')) return;
    const following = tokens[step(context, next)];
    const after = following?.baseForm === 'する' ? tokens[step(context, step(context, next))] : following;
    if (after?.surface === 'て' || tokens[next]?.surface.endsWith('べて')) {
      return fix(token, 'と', '基準にする時期と比べる意味なら「と」を使います。', true);
    }
  }
  const eventMarker = step(context, next);
  if (PRECEDING_EVENT.test(tokens[next]?.surface ?? '') && tokens[next].posDetail1 === 'サ変接続' &&
      particleAt(context, eventMarker, 'に') && predicateAt(context, step(context, eventMarker)) === '先立つ') {
    return fix(token, 'の', '「先立つ」の直前で行為の対象を示す場合は「の」で名詞につなぎます。', true);
  }
  return undefined;
}

// 句読点、除外範囲、引用を越えず、複合助詞と同形の動詞を近くの述語で区別する。
function phraseTail(context: ParticleTokenContext, next: number): string {
  let text = '';
  for (let i = next; i >= 0 && text.length < 24; i = step(context, i)) {
    const word = context.tokens[i];
    if (word.pos === '記号' || (i !== next && word.start !== context.tokens[i - 1].end)) break;
    text += word.surface;
  }
  return text;
}

function connectiveCase(context: ParticleTokenContext, token: Token, head: string, next: number): ParticleFinding | undefined {
  const { tokens, index } = context;
  const prefix = token.surface;
  if (prefix !== 'にとって' && !/^(?:つい|対し|通じ|除い|伴い|問わ|比べ|よっ|わたっ|基|加え)/u.test(tokens[next].surface)) return;
  const tail = phraseTail(context, next);
  const change = (replacement: string, form: string) =>
    fix(token, replacement, `前後の語の関係を「${form}」で表すか確認してください。`, true);
  if (prefix === 'が' && /^対して/u.test(tail)) return change('に', 'に対して');
  if (prefix === 'が' && /^加え(?:[一-龠ァ-ヶ０-９0-9]{1,8})(?:も|まで|が)/u.test(tail) &&
      !PERSON.test(head) && tokens[next].baseForm === '加える') return change('に', 'に加え');
  if (prefix === 'が' && /^よって(?![いきく]|来|行|み|たか)/u.test(tail)) return change('に', 'によって');
  if (prefix === 'に') {
    if (/^基に(?:し[たて]|す[るれ]|[一-龠ァ-ヶ])/u.test(tail) && !/^(?:元|基|もと)$/u.test(head)) return change('を', 'を基に');
    if (/^問わず/u.test(tail) && !PERSON.test(head)) return change('を', 'を問わず');
    if (/^除いて(?![いおくも]|下さ)/u.test(tail)) return change('を', 'を除いて');
    if (/^通じて(?![いおきく]|来|行[かきくけこっ]|み|も|は|の|る|な)/u.test(tail) && tail.length > 3) return change('を', 'を通じて');
    if (/^通じた(?:周知|広報|連絡|情報発信|発信|告知|宣伝|募集|案内|通知)/u.test(tail) &&
        /(?:報|新聞|雑誌|放送|テレビ|ラジオ|サイト|メール|広報誌|媒体)$/u.test(head)) return change('を', 'を通じた');
  }
  if (prefix === 'にとって' && !PERSON.test(head) && /(?:争っ|争う|対立|論争|意見が分かれ|議論が続)/u.test(tail) &&
      !/(?:住民|団体|会社|政府|企業|国|地域|市民|学校|家庭|家族|人|側|私|我々)$/u.test(head)) return change('をめぐって', 'をめぐって');
  if (prefix !== 'を') return;
  if (/^ついて(?:は|.*(?:議論|調[べ査]|尋ね|聞|説明|相談|検討|話し合|知り|公表|報告|問[い合]))/u.test(tail) &&
      !/(?:嘘|うそ|杖|手|肘|膝|ひざ|ため息|溜息|隙|虚|確信|核心|的|弱点|急所)$/u.test(head)) return change('に', 'について');
  if (/^わたって/u.test(tail) && /(?:年|月|日|回|度|週|間|キロ|メートル|km|世代|世紀|時間|分|秒|地域|区間|全域)$/u.test(head)) return change('に', 'にわたって');
  if (/^伴い/u.test(tail) && /(?:移転|工事|変更|増加|減少|拡大|縮小|開設|開通|改正|改定|廃止|新設|移行|導入|運休|終了|再開)$/u.test(head) &&
      /(?:変[わ更]|増[えや]|減[りら]|閉[め鎖]|休[止業館]|移転|切り替|なくな|消[えし])/u.test(tail)) return change('に', 'に伴い');
  if (/^比べて[^、。]{1,10}(?:は|が)/u.test(tail) && !/(?:つ|者|方|品|案|点|種類|社|ら|など)$/u.test(head) &&
      !particleAt(context, nominal(context, index, -1, true).edge, 'と', 'や', 'に')) return change('に', 'に比べて');
  return undefined;
}

// 主体になりにくい物や現象と、経路になりにくい目的物を区別する。
// 「窓を係員が閉めた」のような倒置、「機械が壊した部品」のような連体節は保つ。
const OPENING = /(?:戸|扉|ドア|窓|門|窓口|改札|出入口|入口|シャッター|遮断機|ふた|蓋)$/u;
const VOICE_PAIRS: readonly [marker: string, nouns: RegExp, verb: string, replacement: string][] = [
  ['が', /(?:機|器|端末|装置|機械|時計|家具|机|椅子|屋根|窓|扉|設備|車|模型|ラジコン|ラジオ|テレビ|カメラ|パソコン|鍵|玩具|おもちゃ)$/u, '壊す', '壊れる'],
  ['が', OPENING, '閉める', '閉まる'],
  ['が', OPENING, '開ける', '開く'],
  ['が', /(?:音|声|拍手|歓声|雨|雪|風|雷|霧|天気|猛暑|寒さ|暑さ|渋滞|停滞|混乱|混雑|遅れ|遅延|不足|不振|障害|不調|低迷|停電|断水)$/u, '続ける', '続く'],
  ['が', /(?:時計|アラーム|心臓|呼吸|出血|鼻血|エンジン|モーター|車|音楽|放送|水道|電気|ガス|流れ|振動|機械)$/u, '止める', '止まる'],
  ['が', /(?:作品|寄付金?|募金|会費|資金|署名|意見|感想|要望|質問|回答|資料|情報|票|注目|視線)$/u, '集める', '集まる'],
  ['が', /(?:日程|住所|予算|仕事|公演日|日時|日取り|予定|方針|会場|行き先|目的地|価格|金額|費用|開催日|期日|期限|配属先)$/u, '決める', '決まる'],
  ['が', /(?:野菜|肉|魚|人参|にんじん|大根|豆|芋|じゃがいも|かぼちゃ|具材|根菜|里芋|煮物)$/u, '煮る', '煮える'],
  ['が', /(?:問題|難問|疑問|謎|方程式|暗号|設問|課題)$/u, '解く', '解ける'],
  ['が', /(?:雪|氷|砂糖|塩|薬|粉|チョコレート|バター|ろう|蝋)$/u, '溶かす', '溶ける'],
  ['が', /(?:棒|枝|骨|竿|傘|針|鉛筆|柱|芯|アンテナ|バット)$/u, '折る', '折れる'],
  ['が', /(?:板|窓|ガラス|皿|瓶|花瓶|器|鏡|コップ|茶碗|画面|氷)$/u, '割る', '割れる'],
  ['が', /(?:容器|箱|瓶|鉢|皿|本|棚|荷物|財布|鍵|石|蓋|帽子|看板|部品|額縁)$/u, '落とす', '落ちる'],
  ['が', /(?:残高|残量|所持金|貯金|人口|数量|人数|件数|収入|体重|在庫|水量|売上|売上高)$/u, '減らす', '減る'],
  ['が', /(?:住宅|店舗|建物|利用者数|台数|人口|数量|人数|件数|収入|体重|在庫|水量|売上|売上高)$/u, '増やす', '増える'],
  ['が', /(?:講演|会議|公演|授業|講義|演奏会|試合|放送|工事|作業|式典|行事|上映|訓練)$/u, '始める', '始まる'],
  ['が', /(?:明かり|灯り|光|照明|電灯|ライト|電気|火|炎|音|文字|記録|映像|データ|画像|ファイル)$/u, '消す', '消える'],
  ['が', /(?:板|棒|柱|軸|針|パイプ|釘|金具|車輪|レール|フレーム)$/u, '曲げる', '曲がる'],
  ['が', /(?:金具|留め具|部品|蓋|ふた|ボタン|ベルト|ねじ|ネジ|鎖|チェーン|車輪|扉)$/u, '外す', '外れる'],
  ['が', /(?:小包|郵便物|荷物|手紙|封筒|はがき|商品|書類|通知|メール|招待状|贈り物)$/u, '届ける', '届く'],
  ['が', /(?:茶|水|ジュース|ビール|酒|飲み物|料理|スープ|部屋|庫内|体|足先)$/u, '冷やす', '冷える'],
  ['が', /(?:布団|洗濯物|衣類|シャツ|タオル|靴|髪|床|塗料|土|泥|インク)$/u, '乾かす', '乾く'],
  ['が', /(?:窓|壁|床|ガラス|靴|服|上着|布団|手|シャツ|机|車体|画面)$/u, '汚す', '汚れる'],
  ['が', /(?:電車|列車|バス|便|飛行機|出発|到着|開始|開演|納期|配送)$/u, '遅らせる', '遅れる'],
  ['が', /(?:故障|不具合|不調|異常|誤り|間違い|欠陥|時計|機械|端末|車)$/u, '直す', '直る'],
  ['が', /(?:鍵|財布|手帳|携帯|スマホ|眼鏡|指輪|荷物|落とし物|書類|資料|本|原因|解決策|証拠)$/u, '見つける', '見つかる'],
  ['が', /(?:温度|気温|室温|湿度|水位|数値|血圧|価格|料金|物価|気圧|速度|音量|濃度)$/u, '上げる', '上がる'],
  ['が', /(?:温度|気温|室温|湿度|水位|数値|血圧|価格|料金|物価|気圧|速度|音量|濃度)$/u, '下げる', '下がる'],
  ['が', /(?:紙|袋|布|膜|シート|幕|障子|服|封筒|網|靴下)$/u, '破る', '破れる'],
  ['が', /(?:車|バイク|ボール|船|荷物|箱|石|台車|自転車)$/u, 'ぶつける', 'ぶつかる'],
  ['が', /(?:パン|肉|魚|餅|クッキー|ケーキ|生地|ピザ|芋|野菜|菓子)$/u, '焼く', '焼ける'],
  ['を', OPENING, '閉まる', '閉める'],
  ['を', /(?:本|帳|冊子|ノート|日記|教科書|辞書|ファイル|新聞|雑誌|画面)$/u, '閉まる', '閉じる'],
  ['を', /(?:弟|妹|息子|娘|両親|家族|子ども|子供|赤ちゃん|友人|同僚|兄|姉|父|母|夫|妻)$/u, '起きる', '起こす'],
  ['を', /(?:野菜|肉|魚|人参|にんじん|大根|豆|芋|じゃがいも|かぼちゃ|具材|根菜|里芋|煮物)$/u, '煮える', '煮る'],
  ['を', /(?:砂糖|塩|氷|薬|錠剤|粉|粉末|バター|チョコレート|金属|絵の具)$/u, '溶ける', '溶かす'],
  ['を', /(?:機|器|端末|装置|機械|時計|家具|机|椅子|窓|扉|車|模型|ラジオ|テレビ|カメラ|パソコン|鍵|玩具|おもちゃ)$/u, '壊れる', '壊す'],
  ['を', /(?:日時|日程|予定|方針|会場|行き先|目的地|価格|金額|開催日|期日|期限|順番|順序|役割|計画|内容|方法)$/u, '決まる', '決める'],
  ['を', /(?:寄付金?|募金|会費|資金|署名|意見|回答|資料|試料|標本|情報|証拠|切手|写真|本|作品|票|注目|視線)$/u, '集まる', '集める'],
  ['を', /(?:時計|アラーム|エンジン|モーター|車|音楽|放送|水道|電気|ガス|機械|扇風機|装置|作業|運転)$/u, '止まる', '止める'],
  ['を', /(?:無駄|むだ|費用|支出|経費|予算|在庫|量|数|負担|時間|体重|人員|損失)$/u, '減る', '減らす'],
  ['を', /(?:活動|事業|作業|調査|仕事|練習|準備|勉強|営業|工事|授業|演奏|会議|試合|研究|運動)$/u, '始まる', '始める'],
  ['を', /(?:活動|事業|作業|調査|仕事|練習|補修|勉強|営業|工事|研究|運動)$/u, '続く', '続ける'],
  ['を', /(?:板|棒|柱|針|パイプ|釘|金具|針金|線|腕|膝|腰|肘)$/u, '曲がる', '曲げる'],
  ['を', /(?:金具|留め具|部品|蓋|ふた|ボタン|ベルト|ねじ|ネジ|眼鏡|メガネ|帽子|手袋|マスク|指輪)$/u, '外れる', '外す'],
  ['を', /(?:小包|郵便物|荷物|手紙|封筒|商品|書類|通知|本|弁当|贈り物|資料|花束)$/u, '届く', '届ける'],
  ['を', /(?:茶|水|ジュース|ビール|酒|飲み物|料理|スープ|スイカ|すいか|果物|体|頭)$/u, '冷える', '冷やす'],
  ['を', /(?:布団|洗濯物|衣類|シャツ|タオル|靴|髪|床|塗料|インク)$/u, '乾く', '乾かす'],
  ['を', /(?:窓|壁|床|靴|服|上着|布団|手|シャツ|机|車体|画面)$/u, '汚れる', '汚す'],
  ['を', /(?:出発|到着|開始|開演|納期|予定|時刻|時間|日程|提出|発送|締切)$/u, '遅れる', '遅らせる'],
  ['を', /(?:故障|不具合|不調|異常|誤り|間違い|欠陥|時計|機械|端末|車|癖|姿勢)$/u, '直る', '直す'],
  ['を', /(?:鍵|財布|手帳|指輪|荷物|書類|資料|本|書|原因|解決策|証拠|店|場所|仕事)$/u, '見つかる', '見つける'],
  ['を', /(?:石|岩|箱|荷物|机|椅子|板|車|家具|棒|蓋|容器|袋)$/u, '持ち上がる', '持ち上げる'],
  ['を', /(?:温度|気温|室温|湿度|水位|数値|価格|料金|気圧|速度|音量|濃度|頭)$/u, '下がる', '下げる'],
  ['を', /(?:膝|肘|腕|足|手|頭|肩|額|腰|体|車|自転車|ボール|球|石|箱)$/u, 'ぶつかる', 'ぶつける'],
  ['を', /(?:順序|順番|予定|日程|方針|計画|方法|内容|色|場所|位置|設定|向き|名前|時間|速度)$/u, '変わる', '変える'],
  ['を', /(?:本|皿|靴|椅子|机|商品|品物|器|箱|石|果物|野菜|花|荷物|写真|カード|数字|文字|名前|資料|人形)$/u, '並ぶ', '並べる'],
  ['を', /(?:数|量|人員|距離|選択肢|人数|予算|時間|機会|収入|利益|在庫|資産|生産性|頻度|種類|面積|割合|枠|店舗)$/u, '増える', '増やす'],
  ['を', /(?:明かり|灯り|光|照明|電灯|ライト|電気|火|炎|字|音|文字|記録|映像|動画|番組|音声|データ|履歴|画像|ファイル|書き込み|メモ|写真)$/u, '消える', '消す'],
  ['を', /(?:財布|鍵|金|硬貨|小銭|紙幣|札|帽子|眼鏡|手袋|鞄|携帯|スマホ|端末|石|瓶|卵|荷物|荷|本|筆|鉛筆|ペン|皿|缶|指輪|切符|定期券)$/u, '落ちる', '落とす']
];
const VOICE_BY_VERB = new Map<string, (typeof VOICE_PAIRS[number])[]>();
for (const pair of VOICE_PAIRS) {
  const entries = VOICE_BY_VERB.get(pair[2]) ?? [];
  entries.push(pair);
  VOICE_BY_VERB.set(pair[2], entries);
}

// この組で置換先となる一段・カ行・サ行・ラ行五段の活用。タ形・テ形の
// 濁点が変わる場合だけ、助動詞・接続助詞まで置換範囲に含める。
function voiceForm(base: string, verb: Token, suffix?: Token): { replacement: string; end: number } | undefined {
  const stem = base.slice(0, -1);
  const end = verb.end;
  if (verb.surface === verb.baseForm) return { replacement: base, end };
  if (!suffix || suffix.start !== end) return;
  const [past, continuative, conditional, negative] = /(?:[えめれべじちけせげ]る|煮る)$/u.test(base) ? ['', '', 'れ', ''] :
    base.endsWith('る') ? ['っ', 'り', 'れ', 'ら'] :
    base.endsWith('く') ? ['い', 'き', 'け', 'か'] : ['し', 'し', 'せ', 'さ'];
  if (/^連用/u.test(verb.conjugationForm) && (suffix.conjugation === '特殊・タ' || suffix.posDetail1 === '接続助詞') &&
      /^[たてだで]$/u.test(suffix.surface)) {
    const voiced = suffix.surface === 'だ' || suffix.surface === 'で';
    return { replacement: stem + past + (voiced ? (suffix.surface === 'だ' ? 'た' : 'て') : ''), end: voiced ? suffix.end : end };
  }
  if (verb.conjugationForm === '連用形' && /^(?:ます|そう|たい|ながら|直す|次第|続ける)$/u.test(suffix.baseForm)) {
    return { replacement: stem + continuative, end };
  }
  if (verb.conjugationForm === '仮定形' && suffix.surface === 'ば') return { replacement: stem + conditional, end };
  if (verb.conjugationForm === '未然形' && /^(?:ない|ぬ)$/u.test(suffix.baseForm)) return { replacement: stem + negative, end };
  return undefined;
}

function checkVoice(context: ParticleTokenContext, token: Token, head: string, next: number): ParticleFinding | undefined {
  if (token.posDetail1 !== '格助詞' || !/^[がを]$/u.test(token.surface)) return;
  const { tokens, index } = context;
  let i = next;
  for (let count = 0; i >= 0 && count < 4 && !tokens[i].isVerb(); count++) {
    const word = tokens[i];
    // 手段・移動先・副詞句は許すが、別の主語や目的語、節境界をまたがない。
    if (word.isNoun()) {
      const phrase = nominal(context, i - 1, 1, true);
      if (phrase.edge - i > 6) return;
      // 「冷蔵庫でよく冷えた」の「で」は助動詞と解析される場合がある。
      const marker = particleAt(context, phrase.edge, 'で', 'に', 'へ', 'から', 'まで') ||
        tokens[phrase.edge]?.surface === 'で' && /^(?:よく|自然|十分|急|突然)$/u.test(tokens[phrase.edge + 1]?.surface);
      if (marker || /(?:週間|時間|日|年|分|秒|か月|ヶ月|どおり|通り|のため)$/u.test(phrase.surface)) {
        i = marker || particleAt(context, phrase.edge, 'も') ? step(context, phrase.edge) : phrase.edge;
        continue;
      }
    }
    if (!word.isAdverb() && !(word.pos === '形容詞' && word.surface.endsWith('く')) &&
        !/^(?:突然|急|自然|勝手|無事|十分|に|も|ずつ|[一二三四五六七八九十百０-９0-9]+つ?)$/u.test(word.surface)) return;
    i = step(context, i);
  }
  const verb = tokens[i];
  if (!verb?.isVerb()) return;
  const pairs = VOICE_BY_VERB.get(verb.baseForm);
  if (!pairs) return;
  // 「餌を目当てに」の「を」は「集める」の目的語ではない。
  const purpose = verb.baseForm === '集める' && /(?:鳥|猫|犬|動物|人々|観光客|見物客|客)$/u.test(head) &&
    tokens[index - 2]?.surface === 'に' && tokens[index - 3]?.surface === '目当て' &&
    particleAt(context, index - 4, 'を') && tokens[index - 4].end + '目当てに'.length === tokens[index - 1].start;
  const pair = pairs.find(([marker, nouns]) => token.surface === marker && (purpose || nouns.test(head)));
  if (!pair) return;
  if (token.surface === 'が') {
    let before = purpose ? step(context, index - 4, -1) : nominal(context, index, -1, true).edge;
    for (let count = 0; before >= 0 && count < 6; count++, before = step(context, before, -1)) {
      if (tokens[before].pos === '記号' || tokens[before].isVerb()) break;
      if (particleAt(context, before, 'を')) return;
      // 「私でも扉が開けた」のように、能力を表す「開ける」も「が」を取る。
      if (verb.baseForm === '開ける' && particleAt(context, before, 'でも', 'なら', 'も')) return;
    }
  }
  const suffix = step(context, i);
  const form = voiceForm(pair[3], verb, tokens[suffix]);
  if (!form) return;
  const following = tokens[verb.surface === verb.baseForm ? suffix : step(context, suffix)];
  // 「窓が閉めてある」は意図的な動作の結果を述べるため、他動詞でよい。
  if (token.surface === 'が' && tokens[suffix]?.surface === 'て' && /^(?:ある|有る|おく|置く)$/u.test(following?.baseForm ?? '')) return;
  // 接続助詞の後ろの名詞は次の節に属する。「壊した部品」のような連体節だけを除く。
  if (tokens[suffix]?.posDetail1 !== '接続助詞' && tokens[suffix]?.surface !== '次第' &&
      following?.isNoun() && !/^(?:の|ため|ので|とき|時|まま|直後|せい|こと|間|瞬間|前|後|あと|予定|時間|時期|理由|方法|動機|方針)$/u.test(following.surface)) return;
  return fix(verb, form.replacement, '動作を受ける物と、自然に変化する物のどちらを指すか確認してください。', true, form.end);
}

function checkLocalCase(context: ParticleTokenContext, token: Token, head: string, next: number): ParticleFinding | undefined {
  const verb = context.tokens[next];
  const after = context.tokens[step(context, next)];
  if (token.surface === 'を' && verb.isVerb() && !/^(?:れる|られる|せる|させる)$/u.test(after?.baseForm ?? '')) {
    if (verb.baseForm === '異なる' && (!after?.isNoun() || /^(?:こと|の|場合)$/u.test(after.surface) ||
        /^(?:従来|前回|前年|予想|想定)$/u.test(head))) {
      return fix(token, 'と', '比較する相手は「と」で示します。', true);
    }
    if (verb.baseForm === '恵まれる' && /(?:天候|天気|晴天|好天|友人|家族|仲間|友達|機会|人材|環境|自然|才能|運|条件|縁|資源|出会い)$/u.test(head) ||
        verb.baseForm === '沿う' && verb.surface === '沿っ' && after?.surface === 'て') {
      return fix(token, 'に', 'この述語で基準や対象を示すときは「に」を使います。', true);
    }
    if (verb.baseForm === 'できる' && head === 'こと' && !/^(?:限り|かぎり|だけ)$/u.test(after?.surface ?? '') &&
        context.tokens[step(context, step(context, context.index, -1), -1)]?.isVerb()) {
      return fix(token, 'が', '可能な動作を「〜ことができる」で表します。', true);
    }
    if (verb.baseForm === 'すぎる' && after?.baseForm === 'ない' &&
        /(?:例|一部|一端|一環|一員|代表|手段|噂|うわさ|仮説|推測|可能性|助手|見習い|学生|素人|一人|個人|参考|目安|だけ|のみ|ばかり)$/u.test(head)) {
      return fix(token, 'に', '範囲や程度を限定する場合は「にすぎない」を使います。', true);
    }
    if (verb.baseForm === 'する' && /^(?:[春夏秋冬]|平日|休日|初日|初回|初めて|はじめて|子ども|子供|新人|素人|初心者|[一-龠]{1,4}車)$/u.test(head) &&
        /^しては(?!いけ|なら|だめ|駄目|禁止|困)[一-龠]/u.test(phraseTail(context, next))) {
      return fix(token, 'に', '予想との違いを表す場合は「にしては」を使います。', true);
    }
  }
  if (token.surface === 'に' && /(?:代金|料金|利用料|診察料|使用料|手数料|入場料|会費|費用|修理費|旅費|学費|医療費|運賃|賃金|家賃|給料|税金|報酬)$/u.test(head) &&
      /^(?:支払う|払う|納める)$/u.test(verb.baseForm) && !/^(?:れる|せる)$/u.test(after?.baseForm ?? '')) {
    return fix(token, 'を', '支払う金額や料金を示すときは「を」を使います。', true);
  }
  if (token.surface === 'に' && /(?:広場|公園|校庭|店|会場|教室|和室|広間|木陰|中庭|駅|室内|屋外|会館|ロビー|玄関|図書館|講堂)$/u.test(head) &&
      /^[^、。がは]{1,12}(?:と待ち合わ|を(?:食べ|習[いうっ]|学[ぶびん]|練習し|演奏し))/u.test(phraseTail(context, next))) {
    return fix(token, 'で', '活動の場所を示す場合は「で」を使います。', true);
  }
  if (token.surface === 'で' && /^(?:隣|入り口|入口|出口|向かい|突き当たり|中|奥|手前|そば|横|脇)$/u.test(head) &&
      /^[^、。をがは]{1,12}が(?:[一二三四五六七八九十百０-９0-9]+[人匹個枚本台軒羽])?(?:ある|あった|あります|いる|いた|います)/u.test(phraseTail(context, next))) {
    return fix(token, 'に', '物や人が存在する位置を示す場合は「に」を使います。', true);
  }
  if (token.surface === 'に' && PERSON.test(head) && /^(?:[二三四五２-５2-5]人で|口論にな|言い争いにな)/u.test(phraseTail(context, next))) {
    return fix(token, 'と', '一緒に行動した相手を示す場合は「と」を使います。', true);
  }
  if (token.surface === 'と' && /(?:班|組|グループ|部門|種類|チーム)$/u.test(head) &&
      /^(?:分かれ|分け)/u.test(phraseTail(context, next)) &&
      /[一二三四五六七八九十百０-９0-9]+(?:つ)?の/u.test(nominal(context, context.index, -1, true).surface)) {
    return fix(token, 'に', '分割の結果を示す場合は「に」を使います。', true);
  }
  if (token.surface === 'を' && /(?:便|列車|運航|運行|試合|公演|行事|講演|演奏会|大会)$/u.test(head) &&
      /^(?:運休|延期|欠航|中止|中断)にな/u.test(phraseTail(context, next))) {
    return fix(token, 'が', '状態が変わった対象を「が」で示します。', true);
  }
  return undefined;
}

function checkCompoundParticle(context: ParticleTokenContext, token: Token, head: string, next: number): ParticleFinding | undefined {
  const { tokens } = context;
  const suffix = tokens[next];
  if (!suffix || token.end !== suffix.start) {
    return undefined;
  }
  const connective = connectiveCase(context, token, head, next) ?? checkLocalCase(context, token, head, next) ??
    checkVoice(context, token, head, next);
  if (connective) return connective;
  if (token.surface === 'にとって' && suffix.surface === 'の' && particleAt(context, step(context, next), 'は')) {
    return fix(token, 'にとって', '立場を表す「にとって」に「は」を直接続けます。', false, suffix.end);
  }
  if (/^(?:に関する|についての|に対する)$/u.test(token.surface) &&
      /^(?:について|に関して|に対して)$/u.test(suffix.surface) && tokens[step(context, next)]?.isNoun()) {
    return fix(token, token.surface, '後ろの名詞に係る連語の重なりを確認してください。', false, suffix.end);
  }
  if (token.surface === 'が' && suffix.surface === '頼り' && particleAt(context, step(context, next), 'に') &&
      tokens[step(context, step(context, next))]?.baseForm === 'する' && !PERSON.test(head)) {
    return fix(token, 'を', '頼りにする対象を示す場合は「を」を使います。', true);
  }
  if (token.surface === 'の' && MEASUREMENT.test(head) && /^(?:未満|以上|以下|以内|超)$/u.test(suffix.surface)) {
    return fix(token, suffix.surface, '数量の上限や下限を示す語は、数量に直接続けます。', false, suffix.end);
  }
  if (token.surface === 'に対して' && particleAt(context, next, 'の')) {
    const predicate = step(context, next);
    // 連体修飾を受ける名詞の一部として動詞が使われる可能性を残す。
    if (tokens[predicate]?.isVerb() && mainPredicateEnds(context, predicate, true)) {
      return fix(token, token.surface, '「に対して」が述語にかかる場合は「の」を続けません。', false, suffix.end);
    }
  }
  if (token.surface === 'に' && suffix.pos === '形容詞' && DIMENSION.has(suffix.baseForm) && MEASUREMENT.test(head) &&
      particleAt(context, nominal(context, context.index, -1).edge, 'より')) {
    return fix(token, suffix.surface, '比較で差を表す数量は、形容詞に直接つなぎます。', false, suffix.end);
  }
  if (token.surface === 'に' && DECISION.test(head) && suffix.baseForm === 'する') {
    const event = tokens[step(context, context.index, -1)];
    if (event.end === token.start && particleAt(context, step(context, context.index - 1, -1), 'を')) {
      return fix(event, event.surface, '対象を「を」で示した場合は、行為の名詞に直接「する」を続けます。', false, token.end);
    }
  }
  return undefined;
}

function checkPassiveAgent(context: ParticleTokenContext, token: Token, next: number): ParticleFinding | undefined {
  const { tokens } = context;
  const connective = step(context, next);
  const joiner = tokens[connective];
  if (tokens[next]?.surface !== 'よっ' || !joiner?.isParticle() || joiner.surface !== 'て') {
    return undefined;
  }
  let index = step(context, connective);
  if (tokens[index]?.posDetail1 === 'サ変接続') {
    index = step(context, index);
  }
  const verb = tokens[index];
  const passive = tokens[step(context, index)];
  if (verb?.isVerb() && passive?.posDetail1 === '接尾' && /^(?:れる|られる)$/u.test(passive.baseForm)) {
    return fix(token, 'に', '受身の文で行為をした人や組織を示す場合は「によって」を使います。');
  }
  return undefined;
}

function predicateAfterDuration(context: ParticleTokenContext, index: number): string | undefined {
  let duration = '';
  for (let i = index; i >= 0 && duration.length < 16; i = step(context, i)) {
    const token = context.tokens[i];
    if (DURATION.test(duration)) {
      const predicate = predicateAt(context, i);
      if (predicate) {
        return predicate;
      }
    }
    if (token.pos !== '名詞') {
      break;
    }
    duration += token.surface;
  }
  return undefined;
}

function checkObjectMarker(context: ParticleTokenContext, token: Token, head: string, next: number, predicate?: string): ParticleFinding | undefined {
  const { tokens } = context;
  const following = step(context, next);
  if (predicate === '悩ます' && tokens[following]?.baseForm === 'れる' &&
      !/(?:頭|心|胸|身|神経|人|者|員|家族|たち|達)$/u.test(head) && !PERSON.test(head)) {
    return fix(token, 'に', '悩まされる原因を示す場合は「に」を使います。', true);
  }
  const direct = predicate ?? (tokens[next]?.posDetail1 === 'サ変接続' && tokens[following]?.baseForm === 'できる'
    ? tokens[next].surface : undefined);
  if (direct && requiresDative(head, direct)) {
    const suffix = tokens[next].isVerb() ? following : step(context, following);
    if (!/^(?:れる|られる|せる|させる)$/u.test(tokens[suffix]?.baseForm ?? '')) {
      return fix(token, 'に', 'この述語の対象や行き先を示す場合は「に」を使います。', true);
    }
  }
  if (particleAt(context, next, 'まで') && particleAt(context, step(context, next), 'に') && token.end === context.tokens[next].start) {
    return { ...fix(token, 'まで', '期限を「までに」で示す場合は、直前の「を」を省きます。', false, context.tokens[next].end), code: 'particle-sequence' };
  }
  if (predicate && /^(?:返す|渡す|届ける|差し出す|預ける)$/u.test(predicate) && RECEPTION.test(head)) {
    return fix(token, 'に', '返却先や受取先を表す場所には「に」を使います。');
  }
  if (PERSON.test(head) && context.tokens[next]?.pos === '名詞' && GUIDANCE.test(context.tokens[next].surface) &&
      particleAt(context, step(context, next), 'で')) {
    return fix(token, 'の', '案内や説明をした人を表す場合は「の」でつなぎます。');
  }
  if (PHONE.test(head) && predicate === '通話') {
    return fix(token, 'で', '通話に使う機器は手段を表す「で」につなぎます。');
  }
  if (/^(?:前|後|直前|直後)$/u.test(head) && predicate && /^(?:聞く|尋ねる|確かめる|確認|相談|連絡)$/u.test(predicate)) {
    const time = step(context, context.index, -1);
    const event = context.tokens[step(context, time, -1)];
    if (event?.isVerb()) {
      return fix(token, 'に', '聞く・連絡する時点を指定する意味なら「に」を使います。', true);
    }
  }
  return checkNounObject(context, token, head, next, predicate);
}

function checkDestinationMarker(context: ParticleTokenContext, token: Token, head: string, next: number, predicate?: string): ParticleFinding | undefined {
  if (token.surface === 'に' && predicate === '取り出す' && FROM_OBJECT.test(head)) {
    const origin = nominal(context, context.index, -1, true).edge;
    if (particleAt(context, origin, 'から')) {
      return fix(token, 'を', '取り出す物は「を」で示します。');
    }
  }
  if (token.surface === 'に' && QUANTIFIABLE.test(head) && DIMENSION.has(context.tokens[next]?.baseForm) &&
      context.tokens[next]?.pos === '形容詞' && context.tokens[next].surface.endsWith('く') &&
      predicateAt(context, step(context, next)) === 'なる') {
    return fix(token, 'が', '変化する量や状態は「が」で示します。');
  }

  const following = nominal(context, context.index, 1, true);
  if (!following.surface) {
    return undefined;
  }
  if (token.surface === 'へ' && ROUTE_ENDPOINT.test(head) && ROUTE_ENDPOINT.test(following.surface) &&
      particleAt(context, following.edge, 'まで')) {
    const genitive = step(context, following.edge);
    if (particleAt(context, genitive, 'の') && ROUTE_EXTENT.test(nominal(context, genitive, 1).surface)) {
      return fix(token, 'から', '範囲の始点を「から」、終点を「まで」で示します。');
    }
  }
  if (token.surface === 'へ' && (PERSON.test(head) || SERVICE_ROLE.test(head))) {
    const action = nominal(context, context.index, 1);
    if (ASSISTANCE.test(action.surface) && particleAt(context, action.edge, 'の') &&
        /^(?:おかげ|お陰|結果)$/u.test(context.tokens[step(context, action.edge)]?.surface ?? '')) {
      return fix(token, 'の', '協力した人を示すなら「の」を使います。その人への協力を指すなら「への」を使います。', true);
    }
  }
  const nextPredicate = predicateAt(context, step(context, following.edge));
  if (token.surface === 'へ' && TRAVEL_PLACE.test(head) && particleAt(context, following.edge, 'を') &&
      nextPredicate && /^(?:受け取る|受取る|引き取る|受領)$/u.test(nextPredicate)) {
    return fix(token, 'で', '受け取った場所を表す場合は「で」を使います。');
  }
  if (token.surface === 'へ' && LANDSCAPE.test(head) && SETTLEMENT.test(following.surface) &&
      particleAt(context, following.edge, 'で') && nextPredicate && /^(?:育つ|暮らす|住む|過ごす)$/u.test(nextPredicate)) {
    return fix(token, 'の', '町や集落がどこにあるかを示す場合は「の」でつなぎます。');
  }
  if (token.surface === 'に' && STRUCTURE.test(head) && WORK.test(following.surface) &&
      particleAt(context, following.edge, 'が', 'は') && nextPredicate && WORK_STATE.has(nextPredicate)) {
    return fix(token, 'の', '工事などの対象を表すなら「の」、作業が行われる場所を表すなら「で」も使えます。', true);
  }
  if (token.surface === 'に' && RELATIVE_PLACE.test(head) && particleAt(context, following.edge, 'が', 'は') &&
      nextPredicate === '見える') {
    const [land, part, extra] = following.surface.split('の');
    if (land && part && !extra && GEOGRAPHY.test(land) && VIEW_PART.test(part)) {
      return fix(token, 'の', '山などがどの方向にあるかを修飾する意味なら「の」でつなげます。', true);
    }
  }
  return undefined;
}

function checkLocationMarker(context: ParticleTokenContext, token: Token, head: string, next: number, predicate?: string): ParticleFinding | undefined {
  if (head === '耳' && (predicate === '澄ます' || predicate === '澄ませる' ||
      (predicate === '澄む' && context.tokens[step(context, next)]?.baseForm === 'せる'))) {
    return fix(token, 'を', '注意して聞くという意味では「耳を澄ます」「耳を澄ませる」を使います。');
  }
  if (FORM.test(head) && predicate && /^(?:署名|記名|サイン)$/u.test(predicate)) {
    return fix(token, 'に', '署名や記名を書き込む先を指定する場合は「に」を使います。', true);
  }
  if (ACCESS.test(head) && particleAt(context, next, 'は') && token.end === context.tokens[next].start &&
      /^(?:閉まる|開く|しまる|あく)$/u.test(predicateAt(context, step(context, next)) ?? '')) {
    return fix(token, 'は', '閉まるものが入口や扉そのものなら「では」を「は」にします。', true, context.tokens[next].end);
  }
  if (INDIVIDUAL_ROLE.test(head) && predicate && /^(?:片付ける|片づける|直す|修理|回収|撤去|掃除|拭く)$/u.test(predicate)) {
    let before = nominal(context, context.index, -1, true).edge;
    if (context.tokens[before]?.surface === '、') {
      before = step(context, before, -1);
    }
    if (particleAt(context, before, 'を')) {
      return fix(token, 'が', 'その役職の人が一人で行ったことを述べるなら、主語を表す「が」が使えます。', true);
    }
  }
  if (SCHEDULED.test(head) && /^(?:延期|繰り延べる|見送る)$/u.test(predicateAfterDuration(context, next) ?? '')) {
    return fix(token, 'を', '延期する対象なら「を」を使います。「で」を使う場合は延期を決めた場面を指すか確認してください。', true);
  }
  if (CONTAINER.test(head)) {
    const following = nominal(context, context.index, 1);
    if (PART.test(following.surface) && particleAt(context, following.edge, 'が', 'は') &&
        /^(?:見当たる|見つかる|壊れる|外れる|取れる)$/u.test(predicateAt(context, step(context, following.edge)) ?? '')) {
      return fix(token, 'の', '容器の一部を指す場合は「の」でつなぎます。', true);
    }
  }
  return undefined;
}

// 直後の副詞だけを読み飛ばす。受け身、使役、引用、別節には格を持ち越さない。
function argumentPredicate(context: ParticleTokenContext, first: number): string | undefined {
  const { tokens } = context;
  let i = first;
  for (let n = 0; n < 2 && tokens[i]; n++) {
    const word = tokens[i];
    const next = step(context, i);
    if (word.isAdverb() || word.pos === '形容詞' && word.surface.endsWith('く') ||
        /^(?:毎日|毎朝|毎晩|毎週|時々|しばしば|再度|偶然)$/u.test(word.surface)) {
      i = next;
    } else if ((word.posDetail1 === '形容動詞語幹' || /^(?:順番|順|一斉)$/u.test(word.surface)) && tokens[next]?.surface === 'に') {
      i = step(context, next);
    } else {
      break;
    }
  }
  let word = predicateAt(context, i);
  if (!word) return undefined;
  let verb = tokens[i].isVerb() ? i : step(context, i);
  const second = step(context, verb);
  if (tokens[verb]?.conjugationForm === '連用形' && tokens[second]?.posDetail1 === '自立' && tokens[second].isVerb()) {
    word = tokens[verb].surface + tokens[second].baseForm;
    verb = second;
  }
  let after = step(context, verb);
  if (/^(?:れる|られる|せる|させる)$/u.test(tokens[after]?.baseForm ?? '')) return undefined;
  // 「後輩を資料を配る係にする」の最初の「を」は、係に続く主節の目的語。
  for (let n = 0; n < 3 && tokens[after]?.pos === '助動詞'; n++) after = step(context, after);
  if (tokens[after]?.pos === '名詞' && !/^(?:こと|の|予定|必要|つもり|はず|べき|ため|よう|場合|時|とき|直後|直前|手順|方法|手段|対策|仕組み|工事)$/u.test(tokens[after].surface)) {
    return undefined;
  }
  return word;
}

function checkArgumentFrame(context: ParticleTokenContext, token: Token, head: string, next: number): ParticleFinding | undefined {
  if (!/^[にをへでとが]$/u.test(token.surface)) return undefined;
  const { tokens } = context;
  if (token.surface === 'が') {
    // 動作主も示される場合に限る。受け身の「報告書が提出された」は argumentPredicate で除く。
    let subject = nominal(context, context.index, -1, true).edge;
    for (let i = 0; i < 6 && subject >= 0 && !particleAt(context, subject, 'が', 'は'); i++) {
      const modifier = tokens[step(context, subject, -1)];
      const timeComma = tokens[subject].posDetail1 === '読点' && (modifier?.posDetail1 === '副詞可能' ||
        /^(?:度|回|時|日|月|年|週)$/u.test(modifier?.surface ?? ''));
      if (tokens[subject].pos === '記号' && !timeComma || tokens[subject].isVerb()) return undefined;
      subject = step(context, subject, -1);
    }
    if (!particleAt(context, subject, 'が', 'は')) return undefined;
  }
  const second = tokens[next];
  const extra = second?.isParticle() ? second.surface : undefined;
  if (extra && (token.end !== second.start || !/^(?:をに|にが|でに|とに|をで|にを|をが)$/u.test(token.surface + extra))) return undefined;
  const first = extra ? step(context, next) : next;

  let verb = argumentPredicate(context, first);
  let argument = '';
  let argumentMarker: string | undefined;
  if (!verb && (extra || token.surface === 'を' || token.surface === 'へ')) {
    // 名詞句に続く格が異なる場合、どちらが本来の目的語かを動詞と照合する。
    const object = nominal(context, extra ? next : context.index, 1, true);
    if (!object.surface || !particleAt(context, object.edge, 'を', 'へ')) return undefined;
    argument = object.surface;
    argumentMarker = tokens[object.edge].surface;
    verb = argumentPredicate(context, step(context, object.edge));
  }
  if (!verb) return undefined;
  const choice = expectedCase({ head, marker: token.surface, extra, verb, argument, argumentMarker });
  if (!choice) return undefined;
  const { replacement, reason } = choice;
  if (extra) {
    // どちらを残すべきか動詞から裏付けられない場合は、従来の一般的な注意に任せる。
    if (replacement !== token.surface && replacement !== extra) return undefined;
    return { ...fix(token, replacement, reason, false, second.end), code: 'particle-sequence' };
  }
  return replacement !== token.surface ? fix(token, replacement, reason, true) : undefined;
}

// 同じ連語でも前後で形態素の区切りが違うことがある。「では／で・は」などを
// 連続する実トークンから復元し、空白・書式・引用をまたぐ書き換えを避ける。
const CONNECTORS = [
  'にも', 'には', 'では', 'でも', 'とは', 'からは', 'までに', 'からの', 'への', 'との',
  'のため', 'のような', 'のように', 'のとおり', 'とともに', 'という', 'てから',
  'に限って', 'に限り', 'において', 'により', 'によって', 'について', 'に対して', 'にとって',
  'を通じて', 'を通して', 'として', 'だった', 'でした', 'ですが', 'があり', 'がある', 'ができ',
];
const DUPLICATED = new Map(CONNECTORS.map(expression => [expression + expression, expression]));
// 入力途中で先頭から連語を打ち直した場合。単独でも使える短い助詞や、正用の「とともに」は除く。
for (const expression of CONNECTORS) {
  if (!/^に(?:ついて|よって|とって|おいて|対して|限って)$/u.test(expression)) continue;
  for (let n = 2; n < expression.length; n++) DUPLICATED.set(expression.slice(0, n) + expression, expression);
}
DUPLICATED.set('とともにともに', 'とともに');
DUPLICATED.set('においていて', 'において');
DUPLICATED.set('ですがが', 'ですが');
const MAX_LENGTH = Math.max(...Array.from(DUPLICATED.keys(), x => x.length));

const TIME_POINT = /^(?:[春夏秋冬朝昼夜]|午前|午後|早朝|夕方|深夜|前日|当日|翌日|昨日|今日|明日)$/u;

function repeatedConnector({ tokens, index }: ParticleTokenContext): ParticleFinding | undefined {
  const start = tokens[index];
  if (!start.isParticle() && start.pos !== '助動詞') return undefined;
  const next = tokens[index + 1];
  const previous = tokens[index - 1];
  const after = tokens[index + 2];
  if (next?.start === start.end && previous?.end === start.start && previous.isNoun()) {
    // 最初は格助詞、次は断定の助動詞となるため同一助詞の重複判定から外れる。
    const repeatedDe = start.surface === 'で' && next.surface === 'で' && next.baseForm === 'だ' &&
      after?.start === next.end && /^(?:は|も)$/u.test(after.surface) &&
      (!/^(?:ない|無い|ある|ござる|ありません|あり)$/u.test(tokens[index + 3]?.baseForm ?? '') ||
        // 「車でではなく徒歩で」は正当。後半で時点を「に」で示す対比だけを扱う。
        (TIME_POINT.test(previous.surface) && after.surface === 'は' && tokens[index + 3]?.surface === 'なく' &&
          TIME_POINT.test(tokens[index + 4]?.surface ?? '') && tokens[index + 5]?.surface === 'に' &&
          tokens[index + 5].start === after.end + 2 + tokens[index + 4].surface.length));
    // 数量の「とも」と、共同の動作を表す「とともに」を区別する。
    const repeatedTo = start.surface === 'と' && next.surface === 'とも' && next.posDetail1 === '副助詞' &&
      previous.posDetail1 === '接尾' && tokens[index - 2]?.posDetail1 === '数' &&
      tokens[index - 2].end === previous.start && after?.surface !== 'に';
    if (repeatedDe || repeatedTo) {
      return { ...fix(start, next.surface, '助詞の先頭を重ねていないか確認してください。', false, next.end),
        code: 'particle-sequence' };
    }
  }
  if (tokens[index + 1]?.isParticle() && start.surface === tokens[index + 1].surface) {
    // 一語ずつの重複は既存の二重助詞ルールと、そのクイックフィックスを使う。
    return undefined;
  }
  let surface = start.surface;
  let result: ParticleFinding | undefined;
  for (let i = index + 1; i < tokens.length && surface.length < MAX_LENGTH; i++) {
    const last = tokens[i];
    if (tokens[i - 1].end !== last.start || last.pos === '記号') break;
    surface += last.surface;
    const correction = DUPLICATED.get(surface);
    if (!correction) continue;
    // 「机においていてほしい」のように、平仮名の「置いていて」と両立する場合がある。
    if (surface === 'においていて' && (last.end !== tokens[i + 1]?.start ||
        tokens[i + 1]?.posDetail1 !== 'サ変接続')) continue;
    result = {
      ...fix(start, correction, '連続する表現「' + surface + '」の重複を確認してください。', false, last.end),
      code: 'particle-sequence',
    };
  }
  return result;
}

export function checkContextualParticle(context: ParticleTokenContext): ParticleFinding | undefined {
  const { tokens, index } = context;
  const token = tokens[index];
  const repeated = repeatedConnector(context);
  if (repeated) return repeated;
  const relation = relatedCase(tokens, index);
  if (relation) {
    const correction = fix(token, relation.suggestion, relation.message, true, relation.end);
    return relation.sequence ? { ...correction, code: 'particle-sequence' } : correction;
  }
  if (token.surface === 'ため' && token.posDetail1 === '非自立' && tokens[index + 1]?.surface === 'に') {
    const noun = tokens[index - 1];
    if (noun?.end === token.start && (noun.posDetail1 === '代名詞' ||
        /^(?:たち|達|ら)$/u.test(noun.surface) && tokens[index - 2]?.posDetail1 === '代名詞' && tokens[index - 2].end === noun.start)) {
      return fix(token, 'のため', '代名詞と、目的や受益者を示す「ために」を「の」でつなぎます。', true);
    }
  }
  if (!token.isParticle() || !/^(?:を|が|に|へ|で|と|から|の|に対して|に当たり|にあたり|にとって|に関する|についての|に対する)$/u.test(token.surface)) {
    return undefined;
  }
  const head = nominal(context, index, -1).surface;
  const next = step(context, index);
  if (token.surface === 'を' && tokens[next]?.surface === '従って' && (head || tokens[step(context, index, -1)]?.isVerb())) {
    return fix(token, 'に', '準拠するものや変化の条件には「に従って」を使います。', !STANDARD.test(head));
  }
  if (!head) {
    const prev = step(context, index, -1);
    const previous = tokens[prev];
    const predicate = tokens[step(context, prev, -1)];
    if (token.surface === 'を' && tokens[next] && previous &&
        (previous.isAdverb() && /^(?:初めて|はじめて)$/u.test(previous.surface) ||
         previous.posDetail1 === '副助詞' && /^(?:だけ|のみ|ばかり)$/u.test(previous.surface) &&
           (predicate?.isVerb() || predicate?.pos === '助動詞' || predicate?.pos === '形容詞'))) {
      return checkLocalCase(context, token, previous.surface, next);
    }
    return undefined;
  }
  const predicate = predicateAt(context, next);
  const compound = checkCompoundParticle(context, token, head, next) ?? checkArgumentFrame(context, token, head, next);
  if (compound) {
    return compound;
  }
  switch (token.surface) {
    case 'を': return checkObjectMarker(context, token, head, next, predicate);
    case 'で': return checkLocationMarker(context, token, head, next, predicate);
    case 'へ': return checkDestinationMarker(context, token, head, next, predicate);
    case 'から':
      return (PERSON.test(head) || SERVICE_ROLE.test(head)) && /^(?:預ける|託す)$/u.test(predicate ?? '') &&
        !/^(?:れる|られる)$/u.test(tokens[step(context, next)]?.baseForm ?? '')
        ? fix(token, 'に', '預け先や託す相手を示す場合は「に」を使います。', true)
        : undefined;
    case 'に': {
      const suffix = tokens[next];
      const amount = tokens[step(context, next)];
      if (COUNT_UNIT.test(head) && suffix && token.end === suffix.start && /^(?:当たり|あたり)$/u.test(suffix.surface) &&
          AMOUNT.test(amount?.surface ?? '')) {
        return fix(token, suffix.surface, '単位当たりの数量や金額を示す場合は「に」を省きます。', false, suffix.end);
      }
      return checkDestinationMarker(context, token, head, next, predicate);
    }
    case 'に当たり':
    case 'にあたり':
      return COUNT_UNIT.test(head) && AMOUNT.test(tokens[next]?.surface ?? '')
        ? fix(token, token.surface.slice(1), '単位当たりの数量や金額を示す場合は「に」を省きます。')
        : undefined;
    case 'と': {
      const image = nominal(context, index, 1, true);
      if (LANDMARK.test(head) && /(?:写真|記念写真|集合写真|画像)$/u.test(image.surface) &&
          particleAt(context, image.edge, 'を') && /^(?:撮る|撮影)$/u.test(predicateAt(context, step(context, image.edge)) ?? '')) {
        return fix(token, 'で', 'その場所で撮影した意味なら、場所を表す「で」が使えます。', true);
      }
      return checkPassiveAgent(context, token, next);
    }
    case 'が': {
      if (/^(?:形|現実)$/u.test(head) && predicate === 'なる') {
        return fix(token, 'に', '変化した結果を述べる「形になる」「現実になる」では「に」を使います。');
      }
      if (!PERSON.test(head)) {
        return undefined;
      }
      const origin = nominal(context, index, -1, true).edge;
      if (!particleAt(context, origin, 'から') || !particleAt(context, nominal(context, origin, -1, true).edge, 'は')) {
        return undefined;
      }
      const object = nominal(context, index, 1, true);
      const verb = step(context, object.edge);
      const transfer = predicateAt(context, verb);
      if (object.surface && particleAt(context, object.edge, 'を') && transfer &&
          /^(?:送る|渡す|贈る|届ける|手渡す|貸す|返す)$/u.test(transfer) && mainPredicateEnds(context, verb)) {
        return fix(token, 'に', '送り手と受取人を区別してください。この人物が受取人なら「に」を使います。', true);
      }
      return undefined;
    }
  }
}
