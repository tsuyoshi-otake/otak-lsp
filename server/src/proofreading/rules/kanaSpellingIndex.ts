import { Token } from '../../../../shared/src/types';

// 仮名の種類にかかわらず、二度打ち・中抜け・転置は同じ一操作として数える。
export function* typingVariants(word: string): Iterable<string> {
  for (let i = 0; i < word.length; i++) {
    const left = word.slice(0, i);
    const right = word.slice(i + 1);
    yield left + word[i] + word[i] + right;
    if (i > 0 && (right || /[っんい]$/u.test(word))) yield left + right;
    if (right && word[i] !== right[0]) yield left + right[0] + word[i] + right.slice(1);
  }
}

// 見出し語と接続できる語尾を分け、過去・連用・否定などに同一の入力誤りを適用する。
// 同じ入力から異なる語が復元できるときは、原則として前後の条件で一意になるものだけを返す。
interface Entry {
  word: string;
  after: RegExp;
  before?: RegExp;
  needsPredicate?: boolean;
}

const index = new Map<string, Entry[]>();
const correct = new Set<string>();
const initials = new Set<string>();
let maxLength = 0;

function register(input: string, entry: Entry) {
  if (input === entry.word || input.length < 2) return;
  const choices = index.get(input) ?? [];
  if (!choices.includes(entry)) choices.push(entry);
  index.set(input, choices);
  initials.add(input[0]);
  maxLength = Math.max(maxLength, input.length);
}

// 清音・濁音・半濁音は同じ行の一文字だけを変える。原稿内の未知語にも使う。
const voicing = ['かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
  'ただ', 'ちぢ', 'つづ', 'てで', 'とど', 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ'];
const katakanaVoicing = voicing.map(group => group.replace(/[ぁ-ゖ]/gu,
  letter => String.fromCharCode(letter.charCodeAt(0) + 0x60)));
const sounds = [...voicing, 'ずづす', 'じぢし', 'おう', 'えい', 'ろる', 'っつ', 'ゅゆ', 'ょよ', 'ゃや',
  'ぁあ', 'ぃい', 'ぅう', 'ぇえ', 'ぉお'];

export function* voicingVariants(word: string): Iterable<string> {
  for (let i = 0; i < word.length; i++) {
    const groups = /[ァ-ヶ]/u.test(word[i]) ? katakanaVoicing : voicing;
    const group = groups.find(letters => letters.includes(word[i]));
    if (!group) continue;
    for (const other of group) {
      if (other !== word[i]) yield word.slice(0, i) + other + word.slice(i + 1);
    }
  }
}

function add(words: string, after: RegExp, before?: RegExp, confusable = false) {
  for (const word of words.split(' ')) {
    correct.add(word);
    const entry = { word, after, before };
    // 形容詞は語幹と活用語尾の間でも入れ替わる。連体形や否定形も同じ語幹で扱う。
    if (after === adjective && word.length >= 3 && word.endsWith('し')) {
      for (const ending of ['い', 'く']) {
        register(word.slice(0, -1) + ending + 'し', {
          word: word + ending, before,
          after: ending === 'い' ? sentence : /^(?:て|な[いかく]|[、。])/u,
        });
      }
      // 「～しい」の直前で後の「し」を先に打ったり、ローマ字の b と n を取り違えたりする。
      if (/^[ぁ-ゖ]+$/u.test(word)) {
        const stem = word.slice(0, -2);
        const ending = /^(?:い|く|かった|ければ)/u;
        if (word.length >= 4) {
          register(word.slice(0, -1), { word, before: /(?:^|[はがをてものでに、。])$/u, after: ending });
        }
        register(stem + 'しし', { word, before, after: ending });
        const row = 'ばびぶべぼ';
        const position = row.indexOf(word[word.length - 2]);
        if (position >= 0) register(stem + 'なにぬねの'[position] + 'し', { word, before, after: ending });
        // 三文字の語幹の中抜けは「し」まででは短すぎる。語尾込みで照合し、
        // 「おしい」「ましい」のように別の語・接尾辞になるものは除く。
        if (word.length === 3 && !/^[おま]/u.test(word)) {
          register(word[0] + 'しい', { word: word + 'い', after: /^(?:$|[^ぁ-ゖ]|です|もの|こと|ので|から)/u });
        }
      }
    }
    // 「じっくり」などの末尾でローマ字入力の r を落とすと「い」になる。
    // 後続の動作とつながる位置に限定し、単独の形容詞には適用しない。
    if (after === adverb && /っ[ぁ-ゖ]り$/u.test(word)) {
      register(word.slice(0, -1) + 'い', {
        word, before: /(?:^|[、。をがはにへでもとて])$/u, after: adverb, needsPredicate: true,
      });
      for (const vowel of 'らるれろ') {
        register(word.slice(0, -1) + vowel, { word, after: adverb });
      }
    }
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const head = word.slice(0, i);
      const tail = word.slice(i + 1);
      register(head + ch + ch + tail, entry);
      if (tail && word.length >= 3 && /^[ぁ-ゖ]{2}$/u.test(ch + tail[0])) {
        register(head + tail[0] + ch + tail.slice(1), entry);
      }
      if (i > 0 && (/[ぁ-ゖ]/u.test(ch) || (word.length >= 5 && /^[ぁ-ゖ]+$/u.test(head + tail))) &&
          ((tail && word.length >= 4) || /[っん]/u.test(ch) || /\p{Script=Han}/u.test(head))) {
        register(head + tail, entry);
      }
      if (confusable) {
        for (const group of sounds) {
          if (!group.includes(ch)) continue;
          for (const other of group) register(head + other + tail, entry);
        }
      }
    }
  }
}

