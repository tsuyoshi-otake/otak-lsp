import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { TermNotationRule } from './termNotationRule';

const rule = new TermNotationRule();
const config = DEFAULT_ADVANCED_RULES_CONFIG;

function inspect(documentText: string) {
  return rule.check([], { config, documentText, sentences: [] }).map(d => ({
    text: documentText.slice(d.range.start.character, d.range.end.character),
    candidate: d.suggestions?.[0],
    offset: d.range.start.character
  }));
}

describe('技術用語の表記と定義', () => {
  it.each([
    ['Raspberyr Pi', 'Raspberry Pi'],
    ['Google Mpas', 'Google Maps'],
    ['Firebsae', 'Firebase'],
    ['MicroSoft Entra iD', 'Microsoft Entra ID'],
    ['oogle Workspace', 'Google Workspace'],
    ['penVPN', 'OpenVPN'],
    ['JupyterHu', 'JupyterHub'],
    ['ブロードキヤスト', 'ブロードキャスト'],
    ['コネクダ', 'コネクタ'],
    ['インタネーット', 'インターネット'],
    ['モニタリソグ', 'モニタリング'],
    ['エディ夕', 'エディタ'],
    ['未登緑', '未登録'],
    ['解像度度', '解像度'],
    ['登登録', '登録'],
    ['起働', '起動'],
    ['出刀', '出力']
  ])('独立した表記「%s」の誤りだけを置き換える', (incorrect, correct) => {
    const prefix = '📝図解の';
    const text = prefix + incorrect + 'について。';
    expect(rule.detectIncorrectNotation(text, config)).toEqual([{ incorrect, correct, index: prefix.length }]);
    expect(inspect(prefix + correct + 'について。')).toEqual([]);
  });

  it.each([
    ['関数に渡すデータを戻り値と呼ぶ。', '戻り値', '引数'],
    ['引数とはメソッドが返す値です。', '引数', '戻り値'],
    ['データを後入れ先出しで扱うキューを作る。', 'キュー', 'スタック'],
    ['圧縮前の内容を完全に戻せる方式を非可逆圧縮と呼ぶ。', '非可逆圧縮', '可逆圧縮'],
    ['グループを集計後の結果で絞るにはWHERE句を指定する。', 'WHERE', 'HAVING'],
    ['ノードの数を増やすことをスケールアップという。', 'スケールアップ', 'スケールアウト'],
    ['10ミリ秒感覚で受信しています。', '感覚', '間隔']
  ])('別の定義や説明順でも用語の位置だけを示す（%s）', (sentence, text, candidate) => {
    const documentText = '🖊\r\n' + sentence;
    expect(inspect(documentText)).toEqual([{ text, candidate, offset: documentText.indexOf(text) }]);
    expect(inspect(documentText.replace(text, candidate))).toEqual([]);
  });

  it.each([
    'スキマに入れる細い棒とバッチの作成に使うバケット。',
    'クラスタ、クラスター、マザーボード、メモリー、タスクの設定。',
    'Microsoft Entra IDとAmazon EC2を利用中。',
    'Make every Window visible and use Auth for sign-in.',
    'Just in Time のテストを実行します。',
    'OpenSSは複数の製品名に補完できる。',
    'き電電圧とき電電流を同時に測定した。',
    '急な斜面では人力による運搬に切り替える。',
    '人力車を修理し、人力で装置を動かした。',
    '度数を集計し、相対度数を求める。',
    '披露宴で新郎新婦がケーキに入刀した。',
    '宗教史の資料には回教と書かれている。',
    'ポストのリンガとタクスを見学した。',
    '引数と戻り値について詳しく説明します。',
    '関数に渡す値を戻り値とは呼ばない。',
    '関数に渡す値を説明した。戻り値は別紙参照。',
    '関数に渡す値を入力してから、戻り値を表示する。',
    '引数とは戻り値とは異なる概念です。',
    '関数に渡す値は\n戻り値です。',
    '関数に渡す値は  戻り値です。',
    '関数に渡す値は`戻り値`です。',
    'タスク名は /work/モニタリソグ/run です。',
    '命名規則の例を示す。\n| 未登緑 | 登録済み |'
  ])('許容する用法や除外区間に指摘しない（%s）', text => {
    expect(inspect(text)).toEqual([]);
  });

  it('無効な辞書や明示された独自ルールを尊重する', () => {
    const text = '📝未登緑とプレビユー、Raspberyr Pi、関数に渡す値を戻り値と呼ぶ。';
    expect(rule.check([], { documentText: text, sentences: [], config: {
      ...config, enableWebTechDictionary: false
    } })).toEqual([]);
    expect(rule.detectIncorrectNotation('Microsoft Entra IdとAWS Lmabda', {
      ...config, enableAzureDictionary: false, enableAWSDictionary: false
    })).toEqual([]);
    expect(rule.detectIncorrectNotation('未登緑', {
      ...config, customNotationRules: new Map([['未登緑', '未申請']])
    })).toEqual([{ incorrect: '未登緑', correct: '未申請', index: 0 }]);
  });

  it('未知の混合英字名は同じ文書の反復を根拠にし、コードと別の文書は参照しない', () => {
    const correct = 'AmberBridge';
    for (const incorrect of ['AmberBrigde', 'AmberBriidge', 'AmberBridg']) {
      const text = `${correct}を起動し、${correct}の設定を開く。対象は${incorrect}です。`;
      expect(inspect(text)).toEqual([{
        text: incorrect, candidate: `「${correct}」に変更する`, offset: text.lastIndexOf(incorrect)
      }]);
      expect(inspect(`${correct}と${incorrect}。`)).toEqual([]);
      expect(inspect(`${correct}と\`${correct}\`と${incorrect}。`)).toEqual([]);
      expect(inspect(`${correct}と${correct}、${incorrect}@example.org。`)).toEqual([]);
      expect(inspect(`${correct}と${correct}、${incorrect}と${incorrect}。`)).toEqual([]);
    }
  });
});
