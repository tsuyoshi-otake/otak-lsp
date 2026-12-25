import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { SentenceParser } from '../sentenceParser';
import { ParticleRepetitionRule } from './particleRepetitionRule';

describe('ParticleRepetitionRule', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new ParticleRepetitionRule();

  const check = async (documentText: string) => {
    const tokens = await analyzer.analyze(documentText);
    return rule.check(tokens, {
      documentText,
      sentences: SentenceParser.parseSentences(documentText, tokens),
      config: DEFAULT_ADVANCED_RULES_CONFIG
    });
  };

  it.each([
    '開通式の前夜に照明を大広間に飾った。',
    '打ち上げの翌晩に宿舎に戻った。',
    '市場で魚を海水で洗った。',
    'アトリエで絵の具を希釈液で溶いた。',
    '会議室で案内を小声で読み上げた。',
    '園内で果実を摘んでから湯で洗う。',
    '原稿を読んでから会議室で話します。',
    '入港の知らせを首を長くして待ち続けた。',
    '島影を目を凝らして探した。',
    '船の汽笛を耳を澄ませて聞いた。',
    '決着を固唾を呑んで見守った。',
    '遠方の客に腕によりをかけて弁当を作る。'
  ])('時・場所・手段・接続や挿入した慣用句の役割を区別する %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    ['出航の前夜に倉庫に港に運んだ。', 'に港に'],
    ['前夜に翌晩に戻った。', 'に翌晩に'],
    ['修理場で部品を工場で洗った。', 'で部品を工場で'],
    ['水道水で果実を熱湯で洗う。', 'で果実を熱湯で'],
    ['原稿を読んでから会議室で講堂で話します。', 'で講堂で'],
    ['発表を首を長くしてください。', 'を首を'],
    ['結果を連絡を首を長くして待つ。', 'を連絡を']
  ])('同じ役割の助詞と本動詞がない場合の重複を残す %s', async (text, expected) => {
    const diagnostics = await check(text);
    expect(diagnostics.map(({ range }) => text.slice(range.start.character, range.end.character))).toEqual([expected]);
  });

  it.each([
    '航路図を参考に新航路に標識を置く。',
    '来季を区切りに演目を変える。',
    'モリノの館長を案内役に街を巡る。',
    'カヤックと一緒に台車に積みます。',
    '搭乗前に保安室に立ち寄る。',
    '合宿の最後に新入生に手紙を渡した。',
    '初演を前に脚本を直す。',
    '校内でRavoltaで画像を現像します。',
    '飛行場においては見学者は受付を済ませます。',
    '大雪が原因で交通網が止まりました。',
    '隊長が指揮者で団員が奏者です。',
    '正午が締切の回までが有効です。'
  ])('前置き・取り立て・名詞述語により係り方が異なる %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    ['航空機を参考に部品を図面を設計した。', 'を図面を'],
    ['搭乗前に乗降場に滑走路に向かう。', 'に滑走路に'],
    ['隊長が指揮者で団員が奏者が来た。', 'が奏者が'],
    ['私が駅で公園で待ちます。', 'で公園で'],
    ['部屋には私が係がいます。', 'が係が'],
    ['飛行場においては見学者は係員は待機します。', 'は係員は']
  ])('役割が変わった後にも同じ助詞が続く場合は指摘する %s', async (text, expected) => {
    const diagnostics = await check(text);
    expect(diagnostics.map(({ range }) => text.slice(range.start.character, range.end.character))).toEqual([expected]);
  });

  it.each([
    '出張の帰りに美術館に行った。',
    '買い物のついでに郵便局に寄った。',
    '昼休みに校庭に集まった。',
    '仕上げに生地の表面に卵黄を塗りました。',
    'お礼に先生に本を渡しました。',
    '手始めに原稿に目を通しました。',
    '母に週末に電話します。',
    '8時に玄関に集合します。',
    '所長は先ほど研究室にお戻りになりました。',
    '所長は先ほど研究室にお戻りになられました。',
    'お客様が展示室にお入りになりました。',
    '日曜に駅にお越しになりました。',
    'どうぞ、席にお掛けになる。',
    'こちらの椅子におかけになってください。'
  ])('用法の異なる「に」がある「%s」は反復として診断しない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    '打合せのために会場に向かう。',
    'その場合にどこに連絡すればよいか確認します。',
    '結果が出る前に担当者に知らせます。',
    '所長が先に会場の前に着きました。',
    'まだ明るいうちに駅に向かいます。',
    '交付日に窓口に書類を取りに来てください。',
    '荷物を棚に積みっぱなしにしないでください。',
    '窓口の職員に丁寧に応対してもらった。',
    '提出資料を一覧に登録済みのものに限ります。',
    '在校生と長期欠席により別扱いとなった生徒に通知します。',
    '申請時の見積額と支払額との差を記載してください。',
    '会長と副会長を代表者とする。',
    '筆と用紙を１組とし、参加者に配布します。',
  ])('係り方の異なる助詞がある「%s」は反復として診断しない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    '傘を持っていくかどうか、朝の天気予報を見て決めた。',
    '変更が必要か否かを確認します。',
    '決勝の接戦に観客は手に汗を握った。',
    '決勝の接戦に観客は手に水を握った。',
    '中継を手に汗をにぎりながら見守った。'
  ])('定型表現に含まれる助詞を別の助詞と重ねて数えない %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    ['次回は朝に学校に病院に行く。', 'に病院に'],
    ['昼に午後に出かけます。', 'に午後に'],
    ['仕上げに生地の表面に側面に卵黄を塗りました。', 'に側面に'],
    ['研究室に隣の部屋にお入りになりました。', 'に隣の部屋に'],
    ['席に椅子にお掛けになりました。', 'に椅子に'],
    ['手に腕に湿布を貼った。', 'に腕に'],
    ['学校の近くに病院に行く。', 'に病院に'],
    ['先生に部長に連絡した。', 'に部長に'],
    ['その場合に事務所に窓口に申請書を届けます。', 'に窓口に'],
    ['説明のために受付に会議室に立ち寄った。', 'に会議室に'],
    ['建物の前に道路脇に車を止めました。', 'に道路脇に']
  ])('「%s」の同じ用法の「に」は範囲「%s」を1件診断する', async (text, expectedRange) => {
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    const [{ code, range, message, suggestions }] = diagnostics;
    expect(code).toBe('particle-repetition');
    expect(text.slice(range.start.character, range.end.character)).toBe(expectedRange);
    expect(message).toContain('「に」が2回');
    expect(suggestions).toEqual(['文を分割する', '別の表現に言い換える']);
  });

  it('同じ使い方の複合助詞の反復は引き続き診断する', async () => {
    const text = '設備に対する不安や担当者に対する不満がある。';
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('「に対する」が2回');
    expect(text.slice(diagnostics[0].range.start.character, diagnostics[0].range.end.character))
      .toBe('に対する不安や担当者に対する');
  });

  it.each([
    '森林に関する予算の配分に関すること。',
    '交通に関する施策の企画に関すること（本部の所管を除く。）。',
    '農業に関する事業の調整に関すること(他の課の所管を除く。)。'
  ])('所掌事項の結びと修飾の「に関する」を分ける %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    ['教育に関する企画に関することを確認する。', 'に関する企画に関する'],
    ['税に関する通達に関すること（別紙）を議論する。', 'に関する通達に関する'],
    ['手続に関する調査に関する資料の整理に関すること。', 'に関する調査に関する']
  ])('所掌事項の結び以外での同じ修飾は診断する %s', async (text, expected) => {
    const found = await check(text);
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character))).toEqual([expected]);
  });

  it.each([
    '売買を条件として手数料を請求する。',
    '登録を前提として受講料を減額する。',
    '利用者を手続を済ませた人とする。',
    '免除対象者を会費を納めない者と定める。',
    '候補者を論文を提出した人とする。',
    '発送日を申請を受けた人に知らせる。',
    '資料に次条に規定する項目を加える。',
    '会場に参加人数に応じて椅子を並べる。',
    '会計係に事前に金額を伝える。',
    '事後に部長に報告する。',
    '支所に期限内に申請する。',
    '各地からの参加は一週間後から認める。',
    '出航に当つては海況に注意する。',
    '停電によつて病院に影響が出た。',
    '小型船にあつては港に戻る。',
    '事項であつて条例で定めるものを記載する。',
    '許可の範囲内で規則で定める事項を公示する。',
    '通知を代理人を経由して送付する。',
    '正式な通知を書面をもつて行う。',
    '審査の結果を開示を求めた住民又は代理人に通知する。',
    '利用者に最後に手帳を渡した担当者に確認する。',
    '責任者が支障がないと認めた場合に限る。',
    '第五条の規定により郵便により送付する。',
    'この規則による改正後の様式によるものとする。',
    '被災者についての調査については別に定める。',
    '一週間を単位として利用料を算出する。',
    '改定後の料金は別表と同額とする。'
  ])('修飾節や条件、根拠と主節の格を分ける %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    '会員と理事とが協議する。',
    '賃金と労働時間とを記録する。',
    '収入と支出とに区分する。',
    '工事に伴つて水道に影響が出た。',
    '資格を失つた場合を除く。',
    '申込みを行つた日を記す。',
    '通知を申請を行つた者に送付する。',
    '会計年度中に市民に通知する。',
    '十秒以内に待機状態にする。',
    '二週間以内に支店に届ける。',
    '議長は予算額を限度として報酬を定める。',
    '二部を一組として書類を配布する。',
    '保育室に活動に必要な教材を置く。',
    '利用者が部長が定める期間までに申請する。',
    '証明書を許可を申請すべき者に送る。',
    '通知を手続をすることとされる者に送付する。',
    '概要を申告を行うことができる人に知らせる。',
    '条例の規定による書面による請求を受ける。',
    '保育に関する法律の施行に関する政令を改正する。'
  ])('法令の列挙・旧表記・連体節や題名の中の助詞を区別する %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    ['証明書を申請書を登録する。', 'を申請書を'],
    ['資料を申請を行うことができる。', 'を申請を'],
    ['職員を検査を実施することとする。', 'を検査を'],
    ['申請書を資料を提出することになる。', 'を資料を'],
    ['工事に伴つて窓口に本部に連絡する。', 'に本部に'],
    ['会計年度中に担当課に支所に届ける。', 'に支所に'],
    ['机の上に棚の中に置く。', 'に棚の中に'],
    ['甲と乙と丙が並ぶ。', 'と乙と'],
    ['接続に関する意見と導入に関する疑問を述べる。', 'に関する意見と導入に関する'],
    ['通知による書面による請求を受ける。', 'による書面による']
  ])('列挙の終わりや従属節と判定できない重複を残す %s', async (text, expected) => {
    const found = await check(text);
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character))).toEqual([expected]);
  });

  it.each([
    ['利用者を申込者を受け付けます。', 'を申込者を'],
    ['登録を条件として受講料を学費を減額する。', 'を学費を'],
    ['検査を検品を実施するとき。', 'を検品を'],
    ['事前に当日に支所に知らせる。', 'に当日に'],
    ['係員に館長に事前に伝える。', 'に館長に'],
    ['店から港から一週間後から届ける。', 'から港から'],
    ['翌日から週末から休業する。', 'から週末から'],
    ['登録に当つて窓口に支所に提出する。', 'に支所に'],
    ['規則で条例で定める。', 'で条例で'],
    ['講堂で教室で配布する。', 'で教室で'],
    ['私が係員が確認します。', 'が係員が']
  ])('同じ格の重複や主節を欠く形の診断範囲を残す %s', async (text, expected) => {
    const found = await check(text);
    expect(found.map(({ range }) => text.slice(range.start.character, range.end.character))).toEqual([expected]);
  });

  it.each([
    ['館内では展示ケース', '手を触れないでください。'],
    ['高温の部分', '指先を触れないようご注意ください。'],
  ])('接触先の助詞だけを「に」に変える候補を示す %s', async (before, after) => {
    expect(await check(before + 'を' + after)).toMatchObject([{
      code: 'particle-repetition',
      range: { start: { line: 0, character: before.length }, end: { line: 0, character: before.length + 1 } },
      suggestions: ['に'],
    }]);
    expect(await check(before + 'に' + after)).toEqual([]);
  });

  it('別の動作や引用の内外では接触先とみなさない', async () => {
    expect(await check('資料を手を動かして作成した。')).toMatchObject([{
      suggestions: ['文を分割する', '別の表現に言い換える'],
    }]);
    expect(await check('資料を「手を触れない」と書いた箱に収めた。')).toEqual([]);
  });
});
