import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { verbContinuative } from '../../grammar/rules/honorificInflection';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';
import { checkPredicateEndings } from './predicateEndings';

interface Inflection {
  stem: string;
  irrealis: string;
  continuative: string;
  onbin: string;
  voiced: boolean;
  potential?: string;
}

const GODAN: Readonly<Record<string, readonly [string, string, string, string, boolean]>> = {
  う: ['わ', 'い', 'っ', 'え', false],
  く: ['か', 'き', 'い', 'け', false],
  ぐ: ['が', 'ぎ', 'い', 'げ', true],
  す: ['さ', 'し', 'し', 'せ', false],
  つ: ['た', 'ち', 'っ', 'て', false],
  ぬ: ['な', 'に', 'ん', 'ね', true],
  ぶ: ['ば', 'び', 'ん', 'べ', true],
  む: ['ま', 'み', 'ん', 'め', true],
  る: ['ら', 'り', 'っ', 'れ', false],
};

const CONCRETE_POTENTIAL_VERBS = new Set(['買う', '売る', '払う', '使う', '運ぶ', '拾う', '選ぶ', '書く']);
const MISREAD_KA_VERBS = new Set(['乾', '渇', '沸', '湧', '咲', '歩', '開']);
// 一段動詞の語幹と区別できる可能動詞のみ、五段の未然形に戻す。「離れる」「見える」は対象外。
const POTENTIAL_STEMS = /^(?:[作造創取送売守削彫切貼塗撮飾掘]れ|縫い取れ|打ち切れ|[運選呼結学]べ|[使買拾払洗]え|[書描磨築]け|[読盗編包頼]め)$/u;
const IRREALIS_FROM_POTENTIAL: Readonly<Record<string, string>> = { れ: 'ら', べ: 'ば', え: 'わ', け: 'か', め: 'ま' };
const PAST = /^(?:た|たり|たら|だ|だり|だら)$/u;
const MODERN_END = /^[。！？!?、，]$/u;

// 語幹を名詞などに切り離し、語尾を別の動詞（「くれ」「すれ」等）と解析する場合。
// 任意の名詞を許すと「申請すれば」「お話すれば」も仮定形の誤りになってしまう。
const SPLIT_GODAN_STEMS: Readonly<Record<string, RegExp>> = {
  く: /^[歩焼解聞書働咲磨続描動開届置築招引吹巻]$/u,
  ぐ: /^[泳急防継嗅稼注漕騒脱]$/u,
  ぶ: /^[運並遊選学呼飛喜結転]$/u,
  う: /^[洗歌買使払拾習笑思迷通会追救]$/u,
  つ: /^[待持立打勝育放保]$/u,
  る: /^[切走帰作取売送乗入守登終踊]$/u,
  む: /^[読飲休頼進悩積住編踏包噛]$/u,
  す: /^(?:[話探貸渡戻流残返消押指直出]|落と|動か|起こ|過ご|生か|試|見直)$/u
};

interface Change {
  from?: Token;
  to: Token;
  suggestions: string[];
  message: string;
  severity?: DiagnosticSeverity;
}

function inflect(verb: Token): Inflection | undefined {
  const base = verb.baseForm;
  const stem = base.slice(0, -1);
  if (verb.conjugation.startsWith('一段') && base.endsWith('る')) {
    return { stem, irrealis: '', continuative: '', onbin: '', voiced: false };
  }
  const endings = GODAN[base.slice(-1)];
  if (!verb.conjugation.startsWith('五段') || !endings) {
    return undefined;
  }
  const [irrealis, continuative, onbin, potential, voiced] = endings;
  const irregularOnbin = /(?:[行往逝]く|いく|ゆく)$/u.test(base) && base.endsWith('く');
  return { stem, irrealis, continuative, onbin: irregularOnbin ? 'っ' : onbin, potential, voiced };
}

function isPast(token?: Token): boolean {
  return token?.pos === '助動詞' && PAST.test(token.surface) &&
    (token.baseForm === 'た' || (token.baseForm === 'だ' && token.conjugation === '特殊・タ'));
}

function isTe(token?: Token): boolean {
  return token?.posDetail1 === '接続助詞' && (token.surface === 'て' || token.surface === 'で');
}

function hasExpectedVoice(ending: Token, inflection: Inflection): boolean {
  return inflection.voiced === (ending.surface.startsWith('だ') || ending.surface === 'で');
}

function isRequestEnding(token?: Token): boolean {
  return token?.pos === '動詞' && /^(?:くだ|下)さい$/u.test(token.surface);
}

function checkRequestConjugation(verb: Token, next: Token, after?: Token, previous?: Token): Change | undefined {
  if (isRequestEnding(after) && previous?.pos === '接頭詞' && /^(?:お|ご|御)$/u.test(previous.surface) &&
      verb.conjugation.startsWith('五段') && verb.conjugationForm === '体言接続特殊２' &&
      verb.surface === verb.baseForm.slice(0, -1) && /^[くけげきぎりれろわえしせこちびみにんっ]$/u.test(next.surface)) {
    const continuative = verbContinuative(verb);
    if (continuative?.startsWith(verb.surface) && continuative !== verb.surface + next.surface) {
      return { from: next, to: next, suggestions: [continuative.slice(verb.surface.length)], message: '「お～ください」で依頼するときは、動詞を連用形にします。' };
    }
  }

  // 「かえれる」「数えれる」のように、一段動詞の可能形として読める語に依頼が直接続く場合。
  if (isRequestEnding(after) && previous?.surface === 'を' && previous.pos === '助詞' &&
      verb.conjugation.startsWith('一段') && verb.conjugationForm === '未然形' &&
      next.posDetail1 === '接尾' && next.baseForm === 'れる' && next.surface === 'れ') {
    return {
      from: next, to: next, suggestions: ['て'], severity: DiagnosticSeverity.Information,
      message: '動作を依頼する場合は「てください」を使います。',
    };
  }
  if (isRequestEnding(next) && previous?.surface === 'を' && previous.pos === '助詞' &&
      verb.conjugation.startsWith('一段') && verb.posDetail1 === '自立' && verb.conjugationForm === '連用形' &&
      verb.baseForm === verb.surface + 'る' && /(?:え|見|み|食べ|たべ)れ$/u.test(verb.surface)) {
    return {
      to: verb, suggestions: [verb.surface.slice(0, -1) + 'て'], severity: DiagnosticSeverity.Information,
      message: '可能かどうかを尋ねる意味でなく動作を依頼する場合は、動詞の「て形」に「ください」を続けます。',
    };
  }
  return undefined;
}

