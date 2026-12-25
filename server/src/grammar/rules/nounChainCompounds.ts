/**
 * 名詞列の中で、語を分けると指す対象や単位が変わるまとまりを認識する。
 * 名称の前半（地名・事業分野・機器の用途）は未知でもよい。
 */
import { Token } from '../../../../shared/src/types';

// 組織・役職などの中心語は末尾にある場合だけ保護する。
// 例: 「…事業者」自体と「…事業者情報変更承認依頼」は区別する。
const ORGANIZATION = /(?:委員会|協議会|審議会|連絡会|対策本部|事務局|研究所|出張所|センター|支所|事業[場所者]|事務所|訪問団|調査団|法人|施設|銀行|基金|都道府県|市町村)$/u;
const OFFICE = /(?:局長|部長|課長|室長|係長|次長|所長|館長|事務官|審議官|専門官|技術官|専門員|指導員|相談員|調査員|担当者|責任者|管理者|従事者|受給者|対象者)$/u;
const FUNDING = /(?:(?:支援|補助|交付|奨励|給付|助成|補償|負担|納付|還付|拠出|積立)(?:金|費|事業)|手当(?:金)?|(?:借入|貸付|預託|保証|出資)金)$/u;
// 「第」は接頭詞になる場合と名詞列に含まれる場合がある。分野名は限定しない。
const GRADED_QUALIFICATION = /^第?(?:[0-9０-９一二三四五六七八九十]{1,3}|特)(?:級|種)[\p{Script=Han}\p{Script=Katakana}ー]{2,24}(?:士|師|主任者|技術者|技能者|免許|資格)$/u;
const CREDENTIAL = /(?:認定|登録|免許|受給者|資格者|従事者|専門員|指導員|職員)証$|(?:士|師|主任者|技術者|指導員|資格)(?:試験|講習)$|[士師者員]免状$/u;
const PROGRAM = /(?:推進|基本|整備|振興|実施|保全|促進|支援|防止)(?:計画|方針|会議|事業|地域)$|制度$|(?:重点|指定|特別|対象|保護)地域$|(?:基礎|実態|統計|動向)調査$|関連情報$|(?:課税|扶養|対象)世帯$/u;
const TECHNICAL_HEAD = /(?:システム|ネットワーク|データベース|プラットフォーム|センサー|装置|機器|規格|方式|プロトコル|アルゴリズム|モジュール|警戒(?:報|アラート))$/u;
const MEASURE = /(?:合計|総|基準|負担|支給|控除|課税|限度)(?:額|量|率)$|(?:摂取|排出|消費|使用|供給|生産|処理|貯蔵)量$/u;
const OFFICE_UNIT = /(?:省|庁|都|府|県|市|区|町|村|局|部|本部|委員会).+(?:局|部|室|課|係|班|支部)$/u;
const DISTRICT = /(?:禁止|制限|規制|指定|保護|対象|重点|調整|促進)(?:区域|地区)(?:内|外)?$/u;
const DESIGNATED_SHOP = /^(?:指定|登録|認定|公認|委託).+店$/u;
// 法令・制度で定義される団体、資格者、業務や文書。末尾に別の作業名が続く場合は含めない。
const LEGAL_ENTITY = /(?:連合会|組合|協会|広域連合|団体|機関|機構|事業団|組織|署長|安定所|委員|主任者|従業者|保険者|営業者|技術者)$/u;
const LEGAL_DOCUMENT = /(?:(?:事業|実行|改善|運営|調査|区域|地区|地域)計画|(?:算定|設置|技術|管理|会計)基準|(?:登録|管理|記録)簿|(?:添付|参考|関係)書類|証明書|証書|資格者証|許可証|申請書|届出書|請求書|通知書|手引書)$/u;
const REGULATED_ACTIVITY = /(?:設備|設備工事|専用道路|事務|給付金|一時金|賦課金|電磁的記録|確認情報|適合証明)$/u;

