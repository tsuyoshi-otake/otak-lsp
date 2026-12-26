import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ANCHORED_EXPRESSIONS } from './idiomAnchoredExpressions';
import { BODY_PARTS, BODY_EXPRESSIONS } from './idiomBodyExpressions';
import { LEXICAL_VARIANTS } from './idiomLexicalVariants';
import { PROVERBS } from './idiomProverbs';
import { REACTION_SENSES } from './idiomSenses';
import { predicateForms } from './idiomVerbForms';
import { escapeRegex, ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface SlotConditions {
  before?: RegExp;
  accepted?: readonly string[];
  alternativeSuggestions?: readonly string[];
  context?: RegExp;
  literal?: RegExp;
  surface?: string;
  lexical?: boolean;
}

interface SlotEntry extends SlotConditions {
  pattern: RegExp;
  nominal: boolean;
  preferred: string;
  replacement: string;
  meaning: string;
  // 語頭から照合するときだけ、直前の語や助詞を含めた別解を捨てる。
  initial?: boolean;
  fixedWord?: readonly string[];
}

const HAN = '[\\p{Script=Han}々]';
const KANA = '[ぁ-ゖァ-ヺー]';
const WORD = '[\\p{Script=Han}々ぁ-ゖァ-ヺー]';
const SLOT = '[\\p{Script=Han}々ぁ-ゖァ-ヺー0-9０-９]{1,8}?';
// 句頭が自由な形では、前の節の一部を誤って候補に含めないよう語の形を絞る。
const NOUN = '(?:' + HAN + '{1,5}|' + KANA + '{2,7}|' + HAN + '{1,4}' + KANA + '{1,4})';
const PHRASE_NOUN = '(?:' + NOUN + '|' + HAN + '{0,3}' + KANA + '{1,4}' + HAN + '{1,4}'
  + KANA + '{0,3}|[0-9０-９]{1,4}' + HAN + '{1,3})';
const PHRASE_START = /(?<=^|[\s、，。！？!?「『（(：:]|は|が|も|に|を|と|て|で|から|なら|まるで|まさしく|いわゆる|これぞ|まさに|れば|ならば|えば|けば|げば|せば|てば|ねば|べば|めば)/;
const PROVERB_START = new RegExp('(?:' + PHRASE_START.source + '|(?<=ず|こそ|言わば|いわば|ようやく|やっと|どうにか|なんとか|何とか|ついに|とうとう))');
const END = /(?:[、，。！？!?」』）)]|$|だ|です|で(?:あ|し|[、，。]|$)|と(?:は|思|感じ|知|言|いう|考|信|して)|のよう|みたい)/;
// 句末に名詞を取る形では、格助詞・連体修飾・述語の始まりを置換の後に残す。
const PARTICLE_CONTINUATION = new RegExp('[のをがはへもやにでと](?=' + WORD + ')', 'u');
const NOMINAL_CONTINUATION = /(?:ほど|くらい|ぐらい|さえ|ばかり|だけ|しか|なんて|から|まで|より)/;
const VERBALIZING_ATTACHMENT = /(?:する|した|して|しない|します|しました)(?=[、，。！？!?」』）)]|$)/;
const NOMINAL_END = new RegExp(
  '(?:' + [END, PARTICLE_CONTINUATION, NOMINAL_CONTINUATION, VERBALIZING_ATTACHMENT]
    .map(pattern => pattern.source).join('|') + ')', 'u',
);
// 単独でも使われる名詞を片方しか確定できないときは「水の量を」など普通の連体修飾を除く。
const SAYING_END = new RegExp('(?:' + END.source + '|にな|と[呼表例教笑励戒諭]|に終わ|に帰|に(?:ほか|他)なら|に(?:す|過)ぎ|同然|そのもの|にしか|ほどの(?:差|違い)|とばかり|と受け流|で、)', 'u');
const AMBIGUOUS_SHORT_FRAGMENT = /^[ぁ-ゖ][のをがはへもやにでと][ぁ-ゖァ-ヺー]/u;
const CLAUSE_IN_NOUN = /を|[\p{Script=Han}ァ-ヺー][はがもにとでての][\p{Script=Han}ァ-ヺー]/u;
const LEADING_PARTICLE = /[はがもにをとでて][\p{Script=Han}ァ-ヺー]|^(?:まさに|まるで|まさしく|いわゆる|これぞ|ても|でも)/u;
// 命令の引用は「と提案を引っ込めた」など、発話を表す述語以外にも接続する。
const COMMAND_END = new RegExp('(?:' + END.source + '|と)');

function slot(
  left: RegExp, replacement: string, right: RegExp, preferred: string, meaning: string,
  conditions: SlotConditions = {},
): SlotEntry {
  const nominal = right === NOMINAL_END || conditions.lexical === true;
  const variants = nominal
    ? [replacement, ...(conditions.accepted ?? [])].sort((a, b) => b.length - a.length).map(escapeRegex)
    : [];
  const surfaces = [...variants, conditions.surface ?? SLOT].join('|');
  return {
    ...conditions,
    pattern: new RegExp('(' + left.source + ')(' + surfaces + ')(?=' + right.source + ')', 'gmu'),
    nominal,
    replacement,
    preferred,
    meaning,
  };
}

interface CanonicalWord {
  forms: readonly [preferred: string, ...accepted: string[]];
  surface?: string;
  lexical: boolean;
}

function phraseWord(forms: CanonicalWord['forms'], surface?: string, lexical = surface === undefined): CanonicalWord {
  return { forms, surface, lexical };
}

// 正規形を一語ずつ可変にする。他の語・助詞・活用の位置は正規形に一致することを要求する。
function phraseSlots(
  preferred: string, meaning: string, parts: readonly (CanonicalWord | RegExp)[],
  conditions: Pick<SlotConditions, 'context' | 'literal'>,
): SlotEntry[] {
  const sources = parts.map(part => part instanceof RegExp
    ? '(?:' + part.source + ')'
    : '(?:' + [...part.forms].sort((a, b) => b.length - a.length).map(escapeRegex).join('|') + ')');
  return parts.flatMap((part, index) => {
    if (part instanceof RegExp) {
      return [];
    }
    const [replacement, ...accepted] = part.forms;
    // 句末は「お湯だ」の「だ」などを候補に巻き込まないよう、最短の語境界を先に試す。
    const surface = parts[index + 1] === NOMINAL_END || parts[index + 1] === SAYING_END ? SLOT : PHRASE_NOUN;
    const before = sources.slice(0, index);
    // 読点なしの連用中止の直後でも句頭が正用形そのものなら後続語を調べる。
    // 語頭を補う検査に広げると「聞き耳」の途中を別の名詞として拾ってしまう。
    if (index > 1 && (parts[0] === PHRASE_START || parts[0] === PROVERB_START)) {
      before[0] = '(?:' + before[0] + '|(?<=[一-龠][いきぎしちびみり]))';
    }
    const entry = slot(
      new RegExp(before.join('')),
      replacement,
      new RegExp(sources.slice(index + 1).join('')),
      preferred,
      meaning,
      { ...conditions, accepted, surface: part.surface ?? surface, lexical: part.lexical },
    );
    // 別の語の全表記を索引に登録する。活用や長さの異なる表記でも必須の語が一致すればよい。
    const fixed = parts.find((word, i): word is CanonicalWord => i !== index && !(word instanceof RegExp));
    entry.fixedWord = fixed?.forms;
    if (index === 1 && (parts[0] === PHRASE_START || parts[0] === PROVERB_START)) {
      // 「作業が湯の泡」の最初の解「作業が湯」が品詞検査で落ちても「湯」を調べられるようにする。
      entry.initial = true;
      entry.pattern = new RegExp('(?=' + entry.pattern.source + ')', 'gmu');
    }
    return [entry];
  });
}

// 正規の部位と許容表記を一か所に持ち、別の部位が入った場合を共通の候補枠で調べる。
const BODY_PART_SURFACE = '(?:' + Object.values(BODY_PARTS).flat()
  .sort((a, b) => b.length - a.length).map(escapeRegex).join('|') + ')';

function bodyPartSlot(
  left: RegExp, part: keyof typeof BODY_PARTS, right: RegExp, preferred: string, meaning: string,
  conditions: Omit<SlotConditions, 'accepted' | 'surface'> = {},
): SlotEntry {
  const [replacement, ...accepted] = BODY_PARTS[part];
  return slot(left, replacement, right, preferred, meaning, { ...conditions, accepted, surface: BODY_PART_SURFACE });
}

// 形が特定できる語尾だけを置き換える。後続する助動詞は元の文に残す。
// 複数の形が同じ位置に当たるときは、受け身など、より情報の多い形を優先する。
const VERB_SURFACES = {
  passive: WORD + '{1,8}?(?:られ|われ|かれ|がれ|され|たれ|なれ|ばれ|まれ|れ)(?=る|た|て|な[いかくけ]|ます|まし|ません|ず)',
  past: WORD + '{1,8}?(?:った|いた|いだ|した|んだ|た)',
  connective: WORD + '{1,8}?(?:って|いて|いで|して|んで|て)',
  polite: WORD + '{1,8}?(?=ます|まし|ません)',
  dictionary: WORD + '{1,8}?[うくぐすつぬぶむる]',
  imperative: WORD + '{1,8}?[えけげせてねべめれろよ]',
} as const;

type VerbForm = keyof typeof VERB_SURFACES;

function verbSlots(
  left: RegExp, right: RegExp, preferred: string, meaning: string,
  forms: ReadonlyArray<readonly [form: VerbForm, replacement: string, accepted?: readonly string[]]>,
  conditions: Omit<SlotConditions, 'surface' | 'accepted'> = {},
): SlotEntry[] {
  return forms.map(([form, replacement, accepted]) =>
    slot(left, replacement, right, preferred, meaning, {
      ...conditions,
      accepted,
      surface: VERB_SURFACES[form],
    }),
  );
}

