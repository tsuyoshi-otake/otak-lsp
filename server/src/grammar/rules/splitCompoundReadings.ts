import { Token } from '../../../../shared/src/types';

// 二字熟語が一字ずつに分割されると、辞書の読みが訓読みになることがある。
// 後半の音読みの候補を補い、前半の字と用途が共に一致する場合だけ提案する。
const readings = new Map<string, string>([
  ['エイ', '影映栄営永英泳衛鋭詠'],
  ['ケン', '検建研険見健県権券剣憲賢'],
  ['ブン', '聞文分'],
  ['セイ', '正性成製制整精生政清声星'],
  ['ショウ', '証照賞章勝象招省症商障称'],
]);

const action = /^(?:す[るれべ]|し[たてまなよ、]|され|を(?:行|おこな|実施|開始|終|担当|依頼|済ま|忘))/u;
const publication = /^を(?:読|よむ|購読|発行|刊行|配達|配布|買|購入|開|めく)/u;
const compounds = [
  ['撮影', 'サツエイ', 'エイ', action], ['投影', 'トウエイ', 'エイ', action],
  ['上映', 'ジョウエイ', 'エイ', action], ['放映', 'ホウエイ', 'エイ', action],
  ['点検', 'テンケン', 'ケン', action], ['車検', 'シャケン', 'ケン', action],
  ['新聞', 'シンブン', 'ブン', publication],
  ['修正', 'シュウセイ', 'セイ', action], ['訂正', 'テイセイ', 'セイ', action],
  ['調整', 'チョウセイ', 'セイ', action], ['編成', 'ヘンセイ', 'セイ', action],
  ['検証', 'ケンショウ', 'ショウ', action], ['実証', 'ジッショウ', 'ショウ', action],
  ['認証', 'ニンショウ', 'ショウ', action],
] as const;
const byHead = new Map(compounds.map(entry => [entry[0][0], entry]));

// 「版」は出版物や改訂時にも使う。現物を運んだり掲示したりする手掛かりを必要とする。
const boards = new Map([['回覧', 'カイラン'], ['案内', 'アンナイ'], ['掲示', 'ケイジ'], ['表示', 'ヒョウジ'],
  ['伝言', 'デンゴン'], ['時刻', 'ジコク'], ['黒', 'コク'], ['看', 'カン']]);
const boardUse = /^[をにがは][^、。！？\s「」]{0,16}?(?:回[すし]|届[けい]|渡[すし]|かけ|張[るりっ]|貼[るりっ]|設置|掲示|立て|取り付け|書き込|書い)/u;

export function* splitCompoundReadings(tokens: readonly Token[], text: string) {
  for (let i = 1; i < tokens.length; i++) {
    const head = tokens[i - 1];
    const tail = tokens[i];
    if (head.end === tail.start && tail.surface === '版' && tail.posDetail1 === '接尾' && boards.has(head.surface) &&
        text.slice(head.start, tail.end) === head.surface + tail.surface && boardUse.test(text.slice(tail.end, tail.end + 24)) &&
        !/(?:改訂|更新|配信|出版|印刷|電子|原稿|試作|デジタル|ウェブ|Web|PDF)/iu.test(text.slice(Math.max(0, head.start - 20), tail.end + 20))) {
      yield { start: head.start, word: head.surface + tail.surface, preferred: head.surface + '板',
        reading: boards.get(head.surface) + 'バン' };
    }
    const entry = byHead.get(head.surface);
    if (!entry || tail.start !== head.end || !/^\p{Script=Han}$/u.test(tail.surface) ||
        head.posDetail1 === '固有名詞' || tail.posDetail1 === '固有名詞' || tail.pos !== '名詞') continue;
    const [preferred, reading, sound, usage] = entry;
    const word = head.surface + tail.surface;
    if (word === preferred || text.slice(head.start, tail.end) !== word) continue;
    if (tail.reading !== sound && !readings.get(sound)?.includes(tail.surface)) continue;
    if (!usage.test(text.slice(tail.end, tail.end + 10))) continue;
    yield { start: head.start, word, preferred, reading };
  }
}
