// 文書記号は部署の略称と発出日等の数字を含む。番号を引用した後の本文は保護しない。
const DOCUMENT_NUMBER = /第[ \t　]{0,3}[0-9０-９〇一二三四五六七八九十百千万]{1,14}[ \t　]{0,3}号/gu;
const ISSUER = /[0-9０-９]{0,4}[\p{Script=Han}々ヶァ-ヺＡ-ＺA-Z]{1,14}[0-9０-９]{0,8}$/u;
// 年次を冠した文書番号では「発」の付かない発出記号や、中黒で連ねた複数の省庁もある。
// 年月日の途中や、年次しか書かれていない序数を記号として拾わない。
const YEAR_AND_ISSUERS = /(?:(?:明治|大正|昭和|平成|令和)(?:元|[〇一二三四五六七八九十百0-9０-９]{1,4})|[12１２][0-9０-９]{3})年(?![度〇一二三四五六七八九十百0-9０-９])(?:[\p{Script=Han}々ヶ]{1,14}[・･]){0,3}[\p{Script=Han}々ヶァ-ヺＡ-ＺA-Z]{1,14}[0-9０-９]{0,8}$/u;

/** 文書内の UTF-16 半開区間が、発出記号付きの文書番号に重なるかを調べる。 */
export function overlapsDocumentNumber(text: string, start: number, end: number): boolean {
  const base = Math.max(0, start - 96);
  const nearby = text.slice(base, end + 96);
  if (!nearby.includes('第')) return false;
  for (const match of nearby.matchAll(DOCUMENT_NUMBER)) {
    const marker = base + match.index!;
    // 日付末尾の「日」「日付」は部署名に含めない。
    const prefix = text.slice(Math.max(0, marker - 80), marker);
    const full = YEAR_AND_ISSUERS.exec(prefix);
    const right = marker + match[0].length;
    if (full && marker - full[0].length < end && right > start) return true;
    const symbol = ISSUER.exec(prefix.replace(/^.*(?:[0-9０-９〇一二三四五六七八九十]日(?:付け?)?|年度)/u, ''))?.[0];
    if (!symbol) continue;
    const left = marker - symbol.length;
    if (left >= end || right <= start) continue;
    if (/(?:発|[0-9０-９])$/u.test(symbol) ||
        /(?:日付け?|年度|[0-9０-９〇一二三四五六七八九十]日)[ \t　]*$/u.test(text.slice(Math.max(0, left - 10), left))) return true;
  }
  return false;
}

/** 件数でなく、名称の一部となる教則や標語の数字。名詞列と数詞の両方から参照する。 */
export function inNumberedPrinciple(text: string, start: number, end: number): boolean {
  const base = Math.max(0, start - 26);
  const title = /[\p{Script=Han}ァ-ヺー]{2,24}の?[一二三四五六七八九十百0-9０-９]{1,4}(?:則|原則|原理|[箇かヶケ]条|訓)(?=[のがはにをでと、。）」』]|$)/gu;
  for (const match of text.slice(base, end + 8).matchAll(title)) {
    const left = base + match.index!;
    if (left <= start && end <= left + match[0].length) return true;
  }
  return false;
}

// 社寺名に続く行事名、地域を冠した「三大…」や、明示的に引用された芸能名。
// 一般名詞の「祭り」「太鼓」や、名称に続く案内文は含めない。
const CULTURAL_NAME = /(?:[\p{Script=Han}々ヶ]{1,12}(?:神社|大社|神宮|天満宮|寺|院|宮)[\p{Script=Han}々ヶ]{0,10}|[\p{Script=Han}々ヶ]{1,10}[二三四五六七八九十0-9０-９]{1,2}大[\p{Script=Han}々ヶ]{0,8}|[「『][\p{Script=Han}々ヶァ-ヺー]{1,16})(?:大祭|祭り?|まつり|祭礼|囃子|神楽|民謡|踊り?|太鼓|音頭|舞|山車)(?=[」』「『はをがにでのと、。]|$)/gu;

/** 文字または名詞列の全体が同じ行事・芸能の名称に収まるかを調べる。 */
export function inCulturalName(text: string, start: number, end: number): boolean {
  const base = Math.max(0, start - 36);
  for (const match of text.slice(base, end + 36).matchAll(CULTURAL_NAME)) {
    const left = base + match.index!;
    const right = left + match[0].length;
    if (left > start || right < end) continue;
    if (match[0][0] === '「' && text[right] !== '」') continue;
    if (match[0][0] === '『' && text[right] !== '』') continue;
    return true;
  }
  return false;
}

// 題名・出典の途中で中黒やダッシュにより形態素列が切れても、同じ対の
// 括弧に収まることを確認する。改行・別の引用・閉じ忘れを越えて探さない。
const PAIRS: Readonly<Record<string, string>> = { '「': '」', '『': '』', '（': '）', '(': ')' };
const BOUNDARY = /[「」『』（）()。！？!?\r\n]/u;

