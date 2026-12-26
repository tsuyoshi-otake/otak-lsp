import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { escapeRegex } from './proofreadingRuleTypes';

type GenerateVariants = (canonical: string) => Iterable<string>;

export interface WordUsagePreceding {
  accepts: (token: Token | undefined) => boolean;
  // 省略した条件は、形態素が確認できたときだけ適用する。
  withoutTokens?: RegExp;
}

interface SpellingForm {
  canonical: string;
  before?: RegExp;
  excludeBefore?: RegExp;
  after: RegExp;
  requireTokenStart?: boolean;
  preceding?: WordUsagePreceding;
  severity?: DiagnosticSeverity;
  message?: string;
}

const JAPANESE_NOUN_END = /$|[はがをにのへとでやも、。！？!?」』]/u;
const VERB_END = /$|[、。！？!?」』]|る|た|て|ます|まし|ません|ない|なかっ|れば|よう/u;

/** 文字群は同じ音の例をまとめる。重なる文字群を推移的に合成しない。 */
function substitute(groups: readonly string[]): GenerateVariants {
  const alternatives = new Map<string, Set<string>>();
  for (const group of groups) {
    for (const letter of group) {
      const options = alternatives.get(letter) ?? new Set<string>();
      for (const other of group) {
        if (other !== letter) options.add(other);
      }
      alternatives.set(letter, options);
    }
  }

  return function* (canonical) {
    const letters = Array.from(canonical);
    for (const [index, letter] of letters.entries()) {
      for (const replacement of alternatives.get(letter) ?? []) {
        yield letters.slice(0, index).join('') + replacement + letters.slice(index + 1).join('');
      }
    }
  };
}

/** 定型表現で脱落しやすい文字を指定し、正規形からその一文字を削る。 */
function omit(characters: string): GenerateVariants {
  return function* (canonical) {
    const letters = Array.from(canonical);
    for (const [index, letter] of letters.entries()) {
      if (characters.includes(letter)) {
        yield letters.slice(0, index).join('') + letters.slice(index + 1).join('');
      }
    }
  };
}

function* transpose(canonical: string) {
  const letters = Array.from(canonical);
  for (let index = 0; index < letters.length - 1; index++) {
    yield letters.slice(0, index).join('') + letters[index + 1] + letters[index] + letters.slice(index + 2).join('');
  }
}

function* repeat(canonical: string, firstIndex = 0) {
  const letters = Array.from(canonical);
  for (let index = firstIndex; index < letters.length; index++) {
    yield letters.slice(0, index).join('') + letters[index] + letters.slice(index).join('');
  }
}

function typingVariants(missing: string, knownVariants: readonly string[] = [], additional?: GenerateVariants): GenerateVariants {
  // 「お願い＋いたします」のように、前の語の末尾と定型の語頭が同じ仮名になることがある。
  const generators = [omit(missing), transpose, (canonical: string) => repeat(canonical, 1)];
  if (additional) generators.push(additional);
  return function* (canonical) {
    for (const generate of generators) {
      for (const variant of generate(canonical)) {
        if (!knownVariants.includes(variant)) yield variant;
      }
    }
  };
}

/** 後ろの文字が先に打たれ、語の前半だけに同じ文字が紛れ込むことがある。 */
function* anticipate(canonical: string) {
  const letters = Array.from(canonical);
  for (let index = 1; index < letters.length; index++) {
    for (const letter of letters.slice(index + 1, index + 3)) {
      yield letters.slice(0, index).join('') + letter + letters.slice(index).join('');
    }
  }
}

/** 同じ子音の清音・濁音が並んで打たれるケースを扱う。 */
function* repeatWithoutVoicing(canonical: string) {
  const letters = Array.from(canonical);
  for (const [index, letter] of letters.entries()) {
    const unvoiced = letter.normalize('NFD').replace(/\u3099/g, '');
    if (unvoiced !== letter) {
      yield letters.slice(0, index + 1).join('') + unvoiced + letters.slice(index + 1).join('');
    }
  }
}

function* iterationMark(canonical: string) {
  const letters = Array.from(canonical);
  for (let index = 1; index < letters.length; index++) {
    if (letters[index] === letters[index - 1]) {
      yield letters.slice(0, index).join('') + 'ゝ' + letters.slice(index + 1).join('');
    }
  }
}

