import { AdvancedDiagnostic, RuleContext } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';

const ADVERBS: ReadonlyMap<string, string> = new Map([
  ['且つ', 'かつ'],
  ['何卒', 'なにとぞ'],
  ['寧ろ', 'むしろ'],
  ['抑も', 'そもそも'],
  ['仮令', 'たとえ'],
  ['暫く', 'しばらく'],
  ['益々', 'ますます'],
  ['殊に', 'ことに'],
  ['生憎', 'あいにく'],
  ['大凡', 'おおよそ'],
  ['真っ直ぐ', 'まっすぐ']
]);

// 広報や入力案内で、読み手に直接求める操作や手続。
const PUBLIC_INSTRUCTIONS = new Set(['記入', '入力', '選択', '署名', '回答', '提出', '登録', '参加']);

const AUXILIARY_SPELLINGS: ReadonlyMap<string, readonly [string, string]> = new Map([
  ['行く', ['行', 'い']],
  ['仕舞う', ['仕舞', 'しま']],
  ['在る', ['在', 'あ']],
  ['欲しい', ['欲', 'ほ']]
]);

const KURU_READINGS: ReadonlyMap<string, string> = new Map([['キ', 'き'], ['ク', 'く'], ['コ', 'こ']]);

// 手段や同伴を表す述語に続く「行く」「来る」は、実際の移動として読める。
const MOTION_VERBS = new Set([
  '歩く', '走る', '駆ける', '泳ぐ', '飛ぶ', '渡る', '通る', '乗る', '登る', '下る',
  '出掛ける', '持つ', '連れる', '引き連れる', '迎える', '会う'
]);

// 「洗って仕舞う」は動作の完了と、洗った物の片付けの両方に読める。
const POSSIBLE_STORAGE_VERBS = new Set(['洗う', '磨く', '畳む', '折る', '包む', '使う', '読む', '並べる']);

type KanaVariant = { endIndex: number; replacement?: string; alternative?: string; optional?: boolean };

/** 「若し」が古語の形容詞に解析されても、後続の条件節から副詞を特定できる。 */
function hasConditionalClause(tokens: readonly Token[], index: number): boolean {
  for (let i = index + 1; i < Math.min(index + 25, tokens.length); i++) {
    const token = tokens[i];
    if (/[。！？\r\n]/u.test(token.surface)) break;
    if (token.pos === '助動詞' && token.conjugationForm === '仮定形') return true;
    if (token.pos === '助詞' && token.posDetail1 === '接続助詞' &&
        ['ば', 'なら', 'たら', 'とも'].includes(token.surface)) return true;
    if (token.pos === '助詞' && token.posDetail1 === '接続助詞' &&
        ['て', 'で'].includes(token.surface) && tokens[i + 1]?.surface === 'も' && token.end === tokens[i + 1].start) return true;
  }
  return false;
}

function getAdverb(tokens: readonly Token[], index: number): KanaVariant | undefined {
  const token = tokens[index];
  const next = tokens[index + 1];
  const adjacent = next?.start === token.end;
  if (token.surface === '未だ' && token.pos === '副詞') {
    if (token.reading === 'マダ') return { endIndex: index, replacement: 'まだ' };
    return {
      endIndex: index,
      replacement: 'いまだ',
      alternative: continuesInPresent(tokens, index) ? 'まだ' : undefined
    };
  }
  const replacement = ADVERBS.get(token.surface);
  if (replacement && (token.pos === '副詞' || (token.surface === '且つ' && token.pos === '接続詞') ||
      (token.surface === '大凡' && token.reading === 'オオヨソ' && adjacent && next?.posDetail1 === '数') ||
      (token.surface === '真っ直ぐ' && token.reading === 'マッスグ' && token.posDetail1 === '形容動詞語幹'))) {
    return { endIndex: index, replacement };
  }
  if (token.surface === '抑' && token.pos === '副詞' && token.reading === 'ソモソモ' &&
      adjacent && next?.surface === 'も' && next.pos === '助詞') {
    return { endIndex: index + 1, replacement: 'そもそも' };
  }
  if (token.surface === '若し' && (token.reading === 'モシ' ||
      (token.reading === 'ワカシ' && hasConditionalClause(tokens, index)))) {
    return { endIndex: index, replacement: 'もし' };
  }
  if (token.surface === '如何' && adjacent) {
    // 「如何に抑える」は形容動詞語幹「イカガ」＋副詞化「に」とも解析される。
    if (next?.surface === 'に' && next.pos === '助詞' &&
        (token.reading === 'イカ' || (token.posDetail1 === '形容動詞語幹' && next.posDetail1 === '副詞化'))) {
      return { endIndex: index + 1, replacement: 'いかに' };
    }
    if (token.reading !== 'イカ') return undefined;
    const te = tokens[index + 2];
    const mo = tokens[index + 3];
    if (next?.surface === 'し' && next.baseForm === 'する' && te?.start === next.end &&
        te.surface === 'て' && te.posDetail1 === '接続助詞') {
      return mo?.start === te.end && mo.surface === 'も' && mo.pos === '助詞'
        ? { endIndex: index + 3, replacement: 'どうしても' }
        : { endIndex: index + 2, replacement: 'どうして' };
    }
  }
  return undefined;
}

