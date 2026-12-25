import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { checkLocalKanaSpelling } from './localKanaSpelling';
import { checkRepeatedTerms } from './repeatedTerm';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 正しい語幹だけを登録し、同じ活用をする語の入力候補をまとめて作る。
// 解析済みの連用形には、未登録語でも直後の文字の二度打ちを検査する。
const ichidan = [
  'あたため', 'あつめ', 'あわせ', 'うけとめ', 'うけいれ', 'うつしかえ', 'うまれ', 'おしえ',
  'おぼえ', 'おさえ', 'おさめ', 'かぞえ', 'かんがえ', 'かたづけ', 'きこえ', 'きめ', 'くらべ',
  'くわえ', 'こたえ', 'こわれ', 'さがしあて', 'ささえ', 'しめ', 'しらべ', 'すすめ', 'そなえ',
  'そろえ', 'たしかめ', 'たすけ', 'たおれ', 'たべ', 'つたえ', 'つづけ', 'つなげ', 'つかまえ',
  'つかれ', 'ととのえ', 'とりかえ', 'ながめ', 'ならべ', 'はじめ', 'ひろげ', 'ふりかえ',
  'まとめ', 'まちがえ', 'みつけ', 'むかえ', 'もとめ', 'やめ', 'よごれ', 'わすれ', 'わけ',
];
const onbin = [
  'あるい', 'うごい', 'おどろい', 'かたむい', 'かわい', 'きづい', 'さばい', 'つづい',
  'とどい', 'はたらい', 'ひらい', 'みがい', 'むすん', 'よろこん', 'すすん', 'たのしん',
  'あつまっ', 'あやまっ', 'おこなっ', 'おわっ', 'かえっ', 'つかっ', 'つくっ', 'ならっ',
  'あがっ', 'おどっ', 'おもっ', 'かざっ', 'かよっ', 'ころがっ', 'さわっ', 'しらせあっ',
  'すわっ', 'とまっ', 'のぼっ', 'はしっ', 'まがっ', 'もどっ', 'わたっ', 'ふい',
];
const vowels = ['あかがさざただなはばぱまやらわ', 'いきぎしじちぢにひびぴみり',
  'うくぐすずつづぬふぶぷむゆる', 'えけげせぜてでねへべぺめれ', 'おこごそぞとどのほぼぽもよろ'];
const variants = new Map<string, string | null>();
function add(variant: string, correct: string) {
  const prior = variants.get(variant);
  variants.set(variant, prior === undefined || prior === correct ? correct : null);
}
for (const stem of [...ichidan, ...onbin]) {
  for (let i = 0; i < stem.length; i++) {
    const left = stem.slice(0, i);
    const right = stem.slice(i + 1);
    const ch = stem[i];
    add(left + ch + ch + right, stem);
    if (i > 0 && stem.length >= 3) {
      add(left + right, stem);
      if (right && ch !== right[0]) add(left + right[0] + ch + right.slice(1), stem);
      const vowel = vowels.find(group => group.includes(ch))?.[0];
      if (right && vowel && vowel !== ch) add(left + ch + vowel + right, stem);
    }
  }
}
for (const stem of [...ichidan, ...onbin]) variants.set(stem, null);
const ichidanSet = new Set(ichidan);
const onbinSet = new Set(onbin);

// 「ひろげ／げた」のように語尾と二度打ちした仮名が一語に分割されることがある。
// 語幹の活用形とその次に来る形で判断し、後続語の品詞や語の長さに依存しない。
function repeatedStem(text: string, stem: Token, next: Token): boolean {
  if (!stem.isVerb() || stem.end !== next.start || stem.surface.length < 2 ||
      !/^(?:連用形|連用タ接続|連用テ接続|未然形)$/u.test(stem.conjugationForm)) return false;
  const letter = stem.surface.slice(-1);
  if (!/^[ぁ-ゖ]$/u.test(letter) || next.surface[0] !== letter || text[stem.end] !== letter ||
      !text.startsWith(stem.surface, stem.start)) return false;

  const tail = text.slice(stem.end + 1, stem.end + 12);
  if (stem.conjugationForm === '連用形' && /^(?:ます|ました|ましょ|ません)/u.test(tail)) return true;
  if (stem.conjugation.startsWith('一段')) {
    // 「慌てていた」「捨ててる」「見られれる」のような継続・可能の解釈も保つ。
    if (letter === 'て' || (letter === 'れ' && tail.startsWith('る'))) return false;
    if (/^(?:ない|なく|なかった|なけれ|れば)/u.test(tail)) return true;
    if (!/^[たてる]/u.test(tail)) return false;
  } else if (stem.conjugation.startsWith('五段') && /接続$/u.test(stem.conjugationForm)) {
    const voiced = /[ぐぶむぬ]$/u.test(stem.baseForm);
    if (!(voiced ? /^[だで]/u : /^[たて]/u).test(tail)) return false;
  } else {
    return false;
  }
  // 後続する名詞などの語頭を語尾と取り違えない。
  return /^(?:$|[。！？!?、，」』\s]|\p{Script=Han}|から|まで|ので|のに|こと|とき|けれど|ため|ばかり|くれ|ください|しま|み[るたて]|い[るたてな]|もら|あげ|お[くい]|[よねがらり])/u.test(tail.slice(1));
}

