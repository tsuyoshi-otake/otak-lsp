import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { IDIOM_HEADWORDS } from './idiomHeadwords';
import { COMPOUND_ENTRIES } from './idiomCompounds';
import { CaseVariant, caseVariants, fitsIdiomCase } from './idiomCase';
import { indexPredicateRepairs, matchIdiomFragments } from './idiomFragments';
import { createNounFragmentMatcher } from './idiomNounSpelling';
import { indexIdiomReadings, matchIdiomReading, conversionKeys } from './idiomReading';
import { createIdiomMeaningMatcher } from './idiomMeaning';
import { isIchidan } from './idiomVerbForms';
import { contextAround, IDIOM_SLOT_HEADWORDS } from './idiomSlotUsage';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 辞書形と活用形に共通する部分だけを索引に載せ、範囲外の語尾は書き換えない。
// 語尾を無条件の一文字にすると「脚光を浴室で」のように別の名詞まで拾ってしまう。
const NOMINAL_END = /^(?:$|[、。！？，．!?「」『』（）()【】\s]|と|が|で|の|に|は|を|や|も|な|だ|らしい|し|する|すれ|しか|ほど|くらい|ぐらい|みたい|という|って|ばかり|から|まで|よ|ね|か|さえ|こそ|なら)/u;
const ICHIDAN_END = /^(?:る|た|て|な[いくかけ]|ます|まし|ませ|ず|ぬ|れば|よう|られ|させ|たい|たく|ながら|そう|すぎ|過ぎ|続け|始め|かね|、)/u;
// 「書きかねる」「話し合う」のように、連用形に後続する語は全ての行で共通。
function godan(ending: RegExp, stemEnd: string): RegExp {
  return new RegExp('^(?:' + ending.source + '|' + stemEnd + '(?:かね|すぎ|過ぎ|合[わいうえおっ]|始め|続け))', 'u');
}
const GODAN_END: Readonly<Record<string, RegExp>> = {
  う: godan(/う|わ[なずぬれせ]|い[まなたそ続、]|え[ばるたて]|おう|っ[たて]/u, 'い'),
  く: godan(/く|か[なずぬれせ]|き[まなたそ続、]|け[ばるたて]|こう|い[たて]/u, 'き'),
  ぐ: godan(/ぐ|が[なずぬれせ]|ぎ[まなたそ続、]|げ[ばるたて]|ごう|い[だで]/u, 'ぎ'),
  す: godan(/す|さ[なずぬれせ]|し[まなたてそ続、]|せ[ばるたて]|せな[いくかけ]|そう/u, 'し'),
  つ: godan(/つ|た[なずぬれせ]|ち[まなたそ続、]|て[ばるたて]|とう|っ[たて]/u, 'ち'),
  ぶ: godan(/ぶ|ば[なずぬれせ]|び[まなたそ続、]|べ[ばるたて]|ぼう|ん[だで]/u, 'び'),
  む: godan(/む|ま[なずぬれせ]|み[まなたそ続、]|め[ばるたて]|もう|ん[だで]/u, 'み'),
  る: godan(/る|ら[なずぬれせ]|り[まなたそ続、]|れ[ばるたて]|ろう|っ[たて]/u, 'り'),
};
const ADJECTIVE_END = /^(?:い|かっ|く|ければ|さ[はもがをに])/u;
const SURU_END = /^(?:する|すれ|し[てたなまよそず、]|せず|させ|され)/u;
const NEGATIVE_END = /^(?:な(?:い|く|かった|かっ|ければ)|ず|ぬ)/u;
const WORD_CHAR = /[\p{Script=Han}々ァ-ヺー０-９0-9]/u;
const HAN = /\p{Script=Han}/u;
const PARTICLE = /[をがもにのはでとへや]/u;
const MAX_LENGTH = 24;
const COMPOUND_LITERALS = new Map(COMPOUND_ENTRIES.map(entry => [entry.preferred, entry.literal]));

