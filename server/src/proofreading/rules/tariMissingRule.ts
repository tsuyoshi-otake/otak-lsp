import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

const GODAN_TARI_ENDINGS = new Map([
  ['う', 'ったり'], ['つ', 'ったり'], ['る', 'ったり'], ['む', 'んだり'], ['ぶ', 'んだり'],
  ['ぬ', 'んだり'], ['く', 'いたり'], ['ぐ', 'いだり'], ['す', 'したり']
]);

const SENTENCE_END = /^[。！？!?]$/u;
const ACTION_NOUN = /^(?:こと|事|動き|動作|様子|姿|方法|やり方|手順|対処|光景|場面|習慣|作業|練習|工夫)$/u;
const TIME_CONTEXT = /(?:時|際|場合|とき|日|頃|朝|夕|夜|昼|午前|午後|春|夏|秋|冬|中)$/u;

interface TariCandidate {
  start: number;
  end: number;
  suggestion: string;
}

function toTariForm(verb: Token): string | undefined {
  const base = verb.baseForm;
  if (verb.conjugation.startsWith('五段')) {
    if (/[行逝往]く$|^(?:い|ゆ)く$/u.test(base)) return `${base.slice(0, -1)}ったり`;
    if (verb.conjugation.includes('ウ音便')) return `${base}たり`;
    const ending = GODAN_TARI_ENDINGS.get(base.slice(-1));
    return ending === undefined ? undefined : base.slice(0, -1) + ending;
  }
  if (verb.conjugation.startsWith('一段') && base.endsWith('る')) return `${base.slice(0, -1)}たり`;
  if (verb.conjugation.startsWith('サ変') && base.endsWith('する')) return `${base.slice(0, -2)}したり`;
  if (base === '来る') return '来たり';
  if (base === 'くる') return 'きたり';
  return undefined;
}

function adjacentToken(tokens: Token[], index: number): Token | undefined {
  const next = tokens[index + 1];
  return next?.start === tokens[index].end ? next : undefined;
}

function endsPredicate(token?: Token): boolean {
  return token !== undefined && (SENTENCE_END.test(token.surface) ||
    (token.isParticle() && token.surface === 'と') ||
    (token.isNoun() && (token.surface === 'そう' || ACTION_NOUN.test(token.surface))));
}

function connectsByTe(token?: Token): boolean {
  return token?.posDetail1 === '接続助詞' && (token.surface === 'て' || token.surface === 'で');
}

function suggestPredicate(text: string, tokens: Token[], index: number): TariCandidate | undefined {
  const start = tokens[index].start;
  let next = adjacentToken(tokens, index);
  // 「結び直す」など、連結した動詞の末尾だけで音便を決める。
  while (next?.isVerb() && next.posDetail1 === '非自立') {
    index++;
    next = adjacentToken(tokens, index);
  }
  const verb = tokens[index];
  const prefix = text.slice(start, verb.start);
  const tari = toTariForm(verb);

  if (tari !== undefined && verb.surface === verb.baseForm && endsPredicate(next)) {
    return { start, end: verb.end, suggestion: `${prefix}${tari}する` };
  }
  if (next && connectsByTe(next)) {
    const ending = next.surface === 'て' ? 'たりして' : 'だりして';
    return { start, end: next.end, suggestion: `${prefix}${verb.surface}${ending}` };
  }
  if (next?.pos !== '助動詞') return undefined;

  const following = adjacentToken(tokens, index + 1);
  if ((next.surface === 'た' || next.surface === 'だ') && SENTENCE_END.test(following?.surface ?? '')) {
    return { start, end: next.end, suggestion: `${prefix}${verb.surface}${next.surface}りした` };
  }
  if (tari === undefined || next.baseForm !== 'ます') return undefined;
  if (next.surface === 'ます' && endsPredicate(following)) {
    return { start, end: next.end, suggestion: `${prefix}${tari}します` };
  }
  if (next.surface === 'まし' && following?.surface === 'た' && endsPredicate(adjacentToken(tokens, index + 2))) {
    return { start, end: following.end, suggestion: `${prefix}${tari}しました` };
  }
  return undefined;
}