function checkBoundAuxiliaries(verb: Token, form: Inflection, next: Token, after?: Token, last?: Token): Change | undefined {
  const { stem, irrealis, continuative, potential } = form;
  const suffix = next.posDetail1 === '接尾';
  const dictionaryForm = verb.surface === verb.baseForm;

  if (suffix && verb.surface === stem + irrealis) {
    // 活用している末尾はそのまま保ち、重なった助動詞だけを取り除く。
    if (after?.posDetail1 === '接尾' && next.baseForm === 'れる' && after.baseForm === 'られる') {
      return { from: next, to: after, suggestions: [after.surface.slice(potential ? 1 : 0)],
        message: '受身・可能の「れる」「られる」が重複しています。' };
    }
    if (potential && after?.posDetail1 === '接尾' && next.baseForm === 'せる' && after.baseForm === 'させる') {
      return { from: next, to: after, suggestions: [after.surface.slice(1)], severity: DiagnosticSeverity.Information,
        message: '一人に動作をさせる意味なら、使役の助動詞は一つで表せます。' };
    }
    if (potential && next.baseForm === 'られる' && verb.baseForm !== '来る') {
      return { from: next, to: next, suggestions: [next.surface.slice(1)],
        message: '五段動詞の未然形には「れる」を続けます。' };
    }
    if (!potential && verb.posDetail1 === '自立' && next.baseForm === 'せる') {
      return { from: next, to: next, suggestions: ['さ' + next.surface],
        message: '一段動詞の使役には「させる」を使います。' };
    }
  }
  if (potential && verb.surface === stem + irrealis && next.surface === 'く' && isTe(after)) {
    return { from: next, to: next, suggestions: ['なく'], message: '動詞の否定を「て」でつなぐ場合は「なくて」と書きます。' };
  }
  if (potential && verb.surface === stem + continuative && next.surface === 'よう' &&
      (after && /^[。！？!?]$/u.test(after.surface) ||
       (after?.surface === 'と' && last && /^(?:思う|する|考える|決める)$/u.test(last.baseForm))) &&
      verb.posDetail1 === '自立' && !verb.conjugation.includes('特殊')) {
    const volition = 'おこごそとのぼもろ'['うくぐすつぬぶむる'.indexOf(verb.baseForm.slice(-1))];
    return { to: next, suggestions: [stem + volition + 'う'], severity: DiagnosticSeverity.Information,
      message: '意向を表す五段動詞の場合は、語尾をオ段にして「う」を続けます。' };
  }
  if (potential && dictionaryForm && next.surface === 'ら' && after?.baseForm === 'ない') {
    return { to: next, suggestions: [stem + irrealis], message: '否定の「ない」は動詞の未然形に続けます。' };
  }
  if (potential && verb.surface === stem + continuative && next.surface === 'る' && next.baseForm === 'り') {
    return { to: next, suggestions: [verb.baseForm], message: '後ろの名詞を修飾する場合は動詞の辞書形を使います。' };
  }
  if (potential && suffix && next.baseForm === 'れる' && dictionaryForm) {
    return { to: next, suggestions: [stem + irrealis + next.surface], message: '受身の「れる」は五段動詞の未然形に続けます。' };
  }
  if (potential && suffix && next.baseForm === 'せる') {
    const causative = stem + irrealis + next.surface;
    if (dictionaryForm) {
      return {
        to: next, suggestions: [stem + potential + next.surface.slice(1), causative], severity: DiagnosticSeverity.Information,
        message: 'できることを述べるなら可能動詞を、誰かにさせることを述べるなら使役形を使います。',
      };
    }
    if (verb.surface === stem + continuative) {
      return { to: next, suggestions: [causative], message: '使役の「せる」は五段動詞の未然形に続けます。' };
    }
  }
  if (potential && suffix && next.baseForm === 'られる' && dictionaryForm) {
    return {
      to: next, suggestions: [stem + potential + next.surface.slice(2), stem + irrealis + next.surface.slice(1)],
      severity: DiagnosticSeverity.Information,
      message: '五段動詞では、できることを表す可能動詞と、受けた動作を述べる受身形を使い分けます。',
    };
  }
  if (potential && verb.conjugationForm === '未然ウ接続') {
    if (next.baseForm === 'ます') {
      return { to: verb, suggestions: [stem + continuative], message: '丁寧さを表す「ます」は動詞の連用形に続けます。' };
    }
    if (suffix && next.baseForm === 'れる' && next.surface === 'れ' && after?.baseForm === 'ない') {
      // 知覚の「聞こえる」は意志の「聞く」と別に活用する。
      if (/[聞聴]く$/u.test(verb.baseForm) && verb.surface.endsWith('こ')) {
        return { to: next, suggestions: [verb.surface + 'え'], message: '音が耳に入ることを述べる場合は「聞こえる」の形を使います。' };
      }
      return {
        to: next, suggestions: [stem + potential, stem + irrealis + next.surface], severity: DiagnosticSeverity.Information,
        message: 'できることを述べるなら可能動詞を、受けた動作を述べるなら受身形を使います。',
      };
    }
  }
  if (!potential && verb.surface === stem && next.surface === 'ら' && after?.surface === 'り' && after.baseForm === 'り' &&
      last?.baseForm === 'ます') {
    return { from: next, to: after, suggestions: ['られ'], message: '可能・受身の「られる」に「ます」を続ける場合は「られ」を使います。' };
  }
  if (!potential && verb.conjugationForm.startsWith('命令') && next.baseForm === 'ます') {
    return { to: verb, suggestions: [stem], message: '丁寧さを表す「ます」を続ける場合は命令形を連用形にします。' };
  }
  if (verb.surface === stem + irrealis) {
    if (next.surface === 'な' && after?.surface === 'ず' && after.baseForm === 'ぬ') {
      return { from: next, to: after, suggestions: ['ず'], message: '否定の「ず」は動詞の未然形に直接続けます。' };
    }
    if (next.surface === 'な' && next.baseForm === 'ない' && after?.surface === 'なかっ' && after.baseForm === 'ない' && isPast(last)) {
      return { from: next, to: after, suggestions: ['なかっ'], message: '否定を表す「な」が重複しています。' };
    }
    if (next.surface === 'ざれ' && next.baseForm === 'ぬ' && after?.surface === 'を' && last?.baseForm === '得る') {
      return { from: next, to: next, suggestions: ['ざる'], message: '避けられないことを表す「ざるを得ない」では「ざる」を使います。' };
    }
  }
  return undefined;
}