const noun = /^(?:$|[、。！？「」『』\sがはをのもにへとでなだや]|から|まで|する|し[てたま])/u;
const adjective = /^(?:い|く|かっ|けれ|さ[がはをに]|そう|げ[になも]|が[っるり]|すぎ|み[たま]|む)/u;
const ichidan = /^(?:[るてた]|ない|ま[しすせ]|よう|られ|れば|ながら|たい|直|始|続|終)/u;
const adverb = /^(?:$|[^ぁ-ゖ]|[とにがはもをでなしすだの]|する|いる|ある|から|まで)/u;
const sentence = /^(?:$|[^ぁ-ゖ]|[がかとけねよらり]|ので|のに|から|ため|なら|ところ|もの|こと)/u;
add('はっきり まっすぐ きっぱり すんなり すばやく きっちり ぎっしり ざっくり', adverb, undefined, true);
add('なるべく なるたけ できるだけ できるかぎり', adverb, undefined, true);
add('すかさず なんとか にっこり しっかり たっぷり すっかり さっぱり', adverb, undefined, true);
add('おしゃべり おはなし ひとやすみ ひと休み', /^(?:し[たてま]|す[るれ]|を|の|に)/u, undefined, true);
add('いっしょうけんめい 思いっきり 力いっぱい せいいっぱい めいっぱい', adverb, undefined, true);
add('ぎりぎり ぴったり きっかり', /^(?:で|に|の|だ|まで|[、。])/u);
add('刺しゅう かぎ針 かぎ針編み 棒針編み', /^(?:糸|編み|[のをでがはに])/u, undefined, true);
const adverbStart = /(?:^|[、。！？「『\sはがもにをてでと]|から|もう)$/u;
// 「なるい」の連用形や名詞「しらく」は単独では直さず、後続の動作に掛かる箇所に絞る。
for (const word of ['なるべく', 'しばらく', 'たちまち', 'すっかり']) {
  for (let i = 1; i < word.length - (word === 'なるべく' ? 1 : 0); i++) {
    register(word.slice(0, i) + word.slice(i + 1), {
      word, before: adverbStart, after: /^(?:は?\p{Script=Han}|よく|すぐ|ゆっくり)/u,
    });
  }
}
// 副詞の途中で語形が切れると「しばる」「たくす」の未然形と解釈される。
// 否定や受身に続く本来の未然形を除き、別の動作や状態に直接続く位置で補う。
for (const word of ['しばらく', 'たくさん', 'まもなく', 'とても']) {
  register(word.slice(0, -1), {
    word, before: adverbStart, after: /^(?![れらせさなずぬ])(?=\S)/u, needsPredicate: true,
  });
}
register('しばら', { word: 'しばらく', before: adverbStart, after: /^(?:の間|して)/u });
// 「なるべき」の語尾を補正しない。脱落した「く」は、直後に程度や量を表す語が必要。
register('なるべ', { word: 'なるべく', after: /^(?:[一-龯]{1,2}(?:く|めに)|はやく|おそく|丁寧に|静かに|速やかに|すぐに|控えめに)/u });

// 短い副詞や接続表現の一字抜けは別の語として成立しやすい。二度打ちだけを
// 生成する語と、助詞・活用を手掛かりに脱落や転置も調べる語とを分ける。
function repeatOnly(words: string, after: RegExp) {
  for (const word of words.split(' ')) {
    correct.add(word);
    for (let i = 0; i < word.length; i++) {
      register(word.slice(0, i) + word.slice(i, i + 1) + word.slice(i), { word, after });
    }
  }
}
const clause = /^(?:$|[^ぁ-ゖ]|[はがをのにもとでしすだなあおごこそどいかまよわやきつふたくひさほめれらゆみね])/u;
repeatOnly('すぐに ついに つねに あまり どうぞ とても いつも たまに たぶん おそく ときに まるで なぜか まずは じつは とくに ときには さきに あとで やっと やがて どうか', clause);
repeatOnly('ために どうして ところで ところが とはいえ だから それで しかし そして さらに それから それなら だけど すれば ほかに として ずつ 少しずつ', clause);
repeatOnly('でした でしょう でしたら ではない ではなく だった だったら らしい はずです ことです', sentence);
repeatOnly('いただい もらっ くださっ おっしゃっ なさっ いらっしゃっ', /^[てた]/u);
repeatOnly('つなが ひろが ひっかか たちあが', /^(?:る|れ[ばる]|ら[なず]|りま|っ[てた])/u);
repeatOnly('確かめ 眺め 始め 受け 進め 比べ 続け やめ つづけ つなげ あたため', ichidan);
add('いろいろ さまざま それぞれ おのおの かれこれ もともと いよいよ たびたび だんだん どんどん つぎつぎ ゆうゆう のびのび わざわざ ときどき ますます', clause, undefined, true);
add('まったく たとえば もちろん おそらく せっかく しばらく きちんと じつのところ とりあえず あいにく ほとほと ひとまず やっぱり どうやら いつしか はたして いったん ついでに ほんのり まもなく', clause, undefined, true);
add('ひょっと きっと ほっと ぼんやり', /^(?:し|す|と|さ)/u, undefined, true);
add('かかわらず', clause, /[にも]$/u);
add('いつの間にか いつの間に のんびり ゆったり ほっそり しんみり おおよそ おおむね', clause, undefined, true);
repeatOnly('かかわる かかわって', clause);
add('かもしれない かもしれません にちがいない にすぎない わけではない', sentence);
add('あっという間 あっというま', /^(?:に|で|だ|の|[、。])/u);
add('おかげ おかげさま', /^(?:で|だ|に|を|か|と|[、。])/u, /(?:^|[^ぁ-ゖ]|[のたるうい])$/u);
register('おげ', { word: 'おかげ', after: /^(?:で|だ|か)/u, before: /[のたるうい]$/u });
add('いらっしゃ', /^(?:っ[てた]|る|いま|ら[なず]|れ[ばる])/u);
add('すみません ごめんなさい 申し訳ありません いたします', /^(?:$|[^ぁ-ゖ]|[のでがかねよと])/u, undefined, true);
add('やさし ふさわし たくまし すがすがし わかりやす うらやまし こころよ', adjective, undefined, true);
add('やさしい くわしい かなしい たのしい くるしい いそがしい なつかしい', sentence);
add('せっけん けっこん しっぽ しっぱい いたずら', /^(?:好|心|話|式|[がはをのにもとでや、。]|する|し[てたま]|$)/u, undefined, true);
add('恥ずかし 気まず まずし わずらわし', adjective, undefined, true);
add('わずか さすが たいへん', /^(?:[にはがのなでだ]|ばかり|お|[、。]|$)/u, undefined, true);
add('できる 続く 必ず', /^(?:$|[^ぁ-ゖ]|[しもとがにのか]|だけ|はず|こと|ので|そう|らしい)/u, undefined, true);
// 名詞末尾の撥音と、動詞の送り仮名を取り違えたときは後続の助詞・語尾も確かめる。
for (const word of ['せっけん', 'けっこん', 'しんぶん', 'にんじん', 'びょういん', 'としょかん', 'こうえん', 'がくえん']) {
  register(word.slice(0, -1) + 'む', { word, after: noun });
}
for (const word of ['間違え', '考え', '迎え', '答え', '数え', '教え', '伝え', '備え', '入れ替え']) {
  register(word.slice(0, -1) + 'へ', { word, after: ichidan });
}
register('片ずけ', { word: '片づけ', after: noun });
const honorific = /[ご御お]\p{Script=Han}{1,4}[ぁ-ゖ]{0,2}$/u;
add('いただき', /^(?:[、。]|ま[しすせ]|たい|\p{Script=Han})/u, honorific);
add('いただい', /^[てた]/u, honorific);
add('いただけ', ichidan, honorific);

