/**
 * NounChainRule Tests
 */

import * as fc from 'fast-check';
import { Token } from '../../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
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

  it('任意の地名や事業分野でも名称は保護し、後続の作業や依頼の連鎖は検出する', () => {
    const place = fc.array(fc.constantFrom('藍', '空', '星', '砂', '冬', '森', '峰', '浜'), {
      minLength: 2, maxLength: 4
    }).map(chars => chars.join(''));
    fc.assert(fc.property(place,
      fc.constantFrom('沿岸', '高原', '森林', '水辺'),
      fc.constantFrom('調査', '保全', '観測', '整備'),
      (region, area, subject) => {
        const stem = [region, '市', area, subject];
        for (const head of [['推進', '課'], ['専門', '員'], ['助成', '金'], ['支援', 'システム'], ['協議', '会']]) {
          expect(checkChain('新設する', [...stem, ...head], 'について説明する。')).toEqual([]);
        }
        const chain = [...stem, '項目', '変更', '承認', '依頼'];
        expect(checkChain('次の', chain, 'を確認する。')).toHaveLength(1);
        expect(checkChain('次の', [...chain, '担当者'], 'に確認する。')).toHaveLength(1);
      }
    ), { seed: 73401, numRuns: 64 });
  });

  it.each<[string[]]>([
    [['平均', '年収', '１', '２', '０', '万', '円', '以上']],
    [['３', '億', '６', '千', '万', '件']],
    [['体重', '１', 'キログラム', '当たり', '９', 'mg']],
    [['令', '和', '十', '三', '年度', '末']],
    [['１', '１', '月', '２', '４', '日', '付け']],
    [['令和', '９', '年', '３', '月', '分', '利用', '料']],
    [['音響', '信号', '測定', '制御', '装置']],
    [['登録', '対象', '事業', '者・', '申請', '受付', '期間']]
  ])('数量・日付・複合名詞・並列を分割しない %j', nouns => {
    expect(checkChain('今回の', nouns, 'を示す。')).toEqual([]);
  });

  it('並列の片側が読みにくい場合は中黒以降の該当範囲だけを指摘する', () => {
    const before = '📋確認するのは';
    const nouns = ['広域', '連携', 'サーバー・データ', '転送', '手順', '変更', '承認', '申請'];
    const diagnostics = checkChain(before, nouns, 'です。');
    expect(diagnostics).toHaveLength(1);
    const { start, end } = diagnostics[0].range;
    expect(context.documentText.slice(start.character, end.character)).toBe('データ転送手順変更承認申請');
  });

  it('連鎖の一部が数量や日付でも後続の作業を含めた指摘は消さない', () => {
    expect(checkChain('現在の', ['令和', '十二', '年度', '予算', '変更', '検討', '結果'], 'を示す。')).toHaveLength(1);
    expect(checkChain('提出した', ['３', '万', '台', '出荷', '実績', '報告', '資料'], 'を確認する。')).toHaveLength(1);
  });

  it('分割案のある名詞列も設定した閾値に従う', () => {
    context.config.nounChainThreshold = 7;
    expect(checkChain('', ['品質', '管理', '体制', '強化', '計画', '書'], 'を読む。')).toEqual([]);
  });

  it('実辞書で制度名や機器名を保持し、同じ文中の長い手続の列だけを検出する', async () => {
    const analyzer = new MeCabAnalyzer();
    const description = '輸送経路変更承認依頼書';
    context.documentText = `海底地震観測支援制度に基づき、海洋環境自動測定装置の${description}を提出した。`;
    const tokens = await analyzer.analyze(context.documentText);
    const diagnostics = rule.check(tokens, context);
    expect(diagnostics).toHaveLength(1);
    const { start, end } = diagnostics[0].range;
    expect(context.documentText.slice(start.character, end.character)).toBe(description);
  });

  it('実辞書で法令の題名・条番号と定義語、発出番号をまたぐ機関名を保つ', async () => {
    const analyzer = new MeCabAnalyzer();
    const texts = [
      '都市熱環境改善ニ関スル法律を参照する。',
      '地方森林再生振興法（昭和三十年法律第八号）による。',
      '研究設備開発振興法の規定による。',
      '地域住民教育研究計画に基づく。',
      '地区特別建築最低基準第十八条に従う。',
      '広域再生資源利用事業指針を変更する。',
      '農業保険料納付免除期間を通算する。',
      '地域振興支援金調整率を改定する。',
      '年次資源利用状況報告書の様式を示す。',
      '住民交流情報提供拠点とは、多世代の交流に用いる場所をいう。',
      '平成八年文教発３２９第六号文化庁研究調査・総務局長通知を参照する。',
      '「船舶用登録証明書の発行方法」と「家屋倒壊危険度調査一覧表」を読む。',
      '「地域研究計画」（令和３年５月２日審議会決定）を改める。'
    ];
    for (const text of texts) {
      const tokens = await analyzer.analyze(text);
      expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold).length).toBeGreaterThan(0);
      expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
    }
  });

  it('業務の種類と区域の名称を保ち、名称に作業が続く場合は検出する', async () => {
    const analyzer = new MeCabAnalyzer();
    const names = [
      '一般貨物自動車運送業者', '産地直送貨物運送業', '文化財修復研修事業等',
      '冷凍食品一時保管許可', '登録住宅耐震補強店', '車両進入制限区域外'
    ];
    for (const name of names) {
      const text = `📋${name}について、${name}変更承認依頼を確認する。`;
      const tokens = await analyzer.analyze(text);
      const chains = rule.detectNounChains(text, tokens, context.config.nounChainThreshold);
      expect(chains).toHaveLength(2);
      const found = rule.check(tokens, { ...context, documentText: text });
      expect(found.map(({ range }) => text.slice(range.start.character, range.end.character)))
        .toEqual([`${name}変更承認依頼`]);
    }
  });

  it.each([
    ['令和', '二十', '年', '九月', '末', '頃'],
    ['昭和', '五十', '年', '二月', '分', '以前'],
    ['同', '月', '二十', '五', '日', '以後'],
    ['同年', '九月', '十', '一', '日', '以前'],
    ['施行', '後', '十', '五', '日', '以内'],
    ['百', '分', 'の', '二十', '五', '以上'],
    ['午後', '十', '時', '二十', '分', '頃'],
    ['青葉', '区', '緑', '町', '５', '丁目'],
    ['北浜', '三', '丁目', '１２', '番', '５', '号'],
    ['法', '別表', '九', '十', '二'],
    ['太平洋', '沿岸', '整備', '法', '附則']
  ])('参照や数量の全体だけを保護する %s', (...parts) => {
    expect(checkChain('対象は', parts, 'です。')).toEqual([]);
    expect(checkChain('対象は', [...parts, '変更', '報告', '受付'], 'です。')).toHaveLength(1);
  });

  it('「とは」だけで定義と判断せず、「作業」の末尾を業種名としない', () => {
    expect(checkChain('', ['住民', '交流', '情報', '提供', '拠点'], 'とは別に設ける。')).toHaveLength(1);
    expect(checkChain('', ['機材', '搬入', '順序', '調整', '作業'], 'を始める。')).toHaveLength(1);
    expect(checkChain('', ['他社', '製品', '素材', '評価', '法'], 'を試す。')).toHaveLength(1);
    expect(checkChain('', ['機材', '修理', '変更', '依頼', '申請', '書'], 'を示す。')).toHaveLength(1);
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
