import { inferAggregate } from './technicalAggregation';
import { inferMeter } from './technicalMeter';
import { inferUnit } from './technicalUnits';

// 計算に使った量と、計算結果に付けた名前を分ける。対象名は登録せず、
// 単位や計算方法が矛盾している部分だけを組み直す。数値や単位そのものは変更しない。
interface Prediction { start: number; end: number; replacement: string }
interface NamedQuantity { start: number; name: string; description: string }

const noun = /[\p{Script=Han}々ァ-ヺーA-Za-z0-9Ａ-Ｚａ-ｚ０-９]{2,32}/gu;
const isolated = /(?:ではな|でなく|ではありま|とはいえ|ていな|ていませ|定義しな|定義しませ|と呼びませ|というのは誤|とは限ら|ことはな|と違|に対し(?!ての)|ならな|だとは|と呼ば(?:な|ず|ぬ)|と言えな|と[はい]えな|というわけでは|のは誤|が誤|誤[用記解]|間違|比較する|比べる|比較した|どちら|区別|併用|の代わり|別の単位|仮定|仮に|たとえば|例えば|を例に|換算する前|を使って求めた|を基に計算した)/u;
const marker = /^(?:と(?:呼|称|い[うい]|定義|表記|記[すし]|名付け|し(?:て)?(?:記録|表示|報告|扱|保存|定義|計算|集計|示))|の(?:欄|項目|項)(?:に|へ)(?:記|書|入力|表示|示)|だ|である|です|に(?:当たる|相当する)|と(?:書き|示|記載|記入))/u;
const explicit = /^(?:とは|を(?:求める|算出する|計算する)(?:式|際|には|方法)|に(?:相当する|当たる)(?:量|値|指標|計器)|という(?:用語|名称|指標|の)は|の(?:定義|意味|求め方|計算式)は|(?:が|の値が)(?:示す|意味する|表す)のは|として(?:記録|示|表示|扱|報告).{0,5}のは|に(?:相当|該当).{0,6}(?:のは|値として)|[：:＝=])/u;
const splitActions = /その後|続いて|次に|したあと|した後|その前に|一方|ただし|これに対し|それに対し|だが|しかし|ことにより|を使って|を用いて|を利用して/u;
const rightDefinition = /(?:を指[すし]|を示[すし]|を意味|を表[すし]|(?:量|数|値|もの|器具|機器|装置|計器|割合|比|差|積|時間|距離|速さ|大きさ)(?:のこと|である|です|だ|とする|$)|で求め[るた]|で計算[すし]|として定義)/u;
const labelShape = /(?:計|率|比|差|積|和|流量|風速|速度|距離|時間|周期|周波数|密度|質量|濃度|電流|電圧|電力|抵抗|電荷|電力量|電荷量|エネルギー|容量|比熱|エンタルピー|エントロピー|圧力|膨張係数|気圧|温度|湿度|面積|体積|角度|回数|流速|振動数|頻度|平均|合計|総計|偏差|件数|個数|人数|台数|数|量|値|高さ|深さ|速力|充電|放電|電源|較差|変化|気温|降水量)$/u;

