import { DEFAULT_ADVANCED_RULES_CONFIG as config } from '../../../shared/src/advancedTypes';
import { TermNotationRule } from '../grammar/rules/termNotationRule';
import { technicalTermSpellings } from './technicalTermSpelling';

const rule = new TermNotationRule();

describe('専門用語を表記と分野の根拠で照合する', () => {
  it.each([
    ['複数の電子回路の', '分周機', '分周器', 'に同じ信号を供給する。'],
    ['航海用の記録では', '船美', '船尾', 'から見える景色を紹介した。'],
    ['管路に置く', '流料計', '流量計', 'を交換した。'],
    ['関数を調べて、', '外部変教', '外部変数', 'の宣言を探す。'],
    ['実行中の親', 'プロセズ', 'プロセス', 'から情報を引き継ぐ。'],
    ['実験で使った気体の', '凝個', '凝固', 'を観察した。'],
    ['グラフの枝をたどる', '深さ優先探素', '深さ優先探索', 'を試す。'],
    ['倉庫の受注記録には', '発注間隔隔', '発注間隔', 'も残る。'],
    ['本文の文字数は上付き', '文字字', '文字', 'を除いて集計した。'],
    ['入力信号は', 'XROゲート', 'XORゲート', 'を経由する。'],
    ['通信の', 'ギビバトイ', 'ギビバイト', '単位のデータ量を比較した。'],
    ['同じ配管の', 'ウォーターハマー', 'ウォーターハンマー', 'について調べた。'],
    ['地形の水平距離を確かめるため', '三角測料', '三角測量', 'を行った。'],
    ['晴れた日の観測では', '飽和水蒸気庄', '飽和水蒸気圧', 'も計算した。']
  ])('正しい語に直した後は再び指摘しない %s%s', (left, incorrect, correct, right) => {
    const prefix = '🛰️\r\n' + left;
    const doc = prefix + incorrect + right;
    expect(rule.detectIncorrectNotation(doc, config)).toEqual([{ index: prefix.length, incorrect, correct }]);
    expect(rule.detectIncorrectNotation(prefix + correct + right, config)).toEqual([]);
  });

  it.each([
    ['脱穀機連続稼働時問', '脱穀機連続稼働時間', 'を秒単位で記録する。'],
    ['外壁パネル有効面責', '外壁パネル有効面積', 'を平方メートルで集計する。'],
    ['配信用基準周波教', '配信用基準周波数', 'をヘルツで示す。'],
    ['点火ユニット供給電庄', '点火ユニット供給電圧', 'は12 Vとした。']
  ])('単位があるときに未登録の複合量の前半を保つ %s', (incorrect, correct, suffix) => {
    expect([...technicalTermSpellings(incorrect + suffix)]).toEqual([{ index: 0, incorrect, correct }]);
    expect([...technicalTermSpellings(correct + suffix)]).toEqual([]);
    expect([...technicalTermSpellings(incorrect + 'の図')]).toEqual([]);
  });

  it.each([
    '遠洋を航海する船の船主から電話があった。',
    '船の進路と針路を航海図に記した。',
    '線路には通行を止める遮断機がある。',
    '大型機器の脚柱の基礎を点検した。',
    '赤道に近い地点の緯度と経度を角度で表す。',
    '歩道上の構造物が通行の支障にならないよう注意した。',
    '関数内で変数を参照してグラフを描く。',
    '大気中の光速は真空中の光速に比べて小さい。',
    '開閉機器の電圧が定格値以下か調べる。',
    '部品を倉庫で棚卸しした。備品も棚卸ししている。',
    'き電電圧とき電電流を記録した。',
    '入力を調べる。XROゲートの資料を読む。',
    '発注店の店名を受注記録に載せる。',
    '対象外の/opt/流料計/を配管の画面に表示した。',
    '流料計は文書番号の一部である。',
    '端末で「外部変教」は誤記だと説明した。'
  ])('単独では判断できない表記・実在語・連続する別の語を保護する %s', text => {
    expect([...technicalTermSpellings(text)]).toEqual([]);
  });

  it('明示された設定とコード範囲を優先する', () => {
    const text = '配管の流料計を点検した。';
    expect(rule.detectIncorrectNotation(text, { ...config, enableWebTechDictionary: false })).toEqual([]);
    const customNotationRules = new Map([['流料計', '計器']]);
    expect(rule.detectIncorrectNotation(text, { ...config, customNotationRules })).toEqual([
      { index: 3, incorrect: '流料計', correct: '計器' }
    ]);
    expect(rule.check([], { documentText: '配管の`流料計`を点検した。', config, sentences: [] })).toEqual([]);
    expect(rule.check([], { documentText: '`配管`の流料計を点検した。', config, sentences: [] })).toEqual([]);
  });
});
