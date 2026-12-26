import { isSingleSpellingEdit } from './technicalCharacterSpelling';
import { spellingSubjects } from './technicalSubjectSpelling';
import { technicalMeanings } from './technicalMeanings';
import { glossarySources } from './technicalGlossary';

interface Entry {
  readonly word: string;
  readonly subjects: RegExp[];
  readonly definitions: string[];
}
interface Lookup {
  readonly names: Map<string, Entry>;
  readonly stems: Map<string, Entry[]>;
  readonly mixed: Map<string, number[]>;
}
interface Spelling {
  readonly incorrect: string;
  readonly correct: string;
  readonly index: number;
}

const maxLength = 20;
const namePattern = /^[\p{Script=Han}々ァ-ヺーぁ-んA-Za-z0-9]+$/u;
const kana = /[ぁ-ん]/u;
const domainWord = /[\p{Script=Han}ァ-ヺ]/u;
const removeAt = (word: string, index: number) => word.slice(0, index) + word.slice(index + 1);
let lookup: Lookup | undefined;

// 各用語の一文字を除いた形を索引にする。全字種の置換候補を事前に展開せず、
// 一字の置換・重複・脱落か、隣り合う二字の転置の可能性がある語だけを比較する。
function termIndex(): Lookup {
  if (lookup) return lookup;
  const names = new Map<string, Entry>();
  const stems = new Map<string, Entry[]>();
  const mixed = new Map<string, number[]>();
  function add(word: string, subject?: RegExp, definition?: string): void {
    if (word.length < 2 || word.length > maxLength || !domainWord.test(word) || !namePattern.test(word)) return;
    const entry = names.get(word) ?? { word, subjects: [], definitions: [] };
    if (subject && !entry.subjects.includes(subject)) entry.subjects.push(subject);
    if (definition) entry.definitions.push(definition.split('。', 2).join('。'));
    names.set(word, entry);
  }
  for (const [subject, words] of spellingSubjects) {
    for (const word of words.trim().split(/\s+/u)) add(word, subject);
  }
  for (const { term, aliases, description } of technicalMeanings) {
    add(term, undefined, description);
    for (const name of aliases ?? []) add(name, undefined, description);
  }
  // ホバーの別名は検索用の誤記を含むため、修正の根拠には正式な見出しだけを使う。
  for (const group of glossarySources()) {
    for (const { term, description } of group.entries) {
      if (term.length >= 4) add(term, undefined, description);
    }
  }

  for (const entry of names.values()) {
    const word = entry.word;
    for (let i = 0; i < word.length; i++) {
      if (i && word[i] === word[i - 1]) continue;
      const stem = removeAt(word, i);
      const possible = stems.get(stem) ?? [];
      possible.push(entry);
      stems.set(stem, possible);
    }
    if (kana.test(word)) {
      const lengths = mixed.get(word[0]) ?? [];
      for (const n of [word.length - 1, word.length, word.length + 1]) {
        if (n >= 2 && !lengths.includes(n)) lengths.push(n);
      }
      mixed.set(word[0], lengths);
    }
  }
  for (const lengths of mixed.values()) lengths.sort((a, b) => b - a);
  lookup = { names, stems, mixed };
  return lookup;
}

const general = /^(?:処理|仕組み|実施|解説|内容|説明|作業|確認|場合|利用|記録|数字|項目|操作|対象|使用|計算|管理|担当者|調査|資料|情報|実装|設定|状態|手順|方法|意味|種類|実行|名称|変更|データ|システム|機器|装置|対象|用語|実際|作成)$/u;
const evidence = /[\p{Script=Han}々]{2,}|[ァ-ヺー]{3,}|[a-zA-Z0-9]{2,}/gu;
function matchesDescription(definition: string, context: string, word: string): boolean {
  let first: string | undefined;
  for (const [keyword] of definition.matchAll(evidence)) {
    if (general.test(keyword) || word.includes(keyword) || !context.includes(keyword)) continue;
    if (first && !first.includes(keyword) && !keyword.includes(first)) return true;
    first = keyword;
  }
  return false;
}

