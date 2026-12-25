import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkCivicUsage } from './civicUsage';

const brackets = new BracketRangeDetector();

function check(text: string, tokens: readonly Token[] = [], checkInBrackets = true) {
  const starts = computeLineStarts(text);
  return checkCivicUsage({
    text,
    checkInBrackets,
    bracketDetector: brackets,
    bracketRanges: brackets.detect(text),
    offsetToPosition: offset => offsetToLineAndCharacter(starts, offset),
  }, tokens);
}

describe('案内・手続きの文脈と入力誤り', () => {
  it.each([
    ['記録を移送しなればならない。', 'なければ'],
    ['本規程第七十五状第二項の標識', '条'],
    ['別表の既定を準用する。', '規定'],
    ['省令に走める装置', '定め'],
    ['各号にいて準用する諸手続', 'において'],
    ['登記を要する場台には', '場合'],
    ['なお従前の例にる。', 'による'],
    ['特別な理由があると忍められる。', '認め'],
    ['委員を師弟した場合を除く。', '指定'],
    ['登録の新生の際に提示する。', '申請'],
    ['以下同様とる。', 'とする'],
    ['再度投票するもとする。', 'ものとする'],
  ])('法令や手続きの定型句の誤り %s', (text, expected) => {
    expect(check(text).some(d => d.suggestions?.includes(expected))).toBe(true);
  });

  it.each(['各地にいても参加できる。','既定の設定を保存する。','師弟関係を結ぶ。','新生児を保護する。',
    '控室にいて待つ。','再生紙を原料とする。','期限は来月までとする。','試験で九十点以上とる。'])(
    '普通の語句や正しい定型表現を区別する %s', text => expect(check(text)).toEqual([]));

  const analyzer = new MeCabAnalyzer();

  beforeAll(async () => {
    await analyzer.initialize();
  });

  it.each([
    ['工事後、給水を再会しました。', '工事後、給水を再開しました。'],
    ['避難所の解説手順をもう一度確認した。', '避難所の開設手順をもう一度確認した。'],
    ['教材代として七百円を徴集する。', '教材代として七百円を徴収する。'],
    ['契約者は来月中に旅券を行進する。', '契約者は来月中に旅券を更新する。'],
    ['次の料金体系へ順次以降します。', '次の料金体系へ順次移行します。'],
    ['改装後の館報で新館長を照会します。', '改装後の館報で新館長を紹介します。'],
    ['申込番号を担当課に紹介して回答を受けた。', '申込番号を担当課に照会して回答を受けた。'],
    ['臨時診療所の解説日時をご案内します。', '臨時診療所の開設日時をご案内します。'],
    ['講演の花壇に春の苗を植えました。', '公園の花壇に春の苗を植えました。'],
    ['屋内展示の観覧料は無量です。', '屋内展示の観覧料は無料です。'],
    ['校舎の改築から数えて開校３０執念を記念する。', '校舎の改築から数えて開校３０周年を記念する。'],
    ['申請の前に上司の決済を得てください。', '申請の前に上司の決裁を得てください。'],
    ['委員会で修正案を裁決する。', '委員会で修正案を採決する。'],
    ['入館時に毎回手数料を徴集する。', '入館時に毎回手数料を徴収する。'],
    ['県内前域に避難情報が出た。', '県内全域に避難情報が出た。'],
    ['特許料の計算は第三項の既定に従う。', '特許料の計算は第三項の規定に従う。'],
    ['選出委員の任期が満量した。', '選出委員の任期が満了した。'],
    ['授業料の減面申請を受理した。', '授業料の減免申請を受理した。'],
    ['願書の用式を差し替えた。', '願書の様式を差し替えた。'],
    ['法律を交布した日を調べた。', '法律を公布した日を調べた。'],
    ['カードを再交負した。', 'カードを再交付した。'],
    ['署名応印した紙を職員に手渡した。', '署名押印した紙を職員に手渡した。'],
    ['労使協約を締決した。', '労使協約を締結した。'],
    ['返却期日を厳種してください。', '返却期日を厳守してください。'],
    ['就任を辞体したと知った。', '就任を辞退したと知った。'],
    ['台帳には、貸与期間を機載する。', '台帳には、貸与期間を記載する。'],
    ['過納金を管付しました。', '過納金を還付しました。'],
    ['監査結果を閲覧に共する。', '監査結果を閲覧に供する。'],
    ['来月に研修会を開際する。', '来月に研修会を開催する。'],
    ['駅の投票上の所在地を確かめた。', '駅の投票所の所在地を確かめた。'],
    ['コミニュティバスの車両を更新した。', 'コミュニティバスの車両を更新した。'],
  ])('文脈に従って語を差し替える %s', async (text, expected) => {
    const diagnostics = check(text, await analyzer.analyze(text));
    expect(diagnostics).toHaveLength(1);
    const [diagnostic] = diagnostics;
    expect(diagnostic).toMatchObject({ code: 'kana-usage', severity: DiagnosticSeverity.Information });
    expect(text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions?.[0]
      + text.slice(diagnostic.range.end.character)).toBe(expected);
    expect(check(expected, await analyzer.analyze(expected))).toEqual([]);
  });

  it.each([
    ['展望デッキから客船が眺められす。', '展望デッキから客船が眺められます。'],
    ['購買部は毎朝八時から開いておりま。', '購買部は毎朝八時から開いております。'],
    ['来期の予約を電話で受け付ます。', '来期の予約を電話で受け付けます。'],
    ['残金は月末までに入金しなければならい。', '残金は月末までに入金しなければならない。'],
    ['こちらが転送先ですす。', 'こちらが転送先です。'],
    ['時刻を確認すればたら、窓口にお声掛けください。', '時刻を確認したら、窓口にお声掛けください。'],
    ['配線を引き直すためので、明日は二階を閉鎖します。', '配線を引き直すため、明日は二階を閉鎖します。'],
    ['観覧料は有料ですますが、前売り券を扱います。', '観覧料は有料ですが、前売り券を扱います。'],
    ['夕方は資料を無料に閲覧できます。', '夕方は資料を無料で閲覧できます。'],
    ['ご一緒に紙工作を体験してみせんか？', 'ご一緒に紙工作を体験してみませんか？'],
    ['紙を二つ折りにしてださい。', '紙を二つ折りにしてください。'],
    ['不明な項目については担当に相談しください。', '不明な項目については担当に相談してください。'],
    ['なお申請しください。', 'なお申請してください。'],
    ['申込用紙を係員に運びでください。', '申込用紙を係員に運んでください。'],
    ['検査票をお持ってください。', '検査票をお持ちください。'],
    ['祭りが毎年行わる期間は閉鎖します。', '祭りが毎年行われる期間は閉鎖します。'],
    ['新しい番号を使用することことを確認した。', '新しい番号を使用することを確認した。'],
    ['早めに店を閉めることことがあります。', '早めに店を閉めることがあります。'],
    ['中央館にてて面談します。', '中央館にて面談します。'],
    ['地下の受付にててご案内いたします。', '地下の受付にてご案内いたします。'],
    ['全社で避難検査を実します。', '全社で避難検査を実施します。'],
    ['夕方の見回りをする委員を募しています。', '夕方の見回りをする委員を募集しています。'],
  ])('語幹を残して脱字・余分な文字を修正する %s', async (text, expected) => {
    const diagnostics = check(text, await analyzer.analyze(text));
    expect(diagnostics).toHaveLength(1);
    const [diagnostic] = diagnostics;
    expect(diagnostic).toMatchObject({ code: 'kana-usage', severity: DiagnosticSeverity.Warning });
    expect(text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions?.[0]
      + text.slice(diagnostic.range.end.character)).toBe(expected);
    expect(check(expected, await analyzer.analyze(expected))).toEqual([]);
  });

  it.each([
    'その資料番号を役所に照会しました。',
    '廃棄物の発生状況を担当課に紹介した。',
    '叔母に十年ぶりに再会した。',
    '優勝者は商店街を行進した。',
    '来週以降に説明する。',
    '避難所の解説を聞いてから地図を見た。',
    '講演の内容は親子でも楽しめます。',
    '技術を受け継いでくれて感慨無量です。',
    '開館以来、館長は強い執念を見せた。',
    '電子決済額を集計表で確かめた。',
    '市民は審査請求に対する裁決を待った。',
    '来月から運賃の割引制度を試行する。',
    '研究所で海外の文献を徴集する。',
    '既定のパスにファイルを保存する。',
    '満量の容器は倉庫の棚に戻す。',
    '航空機に機載した計測器を交換する。',
    '音楽界に多大な影響を与えた。',
    '住民移動調査の対象は県内の転居だ。',
    '当地の仕入先は受け付けます。',
    '配布された帳票をお試しください。',
    '少しの修理ですますが、後で専門家に相談します。',
    '法規の用語によつて表記を統一しましよう。',
    '窓口に並ぶ間に書類を確認しましよう。',
    '無料にすれば参加できる人が増えます。',
    '獅子舞をここで踊ってみせんか？',
    '納期の件についてはもう一度お話しください。',
    '次の案内まで並べててください。',
    'しお持ってください。',
    '郷土資料館にてていねいな案内を受けた。',
    '鍋のスープをことこと煮込む。',
    '古い決まりにならい、お祭りには赤い幕を張った。',
    '公開　　再会した作家について記事にした。',
    '給水を    再会と取り違えたと書かれていた。',
  ])('語義・話し言葉・表層が成立する場合は保持する %s', async text => {
    expect(check(text, await analyzer.analyze(text))).toEqual([]);
  });

  it('括弧の設定と UTF-16 の置換位置を維持する', () => {
    const text = '概要\r\n🎥「試写会を開際しました。」';
    expect(check(text, [], false)).toEqual([]);
    expect(check(text)).toMatchObject([{
      range: { start: { line: 1, character: 7 }, end: { line: 1, character: 9 } },
      suggestions: ['開催'],
    }]);
  });
});
