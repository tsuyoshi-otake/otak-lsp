// 定義の中で照合する小さな数値。表記を正規化するのは比較時だけにし、原文の位置を保つ。
export const numeral = String.raw`(?:[-−－]?[0-9０-９]+(?:[.．][0-9０-９]+)?|[零〇一二三四五六七八九十百千]+|ゼロ)`;
const unit = '(?:[ァ-ヺー]+|[a-zA-Z℃%％]+|人|個|点|台|件|度|回|秒|枚|円|本|日|時間|分|年|月|組|名)?';
const quantity = new RegExp('(' + numeral + ')(' + unit + ')', 'gu');
const splitNumber = /[0-9０-９.．万億兆]/u;
const answerPattern = new RegExp('^(?:は|が|[=＝]|にすると|で(?:書|表|記述).{0,5}と) *(' + numeral + ')(' + unit + ')', 'u');

export function valueOf(raw: string): number {
  if (raw === 'ゼロ') return 0;
  const decimal = raw.normalize('NFKC').replace('−', '-');
  if (Number.isFinite(Number(decimal))) return Number(decimal);
  if (!/^(?:[一二三四五六七八九]?千)?(?:[一二三四五六七八九]?百)?(?:[一二三四五六七八九]?十)?[〇零一二三四五六七八九]?$/u.test(raw)) return NaN;
  let result = 0;
  let digit = 0;
  for (const char of raw) {
    const exponent = ' 十百千'.indexOf(char);
    if (exponent > 0) {
      result += (digit || 1) * 10 ** exponent;
      digit = 0;
    } else {
      digit = '〇一二三四五六七八九'.indexOf(char.replace('零', '〇'));
    }
  }
  return result + digit;
}

function resultValue(right: string): { value: number; suffix: string } {
  const match = answerPattern.exec(right);
  if (!match || splitNumber.test(right[match[0].length] ?? '') ||
      /^(?:以上|以下|未満|より|から|でな|倍|分の|ではな|に満た|に届か|を超え|を下回|[〜～])/u.test(right.slice(match[0].length))) {
    return { value: NaN, suffix: '' };
  }
  return { value: valueOf(match[1]), suffix: match[2] };
}

// 一続きの列だけを採用し、違う単位や途中で切れた小数・桁区切りを混ぜない。
function series(left: string, resultUnit: string): number[] {
  const values: number[] = [];
  let end = -1;
  let suffix = '';
  for (const m of left.matchAll(quantity)) {
    const gap = left.slice(end, m.index);
    if (end !== -1 && !/^ *(?:、|，|→|⇒|・|, |と) *$/u.test(gap)) {
      if (values.length >= 3) break;
      values.length = 0;
    }
    if (values.length > 0 && suffix !== m[2]) return [];
    if (splitNumber.test(left[m.index! - 1] ?? '') || /^,\d/u.test(left.slice(m.index! + m[0].length))) return [];
    values.push(valueOf(m[1]));
    suffix = m[2];
    end = m.index! + m[0].length;
  }
  if (resultUnit && suffix && resultUnit !== suffix) return [];
  if (values.length < 3 || !values.every(Number.isFinite) || /(?:その後|そのうち|の一部|を除|加え|一方|続いて|を割|で割|を掛け|を足し|から引)/u.test(left.slice(end))) return [];
  return values;
}

function statistic(term: string, values: number[], result: number): string | undefined {
  const ordered = [...values].sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const maxCount = Math.max(...counts.values());
  const modes = [...counts].filter(([, n]) => n === maxCount);
  const possible = term === '最大値' || term === '最小値'
    ? { 最大値: ordered[ordered.length - 1], 最小値: ordered[0] }
    : {
      平均値: values.reduce((a, b) => a + b, 0) / values.length,
      中央値: (ordered[mid] + ordered[Math.floor((values.length - 1) / 2)]) / 2,
      最頻値: modes.length === 1 ? modes[0][0] : NaN
    };
  const matches = Object.entries(possible).filter(([, value]) => Math.abs(value - result) < 1e-9);
  return matches.length === 1 ? matches[0][0] : undefined;
}

const division = new RegExp('(' + numeral + ')(?:を| *÷ *)(' + numeral + ')(?:で割| *[=＝])', 'u');
const interval = new RegExp('(' + numeral + ')(' + unit + ')(?:から|[〜～])(' + numeral + ')\\2(?:まで|の範囲)', 'u');
const limit = new RegExp('(' + numeral + ')$', 'u');
const repetitions = new RegExp('(' + numeral + ')(?:度|回)(?:出現した|登場した|現れた)(' + numeral + ')[がはを]$', 'u');
const chord = new RegExp('(?:中心|原点).{0,6}(通[りる]|から).{0,12}?(?:長さ|距離|まで|弦|線分)(?:の長さ)?(?:が|は|の)?(' + numeral + ')(' + unit + ')', 'u');

