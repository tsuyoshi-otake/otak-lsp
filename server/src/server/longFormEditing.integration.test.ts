/** otak-lsp 1.0.29の長文編集で再現した診断を実際の形態素解析から確認する。 */
import { TextDocument } from 'vscode-languageserver-textdocument';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { TokenFilter } from '../semantic/tokenFilter';
import { GrammarChecker } from '../grammar/checker';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { createDocumentAnalyzer } from './documentAnalyzer';
import { resolveConfiguration } from './configManager';

jest.setTimeout(20000);
const analyzer = createDocumentAnalyzer(
  new MeCabAnalyzer(), new CommentExtractor(), new MarkdownFilter(), new TokenFilter(),
  new GrammarChecker(), new AdvancedRulesManager(), new ProofreadingRulesManager()
);

async function analyze(text: string, language = 'plaintext', settings = {}) {
  const doc = TextDocument.create('file:///draft.' + (language === 'markdown' ? 'md' : 'txt'), language, 1, text);
  const { config, advancedConfig, proofreadingConfig } = resolveConfiguration(settings);
  const result = await analyzer.analyze(doc, config, advancedConfig, false, undefined, undefined, proofreadingConfig);
  expect(result.status).toBe('completed');
  const matches = (code: string) => result.diagnostics.filter(d => d.code === code);
  const spans = (code: string) => matches(code).map(d => doc.getText(d.range));
  return { matches, spans, result };
}

describe('長文の取材原稿', () => {
  it.each([
    ['見れます', '見られます'], ['見れなかった', '見られなかった'], ['見れたら', '見られたら'],
    ['来れる', '来られる'], ['来れて', '来られて'], ['来れません', '来られません']
  ])('「%s」の修正案で活用語尾を落とさない', async (before, after) => {
    const prefix = '撮影場所を調べました。\r\n😀明日も';
    const { matches } = await analyze(prefix + before + '。');
    const errors = matches('ra-nuki');
    expect(errors).toHaveLength(1);
    const { range, data } = errors[0];
    expect(range.start).toEqual({ line: 1, character: '😀明日も'.length });
    const tail = before.slice(range.end.character - range.start.character);
    expect(data).toMatchObject({ suggestions: [after.slice(0, after.length - tail.length)] });
  });

  it('五段の可能形・仮定形・目的語のある「いれる」とら抜きの「居れる」を区別する', async () => {
    const { spans } = await analyze('写真を見れば分かる。明日来れば会える。ここで写真を撮れる。お茶をいれる。水を入れる。一緒に居れる。');
    expect(spans('ra-nuki')).toEqual(['居れる']);
  });

  it('括弧内を確認しない指定は活用したら抜きにも適用する', async () => {
    const { matches } = await analyze('（写真が見れます。）\n明日来れます。', 'plaintext',
      { proofreading: { typo: { checkInBrackets: false } } });
    expect(matches('ra-nuki').map(d => d.range.start.line)).toEqual([1]);
  });

  it('名詞の並列と「にも」の並列に助詞重複や主語の追加を提案しない', async () => {
    const { spans } = await analyze('大人も子どもも参加できます。犬も猫も好きです。子供にも大人にも好評でした。私も何度も確認した。とても嬉しかったです。');
    expect(spans('particle-repetition')).toEqual([]);
    expect(spans('missing-subject')).toEqual(['とても嬉しかったです。']);
  });

  it('引用と地の文の助詞を分け、同じ節内の重複を残す', async () => {
    const { spans } = await analyze('彼は「私は帰ります」と答えた。母は（父は不在で）居間にいた。私は本を彼は読む。彼は「私が彼が正しい」と言った。');
    expect(spans('particle-repetition')).toEqual(['は本を彼は', 'が彼が']);
  });

  it('話題を示す「では」「には」と、後続の場所・相手の格助詞を区別する', async () => {
    const { spans } = await analyze('この町では図書館で資料を読めます。私には上司に伝える責任がある。私は本を彼は読む。');
    expect(spans('particle-repetition')).toEqual(['は本を彼は']);
  });

  it.each(['\n', '\r\n'])('段落が変われば語尾を数え直し、通常の改行では数え続ける %j', async eol => {
    const text = ['先頭です。次です。', '  ', '別の段落です。', '', '朝です。', '昼です。', '夜です。'].join(eol);
    const { matches } = await analyze(text);
    expect(matches('monotonous-ending').map(d => [d.range.start.line, d.range.end.line])).toEqual([[4, 6]]);
  });

  it('発話の引用を閉じる位置に句点を足さず、括弧内の文は確認する', async () => {
    const { spans } = await analyze('彼は「私は帰ります」と答えた。「今日は晴れだ」って話した。（以下「資料」という）');
    expect(spans('period-before-close-bracket')).toEqual(['）']);
  });

  it('結びのあいさつと存在を表す「も」で主語を要求しない', async () => {
    const { spans } = await analyze('ご協力のほどよろしくお願いいたします。古い写真もあります。昨日、買いました。');
    expect(spans('missing-subject')).toEqual(['昨日、買いました。']);
  });

  it('入力時に重ねた句読点の2文字目を指す。引用した記号と三点リーダは維持する', async () => {
    const { matches } = await analyze('😀公開します。。\r\n次に、、確認します。「。。」や「、、」は記号の例です。なるほど……。');
    const errors = matches('duplicate-punctuation');
    expect(errors.map(d => d.range.start)).toEqual([
      { line: 0, character: '😀公開します。'.length },
      { line: 1, character: '次に、'.length }
    ]);
    expect(errors.every(d => d.range.end.character === d.range.start.character + 1)).toBe(true);
  });

  it.each([{ enable: false }, { duplicatePunctuation: false }])('約物の設定 %j で重複チェックを停止する', async punctuation => {
    const { spans } = await analyze('公開します。。', 'plaintext', { proofreading: { punctuation } });
    expect(spans('duplicate-punctuation')).toEqual([]);
  });
});