/** 「読んだり、映画を見る」のように、読点の後に別の動作が続く場合だけ確認する。 */
export function checkTariMissing(ctx: ProofreadingRuleContext, tokens: Token[]): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  let first: Token | undefined;
  let repeated = false;
  let argument = false;
  let circumstance = false;
  let indirectArgument = false;
  let hasOrdinaryPredicate = false;
  let seenPredicate = false;
  let candidate: TariCandidate | undefined;
  let afterComma = false;
  let end = 0;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    // 除外された構文・別の行・括弧の内外をまたいで並列とみなさない。
    if (token.start !== end || /[\s「」『』（）()【】]/u.test(token.surface)) {
      first = undefined;
      repeated = false;
    }
    end = token.end;
    if (SENTENCE_END.test(token.surface)) {
      if (first && !repeated && (hasOrdinaryPredicate || candidate)) {
        diagnostics.push({
          range: {
            start: ctx.offsetToPosition(candidate?.start ?? first.start),
            end: ctx.offsetToPosition(candidate?.end ?? first.end)
          },
          code: 'tari-missing',
          message: '動作を並べる場合は、後の動作にも「たり」「だり」を付けると並列関係が明確になります。',
          severity: DiagnosticSeverity.Information,
          suggestions: [candidate?.suggestion ?? '後の動作も「〜たり」「〜だり」の形にそろえる'],
        });
      }
      first = undefined;
      repeated = false;
    } else if (token.posDetail1 === '並立助詞' && /^[ただ]り$/u.test(token.surface)) {
      if (first) repeated = true;
      first = token;
      argument = false;
      circumstance = false;
      indirectArgument = false;
      hasOrdinaryPredicate = false;
      seenPredicate = false;
      candidate = undefined;
      afterComma = false;
    } else if (first) {
      if (token.start === first.end) {
        afterComma = /^[、，,]$/u.test(token.surface);
        if (!afterComma) first = undefined;
        continue;
      } else if (token.isParticle() && token.surface === 'を') {
        argument = true;
      } else if (token.isParticle() && token.surface === 'で') {
        circumstance = true;
      } else if (token.isParticle() && /^[にへ]$/u.test(token.surface)) {
        indirectArgument = true;
      } else if (token.isParticle() && token.surface === 'は' &&
                 /^(?:に|で|へ|から|まで)$/u.test(tokens[index - 1]?.surface ?? '') &&
                 TIME_CONTEXT.test(tokens[index - 2]?.surface ?? '')) {
        circumstance = true;
      } else if (/^(?:など|なり|とか)$/u.test(token.surface) ||
                 (!candidate && token.isParticle() && /^[はが]$/u.test(token.surface))) {
        first = undefined;
      } else if (token.isVerb() && token.posDetail1 === '自立') {
        const next = adjacentToken(tokens, index);
        // 「屋根のある広場」のように後ろの名詞を修飾する節は後置の述語ではない。
        if (token.surface === token.baseForm && next?.isNoun() && !endsPredicate(next)) continue;
        // 「乾燥して縮む」の前半のように、対象や手段を伴わない接続形は後の述語につなぐ。
        if (!argument && !indirectArgument && !circumstance && connectsByTe(next) &&
            (!afterComma || token.baseForm === 'する')) {
          circumstance = true;
          afterComma = false;
          continue;
        }
        const ordinaryPredicate = argument || (afterComma && token.baseForm !== 'する');
        hasOrdinaryPredicate ||= ordinaryPredicate;
        if (!seenPredicate && (ordinaryPredicate || indirectArgument || circumstance)) {
          candidate = suggestPredicate(ctx.text, tokens, index);
        }
        seenPredicate = true;
      }
      afterComma = false;
    }
  }
  return diagnostics;
}
