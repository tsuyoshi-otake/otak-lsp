import { dataPurposes } from './technicalDataPurposes';
import { technicalClassifications } from './technicalClassifications';
import { informationDefinitions } from './technicalInformation';
import { developmentPurposes } from './technicalDevelopmentPurposes';
import { measurementPurposes } from './technicalMeasurementPurposes';
import { networkPurposes } from './technicalNetworkPurposes';

// 同じバイト列でも、文字コードでは符号化の結果、Base64 等では符号化の入力になる。
const encoded = /Base(?:16|32|64)(?:url)?|16進(?:数|表記)|十六進/iu;
const binary = /バイト(?:列|配列)|バイナリ|生データ/u;
const transferPurposes = {
  エンコード: [encoded, binary, /(?:バイト(?:列|配列)|バイナリー?|生データ)(?:から|を)/u, /(?:形式|文字列|表記|テキスト|64|32|16)(?:へ|に|で表)/u],
  デコード: [encoded, binary, /(?:文字列|テキスト|形式|表記|64|32|16)(?:を|から)/u, /復元|取り出|戻[すし]|バイト(?:列|配列)(?:に|へ)/u]
};

type Purpose = Readonly<Record<string, readonly RegExp[]>>;
const families = new Map<string, Purpose[]>();
for (const group of [...dataPurposes, ...developmentPurposes, ...measurementPurposes, ...networkPurposes, transferPurposes]) {
  for (const name of Object.keys(group)) {
    const entries = families.get(name) ?? [];
    entries.push(group);
    families.set(name, entries);
  }
}

const alternate = new Map([
  ['スパイ', 'テストスパイ'], ['平均値', '算術平均'], ['フェールオーバー', 'フェイルオーバー'],
  ['フェールバック', 'フェイルバック'], ['コンテナクエリ', 'コンテナークエリ'], ['メモリー使用率', 'メモリ使用率'],
  ['応答遅延', 'レイテンシー'], ['ハッシュ表', 'ハッシュテーブル'], ['連結リスト構造', '連結リスト'],
  ['待ち行列', 'キュー'], ['二分検索', '二分探索'], ['線形検索', '線形探索']
]);
for (const name of families.keys()) {
  if (name.endsWith('テスト')) alternate.set(name.slice(0, -3) + '試験', name);
  if (name.endsWith('ー')) alternate.set(name.slice(0, -1), name);
}
export const purposeTerms = [...families.keys(), ...alternate.keys()];

// 定義・使用目的・計測方法から用語を引く。前の目的と後の別作業を連結しない。
// 語同士の比較や並記、別の操作への移行では、どちらの説明か確定しない。
const boundary = /その後|続いて|次に|一方|しかし|ただし|それから|その前に|代わりに|した後[、に]|したあと[、に]|(?:だが|ものの|けれども)[、，]/u;
const context = /^(?:は|で(?!はな)|だ|が|の(?:利[用点]|使用|採用|意味|定義|機能|特徴|役割|例|欄|値|推移|実測|目的|設定)|(?:を|も)(?:使|用い|活用|利用|採用|実行|適用|選|行|指定|取|加え|測定|記録|定期|意味|示|表|比較|計測|調べ)|と(?:して|呼|定義|い[いう]|は|表現|言|称)|に(?:よ|該当|相当|は|分類|当た|あた|て)|から|[：:＝=]|[、，](?:すなわち|つまり)|$)/u;
const denial = /(?:誤[り解]|間違|勘違い|仮定|ではない|ではなく|とは違|と異な|逆に|せずに済|使わず|用いない|(?:適用|採用|利用)(?:しな|しません|せず)|(?:呼|選)ばな|不向き|不適切|避ける|とは限ら|とは呼べな)/u;

// 既存の定義辞書も、対象・操作など最低三つの根拠を満たす場合は用途の説明に利用する。
// 明示的な用途がない場合や弱い根拠しかない場合は、従来の定義文の判定に委ねる。
const definitions = new Map<string, Purpose[]>();
for (const group of [...informationDefinitions, ...technicalClassifications]) {
  for (const name of Object.keys(group)) {
    if (name.length < 2) continue;
    const entries = definitions.get(name) ?? [];
    entries.push(group);
    definitions.set(name, entries);
  }
}
const usage = /^(?:を(?:使って|用いて|利用して|採用|選[ぶびん]|活用|適用)|の(?:使用|利用|適用)例|で(?:実現|対応))/u;

export function purposeConcept(word: string, left: string, right: string): string | undefined {
  const canonical = alternate.get(word) ?? word;
  const specific = families.get(canonical);
  const groups = specific ?? (usage.test(right) ? definitions.get(canonical) : undefined);
  if (!groups || !(context.test(right) || groups.includes(transferPurposes) && /^(?:する|し[てたま、])/u.test(right)) ||
      /(?:と|や|または|及び|および|・|、例えば|からの|に代わる|に代えて|に対して)$/u.test(left) ||
      /^(?:で(?:なく|はありま)|という(?:誤|商品|製品|アプリ|例)|として(?:保存|入力|起動|登録)|を(?:使った例|使った用例)|と(?:違|比べ|の比較|の違い|異な))/u.test(right)) return;
  const before = left.split(boundary).pop() ?? '';
  const after = right.split(boundary)[0];
  if (denial.test(before) || denial.test(after)) return;
  // 別の用語自体が根拠の一部になる場合（例：標準偏差で定義した変動係数）もある。
  // 候補自身を含む説明や比較、並記には補正を行わない。
  let inferred: string | undefined;
  for (const group of groups) {
    for (const name of Object.keys(group)) {
      const features = group[name];
      if (!specific && features.length < 3) continue;
      if (!features.every(re => re.test(before)) && !features.every(re => re.test(after))) continue;
      if (before.includes(name) || after.includes(name)) return;
      if (inferred && inferred !== name) return;
      inferred = name;
    }
  }
  if (!inferred || inferred === canonical) return inferred ? word : undefined;
  if (inferred === 'レイテンシー') return 'レイテンシ';
  if (word.endsWith('試験') && inferred.endsWith('テスト')) return inferred.slice(0, -3) + '試験';
  if (word.startsWith('フェール')) return inferred.replace('フェイル', 'フェール');
  if (word + 'ー' === canonical && inferred.endsWith('ー')) return inferred.slice(0, -1);
  return inferred;
}
