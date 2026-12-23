import { MeCabAnalyzer } from '../../mecab/analyzer';
import { MarkdownFilter } from '../../parser/markdownFilter';
import { AdvancedRulesManager } from '../advancedRulesManager';

describe('MissingSubjectRule', () => {
  const analyzer = new MeCabAnalyzer();
  const manager = new AdvancedRulesManager();
  const preceding = '田中さんは見積書を作成し、佐藤さんは承認しました。';
  const ambiguous = '取引先に見積書を送りました。';

  async function check(text: string) {
    const tokens = await analyzer.analyze(text);
    return manager.checkWithRules(text, tokens, ['missing-subject']);
  }

  it.each([
    '資料を送ります。',
    '駅に行きます。',
    'GitHubで管理します。',
    '昨日、買いました。',
    'とても嬉しかったです。',
    '昨日、書類を送りました。',
    '田中さんは会議に出ました。取引先に見積書を送りました。',
    '部長は担当者に依頼しました。取引先に見積書を送りました。',
    '田中さんは資料を作り、田中は内容を確認した。資料を送った。',
    '会議が終わり、受付が閉まりました。メールを送りました。',
    preceding + '佐藤さんが取引先に見積書を送りました。',
    preceding + '田中さんも取引先に見積書を送りました。',
    preceding + '取引先に見積書を送ります。',
    preceding + '取引先に見積書を送ってください。',
    preceding + '\n\n' + ambiguous
  ])('自然な省略や明示された動作主は指摘しない %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    [preceding, ambiguous],
    ['部長は計画をまとめ、課長は日程を調整した。', 'その後、契約書を確認した。'],
    ['兄が原稿を書き、妹が修正した。', '原稿を読み直した。']
  ])('動作主に複数の候補がある後続文だけを指摘する %s', async (before, after) => {
    const prefix = '\r\n😀' + before + '　';
    const diagnostics = await check(prefix + after);

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: 'missing-subject',
      range: {
        start: { line: 1, character: prefix.length - 2 },
        end: { line: 1, character: prefix.length - 2 + after.length }
      }
    });
  });

  it('Markdownのコードフェンス行を本文の診断範囲に含めない', async () => {
    const filter = new MarkdownFilter();
    const markdown = ['```markdown', preceding + ambiguous, '```', ''].join('\n');
    const { filteredText, excludedRanges } = filter.filter(markdown, {
      ...filter.getConfig(),
      preserveCodeBlockContent: true
    });
    const tokens = await analyzer.analyze(filteredText);
    const diagnostics = manager.checkWithRules(filteredText, tokens, ['missing-subject'], excludedRanges);

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].range).toEqual({
      start: { line: 1, character: preceding.length },
      end: { line: 1, character: preceding.length + ambiguous.length }
    });
  });
});
