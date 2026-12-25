/**
 * 名詞列の中で、語を分けると指す対象や単位が変わるまとまりを認識する。
 * 名称の前半（地名・事業分野・機器の用途）は未知でもよい。
 */
import { Token } from '../../../../shared/src/types';

// 組織・役職などの中心語は末尾にある場合だけ保護する。
// 例: 「…事業者」自体と「…事業者情報変更承認依頼」は区別する。
const ORGANIZATION = /(?:委員会|協議会|審議会|連絡会|対策本部|事務局|研究所|出張所|センター|支所|事業[場所者]|事務所|訪問団|調査団|法人|施設|都道府県|市町村)$/u;
const OFFICE = /(?:局長|部長|課長|室長|係長|次長|所長|館長|事務官|審議官|専門官|技術官|専門員|指導員|相談員|調査員|担当者|責任者|管理者|従事者|受給者|対象者)$/u;
const FUNDING = /(?:支援|補助|交付|奨励|給付|助成|補償|負担|納付|還付|拠出|積立)(?:金|費|事業)$/u;
const PROGRAM = /(?:推進|基本|整備|振興|実施|保全|促進|支援|防止)(?:計画|方針|会議|事業|地域)$|制度$|(?:重点|指定|特別|対象|保護)地域$|(?:基礎|実態|統計|動向)調査$|関連情報$|(?:課税|扶養|対象)世帯$/u;
const TECHNICAL_HEAD = /(?:システム|ネットワーク|データベース|プラットフォーム|センサー|装置|機器|規格|方式|プロトコル|アルゴリズム|モジュール|警戒(?:報|アラート))$/u;
const MEASURE = /(?:合計|総|基準|負担|支給|控除|課税|限度)(?:額|量|率)$|(?:摂取|排出|消費|使用|供給|生産|処理|貯蔵)量$/u;
const OFFICE_UNIT = /(?:省|庁|都|府|県|市|区|町|村|局|部|本部|委員会).+(?:局|部|室|課|係|班|支部)$/u;
const DISTRICT = /(?:禁止|制限|規制|指定|保護|対象|重点|調整|促進)(?:区域|地区)(?:内|外)?$/u;
const DESIGNATED_SHOP = /^(?:指定|登録|認定|公認|委託).+店$/u;
// 法令・制度で定義される団体、資格者、業務や文書。末尾に別の作業名が続く場合は含めない。
const LEGAL_ENTITY = /(?:連合会|組合|協会|広域連合|団体|機関|機構|事業団|組織|署長|安定所|委員|主任者|従業者|保険者|営業者|技術者)$/u;
const LEGAL_DOCUMENT = /(?:事業計画|実行計画|改善計画|運営計画|調査計画|区域計画|証明書|証書|資格者証|許可証|申請書|届出書|請求書|手引書|算定基準|設置基準|技術基準|管理基準|会計基準)$/u;
const REGULATED_ACTIVITY = /(?:設備|設備工事|専用道路|事務|給付金|一時金|賦課金|電磁的記録|確認情報|適合証明)$/u;

// 法令の指標や期間は前に置く事業名・算定対象にかかわらず末尾で区別する。
const LEGAL_METRIC = /(?:(?:調整|換算|減額|増額|控除|負担|適用)率|(?:累計|積算|相当|換算)額|(?:済|免除|加入|適用|対象|算定|在職|猶予|納付)期間)$/u;
const LEGAL_HEAD = /(?:(?:事業|実施|運営|技術|管理|基本)指針|報告書|(?:実施|特別|対象|指定)(?:地区|地域|区域)[内外]|(?:電気|通信|運送|提供|指定)役務|(?:建設|災害|復旧|改修|整備|防災|河川|海岸|道路|維持)工事|(?:危険|汚染|有害|指定|規制|廃棄|化学)物質?|(?:支援|利用|生活|就労|給付)援助|(?:放水|消火|防災|救命|救助)(?:砲|器具|機材|機械))$/u;

// 作業や手続を重ねた列まで、末尾が役職や装置というだけで許容しない。
const PROCESS = /(?:作業|手順|変更|確認|申請|承認|決裁|依頼|検討|作成|報告|結果|提出|実績|通知|指示|要請|連絡先)/gu;

// 「業」「事業」「許可」などの直前が業務・行為の名詞なら一つの名称として扱う。
// 「作業」などの語尾を「業」として切り出さない。
function isActivityName(tokens: Token[]): boolean {
  let end = tokens.length - 1;
  if (tokens[end]?.surface === '等') end--;
  return /^(?:業|業者|事業|業務|者|許可|免許|認可)$/u.test(tokens[end]?.surface ?? '') &&
    tokens[end - 1]?.posDetail1 === 'サ変接続';
}

export function isNamedCompound(tokens: Token[], chain: string): boolean {
  // 判定範囲を限定し、極端に長い説明や単語間に空白のある列はそのまま検出する。
  if (chain.length > 48 || /\s/u.test(chain)) return false;
  const name = chain.replace(/(?:等|ら|ごと|毎|たる者|以外){1,2}$/u, '');
  const head = ORGANIZATION.test(name) || OFFICE.test(name) || OFFICE_UNIT.test(name)
    || PROGRAM.test(name) || FUNDING.test(name) || TECHNICAL_HEAD.test(name) || MEASURE.test(name)
    || DISTRICT.test(name) || DESIGNATED_SHOP.test(name) || isActivityName(tokens)
    || LEGAL_ENTITY.test(name) || LEGAL_DOCUMENT.test(name) || REGULATED_ACTIVITY.test(name)
    || LEGAL_METRIC.test(name) || LEGAL_HEAD.test(name);
  if (!head || (name.match(PROCESS)?.length ?? 0) >= 2) return false;

  // 数字の各桁と接尾辞は独立した内容語に数えない。未知の地名や人名だけでは除外しない。
  let words = 0;
  for (const token of tokens) {
    if (token.posDetail1 !== '数' && token.posDetail1 !== '接尾') words++;
  }
  return words <= 8;
}

const AMOUNT = '[0-9０-９〇零一二三四五六七八九十百千万億兆]{1,18}';
const ADDRESS = new RegExp(
  `^[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}々ー]{0,24}` +
  `(?:${AMOUNT}丁目(?:${AMOUNT}番地?(?:${AMOUNT}号)?)?|${AMOUNT}番地?${AMOUNT}号)$`, 'u'
);
const COUNTER = '(?:人|名|件|個|枚|回|点|店(?:舗)?|円|台|本|戸|世帯|日|年|月|週|時間|単位(?:時間)?|歳|冊|か月|箇所|ヶ所|[ァ-ヶー]{1,10}|[a-zA-Z]{1,5})';
const QUANTITY = new RegExp(
  `^(?:\\p{Script=Han}{0,4}|[\\p{Script=Han}とき]{1,10}(?:前|後|当たり|当り))${AMOUNT}${COUNTER}` +
  `(?:(?:当たり|当り|あたり|につき)?${AMOUNT}${COUNTER})?(?:以上|以下|以内|未満|超|程度|余り|ずつ|分|ごと)?$`, 'u'
);
const FRACTION = new RegExp(`^(?:縮尺)?${AMOUNT}分の${AMOUNT}(?:以上|以下|未満)?$`, 'u');

/** 辞書が一桁ずつ分割する数量・分数・住居表示を一続きに扱う。 */
export function isQuantity(chain: string): boolean {
  return chain.length <= 64 && (QUANTITY.test(chain) || FRACTION.test(chain) || (ADDRESS.test(chain) && !chain.match(PROCESS)));
}
