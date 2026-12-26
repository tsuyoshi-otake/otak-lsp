// 経路や構成を並べて命名する場合。説明から順序を取り出し、名称を分解した
// 結果が同じ部品の並べ違いと確認できたときだけ、元の区切りを使って組み直す。
interface Sequence { parts: string[]; selected?: string[] }
interface Label { start: number; name: string }

const ordered = /(?:順に|順で|順序で|左から右|先に.{1,18}(?:後に|左に)|最初の中継|変換元.{1,12}変換先|換算前.{1,18}換算後)/u;
const naming = /(?:名|記号|コード|呼ぶ|表記|表示|記す|書く|記載|刻む|つなぐ|結ぶ|並べる|書式|区切る|規則|規約|形式)/u;
const notation = /[A-Za-z0-9一-鿿々ァ-ヺー-]+(?:(?:→|⇒|・|＋|\+|\/|／|_|から| to |to|-)[A-Za-z0-9一-鿿々ァ-ヺー-]+){1,3}/gu;
const finalPart = /(?:への|の)?(?:変換(?:器|部|装置)?|換算|転送|移行|接続|経路|系統|区間|警報盤|回路|処理|ルート|ジョブ|コンバーター?)$/u;
const symbols: Readonly<Record<string, string>> = {
  秒: 's', 分: 'min', 時間: 'h', メートル: 'm', グラム: 'g', ボルト: 'V', アンペア: 'A',
  ワット: 'W', ヘルツ: 'Hz', パスカル: 'Pa', バイト: 'B', リットル: 'L'
};
const scales: Readonly<Record<string, string>> = { ナノ: 'n', マイクロ: 'μ', ミリ: 'm', センチ: 'c', キロ: 'k', メガ: 'M', ギガ: 'G' };

function asSymbol(word: string): string | undefined {
  const prefix = /^(?:ナノ|マイクロ|ミリ|センチ|キロ|メガ|ギガ)/u.exec(word)?.[0] ?? '';
  const base = symbols[word.slice(prefix.length)];
  return base && (prefix ? scales[prefix] : '') + base;
}

// 名前の前後に付けられた修飾語・装置名は置換範囲から外す。
function* labels(text: string): Generator<Label> {
  for (const m of text.matchAll(/「([^」]{2,54})」|『([^』]{2,54})』/gu)) {
    if (!/^(?:[とをにがで]|です|だ|[。]|$)/u.test(text.slice(m.index! + m[0].length))) continue;
    yield { start: m.index! + 1, name: m[1] ?? m[2] };
  }
  for (const m of text.matchAll(notation)) {
    const left = text.slice(0, m.index!);
    if (/[「『]$/u.test(left) || !/(?:名[はをに]|コード[はを]|記号[はを]|を|[：:])$/u.test(left)) continue;
    yield { start: m.index!, name: m[0] };
  }
  for (const m of text.matchAll(/(?:記号|略号|コード)(?:は|を)([A-Z]{2,6})(?=[とでだ。]|$)/gu)) {
    yield { start: m.index! + m[0].length - m[1].length, name: m[1] };
  }
}

function* describedOrder(d: string): Generator<Sequence> {
  // 列挙された位置、または通過した地点と中継先。位置を指定したときだけ一部を抜き出す。
  const fixed = /左(?:端|側)?(?:は|が|に)([一-鿿ァ-ヺーA-Za-z0-9]+)[、，](?:中央|中間|真ん中)(?:は|が|に)([一-鿿ァ-ヺーA-Za-z0-9]+)[、，]右(?:端|側)?(?:は|が|に)([一-鿿ァ-ヺーA-Za-z0-9]+)/u.exec(d);
  if (fixed && /左から右/u.test(d)) yield { parts: fixed.slice(1) };

  const chain = /([一-鿿ァ-ヺーA-Za-z0-9]+)から([一-鿿ァ-ヺーA-Za-z0-9]+)を(?:経て|通って|経由して|通過して)([一-鿿ァ-ヺーA-Za-z0-9]+)(?:へ|に)/u.exec(d);
  if (chain) {
    const parts = chain.slice(1);
    const selected = /(?:最初|最寄り)の(?:中継|経由)|最初の二/u.test(d) ? parts.slice(0, 2) :
      /(?:両端|始点と終点|先頭と末尾|中継先を省)/u.test(d) ? [parts[0], parts[2]] : parts;
    yield { parts, selected };
  }

  for (const list of d.matchAll(/((?:[一-鿿ァ-ヺーA-Za-z0-9]+の)?[一-鿿ァ-ヺーA-Za-z0-9]+(?:[、，](?:[一-鿿ァ-ヺーA-Za-z0-9]+の)?[一-鿿ァ-ヺーA-Za-z0-9]+){1,4})の順(?:に|で)/gu)) {
    const parts = list[1].split(/[、，]/u).map(part => part.split('の').pop()!);
    const selected = /(?:両端|始点と終点|先頭と末尾|最初と最後)/u.test(d) ? [parts[0], parts[parts.length - 1]] : parts;
    yield { parts, selected };
  }
  const units = /([ァ-ヺー一-鿿]+)(?:を|から)([ァ-ヺー一-鿿]+)(?:に|へ)(?:直す|換算|変換)/u.exec(d);
  if (units && /単位記号|記号を/u.test(d)) {
    const first = asSymbol(units[1]), second = asSymbol(units[2]);
    if (first && second) yield { parts: [first, second] };
  }
}