describe.each(['\n', '\r\n'])('Markdown手順書 %j', eol => {
  it('句読点重複の診断ではインラインコード、リンク先、抑制行を除外する', async () => {
    const text = ['`例です。。` [例](./例、、.md)', '<!-- otak-lsp-disable-next-line duplicate-punctuation -->',
      '対象外です。。', '対象です。。'].join(eol);
    expect((await analyze(text, 'markdown')).matches('duplicate-punctuation').map(d => d.range.start.line))
      .toEqual([3]);
  });
  it('表の操作手順では主語補完を控え、セル内の誤記と通常の文章を検査する', async () => {
    const text = ['| 操作 | 説明 |', '| --- | --- |',
      '| 登録 | 明るさを調整した画像を登録します。 |', '| 保存 | 資料をを保存します。 |',
      '| 例文 | 昨日、買いました。 |', '', '資料を保存します。'].join(eol);
    const { spans } = await analyze(text, 'markdown');
    expect(spans('missing-subject')).toEqual(['昨日、買いました。', '資料を保存します。']);
    expect(spans('double-particle')).toEqual(['をを']);
  });

  it('非表示のHTMLコメントは診断せず、抑制指示・本文・未完成コメントを維持する', async () => {
    const text = [
      '原稿です。<!-- 私はは編集者です。', '資料をを確認します。 -->本文はは直します。',
      '<!-- otak-lsp-disable-next-line double-particle -->', '私はは抑制されます。',
      '本文をを直します。', '<!-- 作業中', '私はは記録します。'
    ].join(eol);
    const { matches } = await analyze(text, 'markdown');
    expect(matches('double-particle').map(d => d.range.start.line)).toEqual([1, 4, 6]);
  });

  it('コメントだけのファイルの無効な抑制指示を消さず、エスケープしたコメントは指示にしない', async () => {
    const invalid = await analyze('<!-- otak-lsp-disable-line Invalid_Code -->', 'markdown');
    expect(invalid.matches('otak-lsp-invalid-directive')).toHaveLength(1);
    const escaped = await analyze('\\<!-- otak-lsp-disable-next-line double-particle -->' + eol + '私はは保存した。', 'markdown');
    expect(escaped.spans('double-particle')).toEqual(['はは']);
  });

  it('書式をまたいだ二重助詞は後の助詞だけを指し、空白や実データは飛び越えない', async () => {
    const text = [
      '😀私は**は**出発した。私**は**は保存した。', '[資料を](./guide.md)を保存した。**資料を**を保存した。',
      '私は は学生だ。私は`見本`は保存した。私は[見本](./guide)は保存した。私は** は保存した。',
      '私はは保存した。'
    ].join(eol);
    const { spans, matches } = await analyze(text, 'markdown');
    expect(spans('double-particle')).toEqual(['は', 'は', 'を', 'を', 'はは']);
    expect(matches('double-particle')[0].range.start).toEqual({ line: 0, character: '😀私は**'.length });
    expect((await analyze('私は**は**出発した。')).spans('double-particle')).toEqual([]);
  });

  it('強調された助詞も確認し、実際の空白と未完成の書式は境界にする', async () => {
    const { spans } = await analyze('学校に**を**行く。学校に**を行く。学校に を行く。', 'markdown');
    expect(spans('particle-sequence')).toEqual(['を']);
  });

  it('移動経路の語を強調またはリンクにしても「を」の判定を維持する', async () => {
    const { spans } = await analyze([
      '私は**公園**を歩きます。私は[公園](./park)を歩きます。',
      '私は**[公園](./park)**を歩きます。私は学校を**行く**。お茶を**いれる**。'
    ].join(eol), 'markdown');
    expect(spans('verb-particle-mismatch')).toEqual(['を']);
    expect(spans('ra-nuki')).toEqual([]);
  });

  it('参照リンクの定義にあるURLとタイトルを本文として校正しない', async () => {
    const text = [
      '「編集」を選択して、[私のの手順][guide]を確認してください。', '',
      '[guide]: ./資料/私はは.md "私ははタイトル"', '[faq]: <https://example.org/faq>',
      '  "あなたははタイトル"', '', '本文はは保存します。', '[^note]: 脚注はは残す。'
    ].join(eol);
    const { matches, spans } = await analyze(text, 'markdown');
    expect(matches('double-particle').map(d => d.range.start.line)).toEqual([0, 6, 7]);
    expect(spans('quotation-style-mix')).toEqual([]);
  });

  it('未完成の定義、通常の次行、例示コードは本文を隠さない', async () => {
    const text = ['[guide]: ./guide', '私はは次の文です。', '[incomplete]:', '私はは本文です。',
      '```markdown', '[sample]: ./私はは.md', '```'].join(eol);
    expect((await analyze(text, 'markdown')).matches('double-particle').map(d => d.range.start.line))
      .toEqual([1, 3, 5]);
  });
});
