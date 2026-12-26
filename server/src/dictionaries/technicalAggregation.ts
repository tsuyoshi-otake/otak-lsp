// 「何を測ったか」「どんな処理をしたか」が先行する報告や仕様を対象にする。
// 見出し語の一覧は使わず、記録する対象や機器名の中の根拠と矛盾する部分だけを置き換える。
interface Inference { start: number; end: number; replacement: string }

const counter = /(?:回|枚|台|人|個|件|本|部|箱|冊|袋|便|組|行|点|通|室|棟|日|秒|分|時)/u;
const fractionLabel = /(?:変化|成長|定員|総|効率|最大|最小|一日|平均|単位|毎[時分秒]|倍率|回転|係|指数|配分)/u;

function takenFraction(name: string, d: string): string | undefined {
  if (!/(?:分母|に占める)/u.test(d) || fractionLabel.test(name)) return;
  const stem = /^(.*?)(?:件数|回数|台数|個数|枚数|本数|人数|数|量)$/u.exec(name)?.[1];
  if (!stem || stem.length < 2) return;
  const whole = /(?:全|総)([一-鿿ァ-ヺー]{1,10}数)(?:を分母|に占める)/u.exec(d);
  if (!whole) return;
  const part = d.slice(whole.index + whole[0].length);
  if (!part.includes(whole[1] + (whole[0].endsWith('分母') ? 'を分子' : 'の割合'))) return;
  // 名称の中心語も分子の内訳に登場すること。単なる集計や別の指標の記載を除く。
  const subject = part.split(whole[1])[0];
  const reduced = stem.replace(/^再/u, '').replace(/(?:れ|け|し)$/u, '');
  if (reduced.length < 2 || !subject.replace(/[のがをた]/gu, '').includes(reduced)) return;
  if (stem.startsWith('再') && !/(?:再|やり直|もう一度|二度)/u.test(subject)) return;
  return stem + '率';
}

function divisor(name: string, d: string, tail: string): string | undefined {
  if (!/(?:で割|で除)/u.test(d)) return;
  // 「当たり」の直前は分子や集計期間ではなく、明記された分母の単位を使う。
  const unit = /(?:単位)(長さ|時間|体積|面積|質量)(?=当たり|あたり)/u.exec(name);
  if (unit) {
    const base = /(長さ|時間|体積|面積|質量)で(?:割|除)/u.exec(d)?.[1];
    if (!base || base === unit[1]) return;
    const proof: Record<string, RegExp> = {
      長さ: /(?:^|[^方])メートル(?:当たり|あたり)|\/m(?![23])/u, 面積: /平方[ァ-ヺー]*メートル(?:当たり|あたり)|\/m2/u,
      体積: /立方[ァ-ヺー]*メートル(?:当たり|あたり)|\/m3/u, 質量: /(?:キロ)?グラム(?:当たり|あたり)|\/kg/u,
      時間: /秒(?:当たり|あたり)|時間(?:当たり|あたり)|\/s/u
    };
    if (proof[base].test(d + tail)) return name.replace(unit[0], '単位' + base);
  }
  const each = /([一1１])([一-鿿])(?=当たり|あたり)/u.exec(name);
  const count = /([一-鿿])数で(?:割|除)/u.exec(d)?.[1];
  if (each && count && counter.test(count) && counter.test(each[2]) && /(?:総数|総量|合計|総[一-鿿]{1,6}数)を/u.test(d) &&
      /(?:数|量|額|費|時間)$/u.test(name)) return name.replace(each[0], each[1] + count);
  if (/毎[秒分時]/u.test(name) && /(?:時間|分数|秒数|時数)で(?:割|除)/u.test(d)) {
    const scale = /^(?:を|は|の単位は)[ァ-ヺー一-鿿]{1,12}毎([秒分時])で(?:表|示|記|表示)/u.exec(tail)?.[1];
    if (scale) return name.replace(/毎[秒分時]/u, '毎' + scale);
  }
  return;
}