// 同音の別語が成り立つ場合は候補から外し、大域的な誤字探索で通常の文章を崩さない。
const VALID_WORDS = new Set([
  '再会', '記年', '貯水料', '手数料', '推選', '使用', '私用', '運用', 'ちしき',
]);

/** 長い正用や複合語として扱う語の途中から、一部だけを拾わない。 */
function protectContainingForms(variant: string, containingForms: readonly string[]): string {
  const escaped = escapeRegex(variant);
  const guards = new Set<string>();
  for (const form of containingForms) {
    if (form.length <= variant.length) continue;
    for (let index = form.indexOf(variant); index !== -1; index = form.indexOf(variant, index + 1)) {
      const prefix = escapeRegex(form.slice(0, index));
      const suffix = escapeRegex(form.slice(index + variant.length));
      if (suffix) {
        const preceding = prefix ? `(?<=${prefix})` : '';
        guards.add(`(?!${preceding}${escaped}${suffix})`);
      } else {
        guards.add(`(?<!${prefix})`);
      }
    }
  }
  return [...guards].join('') + escaped;
}

function compileForms(forms: readonly SpellingForm[], generate: GenerateVariants, protectCompounds = false) {
  const canonicalWords = new Set(forms.map(form => form.canonical));
  const formVariants = forms.map(form => ({ form, variants: [...new Set(generate(form.canonical))] }));
  const compounds = protectCompounds
    ? [...new Set([...canonicalWords, ...formVariants.flatMap(({ variants }) => variants), ...VALID_WORDS])]
    : undefined;

  return formVariants.flatMap(({ form, variants }) => {
    const choices = variants
      .filter(variant => variant.length > 1 && !VALID_WORDS.has(variant) && !canonicalWords.has(variant));
    if (choices.length === 0) return [];

    const before = form.before ? `(?<=${form.before.source})` : '';
    const excludeBefore = form.excludeBefore ? `(?<!${form.excludeBefore.source})` : '';
    const after = `(?=${form.after.source})`;
    const alternatives = choices.map(variant => protectContainingForms(variant, compounds ?? [form.canonical]));
    return [{
      pattern: new RegExp(`(?<![A-Za-z0-9_])${before}${excludeBefore}(?:${alternatives.join('|')})${after}`, 'gu'),
      requireTokenStart: form.requireTokenStart,
      preceding: form.preceding,
      suggestion: form.canonical,
      message: form.message ?? `この文脈で「${form.canonical}」と書く語か確認してください。`,
      severity: form.severity ?? DiagnosticSeverity.Warning,
      code: 'kana-usage' as const,
    }];
  });
}

const KANJI_FORMS: readonly SpellingForm[] = [
  ...['貯水量', '雨量', '水量', '分量', '容量', '数量', '誌面', '紙面', '画面', '側面', '設営', '運営'].map(canonical => ({
    canonical, after: JAPANESE_NOUN_END,
  })),
  // 地平線・水平線の末尾を「平面」に置き換えない。複合語は全体で判断する。
  { canonical: '平面', excludeBefore: /[地水]/u, after: JAPANESE_NOUN_END },
  { canonical: '遺失物', after: /$|[はがをにの、。]|[係法]|届/u },
  { canonical: '再開', after: /$|[はがをにの、。]|[すし]|時刻|予定/u },
  { canonical: '講師', after: /$|[はがをにのと、。]|陣|室|役/u },
  { canonical: '教師', after: JAPANESE_NOUN_END },
  // 並列化・直列化・文字列化など「列」に接尾辞の「化」が付く場合を区別する。
  { canonical: '劣化', excludeBefore: /[並直配整行系数縦横隊羅]|文字/u, after: /$|[はがをにの、。]|[すし]|防止/u },
  { canonical: '疎通', after: /$|[はがをにの、。]|でき|不良/u },
  { canonical: '散布', after: /$|[すしはがをの、。]|[剤量機]|作業/u },
  { canonical: '配布', after: /$|[すしはがをの、。]|資料|先|用/u },
  { canonical: '推薦', after: /$|[すしはがをの、。]|[状書者]|入試/u },
  { canonical: '分岐', after: /$|[すしはがをにの、。]|[点路駅]|案内/u },
  { canonical: '日程', after: /$|[はがをにの、。]|[表案]|調整/u },
  { canonical: '防腐', after: /$|[剤材性]|処理|[がをの、。]/u },
  { canonical: '冷却', after: /$|[すしはがをの、。]|ファン|装置|水|液|時間/u },
  { canonical: '販売', after: /$|[すしはがをの、。]|[時機台量額店]|価格|先/u },
  { canonical: '翌年', after: /$|[はがをにの、。]|度|まで|から/u },
  // 「療用」は用途を表す語として使える。生活・専念など、療養を表す用法だけを対象にする。
  { canonical: '療養', after: /生活|中|先|に(?:専念|入)|を(?:続け|終)|期間/u },
  { canonical: '試着', after: /$|[すしはがをの、。]|[室用]|でき/u },
  { canonical: '記念', after: /$|[はがをにの、。]|[品日碑]|写真|行事/u },
  { canonical: '観測', after: /$|[すしはがをの、。]|[点所値機]|装置|データ/u },
  { canonical: '測量', after: /$|[すしはがをの、。]|図|機器/u },
];