const BAIT = '(?:エビ|海老|えび|蝦)';
const CATCH = '(?:鯛|たい|タイ)';
const FISHING_VERB = /を(?:釣|つ)(?:[らりるれろ]|っ[たて])/;
const FIGURATIVE_FISHING = /利益|お礼|返礼|返って|戻って|見返り|引き出|多額|小さ[いな]|少な[いく]|投資|大き[いな]|気分|得[たる]|ことわざ|例え/;
const ACTUAL_FISHING = /釣り餌|仕掛け|竿|餌付け|釣り船|防波堤|堤防|漁港|海釣り|浜辺|養殖|釣り場|釣果/;
const NOREN_LITERAL = /店先|店頭|くぐ|軒先|刺しゅう|刺繍|布地|店名|印刷|縫い|染め|スタンプ|はんこ|判子|裂[けい]|引っ掛[けか]/;
const PICTURE_LITERAL = /(?:この|その|下の)(?:絵|イラスト)|これは|これが|写生|絵画|画家|画材|絵本|紙芝居|デッサン|描き方|描線|展示作品|見比べ|額縁/;
const BLOCKED_LIMBS = /寝袋|布団|毛布|袖口|長袖|すそ|衣装|拘束|包帯|麻痺|ギプス|手錠|かくれんぼ|はみ出|体操|箱の中|穴から|水面|水中|浴槽|潜水/;
const ANIMAL_SURFACE = /(?:犬|いぬ|イヌ|猿|さる|サル|熊|くま|クマ|虎|とら|トラ|獅子|ライオン|馬|うま|ウマ|牛|うし|ウシ|豚|ぶた|ブタ|兎|うさぎ|ウサギ|鼠|ねずみ|ネズミ|狐|きつね|キツネ|狸|たぬき|タヌキ|狼|おおかみ|オオカミ|蛙|かえる|カエル|鳥|とり|トリ)/;

// 感情を示す語と、反対の意味になる動作の活用形を組み合わせる。
// 「張った→落とした」の促音便と丁寧語を保ち、否定や仮定には適用しない。
function reactionSlots(): SlotEntry[] {
  const entries: SlotEntry[] = [];
  for (const { expressions, meanings, before, literal } of REACTION_SENSES) {
    for (const [direction, cue] of before.entries()) {
      if (!cue) continue;
      const preferred = expressions[direction];
      const forms = predicateForms(preferred);
      const prefix = new RegExp('(?:' + cue.source + ')(?:[、，]?)(?:思わず|大きく|小さく|ゆっくりと|そっと|深く|何度も|しきりに|さらに|一段と)?$', 'u');
      for (const [index, phrase] of expressions.entries()) {
        if (Math.min(index, 1) === direction) continue;
        const source = predicateForms(phrase);
        for (const i of [0, 5, 6, 2]) {
          const right = i === 2 ? /(?:ます|ました|ながら|、|，)/ : /(?!(?:まい|な[いかく]|ず|ぬ|べきではな|わけではな|ことはな|こともな|振り|ふり))/;
          entries.push({
            ...slot(/(?<![一-龯々])/, forms[i].surface, right, preferred, meanings[direction], {
              before: prefix, surface: source[i].surface,
              literal: new RegExp(literal.source + '|演技|振付|役作り|演じ|ポーズ|写真撮影|人形|イラスト|練習問題|言葉の意味|例文|という表現|とは限らない', 'u'),
            }),
            fixedWord: [source[i].surface],
          });
        }
      }
    }
  }
  return entries;
}

