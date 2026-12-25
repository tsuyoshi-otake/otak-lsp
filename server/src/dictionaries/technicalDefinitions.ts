import { quantityConcept } from './technicalQuantities';

// 定義の対をまとめ、対立する両方の根拠があるときは判定を控える。
// 説明に使う名詞を限定せず、位置関係・操作の方向・単位などを手掛かりにする。
const horizontal = /(?:左右|水平方向|横(?:方向|の並び|に並)|左端?から右|右端?から左)/u;
const vertical = /(?:上下|鉛直方向|縦(?:方向|の並び|に並)|上端?から下|下端?から上)/u;
const minimum = /(?:最も|いちばん|一番)(?:低い|小さい|少ない|短い|小さな)(?:値|数|もの|記録|量)|最小値/u;
const maximum = /(?:最も|いちばん|一番)(?:高い|大きい|多い|長い|大きな)(?:値|数|もの|記録|量)|最大値/u;
const front = /(?:先頭|冒頭|最初|前端)(?:の|に|へ)/u;
const back = /(?:末尾|終端|最後|後端)(?:の|に|へ)/u;
type Meanings = Readonly<Record<string, RegExp | null>>;
const families: Meanings[] = [
  { 最小値: minimum, 最大値: maximum }, { 下限: minimum, 上限: maximum },
  {
    平均値: /(?:合計|総和|足した(?:値|数|結果))を.{1,10}で割/u,
    中央値: /(?:並べ|整列|ソート).{0,9}(?:中央|真ん中|中間)(?:にある|の)(?:数|値|要素|データ)/u,
    最頻値: /(?:出現|現れ|登場|登場する)(?:回数|頻度|た回数)が(?:一番|最も)(?:高|多)|(?:一番|最も)(?:多く|頻繁に)(?:現れ|出現)/u
  },
  { 分子: /(?:横線|分数線|線)の上(?:側)?に/u, 分母: /(?:横線|分数線|線)の下(?:側)?に/u },
  { 余り: /ずつ.{0,16}(?:残る|残った|余った)/u, 商: null },
  { 行: horizontal, 列: vertical }, { 横軸: horizontal, 縦軸: vertical },
  {
    半径: /中心(?:点)?から.{0,6}(?:周|縁|外周|円弧|円周上の点).{0,7}までの(?:距離|長さ|線分)/u,
    直径: /中心.{0,3}(?:通|横切).{0,12}(?:二|[2２])点を(?:結|つな)|中心.{0,3}通る弦(?:の長さ)?を/u
  },
  {
    平行: /(?:直線|平面).{0,16}交わらない|(?:長方形|正方形|平行四辺形).{0,12}(?:左右|上下|向かい合う|対向する)の?辺/u,
    垂直: /(?:直角|90度|９０度|九十度)(?:に|で)(?:交わ|交差)|(?:交角|なす角).{0,3}直角/u
  },
  {
    比例: /(?:比|商|で割った(?:値|結果)|単価)(?:が|を)(?:一定|固定)/u,
    反比例: /(?:の積|積|距離)(?:が|を)(?:一定|固定).{0,20}(?:速[さ度]|他方|もう一方|時間)|(?:の積|掛けた値)が一定/u
  },
  {
    ビット: /(?:[0０零](?:か|と|または)[1１一]|[2２二]進(?:数|法)の[1１一]桁).{0,12}情報(?:量)?の単位/u,
    バイト: /(?:[1１一]オクテット|[8８八]桁の[2２二]進(?:数|法)).{0,16}[1１一]$/u
  },
  {
    二進数: /基数(?:を|が|は)? *[2２二](?![0-9０-９十])|[0０零]と[1１一]だけを(?:使|用)/u,
    十進数: /基数(?:を|が|は)? *(?:10|１０|十)(?![0-9０-９])|[0０零]から[9９九]までの数字/u
  },
  {
    キュー: /先入れ先出し|先着順に(?:取り出|処理)|\bFIFO\b/iu,
    スタック: /後入れ先出し|最後に(?:追加した|積んだ|入れた).{0,8}(?:から|を先に)取り出|\bLIFO\b/iu
  },
  {
    論理積: /\bAND\b|(?:両方|ともに|すべて|全て).{0,4}真.{0,6}(?:だけ|限[りっ]|のみ).{0,3}真|(?:片方|一方)でも偽.{0,6}偽/u,
    論理和: /\bOR\b|(?:少なくとも|どちらか)(?:入力の)?(?:一方|一つ|片方)?(?:が|でも|は)?真(?:なら|であれば|のとき).{0,5}真/u,
    排他的論理和: /\bXOR\b|(?:真偽値|入力|値)(?:が|の値が)異なる.{0,6}(?:だけ|限[りっ]|のみ).{0,3}真|(?:片方|一方|一つ)(?:だけ|のみ)(?:が|は)?真(?:なら|であれば|のとき).{0,5}真/u
  },
  { 周波数: /[1１一]秒(?:間)?(?:に|当たり|あたり).{0,12}(?:回数|回(?:振動|繰り返))/u, 周期: /[1１一]回(?:の振動|振動する|繰り返す).{0,6}(?:かかる|要する)時間/u },
  { 以下: null, 未満: null }, { 昇順: null, 降順: null },
  {
    アップロード: /(?:手元|端末|ローカル|パソコン|PC|スマホ|スマートフォン)(?:から|より).{0,12}(?:サイト|サーバー?|保存先|クラウド|リモート|ストレージ)(?:に|へ)/u,
    ダウンロード: /(?:サイト|サーバー?|クラウド|リモート|ストレージ)(?:から|より).{0,12}(?:手元|端末|ローカル|パソコン|PC|スマホ|スマートフォン)(?:に|へ)/u
  },
  {
    インポート: /(?:外部|ファイル|別の).{0,20}(?:取り込|取込|読み入れ|読み込)/u,
    エクスポート: /(?:外部|ファイル|形式|別の).{0,16}(?:書き出|外に出|出力す)/u
  },
  {
    出力: /(?:外部?|外側|外界)(?:へ|に)(?:送り出|出す|渡す|出力|送信)/u,
    入力: /(?:外部?|外側|外界)から.{0,12}(?:入る|与え|送り込|受け取|流れ込)/u
  },
  { 受信: null, 送信: null },
  {
    展開: /(?:書庫|アーカイブ|圧縮|ZIP).{0,16}(?:元の|元に).{0,14}(?:取り出|戻|復元)/iu,
    圧縮: /(?:ファイル|データ|容量).{0,8}(?:サイズ|容量|データ量)を(?:小さく|減ら|縮め)/u
  },
  { 行頭: front, 行末: back },
  { 接頭辞: /プレフィックス|(?:先頭|冒頭|前)に(?:付|つけ|加|追加)/u, 接尾辞: /サフィックス|(?:末尾|最後|後ろ)に(?:付|つけ|加|追加)/u },
  { 並列接続: /(?:同じ|共通の)(?:二|[2２])(?:点|端子|か所|箇所)/u, 直列接続: /分岐(?:の|が)な|(?:経路|通り道|電流の道).{0,5}[1１一](?:本|つ)|一列につな/u }
];
const byTerm = new Map<string, Meanings>();
for (const meanings of families) {
  for (const key of Object.keys(meanings)) byTerm.set(key, meanings);
}
export const definitionTerms = [...byTerm.keys()];

