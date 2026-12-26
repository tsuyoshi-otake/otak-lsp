// 単位を定義する等式と通常の測定値を区別する。丸めを含む近似値、
// 目盛りの刻みだけを表す文や、複数の関係式が混ざる文は推定しない。
interface Scale { name: string; kind: string; value: number }
const scales: Scale[] = [];
function scale(kind: string, names: Record<string, number>) {
  for (const [name, value] of Object.entries(names)) scales.push({ name, kind, value });
}

// 同じ物理量なら共通の基準に直して比較できる。換算元と換算先の組は列挙しない。
const length = { メートル: 1, ミリメートル: .001, センチメートル: .01, キロメートル: 1000,
  インチ: .0254, フィート: .3048, ヤード: .9144, 陸マイル: 1609.344, 海里: 1852 };
for (const [name, value] of Object.entries(length)) {
  scale('長さ', { [name]: value });
  scale('面積', { ['平方' + name]: value ** 2 });
  scale('体積', { ['立方' + name]: value ** 3 });
}
scale('面積', { アール: 100, ヘクタール: 10000, エーカー: 4840 * length.ヤード ** 2 });
scale('体積', { リットル: .001, ミリリットル: .000001 });
scale('角度', { 度: 1, 角分: 1 / 60, 角秒: 1 / 3600, ラジアン: 180 / Math.PI });
scale('時間', { 秒: 1, ミリ秒: .001, 分: 60, 時間: 3600 });
scale('質量', { グラム: 1, ミリグラム: .001, キログラム: 1000, トン: 1000000, ポンド: 453.59237, オンス: 453.59237 / 16 });

const numerals = /(?:[0-9]+(?:\.[0-9]+)?|[〇零一二三四五六七八九十百千万]+)/u;
function numberOf(text: string): number {
  if (/^\d/u.test(text)) return Number(text);
  const values: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
  let total = 0, group = 0, n = 0;
  for (const c of text) {
    if (c === '万') {
      total += (group + n || 1) * 10000;
      n = group = 0;
    } else if (values[c]) {
      group += (n || 1) * values[c];
      n = 0;
    } else n = n * 10 + Math.max(0, '〇一二三四五六七八九'.indexOf(c));
  }
  return total + group + n;
}

interface Dimension {
  name: string;
  property: RegExp;
  // 記述順が入れ替わっていても同じ。積と比は量の種類・関係語で分ける。
  factors: string[];
  condition?: RegExp;
}
const dimensions: Dimension[] = [
  { name: 'アンペア', property: /電流/u, factors: ['クーロン', '秒'], condition: /通過|流れ|流す|毎秒|秒間/u },
  { name: 'クーロン', property: /電荷/u, factors: ['アンペア', '秒'], condition: /運ぶ|流れ|流す|通過|移動/u },
  { name: 'ボルト', property: /電位差|電圧/u, factors: ['ジュール', 'クーロン'] },
  { name: 'オーム', property: /(?:電気)?抵抗/u, factors: ['ボルト', 'アンペア'], condition: /流[れるしす]|電流/u },
  { name: 'ジーメンス', property: /コンダクタンス|電気伝導度/u, factors: ['ボルト', 'アンペア'] },
  { name: 'ワット', property: /電力|仕事率|仕事|エネルギー/u, factors: ['ジュール', '秒'], condition: /毎秒|秒間|秒当たり|秒あたり/u },
  { name: 'ジュール', property: /仕事|エネルギー/u, factors: ['ニュートン', 'メートル'], condition: /力の方向|同じ方向|力と平行/u },
  { name: 'ヘンリー', property: /インダクタンス/u, factors: ['アンペア', 'ボルト'], condition: /毎秒|秒間に/u },
  { name: 'ファラド', property: /静電容量|キャパシタンス/u, factors: ['クーロン', 'ボルト'] },
  { name: 'パスカル', property: /圧力|応力/u, factors: ['ニュートン', '平方メートル'], condition: /垂直|直角|一様/u },
  { name: 'ニュートン', property: /加速度/u, factors: ['キログラム', 'メートル'], condition: /毎秒毎秒|毎秒二乗|毎秒の速度変化/u },
  { name: 'ヘルツ', property: /周波数|振動|繰り返|周期/u, factors: ['秒', '回'] },
  { name: 'ルーメン', property: /光束/u, factors: ['カンデラ', 'ステラジアン'] },
  { name: 'ルクス', property: /照度/u, factors: ['ルーメン', '平方メートル'] },
  { name: 'テスラ', property: /磁束密度/u, factors: ['ウェーバ', '平方メートル'], condition: /垂直|直角/u },
  { name: 'ウェーバ', property: /磁束(?!密度)/u, factors: ['テスラ', '平方メートル'], condition: /垂直|直角/u },
  { name: 'ノット', property: /速[さ度]|速力|進む/u, factors: ['時間', '海里'] }
];