const ENTRIES: readonly SlotEntry[] = [
  ...reactionSlots(),
  // 慣用句が成立する語の並びと、置き換えられた語の意味のまとまりを併せて調べる。
  bodyPartSlot(/(?:猫|ねこ|ネコ)の/, '手', /も(?:借|か)りた(?:い|かっ|く)/,
    '猫の手も借りたい', '人手が足りないほど忙しい', {
      literal: /ぬいぐるみ|動物病院|獣医|ペット|肉球|足跡|前脚|後ろ脚|人形|模型|写真撮影|イラスト|かぶり物/,
    }),
  bodyPartSlot(/寝/, '耳', /に(?:水|みず)(?=だ|です|の(?:知|報|発|話|連絡|出来事)|と(?:い|言|は|思)|で[、，]|[。！？])/,
    '寝耳に水', '不意の知らせや出来事に驚く', {
      literal: /注い|水滴|コップ|シャワー|風呂|入浴|水泳|水鉄砲|水をかけ|水がかか/,
    }),
  slot(/(?:焼|や)/, 'け', /石に(?:水|みず)(?:だ|です|と(?:は|言|い)|で(?:は|し|ある)|[。！？])/,
    '焼け石に水', 'わずかな対策では効果がほとんどない', {
      surface: '(?:いた|けた|き|いている|きたての|いたばかりの)',
      literal: /加熱|実験|調理|焼き肉|石焼|蒸気|サウナ|やけど|熱湯|水をかけ|注[いぐ]|冷や/,
    }),
  slot(/(?:泣|な)きっ?/, '面', /に(?:蜂|ハチ|はち)(?:だ|です|で|と[はい言]|の|[。、！？])/,
    '泣きっ面に蜂', '悪いことが重なって起きる', {
      surface: '(?:' + BODY_PART_SURFACE + '|声|ごえ|音|涙|顔面|笑い)',
      literal: /養蜂|ハチの巣|蜂の巣|刺され|昆虫|鳴き声|飛んで|蜜蜂|ミツバチ/,
    }),
  slot(PHRASE_START, '灯台', /(?:下|もと)(?:暗|くら)し/,
    '灯台下暗し', '身近なことほど気づきにくい', {
      surface: '(?:[燈灯](?:籠|篭|火|明|油|具)|行灯|行燈|提灯|街灯|電灯|照明|ろうそく|蝋燭|懐中電灯)',
      literal: /実際に|照度|直下|光量|影が|陰が|言葉遊び/,
    }),
  slot(/(?<![第〇一二三四五六七八九十百])二の/, '足', /を(?:踏|ふ)(?:[まみむめも]|ん[だで])/,
    '二の足を踏む', '決断をためらう', {
      surface: '(?:橋|足場|一歩|歩|段|階段|脚|靴|下駄|踵|趾|爪先|指|手|頭|腰|背|肩)',
      literal: /渡[りっる]|橋脚|木橋|吊り橋|板橋|城内|街道|石段|境内|遊歩道|踏み外|踏み抜|踏み鳴ら|義足|人形|模型|体操|足元を/,
    }),
  slot(/(?<![第〇一二三四五六七八九十百])二の/, '舞',
    /(?:を(?:演[じず]|避け|繰り返)|には?な(?:ら|り|る|れ|っ)|(?:だけ)?は(?:避け|ごめん|嫌)|だ(?:ぞ|ろう|った|[。！？])|です)/,
    '二の舞', '前の人と同じ失敗をする', {
      surface: '(?:前|枚|米|幕|番|代|回|度|足|役|手|歩)',
      context: /失敗|前回|前任|失言|失態|同じ轍|繰り返|演じ|避け|ごめん|ならないよう/,
      literal: /算数|番号|数字|順番|演劇|舞台|上演|演目|歌舞伎|踊り|配役|俳優|役者|主演|劇場/,
    }),
  slot(/(?<![一-龯々])途/, '方', /に(?:暮|く)れ(?:る|た|て|ま[しす]|れば|ず|な[いかくけ])/,
    '途方に暮れる', 'どうしたらよいか分からず困る', {
      surface: '(?:端|中|上|程|路|道|先|法|報|芳|放|向)',
      literal: /日が暮|日暮れ|日没|夕暮|夕方|夕日|夕焼|空が|辺りが|年が暮|歳が暮/,
    }),
  slot(PHRASE_START, '身', /も(?:蓋|ふた|フタ)も(?:な[いかくけ]|無[いかくけ]|ありません)/,
    '身も蓋もない', '言い方があまりに直接的で含みがない', {
      surface: '(?:実|味|見|美|未|耳|目|手|底|中身|殻|具|種)',
      literal: /瓶|びん|ビン|容器|食器|鍋|箱|器の|缶|弁当|中身を|果実|果物|空っぽ|棚に|食べ|詰め/,
    }),
  slot(/後ろ/, '盾', /(?:を(?:失|得|求め|頼|探|必要)|の(?:存在|おかげ)|が(?:あ|な|必要|欲し)|と(?:な|し)|にな|なし|だ|です)/,
    '後ろ盾', '支えてくれる人や組織', {
      surface: '(?:建て|立て|縦|建|立|館|楯て|たてて|建物)',
      literal: /工事|建築|構造|間取り|建具|建て方|建て替|建物|柱|壁|家屋|模型|舞台装置/,
    }),
  slot(/(?<=の)|(?<=^|[\s、，。！？!?「『（(：:]|は|が|も|に|を|と|て|で|から)/, 'と', /ばっちり(?:を(?:食|く|受|被|こうむ)|が(?:来|く|及|降|い|回)|で|の|だ)/,
    'とばっちり', '無関係の人にまで災いが及ぶ', {
      surface: '(?:ど|た|だ|つ|ず)',
      literal: /写真|撮影|カメラ|ピント|準備は|相性|メイク|映っ|写っ|大成功|うまくいっ/,
    }),
  slot(/しっ/, 'ぺ', /返し(?:を(?:食|く|恐|受|心配|警戒|覚悟|避け)|が(?:来|く|及|待|回)|され|する|だ)/,
    'しっぺ返し', '自分のしたことに対して仕返しをされる', {
      surface: '(?:ぽ|ぱ|ぷ|ぴ|べ|ぼ|ば|び|ぶ|へ|ほ)',
      literal: /動物|尻尾|しっぽを|犬|子犬|猫|ねこ|きつね|キツネ|さる|猿|格闘|技名|必殺技|ゲーム/,
    }),
  slot(/肩の/, '荷', /(?:が|も)(?:下|降|お)り(?:る|た|て|ま[しす]|な[いかくけ]|ず|れば)/,
    '肩の荷が下りる', '責任や重圧から解放される', {
      surface: '(?:重[りし]|錘|重荷|負担|重圧|重み|足かせ|圧力|おもり)',
      context: /ほっと|ほっ[と、]|安心|安堵|気[持分]|合格|任期|退任|解決|解放|一段落|責任|済[みん]|終[了えわれ]|引[き継]|笑[み顔っ]|やっと|ようやく/,
      literal: /担[いぐ]|リュック|荷物|荷台|訓練|筋トレ|トレーニング|バーベル|ダンベル|装置|重力|治療|運搬|体操|筋肉|ベルト|リハビリ/,
    }),
  slot(/借りて(?:き|来)た/, '猫', /(?:のよう|みたい|同然|そのもの|だ|です)/,
    '借りてきた猫', '普段と違い緊張しておとなしくなる', {
      surface: ANIMAL_SURFACE.source,
      context: /おとなしい|人見知り|黙[りるっ]|静か[でなに]|口数|会話|緊張|強気|人前|初対面|初日|よそ行き|隅に座|一言も|無口|普段は/,
      literal: /から借り|ペット|飼[いっう]|散歩|しつけ|吠え|動物|獣医|犬種|首輪|訓練|保護犬|リード|写真|ぬいぐるみ/,
    }),
  // 緊迫した場面が明示された「手に水を握る」は語句ルールが扱う。
  // ここでは、その手掛かりのない定型表現と、実際に液体を手にする動作を区別する。
  slot(/(?<![一-龠々])手に/, '汗', /を(?:握|にぎ)(?:[らりるれろ]|っ[たて])/, '手に汗を握る', '緊張しながら見守る', {
    surface: '(?:水|油|雨|涙|汁|雫|あぶら|みず|しずく)',
    literal: /水[道面滴槽流]|川[辺岸]|泉|海[岸辺]|風呂|洗[いっう]|こぼ|零[れし]|飲[みむん]|運[んぶ]|すく[いうっ]|掬|砂に|注[いぐ]|両手|手のひら|握りしめ|握り締め|実験|手品|氷|水遊び|水を握って(?:顔|手|口)|(?:接戦|熱戦|緊張|息を[の呑飲]む|白熱|はらはら|ハラハラ|見守)[^。！？]{0,24}手に水|手に水を(?:握|にぎ)る(?:ほどの|ような)?(?:接戦|熱戦|展開|場面|試合)/,
  }),
  // 同音の語とその係り先を確定できた候補を、範囲が曖昧な未知語より先に処理する。
  ...LEXICAL_VARIANTS.map(({ prefix, suffix, surface, replacement, preferred, meaning, context, literal, fixedWord }) => ({
    ...slot(prefix, replacement, suffix, preferred, meaning, { surface, context, literal }),
    fixedWord,
  })),
  slot(/犬も(?:歩|ある)けば(?:棒|ぼう)/, 'に', /[当あ]た(?:[らりるれろ]|っ[たて])/, '犬も歩けば棒に当たる',
    '行動していると思いがけないことに出会う', { surface: '[をがでの]' }),
  slot(/(?:顔|かお)/, 'に', /(?:泥|どろ)を(?:塗|ぬ)[らりるれろっ]/, '顔に泥を塗る', '面目を失わせる',
    { surface: '[をがで]', literal: /泥遊び|化粧|顔料|泥パック/ }),
  slot(/(?<![\p{Script=Han}々])口/u, 'が', /(?:堅|かた)(?:[いく]|かっ|けれ)/, '口が堅い', '秘密を漏らさない',
    { surface: '[をに]', literal: /堅い(?:布|糸|紙|もので|物で|素材|食べ物)/ }),
  slot(/(?<![\p{Script=Han}々])口/u, 'を', /(?:挟|はさ)(?:[まみむめも]|ん[だで])/, '口を挟む', '途中で話に割り込む', {
    surface: 'に', context: /話|言[いうっ]|意見|交渉|相談|会議|議論|途中|議題|会話|口論|もめ|けんか|説明|発言|介入|解決/,
    literal: /箸|紙を|紙片|くわえ|加え|クリップ|袋|財布|食[べ事]|くちびる|歯で|パン|ペン|たばこ|タバコ|鉛筆/,
  }),
  slot(/(?:の|だけ|ばかり|いつも|無条件で|一方的に|やたらと|ひたすら)肩/, 'を', /(?:持|も)(?:[たちつてと]|っ[たて])/, '肩を持つ', '一方の味方をする',
    // 移動する「持ってくる」と、受益を表す「持ってくれる」を分ける。
    { surface: 'に', literal: /荷物|かばん|鞄|バッグ|担[いぐ]|運[ぶん]|持ち上|手を|肩に持って(?:[い行来]|くる|き[たてま]|こな)/ }),
  slot(/(?<![\p{Script=Han}々])足/u, 'が', /出(?:る|た|て|な|ま|ず|れ)/, '足が出る', '支出が予算を超える', {
    surface: 'を', context: /予算|費用|経費|会計|出費|代金|料金|赤字|会費|負担|送料|値段|金額|費[だ用]|単価|割り勘|精算|宿泊|金銭|追加|[一二三四五六七八九十0-9]泊/,
    literal: /歩行|足を出る血|外[にへ]|出る前/,
  }),
  slot(/(?<![\p{Script=Han}々])首/u, 'を', /(?:かし|傾)げ(?:る|た|て|れ|ま|な|ず|よ)/, '首をかしげる', '不審に思う',
    { surface: '[がに]', literal: /傾げられ|人形|可動|模型/ }),
  slot(/上/, 'を', /下への大騒ぎ/, '上を下への大騒ぎ', '大混乱する', { surface: '[もやがのにと]' }),
  slot(/(?:ぬか|糠|ヌカ)に/, '釘', NOMINAL_END, 'ぬかに釘', '働きかけても効果がない', {
    surface: '(?:かすがい|鎹|カスガイ|腕押し|念仏|説法|金槌|画鋲|ねじ|ネジ|鋲)', literal: /混入|異物|ぬか漬け|漬物/,
  }),
  slot(/豆腐に/, 'かすがい', NOMINAL_END, '豆腐にかすがい', '手応えや効き目がない', {
    surface: '(?:釘|くぎ|クギ|腕押し|念仏|画鋲|ねじ|ネジ|鋲)', literal: /料理|混入|異物|食べ|食卓|刺さ/,
  }),
  slot(/(?:猫|ねこ|ネコ)に/, '小判', NOMINAL_END, '猫に小判', '価値の分からない人に貴重なものを与えてもむだである',
    { surface: '(?:真珠|しんじゅ|シンジュ)', literal: /首輪|動物病院|装飾|誤飲|アクセサリー|飼育|飾り|ネックレス/ }),
  slot(/(?:豚|ぶた|ブタ)に/, '真珠', new RegExp(NOMINAL_END.source + '|かも'), '豚に真珠', '価値の分からない人に貴重なものを与えてもむだである',
    { surface: '(?:小判|こばん|コバン)', literal: /貯金箱|動物病院|装飾|誤飲|飼育|養豚|飾り/ }),
  slot(/(?:ちり|塵|チリ)も(?:積|つ)もれば[、，]?(?:山|やま)[とに]/, 'なる', /(?:$|[、，。！？「」『』]|[とっのよね])/,
    '塵も積もれば山となる', '小さなものも集まれば大きくなる', { surface: '(?:鳴|成|為|生|奈)る', accepted: ['成る', '為る'] }),
  slot(/(?:棚|たな)から/, 'ぼた餅', /(?:[、。，！？!?」』）)]|$|だ|です|で|と|の|に|も|を|ほど|しか|が|は|なら|らしい|みたい)/, '棚からぼた餅', '意外な幸運が訪れる',
    { surface: '(?:ぼた|牡丹)(?:持ち|持|餅ち|餠ち|モチち)' }),
  slot(/(?<![一-龠々0-9０-９])/, '三', /度目の(?:正直|しょうじき)/, '三度目の正直', '二度失敗した後で成功する',
    { surface: '[一二三四五六七八九十0-9０-９]', accepted: ['３', '3'], literal: /正直な|正直者|という題|題名|作品名/ }),
  slot(/(?<![一-龠々])/, '縁', /の(?:下|した)の(?:力持ち|力もち|ちからもち)/, '縁の下の力持ち', '人知れず皆を支える人',
    { surface: '[円園沿宴遠]' }),
  ...phraseSlots('月とすっぽん', '比べものにならないほど差がある', [
    PHRASE_START, phraseWord(['月', 'つき']), /と/,
    phraseWord(['すっぽん', 'スッポン', '鼈']), SAYING_END,
  ], {
    context: /雲泥|格段|比べもの|比べ|大違い|大差|差が|実力差|かけ離れ|掛け離れ|天と地|比較|見劣り|対照的|まるで違う|出来栄え|雲と泥/,
    literal: /天体|天文|軌道|観測|宇宙|月明かり|月と(?:太陽|星|木星|金星|火星|土星|地球)|干潮|満潮|水槽|甲羅|飼育|すっぽん鍋/,
  }),
  ...phraseSlots('水の泡', '苦労や計画がむだになる', [
    PHRASE_START, phraseWord(['水', 'みず']), /の/, phraseWord(['泡', 'あわ']), SAYING_END,
  ], {
    context: /作業|仕事|計画|時間をかけ|半日|失[うっ]|消失|努力|準備|苦労|積み重ね|台無し|無駄|むだ|徒労|成果|費や|中止|すべて|全て|何日も|せっかく|計画|手間|やり直/,
    literal: /洗剤|せっけん|石鹸|洗面|炭酸|泡立|沸騰|浴槽|水面|シャボン|化学実験|湯船|霧吹き|液滴|粒径|飛沫|吹きかけ|滴下/,
  }),
  ...phraseSlots('猿も木から落ちる', '得意な人でも失敗することがある', [
    PHRASE_START, phraseWord(['猿', 'さる', 'サル']), /も/,
    phraseWord(['木', 'き']), /から/, phraseWord(['落ち', 'おち', '転げ落ち', '滑り落ち'], SLOT),
    /(?:る|た|て|ます|まし|な[いかくけ]|ず|られ)/,
  ], {
    context: /師匠|先生|弟子|失敗|損じ|誤っ|名手|名人|熟練|落とし|達人|玄人|ベテラン|油断|失敗|ミス|しくじ|ことわざ|得意|失策|失態|腕前|(?:猿|さる|サル)も(?:木|き)から(?:滑|すべ)る/,
    literal: /動物園|飼育|サル山|猿山|観察|生息|野生|木登り|カメラで/,
  }),
  ...phraseSlots('石の上にも三年', '辛抱強く続けることで成果が出る', [
    PHRASE_START, phraseWord(['石', 'いし']), /の/, phraseWord(['上', 'うえ']), /にも/,
    phraseWord(['三年', '3年', '３年', 'さんねん']), NOMINAL_END,
  ], {
    context: /励ま|頑張|根気|練習|稽古|辛抱|我慢|がまん|年月|何年|続け|努力|継続|取り組|上達|修業|修行|信じ|続く|ことわざ|諦めず|あきらめず/,
    literal: /座禅|坐禅|石の種類|岩石|実験では|計測|バランスを取り/,
  }),
  ...phraseSlots('穴があったら入りたい', '恥ずかしくてその場から消えたい', [
    PHRASE_START, phraseWord(['穴', 'あな', '孔']), /が(?:あったら|あれば|あったなら)/,
    phraseWord(['入り', 'はいり', '入ってみ', 'はいってみ', '隠れ', 'かくれ', '潜り込み', 'もぐり込み'], SLOT),
    /た(?:い|く|かった)/,
  ], {
    context: /恥|赤面|赤く|面目|気まず|失言|いたたまれ|照れ|顔から火|羞恥|みっともな/,
    literal: /工事|地質|洞窟|洞穴|防空壕|避難|探検|地底|埋設|トンネル|調査隊|考古|作業坑/,
  }),
  ...phraseSlots('猫の手も借りたい', '非常に忙しく、誰の助けでも欲しい', [
    PHRASE_START, phraseWord(['猫', 'ねこ', 'ネコ'], ANIMAL_SURFACE.source, true), /の/, phraseWord(['手', 'て']), /も/,
    phraseWord(['借り', 'かり', 'お借り', 'おかり'], SLOT), /た(?:い|く|かった)/,
  ], {
    context: /仕込み|終わらな|開店|間に合わ|大忙し|忙し|多忙|人手|手が足り|作業|山積|ほしい|手伝|てんてこ舞い|支度|準備|残業|繁忙|目が回|開演|締め切|締切/,
    literal: /介助犬|盲導犬|犬の訓練|トレーナー|救助犬|獣医|ペット|肉球|猫の手術/,
  }),
  ...phraseSlots('寝耳に水', '不意の知らせや出来事に驚く', [
    PHRASE_START, phraseWord(['寝耳', 'ねみみ']), /に/, phraseWord(['水', 'みず']), SAYING_END,
  ], {
    context: /突然|急[なにき遽]|不意|前触れ|驚|知ら[せさ]|報告|初耳|聞い|まさか|青天の霹靂|思いがけ|予想外|仰天|寝耳/,
    literal: /プール|水泳|泳い|浴槽|シャワー|水が入|耳に入(?:れ|っ)|洗髪|入浴|耳鼻科|鼓膜|耳を洗|コップ|グラス|やかん|容器|給水|水槽|注[いぐ]/,
  }),
  ...phraseSlots('足が棒になる', '歩き続けるなどして足がひどく疲れる', [
    PHRASE_START, phraseWord(['足', '脚', 'あし'], BODY_PART_SURFACE, true), /が/,
    phraseWord(['棒', 'ぼう']), /(?:のよう)?にな(?:る|っ|り|ら|れ)/,
  ], {
    context: /歩|疲|立[ちっ]|走|探し|登山|長時間|一日中|散策|散歩|移動|行列|くたくた|へとへと|筋肉痛|重く/,
    literal: /義足|人形|ロボット|模型|部品|木工|彫刻|ギプス|手術|脱臼|けが|負傷/,
  }),
  ...phraseSlots('背に腹はかえられない', '差し迫った大切なことのために別のことを犠牲にする', [
    PHRASE_START, phraseWord(['背', 'せ']), /に/, phraseWord(['腹', 'はら']), /は/,
    phraseWord(['かえ', '代え', '替え', '換え', '変え'], SLOT), /られ(?:な[いかくけ]|ず|ぬ|ません)/,
  ], {
    context: /故障|貯金|蓄え|緊急|非常時|窮地|やむを得|仕方|切羽|せっぱ|余裕がな|他に手|ほかに|生活|手放|必要|追い詰め|やむなく|致し方|いたしかた|苦渋|最優先|緊急|迷った末|守る|苦肉|苦労|選択肢|食べるため|資金/,
    literal: /臓器|脊椎|診察|治療|腹筋|背筋|姿勢|体術|手術|マッサージ|整体|解剖/,
  }),
  ...phraseSlots('棚からぼた餅', '思いがけない幸運を得る', [
    PHRASE_START, phraseWord(['棚', 'たな']), /から/, phraseWord(['ぼた餅', 'ぼたもち', '牡丹餅', 'ぼた餠']), SAYING_END,
  ], {
    context: /思いがけ|偶然|幸運|幸い|思わぬ|大当たり|当た|当選|臨時|意外|得[たるし]|舞い込|運よく|おまけ|嬉し|喜|招待|ただで|払わず|思った/,
    literal: /お供え|砂糖|おやつ|盛り付|取り出|落ち[たるて]|拾[うっ]|並べ|食品棚|賞味期限|餅を(?:出|食|取|載|移)|菓子皿|出来たて|もち米|粒あん/,
  }),
  slot(/袖(?:すり|擦り|振り|触れ)合うも/, '他生', /の縁/, '袖すり合うも他生の縁',
    'ちょっとした出会いにも因縁がある', { accepted: ['多生'] }),
  slot(/渡る世間に/, '鬼', /は(?:な[いくか]|い[なず]|おら|いま)/, '渡る世間に鬼はない',
    '世間には情け深い人もいる', { accepted: ['おに'] }),
  slot(/地獄で/, '仏', /に(?:会|逢|遭|あ)(?:う|い|っ|わ|え)/, '地獄で仏に会う',
    '困り果てたところで助けに出会う', {
      accepted: ['ほとけ', '佛'],
      context: /助[けか]|救[いわ]|迎え|思い|気分|困[っりる]|絶望|途方に暮|道に迷|立ち往生|ありがた|出会い|窮地|有り難/,
      literal: /(?:ゲーム|映画|小説|絵本|漫画|物語|伝承|昔話)(?:では|で|の中)|地獄絵/,
    }),
  slot(/泣き(?:面|っ面|つら)に/, '蜂', NOMINAL_END, '泣き面に蜂', '悪いことが重ねて起こる',
    { accepted: ['はち', 'ハチ'], literal: /虫刺され|刺され|虫よけ|本物の|羽音|止ま[るっ]|とま[るっ]|飛[びんぶ]/ }),
  slot(/(?:猫|ねこ|ネコ)に/, '小判', NOMINAL_END, '猫に小判', '価値が分からない相手には貴重品を与えても無駄である',
    {
      accepted: ['こばん', 'コバン'],
      context: /関心.{0,5}な|興味.{0,5}な|価値|値打ち|(?:分|わ)から|贈っても|もったいな|無駄|無用|使いこなせ|宝物|高価|ことわざ|猫に(?:.{1,8})のよう/,
      literal: /餌|エサ|えさ|食べさせ|獣医|ペット用品|首輪|与えた薬|写真を撮/,
    }),
  slot(/(?:豚|ぶた|ブタ)に/, '真珠', NOMINAL_END, '豚に真珠', '価値が分からない相手には貴重品を与えても無駄である',
    {
      accepted: ['しんじゅ', 'シンジュ'],
      context: /こだわら|関心.{0,5}な|興味.{0,5}な|価値|値打ち|(?:分|わ)から|もったいな|無駄|無用|高[級価]|使いこなせ|ことわざ/,
      literal: /餌|エサ|えさ|養豚|飼料|家畜|写真を撮/,
    }),
  slot(/(?:犬|いぬ|イヌ)も歩けば/, '棒', /に[当あ](?:た[らりるれろ]|たっ)/, '犬も歩けば棒に当たる',
    '出歩くと意外な出来事に出会う', {
      accepted: ['ぼう'],
      literal: /散歩|リード|獣医|ペット|盲導犬|犬種|ぶつか|衝突/,
      context: /偶然|思[いうっ]|よう|という|幸運|災い|巡り合|予期せ|出会|外出|出歩/,
    }),
  slot(/(?:河童|かっぱ|カッパ)の/, '川流れ', NOMINAL_END, '河童の川流れ', '得意な人でも失敗することがある',
    {
      accepted: ['かわながれ', '川ながれ'],
      context: /熟練|名人|達人|専門|玄人|ベテラン|誤[るっり]|失敗|ミス|油断|見誤|得意/,
      literal: /伝説|昔話|伝承|妖怪|民話|絵本|ゲーム|相撲/,
    }),
  slot(/弘法も/, '筆', /の(?:誤り|あやまり)/, '弘法も筆の誤り', '得意な人でも失敗することがある',
    { accepted: ['ふで'] }),
  slot(/(?:溺|おぼ)れる(?:者|もの)は/, 'わら', /をも?(?:つか|掴|摑)む/, '溺れる者はわらをもつかむ',
    '追い詰められると頼りないものにもすがる', {
      accepted: ['藁', 'ワラ'],
      literal: /水難|救命|浮輪|浮き輪|溺水|救助訓練|プール/,
    }),
  ...verbSlots(/(?:濡|ぬ)れ衣を/, /(?:[、，。！？!?」』）)]|$|た|て|る|な[いかくけ]|ます|まし|ません|ず|と|気分|よう|こと|ので|から)/,
    '濡れ衣を着る／着せられる', '無実の罪や疑いを負う', [
      ['passive', '着せられ', ['きせられ', '着させられ']],
      ['past', '着た', ['きた', '着せた', 'きせた']],
      ['connective', '着て', ['きて', '着せて', 'きせて']],
      ['polite', '着', ['き', '着せ', 'きせ']],
      ['dictionary', '着る', ['きる', '着せる', 'きせる']],
    ], { literal: /雨で|乾か|びしょ濡れ|着替え|衣装|衣服/ }),
  slot(/目から/, '鱗', /が落ち(?:る|た|て|ます|まし|な[いかくけ])/, '目から鱗が落ちる',
    '見落としていたことが何かをきっかけに分かる', {
      accepted: ['うろこ', 'ウロコ'],
      alternativeSuggestions: ['うろこ'],
      context: /教(?:え|わ)|発見|気(?:づ|付)|納得|目から.{1,8}が落ち(?:る|た)(?:思い|気分|よう)|方法|説明|見方|話を聞|なるほど|理解|疑問|知って|知り|意外/,
      literal: /診察|眼科|点眼|洗眼|まぶた|コンタクトレンズ|ぬいぐるみ|目の飾り|目から(?:涙|なみだ|血|目やに|異物|ごみ|ゴミ|砂|ほこり|埃|まつ[毛げ]|睫毛)/,
    }),
  slot(PHRASE_START, '歯', /に(?:衣|きぬ)(?:を)?(?:着|き)せ(?:ぬ|な[いかくけ]|ず)/,
    '歯に衣着せぬ', '遠慮せず率直に意見を述べる', { accepted: ['は'], surface: NOUN }),
  slot(/目に入れても/, '痛', /くな[いかくけ]/, '目に入れても痛くない', '非常にかわいく思う',
    {
      accepted: ['いた'],
      context: /かわい|可愛|愛[でし]|孫|子ども|子供|幼|愛[猫犬]|家族|親[ばバ]か|溺愛/,
      literal: /眼科|点眼|洗眼|目薬|コンタクト|しみな|刺激性|試験結果/,
    }),
  ...verbSlots(/爪の(?:垢|あか)を/, /[、，]?(?:飲|の)(?:ま[なず]|み|む|め|ん[だで])/,
    '爪の垢を煎じて飲む', 'すぐれた人を見習う', [
      ['connective', '煎じて', ['せんじて']],
    ], { literal: /民間療法|成分分析|衛生実験/ }),
  slot(/(?:臍|へそ|ヘソ)で/, '茶', /を(?:沸|わ)か(?:す|し|さ|せ|そ)/, '臍で茶を沸かす',
    'ばかばかしくて話にならない', { accepted: ['ちゃ', 'お茶', 'おちゃ'] }),
  // 「鳩が豆鉄砲を食ったような顔」では主語が既にあり、「ような」は比喩の助動詞。
  // 主語を省略しても、比喩や連体修飾の部分は動物名の候補に含めない。
  slot(/(?<!(?:鳩|はと|ハト)(?:が|は|も))豆鉄砲を(?:食|く)(?:っ|らっ)た/, '鳩', /(?:のよう(?:な|に)|みたい(?:な|に)|同然|(?:の)?顔)/,
    '豆鉄砲を食った鳩', '突然のことに驚き、きょとんとする', {
      accepted: ['はと', 'ハト'],
      surface: '(?!(?:かの)?(?:よう|様|みたい|ごと|如|とき|時|かと|あとの|後の))' + SLOT,
      lexical: true,
      literal: /鳥獣|猟[銃師]|狩猟|野鳥|動物園|餌台/,
    }),
  slot(/口は(?:災い|禍|わざわい)の/, '元', NOMINAL_END, '口は災いの元', '不注意な発言は災難を招く',
    { accepted: ['もと', '基', '本', '門'] }),
  slot(/(?:取り越し|取越し|とりこし)/, '苦労', NOMINAL_END, '取り越し苦労', 'まだ起きていないことをむやみに心配する',
    { accepted: ['くろう'], context: /心配|不安|気[がに]か|気にし|懸念|考えすぎ|怖|恐|杞憂|夜も眠れ|悩|案じ|無用/ }),
  slot(/火中の/, '栗', /を(?:拾|ひろ)(?:う|い|っ|わ|え)/, '火中の栗を拾う',
    '他人のために危険を承知で引き受ける', {
      accepted: ['くり', 'クリ'],
      context: /尻込み|交渉|引き受け|覚悟|難[題航]|頼まれ|誰も|危険|巻き込ま|利害|火中の.{1,8}を拾う(?:よう|もの)/,
      literal: /焼き芋|炭火|焚[き火]|たき火|かまど|調理|BBQ/,
    }),
  slot(new RegExp(BAIT + 'で'), '鯛', FISHING_VERB, 'エビで鯛を釣る',
    '小さな出費や労力で大きな利益を得る', {
      accepted: ['たい', 'タイ'], context: FIGURATIVE_FISHING, literal: ACTUAL_FISHING,
    }),
  slot(/(?:のれん|暖簾)に/, '腕', new RegExp('(?:押|お)し(?=' + NOMINAL_END.source + ')', 'u'),
    'のれんに腕押し', '働きかけをしても手応えがない', {
      accepted: ['うで'], surface: NOUN, literal: NOREN_LITERAL,
    }),
  slot(/(?:のれん|暖簾)に/, '腕押し', NOMINAL_END, 'のれんに腕押し',
    '働きかけをしても手応えがない', {
      accepted: ['うでおし', '腕おし', 'うで押し'],
      context: /助言|忠告|異議|申し立て|意見|注意|響かな|通じな|手応え|空振り|反応|返事|返答|頼[んむ]|お願い|交渉|ことわざ/,
      literal: NOREN_LITERAL,
    }),
  slot(/絵に(?:描|か)いた/, '餅', NOMINAL_END, '絵に描いた餅',
    '実際には実現せず役に立たないもの', {
      accepted: ['もち', 'モチ'],
      context: /実現|実行|資金|予算|裏付け|構想|机上|空論|夢物語|計画倒れ|採算|確保でき|役に立た|達成/,
      literal: PICTURE_LITERAL,
    }),
  slot(/帯に短し[、，]?(?:たすき|襷|タスキ)に/, '長し', NOMINAL_END, '帯に短したすきに長し',
    'どの用途にも適さず中途半端である', { accepted: ['ながし'] }),
  slot(/木を見て[、，]?/, '森', /を見(?:ず|な[いかくけ]|ぬ)/, '木を見て森を見ず',
    '細部にとらわれて全体を見落とす', {
      accepted: ['もり', '森林'],
      context: /全体|傾向|大局|細部|細か|視野|個別|気を取られ|見逃|ことわざ|俯瞰|分類|木を見て.{1,8}を見ず(?:の状態|という)/,
      literal: /観察会|植生調査|登山道|木々|野鳥観察|観光ルート/,
    }),
  ...verbSlots(/(?:石橋|いしばし)を/, /[、，]?(?:渡|わた)(?:ら|り|る|れ|ろ|っ)/,
    '石橋をたたいて渡る', '慎重に安全を確かめて進む', [
      ['connective', 'たたいて', ['叩いて', '敲いて']],
    ], {
      context: /慎重|用心|確認|点検|念(?:のため|入り)|事前|検討|安全|リスク|警戒|堅実|手堅|不安|予防|用意周到|準備|万全|備え/,
      literal: /石造り|川幅|橋脚|橋桁|橋板|手すりの|遊歩道|試験荷重|歩行者|橋の強度|川(?:向こう|の対岸)|渓流|河原/,
    }),
  slot(/宝の/, '持ち', new RegExp('(?:腐れ|ぐされ)(?=' + NOMINAL_END.source + ')', 'u'),
    '宝の持ち腐れ', '役に立つものを持っていながら活用しない', { accepted: ['もち'], surface: WORD + '{1,4}?' }),
  slot(/宝の/, '持ち腐れ', NOMINAL_END, '宝の持ち腐れ', '役に立つものを持っていながら活用しない',
    {
      accepted: ['持ちぐされ', 'もちぐされ', 'もち腐れ'],
      context: /使わ|使い|活[か用]|利用|使ってい|出番|持ってい|しまい|しまったまま|鍵を掛|寝かせ|生か[しすせ]|役に立|放置|眠らせ/,
      literal: /宝の地図|宝探し|宝物殿|展示作品名/,
    }),
  slot(/立つ/, '鳥', /[、，]?(?:跡|あと)を(?:濁|にご)さ(?:ず|ぬ|な[いかくけ])/,
    '立つ鳥跡を濁さず', '去る者は跡を見苦しくないように始末する', { accepted: ['とり'] }),
  ...verbSlots(/長[いき](?:もの|物)には/, COMMAND_END, '長いものには巻かれろ',
    '強い勢力には逆らわないほうがよい', [
      ['imperative', '巻かれろ', ['まかれろ', '巻かれよ', 'まかれよ']],
    ], { literal: /ひも|紐|ロープ|包帯|巻尺|チューブ|素材|部品|電源コード|ホース/ }),
  slot(/弱り目に/, 'たたり目', NOMINAL_END, '弱り目にたたり目', '困っているときに不運が重なる',
    { accepted: ['祟り目', 'たたりめ', '祟りめ'] }),
  // 薬の一字が残り、ことわざを述べる形なら、未知の薬名も可変部分として照合できる。
  slot(/(?:二|２|2)階から/, '目', /(?:薬|ぐすり)(?:だ|です|である|のよう|みたい|と(?:いう|言う|評|表現))/, '二階から目薬',
    '遠回しで思うように効果が出ない', {
      accepted: ['め'], surface: WORD + '{1,5}?',
      literal: /窓から|薬箱|持ってき|取りに|薬局|おりて|持ち出|引き出し|手渡|降って|落ち|届いた|見つか|病室|階段|調剤|保管/,
    }),
  slot(/(?:二|２|2)階から/, '目薬', NOMINAL_END, '二階から目薬', '遠回しで思うように効果が出ない',
    {
      accepted: ['めぐすり', '目ぐすり'],
      context: /遠回し|もどかし|伝聞|仲介|まどろっこし|回りくど|教え|進まな|効果|実感|効き目|歯がゆ|行き届か|とても届|のよう|みたい|まるで|例え|たとえ|ことわざ/,
      literal: /窓から|薬箱|持ってき|取りに|薬局|おりて|持ち出|引き出し|手渡|降って|落ち|届いた|見つか|病室|階段|調剤|保管/,
    }),
  slot(/天は/, '二物', /を(?:与|あた)え(?:ず|ぬ|な[いかくけ])/, '天は二物を与えず',
    '一人の人に優れた資質がいくつも備わることはめったにない',
    { accepted: ['にぶつ', '２物', '2物'] }),
  ...verbSlots(/急がば[、，]?/, COMMAND_END, '急がば回れ', '急ぐときこそ安全で確実な方法を取る', [
    ['imperative', '回れ', ['まわれ', '廻れ', '迂回せよ', '回り道をせよ', '遠回りせよ', '遠回りしろ']],
  ], { literal: /標語を考え|合言葉は|号令|消防訓練/ }),
  slot(/転ば(?:ぬ|ない)先の/, '杖', NOMINAL_END, '転ばぬ先の杖', '前もって備えて失敗を防ぐ',
    {
      accepted: ['つえ'],
      context: /先に|備え|念のため|と思い|と思う|と考え|として|予備|準備|失敗|無難|対策|気をつけ|大切|事前|用意|保存|ことわざ/,
      literal: /階段|設置|取り付け|施工|介護|歩行|転倒予防|ホームセンター|バリアフリー/,
    }),
  slot(/仏の/, '顔', /も(?:三|３|3)度まで/, '仏の顔も三度まで', '寛容な人でも度重なる無礼には腹を立てる',
    { accepted: ['かお', '御顔'] }),
  slot(PHRASE_START, 'くも', /の子を散らす(?:よう(?:に|な)|かのよう|ほど)/, 'くもの子を散らす',
    '大勢がいっせいに四方に逃げ散る', {
      accepted: ['蜘蛛', 'クモ'], surface: NOUN,
      context: /逃[げが]|散[りっら]|退散|四方|一斉|いっせい|群衆|人々|騒ぎ|驚[きい]|走り|空っぽ|消え/,
      literal: /生態|野鳥|鳥の巣|観察|巣立|雛鳥|ヒナ/,
    }),
  slot(/(?:三|3|３)人寄れば[、，]?/, '文殊', /の(?:知恵|智慧|ちえ)/,
    '三人寄れば文殊の知恵', '何人かで相談すれば良い考えが出る', { accepted: ['もんじゅ', '文珠'] }),
  slot(/明日は明日の/, '風が吹く', END, '明日は明日の風が吹く', '先のことを心配しすぎない',
    {
      accepted: ['かぜが吹く', '風がふく', 'かぜがふく'],
      surface: WORD + '{1,5}?が' + VERB_SURFACES.dictionary,
      context: /気にし|思|考え|心配|仕方|失敗|明日のこと|明日には|なるよう|くよくよ|気楽|ことわざ|寝[たるよ]|切り替/,
      literal: /天気予報|予報(?:士|では|によ)|降水|雨量|気象|気圧|前線|台風|降雪|積雪/,
    }),
  slot(/人の(?:ふり|振り)見て[、，]?我が/, 'ふり', /(?:を)?(?:直|なお)(?:せ|そ|す)/,
    '人のふり見て我がふり直せ', '他人の行動を見て自分の行動を見直せ', { accepted: ['振り', '振'] }),

  slot(/(?:一|１|1)寸の虫にも/, '五分', /の(?:魂|たましい)/,
    '一寸の虫にも五分の魂', '小さく弱く見えても意地や誇りを持っている', { accepted: ['５分', '5分', 'ごぶ'] }),
  slot(/千里の道も/, '一歩', /から(?:[、，。！？!?」』）)]|$|始|と|だ|です)/,
    '千里の道も一歩から', '大きなこともまず身近な一歩から始まる', { accepted: ['１歩', '1歩', 'いっぽ'] }),
  slot(/仏作って[、，]?/, '魂', /(?:を)?入れ(?:ず|ぬ|な[いかくけ])/,
    '仏作って魂入れず', '形だけ整えて肝心な中身を欠く', { accepted: ['たましい'] }),
  slot(/早起きは/, '三文', /の(?:得|徳|とく)/,
    '早起きは三文の得', '早起きをすると何かしら良いことがある',
    { accepted: ['３文', '3文', 'さんもん'] }),
  slot(/(?:瓜|うり)の(?:つる|蔓)に/, '茄子', /は(?:な|成)ら(?:ぬ|ず|な[いかくけ])/,
    '瓜のつるに茄子はならぬ', '子は生まれながら親の性質や能力を受け継ぐ',
    { accepted: ['なす', 'ナス', 'なすび'], context: /親|素質|性格|似[たるて]|血筋|子[ど供]|受け継|遺伝|ことわざ/ }),

  bodyPartSlot(/(?:自分|自身|己)の/, '首', /を(?:絞|し)め(?:る|た|て|ます|まし|ません|な[いかくけ]|ず|れば)/,
    '自分の首を絞める', '自分の言動で自分を苦しい立場に追い込む', {
      literal: /縄|ロープ|ひも|紐|止血|帯を|テープ|ベルト|靴|足首|血流|固定|緊縛|実際に/,
    }),
  bodyPartSlot(/(?<![\p{Script=Han}々ァ-ヺー])/u, '膝', /を(?:打|う)(?:っ[たて]|[たちつてと])/,
    '膝を打つ', '納得したり名案に気づいたりする', {
      context: /答えを聞|解説を聞|納得|なるほど|得心|合点|感心|妙案|名案|分かった|わかった|腑に落ち|ひらめ[いき]|思いつ[いき]|(?:提案|意見|説明|助言)[^。！？]{0,24}(?:試作|取り[か掛]か|やってみ|作業を始|着手)/,
      literal: /ぶつけ|ぶつか|転倒|机の角|打撲|負傷|診察|関節|痛み|怪我|けが|手当|腫れ|骨折|肘打ち|格闘/,
    }),
  bodyPartSlot(PHRASE_START, '肩', /の荷(?:が|も)(?:下|降|お)り(?:る|た|て|ます|まし|な[いかくけ]|ず|れば)/,
    '肩の荷が下りる', '責任や負担から解放されて気持ちが楽になる', {
      literal: /リュック|荷台|積み荷|積荷|ベルト|荷物を下ろ|担い|荷車|運搬|裾/,
    }),
  bodyPartSlot(PHRASE_START, '耳',
    /が(?:痛|いた)(?:い|かった|く(?:なる|なった))(?:という)?(?:話|指摘|批判|批評|意見|忠告|内容|言葉)/,
    '耳が痛い', '自分の欠点を指摘されて聞くのがつらく感じる', {
      context: /図星|身に覚え|心当たり|思い当た|欠点|短所|弱点|言い返せ|苦手|自分(?:にも|自身|の)|反省|失敗|ミス|(?:指摘|忠告|批判)(?:は|も|が|には|を受|され)|たしなめ|叱ら|耳が痛|(?:痛|いた)い(?:という)?(?:指摘|批判|批評|意見|忠告|言葉)/,
      literal: /音量|騒音|イヤホン|耳鳴り|聴覚|照明|まぶし|眩し|花粉|乾燥|眼科|歯科|診察|症状|刺激|発光|目薬|酸|負傷/,
    }),
  bodyPartSlot(/(?<=には)/, '目', /が(?:無|な)(?:い|く|かった|ければ)(?![ぁぃぅぇぉゃゅょっ])/,
    '目がない', 'ある物事を非常に好む', {
      context: /甘い[物も]|甘党|甘味|お菓子|おやつ|スイーツ|好物|好[きみ]|大好き|食べ[物も]|チョコ|アイス|お酒|甘いもの/,
      literal: /人形|ぬいぐるみ|マネキン|模型|部品|首なし|魚|昆虫|からだ|体の|造形|イラスト/,
    }),
  bodyPartSlot(PHRASE_START, '手', /も(?:足|脚|あし)も(?:出|で)(?:な[いかくけ]|ず|ぬ|ません)/,
    '手も足も出ない', 'まるで歯が立たず対抗できない', { literal: BLOCKED_LIMBS }),
  bodyPartSlot(/(?:手|て)も/, '足', /も(?:出|で)(?:な[いかくけ]|ず|ぬ|ません)/,
    '手も足も出ない', 'まるで歯が立たず対抗できない', { literal: BLOCKED_LIMBS }),
  bodyPartSlot(PHRASE_START, '出鼻', /を(?:挫|くじ)(?:[かきくけこ]|い[たて])/,
    '出鼻をくじかれる', '事を始めた矢先に妨げられて勢いを失う', {
      context: /出発|始[めま]|開始|直前|一歩|門出|滑り出し|着手|発足|初日|開幕|開店|立ち上げ|早々|出よう|乗り出|初手|スタート|出だし|(?:張り切|意気込|早起き|集合場所|集合時刻)[^。！？]{0,32}(?:中止|延期|断念|打ち切|取りやめ|見送)/,
      literal: /転倒|転ん|転び|転落|怪我|けが|打撲|捻挫|骨折|診察|ぶつけ|競技中|治療|手当|湿布|腫れ|痛[みめ]/,
    }),
  bodyPartSlot(PHRASE_START, '肩', /で風を(?:切|き)(?:[らりるれろ]|っ[たて])/,
    '肩で風を切る', '得意そうに堂々と振る舞う', {
      context: /得意|威張|堂々|自慢|横柄|鼻高|偉そう/,
      literal: /自転車|バイク|滑走|疾走|風速|ヘルメット|防風/,
    }),
  bodyPartSlot(PHRASE_START, '口', /を(?:酸|す)っぱくして[、，]?(?:言|い[ういっわ]|注意|叱|伝|頼)/,
    '口を酸っぱくして言う', '同じ注意や依頼をしつこいほど繰り返す'),
  bodyPartSlot(PHRASE_START, '足', /が(?:地|じ)に(?:つ|着|付)(?:か(?:な[いかくけ]|ず|ぬ)|きません)/,
    '足が地につかない', '気持ちが浮つき、落ち着かない', {
      context: /落ち着|浮つ|浮かれ|興奮|緊張|喜び|うれし|嬉し|気[が分]|そわそわ/,
      literal: /宙づり|宙吊り|体操|柔道|正座|跳躍|着地|空中|の高さ|浮遊|ぶら下が/,
    }),
  bodyPartSlot(PHRASE_START, '顔', /から火が(?:出|で)(?:る|た|て|そう|ます|まし)/,
    '顔から火が出る', '非常に恥ずかしく感じる', {
      context: /出る(?:思い|ほど)|恥[ずを]|赤面|気まず|照れ|いたたまれ|穴があったら|面目/,
      literal: /火傷|火花|発火|ドラゴン|怪獣|ロボット|炎|爆発/,
    }),
  slot(/(?:(?:お)?金|費用|予算|経費|資金)に/, '糸目',
    /を(?:つ|付)け(?:な[いかくけ]|ず|ぬ|ません)/, '金に糸目をつけない',
    '金額を惜しまずに使う', {
      accepted: ['いとめ', '糸め', 'いと目', '上限', '歯止め', '制限', '目印', '印', '切れ目'],
      surface: '(?:糸' + WORD + '{1,4}|' + WORD + '{1,4}目)',
      literal: /紙幣|細工|お札|切り込み|刺繍|縫[いっ]|マーク|目印|見分け/,
    }),
  bodyPartSlot(/片/, '目', /を(?:つぶ|瞑)[らりるれろっ]/, '片目をつぶる', '欠点や過失を見逃す',
    { context: /大目|失敗|間違|違反|過失|不正|遅刻|許|ミス|見逃|今回|特別|今回は/ }),
  slot(/(?<![\p{Script=Han}々ァ-ヺー])/u, '羽', /を(?:伸|の)ば[さしすせそ]/, '羽を伸ばす', '自由にのびのびと休む',
    { context: /休[日暇養]|温泉|仕事を終|自由|のんびり|くつろ|旅先|気分転換|息抜き|リフレッシュ|休みを取/,
      surface: BODY_PART_SURFACE, literal: /(?:足|脚|手|腕|首|背|腰|指|膝|肘)を伸|運動|体操|筋肉|ストレッチ/ }),
  slot(/(?<![\p{Script=Han}々ァ-ヺー])/u, '力', /を(?:合|あ)わせ/, '力を合わせる', '皆で協力する',
    { context: /協力|皆|仲間|一緒|全員|協働|共同|団結|チーム|結束|協同|乗り越|完成|取り組|連携/,
      surface: BODY_PART_SURFACE, literal: /(?:手|目|眼|顔|膝|腕|肩|胸|額|指|足|肘|背中)を(?:合|あ)わせ|体操|運動|整列/ }),
  slot(/(?:犬|いぬ|イヌ)に/, '論語', SAYING_END, '犬に論語', '道理を説いても相手に通じない',
    { accepted: ['ろんご'], context: /忠告|説いて|道理|注意|聞き入れ|効き目|無駄|通じ|馬の耳|言っても|聞かせ|響か|何度|いくら/,
      surface: '(?:説教|小言|助言|教訓|念仏|経文|説法|法話|聖書|読経|教科書|お経|教え|講義|正論|戒め)', literal: /ペット|愛犬|しつけ|飼育|飼い主/ }),
  slot(PHRASE_START, '鬼', /の(?:目|眼|め)にも(?:涙|なみだ)/, '鬼の目にも涙', '冷酷に見える人にも情がある',
    { accepted: ['オニ', 'おに'], surface: NOUN, lexical: true, context: /泣|涙を|感動|厳し|強面|冷[酷た]|無情|怖|涙という|涙とは|まさに/, literal: /眼科|水族館|涙腺|動物園/ }),
  slot(PHRASE_START, '水', /を(?:得|え)た(?:魚|うお|さかな|サカナ)/, '水を得た魚', '自分に合う場で生き生きとする',
    { accepted: ['みず'], surface: NOUN, lexical: true, literal: /水槽|水族館|養殖|飼育|漁業|魚類|観察/ }),
  slot(/(?<![\p{Script=Han}々ァ-ヺー])/u, '猫', /を(?:かぶ|被)[らりるれろっ]/, '猫をかぶる', '本性を隠しておとなしく振る舞う',
    { surface: ANIMAL_SURFACE.source, context: /人前|前で|前に|おとなし|本性|取り繕|態度|ふりを|振りを|静か|普段|いつも/,
      literal: /仮面|お面|着ぐるみ|衣装|仮装|ぬいぐるみ|マスク|舞台|祭り/ }),
  slot(PHRASE_START, '雲', /の上の存在/, '雲の上の存在', '身分や実力が遠く及ばない人物',
    { accepted: ['くも'], surface: NOUN, lexical: true, context: /憧|尊敬|有名|偉大|選手|名人|作家|先生|先輩|俳優|作曲|歌手|目標|遠い|手が届|到底|及ば|大物|私に|僕に/ }),
  slot(/(?:を|は|も)/, '煙', /に(?:巻|ま)(?:[かきくけこ]|い[たて])/, '煙に巻く', '巧みな話で相手を混乱させる',
    { accepted: ['けむ', 'けむり', 'ケム'], surface: '(?:雲|霧|霞|靄|湯気|水煙|煙幕|風|塵|砂煙|くも|きり|かすみ)', context: /相手|説明|質問|話|言葉|聞き手|論[点争]|議論|記者|聴衆|ごまか|はぐらか/ }),
  ...ANCHORED_EXPRESSIONS.map(({ prefix, forms, correct, right, phrase, meaning, context, literal, surface }) => ({
    ...slot(prefix, correct[0], right, phrase, meaning, { accepted: correct.slice(1), context, literal, surface: surface?.source }),
    fixedWord: forms,
  })),
  ...BODY_EXPRESSIONS.map(([part, tail, phrase, meaning, context, literal]) =>
    bodyPartSlot(/(?:(?<=皆)|(?<![\p{Script=Han}々ァ-ヺー]))/u, part, tail, phrase, meaning, { context, literal })),
  ...PROVERBS.flatMap(({ preferred, meaning, prefix, parts, context, literal }) => {
    const words = parts.map(word => word instanceof RegExp ? word :
      'surface' in word ? phraseWord(word.forms, word.surface.source) : phraseWord(word));
    if (prefix) words.unshift(new RegExp(prefix.map(escapeRegex).join('|'), 'u'));
    // 末尾の名詞は後続の助詞や述語に食い込ませない。動詞等の活用条件は各項目に置く。
    if (!(words[words.length - 1] instanceof RegExp)) words.push(SAYING_END);
    const entries = phraseSlots(preferred, meaning, [PROVERB_START, ...words], { context, literal });
    // 可変語が一つだけでも、確定した語頭を索引に使って本文全体の再走査を避ける。
    if (prefix) for (const entry of entries) entry.fixedWord ??= prefix;
    return entries;
  }),
];

