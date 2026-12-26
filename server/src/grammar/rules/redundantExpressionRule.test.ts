/**
 * Redundant Expression Ruleのユニットテスト
 * Feature: additional-grammar-rules
 * 要件: 1.1, 1.2, 1.3
 */

import { RedundantExpressionRule } from './redundantExpressionRule';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';

describe('RedundantExpressionRule', () => {
  let rule: RedundantExpressionRule;

  beforeEach(() => {
    rule = new RedundantExpressionRule();
  });

  /**
   * ヘルパー関数: トークンを作成
   */
  const createToken = (
    surface: string,
    pos: string,
    start: number
  ): Token => {
    return new Token({
      surface,
      pos,
      posDetail1: '*',
      posDetail2: '*',
      posDetail3: '*',
      conjugation: '*',
      conjugationForm: '*',
      baseForm: surface,
      reading: surface,
      pronunciation: surface,
      start,
      end: start + surface.length
    });
  };

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  describe('check', () => {
    it('should detect "馬から落馬する" pattern (要件 1.1)', () => {
      const text = '彼は馬から落馬した';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('馬から落馬');
    });

    it('should detect "後で後悔する" pattern (要件 1.2)', () => {
      const text = '後で後悔しても遅い';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('後で後悔');
    });

    it('should detect "一番最初" pattern (要件 1.3)', () => {
      const text = '一番最初に到着した';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('一番最初');
    });

    it('should detect "各々それぞれ" pattern', () => {
      const text = '各々それぞれが担当する';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('各々それぞれ');
    });

    it('should detect "まず最初に" pattern', () => {
      const text = 'まず最初に確認します';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('まず最初に');
    });

    it('should detect "過半数を超える" pattern', () => {
      const text = '過半数を超える賛成があった';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('過半数を超える');
    });

    it('should detect "元旦の朝" pattern', () => {
      const text = '元旦の朝に初詣に行く';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('redundant-expression');
      expect(diagnostics[0].message).toContain('元旦の朝');
    });

    it('should not detect non-redundant expressions', () => {
      const text = 'これはテストです';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics).toHaveLength(0);
    });

    it('should not detect simple "落馬" without "馬から"', () => {
      const text = '彼は落馬した';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics).toHaveLength(0);
    });

    it('should provide suggestion for redundant expression (要件 1.5)', () => {
      const text = '馬から落馬した';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].suggestions.length).toBeGreaterThan(0);
      expect(diagnostics[0].suggestions[0]).toContain('落馬');
    });
  });

  describe('同じ意味の重なり', () => {
    it.each([
      ['停電に備えて、あらかじめ事前にデータを退避します。', 'あらかじめ事前に', '事前に'],
      ['担当者は事前に予め資料を確認します。', '事前に予め', '事前に'],
      ['予算はおよそ30万円程度です。', 'およそ30万円程度', 'およそ30万円'],
      ['🌸実施費は約２．５億円ほどです。', '約２．５億円ほど', '約２．５億円'],
      ['期間はだいたい三週間ぐらいです。', 'だいたい三週間ぐらい', 'だいたい三週間'],
      ['🚲整備班には毎週約二十五人ほどが加わる。', '約二十五人ほど', '約二十五人'],
      ['年間約３８０件程度を見込む。', '約３８０件程度', '約３８０件'],
      ['望遠鏡を返却し返してもらう。', '返却し返して', '返却して'],
      ['忘れ物の合鍵を返納し返しました。', '返納し返しました', '返納しました'],
      ['別紙に追記し書き加える。', '追記し書き加える', '追記する'],
      ['新入社員が初めての初出張から戻った。', '初めての初出張', '初出張'],
      ['今年ははじめての初出演が決まった。', 'はじめての初出演', '初出演'],
      ['古い校舎を再び再利用する計画がある。', '再び再利用', '再利用'],
      ['サーバーをふたたび再起動します。', 'ふたたび再起動', '再起動']
    ])('%s の重なった表現と簡潔な候補を示す', (text, expression, suggestion) => {
      const diagnostics = rule.check([], createContext(text));
      const start = text.indexOf(expression);

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'redundant-expression',
        suggestions: [suggestion],
        range: {
          start: { line: 0, character: start },
          end: { line: 0, character: start + expression.length }
        }
      });
    });

    it('反復が重なる場合の参考情報として示す', () => {
      const text = '数時間後に再び再送信した。';
      const [diagnostic] = rule.check([], createContext(text));

      expect(diagnostic.severity).toBe(DiagnosticSeverity.Information);
      expect(diagnostic.message).toContain('同じ反復を表している場合');
    });

    it.each([
      '停電に備えて、事前にデータを退避します。',
      '予算はおよそ30万円です。',
      '契約30件程度の規模を見込む。',
      '予約十二名程度を予定している。',
      '書籍を返却し、返金を受けた。',
      '録音を聞き返してから質問し返した。',
      '費用はおよそ、30万円程度と見込まれる。',
      '新入社員が初出張から戻った。',
      '初めての初級講座を受講した。',
      '初めての初参加者向け研修を開く。',
      '古い校舎を再利用する計画がある。',
      '録音を再び再生する。',
      '旧市街を再び再開発した。'
    ])('%s は重複表現として指摘しない', text => {
      expect(rule.check([], createContext(text))).toHaveLength(0);
    });
  });

  describe('事前・状態・開始・偶然性の重なり', () => {
    it.each([
      ['交換用の電池は前もって事前に用意してください。', '前もって事前に'],
      ['担当者は事前にまえもって資料を確認した。', '事前にまえもって']
    ])('%s の事前を表す語を一つにまとめる', (text, expression) => {
      const diagnostics = rule.check([], createContext(text));
      const start = text.indexOf(expression);

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'redundant-expression',
        suggestions: ['事前に'],
        range: { start: { line: 0, character: start }, end: { line: 0, character: start + expression.length } }
      });
    });

    it.each([
      ['濡れた上着はそのままの状態のままで紙袋に入れないでください。', 'そのままの状態のまま', 'そのまま',
        '濡れた上着はそのままで紙袋に入れないでください。'],
      ['展示物はこのままの形のままでした。', 'このままの形のまま', 'このまま', '展示物はこのままでした。'],
      ['人形はあのままの姿のままだった。', 'あのままの姿のまま', 'あのまま', '人形はあのままだった。'],
      ['週末の演奏会は午後3時に開演開始です。', '開演開始', '開演', '週末の演奏会は午後3時に開演です。'],
      ['委員長は定刻に開会を開始しました。', '開会を開始', '開会', '委員長は定刻に開会しました。'],
      ['開幕の開始時刻を知らせてください。', '開幕の開始', '開幕', '開幕時刻を知らせてください。'],
      ['棚の奥で偶然たまたま古い切符を見つけた。', '偶然たまたま', 'たまたま', '棚の奥でたまたま古い切符を見つけた。'],
      ['出先でたまたま偶然出会いました。', 'たまたま偶然', 'たまたま', '出先でたまたま出会いました。'],
      ['偶然にも偶々同じ席に座った。', '偶然にも偶々', '偶々', '偶々同じ席に座った。']
    ])('%s に後続の表現を保つ参考候補を示す', (text, expression, suggestion, expected) => {
      const diagnostics = rule.check([], createContext(text));
      const start = text.indexOf(expression);
      const end = start + expression.length;

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'redundant-expression',
        severity: DiagnosticSeverity.Information,
        suggestions: [suggestion],
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      });
      const diagnostic = diagnostics[0];
      const revised = text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions[0] +
        text.slice(diagnostic.range.end.character);
      expect(revised).toBe(expected);
    });

    it.each([
      '必要な部品は前もって用意します。',
      '前もって連絡して、事前に予約しました。',
      'そのままの状態が続くか確かめる。',
      '診察までまだ濡れた状態のままです。',
      '演奏会は午後3時に開演です。',
      '上映開始時刻と開場時刻を確認する。',
      '館内整理のため、開館後に受付を開始する。',
      '棚の奥でたまたま古い切符を見つけた。',
      'たまたま偶然の一致に気づいた。',
      'たまたま偶然に頼る判断をした。',
      'たまたま偶然性の高い試行が選ばれた。'
    ])('%s は重複表現として指摘しない', text => {
      expect(rule.check([], createContext(text))).toHaveLength(0);
    });
  });

  describe('時点・費用・宛先表現の簡潔化', () => {
    it.each([
      ['包みの中身は後であとから確かめよう。', '後であとから', 'あとから',
        '包みの中身はあとから確かめよう。'],
      ['対応はあとから後で確認します。', 'あとから後で', '後で', '対応は後で確認します。'],
      ['提出先はあとで後から案内します。', 'あとで後から', '後から', '提出先は後から案内します。'],
      ['係員が利用者に無料で整理券を無償配布した。', '無料で整理券を無償配布', '無料で整理券を配布',
        '係員が利用者に無料で整理券を配布した。'],
      ['窓口では無償でパンフレットを無料配付します。', '無償でパンフレットを無料配付',
        '無償でパンフレットを配付', '窓口では無償でパンフレットを配付します。'],
      ['参加者に無料で無償提供される。', '無料で無償提供', '無料で提供', '参加者に無料で提供される。'],
      ['保護者の方におかれましては、記名の上でご提出ください。', 'におかれましては', 'は',
        '保護者の方は、記名の上でご提出ください。'],
      ['関係者におかれましては、事前のご確認をお願いいたします。', 'におかれましては', 'は',
        '関係者は、事前のご確認をお願いいたします。']
    ])('%s の診断範囲に参考候補を当てはめられる', (text, expression, suggestion, expected) => {
      const diagnostics = rule.check([], createContext(text));
      const start = text.indexOf(expression);
      const end = start + expression.length;

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'redundant-expression',
        severity: DiagnosticSeverity.Information,
        suggestions: [suggestion],
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      });
      const diagnostic = diagnostics[0];
      const revised = text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions[0] +
        text.slice(diagnostic.range.end.character);
      expect(revised).toBe(expected);
    });

    it.each([
      '包みの中身はあとから確かめよう。',
      '会議の後であとから来る人に説明した。',
      'あとから来る人には後で知らせます。',
      '係員が利用者に無料で整理券を配布した。',
      '映画を無料で見た人には冊子を無償配布する。',
      '無料で無償配布会に参加できる。',
      '保護者の方は、記名の上でご提出ください。',
      '来賓の皆様におかれましては、ますますご健勝のこととお喜び申し上げます。',
      '会員におかれましては、日頃よりご協力を賜り、誠にありがとうございます。'
    ])('%s にこの簡潔化を提案しない', text => {
      expect(rule.check([], createContext(text))).toHaveLength(0);
    });
  });

  describe('順序と終了の重なり', () => {
    it.each([
      ['この資料は作業の手順を順序立てて順番に説明している。', '順序立てて順番に', '順序立てて'],
      ['手順を順番に順を追って説明した。', '順番に順を追って', '順を追って'],
      ['運動会は午後四時に終了して終わります。', '終了して終わります', '終了します'],
      ['式典は昼前に閉会しておわりました。', '閉会しておわりました', '閉会しました'],
      ['審議は午後に終了して終わった。', '終了して終わった', '終了した'],
      ['今日の受付は予定時刻に終了して終わる。', '終了して終わる', '終わる']
    ])('%s に簡潔な参考候補を示す', (text, expression, suggestion) => {
      const diagnostics = rule.check([], createContext(text));
      const start = text.indexOf(expression);
      const end = start + expression.length;

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'redundant-expression',
        severity: DiagnosticSeverity.Information,
        suggestions: [suggestion],
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      });
      const diagnostic = diagnostics[0];
      const revised = text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions[0] +
        text.slice(diagnostic.range.end.character);
      expect(rule.check([], createContext(revised))).toHaveLength(0);
    });

    it.each([
      '作業の手順を順序立てて説明した。',
      '順序立てて作業を説明し、順番に実演した。',
      '来賓が順番に順序の説明を聞いた。',
      '運動会は午後四時に終了します。',
      '質疑を終了して、全体会議を終わります。',
      '上映が終了して閉館時刻になりました。'
    ])('%s にこの簡潔化を提案しない', text => {
      expect(rule.check([], createContext(text))).toHaveLength(0);
    });
  });

  describe('同じ数量・状態・動作と、間接的な述べ方', () => {
    it.each([
      ['舞台が暗く暗転した。', '暗く暗転', '暗転'],
      ['同時に同時進行で調べます。', '同時に同時進行で', '同時に'],
      ['板の両方の両面を磨いた。', '両方の両面', '両面'],
      ['四つの四条件を確認した。', '四つの四条件', '四条件'],
      ['発車まで無言で黙って待った。', '無言で黙って', '黙って'],
      ['未使用の、まだ使っていない用品です。', '未使用の、まだ使っていない', '未使用の'],
      ['装置点検の完了を終えました。', 'の完了を終えました', 'を完了しました'],
      ['誤って間違って消去しました。', '誤って間違って', '誤って'],
      ['お互いに相互に確認する。', 'お互いに相互に', '互いに'],
      ['ひとりで単独で下山した。', 'ひとりで単独で', '単独で'],
      ['三度目の三回目は欠席です。', '三度目の三回目', '三回目'],
      ['隣合って隣接する二つの公園です。', '隣合って隣接', '隣接'],
      ['前月の半分に半減しました。', '半分に半減しました', '半分に減りました'],
      ['それぞれ各自で保管してください。', 'それぞれ各自で', '各自で'],
      ['用紙に捺印して印を押しました。', '捺印して印を押しました', '捺印しました'],
      ['説明欄に加筆して書き加えます。', '加筆して書き加えます', '加筆します'],
      ['訃報の知らせが遅れて届いた。', '訃報の知らせ', '訃報'],
      ['午後には売切れて完売した。', '売切れて完売', '完売'],
      ['封筒の封を開けて開封しました。', '封を開けて開封しました', '封を開けました'],
      ['備品を返納して返した。', '返納して返した', '返納した'],
      ['菓子を試食して食べてみた。', '試食して食べてみた', '試食した'],
      ['駅まで徒歩で歩きました。', '徒歩で歩きました', '歩きました'],
      ['加盟企業のすべての企業に通知した。', '加盟企業のすべての企業', 'すべての加盟企業'],
      ['片方の一方に印がある。', '片方の一方', '片方'],
      ['車は後ろへ後退する。', '後ろへ後退', '後退'],
      ['急ぎの依頼を優先的に優先します。', '優先的に優先', '優先'],
      ['新規に新設された施設です。', '新規に新設', '新設'],
      ['保存時の状態に戻して復元します。', '戻して復元', '復元'],
      ['見出しは手書きで手で書きました。', '手書きで手で書きました', '手で書きました'],
      ['設備は遠隔でリモート監視します。', '遠隔でリモート監視', '遠隔監視'],
      ['液体は無色で色がついていない。', '無色で色がついていない', '無色だ'],
      ['担当者は不在で現場にいなかった。', '不在で現場にいなかった', '現場にいなかった'],
      ['要点は以下に下記に示します。', '以下に下記に', '以下に'],
      ['起動の直前のすぐ前に点検した。', '直前のすぐ前に', '直前に'],
      ['ただちにすぐに通報する。', 'ただちにすぐに', '直ちに'],
      ['円形のまるい部品を使った。', '円形のまるい', '円形の'],
      ['急行が駅を通過して通り過ぎました。', '通過して通り過ぎました', '通過しました'],
      ['杭を同じ間隔で等間隔に打つ。', '同じ間隔で等間隔に', '等間隔に'],
      ['部費をまとめて一括で支払った。', 'まとめて一括で', '一括で'],
      ['研修を中止して取りやめます。', '中止して取りやめ', '取りやめ'],
      ['出発前に荷物の点検を事前に済ませる。', '出発前に荷物の点検を事前に', '出発前に荷物の点検を'],
      ['配管の洗浄を実施しました。', '配管の洗浄を実施しました', '配管を洗浄しました'],
      ['担当者は数値について確認を行いました。', 'について確認を行いました', 'を確認しました'],
      ['安全帯を装着するようにしてください。', 'するようにしてください', 'してください'],
      ['別の型への変更が可能です。', 'への変更が可能です', 'に変更できます'],
      ['記録することをお願いします。', 'することをお願いします', 'してください'],
      ['操作をあと一度繰り返しました。', 'あと一度繰り返しました', 'あと一度行いました'],
      ['欠席の場合においては連絡する。', '場合においては', '場合は'],
      ['こちらをご覧いただくことが可能でしょうか。', 'いただくことが可能でしょうか', 'いただけますか']
    ])('%s に対象と活用を保つ参考候補を出す', (text, fragment, suggestion) => {
      const start = text.indexOf(fragment);
      const end = start + fragment.length;
      const diagnostics = rule.check([], createContext(text));
      expect(diagnostics).toMatchObject([{
        code: 'redundant-expression', severity: DiagnosticSeverity.Information, suggestions: [suggestion],
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      }]);
      const diagnostic = diagnostics[0];
      const revised = text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions[0] +
        text.slice(diagnostic.range.end.character);
      expect(rule.check([], createContext(revised))).toHaveLength(0);
    });

    it.each([
      '両方の棒の両端を磨いた。', '三つの二項対立を述べた。', '二度目の三回目という組を作った。',
      'まだ使っていない電池と未開封の箱を並べた。', '前年比の半分に減りました。',
      '連絡してから印を押した。', '上着を試着して、別のコートも着てみた。',
      'すべての加盟企業に通知した。', '展示台の前に前進用のボタンを置く。',
      '徒歩で歩道を通る。', '午後に荷物の確認を事前に済ませる。',
      '契約についての協議を行いました。', '使用前に記録してください。',
      '窓を暗く  暗転した後に照明を調べる。', 'まとめて  一括で支払った。'
    ])('%s は語の重なりとして指摘しない', text => {
      expect(rule.check([], createContext(text))).toHaveLength(0);
    });
  });

  describe('同義語による言い直しと簡潔な案内', () => {
    it.each([
      ['耐久性を立証して実際に証明します。', '立証して実際に証明します', '立証します'],
      ['無人で誰も居ない倉庫を見回る。', '無人で誰も居ない', '無人の'],
      ['余分な余剰人員を別の業務に回す。', '余分な余剰', '余剰'],
      ['海外から輸入した部品を使う。', '海外から輸入', '輸入'],
      ['低温の冷たい水で冷やす。', '低温の冷たい', '冷たい'],
      ['重りが台の横へ下へ落下した。', '下へ落下', '落下'],
      ['帰宅後は自分で自炊する。', '自分で自炊', '自炊'],
      ['毎日連日報告が届いた。', '毎日連日', '連日'],
      ['かつてない空前の売上を記録した。', 'かつてない空前の', '空前の'],
      ['事実無根の根拠のない情報は訂正する。', '事実無根の根拠のない情報', '事実無根の情報'],
      ['事実無根の根拠のないうわさと報告書を区別する。', '事実無根の根拠のないうわさ', '事実無根のうわさ'],
      ['この制度が永久に永続するとは限らない。', '永久に永続', '永続'],
      ['調査結果を抜粋して一部を抜き出しました。', '抜粋して一部を抜き出しました', '抜粋しました'],
      ['両方双方の代表者を招く。', '両方双方', '双方'],
      ['原図を複製してコピーする。', '複製してコピーする', '複製する'],
      ['足りない不足分だけ補う。', '足りない不足分', '不足分'],
      ['運営委員は週ごとに毎週交代する。', '週ごとに毎週', '毎週'],
      ['展示会の休館をあらかじめ予告した。', 'あらかじめ予告', '予告'],
      ['星印を枠のまんなかの中央に置く。', 'まんなかの中央', '中央'],
      ['店舗は夏も休まず無休で営業する。', '休まず無休で', '無休で'],
      ['安価な価格の安い道具を用意する。', '安価な価格の安い', '安価な'],
      ['旧式の古い規格を採用する。', '旧式の古い規格', '旧式の規格'],
      ['昼に帰宅して戻りました。', '帰宅して戻りました', '帰宅しました'],
      ['入手して手に入れた資料を保存した。', '入手して手に入れた', '入手した'],
      ['昼に静かな部屋で睡眠をとって眠りました。', '睡眠をとって眠りました', '眠りました'],
      ['要点を口で口頭で伝える。', '口で口頭で', '口頭で'],
      ['電流を通さない絶縁体で保護する。', '電流を通さない絶縁体', '絶縁体'],
      ['番号札を受け取ったら着席して座席に座ってください。', '着席して座席に座って', '着席して'],
      ['入室して室内に入ったあとで説明を聞いた。', '入室して室内に入った', '入室した'],
      ['契約期間を延長して長くしました。', '延長して長くしました', '延長しました'],
      ['口げんかして言い争う子どもたちを止める。', '口げんかして言い争う', '口げんかする'],
      ['材料を半円形の半分の円に切った。', '半円形の半分の円', '半円形'],
      ['南西の方角の南西へ進む。', '南西の方角の南西', '南西'],
      ['決勝で完敗して完全に敗れました。', '完敗して完全に敗れました', '完敗しました'],
      ['長期間にわたる長い期間の工事を終えた。', '長期間にわたる長い期間の', '長期間にわたる'],
      ['二者択一でふたつの候補からひとつを選ぶ。', '二者択一でふたつの候補からひとつを選', 'ふたつの候補からひとつを選'],
      ['互いの友人と同席して同じ卓に着きました。', '同席して同じ卓に着きました', '同席しました'],
      ['利用料は全額を余さず全額支払った。', '全額を余さず全額', '全額'],
      ['未払いの、まだ支払っていない費用を精算した。', '未払いの、まだ支払っていない', '未払いの'],
      ['鉢植えが全滅して一株も残らなかった。', '全滅して一株も残らなかった', '全滅した'],
      ['器具をしまう前に、あらかじめ箱を用意します。', '前に、あらかじめ', '前に'],
      ['会議室の変更を行いました。', 'の変更を行いました', 'を変更しました'],
      ['雨が降ったときであっても、会場は開いています。', 'ときであっても', 'ときでも'],
      ['同行者が欠席する場合であっても、受付時間は変わりません。', '場合であっても', '場合でも'],
      ['電話でもご予約いただくことが可能です。', 'いただくことが可能です', 'いただけます'],
      ['開演までにご入場いただきますようお願いいたします。', 'いただきますようお願いいたします', 'ください'],
      ['資料が届く前に申し込みを行わないでください。', '申し込みを行わない', '申し込まない'],
      ['こちらへご連絡いただけますでしょうか。', 'ますでしょうか', 'ますか'],
      ['入館の際は、身分証をご提示いただく必要があります。', 'いただく必要があります', 'ください']
    ])('%s の診断範囲と参考候補を確認する', (text, expression, suggestion) => {
      const start = text.indexOf(expression);
      const end = start + expression.length;
      const diagnostics = rule.check([], createContext(text));
      expect(diagnostics).toMatchObject([{
        code: 'redundant-expression', severity: DiagnosticSeverity.Information, suggestions: [suggestion],
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      }]);
      const diagnostic = diagnostics[0];
      const revised = text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions[0] +
        text.slice(diagnostic.range.end.character);
      expect(rule.check([], createContext(revised))).toHaveLength(0);
    });

    it.each([
      {
        text: '担当者はそのうわさを事実無根の根拠のない話と説明した。',
        expression: '事実無根の根拠のない話',
        suggestions: ['事実無根の話', '事実無根']
      },
      {
        text: '待合室で口論をして言い争う二人に係員が声をかけた。',
        expression: '口論をして言い争う',
        suggestions: ['口論する', '口論をする']
      },
      {
        text: '二人は道順をめぐって口げんかをして言い争った。',
        expression: '口げんかをして言い争った',
        suggestions: ['口げんかした', '口げんかをした']
      }
    ])('$text に文脈と活用を保った複数の候補を表示する', ({ text, expression, suggestions }) => {
      const start = text.indexOf(expression);
      const end = start + expression.length;
      const diagnostics = rule.check([], createContext(text));
      expect(diagnostics).toMatchObject([{
        code: 'redundant-expression', severity: DiagnosticSeverity.Information, suggestions,
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      }]);
      for (const suggestion of diagnostics[0].suggestions) {
        const revised = text.slice(0, start) + suggestion + text.slice(end);
        expect(rule.check([], createContext(revised))).toHaveLength(0);
      }
    });

    it.each([
      '駅で複写して、別の資料をコピーした。', '低温の  冷たい水を使う。',
      '倉庫が無人で、管理人は出先にいる。', '重りは階下へ落下した。',
      '北東の方角の東寄りに見える。', '北の方角の北東側に雲が広がっている。',
      '真北の方角の北に小さな島が浮かぶ。', '入室して別の部屋に入った。',
      '数日前に、前もって用意しておく物を伝えた。', '延期の判断を行った。',
      '請求書をご提示いただく必要があります。', '入館の際は、身分証をご提示ください。'
    ])('%s では別の意味を残す', text => {
      expect(rule.check([], createContext(text))).toHaveLength(0);
    });
  });

  describe('可能表現の簡潔化', () => {
    const analyzer = new MeCabAnalyzer();

    it.each([
      ['結果を見ることができます。', '見ることができます', '見られます'],
      ['資料を読むことができる。', '読むことができる', '読める'],
      ['市は祭りを開催した。新しい資料を閲覧することができる。', 'することができる', 'できる'],
      ['後ろの注釈（第三条に定める箇所。）も読むことができる。', '読むことができる', '読める'],
      ['オンラインで参加することができます。', 'することができます', 'できます'],
      ['練習すれば意見を述べることができる。', '述べることができる', '述べられる'],
      ['利用者は支援を求めることができます。', '求めることができます', '求められます'],
      ['アプリで合算することができる。', 'することができる', 'できる'],
      ['システムで予算を繰り越すことができる。', '繰り越すことができる', '繰り越せる'],
      ['職員は撮影に立ち会うことができる。', '立ち会うことができる', '立ち会える'],
      ['明日は来ることができます。', '来ることができます', '来られます']
    ])('%s に活用と文体を保った候補を表示する', async (text, expression, suggestion) => {
      const diagnostics = rule.check(await analyzer.analyze(text), createContext(text));

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'redundant-expression',
        severity: DiagnosticSeverity.Information,
        suggestions: [suggestion],
        range: {
          start: { line: 0, character: text.indexOf(expression) },
          end: { line: 0, character: text.length - 1 }
        }
      });
    });

    it.each([
      '結果を見られます。',
      '審議会の委員は記録を閲覧することができる。',
      '町長は申請により使用料を免除することができる。',
      '指定の書面で議決権を行使することができる。',
      '特別の事情があるときは、三年（離島では五年）まで延長することができる。',
      'この規則の施行前の様式は、当分の間、使用することができる。',
      '委員会の同意を得て、原則と異なる処理をすることができる。',
      '条例の規定により代理人を選任することができる。',
      '前項の場合に限り、補助員を置くことができる。',
      '委員会は書記を置くことができる。',
      '第三十六条に掲げる措置を講ずることができる。',
      '前項の規定により、主催者（共同主催者（準備会を含む。）は除く。以下同じ。）も説明会を行うことができる。',
      '申請者（特別の資格を有する者を除く。）は、再審査を申し込むことができる。',
      '弁護人は、委任された範囲で訴訟行為をすることができる。',
      '監督官は、前二章の規定にかかわらず、機器の点検を中止することができる。',
      '証人は、職務上の秘密について供述を拒むことができる。',
      '契約の当事者は、開札に立ち会うことができる。',
      '主催団体は、県知事に対し、資料の提供を求めることができる。',
      '入居者は、審査委員会に対して意見を述べることができる。',
      '研修期間は三年の範囲内で在職期間に通算することができる。',
      '助成金は十万円を上限として翌期に繰り越すことができる。',
      '所定の要件に該当する場合には、取得費を償却することができる。',
      '合理的と認められる場合には、支払日を基準に費用を計上することができる。',
      '難しいことができます。',
      '資料を読む ことができます。',
      '資料を読むことができるようになりました。',
      '結果を見ることができません。'
    ])('%s では簡潔化を提案しない', async (text) => {
      expect(rule.check(await analyzer.analyze(text), createContext(text))).toHaveLength(0);
    });

    it('離れた条文参照は同じ本文の末尾にだけ適用する', async () => {
      const subjects = '保守の契約、観測データの記録、訂正前後の照合、書面の電子化、連絡先の変更、未処理の依頼の引継ぎ、会場での立会い、保管物件の目録、';
      const text = '第八条に基づき、' + subjects + subjects + '関連する申請を行うことができる。次の資料を読むことができる。';
      expect(rule.check(await analyzer.analyze(text), createContext(text))).toMatchObject([{ suggestions: ['読める'] }]);
    });
  });

  describe('isEnabled', () => {
    it('should return true when enabled in config', () => {
      const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableRedundantExpression: true };
      expect(rule.isEnabled(config)).toBe(true);
    });

    it('should return false when disabled in config', () => {
      const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableRedundantExpression: false };
      expect(rule.isEnabled(config)).toBe(false);
    });
  });

  describe('multiple patterns', () => {
    it('should detect multiple redundant expressions in same text', () => {
      const text = '一番最初に馬から落馬した';
      const tokens = [createToken(text, '名詞', 0)];
      const context = createContext(text);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    });
  });
});