// 形の近い文字と、定型表現で同じ読みになりやすい文字。任意の漢字の置換は行わない。
// 文脈によりどちらの字も成立する短い句は idiomLexicalVariants で扱う。
const SIMILAR = [
  '口ロ', '力カ', '夕タ', '二ニ', '八ハ', '十千', '目日', '木本', '大犬太', '未末', '鳥烏',
  '土士', '己已巳', '白百', '石右', '干千', '待持', '体休', '矢失', '治冶', '抜技',
  '針計', '線泉', '緑縁', '覚党', '情清晴', '積績', '恵惠', '戻涙', '見現', '所折',
  '光行効功幸', '勢精声性生制正', '海回会界', '機期器気', '言原現', '口後', '油由', '心真芯',
  '足速', '色食', '用要', '身新信', '事時字', '対体', '石積席', '進新真', '間関感',
  '運雲', '合号業', '労老', '同動堂', '頭当', '行交向', '代台第', '情状上',
  '先千線', '点天転', '門問', '当等', '皮川河', '目芽', '画我', '薬役',
  '意異以移医', '利理里', '訳役', '時持', '夢無', '水粋', '方放法', '骨滑',
  '名命明', '段団談', '深新真', '合会', '文分', '開解', '料量', '衣意', '源原',
  '躍踊', '疑擬', '悩脳', '眉繭', '胸棟', '返反', '打討撃',
  '髪紙神', '花鼻', '鼓古', '戦線', '塔等', '濾越',
  '範半反班判版', '退体対態待帯', '霊礼令例冷零', '遇隅偶寓',
  '引飲因印院', '論輪', '適敵的滴摘', '尽陣人甚迅神仁', '端短単探担炭', '拾捨', '模摸', '索作策昨',
  '判版', '念年', '蜂鉢', '簾廉', '角画', '泡粟', '鶴蔓', '階回', '誤謝', '易安', '郷業',
  '木気', '門角', '知地', '急磯', '兎途', '件見', '能脳', '元許', '備供', '手図', '灯東',
  '入人', '足促則', '歩帆', '聞門問', '到倒塔', '新心真', '撃劇激', '功工構効', '善全然', '同胴銅',
  'かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ', 'ただ',
  'ちぢ', 'つづ', 'てで', 'とど', 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ',
  'つっ', 'やゃ', 'ゆゅ', 'よょ', 'ずづ', 'じぢ',
];
const NEIGHBOURS = new Map<string, Set<string>>();
for (const group of SIMILAR) {
  for (const char of group) {
    const neighbours = NEIGHBOURS.get(char) ?? new Set<string>();
    for (const other of group) if (other !== char) neighbours.add(other);
    NEIGHBOURS.set(char, neighbours);
  }
}

interface Form {
  phrase: string;
  stem: string;
  ending: RegExp;
  missingParticle?: number;
  caseVariant?: CaseVariant;
  alternateEndings?: readonly RegExp[];
}

function canonical(phrase: string): Form {
  const final = phrase.slice(-1);
  if (phrase.endsWith('来る')) return { phrase, stem: phrase.slice(0, -1), ending: /^(?:る|れ[ばな]|た|て|な[いかくけ]|ます|まし|ませ|ず|ぬ|よう|られ|させ|たい)/u };
  if (/の込んだ$/u.test(phrase)) return { phrase, stem: phrase, ending: /^[一-龠ァ-ヺ]/u };
  if (/の限り$/u.test(phrase)) return { phrase, stem: phrase, ending: /^(?:叫|呼|歌|訴|話|泣|声|走|戦|働|尽|生|頑張|力|打|振)/u };
  if (phrase.endsWith('する')) return { phrase, stem: phrase.slice(0, -2), ending: SURU_END };
  if (/(?:よく|[入い]れず)$/u.test(phrase)) return { phrase, stem: phrase, ending: /^/u };
  if (phrase.endsWith('ない')) return { phrase, stem: phrase.slice(0, -2), ending: NEGATIVE_END };
  let ending = NOMINAL_END;
  if (isIchidan(phrase)) {
    ending = ICHIDAN_END;
  } else if (GODAN_END[final] && !/(?:そう|という|ごとく|よう|曰く)$/u.test(phrase)) {
    ending = GODAN_END[final];
  } else if (/(?:ない|高い|痛い|長い|早い|深い|広い|悪い|重い|軽い|堅い|狭い|強い|弱い|硬い|遠い)$/u.test(phrase)) {
    ending = ADJECTIVE_END;
  }
  return { phrase, stem: ending === NOMINAL_END ? phrase : phrase.slice(0, -1), ending };
}