/** 指定した UTF-16 半開区間を含む短い引用全体。返す両端には括弧を含まない。 */
export function enclosingReference(text: string, start: number, end: number, kind: 'title' | 'note') {
  if (start < 1 || end <= start || end - start > 96 || end >= text.length) return;
  let left = start, right = end;
  while (left > 0 && end - left < 96 && !BOUNDARY.test(text[left - 1])) left--;
  if (!left || !(kind === 'title' ? /[「『]/u : /[（(]/u).test(text[left - 1])) return;
  while (right < text.length && right - left < 96 && !BOUNDARY.test(text[right])) right++;
  if (text[right] !== PAIRS[text[left - 1]] || BOUNDARY.test(text.slice(start, end))) return;
  return { start: left, end: right, value: text.slice(left, right) };
}

// 引用というだけでは台詞も含まれる。名称の種類と前後の用法を照合する。
// 数字や副題のダッシュも、同じ題名の範囲にある場合にだけ表記を維持する。
export function inReferencedTitle(text: string, start: number, end: number): boolean {
  const title = enclosingReference(text, start, end, 'title');
  if (!title) return false;
  const before = text.slice(Math.max(0, title.start - 24), title.start - 1);
  const after = text.slice(title.end + 1, title.end + 40);
  const value = title.value;
  if (/^[\p{L}\p{N}々ー・]{2,48}(?:地区|区域|公園|保存地|史跡|遺跡|古墳|文化財|出土品|収蔵品|所蔵品|建造物群)$/u.test(value)
      && /^(?:[内外]|に(?:おいて|ある|位置)|を(?:訪|指定|登録|見学)|[（(]|が(?:指定|登録|認定)|の(?:周辺|区域|一部))/u.test(after)) return true;
  if (/^[\p{L}\p{N}々ー・]{2,48}(?:リスト|名簿|目録|台帳|一覧表|図録|索引)$/u.test(value)
      && (/(?:定める|作成した|発行した|公表した|指定した|による)$/u.test(before)
        || /^(?:に[はも]?|から|を)(?:掲載|記載|登録|追加|削除|参照|閲覧|収録)/u.test(after))) return true;
  // 正式な副題は同じ線で挟まれ、かつ題名の末尾にある。発話内の間は含めない。
  return /^[^―—]{2,48}([―—])[^―—]{2,44}\1$/u.test(value)
    && (/(?:題名|名称|作品|書名|企画展|特別展|講演|演題|副題|著書|映画|展覧会)(?:は|の|として)?$/u.test(before)
      || /^(?:が|を|は|に)(?:認定|指定|登録|選定|発表|出版|刊行|公開|開催|受賞|上演|展示|上映)/u.test(after));
}

// 通達などの枝番号。見出し直後の最初の数字と後続の枝番を別の数とみなさない。
const BRANCHED_REFERENCE = /[\p{Script=Han}々ァ-ヺー]{0,24}(?:通達|通知|規則|告示|別表|別添|様式|別紙)第?[0-9０-９]{1,8}(?:[-－―‐−][0-9０-９]{1,8}){1,4}(?=[《〈（(「第号条項、。]|の(?:規定|項|取扱|定め)|に(?:定め|掲げ|規定))/gu;

export function inBranchedReference(text: string, start: number, end: number): boolean {
  const base = Math.max(0, start - 72);
  const nearby = text.slice(base, end + 60);
  if (!/[-－―‐−]/u.test(nearby)) return false;
  for (const part of nearby.matchAll(BRANCHED_REFERENCE)) {
    const left = base + part.index!;
    if (left <= start && end <= left + part[0].length) return true;
  }
  return false;
}

// 共同発出では異なる機関の発出記号と番号を中黒で連記する。
// 一つの番号内で桁の幅が混じっている場合や、同一の発出元は含めない。
const ISSUED_PAIR = /([\p{Script=Han}々ァ-ヺー]{2,16})第([0-9]{1,14}|[０-９]{1,14})号[・･]([\p{Script=Han}々ァ-ヺー]{2,16})第([0-9]{1,14}|[０-９]{1,14})号/gu;
export function inCoissuedNumber(text: string, start: number, end: number): boolean {
  if (text[start - 1] !== '第' || text[end] !== '号') return false;
  const base = Math.max(0, start - 64);
  const nearby = text.slice(base, end + 88);
  if (!/[・･]/u.test(nearby)) return false;
  for (const pair of nearby.matchAll(ISSUED_PAIR)) {
    if (pair[1] === pair[3]) continue;
    const left = base + pair.index!;
    const right = left + pair[0].length;
    if (start < left || end > right) continue;
    if (/^[\p{Script=Han}々ァ-ヺー・･]{0,48}(?:通知|告示|通達|訓令|発出)/u.test(text.slice(right, right + 52))) return true;
  }
  return false;
}