export const IDIOM_SLOT_HEADWORDS: readonly string[] = [...new Set(ENTRIES.flatMap(entry => entry.preferred.split('／')))];

// 固定語を共有する候補は一度の原文走査で絞り込む。辞書や入力ごとに正規表現を作り直さない。
const BY_FIRST_CHAR = new Map<string, { word: string; entry: SlotEntry }[]>();
for (const entry of ENTRIES) {
  for (const word of entry.fixedWord ?? []) {
    let bucket = BY_FIRST_CHAR.get(word[0]);
    if (!bucket) {
      bucket = [];
      BY_FIRST_CHAR.set(word[0], bucket);
    }
    bucket.push({ word, entry });
  }
}

function selectPhrases(text: string): Set<SlotEntry> {
  const selected = new Set<SlotEntry>();
  for (let i = 0; i < text.length; i++) {
    const bucket = BY_FIRST_CHAR.get(text[i]);
    if (!bucket) continue;
    for (const { word, entry } of bucket) {
      if (!selected.has(entry) && text.startsWith(word, i)) selected.add(entry);
    }
  }
  return selected;
}

// 二つの役割を持つことわざは、辞書の順序から逆順を生成して検出する。
const FISHING_REVERSAL = new RegExp('(' + CATCH + ')で(' + BAIT + ')(?=' + FISHING_VERB.source + ')', 'gu');