const SIMILAR_KANJI = substitute([
  '量涼料良', '物仏', '開階会', '師資', '面綿', '劣列', '通痛', '布譜', '薦鮮', '岐伎技',
  '程呈', '腐符', '却脚', '売倍', '年念燃', '養用', '試視', '営栄', '測側則',
]);

const SUBSTITUTED_KANA_FORMS: readonly SpellingForm[] = [
  { canonical: 'つづら', after: /折り|を(?:編|開)|[はがにの]/u },
  { canonical: 'いじめ', after: /について|[はがをにので]|問題|対策/u },
  { canonical: 'こづかい', after: JAPANESE_NOUN_END },
  { canonical: 'ちじき', after: JAPANESE_NOUN_END },
  { canonical: 'わるぢえ', after: JAPANESE_NOUN_END },
  { canonical: 'くろずみ', after: JAPANESE_NOUN_END },
  { canonical: 'べにしょうが', after: JAPANESE_NOUN_END },
  { canonical: 'むこう', after: /の|から|側|[はがをにへ、と。]|$/u },
  { canonical: 'きのう', excludeBefore: /\p{Script=Han}/u, requireTokenStart: true, after: /[はがをにの、。]|来|見|会|届|着|帰|行|受|買|話|食|始|終/u },
  { canonical: 'ゆうびん', after: /[はがをにの、。]|局|物|受け|箱|番号|配達|$/u },
  { canonical: 'がっこう', after: /[はがをにへので、。]|から|まで|$/u },
  { canonical: 'きょうだい', after: JAPANESE_NOUN_END },
  { canonical: 'きょうりゅう', after: JAPANESE_NOUN_END },
  { canonical: 'しょうゆ', after: JAPANESE_NOUN_END },
  { canonical: 'のうぎょう', after: JAPANESE_NOUN_END },
  { canonical: 'こうこう', after: /の(?:授業|先生|校舎|生徒)|へ(?:通|進)|に入学|で(?:授業|学)/u },
  { canonical: 'いずれ', after: /か|も|は|にしろ|にせよ|[、。]|$/u },
  { canonical: 'すなわち', before: /^|[。！？!?、]/u, after: /[、，]/u },
  { canonical: 'しんぶん', after: /[刊紙記社配はがをにの、。]|$/u },
];

const KANA_SOUND_GROUPS = substitute(['じぢ', 'ずづ', 'おう', 'はわ', 'ぶぷ']);
const LONG_SOUND = substitute(['うー']);

const LONG_SOUND_FORMS = [
  ...SUBSTITUTED_KANA_FORMS.filter(form => form.canonical.includes('う')),
  { canonical: 'ちゅうい', after: /[はがをにの、。]|報|事項|する|した/u },
  { canonical: 'れんしゅう', after: JAPANESE_NOUN_END },
].map(form => ({
  ...form,
  severity: DiagnosticSeverity.Information,
  message: `一般的な仮名遣いにそろえる場合は「${form.canonical}」を検討してください。`,
}));

const MOTION_AFTER_CONNECTIVE = /[行来帰戻]|い[くきっ]|き[たて]|かえ[るりっ]|くる/u;
const UNFINISHED_TIME_AFTER = /[、。]|[^\s、。！？!?]/u;
const CLAUSE_START_AFTER_TIME = /[、，]|\p{Script=Han}|まず|すぐ|すでに|もう|じっくり|ゆっくり|そっと|まだ/u;
const ACTION_CONTINUATION = /$|[、。！？!?」』]|座|立|帰|待|休|見|読|話|歩|遊|走|運|乗|使|置|取|持|食|飲|開|閉|進|渡|決|調|確/u;
const REQUEST_END = /ます|ません|まし|る|た|て|ける|れば/u;