function aggregation(name: string, d: string): string | undefined {
  const repeated = /(?:繰り返|反復|複数回|たびに|各回|毎回|ごとに|[一-鿿0-9]+回(?:測|記録))/u.test(d);
  if (/差$/u.test(name) && /(?:両者|二つの値|両方|二点間)の差/u.test(d)) {
    const quantities = [...d.matchAll(/(温度|圧力|電圧|電位|湿度|流量|流速|速度|水位|濃度|高度|気温)(?=[とを])/gu)];
    if (quantities.length === 2 && quantities[0][1] === quantities[1][1]) {
      return name.replace(/(?:温度|圧力|電圧|電位|湿度|流量|流速|速度|水位|濃度|高度|気温)差$/u, quantities[0][1] + '差');
    }
  }
  if (repeated && /(?:間隔|時間|値|距離|速度|量|温度|圧力|濃度|電圧|電流)$/u.test(name)) {
    const mean = /(?:合計|総和|総量)を[^、。]{0,10}(?:の数|件数|回数|個数|点数)で(?:割|除)/u.test(d);
    const maximum = /(?:最も(?:長い|大きい|高い)|最大の)(?:値|時間|距離|もの)を/u.test(d);
    const minimum = /(?:最も(?:短い|小さい|低い)|最小の)(?:値|時間|距離|もの)を/u.test(d);
    if ([mean, maximum, minimum].filter(Boolean).length === 1 && !/(?:標準偏差|分散|二乗|中央値|外れ値|別に)/u.test(d)) {
      return name.replace(/^(日|週|月|年)?(?:最短|最長|最大|最小|平均)/u, '$1' + (mean ? '平均' : maximum ? '最大' : '最小'));
    }
    // 流量や電力の各標本と経過時間の積を合計する操作は時間積分。
    if (/(?:流量|流速|電力|電流|速度)/u.test(d) &&
        /(?:各値|測定値|観測値|流量|電力|電流|速度)に(?:[一-鿿0-9.]+(?:秒|分|時間)|経過時間|時間差)を(?:掛け|乗じ|かけ)/u.test(d) &&
        /(?:足し合わせ|積算|合計|総和)/u.test(d) && !/割[るりっ]|除[す算]|平均/u.test(d)) {
      return name.replace(/^(日|週|月|年)?平均/u, '$1積算');
    }
  }
  // 初回を除いた反復動作を集計したときは、名称内の動作を「再＋動作」に直す。
  if (/(?:初回|一回目|最初)の.{1,8}を除[くきい]/u.test(d) && /(?:回数|件数)(?:だけ|のみ)?を(?:合計|集計|数え)/u.test(d)) {
    const action = /(?:送信|送付).{0,30}(?:送り直|再送)/u.test(d) ? '送' :
      /(?:印刷|出力).{0,30}(?:刷り直|再印刷)/u.test(d) ? '印刷' :
        /(?:検査|検品).{0,30}(?:検査し直|再検査)/u.test(d) ? '検査' : undefined;
    if (action) return name.replace(/^(総)?(?:送信|受信|送付|印刷|出力|検査|検品)(?=回数|件数)/u, '$1再' + action);
  }
  return;
}

const observed = /(?:[一1１][一-鿿]|単位(?:長さ|[一-鿿]{2}))(?:当たり|あたり)[一-鿿ァ-ヺー]{2,20}(?=を|の(?:値|欄|項目))|[\p{Script=Han}々ァ-ヺーA-Za-z0-9０-９]{2,32}[しけれ]?[量率数]?(?=を(?:算出|求め|計算|出す|集計|記録|表示|[一-鿿ァ-ヺー]{1,12}で表)|の(?:値|欄|項目)に|として(?:報告|記録|入力|表示|集計)|に(?:採用|決定)|である|だ[。]|と(?:呼ぶ|定義))/gu;

export function inferAggregate(text: string): Inference | undefined {
  if (!/(?:分母|に占める|で割|で除|の差|合計|最大|最小|最も|掛け|かけ|乗じ)/u.test(text) ||
      /(?:別の|別途|いずれ|それぞれ|引いた後|または|一方|ただし|の例|としては|求めず)/u.test(text)) return;
  let result: Inference | undefined;
  for (const m of text.matchAll(observed)) {
    const name = m[0], start = m.index!, end = start + name.length;
    const left = text.slice(0, start).normalize('NFKC');
    const tail = text.slice(end).normalize('NFKC');
    if (!/(?:、|を|は|が|の|して|り|て)$/u.test(left) || /(?:で割|で除).{0,16}(?:再び|もう一度|さらに)/u.test(left)) continue;
    const choices = [takenFraction(name, left), divisor(name, left, tail), aggregation(name, left)].filter(Boolean);
    if (choices.length !== 1 || choices[0] === name) continue;
    if (result) return;
    result = { start, end, replacement: choices[0]! };
  }
  return result;
}