function* descriptions(text: string): Generator<NamedQuantity> {
  for (const match of text.matchAll(noun)) {
    const name = match[0], start = match.index!, end = start + name.length;
    if (!labelShape.test(name) || /[./@_#+-]/u.test(text[start - 1] ?? '') ||
        /[\p{Script=Han}ァ-ヺー\w./@_#+-]/u.test(text[end] ?? '')) continue;
    const left = text.slice(0, start).replace(/[「『（(]$/u, '').trimEnd();
    const right = text.slice(end).replace(/^[」』）)]/u, '').trimStart();
    if (/^(?:とは(?:違|異な|呼ば)|と(?:併記|同じ|並べ|比べ)|を基に|を使|を求めるため|(?:を|に)換算|に対する|による|の(?:調整|変化率|補正|代わり))/u.test(right)) continue;
    // 測定名を前に置く叙述と、計算結果に名前を与える叙述を区別する。
    // 式の中の変数、複数の文から寄せ集めた手掛かり、単なる測定値の比較は使わない。
    const after = right.split(splitActions)[0];
    const before = left.split(splitActions).pop() ?? '';
    if (explicit.test(after) || /^は[、，]?/u.test(after) && rightDefinition.test(after)) {
      if (after.length >= 7) yield { start, name, description: after };
    } else if (before.length >= 7 &&
        (marker.test(right) && /(?:を|が|は|値|なら|量|の名称|の名|のこと|すなわち|を[、，]?\s*(?:専門用語|数学用語|略称)で|[：:＝=])$/u.test(before) ||
        /(?:に相当する|を示す|を表す|を意味する|から求めた|で算出した|に当たる|から算出した)$/u.test(before) &&
        /^(?:は|を|の|が|として|に|で|$)/u.test(right))) {
      yield { start, name, description: before };
    }
  }
}

type Operation = '比' | '積' | '差' | '和';
interface Formula { first: string; second: string; operation: Operation }
const quantityPair: readonly (readonly [Operation, RegExp])[] = [
  ['比', /([一-鿿ァ-ヺー]+)(?:の値)?を(?:[一-鿿ァ-ヺー]+の)?([一-鿿ァ-ヺー]+)(?:の値)?で(?:割[るりっ]|除[すし算])/u],
  ['比', /([一-鿿ァ-ヺー]+)[÷／/]([一-鿿ァ-ヺー]+)/u],
  ['積', /([一-鿿ァ-ヺー]+)(?:に|と)(?:[一-鿿ァ-ヺー]+の)?([一-鿿ァ-ヺー]+)を(?:掛け|かけ|乗[じ算])/u],
  ['積', /([一-鿿ァ-ヺー]+)[×＊*]([一-鿿ァ-ヺー]+)/u],
  ['差', /([一-鿿ァ-ヺー]+)から(?:[一-鿿ァ-ヺー]+の)?([一-鿿ァ-ヺー]+)を(?:引[くきい]|差し引|減[じ算])/u],
  ['和', /([一-鿿ァ-ヺー]+)(?:に|と)(?:[一-鿿ァ-ヺー]+の)?([一-鿿ァ-ヺー]+)を(?:足[すし]|加え|加算|合計)/u]
];
function formula(description: string): Formula | undefined {
  const compact = description.replace(/ /gu, '');
  for (const [operation, pattern] of quantityPair) {
    const pair = pattern.exec(compact);
    if (pair) return { first: pair[1], second: pair[2], operation };
  }
  const pair = /([一-鿿ァ-ヺー]+)と(?:[一-鿿ァ-ヺー]+の)?([一-鿿ァ-ヺー]+)の(?:両者の)?(比|積|差|和)(?!較|分|率以外)/u.exec(compact);
  if (pair) return { first: pair[1], second: pair[2], operation: pair[3] as Operation };
  const relative = /([一-鿿ァ-ヺー]+)に対する(?:[一-鿿ァ-ヺー]+の)?([一-鿿ァ-ヺー]+)の(?:割合|比)/u.exec(compact);
  if (relative) return { first: relative[2], second: relative[1], operation: '比' };
  return;
}

// 比の分母・積の一因子が変わると量の種類も変わる。左辺 = 第一因子 × 第二因子。
// 例として電力量 = 電力 × 時間なら、電力量 ÷ 時間から電力も逆引きできる。
const products: readonly (readonly [string, string, string])[] = [
  ['電力量', '電力', '時間'], ['電荷量', '電流', '時間'], ['電圧', '抵抗', '電流'],
  ['電力', '電圧', '電流'], ['質量', '密度', '体積'], ['体積', '面積', '高さ'],
  ['面積', '幅', '長さ'], ['距離', '速度', '時間'], ['速度', '加速度', '時間'],
  ['質量', '質量流量', '時間'], ['体積', '体積流量', '時間'], ['力', '圧力', '面積'],
  ['熱量', '熱容量', '温度差'], ['熱容量', '比熱容量', '質量'], ['電流', '電流密度', '面積']
];
const variants: Readonly<Record<string, string>> = {
  電位差: '電圧', 電荷: '電荷量', 抵抗値: '抵抗', 道のり: '距離', 速さ: '速度', 所要時間: '時間',
  横幅: '幅', 奥行き: '長さ', 底面積: '面積', 厚み: '高さ'
};
const kinds = [...new Set([...products.flat(), ...Object.keys(variants)])].sort((a, b) => b.length - a.length);
function kind(text: string): string | undefined {
  const suffix = kinds.find(candidate => text.endsWith(candidate));
  if (!suffix || suffix === '力' && /(?:入力|出力|効力|能力|動力|推力)$/u.test(text)) return;
  return variants[suffix] ?? suffix;
}

const alternatives: readonly (readonly string[])[] = [
  ['電力', '電力量', '電流', '電圧', '抵抗', '電荷量'], ['質量', '密度', '体積'],
  ['面積', '体積'], ['距離', '速度', '加速度'], ['質量流量', '体積流量'],
  ['熱容量', '比熱容量'], ['電流', '電流密度']
];
function resultKind(pair: Formula): string | undefined {
  const first = kind(pair.first), second = kind(pair.second);
  if (!first || !second) return;
  for (const [product, x, y] of products) {
    if (pair.operation === '積' && (first === x && second === y || first === y && second === x)) return product;
    if (pair.operation === '比' && first === product) {
      if (second === x) return y;
      if (second === y) return x;
    }
  }
  return;
}

function arithmetic(name: string, description: string): string | undefined {
  // 単位を明記した式でも、量名と単位の対応が壊れていたら式を採用しない。
  let conflict = false;
  const operands = description.replace(/([一-鿿ァ-ヺー]+)\s*[(\[]([A-Za-zΩμ0-9/]+)[)\]]/gu,
    (_, label: string, unit: string) => {
      const indicated = unitKind(unit);
      if (indicated && kind(label) !== indicated) conflict = true;
      return label;
    });
  if (conflict) return;
  const pair = formula(operands);
  if (!pair || pair.first === pair.second ||
      /(?:をさらに|さらに.{0,6}で割|求めた後|の逆数|平方根|二乗|累乗|補正した|の変化|の標準偏差|の分散|で正規化|交流|力率|皮相|実効値)/u.test(description)) return;
  // 二つの量がともに名前に含まれる場合だけ、未知の語幹と演算名を組み合わせる。
  // 片方の量の名称だけを含む場合には、もう一方の次元を無視しない。
  const symbol = /(.{2,})(比|差|積|和)$/u.exec(name);
  if (symbol && !/(?:面積|体積|容積|濃度差の|飽和)$/u.test(name)) {
    const root = symbol[1];
    if (pair.first.endsWith(root) && pair.second.endsWith(root) ||
        root === pair.first + pair.second || root === pair.second + pair.first) {
      // 「電圧差」と「電圧比」は比較できるが、電圧同士の積の標準名は仮定しない。
      if (pair.operation !== symbol[2] && (/^(?:比|差)$/u.test(pair.operation) ||
          root === pair.first + pair.second || root === pair.second + pair.first)) return root + pair.operation;
    }
  }
  const original = kind(name), inferred = resultKind(pair);
  if (!original || !inferred || inferred === original || !name.endsWith(original) ||
      !alternatives.some(group => group.includes(inferred) && group.includes(original))) return;
  const base = name.slice(0, -original.length);
  if (base && /^(?:断|底|表|側|床|内|外|合成|全|定格|最大|最小|比)$/u.test(base)) return;
  return base + inferred;
}

// SI 接頭語の違いだけでは名称を決めない。明記された単位は反証に使う。
const units: readonly (readonly [RegExp, string])[] = [
  [/^[μmkMG]?W$/u, '電力'], [/^[μmkMG]?Wh$/u, '電力量'], [/^[μmk]?V$/u, '電圧'],
  [/^[μmk]?A$/u, '電流'], [/^[μmkM]?Ω$/u, '抵抗'], [/^[μmk]?C$/u, '電荷量'],
  [/^[μmk]?g$/u, '質量'], [/^(?:[cm]?m3|[mμ]?L)$/u, '体積'],
  [/^[cm]?m2$/u, '面積'], [/^(?:s|min|h)$/u, '時間'],
  [/^[cmk]?m\/(?:s|h)$/u, '速度'], [/^[cmk]?m\/s2$/u, '加速度'],
  [/^[μmk]?g\/(?:s|min|h)$/u, '質量流量'], [/^(?:[cm]?m3|[mμ]?L)\/(?:s|min|h)$/u, '体積流量'],
  [/^mol\/(?:s|min|h)$/u, 'モル流量'], [/^[kMG]?Hz$/u, '周波数']
];
function unitKind(unit: string): string | undefined {
  return units.find(([pattern]) => pattern.test(unit))?.[1];
}
function conflictingUnit(replacement: string, description: string): boolean {
  const target = units.find(([, quantity]) => replacement.endsWith(quantity) &&
    !(quantity === '速度' && replacement.endsWith('加速度')))?.[1];
  if (!target) return false;
  for (const [, unit] of description.matchAll(/(?:^|[^a-zA-Z/])([A-Za-zΩμ0-9/]+)(?=(?:単位|で(?:表|記|示|測|読)|と(?:表|記|示)))/gu)) {
    const indicated = unitKind(unit);
    if (indicated && indicated !== target) return true;
  }
  return false;
}

const perTime = /単位時間|毎(?:秒|分|時)|(?:秒|分|時間)(?:間)?(?:当たり|あたり|ごと|につき)|[1１一](?:秒|分|時間)(?:間)?に/u;
const mass = /(?<!物)質量|重量|重さ|キログラム|グラム|(?:^|[^a-zA-Z])(?:kg|mg|g)(?![a-zA-Z])/u;
const volume = /体積|容積|(?:ミリ)?リットル|立方(?:メートル|センチ)|(?:^|[^a-zA-Z])(?:[cm]?m3|mL|L)(?![a-zA-Z])/u;
const amount = /物質量|モル数|(?:^|[^a-zA-Z])mol(?![a-zA-Z])/u;
const frequency = /周期|振動|繰り返|サイクル|波形|点滅|発振/u;
const pulses = /回数|何回|個数|回分|の数/u;
const through = /流[れ入出量]|通過|運[ぶば]|流す|供給|送り込|送[るりっ]|輸送|排出|吐出|吸い込/u;
const integral = /積分|積算|累計|合計|総和|総エネルギー|総量|総計/u;
const ratio = /百分率|割合|比率|全体に占める|パーセント|%|を分母/u;
const fraction = /(?:に対する|で割|で除|のうち|に占める|を分母|の比|百分率)/u;
const transfer = /(?:へ|に|へと)(?:変換|移動|変え)|減らすため|増やすため|に基づく|を求めてから|換算表/u;
// 多段計算は最初の式だけで判断しない。平均値など演算の列全体を認識するものだけ残す。
const multipleOperations = /(?:積分|積算|合計|累計|総和|の積|の差|の商|の比).{0,20}(?:で割|を掛け|で除|を引[くい]|を足[すし])|(?:で割っ|を掛け|を引い|を足し).{0,16}(?:で割|を掛け|で除|を引[くい]|を足[すし])/u;
const derivative = /変化量|変化率|変化する速さ|増加量|微分|(?:で|を)割/u;
const currentUnit = /アンペア|(?:^|[^A-Za-z])[mμk]?A(?![A-Za-z])/u;
const voltageUnit = /ボルト|(?:^|[^A-Za-z])[mμk]?V(?![A-Za-z])/u;
const duration = /経過時間|所要時間|時間間隔|かかる時間|要する時間|始めてから|続いた時間|時間の長さ/u;

// 二つの根拠は演算の両側または異なる性質から取る。例えば流量なら「何を」
// と「時間当たり」を別に求める。単位だけで量を選ばず、反証がある場合は保留する。
function basis(name: string, d: string): string | undefined {
  // 流れそのものと断面で規格化した量。体積流量と質量流量を混同しない。
  const flowSpeed = /(平均流速|体積流量|流速|流量)$/u.exec(name);
  if (flowSpeed && /断面積|流路面積/u.test(d) && !mass.test(d) && !/(?:質量|モル)流量$/u.test(name)) {
    const area = /(?:断面積|流路面積)(?:で割|で除)/u.test(d);
    const throughput = /体積流量/u.test(d) || volume.test(d) && perTime.test(d) && through.test(d);
    if (area && throughput && flowSpeed[1].endsWith('流量')) return name.slice(0, flowSpeed.index) + '平均流速';
    if (/平均流速|平均速度/u.test(d) && /掛け|かけ|の積|乗じ/u.test(d) && flowSpeed[1].endsWith('流速')) {
      return name.slice(0, flowSpeed.index) + '体積流量';
    }
  }
  const match = /(質量|体積|モル)(流量|流束|分率|割合|濃度)$/u.exec(name);
  if (match && !name.endsWith('質量モル濃度')) {
    const [suffix, , family] = match;
    const flow = family === '流量' || family === '流束';
    if (family === '濃度' && /溶媒/u.test(d) && amount.test(d)) {
      if (/単位質量|質量で(?:割|除)|キログラム|kg\b/u.test(d) && !/単位体積|リットル|\/L\b/u.test(d)) {
        return name.slice(0, -suffix.length) + '質量モル濃度';
      }
      return;
    }
    if (flow && !(through.test(d) && (perTime.test(d) || /(?:kg|mol|m3|L)\/(?:s|min|h)/u.test(d)))) return;
    if (!flow && family !== '濃度' && (!fraction.test(d) || !/成分|混合|全体|試料|材料|全量/u.test(d))) return;
    if (family === '濃度' && !/溶液|溶質|単位体積/u.test(d)) return;
    const unitVolume = /単位体積|溶液.{0,5}(?:当たり|あたり|につき)|\/L\b/u.test(d);
    const candidates = [mass.test(d) && '質量', volume.test(d) && !unitVolume && '体積', amount.test(d) && 'モル'].filter(Boolean);
    if (candidates.length === 1) return name.slice(0, -suffix.length) + candidates[0] + family;
  }

  if (name.endsWith('質量モル濃度') && amount.test(d)) {
    // 分母にする物質が溶媒か溶液かと、分母自体の次元の両方を見る。
    const solvent = /溶媒/u.test(d) && /単位質量|質量で(?:割|除)|キログラム|kg\b/u.test(d);
    const solution = /溶液|溶けた液/u.test(d) && /単位体積|体積で(?:割|除)|リットル|\/L\b|1\s*L\b/u.test(d);
    if (solvent !== solution) return name.replace(/(?:質量)?モル濃度$/u, solvent ? '質量モル濃度' : 'モル濃度');
  }

  const normalized = /(比)?(熱容量|エンタルピー|内部エネルギー|エントロピー|表面積)$/u.exec(name);
  if (normalized) {
    const base = normalized[2];
    if (base === '熱容量') {
      if (!/熱量|熱エネルギー|必要な熱/u.test(d) || !/温度|ケルビン|1\s*K\b/u.test(d)) return;
    } else if (!d.includes(base)) return;
    const perMass = /単位質量|(?:一|1)\s*(?:キログラム|kg|グラム|g)(?:分|の|当たり|あたり|につき)|質量で割|\/(?:kg|g)\b/u.test(d);
    const entire = /全体|全量|丸ごと|まるごと|合計|総和/u.test(d);
    if (perMass !== entire) return name.slice(0, -normalized[0].length) + (perMass ? '比' : '') + base;
  }

  const density = /(線|面|体積)([一-鿿ァ-ヺー]{0,8})密度$/u.exec(name);
  if (density && !/断面|平面|表面|界面|曲面|裏面/u.test(name)) {
    if (density[2] && !d.includes(density[2]) || !/個数|本数|分子数|質量|電荷|エネルギー|物質量|粒子|の数/u.test(d)) return;
    const dimension = [
      /単位長さ|長さ(?:当たり|あたり|で割)/u.test(d) && '線',
      /単位面積|面積(?:当たり|あたり|で割)/u.test(d) && '面',
      /単位体積|体積(?:当たり|あたり|で割)/u.test(d) && '体積'
    ].filter(Boolean);
    if (dimension.length === 1) return name.slice(0, density.index) + dimension[0] + density[2] + '密度';
  }
  return;
}

function integrated(name: string, d: string): string | undefined {
  const power = /電力(量)?$/u.exec(name);
  if (power) {
    const energy = /ワット時|[kMG]?Wh\b|キロジュール|ジュール(?!毎秒)|J\b/u.test(d);
    const workRate = /ワット(?!時)|[kMG]?W(?![a-zA-Z])|ジュール毎秒/u.test(d);
    if (integral.test(d) && /平均|あたり|当たり|につき|単位時間|毎秒|毎時/u.test(name + d)) return;
    const sum = integral.test(d) && /電力|時間|エネルギー/u.test(d) ||
      energy && /消費|発電|供給|使用|蓄積/u.test(d) && !perTime.test(d);
    const instant = perTime.test(d) && /仕事|消費|電気エネルギー|発電|エネルギー/u.test(d) && !integral.test(d) ||
      workRate && /瞬間|その時点|瞬時/u.test(d);
    if (sum === instant || sum && workRate || instant && energy && !perTime.test(d)) return;
    return name.replace(/電力量?$/u, sum ? '電力量' : '電力');
  }
  if (/(?:加速度|速度)$/u.test(name)) {
    if (/加速度|回転数|回転速度|角度差|積分/u.test(d)) return;
    const motion = /移動距離|進んだ距離|変位|位置|回転角|角度/u.test(d);
    const twice = /二階微分|[二2]回微分|[二2]度微分|[二2]次微分/u.test(d);
    const acceleration = derivative.test(d) && /速度|速さ/u.test(d) && /単位時間|時間(?:に|で|当たり)|毎秒|m\/s2/u.test(d) ||
      motion && twice && /時間/u.test(d);
    const speed = motion && !twice && (perTime.test(d) || /時間で(?:割|微分)|時間に対する変化|時間微分/u.test(d));
    if (speed === acceleration || acceleration && /m\/s(?!2)(?:$|[^A-Za-z])/u.test(d) || speed && /m\/s2/u.test(d)) return;
    return name.replace(/(?:加)?速度$/u, speed ? '速度' : '加速度');
  }
  if (/(?:周波数|振動数|周期)$/u.test(name) && frequency.test(d)) {
    const cycles = (perTime.test(d) || /ヘルツ|Hz\b/u.test(d)) && pulses.test(d);
    const period = /一回|1回|一周期|一つの波|1周期|[一1]サイクル/u.test(d) && duration.test(d);
    if (cycles !== period && cycles === name.endsWith('周期')) {
      return name.replace(/(?:周波数|振動数|周期)$/u, cycles ? '周波数' : '周期');
    }
  }
  return;
}


// 率と総数を入れ替えるときは、分母・分子の存在に加え、共通の語幹が指す事象も照合する。
// 例外的に「比」と「率」がいずれも一般に使われる量は、単なる百分率表記では区別しない。
function proportion(name: string, d: string): string | undefined {
  if (/間隙[率比]$|含水[率比]$/u.test(name)) {
    const voids = name.endsWith('間隙率') || name.endsWith('間隙比');
    if (voids ? !/空隙|隙間|すき間|間隙|空間/u.test(d) || !volume.test(d)
      : !/水分|水の|含まれる水/u.test(d) || !mass.test(d)) return;
    const whole = /(?:全体|全容積|全質量|湿潤|乾燥前).{0,8}(?:に対する|を分母|で割|で除|に占める|のうち)/u.test(d);
    const part = /(?:固体|土粒子|乾燥(?:後|した)|乾いた|乾燥質量|固形分).{0,8}(?:に対する|を分母|で割|で除)/u.test(d);
    if (whole !== part) return name.slice(0, -1) + (whole ? '率' : '比');
  }
  const count = /^(.{2,18}?)(率|件数|台数|人数|個数|回数|数|量)$/u.exec(name);
  if (!count || !d.includes(count[1]) || /効率|倍率|確率|変化率|速度|周波数|比率|電力|流量|濃度|割合|分率|係数|累積度数/u.test(name)) return;
  const stem = count[1];
  const relative = /全(?:体|件|数|量)|総(?:数|件数|量|台数|人数)|すべて|全て|全[一-鿿ァ-ヺー]+のうち/u.test(d) && fraction.test(d) && ratio.test(d);
  if (relative && count[2] !== '率') return stem + '率';
  if (!relative && count[2] === '率' && !ratio.test(d) && !fraction.test(d) && !perTime.test(d)) {
    // 件・個・人などの助数詞を説明から得た場合だけ数の単位まで復元する。
    const unit = /(件数|台数|人数|個数|回数)(?:の合計|を合計|を足し|を数え|を集計|の総和)/u.exec(d);
    if (unit && d.indexOf(stem) < unit.index) return stem + unit[1];
  }
  return;
}

// 計器名の前にある場所・機種・型式は残す。測定対象が二つある複合計器は補正しない。
const instruments = [
  '電力', '電力量', '電流', '電圧', '周波数', '抵抗', '照度', '輝度', '光度', '温度', '湿度', '光量',
  '騒音', '気圧', '気温', '風速', '風向', '流量', '圧力', '回転数', '水位', '水温', '流速', '速度',
  '加速度', '振動', '濃度', '密度', '粘度', '硬度', '放射線量', '線量', '高度', '距離'
].sort((a, b) => b.length - a.length);
const measure = /計測|測定|測る|測り|測って|読み取|検出|値を読[むみん]/u;
function instrument(name: string, d: string): string | undefined {
  if (!name.endsWith('計') || !measure.test(d) || !/計器|測定器|測器|機器|道具|器具|装置|センサ/u.test(d)) return;
  const original = instruments.find(term => name.endsWith(term + '計'));
  if (!original || d.includes(original + '計') || /[圧流度計](?:と|や|および|及び|ならびに|または)[一-鿿ァ-ヺー]{2,6}を(?:測|計測)/u.test(d) || /同時|複数|切り替|組み合わせ|換算|間接|(?:から|より).{0,12}(?:算出|求め)/u.test(d)) return;
  const found = new Set<string>();
  for (const [word] of d.matchAll(/[\p{Script=Han}ァ-ヺー]{2,20}(?=(?:の値|の大きさ|の強さ)?を(?:直接|連続して|正確に)?(?:測定|計測|測る|測り|測って|検出|読み取))/gu)) {
    if (word.endsWith('電位差')) found.add('電圧');
    else {
      const quantity = instruments.find(candidate => word.endsWith(candidate));
      if (quantity) found.add(quantity);
      // 新しい測定対象でも、説明と名称の修飾語が同じときは組合せを引き継ぐ。
      if (quantity && word !== quantity && word.slice(0, -quantity.length) !== name.slice(0, -(original.length + 1))) return;
    }
  }
  if (currentUnit.test(d) && /直列|流れ|流す/u.test(d)) found.add('電流');
  if (voltageUnit.test(d) && /並列|二点|端子|両端/u.test(d)) found.add('電圧');
  if (found.size !== 1 || found.has(original)) return;
  const [quantity] = found;
  if (currentUnit.test(d) && quantity !== '電流' || voltageUnit.test(d) && quantity !== '電圧') return;
  return name.slice(0, -(original.length + 1)) + quantity + '計';
}

function statistic(name: string, d: string): string | undefined {
  const summary = /(平均値|中央値|最頻値|最大値|最小値|合計値|実効値)$/u.exec(name);
  if (summary) {
    const stem = name.slice(0, summary.index);
    // 調査対象まで分かるならその語を残す。対象が説明に現れない場合は別の列かもしれない。
    if (stem && !d.includes(stem)) return;
    const squared = /二乗|2乗|平方/u.test(d);
    const root = /平方根|ルート/u.test(d);
    const average = /(?:合計|総和|足し合わせ|足した).{0,16}(?:個数|件数|回数|人数|データ数|標本数|要素数|総数|点数)で(?:割|除)/u.test(d);
    const ordered = /昇順|降順|大小順|小さい順|大きい順|順に並べ/u.test(d);
    const candidates = [
      average && !squared && !root && '平均値',
      squared && root && (average || /平均/u.test(d)) && !/偏差|差の|分散/u.test(d) && '実効値',
      ordered && /真ん中|中央|真中/u.test(d) && !/差を|上位|下位/u.test(d) && '中央値',
      /頻度|出現回数|度数/u.test(d) && /最も多|最も高|最大/u.test(d) && /値|データ/u.test(d) && '最頻値',
      /全て|すべて|全部|各回|全件/u.test(d) && /足し合わせ|合算|の和|総和/u.test(d) &&
        !/割|除|平均|平方|二乗/u.test(d) && '合計値'
    ].filter(Boolean);
    if (candidates.length === 1) return stem + candidates[0];
  }
  const frequencyName = /(相対|累積)(度数|頻度)$/u.exec(name);
  if (frequencyName && /階級|区間|階層|級に/u.test(d) && /度数|件数|個数|人数|頻度|標本数/u.test(d)) {
    const cumulative = /まで|以下|順に/u.test(d) && /足[しす]|合計|加算|積み上/u.test(d);
    const relative = /全件|全体|合計|総数|全標本/u.test(d) && fraction.test(d);
    if (relative !== cumulative && !/累積相対/u.test(name)) {
      return name.slice(0, frequencyName.index) + (relative ? '相対' : '累積') + frequencyName[2];
    }
  }
  return;
}

function condition(name: string, d: string): string | undefined {
  // どの変数を一定に保った実験かは、測った量とは別の条件になる。
  const fixed = /(定圧|定積|定容|定電流|定電圧)(.{1,14})$/u.exec(name);
  if (fixed && /熱|加熱|気体|温度|エネルギー|変化|充電|放電|電源|電池/u.test(d)) {
    const settings = new Set<string>();
    for (const [, control] of d.matchAll(/(圧力|容積|体積|電流|電圧)(?:の値)?(?:を|が|は)(?:常に|ほぼ)?(?:一定|固定|変えず|変化させず)/gu)) {
      settings.add(control === '圧力' ? '定圧' : control === '体積' || control === '容積' ? '定積' : '定' + control);
    }
    const [expected] = settings;
    if (settings.size === 1 && fixed[1].startsWith('定電') === expected.startsWith('定電') &&
        !(expected === '定積' && fixed[1] === '定容')) return name.slice(0, fixed.index) + expected + fixed[2];
  }

  if (/(?:相対|絶対)湿度$/u.test(name) && /水蒸気|空気中の水分/u.test(d)) {
    const relative = /飽和|最大.{0,3}(?:量|圧)/u.test(d) && fraction.test(d);
    const absolute = /単位体積|立方メートル|\/m3/u.test(d) && mass.test(d);
    if (relative !== absolute) return name.replace(/(?:相対|絶対)湿度$/u, relative ? '相対湿度' : '絶対湿度');
  }
  if (/(?:現地|海面)気圧$/u.test(name) && /気圧|大気|圧力/u.test(d)) {
    const sea = /海面|海抜(?:ゼロ|0)/u.test(d) && /補正|換算|更正/u.test(d) && !/せず|しない/u.test(d);
    const local = /現地|観測(?:点|地|所)|標高/u.test(d) && /測ったまま|補正せず|換算せず|補正しない|実測したまま/u.test(d);
    if (sea !== local) return name.replace(/(?:現地|海面)気圧$/u, sea ? '海面気圧' : '現地気圧');
  }
  const relative = /対[地気水](?:速度|速力)$/u.exec(name);
  if (relative && /相対|基準|に対する/u.test(d) && /移動|速度|速さ|速力/u.test(d)) {
    const basis = [
      /地面|地表|地上/u.test(d) && '地', /大気|空気/u.test(d) && '気', /水面|水流|水塊|海水/u.test(d) && '水'
    ].filter(Boolean);
    if (basis.length === 1) return name.slice(0, relative.index) + '対' + basis[0] + relative[0].slice(2);
  }

  const span = /(日|週|月|年)(較差|平均|合計|最高|最低|最大|最小|積算)(.{0,16})$/u.exec(name);
  if (span) {
    const period = new Set<string>();
    for (const [, length] of d.matchAll(/(?:[一1]|同じ|同)(日|週|月|か月|カ月|年)(?:間|内|の|中|ごと)/gu)) period.add(length.slice(-1));
    if (period.size !== 1) return;
    const [unit] = period;
    const highest = /最高|最大|最も高/u.test(d);
    const lowest = /最低|最小|最も低/u.test(d);
    const op = span[2];
    const corroborated = op === '較差' ? highest && lowest && /差|引[くい]/u.test(d) :
      op === '平均' ? /平均|総和.{0,8}割|合計.{0,8}割/u.test(d) :
        op === '合計' || op === '積算' ? integral.test(d) :
          op === '最高' || op === '最大' ? highest && !lowest : lowest && !highest;
    if (corroborated) return name.slice(0, span.index) + unit + op + span[3];
  }
  return;
}

const allEstimators = [arithmetic, basis, integrated, proportion, instrument, condition, statistic];

/** ひとつの説明と測定名の対応を確定できた場合のみ、原文の UTF-16 範囲を返す。 */
export function inferDimension(text: string): Prediction | undefined {
  if (text.length < 8 || text.length > 240 || /[。！？\r\n\x60]|[ \t]{2,}/u.test(text.slice(0, -1)) ||
      !/(?:を|が|は|の|：|=|＝)/u.test(text)) return;
  const unit = inferUnit(text);
  if (unit) return unit;
  // 標準試料と比較する測定手順と、二つの測定名の比較を分ける。
  const comparison = text.replace(/((?:基準|標準)(?:板|試料|面|ガラス)と)比較する/u, '$1照合する');
  if (isolated.test(comparison)) return;
  const meter = inferMeter(text);
  const aggregate = inferAggregate(text);
  if (meter && aggregate) return;
  let result = meter ?? aggregate;
  for (const { start, name, description } of descriptions(text)) {
    const d = description.normalize('NFKC');
    if (transfer.test(d)) continue;
    const estimators = multipleOperations.test(d) ? [statistic] : allEstimators;
    const proposals = estimators
      .map(infer => infer(name, d)).filter((proposal): proposal is string => !!proposal);
    const choices = new Set(proposals);
    if (choices.size !== 1 || choices.has(name)) continue;
    const [replacement] = choices;
    if (description.includes(replacement) && !name.includes(replacement) || conflictingUnit(replacement, d)) continue;
    if (result && (result.start !== start || result.end !== start + name.length || result.replacement !== replacement)) return;
    result = { start, end: start + name.length, replacement };
  }
  return result;
}