const RENYO_BEFORE_LEFT_TURN =
  /置き|詰め|入れ|載せ|広げ|閉め|開け|付け|出し|消し|巻き|着|脱ぎ|掛け|かけ|止め|流し|降ろし|運び|留め|積み|読み|飲み|待ち/u;
const DIRECT_QUESTION_BEFORE = /た|った|いた|いる|した|する|られた|ない|だった/u;

const OMISSION_ENTRIES = [
  // 一音節の語幹は「や／て」のように動詞として認識されないため、
  // 対象の「を」と後続する接続表現を両方とも確認する。副詞「やたら」は除く。
  ...compileForms(['や', 'も', 'ぬ', 'ふ', 'ひろ', 'もちかえ'].flatMap(stem =>
    ['て', 'た'].map(ending => ({
      canonical: stem + 'っ' + ending,
      before: /を/u,
      after: ending === 'て'
        ? /から|くれ|ください|み[るたて]|しま|お[くきい]/u
        : /ところ|の[でには]|こと|とき|時|あと|後|[、。！？!?」』]|$/u,
      severity: DiagnosticSeverity.Information,
    }))
  ), omit('っ')),
  ...compileForms(['持っ', '取っ', '買っ', '拾っ', '背負っ', '引っ張っ', '運ん', '呼ん', '積ん'].map(stem => ({
    canonical: `${stem}${stem.endsWith('ん') ? 'で' : 'て'}`, after: MOTION_AFTER_CONNECTIVE,
  })), omit('てで')),
  ...compileForms([{ canonical: 'うちに', before: /ない|なかった|れる|温かい|暖かい|熱い|冷たい|明るい|若い|早い|寒い/u, after: CLAUSE_START_AFTER_TIME }], omit('うち')),
  ...compileForms([{ canonical: 'かすかに', after: /聞|見|香|匂|光|鳴|感|覚|残|揺|動|響|開/u }], omit('か')),
  ...compileForms(['やわらかく', 'やわらかい', 'やわらかな'].map(canonical => ({
    canonical, after: /$|[、。]|になる|なる|して|する|煮|仕上|茹|食|焼|持|感|表|材|布|光|色|声|風/u,
  })), omit('ら')),
  ...compileForms(['取り外せ', '取り外し', '取り外す'].map(canonical => ({
    canonical, after: VERB_END,
  })), omit('外')),
  ...compileForms([{ canonical: 'っぱなし', before: RENYO_BEFORE_LEFT_TURN, after: /に|で|の|は|を|[、。]|$/u }], omit('っ')),
  ...compileForms([{ canonical: 'します', before: /直|渡|返|消|外|探|示|貸|戻|整理|記入|確認|点検|準備|登録|調整/u, after: /$|[。！？!?」』]|[ねよ](?:$|[。！？!?])/u }], omit('ま')),
  ...compileForms([{
    canonical: 'つもり',
    before: /(?:帰り[には]|これから|明日|あとで|後で|来週|今度|次回|後日)[^\s。！？!?]{0,24}[るくぐすむぶつうぬ]/u,
    after: /だ|です|でし|である|[、。]/u,
    severity: DiagnosticSeverity.Information,
  }], omit('つ')),
  ...compileForms(['選べば', '書けば', '読めば', '飲めば', '聞けば', '行けば', '歩けば'].map(canonical => ({
    canonical, after: /よい|いい/u,
  })), omit('ば')),
  ...compileForms([{ canonical: '澄ませる', before: /耳を/u, after: /$|[、。！？!?」』]|と|よう/u }], omit('せ')),
];

