import type { TermContextWeights } from './termContextWeights';
import type { locateTechnicalSubject } from './technicalLocation';

type Subject = NonNullable<ReturnType<typeof locateTechnicalSubject>>;
export type TechnicalContext = Readonly<{
  subject: Subject;
  // 名称とその説明を混同しない。元の範囲と原稿は変更せずに残す。
  description: string;
  clues: readonly (readonly number[])[];
}>;

const parts = /[一-鿿々]+|[ァ-ヺー]+|[a-z][a-z0-9]+/gu;
const words = /[一-鿿々ァ-ヺーa-z0-9]+/gu;
const noise = /^(?:方法|作業|対象|場合|説明|手順|結果|資料|用途|種類|技術|状態|利用|確認|作成|表示|計算|記録|機能|比較|処理|試験|製品|設定|情報|設計|操作|測定|検査|評価|変換|特徴|目的|実験|数値|機器|部分|システム|マニュアル|ユーザー|使用|名称|定義|内容|基本|形式|用語|分類|関係|複数|[0-9]+)$/u;

// 同じ言葉を繰り返しても独立した根拠は増えない。複合語内の断片を一票にまとめる。
export function describeSubject(text: string, subject: Subject): TechnicalContext | undefined {
  const { name, start, end } = subject;
  if (!name || start < 0 || text.slice(start, end) !== name) return;
  const description = text.slice(0, start) + ' ' + text.slice(end);
  if (description.includes(name)) return;
  const normalized = description.normalize('NFKC').toLowerCase()
    .replace(/サーバー/gu, 'サーバ').replace(/コンピューター/gu, 'コンピュータ');
  const clues: number[][] = [];
  const seen = new Set<number>();
  for (const [word] of normalized.matchAll(words)) {
    if (word.length < 2 || noise.test(word)) continue;
    const keys: number[] = [];
    for (const [part] of word.matchAll(parts)) {
      for (let i = 1; i < part.length; i++) {
        const key = part.charCodeAt(i - 1) * 65536 + part.charCodeAt(i);
        if (seen.has(key)) continue;
        seen.add(key);
        keys.push(key);
      }
    }
    if (keys.length) clues.push(keys);
  }
  return { subject, description, clues };
}

interface Evidence { score: number; groups: number }

export function collectEvidence(model: TermContextWeights, context: TechnicalContext): Map<number, Evidence> {
  const scores = new Map<number, Evidence>();
  for (const keys of context.clues) {
    const votes = new Map<number, number>();
    for (const key of keys) {
      const rows = model.votes(key);
      if (!rows) continue;
      for (const row of rows) {
        const id = row & 0xffffff, weight = row >>> 24;
        const prior = votes.get(id) ?? 0;
        votes.set(id, Math.max(prior & 255, weight) + (prior & ~255) + 256);
      }
    }
    for (const [id, vote] of votes) {
      const value = Math.round((vote & 255) * (1 + .23 * Math.min((vote >>> 8) - 1, 3)));
      const current = scores.get(id);
      if (current) {
        current.score += value;
        current.groups++;
      } else scores.set(id, { score: value, groups: 1 });
    }
  }
  return scores;
}