function checkModernConjugation(verb: Token, next: Token, after?: Token, last?: Token, previous?: Token): Change | undefined {
  // IPA辞書では、誤った「来らない」に五段活用の「来る」が付くことがある。
  if (verb.baseForm === '来る' && verb.surface === '来ら' && next.baseForm === 'ない') {
    return { to: verb, suggestions: ['来'], message: '「来る」を否定する場合は「来ない」と書きます。' };
  }
  if (verb.surface === verb.baseForm && verb.conjugation.startsWith('サ変') && verb.surface.endsWith('する') &&
      next.pos === '助動詞' && /^(?:ます|ない)$/u.test(next.baseForm)) {
    return { to: verb, suggestions: [verb.surface.slice(0, -2) + 'し'],
      message: '「する」に「ない」「ます」を続ける場合は「し」に活用させます。' };
  }
  if (next.surface === 'ない' && after?.surface === 'ず' && after.baseForm === 'ぬ' && verb.conjugationForm.startsWith('未然')) {
    const prefix = verb.baseForm === 'する' ? 'せ' : verb.surface;
    return { to: after, suggestions: [prefix + 'ず'], message: '否定の「ない」と「ず」を重ねず、未然形に「ず」を続けます。' };
  }
  if (verb.surface === verb.baseForm && next.surface === 'ば' && next.posDetail1 === '接続助詞') {
    const form = inflect(verb);
    const conditional = form ? form.stem + (form.potential ?? 'れ') :
      /^(?:サ変|カ変)/u.test(verb.conjugation) && verb.baseForm.endsWith('る') ? verb.baseForm.slice(0, -1) + 'れ' : undefined;
    if (conditional) return { to: verb, suggestions: [conditional], message: '条件を表す「ば」は動詞の仮定形に続けます。' };
  }
  if (next.surface === 'なく' && next.baseForm === 'ない' && after?.surface === 'て' && last?.baseForm === 'くださる') {
    return { from: next, to: after, suggestions: ['ないで'], message: 'しないように依頼するときは「ないでください」を使います。' };
  }

  const form = inflect(verb);
  if (!form) {
    return undefined;
  }
  const { stem, continuative, irrealis, onbin, potential } = form;
  const writtenPastStem = stem + onbin;
  if (verb.baseForm.endsWith('う') && verb.conjugationForm === '未然形' && verb.surface === stem + irrealis &&
      (next.surface === 'た' && isPast(next) || next.surface === 'て' && isTe(next))) {
    return { to: verb, suggestions: [writtenPastStem], message: 'ワ行五段動詞は「た」「て」の前で促音便になります。' };
  }
  // 「遊びたさ」「読みたそうな」の願望の「た」が、過去の「た」と解析される場合がある。
  // 連用形と接尾語の組で判別し、撥音便の「読んた」や過去の伝聞とは区別する。
  if (verb.surface === stem + continuative && next.surface === 'た' &&
      ((after?.surface === 'さ' && after.posDetail1 === '接尾') ||
       (after?.surface === 'そう' && (after.posDetail1 === '接尾' ||
         last?.surface === 'な' || last?.surface === 'に')))) return;
  // 「待た」「育た」は未然形そのものと同じ表層になる。「ない」「ず」「せる」などが
  // 続く未然形は保ち、過去形の終止・引用・連体と判別できる場合だけ促音を補う。
  if (verb.baseForm.endsWith('つ') && onbin === 'っ' && verb.conjugationForm === '未然形' &&
      verb.surface === stem + 'た' && /\p{Script=Han}/u.test(stem) &&
      (MODERN_END.test(next.surface) || /^(?:らしい|そう|と|こと|の|から|けれど|ので|のに|時|とき)$/u.test(next.surface))) {
    return { to: verb, suggestions: [writtenPastStem + 'た'], message: 'タ行五段動詞の過去形では「た」の前に促音「っ」が入ります。' };
  }
  // 一段動詞の連用形に余計な促音が付くと、一字だけの非自立動詞に分割される。
  if (verb.conjugation.startsWith('一段') && verb.conjugationForm === '連用形' && verb.surface === stem &&
      /\p{Script=Han}/u.test(stem)) {
    // 口語の引用「って言う」は残す。次の動作が受身のときに限る。
    if (next.surface === 'って' && after?.isVerb() && after.conjugationForm === '未然形' &&
        last?.isVerb() && /^(?:れる|られる)$/u.test(last.baseForm) && !/^(?:言う|聞く|呼ぶ|書く|読む|尋ねる|聞かせる)$/u.test(after.baseForm)) {
      return { from: next, to: next, suggestions: ['て'], message: '一段動詞の連用形に「て」を続ける場合、促音は入りません。' };
    }
    if (next.surface === 'っ' && next.posDetail1 === '非自立' &&
        after && (isPast(after) || isTe(after)) && /^[たて]/u.test(after.surface)) {
      return { from: next, to: after, suggestions: [after.surface], message: '一段動詞の連用形には「た」「て」を直接つなげます。' };
    }
    if (next.baseForm === 'ったらしい' && next.posDetail1 === '接尾') {
      return { from: next, to: next, suggestions: [next.surface.slice(1)], message: '過去の推定を表す場合は、一段動詞の後に「たらしい」を続けます。' };
    }
  }
  // 「起／きっ／た」など。「読みきった」「食べきった」は前の動詞が連用形なので対象外。
  if (verb.conjugationForm === '体言接続特殊２' && /^(?:起|生|飽|尽)$/u.test(verb.surface) &&
      next.surface === 'きっ' && next.baseForm === 'きる' && next.posDetail1 === '非自立' &&
      after && (isPast(after) || isTe(after)) && /^[たて]/u.test(after.surface)) {
    return { from: next, to: next, suggestions: ['き'], message: '「きる」で終わる一段動詞の過去形や「て形」に促音は付きません。' };
  }
  // 促音便をイ音便に取り違えると「走／い／た」のように「いる」の連用形で解析される。
  // 語幹の直後だけを対象にして、実際に動作が継続している「走っていた」と区別する。
  if (onbin === 'っ' && verb.conjugationForm === '体言接続特殊２' && verb.surface === stem &&
      /\p{Script=Han}/u.test(stem) && next.surface === 'い' && next.baseForm === 'いる' &&
      after && (isPast(after) || isTe(after))) {
    return { from: next, to: next, suggestions: ['っ'], message: 'この動詞の過去形や「て形」には促音「っ」を使います。' };
  }
  // 「研く（みがく）」と「研ぐ（とぐ）」の両方が辞書にあり、「研いだ」も正しい。
  if (verb.baseForm === '研く' && verb.surface === '研い' && (next.surface === 'だ' || next.surface === 'で')) return undefined;
  if (!potential && verb.surface === stem && next.surface === 'ろうと' && next.isNoun()) {
    return { to: next, suggestions: [stem + 'ようと'], message: '一段動詞で意向を示す場合は「ようと」を続けます。' };
  }
  // 辞書が「～りたらしい」の「た」を願望の「たい」の語幹と解析する場合がある。
  if (potential && verb.surface === stem + continuative && writtenPastStem !== verb.surface &&
      next.baseForm === 'たい' && next.surface === 'た' && after?.baseForm === 'らしい') {
    return { to: next, suggestions: [writtenPastStem + (form.voiced ? 'だ' : 'た')],
      message: '過去についての推量を表す場合は、動詞の過去形に「らしい」を続けます。' };
  }
  if (!potential && verb.surface === stem + 'ろ' && next.surface === 'う' && next.pos === '助動詞') {
    return { to: verb, suggestions: [stem + 'よ'], message: '一段動詞で意向を表す場合は語幹に「よう」を続けます。' };
  }
  if (!potential && verb.surface === stem && next.surface === 'ら' && after && /^(?:ない|ず|なかっ|なく)$/u.test(after.surface)) {
    return { to: next, suggestions: [stem, stem + 'られ'], severity: DiagnosticSeverity.Information,
      message: '一段動詞を否定するときは「ら」を省きます。可能・受身の否定なら「られ」を使います。' };
  }
  if (potential && verb.surface === stem + continuative && next.surface === 'ず' && next.baseForm === 'ぬ') {
    return { to: verb, suggestions: [stem + irrealis], message: '否定の「ず」は連用形ではなく未然形に続けます。' };
  }
  if (verb.surface === verb.baseForm) {
    if (next.surface === 'なかっ' && next.baseForm === 'ない' && after && isPast(after)) {
      return { to: verb, suggestions: [stem + irrealis], message: '過去を否定するときは、動詞の未然形に「なかった」を続けます。' };
    }
    if (next.surface === 'ながら' || /^(?:たい|たく|たかっ|たけれ|すぎ|過ぎ)$/u.test(next.surface)) {
      return { to: verb, suggestions: [stem + continuative], message: '「ながら」「たい」「すぎる」は動詞の連用形に続けます。' };
    }
    if (next.baseForm === 'ます') {
      return { to: verb, suggestions: [stem + continuative], message: '丁寧に述べる「ます」は動詞の連用形に続けます。' };
    }
    if (next.surface === 'の' && after && /^(?:前|まえ|後|あと|ため|為)$/u.test(after.surface)) {
      return { to: next, suggestions: [verb.surface], message: '動詞の後ろの「の」を外すと、時や目的を直接表せます。' };
    }
  }
  if (potential && (verb.surface === verb.baseForm || verb.surface === stem + continuative) &&
      next.surface === 'ない' && next.baseForm === 'ない' && /[一-龯]/u.test(stem)) {
    return { to: verb, suggestions: [stem + irrealis], message: '動詞の否定には未然形を用います。' };
  }
  if (potential && (verb.surface === stem + continuative || verb.surface === verb.baseForm) &&
      next.surface === 'れ' && after?.surface === 'ば') {
    return { to: next, suggestions: [stem + potential], message: '五段動詞の仮定形はエ段に「ば」を続けます。' };
  }
  if (verb.surface === stem + irrealis && onbin === 'っ' && next.surface === 'って') {
    return { to: next, suggestions: [writtenPastStem + 'て'], message: '促音便の前の未然形が余分です。' };
  }
  if (verb.surface === writtenPastStem && onbin === 'っ' && next.surface === 'れ' && after && isPast(after)) {
    return { to: next, suggestions: [writtenPastStem], message: '促音便と過去の助動詞の間にある「れ」を確認してください。' };
  }
  if (potential && verb.baseForm.endsWith('す') && verb.surface === stem + continuative &&
      next.surface === 'い' && after?.surface === 'て' && last && /^(?:ほしい|くださる|もらう|いただく)$/u.test(last.baseForm)) {
    return { to: next, suggestions: [verb.surface], message: 'サ行五段の動詞に「て」を続ける場合は「して」とします。' };
  }
  // 撥音便を落とすと「飛びて」「遊ぶた」のように、後続の仮名の濁りも変わる。
  if (form.voiced && (verb.surface === stem + continuative || verb.surface === verb.baseForm) &&
      (next.surface === 'て' && isTe(next) || next.surface === 'た' && isPast(next))) {
    return { to: next, suggestions: [writtenPastStem + (next.surface === 'て' ? 'で' : 'だ')], message: '音便と後続の「て」「た」の濁りを確認してください。' };
  }
  const auxiliaries = checkBoundAuxiliaries(verb, form, next, after, last);
  if (auxiliaries) {
    return auxiliaries;
  }

  if (isPast(next) && after && next.surface === after.surface && isPast(after)) {
    return { to: after, suggestions: [verb.surface + next.surface], message: '過去を表す助動詞が重複しています。' };
  }

  if (potential && isPast(next) && after?.surface === 'ない') {
    return { to: after, suggestions: [stem + irrealis + 'ない'], message: '「ない」は動詞の未然形に続けます。' };
  }

  if (next.surface === 'ない' && next.baseForm === 'ない' && after?.baseForm === 'ます' && after.surface === 'ます' &&
      verb.surface === stem + irrealis) {
    return { to: after, suggestions: [stem + continuative + 'ません'], message: '丁寧な否定には、動詞の連用形に「ません」を続けます。' };
  }

  // 終止形の直後の「で」に手段などの「名詞＋で」が重なるときは、期限の「まで」の脱字も考えられる。
  const possibleDeadline = next.surface === 'で' && verb.surface === verb.baseForm && after?.isNoun() && last?.surface === 'で';
  // IPA辞書は「走」「受け取」など、促音を落とした語幹にも五段動詞の原形を付ける。
  // 「ぼたもち」など一字の仮名と「た」に分割される名詞は、語幹を一意に復元できない。
  const omittedSokuon = onbin === 'っ' && verb.surface === stem && verb.conjugationForm === '体言接続特殊２' &&
    !(/^\p{Script=Hiragana}$/u.test(stem) && after?.isNoun());
  // 「焼きたらこだった」では名詞の一部が助動詞と一文字の名詞に分かれる。
  const possibleNominalPredicate = next.surface === 'たら' && after?.isNoun() && /^\p{Script=Hiragana}$/u.test(after.surface) &&
    (last?.baseForm === 'だ' || last?.baseForm === 'です');
  if (!possibleDeadline && !possibleNominalPredicate && (isPast(next) || isTe(next)) && hasExpectedVoice(next, form) && verb.surface !== writtenPastStem &&
      (verb.surface === verb.baseForm || verb.surface === stem + continuative || omittedSokuon)) {
    return { to: next, suggestions: [writtenPastStem + next.surface], message: '過去形や「て形」に合う動詞の活用を使います。' };
  }
  const preparatoryAuxiliary = verb.baseForm === 'おく' && verb.posDetail1 === '非自立' && isTe(previous) &&
    next.surface === 'で' && after?.surface === 'は';
  // 独立した「おいで」は「来る」の敬語としても使われる。
  const possibleInvitation = verb.baseForm === 'おく' && verb.surface === 'おい' && next.surface === 'で' && !isTe(previous);
  if (onbin && !possibleInvitation && verb.surface === writtenPastStem && (isPast(next) || isTe(next) || preparatoryAuxiliary) &&
      !hasExpectedVoice(next, form)) {
    // 仮名の「ぬい」は「脱ぐ」「抜く」どちらの連用形でもある。衣類は contextualInflection で扱う。
    if (verb.surface === 'ぬい') return undefined;
    const unvoiced = next.surface.replace(/^だ/u, 'た').replace(/^で$/u, 'て');
    const voiced = next.surface.replace(/^た/u, 'だ').replace(/^て$/u, 'で');
    return { from: next, to: next, suggestions: [form.voiced ? voiced : unvoiced], message: '動詞の音便に合わせて、後ろに続く助詞や助動詞の濁りを直します。' };
  }

  // 「泳ぐいだ」は「い」が名詞、「だ」が断定の助動詞になる。
  const misreadVoicedPast = verb.baseForm.endsWith('ぐ') && next.surface === 'い' && next.pos === '名詞' &&
    after?.surface === 'だ' && after.pos === '助動詞' && (!last || MODERN_END.test(last.surface));
  // 「お取りいただけます」などで「いただく」が細かく分割された場合も敬語のつながりを保つ。
  const humbleAuxiliary = previous?.pos === '接頭詞' && /^(?:お|ご|御)$/u.test(previous.surface) &&
    verb.surface === stem + continuative && next.surface === 'い' && after?.surface === 'た' && last?.surface.startsWith('だ');
  const extraOnbin = /^[いっし]$/u.test(next.surface) &&
    (next.surface === onbin || (verb.surface === verb.baseForm && next.surface === 'い'));
  // 「読むんで」といった「ので」の縮約と区別する。
  if (onbin && extraOnbin && !humbleAuxiliary && after && (isPast(after) || isTe(after) || misreadVoicedPast) && hasExpectedVoice(after, form) &&
      (verb.surface === verb.baseForm || (verb.surface === stem + continuative && continuative !== onbin))) {
    return { to: after, suggestions: [writtenPastStem + after.surface], message: '過去形や「て形」を作るときに、音便の前の仮名は残しません。' };
  }
  if (!potential && verb.surface === stem && next.surface === 'い' && next.baseForm === 'いる' &&
      after?.surface === 'で' && isTe(after) && last?.posDetail1 === '非自立' && /^(?:おく|しまう|みる)$/u.test(last.baseForm)) {
    return { from: next, to: after, suggestions: ['て'], message: '一段動詞から「て形」を作る場合は、連用形に「て」を続けます。' };
  }

  if (potential && CONCRETE_POTENTIAL_VERBS.has(verb.baseForm) && verb.surface === stem + continuative &&
      next.surface === 'え' && next.baseForm === 'える' && after?.baseForm === 'ない') {
    return {
      to: next, suggestions: [stem + potential], severity: DiagnosticSeverity.Information,
      message: '「得る」を使う形も可能です。簡潔に述べる場合は可能動詞も使えます。',
    };
  }

  const classicalEnding = next.surface === 'らる' ? next : next.surface === 'ら' && after?.surface === 'る' ? after : undefined;
  if (!potential && verb.surface === stem && classicalEnding) {
    const ending = classicalEnding === next ? after : last;
    if (!ending || MODERN_END.test(ending.surface)) {
      return {
        to: classicalEnding, suggestions: [verb.baseForm, `${stem}られる`], severity: DiagnosticSeverity.Information,
        message: '現代語では、自分で行うことを述べる形と、可能・受身を述べる形を使い分けます。',
      };
    }
  }
  return undefined;
}