interface Bucket {
  lengths: Set<number>;
  valid: Form[];
  // 語幹の誤記が重なっても、活用語尾で区別できることがある。
  targets: Map<string, Form | Form[]>;
}

function indexSpellings(headwords: readonly string[]) {
  const forms = new Map<string, Form>();
  for (const phrase of headwords) {
    if (phrase.length < 3 || phrase.length > MAX_LENGTH || !/^[一-龠々ぁ-ゖァ-ヺー]+$/u.test(phrase)) continue;
    forms.set(phrase, canonical(phrase));
  }
  // 「名詞」「名詞＋する」など同じ語幹への修正は一つにまとめ、接続できる語尾を残す。
  // 読みと意味の照合には活用前の見出しが必要なので、元の forms は変更しない。
  const spellings = new Map<string, Form>();
  for (const form of forms.values()) {
    const prior = spellings.get(form.stem);
    if (!prior) spellings.set(form.stem, form);
    else if (prior.ending !== form.ending && !prior.alternateEndings?.includes(form.ending)) {
      const endings = [...(prior.alternateEndings ?? []), prior.ending];
      spellings.set(form.stem, { ...form, phrase: form.stem, alternateEndings: endings });
    }
  }
  const index = new Map<string, Bucket>();
  function add(key: string, form: Form): void {
    // 「筋が通る」と「筋を通す」のように語幹が重なるときも、語尾まで一致した正用だけを優先する。
    if (key.length < (form.missingParticle ? 2 : 3) || (spellings.has(key) && !form.caseVariant) || forms.has(key)) return;
    const start = key.slice(0, 2);
    let bucket = index.get(start);
    if (!bucket) {
      bucket = { lengths: new Set(), targets: new Map(), valid: [] };
      index.set(start, bucket);
    }
    bucket.lengths.add(key.length);
    const previous = bucket.targets.get(key);
    if (Array.isArray(previous)) {
      if (!previous.some(item => item.stem === form.stem)) previous.push(form);
    } else if (previous && previous.stem !== form.stem) {
      bucket.targets.set(key, [previous, form]);
    } else if (previous === undefined) {
      bucket.targets.set(key, form);
    }
  }

  for (const form of spellings.values()) {
    const { stem } = form;
    if (stem.length < 3 || !HAN.test(stem)) continue;
    // 異体の表記は正用の索引に残し、後続の誤字候補は標準表記へまとめる。
    const standard = stem.replace(/摸索$/u, '模索').replace(/怒涛$/u, '怒濤').replace(/^智勇/u, '知勇').replace(/銷沈$/u, '消沈');
    if (stem !== standard && spellings.has(standard)) continue;
    for (const variant of caseVariants(form.phrase, stem)) {
      add(variant.key, { ...form, caseVariant: variant });
    }
    for (const key of conversionKeys(stem, form.phrase)) add(key, form);
    const kanji = stem.replace(/[^一-龠]/gu, '').length;
    // 「悠々」など四字熟語の繰り返し記号は一字に数える。一般の名詞で
    // 脱字を疑う条件は変えず、「茶を入れる」を「茶々を入れる」にしない。
    const compound = /^[一-龠々]{4}$/u.test(stem);
    for (let i = 0; i < stem.length; i++) {
      const left = stem.slice(0, i);
      const char = stem[i];
      const right = stem.slice(i + 1);
      const internal = i > 0 && right.length > 0;
      // 末尾の送り仮名を落とすと「手に入れる」と「手に入る」のように自他が変わる。
      if (internal && !PARTICLE.test(char) && (kanji > 2 || !HAN.test(char))) {
        // 使役の「せ」を除くと別の可能・受け身形になり、畳語の一字や複合動詞の
        // 前項を除いても独立した表現になることがある。「茶を入れる」「目を開く」など。
        const validShorter = (char === 'せ' && right.startsWith('られ')) ||
          (left.endsWith(char) && /^[をがに]/u.test(right)) ||
          (left.endsWith('を') && char === '見' && right.startsWith('開')) || (left + right === '不思議');
        if (!validShorter && (HAN.test(char) || !HAN.test(left.slice(-1)) || !HAN.test(right[0] ?? ''))) add(left + right, form);
      }
      if (internal && (form.ending !== NOMINAL_END || form.alternateEndings) && /^[をが]$/u.test(char)
          && HAN.test(left.slice(-1)) && HAN.test(right[0]) && !PARTICLE.test(right)
          && !/^(?:手に汗を握|耳を貸|手を貸|目を見|足を踏み入)/u.test(stem)) {
        add(left + right, { ...form, missingParticle: i });
      }
      // 仮名から始まる語は、前の語の末尾との重なりを重複とみなさない（もう／うろ覚え）。
      if (!(char === 'の' && right.startsWith('の')) && (i > 0 || HAN.test(char))) add(left + char + char + right, form);
      // 語頭の「名詞＋助詞」を逆転すると、前の句の格助詞と複合動詞をまたいでしまう。
      // 例「安全に心掛ける」の「に心掛け」は「心に掛け」の転置ではない。
      if (right.length && char !== right[0] && !(i === 0 && HAN.test(char) && PARTICLE.test(right[0]))) {
        add(left + right[0] + char + right.slice(1), form);
      }
      if ((stem.length < 5 && !compound) || kanji < 2 || PARTICLE.test(char)) continue;
      for (const other of NEIGHBOURS.get(char) ?? []) {
        if (!PARTICLE.test(other)) add(left + other + right, form);
        // 四字熟語の二字単位の変換。片方の熟語が完全に一致し、もう片方も二字とも
        // 読み・字形の近い場合に絞る。未知語の読みを取得できない場合にも使える。
        if (compound && (i === 0 || i === 2) && HAN.test(other)) {
          for (const next of NEIGHBOURS.get(right[0]) ?? []) {
            if (HAN.test(next)) add(left + other + next + right.slice(1), form);
          }
        }
      }
    }
  }
  for (const form of forms.values()) {
    index.get(form.stem.slice(0, 2))?.valid.push(form);
  }
  return {
    index, readings: indexIdiomReadings(forms.values()), matchMeaning: createIdiomMeaningMatcher(forms.values()),
    predicates: indexPredicateRepairs(forms.keys()),
    nounFragment: createNounFragmentMatcher(forms.keys()),
  };
}