// 法令の指標や期間は前に置く事業名・算定対象にかかわらず末尾で区別する。
const LEGAL_METRIC = /(?:(?:調整|換算|減額|増額|控除|負担|適用)率|(?:累計|積算|相当|換算)額|(?:済|免除|加入|適用|対象|算定|在職|猶予|納付)期間|(?:開始|終了|満了|適用|施行|発生)日)$/u;
const LEGAL_HEAD = /(?:(?:事業|実施|運営|技術|管理|基本)指針|報告書|(?:実施|特別|対象|指定)(?:地区|地域|区域)[内外]|(?:電気|通信|運送|提供|指定)役務|(?:建設|災害|復旧|改修|整備|防災|河川|海岸|道路|維持)工事|(?:危険|汚染|有害|指定|規制|廃棄|化学)物質?|(?:支援|利用|生活|就労|給付)援助|(?:放水|消火|防災|救命|救助)(?:砲|器具|機材|機械))$/u;

// 作業や手続を重ねた列まで、末尾が役職や装置というだけで許容しない。
const PROCESS = /(?:作業|手順|変更|確認|申請|承認|決裁|依頼|検討|作成|報告|結果|提出|実績|通知|指示|要請|連絡先)/gu;

// 「計画」「区域」だけでは正式名称とは限らない。指定を示す語や区分、後続の手続も確かめる。
function isRegulatedName(name: string, after: string): boolean {
  // 法令の題名に含まれる「…の…に関する法律」は「の」で名詞列が途切れる。
  if (/^(?:の[\p{Script=Han}\p{Script=Katakana}ー]{1,16})?に関する(?:法律|政令|省令|条例|規則|(?:臨時|特別|緊急)?措置法)/u.test(after)) return true;
  // 組織を定める法令名と、複数の組織の関係を示す「…間」。
  if (/(?:法|間)$/u.test(name) && ORGANIZATION.test(name.slice(0, -1))) return true;
  if (/間$/u.test(name) && LEGAL_ENTITY.test(name.slice(0, -1))) return true;
  // 「Aその他省令で定めるB」のAは、定められた分類の一例。
  if (/^その他(?:の)?\p{Script=Han}{0,10}(?:法律|政令|省令|府令|規則|条例)で(?:定め|指定)/u.test(after)) return true;
  const classified = /^(?:当該|認定|登録|対象|指定|特定|管轄|所轄|第?[0-9０-９一二三四五六七八九十]{1,3}種)|型/u.test(name);
  if (classified && /(?:計画|(?:区域|地区)[内外]?|事業|業務|事業者|事業所|契約|施設|介護|支援|サービス|学校|病院|園|ホーム|工場|対象物|建築物|工作物)$/u.test(name)) return true;
  // 契約は後続の締結・解除等を、技術用語は用途を示す「用」を手掛かりにする。
  if (/契約$/u.test(name)) return /^(?:[をの](?:締結|更新|解約|解除|履行)|に(?:係る|基づ|従))/u.test(after);
  if (/用[\p{Script=Han}\p{Script=Katakana}ー]{1,12}(?:炉|機器|工作物|建築物|車両)$/u.test(name)) return true;
  if (/計画$/u.test(name)) return /^(?:[をの](?:作成|変更|実施|策定)|を定め|に(?:従|係る|記載))/u.test(after);
  if (/事業$/u.test(name)) return /^(?:を(?:実施|行|経営)|の実施|に(?:係る|要する|伴う))/u.test(after);
  return /区域[内外]?$/u.test(name) && /^(?:[をの](?:指定|管理)|にお(?:ける|いて)|を管轄)/u.test(after);
}

// 業務や行為に接尾辞が付く役職・部署・業種名を扱う。
// 「作業」の末尾を「業」として切り出さない。「検査官」のように一語になる官職もある。
function hasActivityHead(tokens: Token[]): boolean {
  let end = tokens.length - 1;
  if (tokens[end]?.surface === '等') end--;
  const head = tokens[end]?.surface ?? '';
  return /^\p{Script=Han}{2,4}官$/u.test(head) ||
    (/^(?:業|業者|事業|業務|者|許可|免許|認可|官|室|課|局|班)$/u.test(head) &&
     tokens[end - 1]?.posDetail1 === 'サ変接続');
}

