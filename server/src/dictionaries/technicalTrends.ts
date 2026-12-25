// 説明に出てくる量を「変えた量」と「その結果変わる量」に分ける。
// 符号だけを推定できる場合は増減だけを扱い、具体的な倍率は根拠がある場合に限る。
type Trend = readonly [source: RegExp, result: RegExp, sign: 1 | -1, condition?: RegExp];
const frequency = /フレームレート|標本化周波数|サンプリング(?:レート|周波数)|更新頻度|リフレッシュレート|振動数|周波数|回転速度/u;
const period = /周期|時間間隔|サンプリング間隔|標本化間隔|表示時間|更新間隔|フレーム間隔|[1１一](?:回|枚|コマ|フレーム|標本|周期|回転).{0,8}時間/u;
const count = /(?:単位時間|秒間|毎秒|秒あたり|秒当たり).{0,20}(?:回数|標本数|枚数|個数|点数|コマ数|フレーム数|サンプル数)/u;
const duration = /(?:再生|転送|送信|走行|移動|所要|処理|作業|必要|かかる|要する|掛かる|要した|読み込み).{0,12}時間/u;
const fixed = '(?:を|が|は)(?:同じ|一定|固定|変えず|変わらな|不変)';
const sameVolume = new RegExp('(?:容量|サイズ|データ量|ファイル|距離|道のり|仕事量)' + fixed + '|同じ(?:ファイル|データ量|データ|サイズ|距離|仕事量)', 'u');
const sameSpeed = new RegExp('(?:速度|速さ|転送率|レート|帯域幅|処理能力)' + fixed + '|同じ(?:速さ|速度|転送率|レート)', 'u');
const voltage = new RegExp('電圧' + fixed, 'u');
const resistance = new RegExp('(?:電気抵抗|抵抗値|抵抗)' + fixed, 'u');
const relations: Trend[] = [
  [frequency, period, -1], [period, frequency, -1], [frequency, count, 1],
  [/再生速度|再生の速さ|早送りの速度/u, duration, -1],
  [/(?:転送|通信|移動|走行|処理|送信|読み込み)速度|速さ|転送率/u, duration, -1, sameVolume],
  [/サイズ|大きさ|データ量|容量|距離|道のり|仕事量/u, duration, 1, sameSpeed],
  [/歯数|歯の数/u, /回転数|回転速度|角速度/u, -1, /かみ合|嚙み合|噛み合/u],
  [/抵抗(?:値)?/u, /電流/u, -1, voltage],
  [/電圧/u, /電流/u, 1, resistance],
  [/電流/u, /電圧/u, 1, resistance],
  [/焦点距離/u, /画角/u, -1, /レンズ|カメラ/u],
  [/解像度|画素密度/u, /印刷サイズ|印刷寸法|印刷時の大きさ/u, -1, /画素数(?:が|を)(?:一定|固定|同じ)/u]
];

const resultPairs = [
  ['増える', '減る'], ['増えます', '減ります'], ['増加', '減少'], ['長くなる', '短くなる'],
  ['長くなります', '短くなります'], ['大きくなる', '小さくなる'], ['高くなる', '低くなる'],
  ['上がる', '下がる'], ['広がる', '狭まる'], ['延びる', '縮む'], ['倍増', '半減'], ['倍', '半分']
] as const;
const byResult = new Map<string, readonly [string, string]>();
for (const pair of resultPairs) for (const term of pair) byResult.set(term, pair);
for (const twice of ['二倍', '２倍', '2倍']) byResult.set(twice, [twice, '半分']);
export const trendTerms = [...byResult.keys(), '最大', '最小'];

const direction = /(半分|半減|倍増|(?<![0-9０-９一二三四五六七八九十])[2２二]?倍|増や|減ら|上げ|下げ|低く|高く|大きく|小さく|短く|長く|増え|減る|上が|下が|落と|延ば|縮め|増加|減少)/u;
const positive = /倍|増|上|高|大|長|延/u;
const fixedRatio = /^(?:[2２二]?倍|半分|倍増|半減)$/u;

function transparency(left: string): string | undefined {
  const property = /(不透明度|透明度)を$/u.exec(left);
  if (!property || !/レイヤー?|画像|図形|背景|描画|オブジェクト|塗り/u.test(left)) return;
  const clear = /(?:完全に|すべて|全部)(?:透け|透明|見えなく)|背景だけが見え/u.test(left);
  const opaque = /透けない|透けなく|全く透け|完全に不透明|背景が隠れ/u.test(left);
  if (clear === opaque) return;
  return clear === (property[1] === '透明度') ? '最大' : '最小';
}

export function trendConcept(word: string, left: string, right: string): string | undefined {
  if (word === '最大' || word === '最小') return /^に(?:し|設定|す)/u.test(right) ? transparency(left) : undefined;
  const pair = byResult.get(word);
  if (!pair || !/(?:は|が|も|を|の|ほど)$/u.test(left)) return;
  if (/^(?:と(?:は|仮定|思|誤|勘違い)|なら|場合|ほど|わけ|かどうか|ため|とき|のを|ことで|よう|限り|ことはな|条件|のか)/u.test(right)) return;
  if (/(?:ない|なく|逆に|例外|仮に|異なる|それぞれ|変えた後|一方|その後|ほとんど|誤り|誤解)/u.test(left)) return;
  const needsRatio = fixedRatio.test(word);
  if (needsRatio && /^(?:以上|以下|未満|より|近く|程度|ほど|強|弱|から)/u.test(right)) return;
  // n ビットで表せる異なるビット列は 2^n 通り。幅が一つ変わるたびに倍率が反転する。
  const extraBit = /(?<![0-9０-９一二三四五六七八九十])[1１一]ビット.{0,8}?(増や|足す|追加|増え|削る|減ら|減る|取り除)/u.exec(left);
  if (extraBit && /表現|表せ|区別/u.test(left) && /パターン|組み合わせ|組合せ|種類|状態数|通り/u.test(left)) {
    return pair[/増|足す|追加/u.test(extraBit[1]) ? 0 : 1];
  }
  const changes = direction.exec(left);
  if (!changes) return;
  const source = left.slice(0, changes.index);
  const result = left.slice(changes.index + changes[0].length);
  if (!/(?:と|ば|ほど|たび|ごと|場合|歯車|たら)/u.test(result)) return;
  const increasing = positive.test(changes[1]);
  if (needsRatio && !fixedRatio.test(changes[1])) return;
  let expected: string | undefined;
  for (const [cause, consequence, sign, condition] of relations) {
    if (!cause.test(source) || !consequence.test(result) || condition && !condition.test(left)) continue;
    const prediction = pair[increasing === (sign === 1) ? 0 : 1];
    if (expected && expected !== prediction) return;
    expected = prediction;
  }
  return expected;
}
