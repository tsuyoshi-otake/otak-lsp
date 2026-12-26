import { locateTechnicalSubject } from './technicalLocation';

describe('技術用語の説明対象の位置', () => {
  it.each([
    ['長い周期の信号を取り出す操作を「', '低域抽出', '」と呼ぶ。', 'definition'],
    ['波形を復元する方法を', '再構成', 'と定義する。', 'definition'],
    ['検査装置の電極を用いて行う実験を「', '分光試験', '」と称した。', 'definition'],
    ['🌐　抽出した文字列を『', '取り出し規則', '』と名付けた。', 'definition'],
    ['図の', '駆動軸', 'はエンジンの力を車輪に伝える部品を指す。', 'definition'],
    ['位置を調整する機構の名称は', 'はずみ車', 'で、図面にも記号を振った。', 'result'],
    ['判定は', '301 Moved Permanently', 'となった。', 'result'],
    ['二つの観測量の増減が常に逆向きなら、', '負の相関', 'と判断できる。', 'result'],
    ['互いの軸が垂直なものを', '交差する軸', 'に分類した。', 'result'],
    ['試験の結果を報告書には', '曲げ剛性不足', 'と記した。', 'result'],
    ['中性子の検出効率を調べるために', '時間分解測定', 'を選び、到達時刻を記録した。', 'method'],
    ['配線の太さとは無関係に、', '定電流制御', 'を利用して発熱を抑える。', 'method'],
    ['保護膜を使わずに表面の状態を調べるには、', '光学顕微鏡', 'を用いればよい。', 'method'],
    ['気圧を測るためには', '水銀柱', 'を利用します。', 'method'],
    ['図の', 'はずみ車', 'は回転エネルギーを蓄える部品を指す。', 'definition'],
    ['外周に重さを集めた円盤は設計資料で', 'はずみ車', 'と呼ばれ、回転を安定させる。', 'definition'],
    ['情報を圧縮する方法として', '予測符号化', 'を採用した。', 'method'],
    ['', 'プロファイラ', 'の使用例として、経過時間を使って問題の関数を特定する。', 'method'],
    ['一', 'ミリ秒', 'が千分の一秒に等しいことを確かめる。', 'result'],
    ['単位は', 'オングストローム', 'なので、表示の値を換算する。', 'result'],
    ['データの形式を指定するには、', 'content-type', 'を使って種類を伝える。', 'method']
  ])('%s%s%s', (left, name, right, role) => {
    const actual = locateTechnicalSubject(left + name + right);
    expect(actual).toMatchObject({ start: left.length, end: left.length + name.length, name, role });
    expect(actual!.confidence).toBeGreaterThan(0);
    expect(actual!.confidence).toBeLessThanOrEqual(1);
  });

  it('見出しが一つの外来語なら綴りだけを確認し、列挙や複合語には踏み込まない', () => {
    expect(locateTechnicalSubject('レイテンシーの講義が行われた。')).toMatchObject({ name: 'レイテンシー', role: 'spelling' });
    expect(locateTechnicalSubject('プリンターとスキャナーを並べる。')).toBeUndefined();
    expect(locateTechnicalSubject('光ファイバーの工事が終わった。')).toBeUndefined();
  });

  it.each(['送受信点', '逆転する信号', '九つの目盛り', 'はずみ車', 'さざなみ', '試作機Ａ03', 'X-Relay', '503 Service Unavailable'])(
    '語彙や正誤が変わっても同じ説明対象を選ぶ %s', name => {
      const start = '出力側に現れた波形を';
      for (const [prefix, suffix] of [[start, 'と呼ぶ'], ['', 'とは出力側に現れた波形のことです']]) {
        const result = locateTechnicalSubject(prefix + name + suffix);
        expect(result).toMatchObject({ name, start: prefix.length, end: prefix.length + name.length, role: 'definition' });
      }
    });

  it.each([
    '速度とは無関係に抵抗が変わった。', '測定の手順は校正とは異なる。',
    '交流とは限らない。', '速度の変化を電力とは呼ばない。', '差を加速度と呼ぶのは誤りだ。',
    'この指標は損失を意味しない。', '抽出するためにフィルターを利用しない。',
    '原稿には「電圧計」とは書いていない。', '新しい操作を圧縮と呼んでいない。',
    '診断名は水漏れではなく結露と判断した。', 'この図を接続図とは呼びません。',
    '電圧を測るのに電流計を利用することはない。', '電圧とは独立した値を調べた。',
    'その方式を「バイト優先」と呼ぶかどうかは不明だ。',
    '必要な項目を検索する際に昇順ソートか降順ソートを使った。',
    'この操作を圧縮と定義しません。', 'この物質を結晶と判断しない。',
    '圧力と温度を使って液体の状態を推測した。',
    '数値を測定し、差圧を求めた。', '「分析装置保守要領」を参照する。',
    '小さい方を下限と呼び、大きい方を上限と呼ぶ。',
    '「電圧計」を使用して、「電流計」を使用して回路を調べた。',
    '試験は終わった。光の向きを偏光と定義する。', '記号を「偏光と呼ぶ。',
    '目盛りを調べる。', '総量の半分に相当する物質を保管した。'
  ])('複数の説明・否定・対象未確定は保留する %s', text => {
    expect(locateTechnicalSubject(text)).toBeUndefined();
  });
});