/** 説明中の例示が一方の用語にだけ合う場合に、その用語を返す。 */
export function quantityConcept(term: string, left: string, right: string): string | undefined {
  const { value: result, suffix } = resultValue(right);
  if (/^(?:昇順|降順|最[大小頻]値|平均値|中央値)$/u.test(term)) {
    const values = series(left, suffix);
    if (!values.length) return;
    if (term === '昇順' || term === '降順') {
      if (!/(?:の|で|に|と) *$/u.test(left) || /並べ替え|変更|反転|整列前|逆順/u.test(left)) return;
      const up = values.every((v, i) => !i || v >= values[i - 1]);
      const down = values.every((v, i) => !i || v <= values[i - 1]);
      if (up !== down) return up ? '昇順' : '降順';
    } else if (Number.isFinite(result)) {
      return statistic(term, values, result);
    } else if (/^(?:平均値|最頻値|中央値)$/u.test(term)) {
      const repeated = repetitions.exec(left);
      if (!repeated) return;
      const count = valueOf(repeated[1]);
      const mode = valueOf(repeated[2]);
      if (term === '平均値' && count > values.length / 2 && values.filter(n => n === mode).length === count &&
          values.reduce((a, b) => a + b, 0) / values.length !== mode) return '最頻値';
    }
  }
  if (term === '商' || term === '余り') {
    const args = division.exec(left);
    if (!args) return;
    const [n, d] = args.slice(1).map(valueOf);
    const before = new RegExp('(' + numeral + ')(?:を|が)(?:割り算の|除算の)?$', 'u').exec(left.slice(args.index + args[0].length));
    const answer = before ? valueOf(before[1]) : result;
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || n < 0 || d <= 0) return;
    const quotient = Math.floor(n / d);
    const remainder = n % d;
    if (quotient === remainder) return;
    if (answer === quotient) return '商';
    if (answer === remainder) return '余り';
  }
  if (term === '上限' || term === '下限') {
    const range = interval.exec(left);
    if (range && (!suffix || !range[2] || suffix === range[2]) && valueOf(range[1]) < valueOf(range[3])) {
      if (result === valueOf(range[1])) return '下限';
      if (result === valueOf(range[3])) return '上限';
    }
  }
  if (term === '未満' || term === '以下') {
    const bound = limit.exec(left);
    if (!bound) return;
    const max = valueOf(bound[1]);
    const integer = new RegExp('^(?:の|である)整数.{0,8}(?:最大値|最も大きい(?:値|数))(?:は|が)(' + numeral + ')', 'u').exec(right);
    if (integer && Number.isSafeInteger(max)) {
      if (valueOf(integer[1]) === max - 1) return '未満';
      if (valueOf(integer[1]) === max) return '以下';
    }
    const range = interval.exec(left);
    if (range && valueOf(range[3]) === max && /両端を含[めむ]/u.test(left)) return '以下';
    const compare = new RegExp('(' + numeral + ')より(小さい|大きくない)', 'u').exec(left);
    if (compare && valueOf(compare[1]) === max && /(?:を|と)$/u.test(left.slice(0, bound.index))) {
      return compare[2] === '小さい' ? '未満' : '以下';
    }
  }
  if (term === '半径' || term === '直径') {
    const length = chord.exec(left);
    if (!length || result <= 0 || !/円|球/u.test(left) || (length[3] && suffix && length[3] !== suffix)) return;
    const radius = valueOf(length[2]) / (length[1] === 'から' ? 1 : 2);
    if (result === radius) return '半径';
    if (result === radius * 2) return '直径';
  }
  if (term === '二進数' || term === '十進数') {
    const binary = /(?:基数[2２二]|二進(?:数|法)).{0,6}?([01０１]+)を$/u.exec(left);
    if (binary && parseInt(binary[1].normalize('NFKC'), 2) === result && result > 1) return '十進数';
    const count = new RegExp('(' + numeral + ')(?:個|本|件|台|人|枚|点|という数|の値).{0,14}を$', 'u').exec(left);
    if (count && result > 1 && valueOf(count[1]).toString(2) === String(result)) return '二進数';
  }
}
