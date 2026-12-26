// 用途と実際の測定対象がともに記載された計器名を扱う。
// 単位だけでは、例えば同じ長さを測る厚さ計・変位計・波長計を区別できない。
interface Measurement {
  property: string;
  subject: RegExp;
  evidence: RegExp;
  // 物理量に合わない単位や測定手順があれば保留する。
  excludes?: RegExp;
}

const facts: readonly Measurement[] = [
  { property: '張力', subject: /(?:引[くきっ]|張[るりっ]|引っ張[るりっ])力|張力|テンション/u,
    evidence: /ニュートン|(?:^|[^A-Za-z])(?:m|k)?N(?:で|単位)|張力を(?:測|計測)/u },
  { property: '絶対圧', subject: /絶対圧|真空を基準|完全真空から/u,
    evidence: /パスカル|(?:^|[^A-Za-z])[khM]?Pa|圧力を(?:測|計測)/u, excludes: /差圧|圧力差|相対圧|ゲージ圧/u },
  { property: '差圧', subject: /圧力差|二点の圧力の差|差圧/u,
    evidence: /パスカル|(?:^|[^A-Za-z])[khM]?Pa|二地点|前後の|入口と出口/u, excludes: /絶対圧|真空を基準/u },
  { property: '風速', subject: /風(?:の|が|を|速)|気流|吹く速さ/u,
    evidence: /メートル毎秒|毎秒[一-鿿0-9.]*メートル|m\/s(?!2)/u, excludes: /角度|方位角|度単位/u },
  { property: '風向', subject: /風の向き|風向|吹いてくる方角/u,
    evidence: /角度|方位角|度単位|方位で/u, excludes: /毎秒|m\/s/u },
  { property: '光沢', subject: /鏡面反射|正反射/u,
    evidence: /(?:基準|標準)(?:板|試料|面|ガラス)(?:と比|に対|を基準)/u },
  { property: '外径', subject: /(?:線材|針金|電線|ワイヤー?|糸|繊維|丸棒|ケーブル|線|外周)の(?:直径|太さ)|外径を/u,
    evidence: /レーザー?|マイクロメートル|ミリメートル|光学式/u, excludes: /内径|穴の|孔の|中空/u },
  { property: '内径', subject: /(?:穴|孔|内側|内周)の直径|内径を/u,
    evidence: /レーザー?|マイクロメートル|ミリメートル|光学式/u, excludes: /外径|外側の/u },
  { property: '変位', subject: /(?:どれだけ|どの程度|何ミリ)(?:移動|動[いく]|ずれ)|変位|移動量/u,
    evidence: /(?:マイクロ|ミリ|ナノ)メートル|(?:μ|m|n)m(?:で|単位)/u, excludes: /当たり|毎秒|角度|回転角/u },
  { property: '絶対湿度', subject: /水蒸気|水分/u,
    evidence: /(?:単位体積|立方メートル).{0,18}(?:質量|グラム)|g\/m3/u, excludes: /飽和|相対湿度|%/u },
  { property: '相対湿度', subject: /飽和水蒸気圧|飽和水蒸気量/u,
    evidence: /百分率|パーセント|%|に対する比/u, excludes: /絶対湿度|g\/m3/u },
  { property: '電流', subject: /電流|直流|交流|電荷が流/u,
    evidence: /アンペア|(?:^|[^A-Za-z])[mμk]?A(?![A-Za-z])/u, excludes: /電圧|ボルト|(?:^|[^A-Za-z])[mμk]?V(?![A-Za-z])/u },
  { property: '電圧', subject: /電圧|電位差|両端の電位/u,
    evidence: /ボルト|(?:^|[^A-Za-z])[mμk]?V(?![A-Za-z])/u, excludes: /電流|アンペア|(?:^|[^A-Za-z])[mμk]?A(?![A-Za-z])/u },
  { property: '波長', subject: /(?:光|スペクトル|発光|吸収|レーザー).{0,14}(?:ピーク|波長)|波長を/u,
    evidence: /ナノメートル|マイクロメートル|(?:nm|μm)(?:で|に|単位)/u, excludes: /膜厚|厚さ|直径|粒径/u },
  { property: '質量流量', subject: /質量|キログラム|(?:^|[^A-Za-z])kg/u,
    evidence: /単位時間|毎(?:秒|分|時)|[一1](?:時間|分間?|秒間?)に|kg\/(?:s|min|h)/u, excludes: /体積|立方|リットル|物質量/u },
  { property: '体積流量', subject: /体積|立方メートル|リットル|(?:^|[^A-Za-z])m3/u,
    evidence: /単位時間|毎(?:秒|分|時)|[一1](?:時間|分間?|秒間?)に|(?:m3|L)\/(?:s|min|h)/u, excludes: /質量|キログラム/u }
];