// 文脈は同じ文・括弧内の短い範囲を見る。空白は Markdown の除外にも使われる。
const CONTEXT_BOUNDARY = /[\s。！？!?「」『』（）()【】\[\]]/u;
const CONTEXT_LIMIT = 56;

export function contextAround(text: string, start: number, end: number, limit = CONTEXT_LIMIT): string {
  const leftLimit = Math.max(0, start - limit);
  const rightLimit = Math.min(text.length, end + limit);
  let left = start;
  let right = end;
  while (left > leftLimit && !CONTEXT_BOUNDARY.test(text[left - 1])) {
    left--;
  }
  while (right < rightLimit && !CONTEXT_BOUNDARY.test(text[right])) {
    right++;
  }
  return text.slice(left, right);
}

// 一文字の追加・脱落・置換、隣接した二文字の転置。短い語を別の実在語として使う場合は対象外。
function isNearSpelling(actual: string, expected: string): boolean {
  const first = Array.from(actual);
  const second = Array.from(expected);
  const lengthDifference = first.length - second.length;
  if (Math.min(first.length, second.length) < 3 || Math.abs(lengthDifference) > 1) {
    return false;
  }
  let left = 0;
  while (left < Math.min(first.length, second.length) && first[left] === second[left]) {
    left++;
  }
  let right = 0;
  while (right < Math.min(first.length, second.length) - left
      && first[first.length - right - 1] === second[second.length - right - 1]) {
    right++;
  }
  const changed = Math.max(first.length, second.length) - left - right;
  return changed <= 1 || (lengthDifference === 0 && changed === 2
    && first[left] === second[left + 1] && first[left + 1] === second[left]);
}