// 活用の境目で起きる二度打ちは、文法的に不自然な分割と前後の品詞を両方確かめる。
function repeatedKana(tokens: readonly Token[], i: number): string | undefined {
  const previous = tokens[i - 1];
  const next = tokens[i];
  if (previous.end !== next.start || !/^[ぁ-ゖ]{3,}$/u.test(previous.surface)) return;
  const after = tokens[i + 1];
  if (previous.pos === '副詞' && next.pos === '助動詞' && next.surface.length === 1 &&
      previous.surface.endsWith(next.surface) && after?.start === next.end && after.isVerb()) {
    return previous.surface;
  }
  if (previous.baseForm === '*' && previous.surface[0] === previous.surface[1] &&
      previous.surface.length >= 4 && previous.surface[1] !== previous.surface[2] &&
      next.isVerb() && /^(?:直す|始める|続ける|終える|忘れる|過ぎる)$/u.test(next.baseForm) &&
      /[いきぎしちにびみり]$/u.test(previous.surface) && !/^(?:こころ|すすみ|いい)/u.test(previous.surface) &&
      tokens[i - 2]?.end === previous.start && tokens[i - 2].pos === '助詞') {
    return previous.surface.slice(1) + next.surface;
  }
  return undefined;
}

export function checkKanaVerbSpelling(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  const result: ProofreadingDiagnostic[] = [];
  const indices = new Map(tokens.map((t, index) => [t.start, index]));
  const diagnosed = new Set<number>();
  for (let i = 1; i < tokens.length; i++) {
    const end = tokens[i];
    const previous = tokens[i - 1];
    // 「一字の漢字＋その字で始まる辞書語」の二度打ち。人名や地名、接頭辞、畳語は保つ。
    if (previous.end === end.start && /^\p{Script=Han}$/u.test(previous.surface) &&
        end.surface.startsWith(previous.surface) && !end.surface.startsWith(previous.surface.repeat(2)) &&
        /^\p{Script=Han}{2,}$/u.test(end.surface) && end.isNoun() &&
        end.posDetail1 === '一般' && end.baseForm === end.surface && previous.posDetail1 === '一般' &&
        tokens[i - 2]?.pos === '助詞' && tokens[i - 2].end === previous.start &&
        tokens[i + 1]?.pos === '助詞' && tokens[i + 1].start === end.end &&
        !/^[一二三四五六七八九十大中小新旧前後各毎全別同本当現再]$/u.test(previous.surface) &&
        ctx.text.startsWith(previous.surface + end.surface, previous.start) &&
        (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(previous.start, ctx.bracketRanges))) {
      diagnosed.add(previous.start);
      result.push({
        code: 'kana-usage', severity: DiagnosticSeverity.Information,
        message: '名詞の先頭の漢字が重複していないか確認してください。',
        range: { start: ctx.offsetToPosition(previous.start), end: ctx.offsetToPosition(end.end) },
        suggestions: [end.surface]
      });
    }
    if (repeatedStem(ctx.text, previous, end) &&
        (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(previous.start, ctx.bracketRanges))) {
      diagnosed.add(previous.start);
      result.push({
        code: 'kana-usage', severity: DiagnosticSeverity.Information,
        message: '動詞の語尾の仮名が重複していないか確認してください。',
        range: { start: ctx.offsetToPosition(previous.start), end: ctx.offsetToPosition(previous.end + 1) },
        suggestions: [previous.surface]
      });
    }
    // 「ころ／がた」のように過去の「た」が名詞の一部として解析された場合も調べる。
    if (end.isNoun() && /^[ぁ-ゖ]た$/u.test(end.surface) && previous.end === end.start &&
        tokens[i - 2]?.pos === '助詞' && tokens[i - 2].end === previous.start &&
        onbinSet.has(previous.surface + end.surface[0] + 'っ') &&
        (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(previous.start, ctx.bracketRanges))) {
      diagnosed.add(previous.start);
      result.push({
        code: 'kana-usage', severity: DiagnosticSeverity.Information,
        message: '動詞の過去形で「っ」が抜けていないか確認してください。',
        range: { start: ctx.offsetToPosition(previous.start), end: ctx.offsetToPosition(end.end - 1) },
        suggestions: [previous.surface + end.surface[0] + 'っ']
      });
    }
    const single = repeatedKana(tokens, i);
    if (single && (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(previous.start, ctx.bracketRanges))) {
      diagnosed.add(previous.start);
      result.push({
        code: 'kana-usage', severity: DiagnosticSeverity.Information,
        message: '語の先頭か末尾の仮名を重ねて入力していないか確認してください。',
        range: { start: ctx.offsetToPosition(previous.start), end: ctx.offsetToPosition(end.end) },
        suggestions: [single]
      });
    }
    if (!/^(?:て|で|た|だ|たら|たり|る|ます|まし)$/u.test(end.surface)) continue;
    if (previous.end !== end.start || !/^[ぁ-ゖ]+$/u.test(previous.surface)) continue;
    // 辞書で正しい動詞の活用が成立する「押した」「届けた」などは補わない。
    const inflected = previous.isVerb() && /^(?:連用形|連用タ接続|連用テ接続)$/u.test(previous.conjugationForm);
    // 二度打ちした語尾が接尾辞になると後続の「て」が格助詞になることがある。
    if (/^[てで]/u.test(end.surface) && end.posDetail1 !== '接続助詞' &&
        !(end.surface === 'て' && end.pos === '助詞' && previous.posDetail1 === '接尾')) continue;
    if (/^[ただ]/u.test(end.surface) && (end.pos !== '助動詞' || !/^[ただ]$/u.test(end.baseForm))) continue;
    for (let size = 2; size <= 9; size++) {
      const start = end.start - size;
      const j = indices.get(start);
      if (j === undefined) continue;
      if (diagnosed.has(start)) break;
      const first = tokens[j];
      if (inflected && (j !== i - 2 || !first.isVerb() || first.conjugationForm !== '連用形')) continue;
      const before = tokens[j - 1];
      if (before && before.end === start && !['助詞', '記号', '副詞'].includes(before.pos) &&
          !(before.isVerb() && before.conjugationForm === '連用形')) continue;
      const observed = ctx.text.slice(start, end.start);
      if (!/^[ぁ-ゖ]+$/u.test(observed)) continue;
      // 促音を大書した「あつた・あつて」は「集める」の語幹脱落と区別できない。
      if (observed === 'あつ' && /^[てた]/u.test(end.surface)) continue;
      let preferred = variants.get(observed);
      const doubled = j === i - 2 && first.isVerb() && first.conjugation.startsWith('一段') &&
        /^(?:連用形|未然形)$/u.test(first.conjugationForm) && first.surface.length >= 2 &&
        first.surface.endsWith(previous.surface) && previous.surface.length === 1;
      if (doubled) preferred = first.surface;
      if (!preferred) continue;
      const regular = doubled || ichidanSet.has(preferred);
      if (!regular && /^(?:る|ます|まし)$/u.test(end.surface)) continue;
      if (/^[でだ]/u.test(end.surface) !== preferred.endsWith('ん')) continue;
      if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) break;
      diagnosed.add(start);
      result.push({
        code: 'kana-usage', severity: DiagnosticSeverity.Information,
        message: '動詞の仮名に抜けや重複、順序の入れ替わりがないか確認してください。',
        range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(end.start) },
        suggestions: [preferred]
      });
      break;
    }
  }
  // 同じ表記に文書内の根拠と一般辞書の候補がある場合は、前者を優先する。
  for (const issue of checkRepeatedTerms(ctx, diagnosed)) result.push(issue);
  for (const issue of checkLocalKanaSpelling(ctx, tokens, diagnosed)) result.push(issue);
  return result;
}
