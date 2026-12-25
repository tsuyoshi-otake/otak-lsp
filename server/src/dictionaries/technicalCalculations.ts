import { numeral, valueOf } from './technicalQuantities';

// 小さな教材・操作説明の検算用。演算対象、条件、結果の位置を同じ節内で特定する。
// 式を実行するのではなく、ここで明示した量の関係だけを扱う。
type Correction = { offset: number; wrong: string; expected: string };
type Calculation = { context: RegExp; pattern: RegExp; evaluate: (m: RegExpMatchArray) => Correction | undefined };
// 長い識別番号の末尾を有限桁の数と誤認しない。積も整数精度が保てる範囲に限る。
const number = '(?<![0-9０-９〇零一二三四五六七八九十百千万億兆.．])(' + numeral + ')';
const digits = '〇一二三四五六七八九';

function preserveWidth(original: string, expected: string): string {
  return /[０-９Ａ-Ｆａ-ｆ]/u.test(original) ? expected.replace(/[0-9a-fA-F]/gu,
    c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)) : expected;
}

function format(original: string, value: number): string {
  if (/[0-9０-９]/u.test(original) || value < 0 || value > 9999 || !Number.isInteger(value)) {
    return preserveWidth(original, String(value));
  }
  if (value === 0) return original === '〇' ? '〇' : '零';
  let result = '';
  for (let i = 3; i >= 0; i--) {
    const digit = Math.floor(value / 10 ** i) % 10;
    if (digit) result += (digit === 1 && i > 0 ? '' : digits[digit]) + ['', '十', '百', '千'][i];
  }
  return result;
}

function numberCorrection(m: RegExpMatchArray, expected: number): Correction | undefined {
  const wrong = m[m.length - 1];
  const actual = valueOf(wrong);
  if (!Number.isFinite(actual) || !Number.isSafeInteger(expected) || expected === actual) return;
  return { offset: m[0].length - wrong.length, wrong, expected: format(wrong, expected) };
}

const subscript = '(?:添え?字|インデックス|添字番号)';
const indexing = /配列|リスト|要素|インデックス|添え?字/u;
const firstIndex = subscript + '(?:は|が|を|の開始位置(?:が|は)) *' + number + '(?:から|始まり|なら|を起点|で始ま|とする|の場合)';
const bases = /(?:十六|十|二|八|[1１][6６0０]|[2２8８])進(?:数|法)/u;
const base = '(' + bases.source + ')';
const scales = /(?:幅|横|縦|高さ|一辺|半径|直径|拡大|面積|体積|画素)/u;
const binary = /ビット|バイト|オクテット/u;

// 一辺を変えただけでは相似と限らない。全方向の倍率を確定できる形状・寸法を要求する。
function scaledDimension(m: RegExpMatchArray): Correction | undefined {
  if (!m.input?.startsWith('倍', m.index! + m[0].length) || /[一片]方|のみ|だけ|別々/u.test(m[0])) return;
  const volume = /体積|容積/u.test(m[2]);
  const shape = m.input.slice(Math.max(0, m.index! - 16), m.index);
  if (m[0].startsWith('一辺')) {
    if (!(volume ? /立方体/u : /正方形|正三角形|正多角形|立方体/u).test(shape)) return;
  } else if (/^(?:半径|直径)/u.test(m[0])) {
    if (!(volume ? /球体?|半球/u : /球|円(?:の|盤|板)|正円/u).test(shape)) return;
  } else if (volume) return;
  const factor = valueOf(m[1]);
  return factor > 0 ? numberCorrection(m, factor ** (volume ? 3 : 2)) : undefined;
}

