import { MeaningSearch, TermMeaning } from './meaningSearch';
import { technicalMeanings } from './technicalMeanings';
import { glossarySources } from './technicalGlossary';
import { inferModifiers } from './technicalModifiers';
import { inferTechnicalTerm } from './technicalPrediction';

interface Domain {
  entries: readonly TermMeaning[];
  strict: boolean;
  search?: MeaningSearch;
}
interface Vocabulary {
  names: Map<string, Domain[]>;
  pattern: RegExp;
}

const quote = (s: string) => s.replace(/[.*+?^$(){|}[\]\\]/g, '\\$&');
const valid = /^(?:[ぁ-んァ-ヺー\p{Script=Han}a-zA-Z][ぁ-んァ-ヺー\p{Script=Han}a-zA-Z0-9.+#-]{1,30})$/u;
const generic = /^(?:入力|出力|記録|設定|測定|設計|確認|処理|対象|情報|名前|状態|説明|結果|比較|単位|項目|管理|データ|ソフト|システム|サービス|テスト|アプリ|ファイル|パソコン|コンピュータ|メモリ|モデル|形式|仕様|作業|機能|評価|操作|制御|表示|登録|保存|更新|削除|取得|変換|接続|値|時間|方法|手順|規則|標準|計算|基準|構造|関係|分類|記号|構成|実行|技術|変更|機器|装置|要素|特徴|開発|名称|定義|意味|表現|用途|内容|範囲|資料|事例|要件|用語|定数|変数|図形|時刻|性能|種類|成分|利用|安全|事前|事後|事務|グループ|ユーザー|タスク|ユーザ|組織|会社|デザイン|チーム|プロジェクト|フォルダ|番号|要因|管理者|形式|デジタル|対象者)$/u;

function vocabulary(domains: Domain[], local = false): Vocabulary {
  const names = new Map<string, Domain[]>();
  for (const domain of domains) {
    for (const { term, aliases = [] } of domain.entries) {
      for (const name of [term, ...aliases]) {
        if (!valid.test(name) || !local && generic.test(name)) continue;
        const previous = names.get(name) ?? [];
        if (!previous.includes(domain)) previous.push(domain);
        names.set(name, previous);
      }
    }
  }
  const sorted = [...names.keys()].sort((a, b) => b.length - a.length);
  return { names, pattern: sorted.length ? new RegExp(sorted.map(quote).join('|'), 'gu') : /(?!)/gu };
}

let standard: Vocabulary | undefined;
function standardVocabulary(): Vocabulary {
  if (standard) return standard;
  const groups = new Map<string, TermMeaning[]>();
  for (const entry of technicalMeanings) {
    const entries = groups.get(entry.domain) ?? [];
    entries.push(entry);
    groups.set(entry.domain, entries);
  }
  standard = vocabulary([...groups.values()].map(entries => ({ entries, strict: false })));
  return standard;
}

// 一般の解説文は広い分野を含むため、明示的な定義と強い一致に限定する。
let glossary: Vocabulary | undefined;
function glossaryVocabulary(): Vocabulary {
  if (glossary) return glossary;
  glossary = vocabulary(glossarySources().map(({ entries }) => ({
    strict: true,
    entries: entries.filter(e => valid.test(e.term) && !generic.test(e.term)).map(e => ({
      term: e.term, description: e.description.replace(/^[^。]{1,60}の略。/u, '').split('。', 1)[0]
    }))
  })));
  return glossary;
}

const declaration = /(?:^|[。\n])[\t ]*「([^」\r\n]{2,30})」(?:とは|は|を)[、，]?([^。\r\n]{6,140})(?=。|$)/gu;
type Excluded = (start: number, end: number) => boolean;

// ローカルの名称と定義はその文書の照合中にだけ保持する。
function documentVocabulary(text: string, excluded: Excluded): Vocabulary | undefined {
  if (!text.includes('「')) return;
  const entries = new Map<string, TermMeaning>();
  const ambiguous = new Set<string>();
  for (const match of text.matchAll(declaration)) {
    if (excluded(match.index!, match.index! + match[0].length)) continue;
    const [, term, description] = match;
    if (!valid.test(term) || !/(?:と(?:呼ぶ|する|定義する|いう)|を(?:指す|意味する)|(?:方式|機能|装置|工程|モード|手順|方法|操作|処理|構成|こと)(?:です|だ|である)?)$/u.test(description)) continue;
    if (entries.has(term)) ambiguous.add(term);
    entries.set(term, { term, description });
    if (entries.size > 64) return;
  }
  for (const word of ambiguous) entries.delete(word);
  if (entries.size > 1) return vocabulary([{ entries: [...entries.values()], strict: false }], true);
  return;
}

const caution = /比較|区別|どちら|違い|異なる|誤り|誤用|誤解|誤記|取り違え|呼ばな|で(?:はな|はありま|なく)|の代わり|の一例|の例として|使わず|と違って|でない|と言えない|ではない|しない場合|仮に|例えば|たとえば|避ける|除外する場合/u;
const bound = /([。！？\n\r\x60]|[\t ]{2,})/u;
const definition = /とは|の定義|の意味|と(?:呼|称|定義|い[うい])|を指す|を意味する|のこと(?:だ|です|である)/u;

function* searchSentence(sentence: string, offset: number, vocab: Vocabulary, local: boolean) {
  for (const match of sentence.matchAll(vocab.pattern)) {
    const name = match[0], start = match.index!, end = start + name.length;
    const left = sentence.slice(0, start), right = sentence.slice(end);
    if (/[a-zA-Z0-9_ァ-ヺー\p{Script=Han}./-]$/u.test(left) ||
        /^[a-zA-Z0-9_ァ-ヺー\p{Script=Han}./-]/u.test(right)) continue;
    if (/^(?:として(?:使|利用|入力|登録)|を例に|に似た|とも|や|など|に(?:応じ|戻|変え|与え|は)|を(?:与え|経て|介し|通じ|基に|受け))/u.test(right) ||
        /(?:または|ならびに|および|と|や|及び|又は|のような|・)$/u.test(left)) continue;
    const unquoted = right.replace(/^」/u, '');
    const label = /^(?:とは|の定義|の意味|は[、，]?[^。]{2,90}(?:を指す|を意味する|のこと|方式|手法|機能|処理|構造|単位)(?:である|です|だ)?$)/u.test(unquoted);
    if (local && label && /「$/u.test(left)) continue;
    // 構成部品や評価対象の属性は、装置全体を説明する文章だけでは改名しない。
    if (!local && !label && (/^の(?:入口|出口|差|違い|間|内部|外部|表面|周囲)/u.test(unquoted) ||
        /(?:作業|処置|手法|方法|操作|方式|手順|機器|装置)の$/u.test(left) &&
        /^を(?:調べ|確認|評価|比較|分析|測定)/u.test(unquoted))) continue;
    if (!label && (!/^(?:を|と|で|に|の|が|は|から|です|だ|$)/u.test(unquoted) ||
        /^(?:を(?:表す|示す|測る|測定する)|の)単位/u.test(unquoted))) continue;
    const context = label ? unquoted : left.replace(/「$/u, '') + ' ' + unquoted;
    if (context.length < 7 || context.includes(name)) continue;
    const matches = new Set<string>();
    for (const domain of vocab.names.get(name) ?? []) {
      if (!domain.strict && domain.entries.some(entry => entry.term !== name && context.includes(entry.term))) continue;
      if (domain.strict && !label && !/^(?:と(?:呼|い[いう]|定義|称)|の定義)/u.test(unquoted)) continue;
      domain.search ??= new MeaningSearch(domain.entries);
      const winner = domain.search.rank(name, context, domain.strict)[0];
      if (winner && !generic.test(winner.term)) matches.add(winner.term);
    }
    if (matches.size === 1) {
      const [replacement] = matches;
      yield { start: offset + start, end: offset + end, replacement };
    }
  }
}

// 長い原稿で文ごとに全文を検索しない。引用符を含むコードや表の例は根拠にも使わない。
export function* contextualTerms(text: string, excluded: Excluded): Generator<{
  start: number; end: number; replacement: string; inferred?: boolean;
}> {
  const local = documentVocabulary(text, excluded);
  let offset = 0;
  for (const part of text.split(bound)) {
    const start = offset;
    offset += part.length;
    if (part.length < 9 || part.length > 240 || excluded(start, offset)) continue;
    // 比較対象が測定の基準量を表すことがある。単位・計算式は
    // 専用の反証を使い、用語の一般的な比較や否定からは名称を推測しない。
    const guarded = caution.test(part);
    const results = guarded ? [] : [
      ...local ? searchSentence(part, start, local, true) : [],
      ...inferModifiers(part, start),
      ...searchSentence(part, start, standardVocabulary(), false),
      ...definition.test(part) ? searchSentence(part, start, glossaryVocabulary(), false) : []
    ];
    if (results.length) {
      yield* results;
      continue;
    }
    // 文書固有の定義を確率的な候補で上書きしない。
    if (local && local.names.size && /「[^」]+」(?:とは|は|を)/u.test(part)) continue;
    const prediction = inferTechnicalTerm(part, undefined, guarded);
    if (prediction) yield { start: start + prediction.start, end: start + prediction.end,
      replacement: prediction.replacement, inferred: true };
  }
}