function contextualInflection(text: string, token: Token, next: Token, after?: Token): Change | undefined {
  const before = () => text.slice(Math.max(0, token.start - 24), token.start);
  const replaceStem = (replacement: string, message: string): Change =>
    ({ to: token, suggestions: [replacement], message, severity: DiagnosticSeverity.Information });
  if (/^(?:消し|残し|話し|貸し|渡し|戻し|動かし|探し|出し|直し|流し)$/u.test(token.surface) && next.baseForm === 'ない' &&
      /を(?:すぐには|まだ|決して|絶対に|もう|当分|しばらく)?$/u.test(before())) {
    return replaceStem(token.surface.slice(0, -1) + 'さ', 'サ行五段動詞の否定は「さない」を使います。');
  }
  if (token.surface === 'えっ' && isPast(next) && /(?:教|覚|考|伝|答|迎|支|与|整|終|見|増|変|越|超|加|抑|訴)$/u.test(before())) {
    return replaceStem('え', '一段動詞の過去形に「っ」を入れません。');
  }
  if (token.surface === 'きっ' && isPast(next) && /(?:ことが|ことも|ように|無事に|準備が|完成が)で$/u.test(before())) {
    return replaceStem('き', '可能を表す「できる」の過去形は「できた」です。');
  }
  if (token.surface === 'しる' && token.isVerb() && /(?:勉強|研究|運動|準備|練習|洗濯|料理|掃除|仕事|訓練|作業|体操|整理|確認|読書|散歩|宿題|検査|手入れ)を(?:毎[日朝晩夜週月回]|いつも|必ず|定期的に|よく)$/u.test(before())) {
    return replaceStem('する', '行為を実行する意味なら「する」を使います。');
  }
  // 「ぬく」も活用としては正しい。衣類が目的語で、間に入るのが場所や様態に限られるときだけ濁音を提案する。
  if (token.surface === 'ぬい' && token.baseForm === 'ぬく' && /^(?:て|た)$/u.test(next.surface) &&
      /(?:靴|くつ|ブーツ|履物|下駄|草履|靴下|足袋|服|着物|上着|シャツ|ズボン|コート|帽子|手袋|制服|ジャケット|パジャマ|ユニフォーム)を(?:[一-龯ァ-ヶー]{1,8}で)?(?:そっと|急いで|ゆっくり|すぐに)?$/u.test(before())) {
    return { from: next, to: next, suggestions: [next.surface === 'て' ? 'で' : 'だ'],
      severity: DiagnosticSeverity.Information, message: '身に着けた物を外す意味の「ぬぐ」は「ぬいで」「ぬいだ」と活用します。' };
  }
  // 「積もる」「見積もる」の語幹を「積む」の意志形の一部と解析する場合がある。
  if (token.surface.endsWith('積も') && token.conjugationForm === '未然ウ接続' &&
      (isTe(next) || isPast(next)) && /^[てた]$/u.test(next.surface)) {
    return replaceStem(token.surface + 'っ', 'ラ行五段動詞の「て」「た」の前には促音が入ります。');
  }
  if (next.surface === 'ば' && token.conjugationForm === '仮定形') {
    // 雨や雪が「降る」と、人が乗り物から「降りる」は仮定形が異なる。
    if (token.surface === '降りれ' && /(?:雨|雪|雹|霰|みぞれ|あられ|火山灰|灰|砂)が$/u.test(before())) {
      return replaceStem('降れ', '空から物が降ってくる意味では「降れば」を使います。');
    }
    if (token.surface === 'あれれ' && /(?:時間|機会|席|余裕|条件|資格|理由|希望|予定|問題|連絡|証明|書|券|質問|意見|不明点|相談|異議|支障|変更|必要|要望|申し出)が$/u.test(before())) {
      return replaceStem('あれ', '存在を表す「ある」の仮定形は「あれ」です。');
    }
  }
  if (next.baseForm === 'られる' && next.posDetail1 === '接尾' && token.conjugation.startsWith('一段') &&
      POTENTIAL_STEMS.test(token.surface)) {
    const irrealis = token.surface.slice(0, -1) + IRREALIS_FROM_POTENTIAL[token.surface.slice(-1)];
    return { to: next, suggestions: [irrealis + next.surface.slice(1)], severity: DiagnosticSeverity.Information,
      message: '受身を表す場合は、可能動詞を介さず五段動詞の未然形に「れる」を続けます。' };
  }
  if (token.isNoun() && next.surface === 'で' && after?.baseForm === 'いる' &&
      /^(?:泳ぎ|漕ぎ|急ぎ|稼ぎ|注ぎ|担ぎ)$/u.test(token.surface) && /(?:を|で|に|が)$/u.test(before())) {
    return replaceStem(token.surface.slice(0, -1) + 'い', 'ガ行五段動詞の「ている」の形ではイ音便を使います。');
  }
  if (token.surface === '話' && next.surface === 'って' && after && /^(?:いる|みる|くださる|もらう|くれる|しまう)$/u.test(after.baseForm) &&
      /(?:で|と|そうに)$/u.test(before())) {
    return { to: next, suggestions: ['話して'], severity: DiagnosticSeverity.Information,
      message: '発言する動作を述べる場合は「話す」の「て形」を使います。' };
  }
  if (next.surface === 'よう' && /^(?:帰|戻|座|走|渡|乗|登|踊|集ま|頑張|泊ま|曲が)り$/u.test(token.surface) &&
      /^(?:かと|と(?:[一-龯]{1,4}から)?(?:し|す|思|考|決め))/u.test(text.slice(next.end, next.end + 10))) {
    return { to: next, suggestions: [token.surface.slice(0, -1) + 'ろう'], severity: DiagnosticSeverity.Information,
      message: 'ラ行五段動詞で意向を表す場合は「ろう」を使います。' };
  }
  return undefined;
}