// 別分野で正しい見出しにもなる場合は、単なる話題の一致より強い根拠を必要とする。
// 同じ装置や文章に両方が登場する説明、役職・所有者・地名などは判定を保留する。
const distinct = new Map<string, readonly [RegExp, RegExp, RegExp]>([
  ['絶対湿度', [/水蒸気|水分/u, /単位体積|立方|体積.{0,6}(?:当たり|あたり)|質量/u, /ケルビン|絶対零度|摂氏/u]],
  ['相対湿度', [/水蒸気|水分/u, /飽和|最大量|比率|割合/u, /温度差|温度計|度数/u]],
  ['船首', [/船体|甲板|進行方向|船舶/u, /前端|前方|先頭|前の端|進む向き/u, /所有|契約|氏名|会社|事業者|権利|責任|船長|港湾局/u]],
  ['経度', [/赤道|子午線|東西|東経|西経|緯度/u, /位置|角度|座標|度数|方向|地点/u, /けが|損傷|程度|症状|障害|負傷|軽傷/u]],
  ['遮断器', [/短絡|過電流|異常電流|故障電流|保護継電器/u, /接点|切り離|切る|電路|回路|開放|電源/u, /踏切|線路|遮断棒|駐車場|通行/u]],
  ['脚注', [/本文|ページ|補足|注釈|参照/u, /下部|下端|ページ末|注釈|補足/u, /支柱|部材|荷重|支える/u]],
  ['後注', [/補足|本文|参照|注釈/u, /巻末|章末|末尾|まとめて/u, /柱を|前柱|後部の柱/u]],
  ['横桁', [/橋|構造|床版/u, /主桁|幅方向|横方向|直角|垂直/u, /犯罪|被害|不正|違法/u]],
  ['主桁', [/橋|構造|床版/u, /荷重|支える|長手方向|橋軸|支間/u, /行列|文字|印刷|ページ/u]],
  ['熱伝導', [/熱|温度差/u, /物質|物体|接触|伝わ|内部|高温/u, /駆動|回転軸|ギヤ/u]],
  ['電力量', [/時間|積算|累計|積分|電力量計/u, /電気|電力|エネルギー|消費|ワット時/u, /料金|電気代|支払|請求|金額|円/u]],
  ['排水量', [/水|船体|流量/u, /排出|流出|体積|質量|押しのけ|単位時間/u, /下水道料金|使用料|請求|支払|金額|円/u]],
  ['発注点', [/在庫|補充|需要|数量/u, /下回|達し|達す|基準|水準|しきい値|残量/u, /店名|店舗|小売|販売店/u]],
  ['ピッチング', [/軸|上下|縦|回転/u, /機首|船首|機体|船体/u, /野球|投手|投球/u]]
]);

const protect = new Set([
  '設計', '表記', '名詞', '写真', '写像', '体積', '整数', '登録', '両方', '観測', '平均', '調整', '試験',
  '目次', '項目', '機関', '一般', '対象', '確認', '水平', '行動', '取得', '拡張', '公開', '性能', '構造',
  '効果', '製品', '水道', '人力', '入刀', '収拾', '低温', '校正', '注記', '収納', '資料', '管理', '時間',
  '工事', '指定', '発注先', '平均値', '横断', '調達', '水上', '単位', '生産', '一般的', '主題', '工程',
  'アドレス帳', '温度', '気象', '空間', '人名', '製造', '処理', '設置', '風景', '見出し', 'トレッキング',
  '抗菌', '光路', '電信', '構想', '光源', '報告', '支障', '規定', '決定', '実績', '労働', '主催',
  '熱膨脹', '工期', '陽性', '性質', '精度', '量産', '定量', '指示', '位置', '保持', '画面', '変化'
]);
const alternative = new Set(['船主', '軽度', '遮断機', '脚柱', '後柱', '横行', '主行', '熱伝動', '電力料', '排水料', '発注店']);
function accepts(word: string, entry: Entry, context: string, known: boolean): boolean {
  const profile = distinct.get(entry.word);
  if (alternative.has(word) || known) {
    return !!profile && profile[0].test(context) && profile[1].test(context) && !profile[2].test(context);
  }
  if (profile?.[2].test(context)) return false;
  return entry.subjects.some(subject => subject.test(context)) ||
    entry.definitions.some(description => matchesDescription(description, context, entry.word));
}

// 未登録の複合量は、単位や測り方から量の種類が特定できる場合だけ末尾を直す。
// 未知の装置名や測定条件を表す前半は保持し、単位のない見出しには適用しない。
const quantities: readonly (readonly [string, RegExp])[] = [
  ['面積', /平方(?:メートル|センチ|ミリ)|[mｍ]²|㎡|ヘクタール/u],
  ['体積', /立方(?:メートル|センチ|ミリ)|[mｍ]³|㎥|ミリリットル/u],
  ['時間', /ミリ秒|マイクロ秒|ナノ秒|[0-9０-９]+秒|秒単位|分単位|所要時間/u],
  ['速度', /時速|分速|秒速|毎秒.{0,8}メートル|m\/s|km\/h|[0-9０-９]+キロ毎時/u],
  ['圧力', /パスカル|[kM]?Pa\b|ニュートン毎平方/u],
  ['電流', /アンペア|[0-9０-９]\s*(?:mA|μA|A)\b/u],
  ['電圧', /ボルト|[0-9０-９]\s*(?:mV|kV|V)\b/u],
  ['電力', /ワット(?!時)|[0-9０-９]\s*(?:mW|kW|W)\b/u],
  ['電力量', /ワット時|[0-9０-９]\s*(?:kWh|Wh)\b/u],
  ['周波数', /ヘルツ|[kMG]?Hz\b/u],
  ['角度', /ラジアン|[0-9０-９]+度|[0-9０-９]+°/u]
];
function quantityCorrection(word: string, context: () => string): string | undefined {
  if (word.length < 4 || !/^[\p{Script=Han}ァ-ヺー]+$/u.test(word)) return;
  let candidate: string | undefined;
  for (const [unit, evidence] of quantities) {
    const root = word.slice(0, -unit.length);
    if (root.length < 2 || !isSingleSpellingEdit(word.slice(-unit.length), unit) || !evidence.test(context())) continue;
    if (candidate) return;
    candidate = root + unit;
  }
  return candidate;
}