add('あいさつ あんない おすすめ おみやげ おにぎり おまつり おてつだい おこづかい こづかい てつだい おぼえちがい かんちがい おもいちがい すれちがい まちがい うろおぼえ はなぢ みかづき いなずま ふんいき てぢか みぢか おおぜい おとうと いもうと こども かぞく ともだち ならびかた とおり ひさしぶり', noun, undefined, true);
add('たまねぎ にんじん にわとり じゃがいも きゅうり かぼちゃ だいこん ほうれんそう くだもの やさい たんぽぽ ひまわり あじさい さくらんぼ えんぴつ けしごむ もちもの しんぶん でんしゃ じてんしゃ じどうしゃ ひこうき こうえん としょかん がっこう びょういん うんどう りょうり しゃしん しごと じゅんび かくにん れんらく そうだん', noun);
add('こおり おおかみ かたつむり てんとうむし かぶとむし ふるさと まごころ むらさき みどり だいだい たまご おとうふ とうもろこし ほうれん草', noun);
add('こちら そちら あちら どちら こころ なかま みんな きょうだい いとこ おじさん おばさん おとうさん おかあさん おじいさん おばあさん', noun);
add('ようちえん ほいくえん こうばん どうぶつえん すいぞくかん びじゅつかん えいがかん こうてい こうさてん しょうがっこう ちゅうがっこう ていりゅうじょ ゆうびんきょく はくぶつかん', noun);
add('はがき 絵はがき 往復はがき 年賀はがき', noun, /(?:^|[、。をがはにでとのもてたるい])$/u, true);
add('色えんぴつ 折り紙 書き初め 送り状 日めくり 暑中見舞い 寒中見舞い お見舞い', noun);
repeatOnly('絵の具', noun);
add('しゃぼん玉 しゃぼんだま きんぎょ にんぎょう ちょきんばこ ちょうちょ ちょうちん じゅうたん じゃんけん しゅくだい', noun, /(?:^|[をはがのにもでと、。])$/u, true);
add('しゃぼんだま かくれんぼ かくれんぼう おにごっこ すべりだい ぶらんこ つみき おもちゃ おままごと あやとり すごろく じゃんけん おりがみ かみひこうき ふうせん おえかき ぬいぐるみ', noun);
add('ふきん ぞうきん せんたく せんたくもの せんたくき そうじき ほうき ちりとり ほうちょう まないた しゃもじ ちゃわん ゆのみ やかん おたま おわん おはし えぷろん てぬぐい くつした てぶくろ', noun);
add('みじん切り いちょう切り たんざく切り こぐち切り みじんぎり せんぎり', noun);
// 果物・野菜の清濁は、別の語になる場合に備え収穫や食味などの手掛かりを求める。
for (const word of 'ぶどう いちご りんご みかん もも すいか かぼちゃ きゅうり だいこん ごぼう たまねぎ じゃがいも きゃべつ ぴーまん'.split(' ')) {
  for (const variant of voicingVariants(word)) {
    register(variant, { word, after: /^(?:[はがものをでに])[^。！？\s]{0,10}(?:甘|酸|食|味|実|熟|育|摘|皮|畑|収穫|果汁|料理|煮|炒|切|刻|焼|美味|おいし)/u });
  }
}
// 拗音や促音を含む副詞。畳語の二度打ちは形を直接調べる。
add('ひょっこり どっしり しょんぼり そっと ぎゅっと さっと ずっと ちょっぴり ちゃっかり にっこり ぽっかり ぱっちり ほっこり つるっと きゅっと 思いっきり 精いっぱい', adverb);
// 量や程度を表す「～しも」では、後ろに打ち消しがある場合だけ語尾の混同を調べる。
for (const word of ['すこし', '少し', 'かならずし', '必ずし']) {
  for (const last of 'すせそ') {
    register(word.slice(0, -1) + last, { word, after: /^も[^。！？\s]{0,10}(?:な[いかく]|ぬ|ず|ません)/u });
  }
}
// 強意の接頭辞は色・向きなど後ろの語をたしかめる。
for (const prefix of ['真', 'ま']) {
  register(prefix + 'つ', { word: prefix + 'っ', after: /^(?:赤|青|白|黒|黄|暗|直ぐ|先|最中|平|正面|二つ|逆|向かい)/u });
}
add('きっかけ おしらせ はじまり おわり つづき おまもり', noun, /(?:^|[、。をがはにでとのもてたるい])$/u);
add('ひまわり あじさい たんぽぽ こすもす すみれ あさがお れんげ すいせん', /^(?:畑|園|花壇|の花)/u);
add('むらさき みどり だいだい きいろ ねずみ うぐいす さくら もも', /^色/u, /(?:^|[、。をがはにでとのもてたるいな])$/u);
add('まっくら', /^(?:な|に[な見感])/u);
add('まっしろ まっくろ まっさお まっかな まっさき まんなか きれい だいじょうぶ しあわせ たくさん ほんとう ふしぎ たいせつ たいへん じゅうぶん', noun);
add('あらかじめ かならずしも いつまでも どこでも いつでも なんでも だれでも どれでも どうしても ちょっと もっとも ほとんど ゆっくり ひっそり こっそり そっくり さっそく しっかり たっぷり すっかり さっぱり がっかり うっかり しょっちゅう じっくり すっきり とっても ずいぶん こぢんまり ようやく とうとう けっして', adverb, undefined, true);
const greeting = /^(?:$|[^ぁ-ゖ]|[とねよ]|ござ)/u;
add('ありがとう おはよう こんにちは こんばんは おめでとう さようなら', greeting);
for (const word of ['ありがとう', 'おはよう', 'おめでとう', 'さようなら']) {
  for (const variant of voicingVariants(word)) register(variant, { word, after: greeting });
}
add('たしかに まさに まことに いちどに びっくり うっとり ぐっすり', adverb, undefined, true);
add('ちょうど ちょうどよく', clause, undefined, true);
// 取り立ての「も」（「先月もすぐ」「今でもしばらく」）を副詞の一部とみなさない。
for (const word of ['もういちど', 'もういっかい', 'もうすこし', 'もうしばらく', 'もうすぐ']) {
  correct.add(word);
  for (let i = 1; i < word.length - 1; i++) {
    const before = i === 1 ? /(?:^|[、。！？「『\sはがもを])$/u : adverbStart;
    register(word.slice(0, i) + word.slice(i + 1), { word, after: clause, before });
  }
}
add('あとすこし', clause);
// 畳語は片方だけで母音を誤ることがある。「なかぬか」のように別の活用も
// 成り立つので、後続の否定・名詞修飾、または述語への接続を確認する。
for (const word of ['なかなか', 'たまたま', 'まだまだ', 'なみなみ', 'しばしば', 'そろそろ']) {
  const vowels = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'まみむめも', 'らりるれろ'];
  for (let i = 0; i < word.length; i++) {
    for (const ch of vowels.find(row => row.includes(word[i])) ?? '') {
      register(word.slice(0, i) + ch + word.slice(i + 1), {
        word, before: adverbStart, after: /^(?:の\p{Script=Han}|[^。！？\s]{1,10}な[いかく])/u,
      });
    }
  }
}
add('あたたか おいし うれし いそがし たのし かなし さびし なつかし はずかし むずかし めずらし おもしろ すばらし まぶし すずし うつくし いちじるし さむ あつ なが ひろ つよ あかる あたらし', adjective, undefined, true);
add('やわらか あわただし さわがし こころづよ よろこばし くやし くわし たのもし おそろし すさまじ', adjective, undefined, true);
add('おおき ちいさ', /^(?:い|く(?!ん)|な|かっ|けれ|さ[がはをに])/u, undefined, true);
// 「恩着せがましい」などの接尾語を保ち、光や明るさの描写に限って脱字を補う。
register('まし', { word: 'まぶし', before: /(?:光|太陽|日差し|日射し|夕日|朝日|西日|白さ|明るさ|照明|反射)[がはも]$|目に$/u, after: /^(?:い|くて|かった)/u });
register('まし', { word: 'まぶし', before: /(?:^|[、。はがをていな])$/u, after: /^い(?:光|日差し|太陽|照明|朝日|夕日)/u });
const kanjiAdjectives = '新し 美し 懐かし 恥ずかし 珍し 著し 素晴らし 紛らわし 詳し 激し 悲し 楽し 忙し 嬉し 寂し 悔し 望まし 好まし 難し 温か 暖か 明る';
add(kanjiAdjectives, adjective);
for (const stem of kanjiAdjectives.split(' ')) {
  if (stem.endsWith('し')) {
    register(stem.slice(0, -1) + 'い', { word: stem + 'い', after: sentence });
    register(stem.slice(0, -1) + 'く', { word: stem + 'く', after: /^(?:て|な[いかく]|[、。])/u });
  }
}
add('確かめ 受け止め 受け入れ 片づけ 片付け 遠ざけ 見つけ 見かけ 突き止め 考え 迎え 眺め 忘れ 続け 疲れ 教え 伝え 調べ 比べ 認め 求め 訪れ 進め まとめ あけ おぼえ でかけ のりかえ つづけ', ichidan, undefined, true);
add('知らせ 任せ 助け 支え 預け 見せ 届け 並べ 近づけ 結びつけ 追いかけ 付け加え', ichidan, undefined, true);
add('知らせ 届け 片づけ 手助け', /^(?:[をがのはにもでや]|方|先|物|済み)/u, undefined, true);
// 「づく」「ずく」は終止形とイ音便を区別して、語尾を含む転置・濁点にも対応する。
for (const stem of ['近づ', '気づ', '色づ', '根づ', '片づ', '息づ', '傷つ', 'うなず', 'つまず', 'つづ', 'ちかづ', 'かたづ']) {
  register(stem + 'ぐ', { word: stem + 'く', after: sentence });
  register(stem + 'ぐ', { word: stem + 'く', after: /^な(?:[とよね、。]|$)/u });
  register(stem.slice(0, -1) + 'い' + stem.slice(-1), { word: stem + 'い', after: /^[てた]/u });
}
// 連用形に助詞や「方」が続くときは、「終わる」のような五段動詞の語尾を補う。
for (const stem of ['終わ', '始ま', '集ま', '変わ', '繋が', '広が', '交わ', '高ま', '深ま', '重な']) {
  register(stem, { word: stem + 'り', after: /^(?:[にをのがは]|です|でした|方)/u });
}
add('つづ きづ 気づ うなず ちかづ かたづ', /^(?:く|い[てた]|か[なず]|き[まなそ]|け[るばたて])/u, undefined, true);
add('引きかえ ひきかえ さが すご 過ご', /^(?:す|し[たてまな]|さな|せば)/u);
add('ひっくり くるり ふり', /^(?:返|かえ)/u);
add('受け 書き 取り 持ち 引き 申し 踏み 差し 送り 届け 受け付け 付け 読み 乗り 振り 払い 預け', /^(?:取|入|止|継|留|出|上|下|込|渡|受|直|戻|換|付|越|寄|合|加)/u, undefined, true);
add('ぶつかっ 止まっ 集まっ 始まっ 終わっ 変わっ 思っ 使っ 戻っ 走っ 待っ 重なっ 固まっ 交わっ 関わっ 困っ 黙っ 通っ 立ち寄っ 見守っ よかっ ねむっ あつまっ がんばっ', /^[てた]/u);
add('しまって しまった もらった もらって', /^(?:$|[^ぁ-ゖ]|[からりとのい]|しま|くれ)/u, /[でて]$/u);
add('転ん 遊ん 喜ん 進ん 運ん 結ん 選ん 頼ん 休ん 並ん 読ん 飛ん 沈ん すすん ならん はこん むすん よろこん たのしん', /^[でだ]/u);
// 自立する二つの動作をつなぐ「て」は語幹ごとに復元する。
// 「見回る」と「見て回る」のように、いずれも成立する省略は登録しない。
for (const stem of ['見', '食べ', '訪ね', '尋ね', '歩い', '走っ', '巡っ', '回っ', '買っ', '行っ', '使っ', '切っ', '作っ', '書い']) {
  const after = /^(?:き[たてま]|くる|きなさい|み[たてまる]|お[きくい]|い[たてるま]|くれ[てたるま])/u;
  register(stem + 'で', { word: stem + 'て', after });
}
add('歩き回っ 飛び回っ 走り回っ 立ち止まっ 持ち帰っ 立ち上がっ 乗り換え 見直し 書き直し 読み直し 測り直し', /^[てた]/u, undefined, true);
// 送り仮名だけの欠落を、活用した語と後続する過去・接続の形から照合する。
// 「書いた」「書いて」で語幹と語尾を共有し、語頭の漢字を飛ばした候補は作らない。
const connected = /^(?:$|[、。，．！？]|から|ので|のに|とき|とこ|ため|こと|ら|り|いる|い[たま]|み[たるま]|く[だれ]|き[たま]|お[きくい]|しま[いうっ]|[一-龯])/u;
const verbStart = /(?:^|[をがへはにでとも、。てくりしず]|から|まで|再び|一度|何度も)$/u;
for (const stem of (
  '落とし 消し 直し 返し 戻し 示し 移し 流し 干し 渡し 試し 探し 記し 話し 足し 押し 写し 回し 飛ばし 残し 見返し 見逃し 取り消し 交わし ' +
  '描い 書い 聞い 引い 置い 歩い 動い 続い 抜い 拭い 巻い 解い 開い 届い 向い 覗い 気づい 気付い ' +
  '勝っ 待っ 持っ 拾っ 繕っ 買っ 売っ 撮っ 作っ 切っ 取っ 握っ 配っ 通っ 語っ 変わっ 曲がっ 回っ 止まっ 入っ ' +
  '使っ 追っ 従っ 送っ 帰っ 走っ 見つかっ 笑っ 思っ 言っ 残っ 味わっ 揃っ ' +
  '眺め 尋ね 迎え 教え 伝え 調べ 答え 決め 間違え 確かめ 備え 止め 考え 借り 広げ 整え 数え 求め 認め 誉め 受け 揃え 預け 助け 集め 納め 選ばれ 求められ'
).split(' ')) {
  for (const ending of ['た', 'て']) {
    const input = stem.slice(0, -1);
    const entry = { word: stem + ending, after: connected, before: verbStart };
    register(input + ending, entry);
    if (stem.endsWith('っ')) register(input + 'つ' + ending, entry);
  }
}
for (const stem of ['尋ね', '求め', '決め', '調べ', '止め', '認め', '確かめ', '伝え', '考え', '納め', '答え']) {
  register(stem.slice(0, -1) + 'られ', { word: stem + 'られ', before: verbStart, after: ichidan });
}
for (const stem of ['聞い', '書い', '解い', '歩い', '調べ', '作っ', '使っ', '買っ', '行っ']) {
  register(stem + 'み', { word: stem + 'てみ', before: /[をにへがで]$/u, after: /^[るたてま]/u });
}
// 読み方を表す「読み」や「〜方」は複合語の途中に含まれる。仮名同士に限定せず、漢字との転置も生成する。
for (const word of '縫い目 話し方 言い方 歩き方 泳ぎ方 読み方 書き方 使い方 走り方 作り方 過ごし方 曲がり角 問い合わせ 気づき 気付き 申し出 取り出し 取り扱い 貸し出し 貸出し 乗り換え 申し込み 奥行き 高さ 速さ 大きさ 手ぬぐい せんべい まんじゅう みじん切り 玉ねぎ にんじん りんご きのこ しっぽ しわ ほつれ 値打ち 色合い 違い 鳴き声 動き 暮らし 染め物 藍染め 木染め 漆塗り 雪かき'.split(' ')) {
  correct.add(word);
  for (const input of [...typingVariants(word), ...voicingVariants(word)]) {
    if (word.length === input.length && /[ぁ-ゖ]/u.test(input)) register(input, { word, after: noun });
  }
}
for (const head of ['燃える', '燃えない', '可燃', '不燃', '粗大', '資源', '家庭', '生']) {
  register(head + 'こみ', { word: head + 'ごみ', after: noun });
}
// 送り仮名を省く表記もある複合名詞は、欠字とせず転置・清濁だけを調べる。
// 例として「絵具」「切身」「取扱い」を保ち、「設置場所」の途中にも補わない。
for (const word of '曲げ伸ばし 足踏み 腕立て伏せ 反復横跳び 縄跳び 日焼け止め うがい薬 歯磨き粉 消しゴム 絵の具 髪留め 切り身 使い方 手入れ 見つけ方 置き場所 取り扱い'.split(' ')) {
  correct.add(word);
  for (const input of [...typingVariants(word), ...voicingVariants(word)]) {
    if (input.length === word.length) register(input, { word, after: noun });
  }
}
add('笑いながら 話しながら 歩きながら 歌いながら 走りながら 食べながら', adverb, undefined, true);
for (const stem of ['新し', '美し', '懐かし', '楽し', '嬉し', '悲し', '寂し', '興味深', 'おもしろ', '面白', '難し', '不思議', '満足']) {
  add(stem + 'そう', /^(?:に|な|です|だ)/u, undefined, true);
}
register('なて', { word: 'なって', after: /^(?:い[たるな]|しま|き[たて]|く[るれ])/u, before: /[くに]$/u });
for (const stem of ['よ', 'の', 'つ', 'と', 'す', 'あそ', 'すす', 'なら', 'はこ', 'むす', 'ころ']) {
  const before = stem.length > 1 ? /[をにへがはもてで]$/u : stem === 'す' ? /に$/u : /を$/u;
  register(stem + 'で', { word: stem + 'んで', before, after: /^(?:から|い[るたな]|き[たて]|く[るれ]|[、。]|\p{Script=Han})/u });
  register(stem + 'だ', { word: stem + 'んだ', before, after: /^(?:[後時人日]|あと|ら|り|ので|から|[。、])/u });
}
register('つなだ', { word: 'つないだ', after: sentence, before: /[をにり]$/u });
register('つなで', { word: 'つないで', after: sentence, before: /[をにり]$/u });
add('おっしゃ', /^(?:っ[てた]|る|いま|らな)/u, /(?:^|[^ぁ-ゖ]|[がはともにで])$/u);
// 連用形は中止・丁寧・希望に、イ音便・促音便は「た・て」に接続する。
// 「～ていたい。」のように希望の助動詞までを音便の誤りと取り違えない。
add('いただき', /^(?:[、。]|ま[しすせ]|たい)/u, /[をてでにし]$/u);
add('いただき', /^(?:ありがとう|感謝|御礼|お礼|恐れ入り)/u, /(?:[ご御お]\p{Script=Han}{1,4}[ぁ-ゖ]{0,2}|[てで])$/u);
add('いただい もらっ', /^[たて]/u, /[をてでにし]$/u);
// 動詞の連用形に接続する「ましょう」の誤入力は wordUsageVariants の丁寧語尾で扱う。
add('でしょう ませんでした', sentence);
for (const form of ['あります', 'おります', 'ございます', 'いたします']) {
  register(form.slice(0, -1) + 'そ', { word: form, after: /^[。．]/u, before: /[にでてがはもと]\s*$/u });
}
for (const word of ['でしょう', 'ましょう']) {
  for (const small of 'ゃゅ') {
    register(word.replace('ょ', small), { word, after: /^(?:か|ね|が|[。！？]|$)/u });
  }
}
for (const word of ['あたり', 'あたって', '際して', '応じて', '基づいて', '先立ち', '向けて']) {
  for (const variant of typingVariants(word)) {
    if (variant.length === word.length) register(variant, { word, after: /^[、，]/u, before: /に$/u });
  }
}
for (const form of ['ている', 'でいる', 'ていた', 'でいた']) {
  register(form, { word: form + 'の', after: /^(?:です|でし)/u });
}
register('なけれ', { word: 'なければ', after: /^(?:なら|なり|いけ|いか|でき)/u });
add('お越し お待ち お願い お知らせ お受け取り お届け お話し お伝え', /^(?:ください|くださ|いた[だし]|し[てま]|になる|願[えい]|いただ)/u);
add('お待ちして お願いして お知らせして お届けして お話しして お伝えして', /^(?:い[てるたま]|おり|おく|くださ)/u);
add('取り出し 書き留め 書き出し 受け取り 引き渡し 申し込み 片づけ', /^(?:[たてな]|ま[すしせ]|に|$)/u);
add('うれしかった たのしかった おもしろかった おいしかった むずかしかった さびしかった 美しかった 楽しかった 暖かかった', sentence);
register('まし', { word: 'ました', before: /[いきぎしちにびみりえけせてねべめれ]$/u, after: /^(?:ので|のに|けれど)/u });
register('まじか', { word: 'まぢか', after: /^に(?:控|迫|せま|見|感)/u });