const TYPING_ENTRIES = [
  ...compileForms(['向かい合って', '向き合って', '並んで', '競い合って', '話し合って', '見合わせて', 'ぬぐい取', 'すくい取'].map(canonical => ({
    canonical, after: canonical.endsWith('取') ? /る|った|って|ります|り/u : ACTION_CONTINUATION,
  })), transpose),
  ...compileForms([{ canonical: 'のか', before: DIRECT_QUESTION_BEFORE, after: /[、，](?:誰|分|わか|調|尋|確認|考|検討|判断|気|教|聞)/u }], transpose),
  ...compileForms([
    { canonical: 'たびに', before: /る|く|ぐ|す|む|ぶ|つ|う|ぬ/u, after: UNFINISHED_TIME_AFTER },
    { canonical: 'とりわけ', after: /\p{Script=Han}|[、。]|[あお]たたか|[あお]お/u },
    { canonical: 'とりあえず', after: /\p{Script=Han}|[、。]/u },
  ], repeat),
  ...compileForms([{ canonical: '瞬く間', after: /に|で|の/u }], anticipate),
  ...compileForms([
    { canonical: 'かみくだいて', after: /説明|述|話|伝|教|[、。]/u },
    { canonical: '砕いて', after: /説明|混|焼|入|食|加|[、。]/u },
    { canonical: 'くだいて', after: /混|焼|入|食|加|[、。]/u },
  ], repeatWithoutVoicing),
  ...compileForms([
    { canonical: 'いただけ', before: /[てで]|お読み|お聞き|ご覧/u, after: REQUEST_END },
    { canonical: 'いただき', before: /[てで]|お読み|お聞き|ご覧/u, after: REQUEST_END },
    { canonical: 'いただく', before: /[てで]|お読み|お聞き|ご覧/u, after: JAPANESE_NOUN_END },
  ], substitute(['ただ'])),
];

const POLITE_STATEMENT_END = /$|[\r\n。．！？!?」』）)]|(?:ね|よ|か|よね)(?=$|[\r\n。．！？!?」』])|ので|から|が[、，]|けれど/u;
const REQUEST_BEFORE = /[てで]|(?:お|ご|御)\p{Script=Han}{1,8}[いきぎしじちにびみりえけげせぜねべめれ]?/u;
const POLITE_CONTINUATIVE: WordUsagePreceding = {
  accepts: token => token === undefined || token.pos === '記号' ||
    token.pos === '動詞' && token.conjugationForm.startsWith('連用'),
  withoutTokens: /^$|[、。，！？!?「『\r\n]$|(?<!お願)[いきぎしじちにびみりえけげせぜてでねべめれ]$|(?<!\p{Script=Han})[見出着来]$/u,
};
const POLITE_ACTION_NOUN: WordUsagePreceding = {
  accepts: token => token?.posDetail1 === 'サ変接続',
  withoutTokens: /(?:\p{Script=Han}{2}|お願い)$/u,
};

/** 「ます」に過去形などにある「し」が混じる。 */
function* mixMasuForms(canonical: string) {
  if (canonical.endsWith('ます')) yield canonical.slice(0, -1) + 'しす';
}

const HIRAGANA_VOWELS = [
  ['あ', /[あかがさざただなはばぱまやらわ]/u],
  ['い', /[いきぎしじちぢにひびぴみり]/u],
  ['う', /[うくぐすずつづぬふぶぷむゆる]/u],
  ['え', /[えけげせぜてでねへべぺめれ]/u],
  ['お', /[おこごそぞとどのほぼぽもよろを]/u],
] as const;

/** ローマ字入力で後ろの音節の母音が紛れ込む場合を、丁寧語尾の途中に限って扱う。 */
function* intrudingVowel(canonical: string) {
  const ending = /(?:ました|ません)$/u.exec(canonical);
  if (!ending) return;
  for (let index = ending.index + 1; index < canonical.length; index++) {
    const vowel = HIRAGANA_VOWELS.find(([, syllables]) => syllables.test(canonical[index]))?.[0];
    if (vowel && vowel !== canonical[index] && vowel !== canonical[index - 1]) {
      yield canonical.slice(0, index) + vowel + canonical.slice(index);
    }
  }
}

function* politeEndingIntrusions(canonical: string) {
  yield* mixMasuForms(canonical);
  yield* intrudingVowel(canonical);
}

function* politeAuxiliaryVariants(canonical: string) {
  yield* mixMasuForms(canonical);
  yield* repeat(canonical);
}

function* omitPastMarker(canonical: string) {
  if (canonical.endsWith('ました')) yield canonical.slice(0, -1);
}

function* politePastVariants(canonical: string) {
  yield* omitPastMarker(canonical);
  yield* intrudingVowel(canonical);
}