function correction(word: string, table: Lookup, context: () => string): string | undefined {
  if (protect.has(word)) return;
  const known = table.names.has(word);
  // 既知の語は、同じ修飾語の付いた複合名で語義の根拠を二つ取れる場合に限る。
  if (known && word.length < 4) return;
  const possible = new Set<Entry>();
  // 同じ位置の文字を除くと置換、入れ替えた片方を除くと転置の共通部分になる。
  for (let i = 0; i < word.length; i++) {
    if (i && word[i] === word[i - 1]) continue;
    const stem = removeAt(word, i);
    for (const entry of table.stems.get(stem) ?? []) {
      if (known && (!distinct.has(entry.word) || !entry.word.startsWith(word.slice(0, 2)))) continue;
      if (isSingleSpellingEdit(word, entry.word)) possible.add(entry);
    }
    const shorter = table.names.get(stem);
    if (!known && shorter && isSingleSpellingEdit(word, stem)) possible.add(shorter);
  }
  if (!known) {
    for (const entry of table.stems.get(word) ?? []) {
      if (isSingleSpellingEdit(word, entry.word)) possible.add(entry);
    }
  }
  if (!possible.size) return known ? undefined : quantityCorrection(word, context);
  const sentence = context();
  if (!sentence) return;
  let candidate: string | undefined;
  for (const entry of possible) {
    if (!accepts(word, entry, sentence, known)) continue;
    if (candidate) return;
    candidate = entry.word;
  }
  return candidate;
}

const atBoundary = /[\w./@ァ-ヺー\p{Script=Han}々-]/u;
const clause = /[。！？\r\n\x60]|[ \t]{2,}/u;
const negation = /誤記|誤字|誤植|誤表記|と書かず|間違い|誤った表記|誤変換|という名前|例として挙げた誤/u;
function surroundings(text: string, start: number, end: number, excluded?: (start: number, length: number) => boolean): string {
  const left = text.slice(Math.max(0, start - 84), start).split(clause).pop() ?? '';
  const right = text.slice(end, end + 84).split(clause)[0];
  if (excluded?.(start - left.length, end + right.length - start + left.length)) return '';
  // 混ぜ書き語の末尾と次の語の先頭が同じ場合を、語頭の連打と誤認しない。
  if (text[start] === text[start + 1] && /[ぁ-ん]$/u.test(left) && !/[はがをのにへとでもや]$/u.test(left)) return '';
  if (/^(?:さん|先生|選手|氏|様|教授|という社名|と名付け|株式会社|という店|という商品)/u.test(right)) return '';
  if (text[end - 1] === 'し' && /^(?:た|て|な|ま|よ|つつ|そう|たい|として)/u.test(right)) return '';
  const sentence = left + ' ' + right;
  return negation.test(sentence) ? '' : sentence;
}

/**
 * 文字種が変わる位置で切ると「引数」「引き数」「AD変換」の一部しか残らない。
 * 固有の送り仮名だけは登録済みの語長を使い、通常の助詞や識別子を取り込まない。
 */
export function* technicalTermSpellings(
  text: string,
  excluded?: (start: number, length: number) => boolean
): Generator<Spelling> {
  if (!domainWord.test(text)) return;
  const table = termIndex();
  let consumed = 0;
  for (const part of text.matchAll(/[\p{Script=Han}々ァ-ヺーa-zA-Z0-9]+|[ぁ-ん]/gu)) {
    const index = part.index!;
    const run = part[0];
    if (index < consumed || run.length > maxLength + 1 || atBoundary.test(text[index - 1] ?? '')) continue;
    const lengths = table.mixed.get(run[0]);
    if (lengths) {
      for (const length of lengths) {
        if (length <= run.length || index + length > text.length || atBoundary.test(text[index + length] ?? '')) continue;
        const incorrect = text.slice(index, index + length);
        if (!namePattern.test(incorrect)) continue;
        if (table.names.has(incorrect)) {
          consumed = index + length;
          break;
        }
        const correct = correction(incorrect, table, () => surroundings(text, index, index + length, excluded));
        if (!correct) continue;
        yield { incorrect, correct, index };
        consumed = index + length;
        break;
      }
    }
    if (index < consumed || run.length < 2 || atBoundary.test(text[index + run.length] ?? '')) continue;
    const correct = correction(run, table, () => surroundings(text, index, index + run.length, excluded));
    if (correct) {
      yield { incorrect: run, correct, index };
    } else if (!table.names.has(run) && /[ァ-ヺー](?:単位|形式|方式|規格|関数|装置)$/u.test(run)) {
      // 片仮名の見出しに分類を表す漢字が続く場合、分類名は修正範囲に含めない。
      const name = run.slice(0, -2);
      const candidate = correction(name, table, () => surroundings(text, index, index + name.length, excluded));
      if (candidate) yield { incorrect: name, correct: candidate, index };
    }
  }
}