interface Candidate {
  start: number;
  end: number;
  replacement: string;
  alternativeSuggestions?: readonly string[];
  preferred: string;
  meaning: string;
}

// 照合だけでは語の区切りが曖昧な場合、解析済みの形態素をまたいで消さない。
function coversOnlyNominalSlot(
  tokens: readonly Token[], left: number, start: number, end: number, initial: boolean,
): boolean {
  for (let i = left; i < tokens.length && tokens[i].start < end; i++) {
    const token = tokens[i];
    if ((initial && token.start < start) || token.end > end || token.pos === '助詞' || token.pos === '助動詞'
        || (token.start > start && (token.pos === '動詞' || token.pos === '形容詞')
          && !token.conjugationForm.startsWith('連用'))) {
      return false;
    }
  }
  return true;
}

// 「ようかんだと」のように、仮名書きの名詞が終助詞と動詞に分かれることがある。
// 固定語の後から引用・比喩の直前までの二形態素が完全に収まる場合だけ再解釈する。
function isQuotedKanaNoun(text: string, tokens: readonly Token[], index: number, start: number, end: number): boolean {
  const particle = tokens[index];
  const rest = tokens[index + 1];
  return particle?.start === start && particle.posDetail1 === '終助詞'
    && rest?.start === particle.end && rest.end === end
    && (rest.pos === '動詞' || rest.pos === '名詞')
    && /^[ぁ-ゖー]{3,7}$/u.test(text.slice(start, end))
    && /^(?:だと|ですと|だった|のよう|みたい)/u.test(text.slice(end, end + 5));
}

