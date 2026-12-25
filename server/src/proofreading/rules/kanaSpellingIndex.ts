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
const sounds = [...voicing, 'ずづす', 'じぢし', 'おう', 'えい', 'ろる', 'っつ', 'ゅゆ', 'ょよ', 'ゃや'];

export function* voicingVariants(word: string): Iterable<string> {
  for (let i = 0; i < word.length; i++) {
    const group = voicing.find(letters => letters.includes(word[i]));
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
    }
    // 「じっくり」などの末尾でローマ字入力の r を落とすと「い」になる。
    // 後続の動作とつながる位置に限定し、単独の形容詞には適用しない。
    if (after === adverb && /っ[ぁ-ゖ]り$/u.test(word)) {
      register(word.slice(0, -1) + 'い', {
        word, before: /(?:^|[、。をがはにへでもとて])$/u, after: adverb, needsPredicate: true,
      });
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
add('なるべく なるたけ できるだけ できるかぎり', adverb);
const adverbStart = /(?:^|[、。！？「『\sはがもにをてでと]|から|もう)$/u;
// 「なるい」の連用形や名詞「しらく」は単独では直さず、後続の動作に掛かる箇所に絞る。
for (const word of ['なるべく', 'しばらく', 'たちまち', 'すっかり']) {
  for (let i = 1; i < word.length - (word === 'なるべく' ? 1 : 0); i++) {
    register(word.slice(0, i) + word.slice(i + 1), {
      word, before: adverbStart, after: /^(?:は?\p{Script=Han}|よく|すぐ|ゆっくり)/u,
    });
  }
}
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

add('あいさつ あんない おすすめ おみやげ おにぎり おまつり おてつだい おこづかい こづかい てつだい おぼえちがい かんちがい おもいちがい すれちがい まちがい うろおぼえ はなぢ みかづき いなずま ふんいき てぢか みぢか おおぜい おとうと いもうと こども かぞく ともだち ならびかた とおり ひさしぶり', noun, undefined, true);
add('たまねぎ にんじん にわとり じゃがいも きゅうり かぼちゃ だいこん ほうれんそう くだもの やさい たんぽぽ ひまわり あじさい さくらんぼ えんぴつ けしごむ もちもの しんぶん でんしゃ じてんしゃ じどうしゃ ひこうき こうえん としょかん がっこう びょういん うんどう りょうり しゃしん しごと じゅんび かくにん れんらく そうだん', noun);
add('こおり おおかみ かたつむり てんとうむし かぶとむし ふるさと まごころ むらさき みどり だいだい たまご おとうふ とうもろこし ほうれん草', noun);
add('きっかけ おしらせ はじまり おわり つづき おまもり', noun, /(?:^|[、。をがはにでとのもてたるい])$/u);
add('ひまわり あじさい たんぽぽ こすもす すみれ あさがお れんげ すいせん', /^(?:畑|園|花壇|の花)/u);
add('むらさき みどり だいだい きいろ ねずみ うぐいす さくら もも', /^色/u, /(?:^|[、。をがはにでとのもてたるいな])$/u);
add('まっくら', /^(?:な|に[な見感])/u);
add('まっしろ まっくろ まっさお まっかな まっさき まんなか きれい だいじょうぶ しあわせ たくさん ほんとう ふしぎ たいせつ たいへん じゅうぶん', noun);
add('あらかじめ かならずしも いつまでも どこでも いつでも なんでも だれでも どれでも どうしても ちょっと もっとも ほとんど ゆっくり ひっそり こっそり そっくり さっそく しっかり たっぷり すっかり さっぱり がっかり うっかり しょっちゅう じっくり すっきり とっても ずいぶん こぢんまり ようやく とうとう けっして', adverb, undefined, true);
add('ありがとう おはよう こんにちは こんばんは おめでとう さようなら', /^(?:$|[^ぁ-ゖ]|[とねよ]|ござ)/u);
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
add('受け 書き 取り 持ち 引き 申し 踏み 差し 送り', /^(?:取|入|止|継|留|出|上|下|込|渡|受|直|戻|換|付|越|寄|合|加)/u);
add('ぶつかっ 止まっ 集まっ 始まっ 終わっ 変わっ 思っ 使っ 戻っ 走っ 待っ よかっ ねむっ あつまっ がんばっ', /^[てた]/u);
add('しまって しまった もらった もらって', /^(?:$|[^ぁ-ゖ]|[からりとのい]|しま|くれ)/u, /[でて]$/u);
add('転ん 遊ん 喜ん 進ん 運ん 結ん 選ん 頼ん 休ん 並ん 読ん 飛ん 沈ん すすん ならん はこん むすん よろこん たのしん', /^[でだ]/u);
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
add('いただい もらっ', /^[たて]/u, /[をてでにし]$/u);
// 動詞の連用形に接続する「ましょう」の誤入力は wordUsageVariants の丁寧語尾で扱う。
add('でしょう ませんでした', sentence);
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
  if (!initials.has(text[start])) return;
  const token = starts.get(start);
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
    const tail = text.slice(start + length, start + length + 12);
    let word: string | undefined;
    let alternative: string | undefined;
    for (const entry of entries) {
      const next = starts.get(start + length);
      if (entry.needsPredicate) {
        const predicate = next?.surface === 'と' ? starts.get(next.end) : next;
        if (!predicate?.isVerb() &&
            !(predicate?.posDetail1 === 'サ変接続' && starts.get(predicate.end)?.baseForm === 'する')) continue;
      }
      const nounAfterAdverb = entry.after === adverb && next?.isNoun() &&
        ((next.posDetail1 === '一般' && next.surface.length >= 3 && starts.get(next.end)?.surface === 'を') ||
         (next.posDetail1 === '代名詞' && /^(?:ここ|そこ|あそこ|これ|それ|あれ|こちら|そちら)$/u.test(next.surface) &&
           starts.get(next.end)?.isParticle()));
      if ((!entry.after.test(tail) && !nounAfterAdverb) || (entry.before && !entry.before.test(before))) continue;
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
