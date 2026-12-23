/**
 * NounChainRule Tests
 */

import { Token } from '../../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext } from '../../../../shared/src/advancedTypes';
import { NounChainRule } from './nounChainRule';

function nounToken(surface: string, start: number, end: number): Token {
  return new Token({
    surface,
    pos: '名詞',
    posDetail1: '*',
    posDetail2: '*',
    posDetail3: '*',
    conjugation: '*',
    conjugationForm: '*',
    baseForm: surface,
    reading: '*',
    pronunciation: '*',
    start,
    end
  });
}

describe('NounChainRule', () => {
  let rule: NounChainRule;
  let context: RuleContext;

  beforeEach(() => {
    rule = new NounChainRule();
    context = {
      documentText: '',
      sentences: [],
      config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableNounChain: true }
    };
  });

  it('should ignore noun chains in label style ("ラベル: 説明")', () => {
    context.documentText = '- **IPA辞書内蔵**: npm installだけですぐに使えます';

    // 5連続名詞（threshold=5）を意図的に作る
    const tokens = [
      nounToken('**IPA', 2, 7),
      nounToken('辞', 7, 8),
      nounToken('書', 8, 9),
      nounToken('内', 9, 10),
      nounToken('蔵**', 10, 13)
    ];

    const diagnostics = rule.check(tokens, context);
    expect(diagnostics.length).toBe(0);
  });

  it('should detect noun chains in normal sentences', () => {
    context.documentText = 'IPA辞書内蔵により、すぐに使えます。';

    const tokens = [
      nounToken('IPA', 0, 3),
      nounToken('辞', 3, 4),
      nounToken('書', 4, 5),
      nounToken('内', 5, 6),
      nounToken('蔵', 6, 7)
    ];

    const diagnostics = rule.check(tokens, context);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0].code).toBe('noun-chain');
  });

  it('should not count pure symbols even if tokenizer marks them as nouns', () => {
    context.documentText = '**基本ウェブ技術用語**';

    // 旧挙動では「**」などが名詞扱いになると 5 連続名詞になり得るが、
    // 記号のみのトークンは名詞連続のカウントから除外する。
    const tokens = [
      nounToken('**', 0, 2),
      nounToken('基本', 2, 4),
      nounToken('ウェブ', 4, 7),
      nounToken('技術', 7, 9),
      nounToken('用語', 9, 11),
      nounToken('**', 11, 13)
    ];

    const diagnostics = rule.check(tokens, context);
    expect(diagnostics.length).toBe(0);
  });

  it('should ignore noun chains inside Markdown links', () => {
    context.documentText = '[IPA辞書内蔵形態素解析](https://example.com)';

    const tokens = [
      nounToken('IPA', 1, 4),
      nounToken('辞', 4, 5),
      nounToken('書', 5, 6),
      nounToken('内', 6, 7),
      nounToken('蔵', 7, 8),
      nounToken('形態素解析', 8, 13)
    ];

    const diagnostics = rule.check(tokens, context);
    expect(diagnostics.length).toBe(0);
  });

  const checkChain = (before: string, nouns: string[], after: string) => {
    let start = before.length;
    const tokens = nouns.map(surface => {
      const token = nounToken(surface, start, start + surface.length);
      start = token.end;
      return token;
    });
    context.documentText = before + nouns.join('') + after;
    return rule.check(tokens, context);
  };

  it.each<[string, string[], string]>([
    ['登録は', ['令', '和', '七', '年', '十二月', '一', '日'], 'に受け付けます。'],
    ['発行日は', ['令', '和', '七', '年', '十', '月', '以後'], 'とします。'],
    ['書類の', ['うち', '昭和', '六', '十', '年', '十', '月'], 'に受領したものを提出する。'],
    ['森林法（昭和二十六年法律第', ['二', '百', '四', '十', '九', '号'], '）に基づく。'],
    ['（', ['令', '和', '六', '年', '国土', '交通省', '告示'], '第１号）を参照。'],
    ['（', ['令', '和', '７', '年', '４', '月', '１', '日', '付け', '文部', '科学', '省', '総合', '教育', '政策', '局長', '通知'], '）を参照。'],
    ['添付するのは', ['周辺', '生活', '環境', '影響', '評価', '書'], 'です。'],
    ['説明会で', ['医療', '給付', '等', '対象', 'サービス'], 'を案内する。'],
    ['窓口で「', ['市民', '文化', '会館', '団体', '利用', '登録', '申請', '書'], '」を提出する。'],
    ['都市計画では第', ['二', '種', '中高層', '住居', '専用', '地域'], 'に当たる。']
  ])('定型の名称または日付を分割しない %s %j %s', (before, nouns, after) => {
    expect(checkChain(before, nouns, after)).toEqual([]);
  });

  it('同じ文の説明に含まれる長い名詞列を、正式名称と区別して診断する', () => {
    const before = '「団体利用登録申請書」は';
    const nouns = ['市民', '文化', '会館', '全館', '共通'];
    const diagnostics = checkChain(before, nouns, 'で利用できます。');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: 'noun-chain',
      range: {
        start: { line: 0, character: before.length },
        end: { line: 0, character: before.length + nouns.join('').length }
      }
    });
  });
});
