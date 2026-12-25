import * as fc from 'fast-check';
import { DEFAULT_ADVANCED_RULES_CONFIG as defaults } from '../../../../shared/src/advancedTypes';
import { TermNotationRule } from './termNotationRule';

const rule = new TermNotationRule();

describe('技術名の脱字・重複と英単語の区別', () => {
  it.each([
    ['操作マニュアルに', 'Slcak', 'Slack', 'の使い方を記した。'],
    ['入門講義で', 'Jva', 'Java', 'の特徴を学ぶ。'],
    ['手順書で', 'Lniux', 'Linux', 'の設定方法に触れる。'],
    ['入門講座で', 'HMTL', 'HTML', 'の使用例を示す。'],
    ['仮想環境の概要図に', 'Liunx', 'Linux', 'を記載する。'],
    ['授業では', 'Reeact', 'React', 'の基礎を学ぶ。'],
    ['会報で', 'Slcak', 'Slack', 'を紹介する。'],
    ['数式処理の説明会で', 'LaTeeX', 'LaTeX', 'を取り上げます。'],
    ['チャートを', 'Hlm', 'Helm', 'から取得する。'],
    ['このプログラムは', 'Rst', 'Rust', 'へ移植した。'],
    ['社内サービス間で', 'gRC', 'gRPC', 'を採用する。'],
    ['コンテナを', 'gRP', 'gRPC', 'で接続する。'],
    ['組み込み機器向けに', 'gRP', 'gRPC', 'の基本を学んだ。'],
    ['一時的なコンテナを', 'ocker', 'Docker', 'で起動した。'],
    ['追加した型は', 'Ruts', 'Rust', 'のコード生成器で処理する。'],
    ['パイプラインには', 'CodePipline', 'CodePipeline', 'を使った。'],
    ['データソースを', 'LlamaIndxe', 'LlamaIndex', 'に接続した。'],
    ['業務で', 'SSalesforce', 'Salesforce', 'を学ぶ。'],
    ['開発の授業で', 'JJava', 'Java', 'を使う。'],
    ['通信形式に', 'JSSON', 'JSON', 'を選ぶ。'],
    ['資料に', 'GGoogle Drive', 'Google Drive', 'と書いた。']
  ])('「%s%s」の用語だけを補正する', (left, incorrect, correct, right) => {
    const prefix = '📖' + left;
    expect(rule.detectIncorrectNotation(prefix + incorrect + right, defaults)).toEqual([
      { index: prefix.length, incorrect, correct }
    ]);
    expect(rule.detectIncorrectNotation(prefix + correct + right, defaults)).toEqual([]);
  });

  it.each([
    '技術講座でDelhiの歴史を扱った。',
    '講演者のLiunxさんが設定方法を紹介した。',
    '物語ではJvaの歴史を記す。',
    'WindowやAuthの設定を確認してください。',
    'APIとRPCの違いを説明した。',
    'OSの更新とPIの設定を担当する。',
    'APPIの用語を確認する。',
    '要件定義ではOpenSSと表記されていた。',
    'Sample code and user code are reviewed regularly.',
    'Grade is a column in this table.',
    'Widows and orphans are controlled by the editor.',
    'We plant elm trees in spring.',
    '修正するコードの見出しはRestです。',
    'サンプルのJetを利用します。',
    'Blunderという曲名を紹介した。',
    '会議にはHel氏が登壇する。',
    '技術者はUnitやJetの使い方を話した。',
    'Rstの意味を尋ねる。',
    'We found wheel Ruts on the road.',
    'An ocker is an Australian stereotype.',
    '技術者はRutsという曲を紹介した。',
    'HTTPサーバーとRPCで通信する。',
    'JSSONは犬の名前だ。',
    '通信形式をHTTPからHTTPSに変える。',
    'アプリ開発に関するTeamの意見を聞く。',
    'データベースのRedsを取得する。',
    '名前はgRPです。',
    'errorCodesに登録する。errorCodesの一覧にはerrorCodeも含まれる。',
    'NetBeansとNetBeansで使うNetBeanの扱いを比べる。'
  ])('「%s」で英単語・略称・根拠が乏しい候補を補完しない', text => {
    expect(rule.detectIncorrectNotation(text, defaults)).toEqual([]);
  });

  it('製品名を提供した辞書がオフなら綴りの推定にも使わない', () => {
    expect(rule.detectIncorrectNotation('CodePiplineとLlamaIndxeを導入した。', {
      ...defaults, enableAWSDictionary: false, enableGenerativeAIDictionary: false
    })).toEqual([]);
  });

  it.each([
    ['可視化に', 'Matplolib', 'Matplotlib', 'を利用した。'],
    ['データベースの', 'CouchBD', 'CouchDB', 'を再起動する。'],
    ['計測ツールの', 'DuckDukcGo', 'DuckDuckGo', '連携を試した。'],
    ['集計機能は', 'scikit-lean', 'scikit-learn', 'に移行した。'],
    ['この手順書では', 'Apache Airflwo', 'Apache Airflow', 'を使う。'],
    ['起動するのは', 'Raspberry Pi SO', 'Raspberry Pi OS', 'です。'],
    ['構文を示すため', 'YMAL', 'YAML', 'を例に選んだ。'],
    ['会議では', 'Google Meeet', 'Google Meet', 'に接続した。'],
  ])('用語全体を保って修正する　%s%s', (before, incorrect, correct, after) => {
    const head = '🛰️' + before;
    expect(rule.detectIncorrectNotation(head + incorrect + after, defaults)).toEqual([
      { index: head.length, incorrect, correct }
    ]);
    expect(rule.detectIncorrectNotation(head + correct + after, defaults)).toEqual([]);
  });

  it('辞書由来の複合名は分割せず、無効な辞書や明示的な補正を尊重する', () => {
    const customNotationRules = new Map([['cedar-atlas', 'Cedar Atlas Studio']]);
    const config = { ...defaults, customNotationRules };
    const text = '新しいCedar Atals Studioを試す。';
    expect(rule.detectIncorrectNotation(text, config)).toEqual([
      { index: 3, incorrect: 'Cedar Atals Studio', correct: 'Cedar Atlas Studio' }
    ]);
    for (const body of ['Atalsを試す。', 'Cedar Atals  Studioを試す。', 'Cedar Atals\nStudioを試す。']) {
      expect(rule.detectIncorrectNotation(body, config)).toEqual([]);
    }
    expect(rule.detectIncorrectNotation(text, defaults)).toEqual([]);
    customNotationRules.set('Atals', 'AtlasX');
    expect(rule.detectIncorrectNotation(text, config)).toEqual([
      { index: text.indexOf('Atals'), incorrect: 'Atals', correct: 'AtlasX' }
    ]);
    const phrase = 'Stable Diffusoinに関する資料。';
    expect(rule.detectIncorrectNotation(phrase, defaults)).toEqual([
      { index: 0, incorrect: 'Stable Diffusoin', correct: 'Stable Diffusion' }
    ]);
    expect(rule.detectIncorrectNotation(phrase, { ...defaults, enableGenerativeAIDictionary: false })).toEqual([]);
  });

  it('先頭だけが大文字の未知語には、反復または辞書登録と製品を示す文脈の両方が必要', () => {
    const known = 'Cornelune', wrong = 'Corneluen';
    const prefix = known + 'と' + known + 'の旧版を調べた。';
    const text = wrong + 'を再インストールする。';
    const config = { ...defaults, customNotationRules: new Map([['cornelune', known]]) };
    expect(rule.detectIncorrectNotation(text, defaults)).toEqual([]);
    expect(rule.detectIncorrectNotation(prefix + text, defaults)).toEqual([
      { index: prefix.length, incorrect: wrong, correct: known }
    ]);
    expect(rule.detectIncorrectNotation(text, config)).toEqual([{ index: 0, incorrect: wrong, correct: known }]);
    expect(rule.detectIncorrectNotation('講義で' + wrong + 'の操作方法を学んだ。', config))
      .toEqual([{ index: 3, incorrect: wrong, correct: known }]);
    for (const body of [wrong + 'さんを呼ぶ。', wrong + 'の著書を読む。', 'We met ' + wrong + ' last week.']) {
      expect(rule.detectIncorrectNotation(prefix + body, defaults)).toEqual([]);
      expect(rule.detectIncorrectNotation(body, config)).toEqual([]);
    }
  });

  it('利用者辞書での複数候補や明示的な変換と衝突せず、辞書の切替にも追従する', () => {
    const customNotationRules = new Map([['cedarpulse', 'CedarPulse']]);
    const config = { ...defaults, customNotationRules };
    const text = 'CedarPlseを導入した。';
    expect(rule.detectIncorrectNotation(text, config)).toEqual([
      { index: 0, incorrect: 'CedarPlse', correct: 'CedarPulse' }
    ]);
    customNotationRules.set('cedarpluse', 'CedarPluse');
    expect(rule.detectIncorrectNotation(text, config)).toEqual([]);
    customNotationRules.set('CedarPlse', 'CedarCore');
    expect(rule.detectIncorrectNotation(text, config)).toEqual([
      { index: 0, incorrect: 'CedarPlse', correct: 'CedarCore' }
    ]);
    expect(rule.detectIncorrectNotation(text, defaults)).toEqual([]);
  });

  it('未知の小文字始まりの製品名も本文に繰り返し現れる場合だけ照合する', () => {
    const name = 'novaStream';
    const wrong = 'novaStrem';
    const prefix = `🌱${name}に接続する。\r\n${name}から読み取った記録は`;
    const documentText = `${prefix}${wrong}に保存する。`;
    const diagnostics = rule.check([], { config: defaults, documentText, sentences: [] });
    expect(diagnostics.map(d => [d.range.start.character, d.range.end.character, ...d.suggestions])).toEqual([
      [prefix.length, prefix.length + wrong.length, `「${name}」に変更する`]
    ]);
    for (const body of [
      `${wrong}の説明。`,
      `${name}と\`${name}\`と${wrong}。`,
      `${prefix}${wrong}@example.org。`,
      `${prefix}${wrong}と${wrong}。`,
      `${prefix}./${wrong}/lib。`
    ]) {
      expect(rule.check([], { config: defaults, documentText: body, sentences: [] })).toEqual([]);
    }
  });

  it('同じ綴りに補完できる正式名が二つある場合は、本文中に反復する一種類だけを根拠にする', () => {
    for (const [name, other] of [['OpenSSH', 'OpenSSL'], ['OpenSSL', 'OpenSSH']]) {
      const prefix = `${name}を導入する。\n${name}の手順書で`;
      const text = prefix + 'OpenSSを調べた。';
      expect(rule.check([], { config: defaults, documentText: text, sentences: [] })
        .map(d => [d.range.start.character, ...d.suggestions])).toEqual([
        [prefix.length, `「${name}」に変更する`]
      ]);
      for (const documentText of [
        text + `${other}との比較を追記した。`,
        `${name}と\`${name}\`とOpenSS。`,
        `${name}、${name}、${other}。`,
        'OpenSSを更新する。'
      ]) {
        expect(rule.check([], { config: defaults, documentText, sentences: [] })).toEqual([]);
      }
    }
  });

  it('生成した混合英字名で連打を直し、同じ名前の別文書には候補を持ち越さない', () => {
    const letters = fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'), { minLength: 4, maxLength: 12 });
    fc.assert(fc.property(letters, fc.boolean(), (chars, capitalized) => {
      const name = (capitalized ? 'Q' : 'q') + chars.join('') + 'Studio';
      const incorrect = name.slice(0, -2) + 'iio';
      const text = `🧭${name}の設定と${name}の記録から${incorrect}を探す。`;
      expect(rule.detectIncorrectNotation(text, defaults)).toEqual([
        { incorrect, correct: name, index: text.lastIndexOf(incorrect) }
      ]);
      expect(rule.detectIncorrectNotation(incorrect, defaults)).toEqual([]);
    }), { numRuns: 30 });
  });
});