// 動詞の連用形まで確定できたときは、動詞そのものを列挙せず丁寧語尾の誤入力を調べる。
// 「ませ」は依頼、「した」は謙譲表現、「まし」は入力途中でも使うため補わない。
function* mistypedEnding(canonical: string) {
  yield* repeat(canonical);
  yield* transpose(canonical);
  yield* substitute(['ただ', 'しじ', 'ょよ', 'うぅ'])(canonical);
  // 「また」は副詞との区別を含めた専用の判定で扱う。
  if (canonical === 'ました') return;
  for (let i = 1; i < canonical.length - 1; i++) {
    yield canonical.slice(0, i) + canonical.slice(i + 1);
  }
}

const MASU_LOSSES = [omit('ま'), substitute(['すう'])];

/** 補助動詞に続く「ます」の一字脱落と、ローマ字の子音が欠けた表記を作る。 */
function* auxiliaryMasuLosses(canonical: string) {
  const prefix = canonical.slice(0, -'ます'.length);
  for (const generate of MASU_LOSSES) {
    for (const variant of generate('ます')) {
      // 「いす」は家具の名前なので、短い連鎖からは判定しない。
      if (prefix + variant !== 'いす') yield prefix + variant;
    }
  }
}

const POLITE_ENTRIES = [
  // 同じ誤記になる「ます」と「します」は、接続する語の種類で候補を選ぶ。
  ...compileForms([{
    canonical: 'ます', excludeBefore: /いたし|ござい/u, after: POLITE_STATEMENT_END, preceding: POLITE_CONTINUATIVE,
  }], politeAuxiliaryVariants),
  ...compileForms([{ canonical: 'します', after: POLITE_STATEMENT_END, preceding: POLITE_ACTION_NOUN }], typingVariants('', ['しますす'])),
  ...compileForms([{ canonical: 'しました', after: POLITE_STATEMENT_END, preceding: POLITE_ACTION_NOUN }], substitute(['しぃい'])),
  ...compileForms(['ました', 'ません', 'ましょう'].map(canonical => ({
    canonical,
    excludeBefore: /いたし|ござい/u,
    after: POLITE_STATEMENT_END,
    preceding: {
      accepts: (token: Token | undefined) => token?.pos === '動詞' && token.conjugationForm === '連用形',
    },
  })), mistypedEnding),
  ...compileForms([{
    canonical: 'ました', excludeBefore: /いたし|ござい|[割わ]り|[積つ]み|[嵩か]さ/u, after: /[。！？!?]/u,
    preceding: {
      accepts: token => token?.pos === '動詞' && token.conjugationForm.startsWith('連用'),
      withoutTokens: /(?:塗り|ぬり|書き|読み|送り|戻り|話し|連絡し|確認し|走り|作り|入れ|食べ|見|持ち|終わり|始まり|頼み|歩き)$/u,
    },
  }], politePastVariants),
  ...compileForms(['います', 'おります', 'おきます', 'いただきます', '頂きます', 'もらいます', 'くださいます', '下さいます'].map(canonical => ({
    canonical, before: /[てで]/u, after: POLITE_STATEMENT_END,
  })), auxiliaryMasuLosses),
  ...compileForms(['ありがとう', 'おめでとう', 'おはよう'].map(canonical => ({
    canonical, after: /ございます|ございました/u,
  })), typingVariants('う')),
  ...compileForms(['いたします', 'いたしました', 'いたしません'].map(canonical => ({
    canonical, after: POLITE_STATEMENT_END,
  })), typingVariants('ま', [], politeEndingIntrusions)),
  ...compileForms(['ございます', 'ございました', 'ございません'].map(canonical => ({
    canonical, after: POLITE_STATEMENT_END,
  })), typingVariants('いま', [], politeEndingIntrusions)),
  ...compileForms(['いたしました', 'ございました'].map(canonical => ({
    canonical, after: /[。！？!?]/u,
  })), omitPastMarker),
  // 「服が濡れてくさい」のような臭気の記述は別の意味。「くだいさ」は既存の依頼表記規則で扱う。
  ...compileForms(['ください', '下さい'].map(canonical => ({
    canonical, before: REQUEST_BEFORE, after: POLITE_STATEMENT_END,
  })), typingVariants('い', ['くだいさ'], substitute(['くぐ', 'ただ', 'さざ', 'いぃ']))),
];