// 動詞の一部だけを変換した時の送り仮名の抜け・転置は、複合動詞の後半や語尾を要求する。
for (const stem of ['洗い', '読み', '書き', '話し', '取り', '引き', '切り', '塗り', '買い', '持ち', '打ち', '飛び', '積み', '使い', '払い']) {
  for (const second of ['込', '直', '返', '続', '始', '替', '換', '抜', '出']) {
    const word = stem + second;
    const after = /^(?:ん[だで]|い[てた]|し[てた]|え[たてる]|け[たてる]|め[たてる]|みま|す[。の])/u;
    const before = /(?:^|[をがはにもでて、か])$/u;
    register(stem[0] + second, { word, before, after });
    register(stem[0] + second + stem[1], { word, before, after });
  }
}
for (const stem of ['直し', '乾かし', '返し', '外し', '渡し', '動かし', '探し', '写し', '移し', '掃き出し', '出し', '伸ばし', '延ばし']) {
  const after = /^(?:[。．、]|から|い[たるま]|お[いく]|もら|くれ|いただ|ください|しま|み[たるて])/u;
  const root = stem.slice(0, -1);
  for (const ending of ['た', 'て']) {
    const word = stem + ending;
    const before = /(?:^|[かをがにでてはもりきしめげえいれ、])$/u;
    for (const variant of [root + ending + 'し', root + 'っし' + ending, root + 'じ' + ending]) {
      register(variant, { word, after, before });
    }
    if (!/^[出返]/u.test(root)) register(root + ending, { word, after, before });
  }
}
for (const stem of ['並ん', '運ん', '読ん', '進ん', '頼ん', '選ん', '遊ん', '結ん']) {
  for (const end of ['だ', 'で']) {
    register(stem[0] + end + 'ん', { word: stem + end, after: /^(?:[。．、]|い[たるま]|から|くれ|お[いく])/u });
  }
}
for (const stem of ['合わ', '待ち合わ', '組み合わ', '取り合わ', '問い合わ', '並べ替', '取り換', '差し替', '入れ替']) {
  const word = stem + (stem.endsWith('わ') ? 'せ' : 'え');
  register(stem, { word, after: /^(?:[てた](?:い[るたま]|[。．、]|くれ|もら)|ま[しせす])/u });
}
for (const word of ['並べ替え', '差し替え', '組み替え', '受け付け', '取り付け', '取り扱い', '引き受け', '駆け上がっ']) {
  add(word, /^(?:[てたる]|ま[しせす])/u, undefined, true);
}
for (const stem of ['洗', '待', '拾', '行', '通', '使', '走', '座', '思', '困']) {
  register(stem + 'て', {
    word: stem + 'って', before: /[にをでがてはも]$/u, after: /^(?:い[たるま]|お[いく]|み[るてた]|もら|くれ|から|干[しす])/u,
  });
}
for (const stem of ['柔らか', '温か', '暖か', '硬', '固', '熱', '冷た', '寒', '暑', '短', '長', '高', '低', '甘', '辛', '軽', '重', 'よ', 'おいし', '楽し', '美し']) {
  const word = stem + 'かった';
  register(stem + 'かつた', { word, after: sentence });
  register(stem + 'かかった', { word, before: /(?:^|[がはもてでにし、])$/u, after: sentence });
}
register('あた', { word: 'あった', before: /[がはも]$/u, after: /^[。．]/u });

