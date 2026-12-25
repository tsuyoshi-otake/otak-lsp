import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { verbContinuative } from '../../grammar/rules/honorificInflection';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 活用の誤りで辞書の区切りが変わる場合にも、形容詞の原形と短い接続部を照合する。
interface Correction {
  original: string;
  replacement: string;
  reason: string;
  ambiguous?: boolean;
}

const ADJECTIVE_STEM = '形容詞は、後ろに続く語に合わせて語尾の「い」を活用させます。';
const NA_ADJECTIVE = '形容動詞の語幹に続く「な」「に」「だ」などの使い分けを確認してください。';
const CONNECTIVE = '前後の語のつながりと活用を確認してください。';
const POLITE = '丁寧な表現の語尾に脱字や余分な文字がないか確認してください。';

function adjective(token: Token, next: Token, text: string): Correction | undefined {
  if (token.baseForm === '強いる' && token.surface === '強い' && text.startsWith('かった', next.start)) {
    return { original: '強いかった', replacement: '強かった', reason: ADJECTIVE_STEM };
  }
  if (token.pos === '形容詞' && token.baseForm.endsWith('い')) {
    const stem = token.baseForm.slice(0, -1);
    const tail = text.slice(token.start + stem.length, token.start + stem.length + 7);
    if (stem.length > 0 && text.startsWith(stem, token.start)) {
      const fix = (before: string, after: string): Correction => ({
        original: stem + before, replacement: stem + after, reason: ADJECTIVE_STEM
      });
      if (/^[いく]かった/u.test(tail)) return token.baseForm === 'いい'
        ? { original: 'いいかった', replacement: 'よかった', reason: ADJECTIVE_STEM } : fix(tail.slice(0, 4), 'かった');
      if (/^いく(?=な[いくかっ]|[一-龯、，]|な[るっり]|[しす]ま)/u.test(tail)) return fix('いく', 'く');
      if (/^いけ?れば/u.test(tail)) return fix(tail.startsWith('いれ') ? 'いれば' : 'いければ', 'ければ');
      if (token.surface === stem + 'く' && next.surface === 'そう' && next.posDetail1 === '接尾') {
        return fix('くそう', (token.baseForm === 'ない' || token.baseForm === 'よい' ? 'さ' : '') + 'そう');
      }
      if (tail.startsWith('かったくて')) return fix('かったくて', 'くて');
      if (/^くい[一-龯]/u.test(tail)) return fix('くい', 'い');
      if (/^い?だ(?:[。！？!?]|$)/u.test(tail)) return fix(tail.startsWith('だ') ? 'だ' : 'いだ', 'い');
      if (stem.endsWith('し') && /^な[一-龯]/u.test(tail) && next.surface === 'な') {
        return fix('な', 'い');
      }
    }
  }
  if (token.posDetail1 !== '形容動詞語幹') return undefined;
  const stem = token.surface;
  const fix = (original: string, replacement: string): Correction => ({
    original: stem + original, replacement: stem + replacement, reason: NA_ADJECTIVE
  });
  if (next.surface === 'い' && /[一-龯]/u.test(text.charAt(next.end))) return fix('い', 'な');
  if (next.surface === 'かっ' && text.startsWith('た', next.end)) return fix('かった', 'だった');
  if (next.surface === 'けれ' && text.startsWith('ば', next.end)) return fix('ければ', 'ならば');
  if (next.surface === 'く' && /^[一-龯、，]|^な[るっり]|^し[てま]/u.test(text.slice(next.end, next.end + 2))) return fix('く', 'に');
  return undefined;
}