// 名詞と動詞が接した話し言葉や複合名詞を除き、書き言葉で述語と確認できた場合に限る。
function isParticleGap(text: string, start: number, end: number, offset: number, tokens: readonly Token[], index: number): boolean {
  const prefix = text.slice(Math.max(0, start - 12), start);
  const suffix = text.slice(end, end + 10);
  if (/[「『][^」』]*$/u.test(prefix) || /(?:[てた]る|じゃん|よね|ちゃ|だろ|っす|ねえ|なよ|くれよ|[!?！？])/u.test(suffix)) return false;
  if (!/^(?:.{0,2}(?:ます|まし|ませ|ください|おります|いただ|なければ|べき|ことにな|必要が))/u.test(suffix)) return false;
  if (tokens.length === 0) return true;
  const predicate = start + offset;
  while (index < tokens.length && tokens[index].end <= predicate) index++;
  return tokens[index]?.start === predicate && tokens[index].pos === '動詞' && tokens[index].posDetail1 === '自立'
    && tokens[index - 1]?.end === predicate && tokens[index - 1].pos === '名詞';
}

// 「五分の一を超える」の一は独立した数詞。「一線」などに補うと数量が変わる。
// 「責を負う」も名詞が一字で成立し、責任の脱字とは限らない。
function expandsValidNoun(surface: string, stem: string, text: string, start: number): boolean {
  if (stem.length !== surface.length + 1 || stem[0] !== surface[0] || stem.slice(2) !== surface.slice(1)) return false;
  // 「足を見る」「旗を掲げる」では元の名詞だけで対象を指せる。
  // 部位や種類を限定する字は、助詞と動詞の一致だけでは補えない。
  if (/^(?:[足手口目指耳胸背鼻顔旗][元先印裏中筋頭色]|人[目手口影前身])/u.test(stem) && PARTICLE.test(surface[1])) return true;
  // 「一を投じる」は分数・投票先・投資額でも成立する。論じる対象が同じ文にあり、
  // 格助詞などで一の直前が区切られ、数量の根拠がない場合だけ慣用表現を優先する。
  if (/^一石を投[じず]$/u.test(stem)) {
    const before = text.slice(Math.max(0, start - 64), start).split(/[。！？!?「」『』\r\n]/u).pop() ?? '';
    if (/[にがはで、もへ]$/u.test(before) &&
        /議論|論争|論点|論議|論戦|通説|定説|常識|風潮|世間|社会|学界|業界|問題|課題|現状|政策|制度|慣習|改革|提言|論文|疑問|学説|言説|閉塞感/u.test(before) &&
        !/選挙|投票|得票|候補|投資|予算|資金|財産|費用|金額|割合|分の|さいころ|サイコロ|賽|番号|数字|野球|投手/u.test(before)) return false;
  }
  return (/^[〇零一二三四五六七八九十百千万億兆]/u.test(surface) && PARTICLE.test(surface[1]) && HAN.test(stem[1])) ||
    (surface === '責を負' && stem === '責任を負');
}