// 複合語・連語での誤り。似た単独の名詞や語幹を変えないよう、接続先ごとに照合する。
add('久しぶり 久々 ひさしぶり しばらくぶり', /^(?:に|の|だ|です|であ)/u, undefined, true);
add('すみずみ', /^(?:まで|に|を|の)/u, undefined, true);
add('ごちそう', /^(?:に(?:な|する|し)|さま|様|を|だ|です|の)/u);
add('きれいに', /^(?:\p{Script=Han}|し[たてま])/u, /[をがはもにで、]$/u);
add('つもり', /^(?:だ|です|で[はしす]|の|が|なら)/u, /[うくぐすつぬぶむるた]$/u);
add('繰り上げ 繰り下げ 取り上げ 引き上げ 引き下げ 持ち上げ 差し上げ 売り上げ 打ち上げ', ichidan, undefined, true);
add('ていただけ でいただけ', /^ま(?:す|せん)か/u);
add('ておい でおい', /^[たて](?:[、。]|ので|から|くれ|くださ|ほし|ください|もら)/u);
for (const word of ['てください', 'ていただき', 'ていただけ', 'てみましょう']) {
  register(word[1] + word[0] + word.slice(2), {
    word, after: /^(?:[。．！？、]|ま[しすせ]|$)/u, before: /[いきぎしじちにびみりえけげせぜねべめれっ]$/u,
  });
}
add('漏れなく もれなく 余さず', /^(?:\p{Script=Han}|し[たてま])/u, /(?:^|[をはもにで、。])$/u);
for (const [stem, extra] of Object.entries({
  必ず: 'ら', 改め: 'た', 返り: 'え', 帰り: 'え', 通り: 'お', 残り: 'こ', 始め: 'じ', 造り: 'く', 作り: 'く',
})) {
  // 漢字の訓の末尾を送り仮名にも残した場合。名詞の「通り」「造り」等は助詞も確認する。
  register(stem[0] + extra + stem.slice(1), { word: stem, after: /^(?:[はのがをにでもてたる、。]|ま[すしせ]|\p{Script=Han})/u });
}
// 語頭一字と助詞だけでは候補にせず、語末に接続する活用・助詞を確かめる。
for (const word of ['おいた', 'おいて', 'しまった', 'しまって', 'もらった', 'もらって']) {
  register(word.slice(0, -2) + word.slice(-1), { word, before: /[てで]$/u, after: sentence });
}
for (const stem of ['いただけ', 'もらえ']) {
  register(stem.slice(0, -1) + 'ます', { word: stem + 'ます', before: /[てで]$/u, after: /^か/u });
}
for (const word of ['暑中見舞い', '寒中見舞い', '残暑見舞い', '小銭入れ', '名刺入れ', '定期入れ', '小物入れ', '封筒入れ']) {
  const at = word.length - 2;
  register(word.slice(0, at) + word.slice(at + 1), { word, after: noun });
}
// 「お＋連用形＋ください」「〜に行く」では活用に必要な仮名を一字補う。
for (const word of ['書き', '読み', '聞き', '買い', '待ち', '持ち', '使い', '送り', '選び', '取り', '話し', '渡し', '戻り', '呼び', '払い']) {
  register('お' + word[0], { word: 'お' + word, after: /^(?:くださ|願いま|いただ|下さい)/u });
  register(word[0] + 'に', { word: word + 'に', before: /を$/u, after: /^(?:行[きくっ]|来[まるたて]|出かけ)/u });
}
for (const word of ['読ん', '運ん', '選ん', '頼ん', '結ん', '休ん', '遊ん', '進ん']) {
  for (const ending of ['だ', 'で']) {
    register(word[0] + ending, {
      word: word + ending, before: /[をてにで]$/u,
      after: ending === 'だ' ? /^[。、]/u : /^(?:くれ|くださ|もら|お[いく]|い[たるま])/u,
    });
  }
}
for (const word of ['忘れ', '覚え', '調べ', '確かめ', '始め', '決め', '集め', '伝え', '教え', '受け']) {
  for (const ending of ['ず', 'て', 'た']) {
    register(word.slice(0, -1) + ending, {
      word: word + ending, before: /[をにがも]$/u,
      after: ending === 'ず' ? /^に/u : ending === 'て' ? /^(?:い[るたま]|くれ|くださ|お[くい])/u : /^[。、]/u,
    });
  }
}
for (const word of ['願い', '承り', '行い']) {
  register(word[0] + 'ます', { word: word + 'ます', before: /\p{Script=Han}{2}$/u, after: /^[。．]/u });
}
register('ごちそ', { word: 'ごちそう', before: /[をがはにで、。]$/u, after: /^(?:に(?:な|する|し)|さま|様)/u });
register('つり', { word: 'つもり', before: /(?:買う|行く|戻る|帰る|出る|休む|送る|読む|見る|食べる|する|乗る|訪れる|出かける|選ぶ|受ける|使う)$/u, after: /^(?:だ|です|で[はしす]|の|が|なら)/u });
register('はみ', { word: 'はさみ', before: /用の$/u, after: noun });
for (const word of ['詳しく', '正しく', '新しく', '楽しく', '優しく', '難しく', '珍しく', '厳しく', '美しく', '親しく']) {
  register(word[0] + 'く', { word, after: /^(?:お?\p{Script=Han}|な[りっる]|て[、も])/u });
}
for (const word of ['もう一度', 'もう一回', 'もう一人', 'もう一つ', 'もう一度だけ', '知らせ', '確かめ', '片付け']) {
  for (const form of typingVariants(word)) {
    if (form.length === word.length) register(form, { word, after: word.startsWith('もう') ? adverb : ichidan });
  }
}

