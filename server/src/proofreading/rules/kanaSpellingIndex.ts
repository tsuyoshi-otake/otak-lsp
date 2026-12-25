import { Token } from '../../../../shared/src/types';

// 見出し語と接続できる語尾を分け、過去・連用・否定などに同一の入力誤りを適用する。
// 同じ入力から異なる語が復元できるときは、前後の条件で一意になるものだけを返す。
interface Entry {
  word: string;
  after: RegExp;
  before?: RegExp;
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

// 連濁、四つ仮名、長音など。表記全体の一括置換はせず一か所のみを対象にする。
const sounds = ['ずづす', 'じぢし', 'だた', 'ぜせ', 'ぶふ', 'がか', 'おう', 'えい', 'ろる'];
function add(words: string, after: RegExp, before?: RegExp, confusable = false) {
  for (const word of words.split(' ')) {
    correct.add(word);
    const entry = { word, after, before };
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const head = word.slice(0, i);
      const tail = word.slice(i + 1);
      register(head + ch + ch + tail, entry);
      if (tail && word.length >= 3 && /^[ぁ-ゖ]{2}$/u.test(ch + tail[0])) {
        register(head + tail[0] + ch + tail.slice(1), entry);
      }
      if (i > 0 && /[ぁ-ゖ]/u.test(ch) &&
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
const adjective = /^(?:い|く|かっ|けれ|さ[がはをに]|そう|が[っるり]|すぎ|み[たま]|む)/u;
const ichidan = /^(?:[るてた]|ない|ま[しすせ]|よう|られ|れば|ながら|たい|直|始|続|終)/u;
const adverb = /^(?:$|[^ぁ-ゖ]|[とにがはもをでなしすだ]|する|いる|ある|から|まで)/u;
const sentence = /^(?:$|[^ぁ-ゖ]|[がかとけねよらり]|ので|のに|から|ため|なら|ところ|もの|こと)/u;

add('あいさつ あんない おすすめ おみやげ おにぎり おまつり おてつだい おこづかい こづかい てつだい おぼえちがい かんちがい おもいちがい すれちがい まちがい うろおぼえ はなぢ みかづき いなずま ふんいき てぢか みぢか おおぜい おとうと いもうと こども かぞく ともだち ならびかた とおり ひさしぶり', noun, undefined, true);
add('たまねぎ にんじん にわとり じゃがいも きゅうり かぼちゃ だいこん ほうれんそう くだもの やさい たんぽぽ ひまわり あじさい さくらんぼ えんぴつ けしごむ もちもの しんぶん でんしゃ じてんしゃ じどうしゃ ひこうき こうえん としょかん がっこう びょういん うんどう りょうり しゃしん しごと じゅんび かくにん れんらく そうだん', noun);
add('まっくら', /^(?:な|に[な見感])/u);
add('まっしろ まっくろ まっさお まっかな まっさき まんなか きれい だいじょうぶ しあわせ たくさん ほんとう ふしぎ たいせつ たいへん じゅうぶん', noun);
add('あらかじめ かならずしも いつまでも どこでも いつでも なんでも だれでも どれでも どうしても ちょっと もっとも ほとんど ゆっくり ひっそり こっそり そっくり さっそく しっかり たっぷり すっかり さっぱり がっかり うっかり しょっちゅう じっくり すっきり とっても ずいぶん こぢんまり ようやく とうとう けっして', adverb, undefined, true);
add('ありがとう おはよう こんにちは こんばんは おめでとう さようなら', /^(?:$|[^ぁ-ゖ]|[とねよ]|ござ)/u);
add('あたたか おいし うれし いそがし たのし かなし さびし なつかし はずかし むずかし めずらし おもしろ すばらし まぶし すずし うつくし いちじるし さむ あつ なが ひろ つよ あかる あたらし', adjective, undefined, true);
const kanjiAdjectives = '新し 美し 懐かし 恥ずかし 珍し 著し 素晴らし 紛らわし 詳し 激し 悲し 楽し 忙し 嬉し 寂し 悔し 望まし 好まし 難し 温か 暖か 明る';
add(kanjiAdjectives, adjective);
for (const stem of kanjiAdjectives.split(' ')) {
  if (stem.endsWith('し')) {
    register(stem.slice(0, -1) + 'い', { word: stem + 'い', after: sentence });
    register(stem.slice(0, -1) + 'く', { word: stem + 'く', after: /^(?:て|な[いかく]|[、。])/u });
  }
}
add('確かめ 受け止め 受け入れ 片づけ 片付け 遠ざけ 見つけ 見かけ 突き止め 考え 迎え 眺め 忘れ 続け 疲れ 教え 伝え 調べ 比べ 認め 求め 訪れ 進め まとめ あけ おぼえ でかけ のりかえ つづけ', ichidan, undefined, true);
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
add('おっしゃ', /^(?:っ[てた]|る|いま|らな)/u);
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
add('お越し お待ち お願い お知らせ お受け取り お届け お話し お伝え', /^(?:ください|くださ|いた[だし]|し[てま]|になる)/u);
add('お待ちして お願いして お知らせして お届けして お話しして お伝えして', /^(?:い[てるたま]|おり|おく|くださ)/u);
add('取り出し 書き留め 書き出し 受け取り 引き渡し 申し込み 片づけ', /^(?:[たてな]|ま[すしせ]|に|$)/u);
add('うれしかった たのしかった おもしろかった おいしかった むずかしかった さびしかった 美しかった 楽しかった 暖かかった', sentence);
register('まし', { word: 'ました', before: /[いきぎしちにびみりえけせてねべめれ]$/u, after: /^(?:ので|のに|けれど)/u });
register('まじか', { word: 'まぢか', after: /^に(?:控|迫|せま|見|感)/u });

// 活用形や独立した語にもなるものは、短い一致だけでは採用しない。
const valid = new Set([
  'おし', 'した', 'して', 'しまた', 'いる', 'あけて', 'かくに', 'さと', 'ほと',
  'つき', 'おもい', 'へん', 'なが', 'さむ', 'いつも', 'どこも', 'だれも', 'なに', 'いま',
  'ありがとう', 'あらため', 'みじか', 'ふたり', 'しまう', 'おとと', 'くる',
  'おとおと', 'おうぜい', 'はなじ', 'とうり', 'とても', 'もっと', 'なんも', 'とって', 'きょう', 'いつで',
]);

// 「に＋にんじん」など、先頭を一字削ると直前の語の助詞を失う。
// また、終止形や助動詞まで一致した語句に名詞末尾の「ん」を補わない。
function crossesBoundary(
  input: string, entry: Entry, token: Token | undefined, starts: ReadonlyMap<number, Token>
): boolean {
  if (!token) return false;
  if (token.pos === '助詞' && token.surface.length === 1 && entry.word === input.slice(1)) return true;
  if (!entry.word.endsWith('ん') || entry.word !== input + 'ん') return false;
  if (token.surface === input) return token.pos === '助動詞' || token.conjugationForm === '基本形';
  const last = starts.get(token.end);
  return last?.pos === '助動詞' && last.end === token.start + input.length && last.conjugationForm === '基本形';
}

/** 誤入力で形態素が分割・結合されても、照合する文字数は最長の登録語に制限する。 */
export function kanaSpellingAt(
  text: string, start: number, starts: ReadonlyMap<number, Token>
): { input: string; word: string } | undefined {
  if (!initials.has(text[start])) return;
  const token = starts.get(start);
  const before = text.slice(Math.max(0, start - 6), start);
  if (/[A-Za-z0-9_]$/u.test(before)) return;
  for (let length = Math.min(maxLength, text.length - start); length >= 2; length--) {
    const input = text.slice(start, start + length);
    if (correct.has(input)) return;
    const entries = index.get(input);
    if (!entries || valid.has(input)) continue;
    const tail = text.slice(start + length, start + length + 12);
    let word: string | undefined;
    for (const entry of entries) {
      if (!entry.after.test(tail) || (entry.before && !entry.before.test(before))) continue;
      if (length < entry.word.length && text.startsWith(entry.word, start)) continue;
      if (crossesBoundary(input, entry, token, starts)) continue;
      if (before.endsWith(input[0]) && input.startsWith(input[0].repeat(2))) continue;
      if (!token && !entry.before && !/^\p{Script=Han}/u.test(input) && !/[をがはにへでとてのも、。]$/u.test(before)) continue;
      if (token && token.baseForm !== '*' && token.end >= start + length && input.length < 4 &&
          !/\p{Script=Han}/u.test(input) && !entry.before) continue;
      if (length < 3 && !entry.before && !/\p{Script=Han}/u.test(input) && !/^(.)\1/u.test(input)) continue;
      if (word && word !== entry.word) return;
      word = entry.word;
    }
    if (word) return { input, word };
  }
  return;
}