const names = [...new Set([...scales.map(s => s.name), ...dimensions.flatMap(d => [d.name, ...d.factors]),
  'デシベル', 'ガロン', 'マイル毎時'])].sort((a, b) => b.length - a.length);
const term = new RegExp(names.join('|'), 'gu');
const amount = new RegExp('(' + numerals.source + ')(' + names.join('|') + ')(?![ァ-ヺー])', 'gu');

function derive(d: string): string | undefined {
  if (/およそ|約(?:[0-9一二三四五六七八九十])|ほぼ|概算|概ね|近似|丸め|以上|未満|以下|[〜～±]|換算誤差|[0-9],[0-9]|(?:[0-9]|[〇零一二三四五六七八九十])点[〇零一二三四五六七八九0-9]/u.test(d)) return;
  // 「三千六百分の一」の「分」は時間の単位ではない。
  const seen = [...d.matchAll(amount)].filter(m => m[2] !== '分' ||
    !/^の[〇零一二三四五六七八九十百千万0-9]/u.test(d.slice(m.index! + m[0].length)));
  if (!seen.length && /(?:弧の長さ|弧長)(?:が|と)半径(?:と|が)(?:等し|同じ)/u.test(d) && /中心角/u.test(d)) return 'ラジアン';
  if (seen.length === 1) {
    const [, number, name] = seen[0];
    const s = scales.find(e => e.name === name);
    if (!s) return;
    const fraction = new RegExp('^の(' + numerals.source + ')分の(' + numerals.source + ')', 'u').exec(
      d.slice(seen[0].index! + seen[0][0].length));
    const value = s.value * numberOf(number) * (fraction ? numberOf(fraction[2]) / numberOf(fraction[1]) : 1);
    if (!Number.isFinite(value) || value <= 0 || /(?:毎秒|毎時|毎分|当たり|あたり|を掛け|を足[すし]|で割|で除)/u.test(d)) return;
    const matches = scales.filter(e => e.kind === s.kind && Math.abs(e.value - value) <= value * 1e-12);
    if (matches.length === 1 && (value !== s.value || fraction)) return matches[0].name;
  }
  if (seen.length !== 2 || seen.some(m => numberOf(m[1]) !== 1)) return;
  const matches = dimensions.filter(e => e.property.test(d) && e.factors.every(factor => seen.some(m => m[2] === factor)) &&
    (!e.condition || e.condition.test(d)));
  return matches.length === 1 ? matches[0].name : undefined;
}

function labelsUnit(before: string, after: string): boolean {
  // 定義・換算表・明示的な等式に限る。数値の付いた単位を一般の記録から拾わない。
  return /(?:単位は|単位を|を(?:一|1)(?:単位)?とする|の表示を|に用いる単位は|の単位が)$/u.test(before) ||
    /(?<![〇零一二三四五六七八九十百千万0-9.])(?:一|1)$/u.test(before) &&
      /^(?:が|は|に対応する量が|に相当するのは|の欄に|[=＝])/u.test(after) ||
    /^の定義は/u.test(after) || /^に換算する/u.test(after) && /を(?:一|1)単位とする/u.test(after) ||
    /^単位で/u.test(after) && /一目盛りは/u.test(after) && /を示す目盛りは$/u.test(before);
}

export function inferUnit(text: string) {
  if (!/(?:[一1１]単位|の単位は|換算表|の定義|一目盛り|等しい|に当たる|に相当|に対応する量|を[一1１]とする|を基準に|＝|=)/u.test(text) ||
      /ではな|でなく|誤り|未定|併記|異なる|どちら|または|例え|と呼ばな|とは限ら|に変換した|とは違|以外|(?:表|示)さな|に当たら|に相当しな|等し(?:くな[いかく]|からず)|不正解|しない|しません|間違|誤[記用]|ない場合|代わり|別の|換算した値|換算した後/u.test(text)) return;
  if (/比較/u.test(text) && !/を基準に比較/u.test(text)) return;
  let result;
  for (const m of text.matchAll(term)) {
    const start = m.index!, end = start + m[0].length;
    const before = text.slice(0, start), after = text.slice(end);
    if (/[ァ-ヺーa-zA-Z]$/u.test(before) || /^[ァ-ヺーa-zA-Z]/u.test(after) || !labelsUnit(before, after)) continue;
    if (['度', '回', '分', '秒', '時間'].includes(m[0]) && !/単位|換算|角度|中心角/u.test(text)) continue;
    // 等式左辺に付く「一」を落とし、左右の断片の数字をつなげない。
    const d = (before.replace(/[一1１]$/u, '') + ' ' + after).normalize('NFKC');
    const replacement = derive(d);
    if (!replacement || m[0] === replacement) continue;
    if (result) return;
    result = { start, end, replacement };
  }
  return result;
}