// 活用形や独立した語にもなるものは、短い一致だけでは採用しない。
const valid = new Set([
  'おし', 'した', 'して', 'しまた', 'いる', 'あけて', 'かくに', 'さと', 'ほと',
  'つき', 'おもい', 'へん', 'なが', 'さむ', 'いつも', 'どこも', 'だれも', 'どれも', 'なに', 'いま', 'かない',
  'ありがとう', 'あらため', 'みじか', 'ふたり', 'しまう', 'おとと', 'くる',
  'おとおと', 'おうぜい', 'はなじ', 'とうり', 'とても', 'もっと', 'なんも', 'とって', 'きょう', 'いつで',
  '申込み', '引渡し', '受取り', '取出し', '書出し', '書留め', 'あんた', 'さす', 'しばく', 'でる', 'きと',
  'いたら', 'いった', 'いつか', '難い', '難く', 'ついてに',
]);

// 「読みたいんです」と「仕事はたいんです」の両方で「たい」が助動詞になる。
// 未登録動詞の語幹に頼らず、「たいへん」を始められる境界があるときだけ「へ」を補う。
function canRestoreTaihen(before: string, start: number, starts: ReadonlyMap<number, Token>): boolean {
  if (!before || /[\s、。！？「『（]$/u.test(before)) return true;
  // 「仕事が／たいんな」「今日は／たいんだ」の助詞が「がたい」「はた」に
  // 取り込まれた場合は直前の語も調べる。「信じ／がたい」「ありがたい」は分けない。
  const joined = starts.get(start - 1)?.surface;
  const end = joined === 'がたい' || joined === 'はたい' || joined === 'はた' ? start - 1 : start;
  for (let i = end - 1; i >= start - before.length; i--) {
    const previous = starts.get(i);
    if (!previous) continue;
    if (previous.end !== end) return false;
    if (end !== start) return previous.isNoun() || previous.pos === '副詞';
    return previous.isParticle() || previous.pos === '副詞' || previous.pos === '接続詞' ||
      (previous.surface === 'で' && previous.baseForm === 'だ');
  }
  return false;
}

