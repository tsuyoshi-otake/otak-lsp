import { kanjiToArabic } from '../../utils/kanjiNumeral';

// 数字そのものを訂正すべきか、説明の方が違うのかは原稿から断定できない。
// 表示した根拠を読み手が照合できるよう、異なる箇所の範囲と候補を返す。
type Report = (start: number, length: number, suggestion: string | undefined, message: string) => void;

const DIGITS = '0-9０-９〇零一二三四五六七八九十百千万';
const NUMBER = '[' + DIGITS + ']{1,8}';
const DATE = /(?<![0-9０-９〇零一二三四五六七八九十])(?:(令和|平成|昭和|大正|明治)?([元0-9０-９〇零一二三四五六七八九十]{1,4})年)?([0-9０-９〇一二三四五六七八九十]{1,3})月([0-9０-９〇一二三四五六七八九十]{1,3})日(?![間目数])/gu;
const ERA_BASE: Readonly<Record<string, number>> = { 令和: 2018, 平成: 1988, 昭和: 1925, 大正: 1911, 明治: 1867 };
const WEEK = '日月火水木金土';
const RELATIVE_WEEKDAY = /([日月火水木金土])曜日?(?![日かま、・と及])[^曜。！？\s「」『』]{0,30}?(?:その)?(翌々|翌|前々|前)日(?:の|は|に当たる|にあたる)([日月火水木金土])曜/gu;

function value(raw: string): number {
  if (/^[0-9０-９]+$/u.test(raw)) return Number(raw.normalize('NFKC'));
  return Number(kanjiToArabic(raw) ?? NaN);
}

function display(num: number, sample: string): string {
  if (!/^[０-９]+$/u.test(sample)) return String(num);
  return String(num).replace(/[0-9]/gu, digit => String.fromCharCode(digit.charCodeAt(0) + 0xfee0));
}

function checkCalendar(text: string, report: Report): void {
  let previous: { end: number; month: number; day: number; limit: number } | undefined;
  for (const match of text.matchAll(DATE)) {
    const [date, era, yearText, monthText, dayText] = match;
    const month = value(monthText);
    const day = value(dayText);
    const end = match.index! + date.length;
    if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) {
      if (month >= 1 && day >= 1 && (month > 12 || day > 31)) {
        report(match.index!, date.length, undefined, '月は1～12、日は1～31の範囲です。日付を確認してください。');
      }
      previous = undefined;
      continue;
    }
    const year = yearText ? (ERA_BASE[era] ?? 0) + (yearText === '元' ? 1 : value(yearText)) : undefined;
    const before = text.slice(Math.max(0, match.index! - 22), match.index!);
    // 旧暦・日数の列・年不明の2月29日は誤りとしない。UTCを使い端末の時差に依存しない。
    if ((year !== undefined && !(year >= 1873 && year <= 9999)) || /(?:旧暦|陰暦)[の：:]?$/u.test(before)) {
      previous = undefined;
      continue;
    }
    const leap = /(?:うるう|閏)年(?:に限り|には|は|の)?[、，]?$/u.test(before);
    const limit = new Date(Date.UTC(year ?? 2000, month, 0)).getUTCDate();
    const dayStart = end - 1 - dayText.length;
    if (day > limit) {
      // 年指定のない2月では、候補の29日が使えるかどうかも明記する。
      const unknownLeapYear = month === 2 && !year && !leap;
      const note = unknownLeapYear ? '2月は平年が28日、うるう年が29日までです。' :
        month + '月は' + limit + '日までです。';
      report(dayStart, dayText.length, unknownLeapYear ? undefined : display(limit, dayText), note + '日付を確認してください。');
      previous = undefined;
      continue;
    }
    const after = text.slice(end, end + 14);
    const weekday = /^[（(]([日月火水木金土])(?:曜(?:日)?)?[）)]/u.exec(after);
    if (weekday && year) {
      const expected = WEEK[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
      if (weekday[1] !== expected) report(end + 1, 1, expected, date + 'は' + expected + '曜日です。日付と曜日を確認してください。');
    }
    // 「翌」の直前が月末で、次が同じ月の1日。年月を明示した別の日付は含めない。
    if (!year && previous && previous.end >= match.index! - 36 && previous.month === month &&
        previous.day === previous.limit && day === 1 &&
        /^[^年月日。！？\s「」『』]{0,34}翌$/u.test(text.slice(previous.end, match.index!))) {
      const following = month % 12 + 1;
      report(match.index!, monthText.length, display(following, monthText),
        '月末の翌日であれば' + following + '月1日です。月を確認してください。');
    }
    const same = /^から同年([０-９0-9一二三四五六七八九十]{1,3})日まで/u.exec(after);
    if (same && value(same[1]) >= day && value(same[1]) <= limit) {
      report(end + 2, 2, '同月', '日だけを示す期間の末尾では、同じ月を指す「同月」か確認してください。');
    }
    previous = { end, month, day, limit };
  }

  for (const match of text.matchAll(RELATIVE_WEEKDAY)) {
    const [, first, relation, other] = match;
    // 曜日からの間に別の基準日が明示される場合は、そちらの翌日かもしれない。
    if (/(?:[0-9０-９一二三四五六七八九十]日|翌週|前週|[翌前]月|祝日|休日|最終日|初日)/u.test(match[0])) continue;
    const distance = (relation.startsWith('前') ? -1 : 1) * relation.length;
    const expected = WEEK[(WEEK.indexOf(first) + distance + 7) % 7];
    if (expected !== other) {
      report(match.index! + match[0].length - 2, 1, expected,
        first + '曜日の' + relation + '日は' + expected + '曜日です。曜日の対応を確認してください。');
    }
  }
  for (const match of text.matchAll(/(?:今|来|先|翌|本|前)(?:月々|年々)(?=の(?:初|最|第|末|[0-9０-９一二三四五六七八九十]))/gu)) {
    report(match.index!, match[0].length, match[0].slice(0, 2), '特定の年月を示す場合は繰り返し記号「々」を省きます。');
  }
}

