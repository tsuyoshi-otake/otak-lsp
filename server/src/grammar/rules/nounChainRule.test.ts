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

  it.each([
    '沿岸協定（令和九年十二月七日アジア・太平洋連絡会議決議）を公表した。',
    '要領（２０２３年９月２０日県都市政策局長決定）に従う。',
    '今年度の支払総額は６億円程度以下とする。',
    '町内別一区画ごとに割り当てる。',
    '公有地使用許可協議書等の写しを提出した。',
    '海洋観測基準水温項目を追加した。',
    '公営住宅管理令上は申請できない。',
    '小学校給食費基本通達８－１５－６《費用》を参照。',
    '毎年8月初旬ごろに報告書を送る。',
    '令和八年一月十一日以後これを適用する。',
    '県環境委員会総務長におかれては連絡願います。',
    '地域再生推進プラン策定に向けて議論した。',
    '特典付き地域交通回数券を販売します。',
    '県が公表した「希少植物保全対象種リスト」に掲載する。',
    '甲府東北調整池内で観察した。',
    '環境事務所海岸対策課（北部）に連絡してください。',
    'まちづくり推進課地域計画係へ相談してください。',
    '「北条宿歴史景観地区」内で撮影する。',
    '小田原河岸横穴墓群（平安時代）は県の史跡に指定された。',
    '「南山城古代山城遺跡出土品」が登録された。',
  ])('閾値を超えていても日付・参照先・名称の内部を分割しない %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold).length).toBeGreaterThan(0);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it.each([['２', 'Ｄ'], ['2', 'D'], ['２Ｄ'], ['23', 'E', 'F']])(
    '桁や英字の分割に依存せず、区分の記号と直後の記述がそろうときだけ保護する %s', (...code) => {
      const parts = ['沿岸', '保全', '指定', ...code, '群'];
      const tokens: Token[] = [];
      let text = '';
      for (const part of parts) {
        tokens.push(nounToken(part, text.length, text.length + part.length));
        text += part;
      }
      expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
      expect(rule.check(tokens, { ...context, documentText: text + 'に分類された。' })).toEqual([]);
      expect(rule.check(tokens, { ...context, documentText: text + 'を調べた。' })).toHaveLength(1);
    });

  it.each([
    ['📌「北条宿歴史景観地区」内で交付業務変更確認申請手順を調べる。', '交付業務変更確認申請手順'],
    ['令和八年一月十一日以後これと申請手続変更確認依頼を分ける。', '申請手続変更確認依頼'],
    ['規程（令和六年一月八日受付変更申請作業会議決定）を参照した。', '令和六年一月八日受付変更申請作業会議決定'],
    ['改修費５億円程度以上申請受付手順変更依頼を調べる。', '改修費５億円程度以上申請受付手順変更依頼'],
    ['「公園受付承認変更申請リスト」に掲載。', '公園受付承認変更申請リスト'],
    ['移転促進プラン策定手順見直し作業結果を示す。', '移転促進プラン策定手順見直し作業結果'],
  ])('名称に続く業務の説明や引用中の手続の列は残す %s', async (text, expected) => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    const hits = rule.check(tokens, { ...context, documentText: text });
    expect(hits.map(d => text.slice(d.range.start.character, d.range.end.character))).toEqual([expected]);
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
    ['公示（', ['令和', '七年', '三月', '二日', '付け', '７', '財', '総', '庶'], '第十一号）を参照する。'],
    ['', ['取得', '日', '後', '六', 'か月', '間'], '有効です。'],
    ['', ['当該', '完全', '支配', '子', '会社', '等'], 'の事業年度を記載する。'],
    ['', ['特定', '取得', '請求', '権', '付', '優先', '株式'], 'を発行した。'],
    ['', ['水溶', '性', '無機', '化合', '物'], 'の量を測る。'],
    ['', ['都道府県', '農林', '政策', '局長', '宛て', '通達'], 'を引用した。'],
    ['', ['食品', '衛生', '管理', '資格', '者', '検定'], 'の試験を実施する。'],
    ['次の', ['林業', '用', '施設', '設置', '等'], 'のための許可を求める。'],
    ['「', ['緑', '浜', '市', '自然', '保護'], 'と住みよいまちの条例」を公布した。'],
    ['第', ['八', '次', '青葉', '町', '国土', '利用', '計画'], 'を参照した。'],
    ['「', ['森林', '保全', '推進', '都市', '宣言'], '」を発表した。'],
    ['', ['予想', '最大', '震度', '６', '強', '以下'], 'のときに行う。'],
    ['市は', ['２', '０', '４', '０', '年', 'クリーン', 'シティ'], 'の実現を掲げる。'],
    ['工事は', ['東西', '商事', '有限', '会社', '高岡', '製造', '所'], 'で実施する。'],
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
    expect(checkChain('「', ['任意', '部署', '登録', '変更', '確認'], 'の条例」を公布する。')).toHaveLength(1);
    expect(checkChain('', ['事務', '用', '施設', '建設', '工程', '見直し'], 'について議論する。')).toHaveLength(1);
    expect(checkChain('', ['最大', '震度', '７', '弱', '以上'], 'と書いた。')).toHaveLength(1);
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

  it('実辞書で接尾辞・引用・出典・後続する動作から名称や期間を区別する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const text of [
      '沿岸環境保全特別講座履修生等を募集する。',
      '若手演奏者育成音楽教室研修生を募集する。',
      '「はるかぜ河川再生戦略２０３５」を紹介する。',
      '『広域海岸防潮計画等』には図面もある。',
      '指定土砂搬出等作業の記録を残す。',
      '返却後三年間保管する。',
      '解約後３週間保存しなければならない。',
      '地域選択型時差出勤制を導入する。',
      '市立小学校児童指導要録を読む。',
      '報告（令和六年三月二日青森県公表）に記載した。',
      '資料(本年4月1日経済産業省取りまとめ)を参照する。',
      '海外渡航傷害保険等に加入した。',
      '小型船舶損害補償共済の情報を得た。',
      '森林整備協力事業者一覧を読む。',
      '子育て支援相談窓口等へ連絡する。',
      '動力ポンプ用排水弁を操作する。',
      '入会申請書３ページ目の欄を埋める。'
    ]) {
      const tokens = await analyzer.analyze(text);
      // 名詞数が閾値未満でたまたま無指摘になった例を混ぜない。
      expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
      expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
    }
  });

  it('実辞書で引用の不一致・工程の列挙・名称や日付に続く作業を検出する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const text of [
      '西部総合工業合同会社工場変更承認申請を確認した。',
      '2035年データ集計結果確認作業を行う。',
      '「交通機関利用変更承認プロジェクト」を読む。',
      '令和十一年市民生活変更確認依頼第四十号を示す。',
      '「森林管理変更承認計画」を参考にする。',
      '「機材搬入順序調整作業をまとめた計画」を示す。',
      '『沿岸緑化管理計画2030」を読む。',
      '指定土砂搬出等作業変更申請を受理する。',
      '環境機器搬入調整作業を進める。',
      '地域選択型時差出勤制変更承認依頼を受ける。',
      '報告（令和五年四月三日照会結果確認作業）を参照する。',
      '返却後三年間保管変更申請を行う。',
      '海外渡航傷害保険更新確認依頼を提出した。',
      '入会申請書３ページ目変更依頼を受ける。',
      '部署設備修理手順一覧を配る。'
    ]) {
      const tokens = await analyzer.analyze(text);
      expect(rule.check(tokens, { ...context, documentText: text })).toHaveLength(1);
    }
  });

  it.each([
    '令和九年度公表の数値を使った。',
    '毎年五月十二日以降速やかに配布する。',
    '湿度の第２四分位数を確認した。',
    '第90百分位点で比較する。',
    '医療研修実施組織全体で考える。',
    '食品管理基準農薬残留項目に追加した。',
    '基準月間平均販売額の推移を調べる。',
    '原案（令和三年五月二日資源保全推進本部決定）を読む。',
    '改正（平成十九年国土交通省・経済産業省令第四十七号）を確認した。',
    '報告（昭和四十八年農産指第四十号）を引用した。',
    '海山商事合同会社函館第二工場において実施した。',
    '「東山町水源保護プロジェクト」に取り組む。',
    '地区の防災活動安全五原則を定めた。',
    '九州三大山車祭りの一つだ。',
  ])('実辞書で複数の語に分かれる名称・引用・指標を一まとまりにする %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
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

  it.each([
    'この項において「地域花粉到達予測図」という。',
    '「特定地域夜間訪問活動」とあるのは「臨時地域昼間巡回活動」と読み替える。',
    '第二百七十条第五項に規定する学校演劇芸術普及活動を除く。',
    '広域海底通信用回線の用に供する。',
    '特定重症者継続療養費用の額を算定する。',
    '改正前の都市近郊緑地育成法の例による。',
    '農村地域自然回復法別表第一の上欄に掲げる事業である。',
    '基準は令和十六年度当初現在を基に定める。',
    '毎年四月一日午前零時から適用する。',
    '平均収容定員数百三十名以上の団体を対象とする。',
    '令和八年三月二十一日付通達を参照する。',
    '平成八年五月一日以前取得分を対象とする。',
    '登録有機野菜取扱者は記録する。',
    '公共交通利用促進協力員に委嘱する。',
    '地方森林資源評価額を定める。',
    '高さ二十五メートル三十センチメートルとする。',
    '次に掲げる高層建築物点検特例に該当する場合とする。',
    '被災沿岸地域産業復旧拠点の指定を行う。',
    '当該輸送経路一時閉鎖区間については対象から除く。',
  ])('直近の規定・呼称の引用・数量の単位を実辞書で判定する %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold).length).toBeGreaterThan(0);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it('定義の後だけ同一の未知語を認め、次の文書と名称に続く作業には適用しない', async () => {
    const analyzer = new MeCabAnalyzer();
    const term = '沿岸気象観測重点拠点';
    const text = `${term}を探す。${term}（強風時に観測する場所をいう。）を定める。${term}を探す。当該${term}等を利用する。${term}変更承認依頼を受ける。`;
    const ranges = async (documentText: string) => rule.check(await analyzer.analyze(documentText), { ...context, documentText })
      .map(({ range }) => range.start.character);
    expect(await ranges(text)).toEqual([0, text.lastIndexOf(term)]);
    expect(await ranges(`${term}を探す。`)).toEqual([0]);
  });

  it('法令の参照・括弧・数値の周りでも名称が未定義なら作業を残す', () => {
    const parts = ['野外', '調査', '地域', '資源', '探索', '拠点'];
    for (const [before, after] of [
      ['前条に規定する', 'に対して交付する。'],
      ['', '（現地で調査する場所をいう。）を設ける。'],
      ['「', '」と読み替える。'],
      ['', 'の指定を行う。']
    ]) {
      expect(checkChain(before, parts, after)).toEqual([]);
      expect(checkChain(before, [...parts, '確認', '申請', '手順'], after)).toHaveLength(1);
    }
    expect(checkChain('「', parts, '」は長い言葉だ。')).toHaveLength(1);
    expect(checkChain('', parts, '（案）を読む。')).toHaveLength(1);
    for (const reference of [
      ['附則', '第', '二十五', '条', 'の', '三', '第', '二', '項', 'ただし書'],
      ['別記', '様式', '第', '百', '十二', '号', '備考'],
      ['二', '千', '二', '十', '六', '年', '四', '月', '末日', '現在'],
      ['遠隔', '計測', '設備', '総', '容量', '三百', 'リットル', '以下']
    ]) {
      expect(checkChain('', reference, 'に従う。')).toEqual([]);
      expect(checkChain('', [...reference, '変更', '依頼', '手順'], 'に従う。')).toHaveLength(1);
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

  it('実辞書で制度・等級付き資格・緯度経度と、定義された名称を分割しない', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const text of [
      '国外研修生活支援手当等を支給する。',
      '域内希少植物種子貯蔵庫の設置に関する条例を読む。',
      '水位観測用防護柵その他条例で定める施設を設置する。',
      '第二級地質環境調査士の資格を要する。',
      '第一種航空機安全整備士を置く。',
      '北緯三十三度十二分東経百二十五度五分を基点とする。',
      '東経１２８度３２分８秒南緯２１度９分１２秒で観測する。',
      '北緯四十一度三十分以北を調査する。',
      '「水上避難経路案内板」とは、経路を表示する看板をいう。',
      '看板（以下「水上避難経路案内板」という。）を設置する。',
      '水上避難経路案内板（以下「案内板」という。）を設置する。'
    ]) {
      const tokens = await analyzer.analyze(text);
      expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
      expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
    }
  });

  it('未知の分野にも等級と制度区分を適用し、名称に続く手続を隠さない', () => {
    const domain = fc.array(fc.constantFrom('樹', '島', '岬', '湖', '錦', '樺', '峡'), {
      minLength: 2, maxLength: 4
    }).map(chars => chars.join(''));
    fc.assert(fc.property(domain, fc.constantFrom('３', '二', '5'), (subject, grade) => {
      const names = [
        [grade, '級', subject, '環境', '観測', '士'],
        [grade, '種', subject, '輸送', '業務'],
        ['登録', subject, '巡回', '保全', '事業'],
        ['特定', subject, '市場', '先物', '取引'],
        ['地域', subject, '産業', '組合', '員', '期間'],
        ['共同', subject, '運営', '規程', '変更', '許可', '申請', '書'],
        ['広域', subject, '調査', '支援', '手当', '等']
      ];
      for (const name of names) {
        expect(checkChain('', name, 'を確認する。')).toEqual([]);
        expect(checkChain('', [...name, '変更', '承認', '依頼'], 'を確認する。')).toHaveLength(1);
      }
    }), { seed: 41879, numRuns: 30 });
  });

  it('座標・範囲・条項の一部に似た語句だけでは除外しない', () => {
    for (const parts of [
      ['西経', '百', '五十', '度', '二十', '分'],
      ['十', '人', '以上', '二十', '人', '以内'],
      ['申請', '後', '三', '箇月', '以内'],
      ['同年', '同月', '二', '十', '日', '以前'],
      ['第', '三', '十', '条', '後段'],
      ['第', '二', '号', '施行', '日', '以後']
    ]) {
      expect(checkChain('', parts, 'を示す。')).toEqual([]);
      expect(checkChain('', [...parts, '内容', '変更', '依頼'], 'を出す。')).toHaveLength(1);
    }
    expect(checkChain('「', ['機材', '移設', '変更', '承認', '依頼'], '」という文章を読む。')).toHaveLength(1);
    expect(checkChain('', ['機材', '手順', '変更', '計画', '案'], 'の運用に関する条例を読む。')).toHaveLength(1);
  });

  it('法令の列挙語「その他」の両側にある作業名は独立した範囲で診断する', async () => {
    const analyzer = new MeCabAnalyzer();
    const text = '📋予算変更検討結果報告書その他機材移設変更承認依頼を確認する。';
    const tokens = await analyzer.analyze(text);
    const found = rule.check(tokens, { ...context, documentText: text });
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character)))
      .toEqual(['予算変更検討結果報告書', '機材移設変更承認依頼']);
  });

  it.each([
    '科学技術国際企画室は本庁に置く。',
    '地域森林保全指導官を任命する。',
    '海底地形調査専門員免状を交付する。',
    '新規研修参加決定通知書を発行する。',
    '地域映像配信者登録簿に記載する。',
    '教育支援基金運用契約を締結する。',
    '学校給食供給委託契約に係る規定を整える。',
    '公的住宅管理法人法及び住宅条例を改正する。',
    '地域防災支援条例施行規則別記様式を改める。',
    '臨時輸送燃料確保命令（第十一条を参照）を適用する。',
    '国際森林技術展示会実行代表の設置に関する特別措置法を確認する。',
    '令和五年七月二日以降発生する事由に限る。',
    '小数点以下五位未満を切り捨てる。',
    '面積を四十五対五十五の比で配分する。',
    '水力発電事業者間の協議を行う。',
    '自動制御用加熱炉を設置する。'
  ])('役職・証明書・法令名や数量は名詞の数だけで分割しない %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold).length).toBeGreaterThan(0);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it.each([
    '屋外用落雷警報器を用いる。',
    '航空輸送業専用部品を保管する。',
    '個人情報管理委託先へ連絡する。',
    '繁忙期臨時配置職員を募集する。',
    '全国工芸振興組合員の名簿を作成する。',
    '全国工芸振興組合員期間を通算する。',
    '地域水産資源調査共済事業を行う。',
    '共同販売市場取引所の所在地を示す。',
    '区域外金融取引監督当局が発表する。',
    '水質調査船賃貸借契約を確認する。',
    '都市計画特別目的税を導入する。',
    '教育基金年間収支計算書を作成する。',
    '一般貨物定期輸送事業について協議する。',
    '特定銀行間通貨取引を記録する。',
    '第一種農産物加工業以外の区分を見直す。',
    '指定有料駐車場利用規約変更認可申請書を提出する。',
    '令和五年蓄電池小型車基準を満たす。',
    '過去３事業年度財務諸表を公表する。',
    '三号施行日以降に限る。',
    '七号施行日前に届け出る。'
  ])('実辞書で機器・組織・制度・書式の名称やその適用時点を分割しない %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it('年次付きの基準名が接頭詞で切れた場合も、後ろの語と用法を確認する', () => {
    const parts = ['令和', '十', '一', '年', '蓄電', '装置', '搭載', '車'];
    expect(checkChain('', parts, '高出力型基準に適合する。')).toEqual([]);
    expect(checkChain('', parts, '高出力型の図面を作る。')).toHaveLength(1);
    expect(checkChain('', [...parts, '変更', '依頼'], '高出力型基準に適合する。')).toHaveLength(1);
  });

  it('分野名を限定せず、分類・文書の用途・数量の範囲を確認する', () => {
    for (const [parts, after] of [
      [['地域', '振興', '共済', '加入', '者', '期間'], 'を計算する。'],
      [['指定', '家庭', '用', '器具', '販売'], 'の提供に当たる。'],
      [['地域', '振興', '特典', '付', '預金'], 'を扱う。'],
      [['沿岸', '保全', '事業', '用地', '等'], 'を取得する。'],
      [['第四種', '機械', '製造', '業', '許可'], 'を受ける。'],
      [['指定', '施設', '通所', '等', '児童'], 'を対象とする。'],
      [['災害', '時', '給水', '用', '貯水池'], 'を点検する。'],
      [['都市', '環境', '政策', '統括', '庁'], 'の所掌に属する。'],
      [['海洋', '資源', '保全', '国民', '会議'], 'を設置する。'],
      [['地域', '文化', '財', '活用', '計画'], 'に従う。'],
      [['森林', '管理', '者', '登録', 'ファイル'], 'に記録する。'],
      [['一般', '貨物', '運送', '賠償', '責任'], 'を負う。'],
      [['送風', '経路', '有効', '断面', '積'], 'を測る。'],
      [['三', '十', 'パーセント', '以上', '減少'], 'した。'],
      [['日豪', '２', 'プラス', '２'], 'で合意した。'],
      [['第', '四', '十', '号', '様式', '別紙'], 'に記載する。'],
      [['令和', '十', '二', '年', '世帯', '数'], 'を集計する。'],
      [['地域', '公共', '交通', '諮問', '会議'], 'に付議する。'],
      [['全国', '青少年', '活動', '登録', '情報'], 'を保管する。'],
      [['国内', '技能', '審査', '手続', '記録'], 'の開示を求める。'],
      [['都立', '教育', '研究', '法人', '科学'], '・芸術教育研究所が設置する。'],
      [['災害', '復旧', '費用', '見込', '額'], 'を算出する。'],
      [['河川', '水質', '調査', '対象', '物質'], 'が検出された。'],
      [['指定', '医療', '機材', '無償', '貸与'], 'に関する手続を示す。'],
      [['総キロ数', '三', '百', 'キロ', '以上', '千', 'キロ', '未満'], 'とする。'],
      [['参加', '者', '二', '人', '当たり'], 'の面積を定める。'],
      [['令和', '八年', '三月', '十日', '以降', '最初'], 'に訪れる人が対象となる。'],
      [['第', '四', '十', '五', '号', '様式'], 'を参照する。']
    ] as Array<[string[], string]>) {
      expect(checkChain('', parts, after)).toEqual([]);
      expect(checkChain('', [...parts, '変更', '確認', '依頼'], after)).toHaveLength(1);
    }
  });

  it.each([
    '自動記録式温度計を用いる。',
    '道路交通管理上必要である。'
  ])('機器の接尾辞や形容動詞の語幹で終わる名詞列を分割しない %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it('「それぞれ」の前の役職名を人数と切り離す', async () => {
    const text = '東西の支部に国際人材育成監督官それぞれ二人を置く。';
    const tokens = await new MeCabAnalyzer().analyze(text);
    const [role] = rule.detectNounChains(text, tokens, context.config.nounChainThreshold);
    expect(role.nouns.map(t => t.surface).join('')).toBe('国際人材育成監督官');
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it('末尾の分類や数値を含む長い手続の連鎖は診断する', () => {
    for (const parts of [
      ['技術', '文書', '変更', '申請', '通知', '書'],
      ['倉庫', '修理', '変更', '承認', '申込', '書'],
      ['事業', '変更', '申請', '承認', '管理', '人'],
      ['外装', '交換', '手順', '変更', '確認', '票', '十', '枚'],
      ['原価', '改定', '確認', '申請', '作成', '業務', '計画'],
      ['登録', '申請', '承認', '業務', '委託', '契約'],
      ['契約', '変更', '依頼', '受付', '登録', '簿'],
      ['発注', '変更', '確認', '担当', '指導', '官'],
      ['資料', '更新', '承認', '依頼', '申請', '書'],
      ['設計', '変更', '依頼', '規程', '変更', '認可', '申請', '書'],
      ['運用', '手順', '変更', '担当', '職員'],
      ['特定', '市場', '変更', '確認', '取引'],
      ['登録', '申請', '変更', '手続', '以外'],
      ['三十', '対', '四十', '対', '三十', '集計', '結果'],
      ['小数点', '以下', '二', '桁', '切捨', '手順', '変更']
    ]) {
      const after = parts[parts.length - 1] === '契約' ? 'を締結する。' : 'を確認する。';
      expect(checkChain('', parts, after)).toHaveLength(1);
    }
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

  it.each([
    '海上安全特命担当大臣が出席した。',
    '当該住宅賃貸管理人に伝える。',
    '登録候補者届出政党を示す。',
    '地域沿岸漁業投資公庫から借り入れる。',
    '風力設備撤去準備金を積み立てる。',
    '地域文化交流会参加申込書を提出する。',
    '環境対策協定加入者原簿に記録する。',
    '災害救助隊運営業務計画を策定する。',
    '作業過程監視装置内の温度を測る。',
    '保管型産業廃棄物処理場に搬入する。',
    '取引先情報収集等業務を取り扱う。',
    '会社合併時交付株式を引き受ける。',
    '通信販売取引放送広告を掲載する。',
    '海上輸送契約電子取引通信広告委託者に対し通知する。',
    '沿岸漁業投資特例令（以下この節において「旧令」という。）を廃止する。',
    '翌会計年度以後二会計年度間を対象とする。',
    '翌々年度以降三年度について決める。',
    '金属製記念徽章二個を渡した。',
    '標準食塩水溶液１２．５ｍＬを量る。',
    '青色着色料粉末１０mgを量る。',
    '吸水性試験液20.4mLを量る。',
    '合計を〇・〇三二一一七とする。',
  ])('職名・文書名・計量値や期間を実辞書の分割後も維持する %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it('期間と目的語を分け、後続の手続が長い場合だけ診断する', async () => {
    const text = '三週間以上食品容器を使う。📋三日以上予算変更確認承認依頼を受け付ける。';
    const tokens = await new MeCabAnalyzer().analyze(text);
    const found = rule.check(tokens, { ...context, documentText: text });
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character)))
      .toEqual(['予算変更確認承認依頼']);
  });

  it('用量に見える末尾だけでは手続や単位なしの名詞列を除外しない', () => {
    const material = ['着色', '試験', '粉末', '試料', '２'];
    expect(checkChain('', material, '．５ｍＬを量る。')).toEqual([]);
    expect(checkChain('', material, 'を調べる。')).toHaveLength(1);
    expect(checkChain('', ['変更', '申請', '受付', ...material], '．５ｍＬを量る。')).toHaveLength(1);
    for (const unit of ['ｍＬ', 'mL']) {
      const parts = [...material, unit, '使用', '状況', '確認', '報告', '依頼'];
      const found = checkChain('', parts, 'を出す。');
      expect(found).toHaveLength(1);
      expect(found[0].range.end.character).toBe(parts.join('').length);
    }
  });

  it.each([
    '都市交通調査分科会を開催する。',
    '連絡航路共同利用権者の名簿を確かめる。',
    '臨海住宅団地運営会社が設置する。',
    '文化施設保険取扱業者に連絡する。',
    '広域図書館利用者名簿に記入する。',
    '申請者別負担金内訳書を受け取る。',
    '大規模修繕費調整引当金勘定を設ける。',
    '沿岸漁業振興特別会計を新設する。',
    '世帯平均災害損失額を試算する。',
    '建築設備設計二級建築士証を交付する。',
    '九州運輸港湾監督署に赴く。',
    '購入申込書五通を持参する。',
    '長期貸付登録申請書二通を提出する。',
    '交流電源回転式流量計を設置する。',
    '特定広域旅客輸送自動車が運行する。',
    '新資源管理法施行日以前に登録する。',
    '令和十二年六月末日を期限とする。',
    '平成二十年度予算を調べる。',
    '三月二十五日限りで終了する。',
    '直近三連結会計年度の差額を算出する。',
    '施行後八年内に定める。',
    '会計年度終了五十日前に通知する。',
    '通知日以後七日間に限る。',
    '十二年目以降の扱いを定める。',
    '百分の二十以上百分の四十未満とする。',
    '年百分の三以内とする。',
  ])('権利・資格・会計上の名称や期間のまとまりを維持する %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold)).toHaveLength(1);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it.each([
    '海洋安全大臣政務官を務めました。',
    '山田太郎環境大臣が答弁した。',
    '地域電力供給事業認証書並びに届出書を確認する。',
    '地方公共交通振興法（次条において「振興法」という。）を施行する。',
    '取引先が行つた特定少額取引を記載する。',
  ])('会議の役職、接続語、法令の略称や旧仮名の動詞を区別する %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it.each([
    '設備変更申請確認情報ファイルを開く。',
    '登録機械変更申請受付人に対して連絡する。',
    '計画変更承認事務費を定める。',
    '資料変更手順確認申告書を読む。',
    '設備追加申請承認取扱業者に相談する。',
    '契約変更計画作成請求権に係る。',
    '予算要求変更承認特別会計を扱う。',
    '追加予算確認承認名簿を調べる。',
  ])('制度上の名称に似た末尾でも複数の手続が重なる場合は診断する %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.check(tokens, { ...context, documentText: text })).toHaveLength(1);
  });

  it('番号や期間ではなく手続の説明が続く場合は指摘する', () => {
    for (const parts of [
      ['登録', '申請', '確認', '書', '三', '通'],
      ['三', '月', '末日', '出荷', '実績', '報告'],
      ['翌', '年度', '予算', '変更', '検討', '結果'],
      ['直近', '二', '会計', '年度', '費用', '確認', '依頼'],
      ['設計', '一', '級', '建築', '士', '証', '紛失', '報告', '手順'],
    ]) {
      expect(checkChain('', parts, 'を確認する。')).toHaveLength(1);
    }
  });

  it.each([
    '特別支援学校高等部学習指導要領で定める。',
    '「事業系ごみ搬入マニュアル」の内容を確認する。',
    '『臨海実験廃液保管マニュアル』を参照する。',
    '市では、「盛岡市鳥獣被害対策実施隊」を設置した。',
    '鳥獣被害対策実施隊とともに活動する。',
    '防災救助対策派遣隊を組織した。',
    '沿岸生物調査推進本部より公表する。',
    '「（1）伝統的建造物群が一体をなすもの」による。',
    '歴史的建築物群を調べる。',
    '川越市川越伝統的建造物群保存地区を歩く。',
    '市街歴史的建築物群保全地区を調査する。',
    '文化財保存条例改正時に創設された。',
    '町田市民文学館ことばらんど所蔵の資料。',
    '新潟市民文学館ことのは刊行の資料。',
    '北浜市立民俗資料館ひだまり所蔵の資料。',
    '「有馬高槻断層帯地震」が起こった。',
    '箱根横浜断層帯地震に備える。',
    '水戸藩第9代藩主徳川斉昭が開園した。',
    '第七代校長山田太郎は登壇した。',
    '「医療法人の合併について」(医政指発0531第2号)を廃止する。',
    '長距離定期路線時刻表上では三十分です。',
    '令和四年五月八日中央環境審議会答申を参照する。',
    '旧規程（平成９年４月１日総務５―７）を廃止した。',
    '計画（令和六年三月環境省・国土交通省策定）を検討する。',
    '公益社団法人全国中学校文化連盟は発表した。',
    '災害時物資輸送用車両を確保した。',
    '学校地域連携支援員について、職務を定める。',
    '海洋調査機器選定指針の定めるところによる。',
    '「緊急時物資輸送協定」を締結した。',
    '川崎市郷土歴史資料館に寄贈した。',
    '北野市南町地区小倉峠からの道を示す。',
    '総務部地域振興課窓口へ届出書を提出する。',
    '昭和四十年代後半に工場に設備を置いた。',
    '通知（平成12年３月31日付け環自国第186号国立公園課長通知）を参照する。'
  ])('接尾辞・題名・人物・発出記号を含む名称の範囲を保つ %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.detectNounChains(text, tokens, context.config.nounChainThreshold).length).toBeGreaterThan(0);
    expect(rule.check(tokens, { ...context, documentText: text })).toEqual([]);
  });

  it.each([
    '「沿岸生物調査変更承認マニュアル」を読む。',
    '『臨海実験廃液保管マニュアル」を参照する。',
    '設備点検手順変更確認要領で定める。',
    '防災救助対策派遣隊交代手順変更依頼を確認する。',
    '沿岸生物調査申請承認本部を設置する。',
    '歴史的建築物群保存地区照会結果確認作業を始める。',
    '北浜市立民俗資料館ひだまり所蔵資料変更確認依頼を出す。',
    '断層帯地震調査報告手順を示す。',
    '第七代校長山田太郎講演依頼手順をまとめる。',
    '緊急時物資輸送協定変更申請手順を確認する。',
    '資料変更承認依頼発0531第2号を確認する。',
    '医政指発0531第2号課長確認依頼総務長通知を確認する。',
    '通知（医政指発0531第2号変更受付処理確認依頼）を確認する。'
  ])('引用の不一致や正式名称と連続する業務の説明を残す %s', async text => {
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(rule.check(tokens, { ...context, documentText: text })).toHaveLength(1);
  });

  it('法令上の位置付けや時代の区切りを越えずに、後ろの作業だけを指摘する', async () => {
    const work = '資金管理変更確認依頼';
    const text = `所得税法上経済的な利益。大正以降近代洋風建築が増えた。📋所得税法上${work}を提出。昭和以降${work}を提出。`;
    const tokens = await new MeCabAnalyzer().analyze(text);
    const found = rule.check(tokens, { ...context, documentText: text });
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character))).toEqual([work, work]);
  });

  it('地域の数を列挙する場合も後半の作業は検査する', async () => {
    const text = '十ヶ町四門前の町人地である。十ヶ町四地区施設管理報告依頼を受けた。';
    const tokens = await new MeCabAnalyzer().analyze(text);
    const found = rule.check(tokens, { ...context, documentText: text });
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character)))
      .toEqual(['四地区施設管理報告依頼']);
  });
});