function findChange(token: Token, next: Token, after?: Token, last?: Token, previous?: Token): Change | undefined {
  if (after?.surface === 'ば' && next.surface.length === 2 && next.surface.endsWith('れ') &&
      (!previous || previous.pos === '助詞' || previous.pos === '記号' || previous.posDetail1 === '接尾' && previous.posDetail2 === '助数詞') &&
      SPLIT_GODAN_STEMS[next.surface[0]]?.test(token.surface)) {
    return { from: next, to: next, suggestions: [GODAN[next.surface[0]][3]], severity: DiagnosticSeverity.Information,
      message: '五段動詞の仮定形は語尾をエ段にして「ば」を続けます。' };
  }
  if (token.isNoun() && /^(?:残|消|貸|渡|戻|動か|探|流)$/u.test(token.surface) && previous?.surface === 'を' &&
      next.surface === 'し' && next.baseForm === 'する' && after?.baseForm === 'ない') {
    return { from: next, to: next, suggestions: ['さ'], message: '「ない」の前はサ行五段動詞の未然形にします。' };
  }
  if (token.surface === '来る' && next.baseForm === 'ない' && next.pos === '助動詞') {
    return { to: token, suggestions: ['来'], message: '「来る」の否定には「来ない」を使います。' };
  }
  if (token.baseForm === 'する' && token.surface === 'す' && previous?.posDetail1 === 'サ変接続' &&
      (isPast(next) || isTe(next))) return { to: token, suggestions: ['し'], message: '「する」は「た」「て」の前で「し」に活用します。' };
  if (token.surface === '磨ぎ' && /^(?:た|て)$/u.test(next.surface)) {
    return { to: token, suggestions: ['磨い'], message: '「磨く」に「て」「た」を続けるときは「磨い」を使います。' };
  }
  if (next.surface === 'り' && after?.baseForm === 'ます' &&
      (/^(?:始め|終え|続け|決め|集め|進め|認め|調べ|閉め|開け|伝え|教え|答え|見せ|考え)$/u.test(token.surface) ||
       token.isVerb() && token.conjugation.startsWith('一段') && token.surface === token.baseForm.slice(0, -1))) {
    return { to: next, suggestions: [token.surface], message: '一段動詞の連用形に直接「ます」を続けます。' };
  }
  // 「難し／いく／て」と分かれた場合は、形容詞を扱う側に任せて「いって」との二重指摘を避ける。
  if (token.surface === 'いく' && next.surface === 'て' && previous) {
    if (previous.pos === '形容詞' && previous.surface + 'い' === previous.baseForm) return;
    if (previous.isNoun() && /^(?:高|低|安|強|弱|深|浅|長|短|明る|暖か|温か|冷た|涼し|寒|暑|狭|広|大き|小さ|美し)$/u.test(previous.surface)) {
      return { to: token, severity: DiagnosticSeverity.Information, message: '形容詞を「て」でつなぐときは語尾を「く」にします。', suggestions: ['く'] };
    }
  }
  if (token.surface === '来る' && next.surface === 'た' && isPast(next)) {
    return { to: token, suggestions: ['来'], message: '「来る」の過去形は「来た」です。' };
  }
  if (token.isVerb() && next.surface === 'ったらしい') {
    const form = inflect(token);
    if (form?.onbin === 'っ' && token.surface === form.stem + form.continuative) {
      return { to: token, suggestions: [form.stem], message: '「らしい」の前の過去形には促音便を使います。' };
    }
  }
  if (token.isVerb() && next.surface === 'なっ' && next.baseForm === 'なる' && isPast(after) &&
      (token.conjugationForm === '未然形' || token.conjugation.startsWith('一段') && token.conjugationForm === '連用形')) {
    return { from: next, to: next, suggestions: ['なかっ'], message: '動詞を過去の否定にするときは「なかった」を続けます。' };
  }
  if (token.isVerb() && token.conjugationForm === '連用形' && next.surface === 'す' && next.posDetail1 === '接尾' &&
      (!after || /^[。！？!?]$/u.test(after.surface))) {
    return { from: next, to: next, suggestions: ['ます'], severity: DiagnosticSeverity.Information,
      message: '丁寧に言い切る場合は連用形に「ます」を続けます。' };
  }
  // 「来る」は連体詞と解析されることもある。直後の語が否定の活用であることを確かめる。
  if (token.surface === '来る' && next.surface === 'なかっ' && next.baseForm === 'ない' && after && isPast(after)) {
    return { to: token, suggestions: ['来'], message: '「来る」の過去の否定は「来なかった」と書きます。' };
  }
  // 撥音便に誤ったガ行五段の語幹が名詞になり、接続助詞「んで」が独立する場合。
  if (/^[泳急稼騒漕研嗅継脱塞防担仰注扇]$/u.test(token.surface) && previous?.isParticle() &&
      (next.surface === 'んで' || (next.surface === 'ん' && after && /^[だで]$/u.test(after.surface)))) {
    const ending = next.surface === 'んで' ? next : after!;
    return { to: ending, suggestions: [token.surface + 'い' + ending.surface.slice(-1)], severity: DiagnosticSeverity.Information,
      message: 'ガ行五段動詞の「ぐ」は「で」「だ」の前でイ音便になります。' };
  }
  // 一段動詞＋使役の「せて」や「見せて」に余分な促音が入ると「競る」の活用に分かれる。
  if (token.isVerb() && token.conjugation.startsWith('一段') && next.surface === 'せっ' && next.baseForm === 'せる' &&
      after?.surface === 'て' && after.posDetail1 === '接続助詞') {
    return { from: next, to: next, suggestions: ['せ'], message: '「せて」と続ける場合は促音の「っ」を入れません。' };
  }
  // 「届く次第発送する」は、事情を説明する「お伝えする次第です」と違い、動作の直後を表す。
  if (next.surface === '次第' && token.isVerb() && token.conjugationForm === '基本形') {
    const following = after && /^[、，]$/u.test(after.surface) ? last : after;
    const form = verbContinuative(token);
    if (form && following && (following.isVerb() || following.isAdverb() ||
        following.posDetail1 === 'サ変接続' || following.pos === '接頭詞')) {
      return { to: token, suggestions: [form], message: '直後に続く動作を表す「次第」には、動詞の連用形を使います。' };
    }
  }
  if (token.isVerb() && token.conjugation.startsWith('一段') && token.conjugationForm === '連用形' &&
      next.surface === 'だ' && next.conjugation === '特殊・タ' && after &&
      /^(?:場合|とき|際|時|時点|日|後|者|方|人|もの|こと|ため|ので)$/u.test(after.surface)) {
    return { from: next, to: next, suggestions: ['た'], message: '一段動詞の過去形には「た」を続けます。' };
  }
  if (token.isVerb() && token.conjugationForm === '基本形' && next.surface === '必要' &&
      after?.baseForm === 'する' && after.surface === 'し' && last?.baseForm === 'ます') {
    return { from: next, to: after, suggestions: ['必要があり'], message: '動作が必要なことを伝える場合は「必要があります」と書きます。' };
  }
  if (token.posDetail1 === '接尾' && /^(?:ら?れる|さ?せる)$/u.test(token.baseForm) &&
      next.surface === 'い' && after && /^(?:者|方|人|場合|とき|際|もの|こと|まま|理由|ため|ので)$/u.test(after.surface)) {
    return { from: next, to: next, suggestions: ['ない'], severity: DiagnosticSeverity.Information,
      message: '動作を否定する場合は、助動詞の後に「ない」を続けます。' };
  }
  // 「通知さました」では、直前がサ変名詞のときだけ「れ」の脱落を疑う。
  if (token.surface === 'さ' && token.baseForm === 'する' && previous?.posDetail1 === 'サ変接続' &&
      next.baseForm === 'ます' && next.surface === 'まし' && after?.surface === 'た') {
    return { to: token, suggestions: ['され', 'し'], severity: DiagnosticSeverity.Information,
      message: '受身なら「されました」、自分が行った動作なら「しました」と書きます。' };
  }
  if (previous?.surface === 'を' && token.pos === '名詞' && /^[一-龯]+[えけげせてねべめれ]$/u.test(token.surface) &&
      next.surface === 'ろうと' && next.isNoun() && after && !after.isParticle()) {
    return { from: next, to: next, suggestions: ['ようと'], severity: DiagnosticSeverity.Information,
      message: '一段動詞で意向を表す場合は「ようと」と書きます。' };
  }
  // 連用形が動作を表す名詞や「～よう（方法）」と解析されたときは、前後の接続を限定する。
  if (previous && (previous.posDetail1 === '格助詞' || previous.isAdverb() || previous.posDetail1 === '副詞化' ||
      previous.posDetail1 === '係助詞') && token.pos === '名詞' &&
      /^(?:走り|座り|踊り|戻り|動き|届き|歩き|働き|泳ぎ|運び|使い|遊び|読み|書き|休み)$/u.test(token.surface) &&
      (next.surface === 'ない' || next.surface === 'ず') && previous.surface !== 'の') {
    const irrealis: Record<string, string> = { り: 'ら', き: 'か', ぎ: 'が', び: 'ば', い: 'わ', み: 'ま' };
    return { to: token, suggestions: [token.surface.slice(0, -1) + irrealis[token.surface.slice(-1)]],
      severity: DiagnosticSeverity.Information, message: '動作を否定する場合は動詞を未然形にします。' };
  }
  if ((token.isVerb() || token.pos === '名詞') && /(?:直し|出し|返し|戻し|消し|落とし|起こし|渡し|移し|流し|通し|探し|話し|離し|試し|動かし)$/u.test(token.surface) &&
      next.surface === 'よう' && (!after || /^[。！？!?]$/u.test(after.surface) ||
        (after.surface === 'と' && last && /^(?:思う|する|考える|決める|提案|呼びかける)$/u.test(last.baseForm)))) {
    return { to: next, suggestions: [token.surface.slice(0, -1) + 'そう'], severity: DiagnosticSeverity.Information,
      message: 'サ行五段動詞で意向を表すなら「そう」と書きます。' };
  }
  // 「を作た」「が勝た」のように語幹に名詞の解析しかない五段動詞。
  // 助詞と語幹の対応を限定し、人名や数量に続く「勝」などには適用しない。
  if (token.pos === '名詞' && token.posDetail1 === '一般' && previous?.posDetail1 === '格助詞' &&
      ((previous.surface === 'を' && /^(?:作|買|売|取|切|送|持|打|待|引張|使|習|払|拾|洗|思|言|知|守|狙|振|通|握|配|塗|縫|折|貼|割)$/u.test(token.surface)) ||
       (previous.surface === 'が' && /^(?:勝|立|育|降|走|戻|通|残|減|光|笑|散|鳴|踊)$/u.test(token.surface))) &&
      (isPast(next) || isTe(next) || (next.surface === 'て' && next.isParticle())) && /^[たて]/u.test(next.surface)) {
    return { to: next, suggestions: [token.surface + 'っ' + next.surface],
      message: 'この動詞の過去形や「て形」では、語幹の後に促音「っ」が入ります。' };
  }
  // 複合動詞の促音が落ち、語幹の末尾が接尾名詞になった場合。名詞だけの列は補わない。
  if (token.isNoun() && next.isNoun() && previous?.surface === 'を' && after &&
      /^(?:手伝|見守|受取|見送|引取|引張|手取|持帰)$/u.test(token.surface + next.surface) &&
      (isPast(after) || isTe(after)) && /^[たて]/u.test(after.surface)) {
    return { from: after, to: after, suggestions: ['っ' + after.surface],
      message: '動詞の語幹と「た」「て」の間に促音「っ」が必要です。' };
  }
  if (token.isNoun() && /^(?:持|待|立|打|勝|育|経)$/u.test(token.surface) &&
      next.surface === 'い' && next.baseForm === 'いる' && after && (isTe(after) || isPast(after))) {
    return { from: next, to: next, suggestions: ['っ'], message: 'タ行五段動詞の「て形」や過去形では促音「っ」を使います。' };
  }
  if (token.isVerb() && token.conjugationForm === '未然形' && next.surface === 'な' &&
      next.pos === '助動詞' && after?.surface === 'ない' && after.baseForm === 'ない') {
    return { from: next, to: after, suggestions: ['ない'], message: '否定の「ない」の先頭の仮名が重複しています。' };
  }
  // 自動詞の送り仮名が抜けると語幹が一字の名詞に分かれる。主格と後続の補助動詞を確かめる。
  if (previous?.surface === 'が' && previous.posDetail1 === '格助詞' &&
      token.pos === '名詞' && token.posDetail1 === '一般' && /^[倒疲壊汚折漏枯揺濡荒遅破崩]$/u.test(token.surface) &&
      next.surface === 'て' && isTe(next) && after?.posDetail1 === '非自立' &&
      /^(?:しまう|いる|くる|来る|いく|行く)$/u.test(after.baseForm)) {
    return {
      to: token, suggestions: [token.surface + 'れ'], severity: DiagnosticSeverity.Information,
      message: '状態の変化を表す動詞の場合は、送り仮名に「れ」が必要か確認してください。',
    };
  }
  if (token.isVerb()) {
    const request = checkRequestConjugation(token, next, after, previous);
    if (request) return request;
    if (token.conjugation.startsWith('サ変') && /.+する$/u.test(token.baseForm) && token.surface === token.baseForm.slice(0, -2) + 'し' &&
        next.surface === 'れ' && next.baseForm === 'れる' && after?.surface === 'ば') {
      return { to: next, suggestions: [token.baseForm.slice(0, -1) + 'れ'], message: 'サ変動詞の仮定形は「すれば」の形で作ります。' };
    }
    if (isTe(next) && after?.surface === 'くり' && after.isNoun() && last && isPast(last)) {
      return { from: after, to: after, suggestions: ['くれ'], message: 'してもらったことを述べる補助動詞「くれる」は、過去形で「くれた」と書きます。' };
    }
    return checkModernConjugation(token, next, after, last, previous);
  }
  if (token.posDetail1 === 'サ変接続' && next.surface === 'しめし' && next.baseForm === 'しめす' && after && isPast(after)) {
    return {
      from: next, to: after, suggestions: ['しまし' + after.surface, 'を' + next.surface + after.surface], severity: DiagnosticSeverity.Information,
      message: '名詞の行為を丁寧に述べる場合は「しました」、対象を示した意味なら「を示した」を使います。',
    };
  }
  // 「乾／かっ」のように、誤った送り仮名で動詞が辞書の別項目に分かれるときの確認。
  if (token.pos === '名詞' && token.posDetail2 !== '人名' && MISREAD_KA_VERBS.has(token.surface) &&
      next.surface === 'かっ' && after?.surface === 'た' && isPast(after)) {
    return {
      to: after, suggestions: [`${token.surface}いた`, `${token.surface}かなかった`], severity: DiagnosticSeverity.Information,
      message: 'カ行五段動詞の過去形を確認してください。起きたことと起きなかったことでは活用が異なります。',
    };
  }
  return undefined;
}