function auxiliary(token: Token, next: Token, text: string): Correction | undefined {
  const surface = token.surface;
  if (token.posDetail1 === 'サ変接続' && /^ししま[すしせ]/u.test(text.slice(next.start, next.start + 4))) {
    return { original: surface + 'しし', replacement: surface + 'し', reason: POLITE };
  }
  if (token.pos === '助動詞' && surface === 'ませ' && /^んが。/u.test(text.slice(next.start, next.start + 3)) &&
      /(?:てみ|一緒に[^、。]{0,10})$/u.test(text.slice(Math.max(0, token.start - 16), token.start))) {
    return { original: 'ませんが', replacement: 'ませんか', reason: POLITE, ambiguous: true };
  }
  if (token.pos === '助動詞' && surface === 'たら' && /^[たに][、一-龯]/u.test(text.slice(next.start, next.start + 2))) {
    return { original: surface + next.surface[0], replacement: surface, reason: CONNECTIVE, ambiguous: true };
  }
  if (token.isVerb() && surface.endsWith('ん') && next.baseForm === 'いる' &&
      token.conjugation.startsWith('五段') && /[ぶむぬ]$/u.test(token.baseForm)) {
    return { original: surface + next.surface, replacement: surface + 'で' + next.surface, reason: CONNECTIVE };
  }
  if (surface === 'た' && token.pos === '助動詞' && next.surface === 'の' &&
      /^(?:後|あと)(?:で|に|から|、)/u.test(text.slice(next.end, next.end + 4))) {
    return { original: 'たの', replacement: 'た', reason: CONNECTIVE };
  }
  if (surface === 'ない' && token.baseForm === 'ない' && next.surface === 'だっ' && text.startsWith('た', next.end)) {
    return { original: 'ないだった', replacement: 'なかった', reason: CONNECTIVE };
  }
  if (surface === 'たい' && token.pos === '助動詞' && next.surface === 'ば') {
    return { original: 'たいば', replacement: 'たければ', reason: CONNECTIVE };
  }
  if ((surface === 'れば' || surface === 'ば') && next.surface === 'ば') {
    // 「ばば」「ばば抜き」のように名詞の一部になっている場合を除く。
    if (next.pos === '助詞') return { original: surface + 'ば', replacement: surface, reason: CONNECTIVE };
  }
  if (token.pos === '名詞' && next.surface === '関する' && next.isVerb()) {
    return { original: surface + next.surface, replacement: surface + 'に関する', reason: CONNECTIVE };
  }
  if (token.isVerb() && surface === token.baseForm) {
    // 「来るそうなので」など、伝聞の「そうだ」に続く説明とは区別する。
    if (next.surface === 'そう' && /^な[一-龯]/u.test(text.slice(next.end, next.end + 2))) {
      const stem = verbContinuative(token);
      if (stem) return { original: surface + 'そう', replacement: stem + 'そう', reason: '様子を表す「そうな」は動詞の連用形に続けます。' };
    }
    if (next.surface === 'する' && token.conjugation.startsWith('一段') && !text.startsWith('すると', next.start)) {
      return { original: surface + 'する', replacement: surface, reason: CONNECTIVE };
    }
    if (next.surface === 'と' && text.startsWith('なら', next.end) && !/^なら(?:[なれずぬば]|ん)/u.test(text.slice(next.end, next.end + 3))) {
      return { original: surface + 'となら', replacement: surface + 'なら', reason: CONNECTIVE, ambiguous: true };
    }
  }
  return undefined;
}

