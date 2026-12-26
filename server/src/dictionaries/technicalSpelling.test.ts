import { DEFAULT_ADVANCED_RULES_CONFIG as config } from '../../../shared/src/advancedTypes';
import { TermNotationRule } from '../grammar/rules/termNotationRule';

const rule = new TermNotationRule();

function checkCorrection(left: string, incorrect: string, correct: string, right: string): void {
  const prefix = '🛠️' + left;
  const text = prefix + incorrect + right;
  const errors = rule.detectIncorrectNotation(text, config);
  expect(errors).toEqual([{ index: prefix.length, incorrect, correct }]);
  const repaired = text.slice(0, errors[0].index) + errors[0].correct +
    text.slice(errors[0].index + errors[0].incorrect.length);
  expect(repaired).toBe(prefix + correct + right);
  expect(rule.detectIncorrectNotation(repaired, config)).toEqual([]);
}

describe('技術用語の略語と複合語の中の誤記', () => {
  it('コネクションレスの通信と意味の定まらない略称を区別する', () => {
    checkCorrection('音声配信に', 'UPD', 'UDP', 'というコネクションレスの方式を使う。');
    expect(rule.detectIncorrectNotation('UPDの資料を読む。DSNに応答があった。', config)).toEqual([]);
  });

  it.each([
    ['表計算の列を', 'CSV', 'ファイルに書き出す。'],
    ['タブ区切りの値を', 'TSV', '形式に変換する。'],
    ['印刷用の文書は', 'PDF', 'で配布する。'],
    ['アイコンの画像を', 'PNG', '形式で出力した。'],
    ['写真は', 'JPEG', '形式に変換した。'],
    ['図形は', 'SVG', 'ファイルに格納する。'],
    ['アニメーションを', 'GIF', 'として保存する。'],
    ['伝票を', 'XML', '形式で交換する。'],
    ['見出しの構造は', 'HTML', 'で記述する。'],
    ['余白の指定は', 'CSS', 'で行う。'],
    ['集計のクエリを', 'SQL', 'で書く。'],
    ['メールの送信では', 'SMTP', 'を利用する。'],
    ['受信メールの同期に', 'IMAP', 'を使う。'],
    ['名前解決には', 'DNS', 'を利用する。'],
    ['パケットの再送は', 'TCP', 'に任せる。'],
    ['データグラムには', 'UDP', 'を使う。'],
    ['アドレスの割り当ては', 'DHCP', 'に任せる。']
  ])('%s%s の隣接転置と連打を位置によらず検出する', (left, correct, right) => {
    for (let i = 0; i < correct.length; i++) {
      const head = correct.slice(0, i);
      const tail = correct.slice(i + 1);
      checkCorrection(left, head + correct[i] + correct[i] + tail, correct, right);
      if (tail && tail[0] !== correct[i]) {
        checkCorrection(left, head + tail[0] + correct[i] + tail.slice(1), correct, right);
      }
    }
  });

  it('連続する文字を一つ前のキーで重ねた場合も、用途が判別できる場合だけ直す', () => {
    checkCorrection('ページの背景色を', 'CCS', 'CSS', 'で指定する。');
  });

  it.each([
    'CVSのリポジトリから設定ファイルを取得する。',
    'CVSの利用者一覧を更新する。',
    '画像の隅にPGNと書いてある。',
    'チェスの棋譜はPGN形式のファイルに保存した。',
    'ODBCの接続先はファイルDSNで管理する。',
    'ExcelのXLMマクロを含むファイルを開いた。',
    '配管の工程図をPFD形式で保存した。',
    'CO2を貯留するCCSを使う。',
    'サーバーのTPCベンチマークでデータ転送を測定した。',
    'CCSとDSNとPGNとCVSの説明を読む。',
    'メールを受信した。IAMPは人名だ。',
    '名前解決を試す。DSNを変更した。',
    '画像を描いた。PGN形式を使う。',
    '画像の形式は  PGNを指定した。',
    '画像を保存する。\r\nPGNに関するコメントです。',
    'ツールのパスは/tmp/PGN/です。画像の拡張子はlogo.PGNです。',
    '表示のスタイルをCCSさんに頼んだ。',
    'このページの装飾はCSでも書ける。'
  ])('略語の別の用途や判断材料のない「%s」は保留する', text => {
    expect(rule.detectIncorrectNotation(text, config)).toEqual([]);
  });

  it('略語の正式名、利用者の指定、除外範囲と辞書の無効化を優先する', () => {
    const documentText = '🗂️`PGN`から画像をPGN形式に変換する。';
    const diagnostics = rule.check([], { config, documentText, sentences: [] });
    expect(diagnostics.map(d => [d.range.start.character, d.range.end.character, ...d.suggestions])).toEqual([
      [documentText.lastIndexOf('PGN'), documentText.lastIndexOf('PGN') + 3, '「PNG」に変更する']
    ]);
    const text = '画像はPGN形式で出力する。';
    expect(rule.detectIncorrectNotation(text, { ...config, enableWebTechDictionary: false })).toEqual([]);
    const customNotationRules = new Map([['pgn', 'PGN']]);
    expect(rule.detectIncorrectNotation(text, { ...config, customNotationRules })).toEqual([]);
    customNotationRules.set('PGN', '適用外');
    expect(rule.detectIncorrectNotation(text, { ...config, customNotationRules })).toEqual([
      { index: 3, incorrect: 'PGN', correct: '適用外' }
    ]);
  });

  it.each([
    ['コマンドカタロク', 'コマンドカタログ'],
    ['テキストエデティタ', 'テキストエディタ'],
    ['タスクマネジヤー', 'タスクマネージャー'],
    ['ウェブブラワザ', 'ウェブブラウザ'],
    ['通信瀕度', '通信頻度'],
    ['使用律', '使用率'],
    ['数識', '数式'],
    ['正規表見', '正規表現'],
    ['接続期減', '接続期限'],
    ['保存領或', '保存領域'],
    ['格納領戎', '格納領域'],
    ['主記憶装直', '主記憶装置'],
    ['制御装値', '制御装置'],
    ['電圧増副器', '電圧増幅器']
  ])('別の語幹や接辞を含む「%s」の範囲を保つ', (incorrect, correct) => {
    checkCorrection('新しい', incorrect, correct, 'の説明を確認する。');
  });

  it('時期と機器の用法を区別する', () => {
    checkCorrection('映像信号の', '変換期', '変換器', 'にケーブルをつなぐ。');
    checkCorrection('対応の', '初初期', '初期', 'に行う。');
    expect(rule.detectIncorrectNotation('産業構造の変換期に起きた出来事。', config)).toEqual([]);
    expect(rule.detectIncorrectNotation('産業構造の変換期。信号を確認した。', config)).toEqual([]);
  });

  it('正しい長音の異表記や人名、識別子の一部を指摘しない', () => {
    const text = 'ファイルマネジャーとタスクマネージャー。担当はマネジャーの田中さん。' +
      'テキストエディタ、ブラウザー、カタログ。試作テスト用格納領或と/work/通信瀕度/は識別子。';
    expect(rule.detectIncorrectNotation(text, config)).toEqual([]);
  });
});