/** 現在も残る状態に限り「いまだ」と「まだ」の両方を候補にできる。 */
function continuesInPresent(tokens: readonly Token[], index: number): boolean {
  const next = tokens[index + 1];
  if (next?.start !== tokens[index].end) return false;
  const caseParticle = tokens[index + 2];
  const afterParticle = tokens[index + 3];
  const predicate = next.pos === '動詞'
    ? next
    : next.pos === '名詞' && caseParticle?.start === next.end && caseParticle.posDetail1 === '格助詞' &&
        afterParticle?.start === caseParticle.end ? afterParticle : undefined;
  return predicate?.pos === '動詞' && ['ある', 'いる', '残る', '続く'].includes(predicate.baseForm) &&
    predicate.conjugationForm === '基本形';
}

function getPublicInstruction(tokens: readonly Token[], index: number): KanaVariant | undefined {
  const prefix = tokens[index];
  const noun = tokens[index + 1];
  const request = tokens[index + 2];
  if (prefix.surface !== '御' || prefix.pos !== '接頭詞' || prefix.reading !== 'ゴ' || noun?.start !== prefix.end ||
      noun.posDetail1 !== 'サ変接続' || !PUBLIC_INSTRUCTIONS.has(noun.surface) ||
      request?.start !== noun.end || !['くださる', '下さる'].includes(request.baseForm)) return undefined;
  return { endIndex: index + 1, replacement: `ご${noun.surface}`, optional: true };
}

function getAuxiliary(tokens: readonly Token[], index: number): KanaVariant | undefined {
  const token = tokens[index];
  if (token.pos !== '動詞' && token.pos !== '形容詞') return undefined;
  const spelling = token.baseForm === '来る'
    ? ['来', KURU_READINGS.get(token.reading[0])] as const
    : AUXILIARY_SPELLINGS.get(token.baseForm);
  if (!spelling || !token.surface.startsWith(spelling[0])) return undefined;

  const connector = tokens[index - 1];
  const predicate = tokens[index - 2];
  if (connector?.end !== token.start || connector.pos !== '助詞' || connector.posDetail1 !== '接続助詞' ||
      (connector.surface !== 'て' && connector.surface !== 'で') || predicate?.end !== connector.start ||
      !['動詞', '形容詞', '助動詞'].includes(predicate.pos)) return undefined;

  const motion = token.baseForm === '来る' || token.baseForm === '行く';
  if (motion && MOTION_VERBS.has(predicate.baseForm)) return undefined;
  if (!spelling[1] || (motion && token.posDetail1 !== '非自立') ||
      (token.baseForm === '仕舞う' && POSSIBLE_STORAGE_VERBS.has(predicate.baseForm))) {
    return { endIndex: index };
  }

  let endIndex = index;
  let replacement = spelling[1] + token.surface.slice(spelling[0].length);
  while (tokens[endIndex + 1]?.pos === '助動詞' && tokens[endIndex + 1].start === tokens[endIndex].end) {
    replacement += tokens[++endIndex].surface;
  }
  return { endIndex, replacement };
}

/** 接続詞、副詞、補助用法の候補は、漢字開きと表記ゆれの一方からだけ出す。 */
export function checkContextualKanaVariants(
  tokens: readonly Token[],
  { config, documentText: text }: RuleContext,
  code: 'kanji-opening' | 'orthography-variant'
): AdvancedDiagnostic[] {
  const diagnostics: AdvancedDiagnostic[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const candidate = getAdverb(tokens, index) ?? getAuxiliary(tokens, index) ??
      (config.proofreadingOkuriganaMode === 'public-text' ? getPublicInstruction(tokens, index) : undefined);
    if (!candidate) continue;
    const start = tokens[index].start;
    const end = tokens[candidate.endIndex].end;
    const original = text.slice(start, end);
    if (original !== tokens.slice(index, candidate.endIndex + 1).map(token => token.surface).join('')) continue;

    const replacement = candidate.replacement;
    const forms = candidate.alternative ? `「${replacement}」または「${candidate.alternative}」` : `「${replacement}」`;
    diagnostics.push(new AdvancedDiagnostic({
      range: { start: { line: 0, character: start }, end: { line: 0, character: end } },
      message: replacement
        ? candidate.optional
          ? `広報や手続案内では、読みやすさに配慮して「${original}」を${forms}と表記することもできます。`
          : `「${original}」はこの用法では${forms}と仮名で表記することが推奨されます。`
        : `「${original}」が補助動詞か本動詞か確認してください。補助動詞の用法では仮名で表記します。`,
      code,
      ruleName: code,
      severity: replacement && !candidate.optional ? DiagnosticSeverity.Warning : DiagnosticSeverity.Information,
      suggestions: replacement
        ? [replacement, ...(candidate.alternative ? [candidate.alternative] : [])].map(form => `「${form}」に変更する`)
        : []
    }));
    index = candidate.endIndex;
  }
  return diagnostics;
}