// 「に＋にんじん」など、先頭を一字削ると直前の語の助詞を失う。
// また、終止形や助動詞まで一致した語句に名詞末尾の「ん」を補わない。
function crossesBoundary(
  input: string, entry: Entry, token: Token | undefined, starts: ReadonlyMap<number, Token>
): boolean {
  // 「お使い／いただき」「お手伝い／いただい」のように、直前の連用形や
  // 名詞の末尾から始まる一致は、後続語の先頭を重ねた入力ではない。
  if (!token && entry.word === input.slice(1)) return true;
  if (!token) return false;
  // 「一つずつ／つまむ」など、助詞の末尾と同じ字で次の動詞が始まる場合。
  if (token.isParticle() && token.surface === entry.word && input === entry.word + entry.word.slice(-1)) {
    const next = starts.get(token.end);
    if (next?.isVerb() && next.baseForm !== '*' && next.surface.length > 1) return true;
  }
  if ((token.isParticle() || token.pos === '助動詞') &&
      token.surface.length === 1 && entry.word === input.slice(1)) return true;
  if (input.length < entry.word.length) {
    // 「知らない」の未然形に「せ」を足して「知らせない」にしてしまうのを防ぐ。
    if (entry.after === ichidan && token.isVerb() && token.surface === input &&
        token.conjugationForm.startsWith('未然')) return true;
    const second = starts.get(token.end);
    if (entry.after === noun && token.isVerb() && second?.pos === '助動詞' &&
        second.end === token.start + input.length) return true;
    // 「いう／と」は動詞の引用・条件。「いもうと」の脱字とみなさない。
    if (entry.after === noun && token.isVerb() && token.conjugationForm === '基本形' &&
        second?.isParticle() && second.end === token.start + input.length) return true;
    // 「調査は／し／ておる」など、係助詞と用言をまたいで副詞を補わない。
    if (token.posDetail1 === '係助詞' && second?.isVerb() && second.conjugationForm.startsWith('連用')) {
      const connective = starts.get(second.end);
      if (connective?.posDetail1 === '接続助詞' && connective.end === token.start + input.length) return true;
    }
  }
  if (!entry.word.endsWith('ん') || entry.word !== input + 'ん') return false;
  if (token.surface === input) return token.pos === '助動詞' || token.conjugationForm === '基本形';
  const last = starts.get(token.end);
  return last?.pos === '助動詞' && last.end === token.start + input.length && last.conjugationForm === '基本形';
}