// 正規形の一語が一致した場合に限り、慣用句と明記された引用も文脈の根拠になる。
// 「」の外の一般的な単語や、別文の「ことわざ」には反応しない。
function explicitlyNamed(text: string, start: number, end: number): boolean {
  return /(?:ことわざ|諺|慣用句|故事成語|格言)(?:の|は|に|では|でいう)?[「『][^\s「」『』。！？!?]{0,16}$/u
    .test(text.slice(Math.max(0, start - 28), start))
    || /^[^\s「」『』。！？!?]{0,16}[」』]?(?:という|と呼ばれる|の)(?:ことわざ|諺|慣用句|故事成語|格言)/u
      .test(text.slice(end, end + 28));
}

export function checkIdiomSlots(ctx: ProofreadingRuleContext, tokens: readonly Token[] = []): ProofreadingDiagnostic[] {
  // 同じ位置で文法上複数の活用に見えるときは、辞書順で最も具体的な形を採用する。
  // 正用も先に位置を確保し、後続の汎用候補が正しい活用を上書きしないようにする。
  const seenStarts = new Set<number>();
  const candidates: Candidate[] = [];
  const selected = selectPhrases(ctx.text);
  for (const entry of ENTRIES) {
    if (entry.fixedWord && !selected.has(entry)) continue;
    // ほぼすべての規則が一致しない短文では、毎回 matchAll 用の正規表現を
    // 複製しない。ヒットした場合は先頭に戻し、辞書の状態を次の文へ持ち越さない。
    if (!entry.pattern.test(ctx.text)) continue;
    entry.pattern.lastIndex = 0;
    // 同じパターンの出現位置は単調増加なので、形態素の探索も前にだけ進める。
    let tokenIndex = 0;
    for (const match of ctx.text.matchAll(entry.pattern)) {
      const [, anchor, actual] = match;
      const start = match.index + anchor.length;
      const end = start + actual.length;
      if (entry.before && !entry.before.test(ctx.text.slice(Math.max(0, start - CONTEXT_LIMIT), start))) continue;
      if (seenStarts.has(start)) {
        continue;
      }
      if (entry.replacement === actual || entry.accepted?.includes(actual)) {
        seenStarts.add(start);
        continue;
      }
      if (entry.nominal) {
        while (tokenIndex < tokens.length && tokens[tokenIndex].end <= start) tokenIndex++;
        // 「とは寝耳に水」のように一つ前の助詞を含む位置からも照合できる正用を守る。
        if (/^[はもがにでとを]/u.test(actual) &&
            (actual.slice(1) === entry.replacement || entry.accepted?.includes(actual.slice(1)))) continue;
        if (entry.fixedWord && CLAUSE_IN_NOUN.test(actual)) continue;
        if (entry.initial) {
          // 「備われば鬼に金棒」を「備われば鬼」＋「に金棒」とも読める。
          // 正用の直前に節の末尾を余分に含めた解は、形態素が未供給でも採用しない。
          if (LEADING_PARTICLE.test(actual)) continue;
          const forms = [entry.replacement, ...(entry.accepted ?? [])];
          if (forms.some(form => actual.endsWith(form) &&
              /(?:[はがをにもとでてば]|から|なら|まさに|まるで|いわゆる|[一-龠ぁ-ゖ]る)$/u.test(actual.slice(0, -form.length)))) continue;
          // 読点のない連用中止では「驚き／棚から…」などが一語のように見える。
          // 形態素の境界から正用が始まるなら、直前の述語を置換範囲に含めない。
          const prior = tokens[tokenIndex];
          if (prior?.start === start && tokens[tokenIndex + 1]?.start === prior.end &&
              forms.includes(ctx.text.slice(prior.end, end)) &&
              (prior.conjugationForm.startsWith('連用') ||
               (prior.isNoun() && /[一-龠][いきぎしちびみり]$/u.test(prior.surface)))) continue;
        }
        const safe = tokens.length > 0
          ? coversOnlyNominalSlot(tokens, tokenIndex, start, end, entry.initial === true)
          : !AMBIGUOUS_SHORT_FRAGMENT.test(ctx.text.slice(start, end + 2));
        if (!safe && !(entry.fixedWord && !entry.initial && isQuotedKanaNoun(ctx.text, tokens, tokenIndex, start, end))) {
          continue;
        }
      }
      const context = entry.context || entry.literal ? contextAround(ctx.text, start, end) : '';
      if (entry.literal?.test(context)) {
        continue;
      }
      if (entry.context && !entry.context.test(context)
          && !(entry.fixedWord && explicitlyNamed(ctx.text, start, end))
          && ![entry.replacement, ...(entry.accepted ?? [])].some(form => isNearSpelling(actual, form))) {
        continue;
      }
      seenStarts.add(start);
      // 仮名で書かれた語を訂正するときは、登録済みの仮名表記も選べるようにする。
      const kana = entry.fixedWord && /^[ぁ-ゖー]+$/u.test(actual)
        ? entry.accepted?.find(form => /^[ぁ-ゖー]+$/u.test(form))
        : undefined;
      candidates.push({
        start, end, replacement: entry.replacement,
        alternativeSuggestions: entry.alternativeSuggestions ?? (kana ? [kana] : undefined),
        preferred: entry.preferred, meaning: entry.meaning,
      });
    }
  }
  for (const match of ctx.text.matchAll(FISHING_REVERSAL)) {
    const start = match.index;
    const end = start + match[0].length;
    const context = contextAround(ctx.text, start, end);
    if (FIGURATIVE_FISHING.test(context) && !ACTUAL_FISHING.test(context)) {
      candidates.push({
        start, end, replacement: match[2] + 'で' + match[1], preferred: 'エビで鯛を釣る',
        meaning: '小さな出費や労力で大きな利益を得る',
      });
    }
  }
  // 「水のの泡」のように左右どちらの語からも同じ重複を除ける場合、編集結果ごとに一件にまとめる。
  const edits = new Set<string>();
  return candidates
    .filter(({ start }) => ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges))
    .filter(({ start, end, replacement }) => {
      while (start < end && replacement && ctx.text[start] === replacement[0]) {
        start++;
        replacement = replacement.slice(1);
      }
      while (start < end && replacement && ctx.text[end - 1] === replacement.slice(-1)) {
        end--;
        replacement = replacement.slice(0, -1);
      }
      if (!replacement && start > 0 && ctx.text[start - 1] === ctx.text[end - 1]) {
        start--;
        end--;
      }
      const key = start + ':' + end + ':' + replacement;
      if (edits.has(key)) return false;
      edits.add(key);
      return true;
    })
    .map(({ start, end, replacement, alternativeSuggestions, preferred, meaning }) => ({
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(end) },
      code: 'idiom-usage',
      severity: DiagnosticSeverity.Information,
      suggestions: [replacement, ...(alternativeSuggestions ?? [])],
      message: meaning + 'という意味なら「' + preferred + '」を検討してください。',
    }));
}