function fractionTerm(description: string): string | undefined {
  // 被除数・除数が別の位置で再び言及されているときだけ対応を確定する。
  const division = /([^、をで]{1,18})を([^、をで]{1,18})で割/u.exec(description);
  const subject = /(?:^|[、，])([^、，]{1,18})[はがを]$/u.exec(description);
  if (!division || !subject) return;
  const top = division[1].endsWith(subject[1]);
  const bottom = division[2].endsWith(subject[1]);
  if (top !== bottom) return top ? '分子' : '分母';
}

function sortTerm(right: string): string | undefined {
  if (!/^に(?:並べ|整列|ソート|表示|配置)/u.test(right)) return;
  const order = /(?:最も|一番)?(低い|小さい|古い|最古|高い|大きい|新しい|最新).{0,8}(?:が|を)(先頭|最初|末尾|最後)/u.exec(right);
  if (!order || /(?:ない|なく|ません|逆転|逆順|べき|ならず|誤り)/u.test(right)) return;
  const small = /低い|小さい|古い|最古/u.test(order[1]);
  return small === /先頭|最初/u.test(order[2]) ? '昇順' : '降順';
}

// 送信元か受信先かは、操作に言及する側で変わる。名詞の種類に依存せず格と再出現を調べる。
function transmissionTerm(description: string): string | undefined {
  const route = /([^、がはを]{1,14})から([^、がはを]{1,14})[へに]/u.exec(description);
  const observer = /([^、がはを]{1,14})側(?:の|で|から)/u.exec(description);
  if (route && observer) {
    const source = observer[1].endsWith(route[1]);
    const target = observer[1].endsWith(route[2]);
    if (source !== target) return source ? '送信' : '受信';
    return;
  }
  if (/(?:受け取|受ける|受けた|受信する).{0,10}(?:こと|処理|操作|動作|機能)[をがは]$/u.test(description)) return '受信';
  if (/(?:から|より).{0,12}(?:に|へ).{0,10}(?:送り出|発する|発信する|送る)/u.test(description)) return '送信';
}

