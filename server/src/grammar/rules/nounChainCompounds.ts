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

// 作業や手続を重ねた列まで、末尾が役職や装置というだけで許容しない。
const PROCESS = /(?:作業|手順|変更|確認|申請|承認|決裁|依頼|検討|作成|報告|結果|提出|実績|通知|指示|要請|連絡先)/gu;

export function isNamedCompound(tokens: Token[], chain: string): boolean {
  // 判定範囲を限定し、極端に長い説明や単語間に空白のある列はそのまま検出する。
  if (chain.length > 48 || /\s/u.test(chain)) return false;
  const name = chain.replace(/(?:等|ら|ごと|毎|たる者){1,2}$/u, '');
  const head = ORGANIZATION.test(name) || OFFICE.test(name) || OFFICE_UNIT.test(name)
    || PROGRAM.test(name) || FUNDING.test(name) || TECHNICAL_HEAD.test(name) || MEASURE.test(name);
  if (!head || (name.match(PROCESS)?.length ?? 0) >= 2) return false;

  // 数字の各桁と接尾辞は独立した内容語に数えない。未知の地名や人名だけでは除外しない。
  let words = 0;
  for (const token of tokens) {
    if (token.posDetail1 !== '数' && token.posDetail1 !== '接尾') words++;
  }
  return words <= 8;
}

const AMOUNT = '[0-9０-９〇零一二三四五六七八九十百千万億兆]{1,18}';
const COUNTER = '(?:人|名|件|個|枚|回|点|店(?:舗)?|円|台|本|戸|世帯|日|年|歳|冊|か月|箇所|ヶ所|[ァ-ヶー]{1,10}|[a-zA-Z]{1,5})';
const QUANTITY = new RegExp(
  `^\\p{Script=Han}{0,4}${AMOUNT}${COUNTER}(?:(?:当たり|あたり|につき)?${AMOUNT}${COUNTER})?(?:以上|以下|未満|超|程度|余り|ずつ|分)?$`, 'u'
);

/** 辞書が一桁ずつ分割する数量や、単位当たりの数量を一続きに扱う。 */
export function isQuantity(chain: string): boolean {
  return chain.length <= 64 && QUANTITY.test(chain);
}