const calculations: Calculation[] = [
  {
    context: indexing,
    pattern: new RegExp(firstIndex + '.{0,23}?' + number + '(?:番目|個目|つ目).{0,10}?' + subscript + '[はが＝=] *' + number, 'gu'),
    evaluate: m => valueOf(m[2]) > 0 ? numberCorrection(m, valueOf(m[1]) + valueOf(m[2]) - 1) : undefined
  },
  {
    context: indexing,
    pattern: new RegExp(firstIndex + '.{0,24}?' + number + '(?:個|要素|件).{0,12}?(?:末尾|最後).{0,10}?' + subscript + '[はが＝=] *' + number, 'gu'),
    evaluate: m => valueOf(m[2]) > 0 && valueOf(m[1]) !== valueOf(m[3]) ?
      numberCorrection(m, valueOf(m[1]) + valueOf(m[2]) - 1) : undefined
  },
  {
    context: indexing,
    pattern: new RegExp(firstIndex + '.{0,24}?' + number + '(?:個|要素|件).{0,12}?(先頭|末尾|最初|最後).{0,10}?' + subscript + '[はが＝=] *' + number, 'gu'),
    evaluate: m => {
      const first = valueOf(m[1]);
      const count = valueOf(m[2]);
      const actual = valueOf(m[4]);
      if (count <= 1 || ![first, count, actual].every(Number.isSafeInteger)) return;
      const pair = /先頭|末尾/u.test(m[3]) ? ['先頭', '末尾'] : ['最初', '最後'];
      const position = actual === first ? pair[0] : actual === first + count - 1 ? pair[1] : undefined;
      if (!position || position === m[3]) return;
      return { offset: m[0].lastIndexOf(m[3]), wrong: m[3], expected: position };
    }
  },
  {
    context: bases,
    pattern: new RegExp(base + '(?:の|で(?:の|表した))? *([0-9０-９A-FＡ-Ｆa-fａ-ｆ]+|[一二三四五六七八九十百千]+) *[をは] *' +
      base + '(?:では|で(?:表す|示す|書く|記す)と|に(?:直す|変換する)と) *([0-9０-９A-FＡ-Ｆa-fａ-ｆ]+)', 'gu'),
    evaluate: m => {
      const from = valueOf(m[1].slice(0, -2));
      const to = valueOf(m[3].slice(0, -2));
      const source = m[2].normalize('NFKC');
      const result = m[4].normalize('NFKC');
      const kanji = !/^[a-f0-9]+$/iu.test(source);
      if (from === to || kanji && from !== 10 || !kanji && [...source].some(c => parseInt(c, 16) >= from)) return;
      const value = kanji ? valueOf(source) : parseInt(source, from);
      if (!Number.isSafeInteger(value) || ![2, 8, 10, 16].includes(to)) return;
      const expected = value.toString(to);
      if (expected === result.toLowerCase().replace(/^0+(?=.)/u, '')) return;
      const output = /^0/u.test(result) ? expected.padStart(result.length, '0') : expected;
      return { offset: m[0].length - m[4].length, wrong: m[4], expected: preserveWidth(m[4], /[a-f]/u.test(result) ? output : output.toUpperCase()) };
    }
  },
  {
    context: scales,
    pattern: new RegExp('(?:縦(?:と|・|、)?横|横(?:と|・|、)?縦|幅(?:と|・|、)高さ|一辺|半径|直径).{0,18}?' + number +
      '倍(?:に|すると|とし).{0,17}?(面積|総画素数|画素数の合計|総ピクセル数|体積|容積)[はが](?:元の|もとの|従来の)?' + number, 'gu'),
    evaluate: scaledDimension
  },
  {
    context: binary,
    pattern: new RegExp(number + ' *(ビット|バイト|オクテット)(?:は|が|＝|=|を換算すると) *' + number + '(?= *(?:ビット|バイト|オクテット))', 'gu'),
    evaluate: m => {
      const target = m.input?.slice(m.index! + m[0].length, m.index! + m[0].length + 16).trimStart();
      if (!target || (m[2] === 'ビット') === target.startsWith('ビット')) return;
      return numberCorrection(m, valueOf(m[1]) * (m[2] === 'ビット' ? 1 / 8 : 8));
    }
  },
  {
    context: binary,
    pattern: new RegExp(number + 'ビット(?:で|の).{0,12}?(?:表現|表せ|区別).{0,15}?(?:通り|種類|パターン|組合せ|組み合わせ|状態|数値|値)(?:の数)?[はが]' + number, 'gu'),
    evaluate: m => {
      const width = valueOf(m[1]);
      if (!Number.isInteger(width) || width < 1 || width > 52 || /予約|符号|最大値|から/u.test(m[0])) return;
      return numberCorrection(m, 2 ** width);
    }
  },
  {
    context: /余事象/u,
    pattern: new RegExp('確率.{0,16}余事象.{0,12}確率の(?:和|合計)[はが](?:常に|必ず)?' + number, 'gu'),
    evaluate: m => m.input?.slice(m.index! + m[0].length).match(/^[%％]/u) ? numberCorrection(m, 100) : numberCorrection(m, 1)
  }
];

const boundary = /[。！？\r\n「」『』\x60]|[ \t]{2,}/gu;

export function* calculationContrasts(text: string) {
  let begin = 0;
  for (const stop of text.matchAll(boundary)) {
    yield* evaluateSlice(text, begin, stop.index!);
    begin = stop.index! + stop[0].length;
  }
  if (begin < text.length) yield* evaluateSlice(text, begin, text.length);
}

function* evaluateSlice(text: string, begin: number, finish: number) {
  const sentence = text.slice(begin, finish);
  if (!/[0-9０-９一二三四五六七八九十百千零〇]|ゼロ/u.test(sentence)) return;
  for (const { context, pattern, evaluate } of calculations) {
    if (!context.test(sentence)) continue;
    for (const m of sentence.matchAll(pattern)) {
      const after = sentence.slice(m.index! + m[0].length, m.index! + m[0].length + 20);
      if (/^[0-9０-９,.．万億兆]|^[はが]?約|^(?:以上|以下|未満|より|から|分の|を超)|(?:ではな|ません|とは限ら|にならな|と誤|とすれ|と思い込|という誤)/u.test(after)) continue;
      if (/(?:ずつ減|ずつ飛ば|間引|逆順|場合を除|を除く|実行前|ただし|と仮定|歩幅|刻み|減少|[2-9２-９二三四五六七八九十]つ?ずつ)/u.test(m[0])) continue;
      if (/(?:たとえば|例えば|仮に|もしも)/u.test(sentence.slice(Math.max(0, m.index! - 24), m.index))) continue;
      const result = evaluate(m);
      if (!result) continue;
      const scopeStart = begin + m.index!;
      const start = scopeStart + result.offset;
      yield { start, end: start + result.wrong.length, replacement: result.expected, scopeStart, scopeEnd: scopeStart + m[0].length + after.length };
    }
  }
}