export function isNamedCompound(tokens: Token[], chain: string, after = ''): boolean {
  // 判定範囲を限定し、極端に長い説明や単語間に空白のある列はそのまま検出する。
  if (chain.length > 48 || /\s/u.test(chain)) return false;
  const name = chain.replace(/(?:等|ら|ごと|毎|たる者|以外){1,2}$/u, '');
  const regulated = isRegulatedName(name, after);
  const head = regulated || ORGANIZATION.test(name) || OFFICE.test(name) || OFFICE_UNIT.test(name)
    || PROGRAM.test(name) || FUNDING.test(name) || TECHNICAL_HEAD.test(name) || MEASURE.test(name)
    || DISTRICT.test(name) || DESIGNATED_SHOP.test(name) || hasActivityHead(tokens)
    || LEGAL_ENTITY.test(name) || LEGAL_DOCUMENT.test(name) || REGULATED_ACTIVITY.test(name)
    || LEGAL_METRIC.test(name) || LEGAL_HEAD.test(name) || GRADED_QUALIFICATION.test(name) || CREDENTIAL.test(name);
  if (!head || (name.match(PROCESS)?.length ?? 0) >= 2) return false;

  // 数字の各桁と接尾辞は独立した内容語に数えない。未知の地名や人名だけでは除外しない。
  let words = 0;
  for (const token of tokens) {
    if (token.posDetail1 !== '数' && token.posDetail1 !== '接尾') words++;
  }
  // 指定や類型の修飾を伴う名称では、その修飾部分も独立した名詞に分かれる。
  return words <= (regulated ? 12 : 8);
}

const AMOUNT = '[0-9０-９〇零一二三四五六七八九十百千万億兆]{1,18}';
const ADDRESS = new RegExp(
  `^[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}々ー]{0,24}` +
  `(?:${AMOUNT}丁目(?:${AMOUNT}番地?(?:${AMOUNT}号)?)?|${AMOUNT}番地?${AMOUNT}号)$`, 'u'
);
const COUNTER = '(?:人|名|件|個|枚|回|点|店(?:舗)?|円|台|本|戸|世帯|日|年|[箇ヶか]?月|週(?:間)?|時間|分|秒|度|単位(?:時間)?|歳|冊|箇所|ヶ所|(?:平方|立方)?[ァ-ヶー]{1,10}秒?|[a-zA-Z]{1,5})';
const QUANTITY = new RegExp(
  `^(?:\\p{Script=Han}{0,4}|[\\p{Script=Han}とき]{1,10}(?:前|後|当たり|当り)|(?:うち)?それぞれ|うち|さ)${AMOUNT}${COUNTER}` +
  `(?:(?:当たり|当り|あたり|につき|以上|以下|未満)?${AMOUNT}${COUNTER})?(?:以上|以下|以内|未満|超|程度|余り|ずつ|分|ごと)?$`, 'u'
);
const FRACTION = new RegExp(`^(?:縮尺)?${AMOUNT}分の${AMOUNT}(?:以上|以下|未満)?$`, 'u');
const RATIO = new RegExp(`^${AMOUNT}(?:対${AMOUNT}){1,3}$`, 'u');
const DECIMAL_PLACE = new RegExp(`^小数(?:点以下|第)${AMOUNT}(?:位|桁)(?:未満|以下|以上|まで)?$`, 'u');
// 方角と度を必須にする。分・秒は単位が続くときだけ座標に含める。
const ANGLE_COMPONENT = '[0-9０-９〇零一二三四五六七八九十百]{1,5}';
const ANGLE = `${ANGLE_COMPONENT}度(?:${ANGLE_COMPONENT}分(?:${ANGLE_COMPONENT}秒)?)?`;
const LATITUDE = `[北南]緯${ANGLE}`;
const LONGITUDE = `[東西]経${ANGLE}`;
const COORDINATE = new RegExp(
  `^(?:${LATITUDE}(?:${LONGITUDE})?|${LONGITUDE}(?:${LATITUDE})?)(?:以[東西南北])?$`, 'u'
);

/** 辞書が一桁ずつ分割する数量・分数・住居表示を一続きに扱う。 */
export function isQuantity(chain: string): boolean {
  return chain.length <= 64 && (QUANTITY.test(chain) || FRACTION.test(chain) || COORDINATE.test(chain)
    || RATIO.test(chain) || DECIMAL_PLACE.test(chain)
    || (ADDRESS.test(chain) && !chain.match(PROCESS)));
}