// 「A から外部へ出す信号」を B の入力と呼ぶこともできるので、観測側を同定する。
function inputOutputTerm(description: string, meanings: Meanings): string | undefined {
  const observer = /([^、がはを]{1,14}?)(?:側|にとって)?の$/u.exec(description)?.[1];
  const outgoing = meanings.出力?.test(description);
  const incoming = meanings.入力?.test(description);
  if (outgoing === incoming) return;
  if (observer && !/^(?:その|この|当該)$/u.test(observer)) {
    const party = outgoing ? /([^、がはを]{1,16})(?:から|が|は)外/u.exec(description)?.[1]
      : /外部?から([^、がはを]{1,16}?)に/u.exec(description)?.[1] ?? /([^、がはを]{1,16})に外部?から/u.exec(description)?.[1];
    if (!party || !party.endsWith(observer)) return;
  }
  return outgoing ? '出力' : '入力';
}

export function definitionConcept(word: string, left: string, right: string, reversed: boolean): string | undefined {
  const group = byTerm.get(word);
  if (!group) return;
  const description = reversed ? right : left;
  if (!reversed && (/(?:や|と|から|または|及び|および|など|まで|・)$/u.test(left) ||
      /^(?:と(?:の|は限ら|は言え|は呼べ|異な|同様|違)|や|を比較|を区別|・|、|から|まで|以上|未満|を超え|を下回)/u.test(right))) return;
  if (/(?:その後|続いて|した後|ところが|次に|しかし|変換して|一方で|したら|たら、|除いて|から、|して、|た後、|の後に|を終え|ではなく|に対し|と違い|を除く)/u.test(description)) return;
  if (/^(?:行|列)$/u.test(word) && (!/(?:表|セル|シート|行列)/u.test(description) || !/(?:[第０-９0-9一二三四五六七八九十]|[のをはが])$/u.test(left) && !reversed)) return;
  if (/^[商行列]$/u.test(word) && /^\p{Script=Han}/u.test(right)) return;
  if (/^(?:縦軸|横軸)$/u.test(word) && (!/(?:軸|グラフ|座標)/u.test(description) ||
      !reversed && !/^(?:と(?:呼|言|い)|に(?:当た|あた)|で(?:ある|す)|だ)/u.test(right))) return;
  if (/^(?:行頭|行末)$/u.test(word) && !/(?:行の|一行|文字列|改行)/u.test(description)) return;
  if (/^分[子母]$/u.test(word) && !/分数|除算/u.test(description)) return;
  if (/^(?:最大値|最小値|上限|下限)$/u.test(word) && /(?:最大値|最小値|上限|下限)(?:と|や|、|・)$/u.test(left)) return;
  if (/^(?:論理和|論理積|排他的論理和)$/u.test(word) && !/(?:演算|真|偽|日本語|意味|記号)/u.test(description)) return;
  if (/^(?:入力|出力|圧縮|展開|送信|受信|インポート|エクスポート)$/u.test(word) && !reversed &&
      !/^(?:と(?:は|呼|言|い)|に(?:当た|あた|該当)|で(?:す|ある)|だ|を意味)/u.test(right)) return;
  if (word === '受信' || word === '送信') return transmissionTerm(description);
  if (word === '入力' || word === '出力') return inputOutputTerm(description, group);
  if (!reversed) {
    if (/^(?:キュー|スタック)$/u.test(word) && /(?:キュー|スタック)/u.test(right)) return;
    if (/^(?:昇順|降順)$/u.test(word) && /(?:予想|推測|とは限ら|誤り|降順|昇順)/u.test(right)) return;
    const calculated = quantityConcept(word, left, right);
    if (calculated) return calculated;
    if (word === '昇順' || word === '降順') return sortTerm(right);
    if (word === '分子' || word === '分母') {
      const fraction = fractionTerm(description);
      if (fraction) return fraction;
    }
    // 数値の照合が成立しないときに、式の一部分を言葉による定義と取り違えない。
    if (/^(?:最[大小頻]値|平均値|中央値|上限|下限|行頭|行末|半径|直径)$/u.test(word) &&
        !/^(?:と(?:呼|言|い|記|表|定義|する)|に(?:なる|当た|あた|位置)|で(?:ある|す)|だ|を(?:求め|意味|表))/u.test(right)) return;
  }
  // 数の変換では元の基数の説明を変換後の表記に適用しない。
  if (word.endsWith('進数') && /^で(?:表|書|記)/u.test(right)) return;
  const matches = Object.keys(group).filter(key => group[key]?.test(description));
  return matches.length === 1 ? matches[0] : undefined;
}
