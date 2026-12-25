import { DiagnosticSeverity } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface Occurrence {
  start: number;
  count: number;
}

// 文書内の表記を一時的な辞書として使う。原稿間で語彙や出現回数を共有しない。
// 固有の造語にも使えるよう、読みがなくても文字単位で確認できる誤りに限定する。
export function checkRepeatedTerms(ctx: ProofreadingRuleContext, diagnosed = new Set<number>()): ProofreadingDiagnostic[] {
  const words = new Map<string, Occurrence>();
  for (const match of ctx.text.matchAll(/[ァ-ヺー]+|[\u3400-\u9fff々]+/gu)) {
    const word = match[0];
    const start = match.index!;
    if (word.length < 4 || word.length > 24) continue;
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    const seen = words.get(word);
    if (seen) seen.count++;
    else words.set(word, { start, count: 1 });
  }
  const candidates = new Map<string, string | null>();
  function propose(variant: string, canonical: string | null): void {
    if (words.get(variant)?.count !== 1) return;
    const other = candidates.get(variant);
    // 複数の表記に戻せるときは、多数決で意味を決めない。
    candidates.set(variant, other === undefined || other === canonical ? canonical : null);
  }

  for (const [word, { count }] of words) {
    if (count < 2 || word.length < 5) continue;
    const katakana = /^[ァ-ヺ]/u.test(word);
    // 接頭辞・接尾辞の有無で別概念を表せるため、語頭と語末は変えない。
    // 端の転置で別の頻出語にも戻せる場合は、内側の転置も確定できない。
    if (katakana) {
      propose(word[1] + word[0] + word.slice(2), null);
      propose(word.slice(0, -2) + word.slice(-1) + word.slice(-2, -1), null);
    }
    for (let i = 1; i < word.length - 1; i++) {
      const head = word.slice(0, i);
      const tail = word.slice(i + 1);
      if (tail.length > 1 && word[i] !== tail[0]) {
        propose(head + tail[0] + word[i] + tail.slice(1), word);
      }
      propose(head + word[i] + word[i] + tail, word);
      // 漢字一字の差は「情報管理」と「情報量管理」のように別の意味になり得る。
      if (katakana && !/[ーッャュョァィゥェォ]/u.test(word[i])) propose(head + tail, word);
    }
  }

  const issues: ProofreadingDiagnostic[] = [];
  for (const [word, canonical] of candidates) {
    if (!canonical) continue;
    const { start } = words.get(word)!;
    if (diagnosed.has(start)) continue;
    diagnosed.add(start);
    issues.push({
      code: 'kana-usage',
      severity: DiagnosticSeverity.Information,
      message: '同じ文書で「' + canonical + '」が複数回使われています。「' + word + '」も同じ語か確認してください。',
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(start + word.length) },
      suggestions: [canonical]
    });
  }
  return issues;
}