const NEGATIVE_PAST_FOLLOW = /$|[\r\n、。，．！？!?」』）)]|ら|り|が|ので|のに|から|けれど|こと|ため|と(?:き|いう|思|聞)|って|\p{Script=Han}/u;
const NEGATIVE_CONDITION_FOLLOW = /$|[\r\n、。，．！？!?」』）)]|ならない|いけない|よい|いい|だめ|\p{Script=Han}/u;
const NEGATIVE_STEM: WordUsagePreceding = {
  accepts: token => token !== undefined && (
    token.pos === '動詞' && (token.conjugationForm.startsWith('未然') ||
      token.conjugation.startsWith('五段') && token.conjugationForm === '命令ｅ') ||
    (token.pos === '形容詞' || token.baseForm === 'たい') && token.conjugationForm.startsWith('連用') && token.surface.endsWith('く') ||
    token.baseForm === 'だ' && token.surface === 'で'
  ),
  withoutTokens: /[かがさざただなはばぱまやらわえけげせてでねべめれいきぎしじちにひびぴみりく]$/u,
};

const EXISTENCE_SUBJECT: WordUsagePreceding = {
  accepts: token => NEGATIVE_STEM.accepts(token) || token?.pos === '助詞' && /^[がはも]$/u.test(token.surface),
  withoutTokens: /[かがさざただなはばぱまやらわえけげせてでねべめれいきぎしじちにひびぴみりくも]$/u,
};

const NEGATIVE_STEM_WITHOUT_CASE: WordUsagePreceding = {
  ...NEGATIVE_STEM,
  withoutTokens: /[かさざただなばぱまやらわえけげせてでねべめれいきぎしじちにひびぴみりく]$/u,
};

function compileNegativePast(preceding: WordUsagePreceding, generate: GenerateVariants) {
  return compileForms([
    { canonical: 'なかった', after: NEGATIVE_PAST_FOLLOW, preceding },
    // 「いながった」では「いな」が別の動詞としてひとかたまりになるため、人の存在を表す形も照合する。
    ...['いなかった', '居なかった'].map(canonical => ({
      canonical, before: /^|[\r\n、。！？!?がはもにてで]/u, after: NEGATIVE_PAST_FOLLOW, requireTokenStart: true,
    })),
  ], generate, true);
}

const NEGATIVE_ENTRIES = [
  // 「話がながった」では「長かった」も考えられるため、格助詞から直接続く形は促音脱落だけを見る。
  ...compileNegativePast(EXISTENCE_SUBJECT, omit('っ')),
  ...compileNegativePast(NEGATIVE_STEM_WITHOUT_CASE, substitute(['かが'])),
  ...compileForms([{ canonical: 'なければ', after: NEGATIVE_CONDITION_FOLLOW, preceding: NEGATIVE_STEM }], substitute(['ばは'])),
];

/** 後ろの仮名に進む直前、すでに打った近くの仮名を再入力する場合を扱う。 */
function* repeatIntoFollowingMora(canonical: string) {
  for (let index = 1; index < canonical.length; index++) {
    for (const kana of canonical.slice(Math.max(0, index - 2), index)) {
      yield canonical.slice(0, index) + kana + canonical.slice(index);
    }
  }
}

const YOUNI_PRECEDING: WordUsagePreceding = {
  accepts: token => token !== undefined && (
    token.pos === '動詞' && token.surface === token.baseForm ||
    token.pos === '助動詞' && /^(?:ない|たい|た)$/u.test(token.baseForm) && token.surface === token.baseForm
  ),
  withoutTokens: /(?:ない|たい|た|[うくぐすつぬぶむる])$/u,
};

const CONNECTION_ENTRIES = compileForms([{
  canonical: 'ように', after: /$|[^A-Za-z0-9_]/u, preceding: YOUNI_PRECEDING,
}], repeatIntoFollowingMora);

export const WORD_USAGE_VARIANT_ENTRIES = [
  ...compileForms(KANJI_FORMS, SIMILAR_KANJI, true),
  ...compileForms(SUBSTITUTED_KANA_FORMS, KANA_SOUND_GROUPS),
  ...compileForms(LONG_SOUND_FORMS, LONG_SOUND),
  ...compileForms([
    { canonical: 'ここ', after: /から|まで|[はがをにのでへ、。]|$/u, severity: DiagnosticSeverity.Information },
    { canonical: 'やや', after: /遠|近|高|低|長|短|少|広|狭/u, severity: DiagnosticSeverity.Information },
  ], iterationMark),
  ...OMISSION_ENTRIES,
  ...TYPING_ENTRIES,
  ...POLITE_ENTRIES,
  ...NEGATIVE_ENTRIES,
  ...CONNECTION_ENTRIES,
];