/** 誤入力で形態素が分割・結合されても、照合する文字数は最長の登録語に制限する。 */
export function kanaSpellingAt(
  text: string, start: number, starts: ReadonlyMap<number, Token>
): { input: string; word: string; alternative?: string } | undefined {
  const token = starts.get(start);
  // 目的語に続く一段動詞の連用形には清音の「た」が付く。名詞の「眺めだ」等は保つ。
  if (token?.isVerb() && token.conjugation.startsWith('一段') && token.conjugationForm === '連用形' &&
      token.surface.length >= 2 && /[をに]$/u.test(text.slice(Math.max(0, start - 1), start)) &&
      starts.get(token.end)?.surface === 'だ' && /^だ(?:[。．、，]|ので|から|後|こと)/u.test(text.slice(token.end, token.end + 4))) {
    return { input: token.surface + 'だ', word: token.surface + 'た' };
  }
  if (!initials.has(text[start])) return;
  // 「提供することもできる」の形式名詞と係助詞を、一語の名詞の清濁違いと見なさない。
  if (token?.posDetail1 === '非自立' && token.surface === 'こと' &&
      starts.get(token.end)?.surface === 'も' && starts.get(token.end)?.posDetail1 === '係助詞') return;
  // 「もう／どうしても」のような隣接する副詞の途中から別の名詞を復元しない。
  if (!token) {
    const previous = starts.get(start - 1);
    if (previous?.pos === '副詞' && starts.get(previous.end)?.pos === '副詞') return;
  }
  // 「するかしないか」のように同じ動詞の肯定形と否定形を並べたときは、
  // 最初の「か」から否定の助動詞までを一語の誤記とみなさない。
  if (token?.pos === '助詞' && token.surface === 'か') {
    const verb = starts.get(token.end);
    if (verb?.pos === '動詞' && verb.baseForm !== '*' && text.startsWith(verb.baseForm, start - verb.baseForm.length)) {
      const negation = starts.get(verb.end);
      if (negation?.pos === '助動詞' && negation.baseForm === 'ない' &&
          starts.get(negation.end)?.surface === 'か') return;
    }
  }
  const before = text.slice(Math.max(0, start - 6), start);
  if (/[A-Za-z0-9_]$/u.test(before)) return;
  for (let length = Math.min(maxLength, text.length - start); length >= 2; length--) {
    const input = text.slice(start, start + length);
    if (correct.has(input)) return;
    const entries = index.get(input);
    if (!entries || valid.has(input)) continue;
    if (input === 'たいん' && !canRestoreTaihen(before, start, starts)) continue;
    const tail = text.slice(start + length, start + length + 16);
    let word: string | undefined;
    let alternative: string | undefined;
    for (const entry of entries) {
      const next = starts.get(start + length);
      // 語尾の前で既に正しい連用形が成立している場合は、別の語幹を補わない。
      if (entry.after === connected && token?.isVerb() && token.end === start + length - 1 &&
          /^(?:連用形|連用タ接続|連用テ接続)$/u.test(token.conjugationForm)) continue;
      if (entry.after === connected && token && token.baseForm !== '*' && token.end >= start + length &&
          token.conjugationForm !== '未然形') continue;
      if (entry.word === 'ますます' && token?.baseForm === 'ます' && /^[。．！？]/u.test(tail)) continue;
      if (entry.after === noun && (!token && !entry.before && next?.posDetail1 !== '連体化' || length < entry.word.length &&
          (next?.posDetail1 === '接続助詞' || token?.posDetail1 === '接尾'))) continue;
      if (entry.after === noun && length === 4 && input.slice(0, 2) === input.slice(2)) continue;
      // 既知の普通名詞の末尾を形容詞の活用語尾と取り違えない。
      if (token?.isNoun() && token.baseForm !== '*' && token.end > start + length &&
          entry.word === input + 'し') continue;
      if (entry.needsPredicate) {
        const predicate = next?.surface === 'と' ? starts.get(next.end) : next;
        if (!predicate?.isVerb() && !predicate?.isAdjective() &&
            !(predicate?.posDetail1 === 'サ変接続' && starts.get(predicate.end)?.baseForm === 'する')) continue;
      }
      const afterAdverb = entry.after === adverb && (next?.isVerb() || next?.isNoun() &&
        ((next.posDetail1 === '一般' && next.surface.length >= 3 && starts.get(next.end)?.surface === 'を') ||
         (next.posDetail1 === '代名詞' && /^(?:ここ|そこ|あそこ|これ|それ|あれ|こちら|そちら)$/u.test(next.surface) &&
           starts.get(next.end)?.isParticle())));
      if ((!entry.after.test(tail) && !afterAdverb) || (entry.before && !entry.before.test(before))) continue;
      if (length < entry.word.length && text.startsWith(entry.word, start)) continue;
      if (crossesBoundary(input, entry, token, starts)) continue;
      if (before.endsWith(input[0]) && input.startsWith(input[0].repeat(2)) &&
          !(token?.surface === input[0] && starts.get(token.end)?.surface === entry.word)) continue;
      if (!token && !entry.before && !/^\p{Script=Han}/u.test(input) && !/[をがはにへでとてのも、。]$/u.test(before) &&
          !(entry.after === clause && length >= 4 && /(?:た|だ|の)まま$/u.test(before) && next)) continue;
      if (token && token.baseForm !== '*' && token.end >= start + length && input.length < 4 &&
          !/\p{Script=Han}/u.test(input) && !entry.before) continue;
      if (length < 3 && !entry.before && !/\p{Script=Han}/u.test(input) && !/^(.)\1/u.test(input)) continue;
      if (word && word !== entry.word) {
        // 「っ…り」の中抜けは、主観で一方に決めず、同じ入力範囲を置き換える候補を残す。
        if (input.length === 3 && input.endsWith('っり') && word.length === 4 && entry.word.length === 4 &&
            (!alternative || alternative === entry.word)) {
          alternative = entry.word;
          continue;
        }
        // 同じ「～しい」の転置と一字抜けなら、意味を決めつけずに両方を候補として示す。
        if (!input.endsWith('しい') || !word.endsWith('しい') || !entry.word.endsWith('しい') ||
            word.length === entry.word.length || alternative && alternative !== entry.word) return;
        alternative = entry.word;
        continue;
      }
      word = entry.word;
    }
    if (word) return { input, word, alternative };
  }
  return;
}
