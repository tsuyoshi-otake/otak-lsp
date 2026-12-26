// 用語の説明と、対象語を伏せた文脈を同じ特徴空間で評価する。
// 正規化した文字列を診断位置の算出に使わない。
export interface TermMeaning {
  readonly term: string;
  readonly description: string;
  readonly aliases?: readonly string[];
}

const equivalents: ReadonlyArray<[RegExp, string]> = [
  [/繰り返し|くり返し|繰り返す|反復する/gu, '反復'],
  [/一秒間|1秒間|秒当たり|秒あたり|毎秒/gu, '毎秒'],
  [/一回転|1回転|一周|1周/gu, '一周'],
  [/単位時間当たり|単位時間あたり|単位時間内/gu, '単位時間'],
  [/逆方向|逆向き|反対の向き|反対方向/gu, '逆方向'],
  [/外側|外面|外周/gu, '外側'], [/内側|内面|内周/gu, '内側'],
  [/外す|省いた|取り除く|省く|を除く|除いた/gu, '除外'],
  [/一番大き|最も大き|最大の/gu, '最大'], [/一番小さ|最も小さ|最小の/gu, '最小'],
  [/あらかじめ|予め|事前に/gu, '事前'], [/同時に|一斉に/gu, '同時'],
  [/保存する|書き込む|書き込ん|書き込み/gu, '保存'],
  [/読み出す|読み込む|読み取る|読み込み|読み取り/gu, '読取'],
  [/書き出す|書き出し|外に出す/gu, '外部出力'],
  [/取り込む|取り込ん|取り込み/gu, '内部入力'],
  [/増やす|増える|大きくなる|大きくする/gu, '増加'],
  [/減らす|減る|小さくなる|小さくする/gu, '減少'],
  [/多い方|大きい方|大きいもの|大きな値/gu, '大値'],
  [/少ない方|小さい方|小さいもの|小さな値/gu, '小値'],
  [/実物|実際の物体|被写体/gu, '物体'],
  [/ひとつ|一つ/gu, '1個'],
  [/低い側|低い値|低い方/gu, '低位'], [/高い側|高い値|高い方/gu, '高位'],
  [/立ち下が|下がって|下がる|下がり/gu, '下降'], [/立ち上が|上がって|上がる|上がり/gu, '上昇'],
  [/1秒あたり|1秒当たり/gu, '毎秒'],
  [/計る|測る|計測|測った/gu, '測定'],
  [/取り出す|取り出し|取り出した|取り出して/gu, '抽出'],
  [/送り出す|送る|送った/gu, '送信'], [/受け取る|受け取った/gu, '受信'],
  [/コピー|複写/gu, '複製'], [/リクエスト/gu, '要求'], [/レスポンス/gu, '応答'],
  [/クライアント側/gu, 'クライアント'], [/サーバー/gu, 'サーバ'],
  [/並べ替え|並び替え/gu, 'ソート'], [/撮影機|撮像装置/gu, 'カメラ']
];

const ordinary = /^(?:これ|それ|ため|用語|呼称|名称|名前|方法|情報|仕組|処理|状態|設定|作業|機能|可能|一般|利用|使用|技術|確認|操作|種類|仕様書|対象|内容|記録|場合|必要|意味|説明|定義|手順|担当者|結果|値|方式|実際|計算|測定|対象物|システム|データ|チェック|手法|実行|比較|調査|表記|関係|設計|装置)$/u;
const token = /[\p{Script=Han}々]{2,}|[ァ-ヺー]{2,}|[a-z][a-z0-9]{1,}|[0-9]+(?:%|秒|分|回|倍|個|度|bit|hz|mm|kg)/gu;

interface Cue { word: string; role: string }
function cues(text: string): Cue[] {
  let normal = text.normalize('NFKC').toLowerCase();
  for (const [pattern, value] of equivalents) normal = normal.replace(pattern, value);
  const result: Cue[] = [];
  for (const match of normal.matchAll(token)) {
    const word = match[0].replace(/ー$/u, '');
    if (word.length < 2 || ordinary.test(word)) continue;
    const tail = normal.slice(match.index! + match[0].length);
    const role = /^(?:から|に応じ|を基に|を使)/u.test(tail) ? '始点' : /^(?:に(?:変|戻|変換|直|達|な|す)|へ|まで)/u.test(tail) ? '終点' : '';
    result.push({ word, role });
  }
  return result;
}

