import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

const JAPANESE_TEXT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const COMPLETE_ENDING = /^(?:です|ます|た|だ|ない|ん)$/u;

/** 句読点の重複や、文脈上不自然な位置に置かれた約物を確認する。 */
export function checkDuplicatePunctuation(ctx: ProofreadingRuleContext, tokens: readonly Token[] = []): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  const add = (start: number, end: number, message: string, suggestion: string): void => {
    diagnostics.push({
      range: {
        start: ctx.offsetToPosition(start),
        end: ctx.offsetToPosition(end)
      },
      message,
      severity: DiagnosticSeverity.Information,
      code: 'duplicate-punctuation',
      suggestions: [suggestion]
    });
  };

  for (const { 0: marks, index } of ctx.text.matchAll(/[、。]{2,}|：{2,}/gu)) {
    if (marks.length !== 2 && marks !== '、、、') continue;
    const end = index + marks.length;
    const before = ctx.text[index - 1] ?? '';
    const after = ctx.text[end] ?? '';
    if (/[「『（【“"']/.test(before) && /[」』）】”"']/.test(after)) continue;

    add(index + 1, end, `約物「${marks}」が連続しています。先頭の「${marks[0]}」だけでよいか確認してください。`, '削除する');
  }

  for (const match of ctx.text.matchAll(/[ \t\u3000]+(?=[、。])/gu)) {
    const before = ctx.text[match.index - 1] ?? '';
    if (JAPANESE_TEXT.test(before) || /[」』）】]/u.test(before)) {
      add(match.index, match.index + match[0].length, '句読点の直前の空白が必要か確認してください。', '削除する');
    }
  }

  const paragraphEnd = /[ \t\u3000]*(?:\r?\n[ \t\u3000]*\r?\n|$)/uy;
  const continuedText = /[ \t\u3000]*[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/uy;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const previous = tokens[i - 1];
    const next = tokens[i + 1];
    if (token.surface === '、' && previous?.end === token.start &&
        (previous.pos === '動詞' && previous.conjugationForm === '基本形' ||
         previous.pos === '助動詞' && COMPLETE_ENDING.test(previous.surface))) {
      paragraphEnd.lastIndex = token.end;
      if (paragraphEnd.test(ctx.text)) {
        add(token.start, token.end, '文が終わる位置です。読点を句点に変更するか確認してください。', '。');
      }
    }
    if (token.surface !== '。' || previous?.end !== token.start) continue;
    // 余分な句点があると、辞書は後続の引用助詞「と」をフィラーとして解析することがある。
    if (/^[」』]$/u.test(previous.surface) && next?.start === token.end && (next.pos === '助詞' || next.pos === 'フィラー') &&
        (next.surface === 'と' || next.surface === 'って')) {
      add(token.start, token.end, '引用の直後に助詞が続きます。引用と地の文を分ける句点は削除できます。', '削除する');
    } else if (previous.pos === '動詞' && previous.posDetail1 === '自立' && previous.conjugationForm === '連用形') {
      continuedText.lastIndex = token.end;
      if (continuedText.test(ctx.text)) {
        add(token.start, token.end, '動詞の連用形の直後に句点があります。前後が一文なら読点に変更できます。', '、');
      }
    }
  }
  return diagnostics;
}
