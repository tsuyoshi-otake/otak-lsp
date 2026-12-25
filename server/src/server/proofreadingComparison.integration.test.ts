import { TextDocument } from 'vscode-languageserver-textdocument';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { TokenFilter } from '../semantic/tokenFilter';
import { GrammarChecker } from '../grammar/checker';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { resolveConfiguration } from './configManager';
import { createDocumentAnalyzer } from './documentAnalyzer';

describe('校正比較で確認した表現と公開設定の組合せ', () => {
  const analyzer = createDocumentAnalyzer(
    new MeCabAnalyzer(), new CommentExtractor(), new MarkdownFilter(), new TokenFilter(),
    new GrammarChecker(), new AdvancedRulesManager(), new ProofreadingRulesManager()
  );

  async function analyze(text: string, settings: unknown = {}) {
    const doc = TextDocument.create('file:///comparison.md', 'markdown', 1, text);
    const config = resolveConfiguration(settings);
    const result = await analyzer.analyze(doc, config.config, config.advancedConfig, false,
      undefined, undefined, config.proofreadingConfig);
    expect(result.status).toBe('completed');
    return result.diagnostics.map(d => ({
      code: d.code, target: doc.getText(d.range), start: d.range.start, suggestions: d.data?.suggestions
    }));
  }

  it('Markdownの除外、改行とサロゲートペアがあっても元の範囲と候補を返す', async () => {
    const text = '`少しづつ`\r\n😀少しづつ進める。的を得ています。\r\n`的を得る`';
    const diagnostics = (await analyze(text)).filter(d => d.code === 'kana-usage' || d.code === 'idiom-usage');
    expect(diagnostics).toMatchObject([
      { target: '少しづつ', start: { line: 1, character: 2 }, suggestions: ['少しずつ'] },
      { target: '的を得', suggestions: ['的を射'] },
    ]);
  }, 20000);

  it('誤字と表現の設定を個別に反映し、括弧内の扱いを混同しない', async () => {
    const text = '「こんにちわ。」少しづつ進める。休日は本を読んだり、映画を見ます。';
    const targets = async (proofreading: unknown) => (await analyze(text, { proofreading }))
      .filter(d => d.code === 'kana-usage' || d.code === 'tari-missing').map(d => d.target).sort();
    expect(await targets({ typo: { checkInBrackets: false } })).toEqual(['少しづつ', '見ます']);
    expect(await targets({ typo: { wordUsage: false } })).toEqual(['見ます']);
    expect(await targets({ typo: { enable: false }, expression: { enable: false } })).toEqual([]);
    expect(await targets({ typo: { checkInBrackets: true }, expression: { tariMissing: false } }))
      .toEqual(['こんにちわ', '少しづつ']);
  });

  it('文中で明示した略称・名称だけを参照し、表記が一字ずれた範囲を示す', async () => {
    const text = '郷土資料館（以下「当館」という。）を紹介します。\r\n😀当管の展示室です。';
    const issues = async (source: string, typo = {}) =>
      (await analyze(source, { proofreading: { typo } })).filter(d => d.code === 'kana-usage');
    expect(await issues(text)).toMatchObject([{
      target: '当管', start: { line: 1, character: 2 }, suggestions: ['当館']
    }]);
    for (const typo of [{ wordUsage: false }, { checkInBrackets: false }]) expect(await issues(text, typo)).toEqual([]);
    for (const source of [
      '`以下「当館」という`。当管の展示室です。', '当管の展示室です。',
      '研究所を「本校」と呼ぶ。本稿の目的を述べる。',
      '以下「当館」という。支管を「当管」と略記する。当管の展示室に向かう。',
      '「星の庭園」の看板がある。', '樹木管理課への郵送は「樹木管理課御中」と書く。',
    ]) expect(await issues(source)).toEqual([]);
    for (const [source, target, name] of [
      ['「光の広状」の標識には光の広場の距離を載せる。', '光の広状', '光の広場'],
      ['「小笹原村」から採った三字「小笹腹」を飾ります。', '小笹腹', '小笹原'],
      ['緑地調査室への郵送には「緑地調差室御中」と記載する。', '緑地調差室', '緑地調査室'],
    ]) expect(await issues(source)).toContainEqual(expect.objectContaining({ target, suggestions: [name] }));
  });

  it('経路の「を」、連続した名詞、できたての形を誤記にしない', async () => {
    const text = '湖岸を歩く。裏口を入る。処理を並列化する。出来たてのパンはどれも香ばしい。';
    const results = await analyze(text);
    expect(results.filter(d => /^(?:kana-usage|kanji-usage|particle-misuse|kana-spelling)$/.test(String(d.code)))).toEqual([]);
  });

  it('未登録の句を同じ格と述語から復元し、単語の診断と競合しない', async () => {
    const text = '銀砂の風向時計を回す。銀砂の風向時計をそっと回した。\r\n😀銀砂の風風向時計を回そう。';
    const issues = async (source: string, wordUsage: boolean) =>
      (await analyze(source, { proofreading: { typo: { wordUsage } } }))
        .filter(d => d.code === 'kana-usage' || d.code === 'idiom-usage');
    expect(await issues(text, true)).toMatchObject([{
      target: '風風向時計', start: { line: 1, character: 5 }, suggestions: ['風向時計']
    }]);
    expect(await issues(text, false)).toEqual([]);
    expect(await issues('銀砂の風風向時計を回そう。', true)).toEqual([]);
    const name = 'ホシカザリムシ';
    const repeated = '森の' + name + 'を探した。';
    const hits = await issues(repeated + repeated + '森のホシザカリムシを探す。', true);
    expect(hits.filter(d => d.target === 'ホシザカリムシ')).toHaveLength(1);
  });

  it('同じ原稿の反復から未登録語の脱落・転置を判定し、文書や除外範囲を越えない', async () => {
    const standard = 'トルフィナモード';
    const text = standard + 'を選び、' + standard + 'を解除した。\r\n😀トルフィモナードは別項を参照。';
    const usage = async (s: string, typo: object = {}) =>
      (await analyze(s, { proofreading: { typo } })).filter(d => d.code === 'kana-usage');
    expect(await usage(text)).toMatchObject([
      { target: 'トルフィモナード', start: { line: 1, character: 2 }, suggestions: [standard] }
    ]);
    expect(await usage(text.replace('トルフィモナード', 'トルフィモード'))).toMatchObject([
      { target: 'トルフィモード', suggestions: [standard] }
    ]);
    expect(await usage('トルフィナモードとトルフィモード。')).toEqual([]);
    expect(await usage(text.replace(standard, '`' + standard + '`'))).toEqual([]);
    expect(await usage(text.replace(standard, '「' + standard + '」'), { checkInBrackets: false })).toEqual([]);
    expect(await usage(text, { wordUsage: false })).toEqual([]);
  });

  it('同じ複合語の読みと反復を手掛かりにし、異なる文脈や同数の表記は残す', async () => {
    const text = '資料整理費を計上した。資料整理費の内訳は別紙に記載する。資料生理費の支払日は翌月だ。';
    const check = async (s: string) => (await analyze(s)).filter(d => d.code === 'homophone');
    expect(await check(text)).toMatchObject([{ target: '生理', suggestions: ['整理'] }]);
    expect(await check(text.slice(text.indexOf('。') + 1))).toEqual([]);
    expect(await check(text.replace('資料生理費', '動物生理学'))).toEqual([]);
    expect(await check(text.replace('資料生理費', '資料 整理費'))).toEqual([]);
    expect(await check(text.replace('資料整理費', '`資料整理費`'))).toEqual([]);
  });

  it('同じ表記でも述語によって同音語の候補を分け、慣用句の誤りとともに報告する', async () => {
    const text = '長旅の途中で十分な急速を取った。急速に冷えた。\n石橋を蹴って渡るほど慎重だ。';
    const found = await analyze(text);
    expect(found.filter(d => d.code === 'idiom-usage')).toMatchObject([
      { target: '蹴って', suggestions: ['たたいて'] }
    ]);
    expect(found.filter(d => d.code === 'homophone')).toMatchObject([
      { target: '急速', start: { line: 0, character: text.indexOf('急速') }, suggestions: ['休息'] }
    ]);
  });

  it('現物の板と刊行物の版を前後の動作で区別する', async () => {
    const check = async (s: string) => (await analyze(s)).filter(d => d.code === 'homophone');
    expect(await check('資料を掲示版に貼った。回覧版を隣の家に届ける。')).toMatchObject([
      { target: '掲示版', suggestions: ['掲示板'] }, { target: '回覧版', suggestions: ['回覧板'] }
    ]);
    expect(await check('原稿の回覧版を渡す。案内板を設置する。掲示板に案内を貼る。')).toEqual([]);
  });

  it.each([
    ['駅員にたずねねてみよう。', 'たずねね', 'たずね'],
    ['新しい本がとどた。', 'とど', 'とどい'],
    ['番号をたしめかてから進む。', 'たしめか', 'たしかめ'],
    ['道をおしいえてもらう。', 'おしいえ', 'おしえ'],
    ['日付をしらべべる。', 'しらべべ', 'しらべ'],
    ['蛇口をしめめて床を拭く。', 'しめめ', 'しめ'],
    ['傘をそっとひろげげて庭に置く。', 'ひろげげ', 'ひろげ'],
    ['窓をふいいた。', 'ふいい', 'ふい'],
    ['椅子にすわわった。', 'すわわっ', 'すわっ'],
    ['箱の下にころがた石。', 'ころが', 'ころがっ'],
    ['本をゆっくりり読んだ。', 'ゆっくりり', 'ゆっくり'],
  ])('仮名の動詞の誤記を直しても活用と後続の語を残す %s', async (s, wrong, right) => {
    const check = async (text: string) => (await analyze(text)).filter(d => d.code === 'kana-usage');
    expect(await check(s)).toMatchObject([{ target: wrong, suggestions: [right] }]);
    expect(await check(s.replace(wrong, right))).toEqual([]);
  });

  it('動詞が正しく成立する場合、コードや括弧内を除く設定では文字を補わない', async () => {
    const text = 'ボタンをおした。水をあたためた。苗をそだててくれた。\n`しらべべる`「本がとどた。」';
    expect((await analyze(text, { proofreading: { typo: { checkInBrackets: false } } }))
      .filter(d => d.code === 'kana-usage')).toEqual([]);
  });

  it('一字ずつ異なる読みで解析される変換ミスを後続の動作から確認する', async () => {
    const check = async (s: string) => (await analyze(s)).filter(d => d.code === 'homophone');
    expect(await check('😀海岸で撮栄しました。新文を購読した。定期点険を実施する。')).toMatchObject([
      { target: '撮栄', suggestions: ['撮影'] }, { target: '新文', suggestions: ['新聞'] },
      { target: '点険', suggestions: ['点検'] }
    ]);
    expect(await check('新文書を読む。投影する。定期点検を実施する。新文を添削した。撮`例`栄しました。')).toEqual([]);
  });

  it('副詞化の「に」と結び付いた「如何」は辞書の単独読みと区別する', async () => {
    const diagnostics = await analyze('費用を如何に抑えるかを考える。');
    expect(diagnostics.filter(d => d.target === '如何に')).toMatchObject([
      { suggestions: ['「いかに」に変更する'] }
    ]);
  });

  it('小数点、桁区切り、負号はそれぞれ同じ用途の記号と比較する', async () => {
    const width = async (s: string) =>
      (await analyze(s)).filter(d => d.code === 'symbol-width-mix').map(d => d.target).sort();
    expect(await width('差は-3.5から－4．5、人数は1,200人から1，400人。')).toEqual(['－', '，', '．'].sort());
    expect(await width('A-Bの差は－3．5、総数は1，200。Yes, it is.')).toEqual([]);
  });

  it('近接表記と末尾の長音は別表記の存在を確かめ、英語の文頭では冠詞を許容する', async () => {
    const found = await analyze('友達と友だち。フィルナとフィルナー。The cat crossed the street.');
    expect(found.filter(d => d.code === 'orthography-variant')).toMatchObject([
      { target: '友だち', suggestions: ['友達'] }
    ]);
    expect(found.filter(d => d.code === 'katakana-chouon')).toMatchObject([
      { target: 'フィルナ', suggestions: ['フィルナー'] }
    ]);
    expect(found.filter(d => d.code === 'english-case-mix')).toEqual([]);
    expect((await analyze('友達と`例示`友だち。フィルナ。')).filter(d =>
      d.code === 'orthography-variant' || d.code === 'katakana-chouon')).toEqual([]);
  });

  it('技術名の転置や余分な文字と技術用語の意味を区別し、パスやコードは維持する', async () => {
    const findTerms = async (s: string) => (await analyze(s)).filter(d => d.code === 'term-notation');
    const terms = await findTerms('WebAssebmlyとOpenTelexmetryを使う。ルートディレクトリから始まる相対パスを示す。');
    expect(terms.map(d => d.target).sort()).toEqual(['OpenTelexmetry', 'WebAssebmly', '相対パス']);
    expect(terms.find(d => d.target === '相対パス')?.suggestions).toEqual(['絶対パス']);
    expect(await findTerms('WebAssemblyとOpenTelemetry。作業場所からの相対パス。/tmp/WebAssebmly/。`OpenTelexmetry`。')).toEqual([]);
  });

  it('並列の「たり」「だり」を検出し、反復・単独の例示や文の境界を区別する', async () => {
    const text = [
      '休日は本を読んだり、映画を見ます。',
      '休日は走ったり、泳ぎます。',
      '本を読んだり、映画を見たりします。',
      '散歩したりします。', '走ったり、などはしません。',
      '走ったり、休んだり、泳ぎます。', '本を読んだり、彼は映画を見ます。',
      '本を読んだり、`除外`映画を見ます。', '読んだり、\r\n映画を見ます。',
    ].join('\r\n');
    expect((await analyze(text)).filter(d => d.code === 'tari-missing')).toMatchObject([
      { target: '見ます', start: { line: 0 } }, { target: '泳ぎます', start: { line: 1 } },
    ]);
  });

  it.each([
    ['休日には川で泳いだり、山に登ります。', '登ります', '登ったりします'],
    ['休みには散歩したり、公園へ行く。', '行く', '行ったりする'],
    ['休日には本を読んだり、泳ぎました。', '泳ぎました', '泳いだりしました'],
    ['昨日は歌ったり、曲を聴いた。', '聴いた', '聴いたりした']
  ])('%s の述語に活用を保つ候補を返す', async (text, target, suggestion) => {
    const diagnostics = (await analyze(text)).filter(d => d.code === 'tari-missing');
    expect(diagnostics).toMatchObject([{ target, start: { line: 0, character: text.indexOf(target) }, suggestions: [suggestion] }]);
    const revised = text.replace(diagnostics[0].target, diagnostics[0].suggestions[0]);
    expect(revised).toBe(text.replace(target, suggestion));
    expect((await analyze(revised)).some(d => d.code === 'tari-missing')).toBe(false);
  });

  it.each([
    '川で泳いだり、山に登ったりします。',
    '川で泳いだりします。',
    '川で泳いだり、山に登ったあとは休みます。',
    '川で泳いだり、無理にならない範囲で楽しみます。',
    '川で泳いだり、`除外`山に登ります。'
  ])('%s では移動の述語に「たり」を提案しない', async text => {
    expect((await analyze(text)).some(d => d.code === 'tari-missing')).toBe(false);
  });

  it('対象を示す前置きと述語の目的語、ことわざに含まれる人名を保つ', async () => {
    const text = '園児を対象に水泳教室を開く。弘法も筆の誤りという。';
    expect((await analyze(text)).filter(d =>
      d.code === 'particle-repetition' || d.code === 'jouyou-kanji')).toEqual([]);
  });

  it('手段や到着を待つ場所と、到着先の助詞を区別する', async () => {
    const text = '駅で到着しました。飛行機で到着しました。駅で到着を待つ。駅に到着しました。駅で到着`例`します。';
    expect((await analyze(text)).filter(d => d.code === 'verb-particle-mismatch')).toMatchObject([
      { target: 'で', start: { line: 0, character: 1 }, suggestions: ['に'] },
    ]);
  });

  it('公用文では接続詞と具体物の漢字を維持し、単独の並びに・若しくはを確認する', async () => {
    const text = '氏名、住所及び電話番号。月曜、水曜又は金曜。必要な物を持参する。甲並びに乙。甲若しくは乙。';
    const relevant = async (official: unknown) => (await analyze(text, { official }))
      .filter(d => ['oyobi-narabini', 'matawa-wakushikuwa', 'kanji-opening', 'orthography-variant'].includes(String(d.code)));
    expect((await relevant({})).map(d => d.target).sort()).toEqual(['並びに', '若しくは']);
    const general = await relevant({ enableOyobiNarabini: false, enableMatawaWakushikuwa: false });
    expect(general.map(d => d.target)).toEqual(expect.arrayContaining(['及び', '又は']));
    expect(general.some(d => d.code === 'oyobi-narabini' || d.code === 'matawa-wakushikuwa')).toBe(false);
  });

  it.each(['merge', 'override'])('送り仮名の方針を%sで切り替え、名詞だけに省略形を示す', async mergeMode => {
    const text = '申し込みの期限。取り扱いに注意。明日申し込みます。荷物を取り扱います。申込みの期限。取扱いに注意。';
    const targets = async (okuriganaMode: string) => (await analyze(text, {
      proofreading: { mergeMode, termBase: { okuriganaMode } },
    })).filter(d => d.code === 'okurigana-variant').map(d => d.target);
    expect(await targets('public-text')).toEqual([]);
    expect(await targets('public-text-honkoku')).toEqual(['申し込み', '取り扱い']);
    expect(await targets('custom')).toEqual(['申込み', '取扱い']);
  });

  it('斡旋を語全体で開き、異体字セレクターを切り離さない', async () => {
    const found = (await analyze('就職を斡旋する。斡旋\u{E0100}する。')).filter(d => d.code === 'jouyou-kanji');
    expect(found.map(d => d.target)).toEqual(['斡旋', '斡']);
    expect(found[0].suggestions).toEqual(['「あっせん」に変更する']);
  });

  it('告示・通知で接続詞だけに漢字を勧め、個別の無効設定を尊重する', async () => {
    const text = '氏名および住所。電話または郵送。対象は全区におよびます。列にならびに行く。';
    const run = async (official: unknown) => (await analyze(text, { official }))
      .filter(d => d.code === 'oyobi-narabini' || d.code === 'matawa-wakushikuwa');
    expect(await run({})).toEqual([]);
    expect(await run({ preferKanjiConjunctions: true })).toMatchObject([
      { target: 'および', suggestions: ['「及び」に変更する'] },
      { target: 'または', suggestions: ['「又は」に変更する'] },
    ]);
    expect(await run({ preferKanjiConjunctions: true, enableOyobiNarabini: false, enableMatawaWakushikuwa: false })).toEqual([]);
  });

  it('名詞の間で分割された「並びに」と助詞と解析された「および」を判定する', async () => {
    const text = [
      '申請書並びに添付書類を提出する。', '申請書および添付書類を提出する。',
      '申請書及び控え並びに添付書類。', '列に並びに行く。席順の並びに疑問がある。',
      '申請書並び`例`に添付書類。', '申請書\r\n並びに行く。',
    ].join('\r\n');
    const run = async (preferKanjiConjunctions: boolean) =>
      (await analyze(text, { official: { preferKanjiConjunctions } })).filter(d => d.code === 'oyobi-narabini');
    const first = { target: '並びに', start: { line: 0, character: 3 }, suggestions: ['「及び」に変更する'] };
    expect(await run(false)).toMatchObject([first]);
    expect(await run(true)).toMatchObject([first, { target: 'および', start: { line: 1, character: 3 } }]);
  });

  it('二点・三点リーダーの単独引用とコードを除き、奇数個なら一つ足す', async () => {
    const text = '「…」『‥』`…`\r\n😀…待つ‥。……続く‥‥。………';
    const run = async (evenLeader: boolean) => (await analyze(text, { proofreading: { punctuation: { evenLeader } } }))
      .filter(d => d.code === 'even-leader');
    expect(await run(true)).toMatchObject([
      { target: '…', start: { line: 1, character: 2 }, suggestions: ['……'] },
      { target: '‥', suggestions: ['‥‥'] },
      { target: '………', suggestions: ['…………'] },
    ]);
    expect(await run(false)).toEqual([]);
  });

  it('公文書で配分・様態・別の並列を区別し、同じ格の反復は残す', async () => {
    const text = [
      '担当者に迅速に報告する。種類ごとに箱に詰める。',
      '窓口や支店で保険や年金を扱う。', '申請書を資料を送る。',
    ].join('\n');
    expect((await analyze(text)).filter(d => d.code === 'particle-repetition'))
      .toMatchObject([{ target: 'を資料を' }]);
  });

  it('法令名や発出情報、型番に不要な分割を勧めず、通常の名詞列とダッシュは残す', async () => {
    const text = [
      '労働安全衛生法施行規則を確認した。令和6年厚生労働省令第12号を参照する。',
      '令和六年五月一日付け総務発第三号を参照。国民健康保険団体連合会に提出する。',
      '型番はAB―123です。新型コロナウイルス感染症を調べる。',
      '顧客満足度向上施策検討会議を開く。重要だ―すぐに確認する。',
    ].join('\n');
    const found = (await analyze(text)).filter(d => d.code === 'noun-chain' || d.code === 'even-dash');
    expect(found.map(d => [d.code, d.start.line])).toEqual([['noun-chain', 3], ['even-dash', 3]]);
  });

  it.each([true, false])('副詞と数量直前の「凡そ」を各1件だけ開く（漢字開き %s）', async enableKanjiOpening => {
    const text = '式典には凡そ百人が出席した。凡そ理解した。所要時間は凡そ3分。平凡そうだ。凡そ商事に頼む。';
    const code = enableKanjiOpening ? 'kanji-opening' : 'orthography-variant';
    const found = (await analyze(text, { advanced: { enableKanjiOpening } })).filter(d => d.target === '凡そ');
    expect(found).toMatchObject(Array(3).fill({ code, suggestions: ['「およそ」に変更する'] }));
  });

  it('名称の隣接転置・重複・脱落を検出し、短い一般語や識別子、除外範囲は維持する', async () => {
    const text = [
      '😀TypeScritp と Pythno、Sveltte、Kubernets。メモリ安全な Ruts に移行。',
      'TypeScript と Python、Svelte、Kubernetes。Rust で開発する。',
      'Ruts in the road. Recat. MyPythno. src/Pythno.js。\x60Pythno\x60。',
    ].join('\r\n');
    const run = async (enableWebTechDictionary: boolean) => (await analyze(text, { advanced: { enableWebTechDictionary } }))
      .filter(d => d.code === 'term-notation');
    expect(await run(true)).toMatchObject([
      { target: 'TypeScritp', start: { character: 2 }, suggestions: ['「TypeScript」に変更する'] },
      { target: 'Pythno', suggestions: ['「Python」に変更する'] },
      { target: 'Sveltte', suggestions: ['「Svelte」に変更する'] },
      { target: 'Kubernets', suggestions: ['「Kubernetes」に変更する'] },
      { target: 'Ruts', suggestions: ['「Rust」に変更する'] },
    ]);
    expect(await run(false)).toEqual([]);
  });

  it('技術語は定義が同じ文中にある場合に限り候補を示す', async () => {
    const text = '先入れ先出しの処理にスタックを使う。本人かを確認する処理を認可という。' +
      '先入れ先出しの処理にキューを使う。権限を確認する処理を認可という。' +
      '本人かを確認する。別の処理を認可する。変更を取り消す場合はロールバックする。';
    expect((await analyze(text)).filter(d => d.code === 'term-notation')).toMatchObject([
      { target: 'スタック', suggestions: ['キュー'] }, { target: '認可', suggestions: ['認証'] },
    ]);
  });

  it('同じ文で名詞の送り仮名が揺れる場合にだけ統一候補を出す', async () => {
    const text = '見積もりの受付後、見積り担当者が連絡する。別の見積りを確認する。打ち合わせ・打合せ。';
    expect((await analyze(text)).filter(d => d.code === 'okurigana-variant')).toMatchObject([
      { target: '見積り', suggestions: ['「見積もり」に変更する'] },
    ]);
  });

  it('品番のハイフンと語中の長音を使い分け、和暦の初年に候補を出す', async () => {
    const text = 'A-21とB－32。ネットワークとネットワ－ク。平成１年。';
    const found = (await analyze(text)).filter(d => ['symbol-width-mix', 'katakana-chouon', 'era-first-year'].includes(String(d.code)));
    expect(found).toMatchObject([
      { target: '－', suggestions: ['「-」に変更して統一する'] },
      { target: '－', suggestions: ['「ー」に変更する'] },
      { target: '平成１年', suggestions: ['平成元年'] },
    ]);
  });

  it('正式な名称と日付、引用する通知の件名を分割せず一般の長い名詞列は検出する', async () => {
    const text = '本人確認システムを使う。令和元年9月付けの通知を参照。一人当たり五万円です。' +
      '「施設利用申請書受付手続について」に従って申請する。施設利用申請書受付手続を見直す。';
    expect((await analyze(text)).filter(d => ['noun-chain', 'orthography-variant'].includes(String(d.code))))
      .toMatchObject([{ target: '施設利用申請書受付手続' }]);
  });

  it('時間や手段を示す助詞、列挙を挟む「の」、数量のある概数を区別する', async () => {
    const text = 'その日のうちに家族に伝える。出勤前に職員に話す。働かずに金を手にする。' +
      '車内で電話で話す。職員の氏名及び事業所の住所並びに代表者の氏名を記す。およそ二百メートル先です。';
    expect((await analyze(text)).filter(d => ['particle-repetition', 'no-particle-chain', 'ambiguous-term']
      .includes(String(d.code)))).toEqual([]);
  });

  it('施設名の列挙と操作対象のラベルを残し、後続の一般語を検査する', async () => {
    const text = '😀北櫓・白鷺門の二つの建物に杭を打つ。QXフォルダと「プリンタ」を選択。別のサーバを追加する。';
    const found = (await analyze(text)).filter(d => ['jouyou-kanji', 'katakana-chouon'].includes(String(d.code)));
    expect(found.map(d => d.target)).toEqual(['杭', 'サーバ']);
    expect(found[0].start.character).toBe(text.indexOf('杭'));
    expect((await analyze('「サーバ」という語と「プリンタ」ボタン。'))
      .filter(d => d.code === 'katakana-chouon').map(d => d.target)).toEqual(['サーバ']);
  });

  it('単字と熟語の読みを分け、依頼の「行って」を「いって」と確定しない', async () => {
    const text = '雑草の蔓延を防ぐため、分担して行ってください。計画を進めて行きます。';
    const found = await analyze(text, { proofreading: { preset: 'public-relations' } });
    expect(found.filter(d => d.code === 'jouyou-kanji')).toMatchObject([
      { target: '蔓延', suggestions: ['「まん延」に変更する'] }
    ]);
    expect(found.filter(d => d.code === 'kanji-opening').map(d => d.target)).toEqual(['行きます']);
  });

  it('区分名・修飾節と、数量・独立した発話を区別する', async () => {
    const check = async (text: string) => (await analyze(text, { proofreading: { preset: 'official-notice' } }))
      .filter(d => ['numeral-style-mix', 'period-before-close-bracket'].includes(String(d.code)));
    expect(await check('2人が同一会場で二級建築士の試験を受ける。「有資格者である」ことが要件です。')).toEqual([]);
    expect((await check('2人が二種類の申請を行う。「確認済みです」')).map(d => d.code))
      .toEqual(expect.arrayContaining(['numeral-style-mix', 'period-before-close-bracket']));
  });

  it.each([
    ['地域交通協議会に不義された案件を調べる。', '地域交通協議会に付議された案件を調べる。'],
    ['海底トンネルの共用を再開します。', '海底トンネルの供用を再開します。'],
    ['地下貯蔵施設の工事の施行方法を確認。', '地下貯蔵施設の工事の施工方法を確認。'],
    ['環境保護規程の施工に伴い提出する。', '環境保護規程の施行に伴い提出する。'],
    ['新たに設置さられた機器を調べる。', '新たに設置された機器を調べる。'],
    ['景観調査を関する事例を集める。', '景観調査に関する事例を集める。'],
    ['管理人が扉を閉めるない。', '管理人が扉を閉めない。'],
    ['幼児も一緒に遊べれます。', '幼児も一緒に遊べます。'],
    ['この本を借りれます。', 'この本を借りられます。'],
    ['報告期限にまでに提出する。', '報告期限までに提出する。'],
    ['工事を始めてわならない。', '工事を始めてはならない。'],
    ['予備品がなけれは連絡する。', '予備品がなければ連絡する。'],
  ])('対象・格・活用に応じて「%s」の修正を一度で適用できる', async (input, expected) => {
    const found = await analyze(input, { proofreading: { preset: 'official-notice' } });
    const revisions = found.flatMap(d => (d.suggestions ?? []).map((s: string) =>
      input.slice(0, d.start.character) + s + input.slice(d.start.character + d.target.length)));
    expect(revisions).toContain(expected);
  });

  it('同じ用字でも対象が違う場合や、決済・公告の意味を確定できない場合には維持する', async () => {
    const text = '社員が車を共用する。電子決済の承認者を変える。公園の樹木を移植する。' +
      '資材の購入に関する広告を掲載する。カーテンの丈を測る。手紙を机の上において出かけた。' +
      '今なら読めれば十分だ。異動した日から数える。';
    expect((await analyze(text)).filter(d => ['homophone', 'kana-usage', 'ra-nuki'].includes(String(d.code)))).toEqual([]);
  });

  it('経路・複合動詞、具体物や記数法を一般的な置換や数え上げの対象にしない', async () => {
    const text = '海岸から雪の稜線を歩いた。木陰を走る。放課後に合唱団を立ち上げた。' +
      '香ばしい物を食べる。重い物を動かす。薄い物をつかむ。八進法では8を10と書く。';
    expect((await analyze(text)).filter(d => ['verb-particle-mismatch', 'numeral-style-mix'].includes(String(d.code)) ||
      d.target === '物')).toEqual([]);
    const through = await analyze('代理店に通じて行程表を渡す。道は北に通じて行く。');
    expect(through.filter(d => d.target === 'に' && d.suggestions?.includes('を'))).toHaveLength(1);
  });

  it('表外字は熟語と活用に合わせた単位で開く', async () => {
    const text = '抽籤で貰った品。原稿を取り纏める。濾過して灌水する。';
    expect((await analyze(text)).filter(d => d.code === 'jouyou-kanji')).toMatchObject([
      { target: '抽籤', suggestions: ['「抽選」に変更する'] },
      { target: '貰っ', suggestions: ['「もらっ」に変更する'] },
      { target: '取り纏める', suggestions: ['「取りまとめる」に変更する'] },
      { target: '濾過', suggestions: ['「ろ過」に変更する'] },
      { target: '灌水', suggestions: ['「かん水」に変更する'] },
    ]);
  });

  it('画像の記録と寸法の文脈だけで用語を提案し、コードや容量、正用を除く', async () => {
    const text = [
      '😀画面の表示を画像として記録するため、スクリーンセーバーを撮った。',
      'この画像の横幅は800バイトです。写真の高さを６００バイトにする。',
      'Gpsで測定した。GPSで測定した。file.Gpsを開く。',
      '画像の容量は800バイトです。画像の横幅は800ピクセルです。',
      '画面を記録した。スクリーンセーバーを撮影する。スクリーンセーバーを設定した。',
      '`画像の幅は12バイト`。画像の幅は`800`バイトです。',
    ].join('\r\n');
    const run = async (enableWebTechDictionary: boolean) => (await analyze(text, { advanced: { enableWebTechDictionary } }))
      .filter(d => d.code === 'term-notation');
    expect(await run(true)).toMatchObject([
      { target: 'スクリーンセーバー', suggestions: ['スクリーンショット'] },
      { target: 'バイト', suggestions: ['ピクセル'] },
      { target: 'バイト', suggestions: ['ピクセル'] },
      { target: 'Gps', suggestions: ['「GPS」に変更する'] },
    ]);
    expect(await run(false)).toEqual([]);
  });

  it('技術用語の大文字・小文字を確認し、正しい表記や拡張子は維持する', async () => {
    const text = 'Powerpointでcsvを開く。PowerPointでCSVを開く。sample.csvを保存。';
    const run = async (enableWebTechDictionary: boolean) => (await analyze(text, { advanced: { enableWebTechDictionary } }))
      .filter(d => d.code === 'term-notation');
    expect(await run(true)).toMatchObject([
      { target: 'Powerpoint', suggestions: ['「PowerPoint」に変更する'] },
      { target: 'csv', suggestions: ['「CSV」に変更する'] },
    ]);
    expect(await run(false)).toEqual([]);
  });

  it('技術用語の表記と製品名を直し、一般動詞、拡張子、識別子とコードを除く', async () => {
    const text = '😀PostgreSqlとMySql。Microsoft excelを使う。WiFiとWi-fi。HtmlとPdf。\r\n' +
      'Wi-Fi、PostgreSQL、MySQL、Microsoft Excel。They excel at math. book.PdfとmyWifi。\n' +
      '`WiFi` と `Microsoft excel`。';
    const found = (await analyze(text)).filter(d => d.code === 'term-notation');
    expect(found.map(d => d.target)).toEqual(['PostgreSql', 'MySql', 'Microsoft excel', 'WiFi', 'Wi-fi', 'Html', 'Pdf']);
    expect(found.map(d => d.suggestions[0])).toEqual(
      ['PostgreSQL', 'MySQL', 'Microsoft Excel', 'Wi-Fi', 'Wi-Fi', 'HTML', 'PDF'].map(term => `「${term}」に変更する`)
    );
    expect(found[0].start).toEqual({ line: 0, character: 2 });
  });

  it('表外字の候補を語に合わせ、篩骨に道具の読みを当てない', async () => {
    const found = (await analyze('記録を改竄する。土を篩にかける。篩骨。')).filter(d => d.code === 'jouyou-kanji');
    expect(found).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: '改竄', suggestions: ['「改ざん」に変更する'] }),
      expect.objectContaining({ target: '篩', suggestions: ['「ふるい」に変更する'] }),
    ]));
    expect(found.filter(d => d.suggestions?.includes('「ふるい」に変更する'))).toHaveLength(1);
  });

  it('「決して」の呼応では元の動詞を残すよう案内する', async () => {
    expect((await analyze('決して約束を破ります。')).filter(d => d.code === 'adverb-agreement'))
      .toMatchObject([{ target: '決して', suggestions: ['文末の「ます」を「ません」に変更する'] }]);
  });

  it('動詞で終わる常体と敬体の混在を判定し、統一済みの文と無効時は指摘しない', async () => {
    const run = async (text: string, expression: unknown = {}) =>
      (await analyze(text, { proofreading: { expression } })).filter(d => d.code === 'style-inconsistency');
    const mixed = '朝の便は七時に出発する。乗り場は駅の東口です。';
    expect(await run(mixed)).toHaveLength(1);
    expect(await run(mixed, { styleConsistency: false })).toEqual([]);
    expect(await run(mixed, { preferPolite: true })).toMatchObject([{ target: 'する', suggestions: ['します'] }]);
    expect(await run('朝の便は七時に出発する。乗り場は駅の東口だ。')).toEqual([]);
    expect(await run('朝の便は七時に出発します。乗り場は駅の東口です。')).toEqual([]);
  });

  it('否定の依頼と助数詞の範囲を元のMarkdown上で返す', async () => {
    const text = '`一輪づつ`\r\n😀決して操作してください。\r\n一輪づつ飾る。';
    const diagnostics = await analyze(text);
    expect(diagnostics.filter(d => d.code === 'adverb-agreement')).toMatchObject([
      { target: 'してください', start: { line: 1, character: 7 }, suggestions: ['しないでください'] },
    ]);
    expect(diagnostics.filter(d => d.code === 'kana-usage')).toMatchObject([
      { target: 'づつ', start: { line: 2, character: 2 }, suggestions: ['ずつ'] },
    ]);
    const disabled = await analyze(text, { proofreading: { typo: { wordUsage: false } } });
    expect(disabled.some(d => d.code === 'kana-usage')).toBe(false);
  });

  it('広報向けの敬体は選択時だけ提案し、時制・音便と引用範囲を保つ', async () => {
    const text = '申請する。受け付ける。除く。施行された。資料を読んだ。例だ。資料である。先生がおっしゃる。';
    const run = async (expression: unknown) => (await analyze(text, { proofreading: { expression } }))
      .filter(d => d.code === 'style-inconsistency');
    expect(await run({})).toEqual([]);
    expect(await run({ preferPolite: true, styleConsistency: false })).toEqual([]);
    expect((await run({ preferPolite: true })).map(d => [d.target, d.suggestions[0]])).toEqual([
      ['する', 'します'], ['受け付ける', '受け付けます'], ['除く', '除きます'], ['れた', 'れました'],
      ['読んだ', '読みました'], ['だ', 'です'], ['である', 'です'], ['おっしゃる', 'おっしゃいます'],
    ]);
    const controls = '申請します。受け付けました。提出してください。申請期限。「申請する。資料を読む。」`読む。`';
    expect((await analyze(controls, { proofreading: { expression: { preferPolite: true } } }))
      .filter(d => d.code === 'style-inconsistency')).toEqual([]);
  });
});