const properties = [...new Set([...facts.map(f => f.property),
  '厚さ', '圧力', '気圧', '風圧', '温度', '湿度', '回転', '光量', '照度', '光度', '輝度', '流量', '速度', '長さ', '距離', '周波数', '振動', '電力'
])].sort((a, b) => b.length - a.length);
const device = /[\p{Script=Han}々ァ-ヺーA-Za-z0-9０-９]{1,20}(?:[ぁ-ゖ]{1,6})?用[一-鿿ァ-ヺー]{1,18}さ?計(?=[のをにはがでと]|[「」])/gu;
const compound = /併用|同時|複数|使い分け|兼用|切り替|または|および|両方|複合|多機能|組み合わ|それぞれ|を使って|換算|から求め|から算出|に代わ|を通じて/u;

function describesObject(base: string, d: string): boolean {
  if (d.includes(base)) return true;
  // 「巻き取り」と「巻取」のような送り仮名と、場所と測定対象の間にある短い説明を許す。
  const stem = base.replace(/[ぁ-ゖ]/gu, '');
  if (stem.length < 4) return false;
  for (let i = 2; i <= stem.length - 2; i++) {
    const left = d.indexOf(stem.slice(0, i));
    if (left < 0) continue;
    const right = d.slice(left + i, left + i + 20).replace(/[ぁ-ゖ]/gu, '');
    if (right.includes(stem.slice(i))) return true;
  }
  return false;
}

export function inferMeter(text: string) {
  if (!text.includes('用') || !text.includes('計') || compound.test(text)) return;
  const matches = [...text.matchAll(device)];
  if (matches.length !== 1) return;
  const m = matches[0], name = m[0], start = m.index!;
  const base = name.split('用')[0];
  const d = text.slice(0, start).normalize('NFKC');
  if (!describesObject(base.normalize('NFKC'), d) ||
      !/(?:測る|測り|測っ|測定|計測|記録|確認|読み取|調べ|表示|検出|比較)/u.test(d) ||
      /(?:否定|見本として|別の|参考に|ではなく|でなく|用意する|他方|あくまで|代用|併記|を選ばず|とは違)/u.test(text)) return;
  const original = properties.find(p => name.endsWith(p + '計'));
  if (!original || d.includes(original + '計') || d.includes(original + 'を測') ||
      d.includes(original + 'を計測') || d.includes(original + 'を確認')) return;
  // 流量の測定と、単位時間間隔で繰り返す重量測定を区別する。
  const inferred = facts.filter(f => f.subject.test(d) && f.evidence.test(d) && !f.excludes?.test(d));
  if (inferred.length !== 1 || inferred[0].property === original) return;
  const target = inferred[0].property;
  if (target.endsWith('流量') && (!original.endsWith('流量') || !/流れ|排出|出る|通過|送[るりっ]|入る|吐出|流[入出]|流量/u.test(d))) return;
  if (target.endsWith(original)) return;
  // 原稿にある設置箇所や修飾語は変えない。
  const replacement = name.slice(0, -original.length - 1) + target + '計';
  return { start, end: start + name.length, replacement };
}