const TOTAL = new RegExp('(?:合わせて|あわせて|合計|総計|延べ|のべ)(?:で|は|が|人数は)?(' + NUMBER + ')(人|名|台|件|本|枚|個|席|世帯|冊|円)', 'gu');
const ITEM = new RegExp('(?<![.．,，約数' + DIGITS + '])(' + NUMBER + ')(人|名|台|件|本|枚|個|席|世帯|冊|円)(?!目|分|あたり|当たり|ずつ)', 'gu');
const CAPACITY = new RegExp('(?<![' + DIGITS + '])(' + NUMBER + ')回(?:開催|実施|開[きく]|行[いう]|に分け)[^。！？\\s]{0,8}。?各回(?:とも|の)?定員(?:は|が|を)?(' + NUMBER + ')(人|名)(?:で|とし|ずつ)?[、，]?$', 'u');

function checkTotals(text: string, report: Report): void {
  for (const match of text.matchAll(TOTAL)) {
    const [, totalText, unit] = match;
    const before = text.slice(Math.max(0, match.index! - 110), match.index!);
    const after = text.slice(match.index! + match[0].length, match.index! + match[0].length + 16);
    const capacity = CAPACITY.exec(before);
    let expected: number;
    let reason: string;
    if (capacity && capacity[3] === unit && /^(?:まで|分の枠|が(?:参加|入場|利用|受講)でき|を募集)/u.test(after)) {
      const count = value(capacity[1]);
      const per = value(capacity[2]);
      expected = count * per;
      reason = count + '回で各回' + per + unit;
    } else {
      const clause = before.split(/[。！？\s「」『』]/u).pop()!;
      // 部分集計や概数、条件の異なる内訳は機械的に足さない。
      if ((clause.length === before.length && match.index! > before.length) ||
          /(?:約|およそ|程度|余り|前後|うち|ほか|含|除|など|延べ|ずつ|以上|以下|未満|減|増|残|差|最大|最低|定員|各|[〜~～.．])/u.test(clause) ||
          /^(?:程度|以上|以下|未満|を超え|に満た|前後)/u.test(after)) continue;
      const parts = [...clause.matchAll(ITEM)];
      if (parts.length < 2 || parts.some(item => item[2] !== unit) ||
          !/[、，と及]/u.test(clause.slice(parts[0].index, parts[parts.length - 1].index))) continue;
      const amounts = parts.map(item => value(item[1]));
      expected = amounts.reduce((a, b) => a + b, 0);
      reason = amounts.join('＋') + 'の合計';
    }
    if (Number.isSafeInteger(expected) && Number.isSafeInteger(value(totalText)) && expected !== value(totalText)) {
      report(match.index! + match[0].length - unit.length - totalText.length, totalText.length,
        display(expected, totalText), reason + 'なら' + expected + unit + 'です。内訳と合計を確認してください。');
    }
  }
}

