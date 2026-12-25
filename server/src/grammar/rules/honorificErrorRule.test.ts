import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HonorificErrorRule } from './honorificErrorRule';

describe('HonorificErrorRule', () => {
  const rule = new HonorificErrorRule();
  const check = (documentText: string, proofreadingCheckInBrackets = true) => rule.check([], {
    documentText,
    sentences: [],
    config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingCheckInBrackets }
  });

  it.each([
    ['召し上がられた', '召し上がった'],
    ['召しあがられません', '召しあがりません'],
    ['ござります', 'ございます'],
    ['拝聴になった', 'お聞きになった'],
    ['申し上げなさいました', 'おっしゃいました'],
    ['申し上げします', '申し上げます'],
    ['拝読させていただきました', '拝読しました'],
    ['おっしゃられました', 'おっしゃいました'],
    ['いらっしゃられた', 'いらっしゃった'],
    ['おっしゃります', 'おっしゃいます'],
    ['なさりました', 'なさいました'],
    ['お集まりになられた', 'お集まりになった'],
    ['お持ちになられません', 'お持ちになりません'],
    ['ご覧になられました', 'ご覧になりました'],
    ['ご覧になられます', 'ご覧になります'],
    ['ご覧になられる', 'ご覧になる'],
    ['お越しになられました', 'お越しになりました'],
    ['お入りになられてから話した', 'お入りになってから話した'],
    ['お使いになられない', 'お使いにならない'],
    ['お申し込みになられれば参加できます', 'お申し込みになれば参加できます'],
    ['ご説明になられた内容を確認した', 'ご説明になった内容を確認した'],
    ['ご予約になられます', 'ご予約になります'],
    ['おっしゃられる', 'おっしゃる'],
    ['お見えになられませんでした', 'お見えになりませんでした'],
    ['お帰りになられましょう', 'お帰りになりましょう'],
    ['お召し上がりになられない', 'お召し上がりにならない'],
    ['ご利用になられなかった', 'ご利用にならなかった'],
    ['お読みになられてから答えた', 'お読みになってから答えた'],
    ['お書きになられた資料を見せた', 'お書きになった資料を見せた'],
    ['お聞きになられれば分かる', 'お聞きになれば分かる'],
    ['お聞きになられようとしている', 'お聞きになろうとしている'],
    ['おっしゃられない', 'おっしゃらない'],
    ['おっしゃられながら歩いた', 'おっしゃりながら歩いた'],
    ['お読みになられたくなかった', 'お読みになりたくなかった'],
    ['ご覧になられ、感想を述べた', 'ご覧になり、感想を述べた']
  ])('「%s」の診断範囲に候補を当てはめると「%s」になる', (original, expected) => {
    const prefix = '📝先生が';
    const suffix = '。以上です。';
    const text = prefix + original + suffix;
    const diagnostics = check(text);

    expect(diagnostics).toHaveLength(1);
    const [{ code, range, suggestions }] = diagnostics;
    expect(code).toBe('honorific-error');
    expect(range.start.character).toBe(prefix.length);
    expect(range.end.character).toBeLessThanOrEqual(prefix.length + original.length);
    expect(suggestions).toHaveLength(1);
    expect(text.slice(0, range.start.character) + suggestions![0] + text.slice(range.end.character))
      .toBe(prefix + expected + suffix);
    expect(check(prefix + expected + suffix)).toEqual([]);
  });

  it('お戻りの例では行き先や句点を置換範囲に含めない', () => {
    const prefix = '所長は先ほど研究室に';
    const expression = 'お戻りになられました';
    expect(check(`${prefix}${expression}。`)).toEqual([expect.objectContaining({
      code: 'honorific-error',
      range: {
        start: { line: 0, character: prefix.length },
        end: { line: 0, character: prefix.length + expression.length }
      },
      suggestions: ['お戻りになりました']
    })]);
    expect(check(`${prefix}お戻りになりました。`)).toEqual([]);
  });

  it('同じ語の繰り返しも出現箇所ごとに1件ずつ検出する', () => {
    const text = 'お客様がおっしゃられました。部長がお見えになられる。再度お客様がおっしゃられました。';
    const diagnostics = check(text);

    expect(diagnostics.map(({ range }) => range.start.character)).toEqual([
      text.indexOf('おっしゃられました'),
      text.indexOf('お見えになられる'),
      text.lastIndexOf('おっしゃられました')
    ]);
  });

  it.each([
    '先生がいらっしゃいます。',
    '先生も体験なさりたいそうです。',
    '先生がおっしゃりながら歩いた。',
    '先生が資料をくださって助かった。',
    '先生がお越しになります。',
    '先生はこの画面から資料をご覧になれます。',
    'お客様に資料を見られました。',
    '先生がご病気になられました。',
    '部長が会長になられました。',
    '許可を得て拝見させていただきました。',
    'ご厚意で拝聴させていただきました。',
    'どのお部屋になさいますか。',
    'お客様がご説明なさいました。',
    '次の候補は入力途中です。先生がお聞きになられ',
    '先生がお読みになられ\nます。'
  ])('「%s」には診断を出さない', text => {
    expect(check(text)).toEqual([]);
  });

  it('括弧内を除外しても外側の二重敬語は検出する', () => {
    const text = '先生がご覧になられました。（部長もご覧になられました。）';
    expect(check(text)).toHaveLength(2);
    const diagnostics = check(text, false);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].range.start.character).toBe(text.indexOf('ご覧になられました'));
  });

  describe('一人称の動作に使われた尊敬語', () => {
    const analyzer = new MeCabAnalyzer();
    async function checkVisit(documentText: string, proofreadingCheckInBrackets = true) {
      return rule.check(await analyzer.analyze(documentText), {
        documentText,
        sentences: [],
        config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingCheckInBrackets }
      });
    }

    it.each([
      ['明日は私が先生の研究室に', 'お越しになります', '伺います', '。'],
      ['昨日は僕が顧問の事務所に', 'お越しになりました', '伺いました', '。'],
      ['私は町長のお宅に', 'お見えになった', '伺った', '。'],
      ['私が先生のお宅に', 'お越しになって', '伺って', '、用件を伝えます。'],
      ['私は先生の事務所には先週', 'お越しになりませんでした', '伺いませんでした', '。'],
      ['私が来週、詳しい事情を先生に', 'お聞きになります', 'お聞きします', '。'],
      ['私は講師に事情を', 'ご説明になりました', 'ご説明しました', '。'],
      ['私が明日、先生に', 'お会いにならなかった', 'お会いしなかった', '。'],
      ['私が先生に', 'お聞きになれば', 'お聞きすれば', '、事情が分かります。'],
      ['私は先生に', 'ご相談になって', 'ご相談して', '、結論を出しました。']
    ])('自分の動作「%s%s」の活用と後続の文を保つ', async (prefix, expression, replacement, suffix) => {
      const text = prefix + expression + suffix;
      const diagnostics = await checkVisit(text);
      expect(diagnostics).toHaveLength(1);
      const { code, range, suggestions } = diagnostics[0];
      expect(code).toBe('honorific-error');
      expect(text.slice(range.start.character, range.end.character)).toBe(expression);
      expect(suggestions).toEqual([replacement]);
      expect(text.slice(0, range.start.character) + suggestions![0] + text.slice(range.end.character))
        .toBe(prefix + replacement + suffix);
      expect(await checkVisit(prefix + replacement + suffix)).toEqual([]);
    });

    it.each([
      'お客様は受付にお越しになります。',
      '私が案内するので先生がお越しになります。',
      '私は先生がお越しになるのを待ちます。',
      '私がお越しになる方を案内します。',
      '私が主催する勉強会には先生にお越しになっていただきました。',
      '私は先生にお越しになっていただきたいです。',
      '私は「明日お越しになりますか」と尋ねました。',
      '私が午前中に伺い、先生は午後お見えになります。',
      '詳しい事情を先生がお聞きになります。',
      '私が来週、詳しい事情を先生にお聞きします。',
      '私が来週、教授が詳しい事情をお聞きになります。',
      '私は先生がお聞きになる話を用意しました。',
      '私は先生にお聞きになっていただきたいです。',
      '私が案内した翌日、お客様がお会いになりました。',
      '私は\nお越しになりますかと尋ねました。'
    ])('一人称に対する尊敬語と判断できない「%s」は指摘しない', async text => {
      expect(await checkVisit(text)).toEqual([]);
    });

    it('括弧内の文は誤字カテゴリの設定で除外できる', async () => {
      const text = '（私がお越しになります。）';
      expect(await checkVisit(text)).toHaveLength(1);
      expect(await checkVisit(text, false)).toEqual([]);
    });
  });

  it.each([
    ['その件について、委員長はどのように', '申して', 'おっしゃって', 'いましたか。'],
    ['教授は資料室で古い地図を', '拝見して', 'ご覧になって', 'います。'],
    ['先生はもう新しい職員室へ', '伺いました', 'いらっしゃいました', 'か。'],
    ['講師は休憩時間にお弁当を', 'いただきました', '召し上がりました', '。'],
    ['私が校長先生のお宅に', 'いらっしゃいます', '伺います', '。'],
    ['私は同窓会で、小学校の恩師に', 'お目にかかられました', 'お目にかかりました', '。'],
    ['私も後ほど、部長が書いた原稿を', 'ご覧になります', '拝見します', '。'],
    ['受講の申込書には、お客様のお名前を', '拝受してください', 'ご記入ください', '。'],
    ['受賞者は控室で', 'お待ちいたしてください', 'お待ちください', '。'],
    ['演奏者の方は舞台袖に', 'お集まりいたします', 'お集まりくださいます', 'ようお願いいたします。'],
    ['ご希望の方は、会場の奥で荷物を', 'お預けいたしてください', 'お預けください', '。'],
    ['係員が到着するまで、こちらの椅子に', 'お座りいたしてください', 'お掛けください', '。'],
    ['せっかくですので、どうぞ焼きたての菓子を', 'お召し上がりいたしてください', 'お召し上がりください', '。'],
    ['お電話ありがとうございます。担当の者に', 'おつなぎなさいます', 'おつなぎします', '。'],
    ['私から主催者に、欠席する理由を', 'おっしゃいました', '申し上げました', '。'],
    ['弊社の担当者が、明日の朝そちらに', 'いらっしゃいます', '伺います', '。'],
    ['本日はお足元の悪い中、', 'ご来場してくださり', 'ご来場くださり', 'ありがとうございます。'],
    ['この件は、後ほど私からお客様に', 'ご説明なさいます', 'ご説明いたします', '。'],
    ['私がお借りした本は、明日、先生に', 'お返しくださいます', 'お返しします', '。'],
    ['ご不明な点がございましたら、受付に', 'お申し上げください', 'お申し出ください', '。'],
    ['参加される方は窓口に', 'お集まりいたして下さい', 'お集まり下さい', '。'],
    ['本日の会合では、座長が方針を', '申しました', 'おっしゃいました', '。'],
    ['当社の案内係が貴社へ', 'いらっしゃいました', '伺いました', '。']
  ])('敬語の対象範囲「%s%s」に文脈に応じた候補を示す', (prefix, expression, replacement, suffix) => {
    const text = prefix + expression + suffix;
    const diagnostics = check(text);
    expect(diagnostics).toHaveLength(1);
    const [{ code, range, suggestions }] = diagnostics;
    expect(code).toBe('honorific-error');
    expect(text.slice(range.start.character, range.end.character)).toBe(expression);
    expect(suggestions).toEqual([replacement]);
    const corrected = text.slice(0, range.start.character) + suggestions![0] + text.slice(range.end.character);
    expect(corrected).toBe(prefix + replacement + suffix);
    expect(check(corrected)).toEqual([]);
  });

  it.each([
    '教授は卒業生から手紙をいただきました。',
    '先生は所属先に状況を伺いました。',
    '私は先方に事情を申し上げました。',
    '受講の申込書には、お客様のお名前をご記入ください。',
    '担当の者におつなぎします。',
    '代表者へのお礼は担当者が申し上げます。',
    '私は「弊社が会場に」と書きました。先生がいらっしゃいます。'
  ])('相手の立場や動作に合った「%s」は維持する', text => {
    expect(check(text)).toEqual([]);
  });

  it('内外関係が本文だけで確定しないときは情報として確認を促す', () => {
    expect(check('部長は式典で何と申していましたか。')).toEqual([
      expect.objectContaining({ severity: DiagnosticSeverity.Information, suggestions: ['おっしゃって'] })
    ]);
  });

  it('括弧内を除外すると新しい敬語の確認にも反映する', () => {
    expect(check('（受付にお申し上げください。）', false)).toEqual([]);
  });

  describe('敬語の組合せと動作主', () => {
    const analyzer = new MeCabAnalyzer();
    const analyze = async (documentText: string, proofreadingCheckInBrackets = true) => rule.check(await analyzer.analyze(documentText), {
      documentText, sentences: [], config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingCheckInBrackets }
    });

    it.each([
      ['除幕式では、市長が先に記念碑の前に', 'お立ちになられました', 'お立ちになりました', '。'],
      ['先生は、退院後に気をつけることを私のためにお書き', 'いたしました', 'くださいました', '。'],
      ['測定が予定より遅れたことは、私から教授にご報告', 'なさいました', 'いたしました', '。'],
      ['私は学長に、雨天のため式典の会場を変更すると', '仰せになりました', 'お伝えしました', '。'],
      ['明日は私が、お客様を新工場の屋上へ', 'ご案内くださいます', 'ご案内いたします', '。'],
      ['旅券を紛失された方は、最寄りの窓口でご相談', '申し上げてください', 'ください', '。'],
      ['お買い上げの品は、私どもが贈り物用にお包み', 'なさって差し上げます', 'いたします', '。'],
      ['振替公演の日程をお選びいただければ、今お持ちの入場券をご使用', 'いただかれます', 'いただけます', '。'],
      ['佐藤先生は、表彰式の前に受付でご芳名を', '記入いたします', 'ご記入になります', 'か。'],
      ['丹精して育てられた盆栽を、私は会長から', 'お受け取りになりました', 'いただきました', '。'],
      ['私は恩師から送られた写真を、ありがたく頂戴', 'されました', 'しました', '。'],
      ['新しい制度については、会員向けの会報をぜひ', '拝読ください', 'お読みください', '。'],
      ['理事長へは、私どもから事業計画書をお渡し', 'になりました', 'しました', '。'],
      ['お預かりした書類は、本日中に私が窓口まで', '届けてくださいます', 'お届けします', '。'],
      ['荷物のお届け先は、田辺', 'さん様', '様', 'でよろしいですか。'],
      ['会長からお祝いの品を', 'くださっていただき', 'いただき', 'ました。'],
      ['先生は先ほどまで、来客用の応接室に', 'おらっしゃ', 'いらっしゃ', 'ったそうです。'],
      ['お忘れになった傘は、私が先ほど玄関まで持って', '参られました', '参りました', '。'],
      ['書類が届きましたら、先生から私どもに', '電話をお差し上げ', 'お電話', 'いただけますか。'],
      ['手書きのお見舞いの言葉を、校長先生から', '賜られました', '賜りました', '。'],
      ['私が取引先に書類の内容をご確認', 'なさいます', 'いたします', '。'],
      ['私が先方へ申請書を', '送ってくださいます', 'お送りします', '。']
    ])('「%s%s」の役割と活用に応じた候補を範囲どおりに返す', async (prefix, expression, suggestion, suffix) => {
      const text = prefix + expression + suffix;
      const [diagnostic, ...duplicates] = await analyze(text);
      expect(duplicates).toEqual([]);
      expect(diagnostic).toBeDefined();
      const { range, suggestions } = diagnostic;
      expect(text.slice(range.start.character, range.end.character)).toBe(expression);
      expect(suggestions).toEqual([suggestion]);
      const corrected = text.slice(0, range.start.character) + suggestions[0] + text.slice(range.end.character);
      expect(corrected).toBe(prefix + suggestion + suffix);
      expect(await analyze(corrected)).toEqual([]);
    });

    it.each([
      'お客様をご案内くださいますようお願いいたします。',
      '先生が先方に書類を届けてくださいます。',
      '私は電話を差し上げます。',
      '私が記入いたしますか。',
      '先生が利用料をいただかれます。',
      '校長先生が私のために書いてくださいました。'
    ])('「%s」は話者と動作主に合う用法として保つ', async text => {
      expect(await analyze(text)).toEqual([]);
    });

    it('括弧の解析を無効にした場合は敬称の重複を診断しない', async () => {
      expect(await analyze('（田辺さん様）', false)).toEqual([]);
    });
  });
});