// 既存の個別ルールを優先する。語の部分訂正と句全体の訂正を同時に出さない。
export function createIdiomSpellingChecker(expressions: readonly string[]) {
  const { index, readings, matchMeaning, predicates, nounFragment } = indexSpellings([...IDIOM_HEADWORDS, ...expressions, ...IDIOM_SLOT_HEADWORDS]);
  return (ctx: ProofreadingRuleContext, previous: readonly ProofreadingDiagnostic[], tokens: readonly Token[] = []): ProofreadingDiagnostic[] => {
    const { text } = ctx;
    const occupied = new Map<number, Set<number>>();
    for (const { range: { start, end } } of previous) {
      const chars = occupied.get(start.line) ?? new Set<number>();
      for (let i = start.character; i < end.character; i++) chars.add(i);
      occupied.set(start.line, chars);
    }
    const diagnostics: ProofreadingDiagnostic[] = [];
    let tokenIndex = 0;
    for (let i = 0; i < text.length - 2; i++) {
      while (tokenIndex < tokens.length && tokens[tokenIndex].end <= i) tokenIndex++;
      if (i > 0 && WORD_CHAR.test(text[i - 1])) {
        // 無助詞でも時間の副詞や集合を表す主語の直後は、独立した句を開始できる。
        const previous = tokens[tokenIndex - 1];
        if (tokens[tokenIndex]?.start !== i || previous?.end !== i ||
            !(previous.isAdverb() || previous.posDetail1 === '副詞可能' || /^(?:一同|全員|一行|皆|皆様)$/u.test(previous.surface))) continue;
      }
      const bucket = index.get(text.slice(i, i + 2));
      const reading = tokens[tokenIndex]?.start === i && HAN.test(text[i])
        ? matchIdiomReading(readings, text, tokens, tokenIndex) : undefined;
      const meaning = matchMeaning(text, i, tokens, tokenIndex);
      const prefix = tokens[tokenIndex];
      const nounIndex = prefix?.pos === '接頭詞' && /^[左右両片]$/u.test(prefix.surface) &&
        tokens[tokenIndex + 1]?.start === prefix.end ? tokenIndex + 1 : tokenIndex;
      const fragment = !meaning && !reading && prefix?.start === i && tokens[nounIndex]?.isNoun()
        ? matchIdiomFragments(text, tokens, nounIndex, predicates) ?? nounFragment(text, tokens, nounIndex) : undefined;
      if (!bucket && !reading && !fragment && !meaning) continue;
      // 正用や正しい活用が出現したら、その内側にある短い誤字候補も採用しない。
      const valid = bucket?.valid.find(({ stem, ending }) => text.startsWith(stem, i)
        && ending.test(text.slice(i + stem.length, i + stem.length + 5)));
      // 短い正用形に続く格や活用が崩れた場合だけ、同じ開始位置の長い見出しも調べる。
      const protectedLength = valid && !meaning?.contextual ? valid.stem.length : 0;
      let target: Form | undefined;
      let end = i;
      let ambiguous = false;
      for (const length of bucket?.lengths ?? []) {
        if (length <= protectedLength || i + length > text.length) continue;
        const choices = bucket?.targets.get(text.slice(i, i + length));
        if (!choices) continue;
        const suffix = text.slice(i + length, i + length + 5);
        for (const candidate of Array.isArray(choices) ? choices : [choices]) {
          if (protectedLength) {
            const variant = candidate.caseVariant;
            if (!variant) continue;
            if (variant.offset < protectedLength) {
              // 「合う／合わせる」など短い自動詞の使役・可能にも見えるときは、
              // 実際の解析が一語の他動詞を返した場合に限って主格を見直す。
              const predicate = tokens[tokenIndex + 2];
              if (!variant.checkObject || variant.marker !== 'が' || !predicate?.isVerb()
                  || predicate.start !== i + variant.offset + 1 ||
                  predicate.baseForm !== candidate.phrase.slice(variant.offset + 1)) continue;
            }
          }
          if (!candidate.ending.test(suffix) && !candidate.alternateEndings?.some(ending => ending.test(suffix))) continue;
          if (candidate.missingParticle && !isParticleGap(text, i, i + length, candidate.missingParticle, tokens, tokenIndex)) continue;
          if (candidate.caseVariant && !fitsIdiomCase(candidate.caseVariant, text, i, tokens, tokenIndex)) continue;
          // 四字熟語とそれを含む句、能動形と受け身形など、適用結果の等しい候補は競合しない。
          if (target && target.stem !== candidate.stem && (candidate.stem === target.stem + text.slice(end, i + length) ||
              target.stem === candidate.stem + text.slice(i + length, end))) continue;
          if (target && target.stem !== candidate.stem) {
            ambiguous = true;
            break;
          }
          // 同じ語幹へ戻す短い脱字候補と長い転置候補が重なったら、
          // 誤った末尾を活用語尾として残さないよう、長い方の範囲を採る。
          if (target && end >= i + length) continue;
          target = candidate;
          end = i + length;
        }
        if (ambiguous) break;
      }
      if (protectedLength && !target) {
        i += protectedLength - 1;
        continue;
      }
      if (reading) {
        if (target && target.stem !== reading.replacement + text.slice(reading.end, end)) continue;
        end = reading.end;
      }
      if (!target && !reading) end = meaning?.end ?? fragment?.end ?? i;
      const suggestion = reading?.replacement ?? target?.stem ?? meaning?.replacement ?? fragment?.replacement;
      if (!suggestion || ambiguous || (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(i, ctx.bracketRanges))) continue;
      // 創作の題や固有の技名では、四字熟語の一字を意図的に変えることがある。
      if (end === i + 4 && /^[一-龠々]{4}$/u.test(suggestion)) {
        const quoted = (text[i - 1] === '「' && text[end] === '」') || (text[i - 1] === '『' && text[end] === '』');
        const context = quoted ? contextAround(text, i - 1, end + 1, 32) : contextAround(text, i, end, 32);
        if (COMPOUND_LITERALS.get(suggestion)?.test(context) ||
            /タイトル|題名|作品名|技名|必殺技|商品名|店名|番組名|言葉遊び|駄洒落|当て字|もじ[っるり]|パロディ/u.test(context)) continue;
      }
      if (target && !reading && expandsValidNoun(text.slice(i, end), target.stem, text, i)) continue;
      const from = !target && fragment ? fragment.start : i;
      // 「会心の」は作品やプレーを自由に修飾できる。一＋助数詞も成立するため、
      // 後続名詞だけを「一撃」に変えるのは、同音の誤変換に限る。
      if (suggestion.endsWith('の一撃') && text.startsWith(suggestion.slice(0, -1), from) &&
          !/^[劇激戟]$/u.test(text.slice(from + suggestion.length - 1, end))) continue;
      const start = ctx.offsetToPosition(from);
      const taken = occupied.get(start.line);
      if (taken) {
        let j = 0;
        while (j < end - from && !taken.has(start.character + j)) j++;
        if (j < end - from) continue;
      }
      diagnostics.push({
        range: { start, end: ctx.offsetToPosition(end) },
        code: 'idiom-usage', severity: DiagnosticSeverity.Information, suggestions: [suggestion],
        message: reading
          ? '同じ読みの語を使う慣用表現の可能性があります。「' + reading.replacement + '」を検討してください。'
          : target ? '慣用表現「' + target.phrase + '」の表記を確認してください。'
            : meaning ? '語の組み合わせを確認してください。慣用表現なら「' + meaning.phrase + '」が使われます。'
            : '格助詞の前後に文字の抜けや重複、順序の誤りがないか確認してください。',
      });
      i = end - 1;
    }
    return diagnostics;
  };
}
