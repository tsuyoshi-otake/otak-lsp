import { Token } from '../../../../shared/src/types';
import { NounContext } from './homophoneNounClues';
import { detectSemanticHomophones } from './homophoneSemanticMatcher';
import { TRADE_SENSES } from './homophoneTrade';

function matches(word: string, leftClause: string, right: string): boolean {
  const context: NounContext = {
    leftClause, left: leftClause, right, afterCase: '', afterAdjunct: '', afterCaseGoalPredicate: '',
  };
  return TRADE_SENSES.some(entry =>
    entry.word === word && entry.frames.some(frame => frame.every(clue => clue(context)))
  );
}

describe('商取引・製造・農林水産・情報の同音名詞', () => {
  it('読みと語義の組を重複なく登録する', () => {
    const pairs = TRADE_SENSES.map(entry => entry.reading + ':' + entry.word);
    expect(new Set(pairs).size).toBe(pairs.length);
    for (const entry of TRADE_SENSES) {
      expect(entry.reading).toMatch(/^[ァ-ヶー]+$/u);
      expect(entry.alternatives.length).toBeGreaterThan(0);
      expect(entry.alternatives).not.toContain(entry.word);
      expect(entry.frames.some(frame => frame.length >= 2)).toBe(true);
    }
  });

  it.each([
    ['決済', '商店街の売店で代金の', 'を窓口から振り込む。'],
    ['決裁', '備品の入れ替えについて所属長の', '欄に押印してもらう。'],
    ['精算', '電車でかかった旅費の', 'を領収書で確認した。'],
    ['清算', '閉店した飲食店を運営する法人の', 'を終えたら残余財産を分ける。'],
    ['原価', '試験的に出荷した部品の製造', 'を配賦した。'],
    ['研削', '自転車のフレームを作るため、金属の円筒', 'で砥石を使った。'],
    ['配線', '親機と連動する制御盤の', 'の絶縁を確かめた。'],
    ['製材', '裏山に生えているスギの', 'で角材を作った。'],
    ['採種', '今年試しに育てた野菜の', '用の親株を選んだ。'],
    ['養殖', '冬に向けて淡水', '場で稚魚を育てている。'],
    ['生花', '玄関には式典で受け取った', 'を花瓶にいけた。'],
    ['海鮮', '船着き場で', '丼を注文した。'],
    ['回線', '共同作業所に引いた光ファイバー', 'の通信速度を確認した。'],
    ['移行', '予約データの', 'ではバックアップを取った。'],
    ['検索', '改訂した手引の文献', 'でキーワードを指定した。'],
    ['再帰', '分岐に入るたびにこの', '呼び出しの深さを記録する。'],
  ])('%s の語義を文脈から選べる', (word, left, right) => {
    expect(matches(word, left, right)).toBe(true);
  });

  it.each([
    ['決済', '部長の', '欄に押印してもらう。'],
    ['決裁', '電気料金の', 'を毎月口座から引き落とす。'],
    ['精算', '会費のほかに掛かった費用の', 'について、後日領収書を送る。'],
    ['製材', '診療所で点眼', 'の有効成分を確認した。'],
    ['排気', '食べきれなかった物の', 'をお願いした。'],
    ['配線', '山奥を通る鉄道の', '後の代替バスを調べた。'],
    ['園芸', 'その公民館の', '会で漫才が披露された。'],
    ['回線', '朝市に出かけて', '丼を注文した。'],
    ['発進', '広報の情報', 'で新しい通学路が告知された。'],
    ['使用', '製品の', 'の要求項目を確認した。'],
    ['遷移', '衣料用の合成', 'の吸水性を調べた。'],
  ])('%s に合わない語義や別の節では選ばない', (word, left, right) => {
    expect(matches(word, left, right)).toBe(false);
  });

  it.each([
    ['水耕栽培した野菜の', '後に発芽率を調べた。', '採種'],
    ['予備調査の', '後に結果を伝えた。', undefined],
  ])('未登録の同音表記は左右に根拠がある場合に候補にする', (left, right, suggestion) => {
    const surface = '再種';
    const token = new Token({
      surface, pos: '名詞', posDetail1: '一般', posDetail2: '*', posDetail3: '*',
      conjugation: '*', conjugationForm: '*', baseForm: surface, reading: 'サイシュ',
      pronunciation: 'サイシュ', start: left.length, end: left.length + surface.length,
    });
    const findings = detectSemanticHomophones(left + surface + right, [token]);
    expect(findings.find(finding => finding.start === token.start)?.suggestion).toBe(suggestion);
  });
});
