import { NounContext } from './homophoneNounClues';
import { sense } from './homophoneNounScene';

describe('同音名詞の修飾語と動作を照合する共通判定', () => {
  const entry = sense('テイテン', '', '定点', '観測する位置を固定した地点',
    /観測|調査|測量/u, /測定|記録|設定|選[ぶびん]/u);
  const matches = (leftClause: string, right: string) => {
    const context: NounContext = {
      leftClause, left: leftClause, right, afterCase: '', afterAdjunct: '', afterCaseGoalPredicate: ''
    };
    return entry.frames.some(frame => frame.every(clue => clue(context)));
  };

  it.each([
    ['深海熱水域の調査に必要な新たな', '数を正確に記録した'],
    ['雪原の観測における今年度の', 'を選んだ'],
    ['湖底の測量で使う', 'を改めて設定する'],
  ])('修飾語と単位を越えて係り先を調べる %s', (left, right) => {
    expect(matches(left, right)).toBe(true);
  });

  it.each([
    ['気象観測の', '数が少ない'],
    ['未登録の', '数を記録した'],
    ['湖底の測量に必要な', '化を記録する'],
    ['観測の結果、別の', 'を選んだ'],
  ])('一方の証拠や別の節だけでは選ばない %s', (left, right) => {
    expect(matches(left, right)).toBe(false);
  });
});