// 資材の名称が未知でも、中心語と配布・貸出の数量が対応する場合は明らかに異なる助数詞を区別できる。
const CLASSIFIERS: readonly [RegExp, RegExp, string][] = [
  [/(?:苗木|樹木|植木|鉛筆|ボールペン|傘)$/u, /^(?:羽|冊|頭|匹)$/u, '本'],
  [/(?:冊子|図書|絵本|書籍|雑誌|手帳)$/u, /^(?:羽|頭|匹|台)$/u, '冊'],
  [/(?:自転車|車両|自動車|パソコン|端末|発電機)$/u, /^(?:羽|冊|頭|匹)$/u, '台'],
  [/(?:用紙|チラシ|整理券|入場券|乗車券|ポスター)$/u, /^(?:羽|冊|頭|匹|台)$/u, '枚'],
];

function checkUnits(text: string, report: Report): void {
  for (const match of text.matchAll(/(?:縦|横|全長|長さ|高さ|幅|奥行き?|直径|半径|距離|延長)(?:は|が|約|を)?[0-9０-９]+(?:[.．][0-9０-９]+)?(平方|立方)((?:ミリ|センチ|キロ)?メートル)(?!当たり|ごと)/gu)) {
    const [, dimension, unit] = match;
    report(match.index! + match[0].length - dimension.length - unit.length, dimension.length + unit.length,
      unit, '長さの単位に面積や体積を表す「' + dimension + '」が付いています。単位を確認してください。');
  }
  for (const match of text.matchAll(/([一-龥ァ-ヶー]{1,22})[はをが][、，]?(?:[1１一](?:人|名|家族|世帯|団体|組|戸)(?:につき|当たり|あたり))?[0-9０-９一二三四五六七八九十百]{1,5}(羽|冊|頭|匹|台)(?=まで|ずつ|を(?:配布|配付|提供|貸出)|です|とする)/gu)) {
    const [, subject, unit] = match;
    const found = CLASSIFIERS.find(([noun, wrong]) => noun.test(subject) && wrong.test(unit));
    if (found) report(match.index! + match[0].length - 1, 1, found[2], '「' + subject + '」を数える助数詞か確認してください。');
  }
}

// 制度上の年齢や誕生日を計算せず、直前の境界と同じ数字を明示した補足だけを照合する。
function checkAgeBoundary(text: string, report: Report): void {
  for (const match of text.matchAll(/(?:当日|[一-龥]{1,6}日時点|基準日現在)(?:で|の)?満?([0-9０-９一二三四五六七八九十百]{1,3})歳(以上|以下|未満|超)(?:の(?:方|人|者))?(?:です|とします|とする|に限ります)。当日に満?([0-9０-９一二三四五六七八九十百]{1,3})歳になる(?:方|人|者)[はも](対象外?)(?=(?:です|とします|となります|とする|となる)。)/gu)) {
    const [, limit, condition, example, actual] = match;
    if (value(limit) !== value(example)) continue;
    const included = condition === '以上' || condition === '以下';
    const expected = included ? '対象' : '対象外';
    if (actual !== expected) {
      report(match.index! + match[0].length - actual.length, actual.length, expected,
        '「' + condition + '」は境界の数字を' + (included ? '含みます。' : '含みません。') + '同じ基準日の説明か確認してください。');
    }
  }
}

export function checkCivicFigures(text: string, report: Report): void {
  if (/[年月曜]/u.test(text)) checkCalendar(text, report);
  if (/(?:わせて|合計|総計|延べ|のべ)/u.test(text)) checkTotals(text, report);
  if (/[0-9０-９一二三四五六七八九十]/u.test(text)) checkUnits(text, report);
  if (text.includes('歳')) checkAgeBoundary(text, report);
}