// 複合語とその部分を別の根拠として二重に数えない。
function units(word: string): string[] {
  if (word.length < 3 || word.length > 20 || !/\p{Script=Han}/u.test(word)) return [word];
  const result = [word];
  for (let i = 1; i < word.length; i++) {
    const pair = word.slice(i - 1, i + 1);
    if (!ordinary.test(pair)) result.push(pair);
  }
  return result;
}

interface Posting { id: number; role: string; whole: boolean }
interface Score { value: number; support: number; characters: number; conflict: boolean }

// 索引には正用の説明だけを格納する。誤用と正用の対には依存しない。
export class MeaningSearch {
  private readonly index = new Map<string, Posting[]>();
  private readonly count: number;
  constructor(private readonly meanings: readonly TermMeaning[]) {
    this.count = meanings.length;
    meanings.forEach(({ description }, id) => {
      for (const { word, role } of cues(description)) {
        for (const unit of units(word)) {
          const list = this.index.get(unit) ?? [];
          const last = list[list.length - 1];
          if (last?.id === id) {
            if (last.role !== role) last.role = '';
            last.whole ||= unit === word;
          } else list.push({ id, role, whole: word === unit });
          this.index.set(unit, list);
        }
      }
    });
  }

  rank(original: string, context: string, strict: boolean): { term: string; score: number }[] {
    const query = new Map(cues(context).map(c => [c.word, c.role]));
    if (query.size < 2) return [];
    const scores = new Map<number, Score>();
    for (const [word, role] of query) {
      const best = new Map<number, { score: number; length: number; conflict: boolean }>();
      for (const unit of units(word)) {
        const list = this.index.get(unit);
        if (!list || list.length > 128 || (list.length === this.count && !role)) continue;
        // まれな特徴と、対象・変換方向の一致を優先する。
        const weight = 1 + Math.log((this.count + 1) / (list.length + 0.5));
        for (const item of list) {
          const exact = word === unit && item.whole;
          const conflict = !!(role && item.role && role !== item.role);
          const score = weight * (exact ? 1 : 0.72) * (conflict ? 0.35 : role && item.role ? 1.45 : 1);
          if ((best.get(item.id)?.score ?? 0) < score) best.set(item.id, { score, length: unit.length, conflict });
        }
      }
      for (const [id, hit] of best) {
        const current = scores.get(id) ?? { value: 0, support: 0, characters: 0, conflict: false };
        current.value += hit.score;
        current.support += Number(!hit.conflict);
        current.characters += hit.length;
        current.conflict ||= hit.conflict;
        scores.set(id, current);
      }
    }
    const results = [...scores].map(([id, score]) => ({ ...this.meanings[id], ...score }))
      .sort((a, b) => b.value - a.value);
    const top = results[0];
    if (!top || top.term === original || top.aliases?.includes(original) || context.includes(top.term) ||
        top.aliases?.some(s => context.includes(s))) return [];
    const required = strict || this.count > 8 ? 3 : 2;
    if (top.support < required || top.characters < (strict ? 8 : this.count > 8 ? 5 : 4) ||
        top.conflict || top.value < (strict ? 9 : 3)) return [];
    if (top.term.includes(original) || original.includes(top.term)) return [];
    const current = results.find(r => r.term === original || r.aliases?.includes(original));
    if (current && !current.conflict &&
        (top.support < current.support + 2 || current.support >= 2 && top.support < current.support + 3)) return [];
    const runner = results.find(r => r.term !== top.term);
    if (runner && (top.value < runner.value * (strict ? 1.7 : 1.38) || top.value - runner.value < 1.25)) return [];
    // 同点の語を登録順で選ばず、原語も含む次点との隔たりを要求する。
    return [{ term: top.term, score: top.value }];
  }
}
