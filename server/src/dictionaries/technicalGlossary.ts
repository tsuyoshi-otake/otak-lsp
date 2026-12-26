import type { GeneratedGlossaryCategory } from '../hover/generatedGlossaryData';

// 定義文に現れた名前と同じ分野で、説明に対応する見出しを逆引きする。
// ホバー用の別名には誤記もあるため、候補も入力も正規の見出しに限る。
const domains = new Set([
  'it', 'networkHttp', 'dbSqlTx', 'architecturePatterns', 'observabilitySre', 'performanceCache',
  'frontend', 'backend', 'devopsCicd', 'aiLlm', 'distributedSystems', 'containersK8s', 'iotEmbedded',
  'cloud', 'apiDesign', 'ddd', 'tdd', 'agileProduct', 'git', 'linux', 'java', 'dotnet'
]);

const generic = /^(?:システム|データ|仕組|技術|方法|手法|方式|種類|作業|処理|状態|機能|可能|一般|利用|使用|用語|情報|必要|場合|重要|設定|対象|内容|確認|操作|一種|管理|意味|変換|実行|特定|複数|指定|説明|一部|定義|関係|動作|特徴|目的|結果|代表的|別名|名称|表示|実装|導入|実現)$/u;
const keyword = /[ァ-ヺー]{2,}|[A-Za-z][A-Za-z0-9]{1,}|\p{Script=Han}{2,}/gu;
const validName = /^[A-Za-z0-9ァ-ヺー\p{Script=Han}]{2,32}$/u;

function features(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const [word] of text.matchAll(keyword)) {
    if (generic.test(word)) continue;
    // 原文の範囲には反映せず、意味を比較する際にだけ表記をまとめる。
    const normalized = word.replace(/ー$/u, '').replace(/試験/gu, 'テスト')
      .replace(/複写|コピー/gu, '複製').replace(/故障/gu, '障害').replace(/リソース/gu, '資源');
    if (normalized.length >= 2) tokens.add(normalized);
  }
  return tokens;
}

type Domain = {
  source: GeneratedGlossaryCategory;
  byFeature?: Map<string, string[]>;
};

let index: Map<string, Domain | null> | undefined;

export function glossarySources(): GeneratedGlossaryCategory[] {
  // ホバーと同じ配布資材を利用し、起動時や定義文のない原稿での読込を避ける。
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { GENERATED_GLOSSARY_DATA } = require('../hover/generatedGlossaryData') as typeof import('../hover/generatedGlossaryData');
  return GENERATED_GLOSSARY_DATA.filter(source => domains.has(source.id));
}

function domainOf(name: string): Domain | undefined {
  if (!index) {
    const unique = new Map<string, Domain | null>();
    for (const source of glossarySources()) {
      const domain: Domain = { source };
      for (const { term } of source.entries) {
        if (validName.test(term)) unique.set(term, unique.has(term) ? null : domain);
      }
    }
    index = unique;
  }
  return index.get(name) ?? undefined;
}

function invertedIndex(domain: Domain): Map<string, string[]> {
  if (domain.byFeature) return domain.byFeature;
  const byFeature = new Map<string, string[]>();
  for (const { term, description } of domain.source.entries) {
    if (domainOf(term) !== domain) continue;
    // 利用例や関連技術が続く場合、語義を直接説明する最初の文だけを使う。
    const definition = description.replace(/^[^。]{1,60}の略。/u, '').split('。', 1)[0];
    for (const token of features(definition)) {
      const names = byFeature.get(token) ?? [];
      names.push(term);
      byFeature.set(token, names);
    }
  }
  domain.byFeature = byFeature;
  return byFeature;
}

function fromGlossary(name: string, description: string): string | undefined {
  if (description.length < 10 || description.includes(name) ||
      /(?:たとえば|例えば|仮に|一方|と比較|異なり|を除|との違い|ではな|区別|した後|てから|その後|次に|しない|使わず|できな|ない場合|意図的に|他方|どちら|なければ|誤り)/u.test(description)) return;
  const words = features(description);
  if (words.size < 3) return;
  const domain = domainOf(name);
  if (!domain) return;
  const entries = invertedIndex(domain);
  const scores = new Map<string, { count: number; rare: number; length: number }>();
  for (const token of words) {
    const names = entries.get(token);
    // 多数の解説に出てくる一般的な特徴では分野内の語を区別できない。
    if (!names || names.length > 32) continue;
    for (const term of names) {
      const score = scores.get(term) ?? { count: 0, rare: 0, length: 0 };
      score.count++;
      if (names.length <= 6) score.rare++;
      score.length += token.length;
      scores.set(term, score);
    }
  }
  // 入力語も他の候補と同じ条件で採点する。個別の専門語一つや長い共通語に
  // 依存せず、独立した内容語が他候補より二つ以上多く一致した場合だけ返す。
  let best = 0;
  let second = 0;
  let result: string | undefined;
  for (const [term, score] of scores) {
    if (score.count > best) {
      second = best;
      best = score.count;
      result = score.rare >= 2 && score.length >= 8 ? term : undefined;
    } else second = Math.max(second, score.count);
  }
  if (!result || best < 3 || best * 2 < words.size || best - second < 2 ||
      result.includes(name) || name.includes(result) || description.includes(result)) return;
  return result;
}

const names = /(?:^|[。！？\nをがは][、，]?)([A-Za-z0-9ァ-ヺー\p{Script=Han}]{2,32})(?=と(?:は|呼|い[いう]|称|定義)|の定義は)/gu;
const end = /[。！？\r\n「」『』\x60]|[ \t]{2,}/u;

export function* glossaryContrasts(text: string) {
  if (!/と(?:は|呼|い[いう]|称|定義)|の定義は/u.test(text)) return;
  for (const match of text.matchAll(names)) {
    const word = match[1];
    const finish = match.index! + match[0].length;
    const start = finish - word.length;
    const left = text.slice(Math.max(0, start - 80), start).split(end).pop() ?? '';
    const right = text.slice(finish, finish + 80).split(end)[0];
    if (/ではな|違い|とは異な|とは呼|呼ばな|言えな|間違|誤|限らな|という名|と思|仮定/u.test(right)) continue;
    const reversed = /^(?:とは|の定義は)/u.test(right);
    if (reversed ? left || !/(?:です|である|のこと|意味する|指す)$/u.test(right) : !/[はがを][、，]?$/u.test(left)) continue;
    const replacement = fromGlossary(word, reversed ? right : left);
    if (replacement) yield { start, end: finish, replacement, scopeStart: start - left.length, scopeEnd: finish + right.length };
  }
}