// 誤入力の影響で分割自体が変わる短い活用語尾。語幹の内容や周囲の固有名詞には依存しない。
const ENDINGS: readonly [RegExp, string, string][] = [
  [/ないかった/gu, 'なかった', ADJECTIVE_STEM],
  [/れるれる/gu, 'れる', CONNECTIVE],
  [/ればた(?=[一-龯])/gu, 'たら', CONNECTIVE],
  [/問り(?=かけ|掛け|合わせ|直す)/gu, '問い', CONNECTIVE],
  [/らられる/gu, 'られる', CONNECTIVE],
  [/らり(?=ま(?:す|せ|し))/gu, 'られ', CONNECTIVE],
  [/ようになりた(?=[。！？!?]|$)/gu, 'ようになった', CONNECTIVE],
  [/してますす(?=[。！？!?]|$)/gu, 'しています', POLITE],
  [/ますます(?=[。！？!?]|$)/gu, 'ます', POLITE],
  [/ませんん(?=[。！？!?]|$)/gu, 'ません', POLITE],
  [/(?<!して)ますす(?=[。！？!?]|$)/gu, 'ます', POLITE],
  [/ますです(?=[。！？!?]|$)/gu, 'ます', POLITE],
  [/まし(?:また|ますた)(?=[。！？!?]|$)/gu, 'ました', POLITE],
  [/いますた(?=[。！？!?]|$)/gu, 'います', POLITE],
  [/(?<!い)ますた(?=[。！？!?]|$)/gu, 'ました', POLITE],
  [/([いた])ですた(?=[。！？!?]|$)/gu, '$1です', POLITE],
  [/(?<![いた])ですた(?=[。！？!?]|$)/gu, 'でした', POLITE],
  [/(楽しみ|残念|安心|予定)でず(?=[。！？!?]|$)/gu, '$1です', POLITE],
  [/できまる(?=[。！？!?]|$)/gu, 'できます', POLITE],
  [/ありますせん/gu, 'ありません', POLITE],
  [/いたしす(?=[。！？!?]|$)/gu, 'いたします', POLITE],
  [/くだいさい(?=[。！？!?、]|$)/gu, 'ください', POLITE],
  [/([てでしりせ])くだい(?=[。！？!?、]|$)/gu, '$1ください', POLITE],
  [/(ご[一-龯]{2,4})ち(?=ください)/gu, '$1', POLITE],
  [/初めてても/gu, '初めてでも', CONNECTIVE],
  [/お知らせしまいま(?=[すしせ])/gu, 'お知らせしま', POLITE],
  [/ましう(?=[。！？!?]|$)/gu, 'ましょう', POLITE],
  [/なりまた(?=[。！？!?]|$)/gu, 'なりました', POLITE],
  [/ましたた(?=[。！？!?]|$)/gu, 'ました', POLITE],
  [/もの(?:とすます|とするる|ととする|るとする|する)(?=[。！？!?]|$)/gu, 'ものとする', CONNECTIVE],
  [/ものとす(?=。)/gu, 'ものとする', '古い文体の「ものとす」を用いる意図がなければ、現代の表記を確認してください。'],
  [/に係係る/gu, 'に係る', CONNECTIVE],
  [/に基きづ/gu, 'に基づき', CONNECTIVE],
  [/すすこと/gu, 'すること', CONNECTIVE],
  [/までまに/gu, 'までに', CONNECTIVE],
  [/に関するる/gu, 'に関する', CONNECTIVE],
  [/とききは/gu, 'ときは', CONNECTIVE],
  [/のううち/gu, 'のうち', CONNECTIVE],
  [/なくてては/gu, 'なくては', CONNECTIVE],
  [/のとおとり/gu, 'のとおり', CONNECTIVE],
  [/ことととする/gu, 'こととする', CONNECTIVE],
  [/ことがでるき/gu, 'ことができる', CONNECTIVE],
  [/できるる/gu, 'できる', CONNECTIVE],
  [/としてとする/gu, 'とする', CONNECTIVE],
  [/定めるもとする/gu, '定めるものとする', CONNECTIVE],
  [/(便利|不便|安全|静か|きれい|綺麗|丁寧|穏やか|自由|簡単|慎重|親切|大切|正確|迅速)く(?=[一-龯]|な[るっり]|し[てま])/gu, '$1に', NA_ADJECTIVE],
  [/(高|安|良|深|遅|速|早|低|広|狭|短|長|薄|軽|強|弱)いく(?=な[いくるっり]|[一-龯])/gu, '$1く', ADJECTIVE_STEM],
];

export function checkPredicateEndings(ctx: ProofreadingRuleContext, tokens: readonly Token[], previous: readonly ProofreadingDiagnostic[]): ProofreadingDiagnostic[] {
  const result: ProofreadingDiagnostic[] = [];
  const used = new Set(previous.map(d => d.range.start.line + '/' + d.range.start.character));
  const emit = (offset: number, change: Correction) => {
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(offset, ctx.bracketRanges)) return;
    const start = ctx.offsetToPosition(offset);
    const key = start.line + '/' + start.character;
    if (used.has(key)) return;
    used.add(key);
    result.push({
      code: 'kana-usage', range: { start, end: ctx.offsetToPosition(offset + change.original.length) },
      severity: change.ambiguous ? DiagnosticSeverity.Information : DiagnosticSeverity.Warning,
      suggestions: [change.replacement], message: change.reason,
    });
  };
  for (let i = 0; i + 1 < tokens.length; i++) {
    const token = tokens[i], next = tokens[i + 1];
    if (token.end !== next.start) continue;
    const change = adjective(token, next, ctx.text) ?? auxiliary(token, next, ctx.text);
    if (change) emit(token.start, change);
  }
  for (const [pattern, to, reason] of ENDINGS) {
    for (const match of ctx.text.matchAll(pattern)) {
      const original = match[0];
      const replacement = to.replace('$1', match[1] ?? '');
      emit(match.index!, { original, replacement, reason, ambiguous: original === 'ものとす' });
    }
  }
  return result;
}