function distinct(parts: string[]): boolean {
  return parts.length >= 2 && parts.length <= 5 && new Set(parts).size === parts.length &&
    parts.every(p => p.length > 0 && p.length <= 24);
}

function arrange(actual: string, d: string): string | undefined {
  const delimiter = /→|⇒|＋|\+|／|\/|・|_|から| to |to/u.exec(actual)?.[0] ?? (actual.includes('-') ? '-' : '');
  const split = delimiter ? actual.split(delimiter) : [...actual];
  if (!distinct(split)) return;
  for (const { parts, selected = parts } of describedOrder(d)) {
    if (distinct(parts) && split.length === selected.length && split.every(name => parts.includes(name))) {
      return selected.join(delimiter);
    }
  }
  if (!delimiter || split.length > 3) return;
  // 「A入力・B出力」で装置の役割を固定したまま、媒体だけを入れ替える。
  const roles = split.length === 2 && split[0].endsWith('入力') && split[1].endsWith('出力');
  const parts = roles ? split.map(p => p.slice(0, -2)) : split;
  if (!distinct(parts) || parts.some(part => parts.some(other => other !== part && other.includes(part)))) return;
  // 動力の名称は「動力源＋力」とする慣例がある。動力源と出力側の量が両方明記された場合に限る。
  const power = /入力側の動力と出力側の([一-鿿]{1,6}力)/u.exec(d);
  if (power && parts.length === 2 && parts[0] === power[1] && parts[1].endsWith('力') &&
      d.includes(parts[1].slice(0, -1) + 'の運動') && /(?:を|から)[一-鿿]{1,6}に(?:変える|変換)/u.test(d)) {
    return parts[1] + delimiter + parts[0];
  }
  const positions = parts.map(part => {
    const index = d.indexOf(part);
    return index >= 0 && index === d.lastIndexOf(part) ? index : -1;
  });
  if (positions.includes(-1)) return;
  const order = positions.map((_, i) => i).sort((a, b) => positions[a] - positions[b]);
  const first = order[0], last = order[order.length - 1];
  const passage = d.slice(positions[first] + parts[first].length, positions[last]);
  const tail = d.slice(positions[last] + parts[last].length);
  // 「AとBを結ぶ」だけでは方向は決まらない。先行する動作と後続する動作を確かめる。
  if (!/^(?:[一-鿿ァ-ヺー]{0,6})(?:から|を|で|に|が)/u.test(passage) ||
      !/^(?:[一-鿿ァ-ヺー]{0,6})(?:へ|に|を|で|が)/u.test(tail) ||
      !/(?:変換|換算|書き出|転送|入力|送[るりっ]|出力|受[け領信]|移行|直す|展開|置き換|起動|停止|止め|通[っ過]|入[るり]|検査|到着|伝達|搬送)/u.test(passage + tail)) return;
  if (split.length === 3 && !/(?:から|次に|経て|続いて|経由|その後)/u.test(passage)) return;
  const sorted = order.map(i => parts[i]);
  if (roles) return sorted[0] + '入力' + delimiter + sorted[1] + '出力';
  return sorted.join(delimiter);
}

export function inferSequence(text: string) {
  if (!ordered.test(text) || !naming.test(text) ||
      /または|又は|及び|往復|双方向|行き帰り|交換可能|とは異な|別名|順に関係なく|元に戻|問わず/u.test(text)) return;
  for (const label of labels(text)) {
    const d = text.slice(0, label.start).replace(/[「『]$/u, '');
    const actual = label.name.replace(finalPart, '');
    const replacement = arrange(actual, d);
    if (replacement && replacement !== actual) return { start: label.start, end: label.start + actual.length, replacement };
  }

  // 二つの物理量を続けて書く名称。入力と出力の対応が読み取れるものに限る。
  const converter = /入力(?:側)?(?:の)?([一-鿿ァ-ヺー]{2,10})(?:に応じた|に比例する|から)([一-鿿ァ-ヺー]{2,10})(?:の|を|に)/u.exec(text);
  if (converter && /(?:変換元|入力).{1,12}(?:変換先|出力).{0,12}(?:順|後)/u.test(text)) {
    const [, source, destination] = converter;
    const wrong = destination + source;
    const start = text.lastIndexOf(wrong);
    if (source !== destination && start > converter.index && /^変換(?:器|部|装置)/u.test(text.slice(start + wrong.length))) {
      return { start, end: start + wrong.length, replacement: source + destination };
    }
  }

  // 一対の位置に共通の名称を一回だけ記す場合。起点の指定を優先する。
  const pair = /([東西南北左右上下])側の([一-鿿ァ-ヺー]{2,12})と([東西南北左右上下])側の\2/u.exec(text);
  if (pair && /共通|一度だけ|一回だけ/u.test(text)) {
    const [, a, object, b] = pair;
    const first = /([東西南北左右上下])から順/u.exec(text)?.[1];
    if (a === b || (first !== a && first !== b)) return;
    const replacement = (first === a ? a + b : b + a) + object;
    for (const { start, name } of labels(text)) {
      if (name.length === replacement.length && name.endsWith(object) &&
          /^[東西南北左右上下]{2}/u.test(name) && name !== replacement) {
        return { start, end: start + name.length, replacement };
      }
    }
  }
  return;
}