// 「漢字（かな）」の読みは、辞書が動詞と助動詞に分割しても活用させない。
// 括弧全体が仮名だけで、直前の漢字列に見合う長さのときに絞る。
function insideReading(text: string, start: number, end: number): boolean {
  const left = /([\p{Script=Han}々]{1,16})([（(])([ぁ-ゖァ-ヺー]{0,48})$/u.exec(text.slice(Math.max(0, start - 82), start));
  if (!left) return false;
  const right = /^([ぁ-ゖァ-ヺー]{0,48})([）)])/u.exec(text.slice(end, end + 49));
  if (!right || (left[2] === '（') !== (right[2] === '）')) return false;
  const reading = left[3] + text.slice(start, end) + right[1];
  return /^[ぁ-ゖァ-ヺー]+$/u.test(reading) && reading.length <= Array.from(left[1]).length * 4;
}

export function checkVerbConjugation(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  for (let index = 0; index + 1 < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (token.end !== next.start) {
      continue;
    }
    const after = tokens[index + 2]?.start === next.end ? tokens[index + 2] : undefined;
    const last = after && tokens[index + 3]?.start === after.end ? tokens[index + 3] : undefined;
    const previous = tokens[index - 1]?.end === token.start ? tokens[index - 1] : undefined;
    // 助詞「につき」に続く「ただし」と、仮名で書いた地名の末尾を過去の助動詞とみなさない。
    if (next.surface === 'た' &&
        (token.surface === 'つき' && previous?.surface === 'に' && ctx.text.startsWith('ただし', next.start) ||
         token.surface === 'たつ' && /^(?:川|山|峠|橋|町|村|駅|神社)$/u.test(after?.surface ?? ''))) continue;
    // 法令で促音を大書する「をもつて」「相まつて」などは、現代文の活用誤りと区別する。
    // 文書内に条文があっても、別の文やマスクした範囲の先には適用しない。
    if (token.surface.endsWith('つ') && next.surface === 'て' && token.isVerb()) {
      const clause = ctx.text.slice(Math.max(0, token.start - 100), token.start).split(/[。！？\s]/u).pop()! +
        ctx.text.slice(token.start, token.end + 100).split(/[。！？\s]/u)[0];
      if (/第[〇一二三四五六七八九十百千０-９0-9]+[条項号]|当該|規定|法令|に係る|において|により|による|この限り|及び|又は|各号|に掲げる|をいう|とする|なければならない|ことができる|を有する|あつ[たて]|よつて|ことをもつて|をもつて[一-龯]{1,4}(?:す|し|てる|める)/u.test(clause)) continue;
    }
    const change = findChange(token, next, after, last, previous) ?? contextualInflection(ctx.text, token, next, after);
    const start = change?.from ?? token;
    if (!change || (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start.start, ctx.bracketRanges)) ||
        insideReading(ctx.text, start.start, change.to.end)) {
      continue;
    }
    diagnostics.push({
      code: 'kana-usage',
      range: { start: ctx.offsetToPosition(start.start), end: ctx.offsetToPosition(change.to.end) },
      severity: change.severity ?? DiagnosticSeverity.Warning,
      message: change.message,
      suggestions: change.suggestions,
    });
  }
  return diagnostics.concat(checkPredicateEndings(ctx, tokens, diagnostics));
}
