import { DiagnosticSeverity } from '../../../shared/src/types';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { GrammarChecker } from './checker';

describe('助詞で表す名詞句の役割', () => {
  const analyzer = new MeCabAnalyzer();
  const checker = new GrammarChecker();

  async function check(text: string) {
    return checker.check(await analyzer.analyze(text), text);
  }

  it.each([
    ['養成講座|を|参加する予定だ。', 'に', DiagnosticSeverity.Information],
    ['開港式|を|参加した楽団が演奏する。', 'に', DiagnosticSeverity.Information],
    ['同業組合|を|所属している。', 'に', DiagnosticSeverity.Information],
    ['砂地を走る練習|を|適した空き地だ。', 'に', DiagnosticSeverity.Information],
    ['正午には終点|を|到着した。', 'に', DiagnosticSeverity.Information],
    ['交差点|へ|通過した直後だ。', 'を', DiagnosticSeverity.Information],
    ['窓口の職員が証明書|が|交付した。', 'を', DiagnosticSeverity.Information],
    ['設備担当者が配管|が|点検した。', 'を', DiagnosticSeverity.Information],
    ['作業員が週に一回、電源|が|点検する。', 'を', DiagnosticSeverity.Information],
    ['感染|に|防ぐ方法を伝えた。', 'を', DiagnosticSeverity.Information],
    ['配線の異常|を|気づいた。', 'に', DiagnosticSeverity.Information],
    ['火災|に|防止する。', 'を', DiagnosticSeverity.Information],
    ['雑音|を|悩まされている。', 'に', DiagnosticSeverity.Information],
    ['条件|を|応じて枚数を決める。', 'に', DiagnosticSeverity.Information],
    ['評価|に関するについて|規則を示す。', 'に関する'],
    ['初心者|にとっての|は手軽だ。', 'にとって'],
    ['計画|に|めぐって見方が異なる。', 'を', DiagnosticSeverity.Information],
    ['冬は駅前の予備校|を|毎日通いました。', 'に', DiagnosticSeverity.Information],
    ['写真部の後輩|を|手紙を送った。', 'に', DiagnosticSeverity.Information],
    ['夜間の受付|を|封筒を預けた。', 'に', DiagnosticSeverity.Information],
    ['中央図書館|を|雑誌を返しに行った。', 'に', DiagnosticSeverity.Information],
    ['営業所|を|工具を届けた。', 'に', DiagnosticSeverity.Information],
    ['祖父が私たち|ため|に作った。', 'のため', DiagnosticSeverity.Information],
    ['あなた|ため|に選んだ。', 'のため', DiagnosticSeverity.Information],
    ['印刷前に原稿|で|見直した。', 'を', DiagnosticSeverity.Information],
    ['診察券は会計を済ませてから、受付|を|返してください。', 'に'],
    ['見学者は係員|を|案内で、奥の展示室へ進んだ。', 'の'],
    ['母は旅先から弟|が|絵はがきを送った。', 'に', DiagnosticSeverity.Information],
    ['救急箱の中から包帯|に|取り出した。', 'を'],
    ['正午|をまで|に宿泊先へ着く予定だ。', 'まで'],
    ['橋|に|工事が続いているため、車は通行できない。', 'の', DiagnosticSeverity.Information],
    ['参加者は受付|へ|名札を受け取った。', 'で'],
    ['棚のいちばん上にある箱|で|蓋が見当たらない。', 'の', DiagnosticSeverity.Information],
    ['友人に相談した結果、出発|で|一週間延期した。', 'を', DiagnosticSeverity.Information],
    ['父は小学生のころ、海辺|へ|町で育った。', 'の'],
    ['公園の入口|と|集合写真を撮った。', 'で', DiagnosticSeverity.Information],
    ['宿代も含めて一人|に当たり|二万円です。', '当たり'],
    ['強風で倒れた看板を、店主|で|片付けた。', 'が', DiagnosticSeverity.Information],
    ['真昼は土の温度|に|高くなります。', 'が'],
    ['控えの用紙|で|署名してください。', 'に', DiagnosticSeverity.Information],
    ['道具の使い方は作業を始める前|を|聞いてください。', 'に', DiagnosticSeverity.Information],
    ['工事の影響で、ここ三日間は北口|では|閉まっています。', 'は', DiagnosticSeverity.Information],
    ['曇っていて、向かい|に|山の頂上は見えなかった。', 'の', DiagnosticSeverity.Information],
    ['玄関から聞こえる物音に耳|で|澄ませた。', 'を'],
    ['車内で携帯電話|を|通話するのはお控えください。', 'で'],
    ['鍵は管理室|を|預けてください。', 'に'],
    ['練習室の棚から手袋|に|取り出す。', 'を'],
    ['スタジオの湿度|に|低くなった。', 'が'],
    ['会場の窓口|へ|記念品を引き取ります。', 'で'],
    ['端末|を|通話しました。', 'で'],
    ['留守の間に届いた宅配便は、管理人|から|預けてあります。', 'に', DiagnosticSeverity.Information],
    ['屋根に降った雨をためておき、花壇の散水|を|使います。', 'に', DiagnosticSeverity.Information],
    ['今年度は空調の購入を|断念に|した。', '断念'],
    ['運転手|へ|協力のおかげで、積み荷を無事に降ろせた。', 'の', DiagnosticSeverity.Information],
    ['標識の矢印|を|従って屋上まで進んでください。', 'に'],
    ['三歳|の未満|のお子さんは保護者と一緒に入場してください。', '未満'],
    ['交換用の取っ手は、部品を外した元の穴|を|取り付けられます。', 'に', DiagnosticSeverity.Information],
    ['今年の売上高は、前年|を|比べて二割伸びた。', 'と', DiagnosticSeverity.Information],
    ['一人で始めた構想が、仲間を得てようやく形|が|なった。', 'に'],
    ['契約書|を|郵送に先立ち、控えを一部取った。', 'の', DiagnosticSeverity.Information],
    ['審査員は採点基準|を|基づいて各作品を評価した。', 'に'],
    ['基準線より三センチ|に高い|。', '高い'],
    ['整備士は、同じ不具合が続く原因は過熱|を|あると見ている。', 'に'],
    ['計器の針が赤い線|を|達したら、バルブを閉めてください。', 'に'],
    ['交通費は自宅の最寄り駅|へ|会場までの分を支給します。', 'から'],
    ['この店では混雑時|を|限り、店外でお待ちいただきます。', 'に', DiagnosticSeverity.Information],
    ['冷蔵庫にしまったおかずは、翌日中|を|食べきってください。', 'に', DiagnosticSeverity.Information],
    ['作品の報酬は納品の完了|に対しての|支払われる。', 'に対して'],
    ['記念碑には当時の住民|と|よって寄贈された石が使われています。', 'に'],
    ['十人|の以下|の団体が利用できます。', '以下'],
    ['荷物の重さが規定の値|を|達した。', 'に'],
    ['資料は当日中|を|提出してください。', 'に', DiagnosticSeverity.Information],
  ] as const)('誤用の箇所に候補を示し、候補を適用した文は許容する %s', async (marked, suggestion, severity: DiagnosticSeverity = DiagnosticSeverity.Warning) => {
    const [before, surface, after] = marked.split('|');
    const diagnostics = await check(before + surface + after);
    expect(diagnostics).toMatchObject([{
      code: surface === 'をまで' ? 'particle-sequence' : 'verb-particle-mismatch',
      severity,
      range: { start: { line: 0, character: before.length }, end: { line: 0, character: before.length + surface.length } },
      suggestions: [suggestion],
    }]);
    expect(await check(before + suggestion + after)).toEqual([]);
  });

  it.each([
    ['研究所|でに|気温を測った。', 'で'],
    ['担当者|にが|電話をかけた。', 'に'],
    ['画面|をに|さっと拭いた。', 'を'],
    ['窓|をに|丁寧に拭いた。', 'を'],
    ['意見の違いを指導者|とに|相談する。', 'と'],
    ['図書館|ではでは|受付を始めた。', 'では'],
    ['林|のようなのような|模様を描く。', 'のような'],
    ['研究を続けるため|にはには|資金が要る。', 'には'],
  ])('分割された連語や格の重なりに適用できる候補を返す %s', async (marked, suggestion) => {
    const [left, span, right] = marked.split('|');
    expect(await check(left + span + right)).toMatchObject([{
      code: 'particle-sequence',
      range: { start: { line: 0, character: left.length }, end: { line: 0, character: left.length + span.length } },
      suggestions: [suggestion],
    }]);
    expect(await check(left + suggestion + right)).toEqual([]);
  });

  it.each(['窓口にが来る。', '公園でに待つ。', '振替先をに決めた。'])('手掛かりのない格を断定しない %s', async text => {
    for (const d of await check(text)) {
      expect(d.suggestions).not.toEqual([expect.stringMatching(/^[をがにへでと]$/u)]);
    }
  });

  it.each([
    '家族で相談した結果を知らせた。',
    '応募者を参加させた。',
    '生徒を所属させる。',
    '申請書が提出された。',
    '隊員が工具を点検した。',
    '運営会社が提出した変更案を読んだ。',
    '提出物を到着した日に確認する。',
    '子どもにとっての居場所を作る。',
    '電気加熱を利用した装置です。',
    '運河を泳いで渡った。',
    '古い標本をできる限り残す。',
    '内容をできるかぎり丁寧に調べる。',
    '期限をできるだけ長く設定する。',
    '旅行の行き先は家族で話し合った。',
    '県内を走る急行列車に乗った。',
    '市内を歩きながら案内図を見た。',
    '担当者は発表日をいつと伝えましたか。',
    '受付にはパンフレットがあります。',
    '図書館では本を借りられる。',
    '筆箱を机においていてほしい。',
    '休日は商店街の細い路地を歩く。',
    '市場の路地裏を走った。',
    '湖畔の小径を歩きます。',
    '古い石畳を歩いた。',
    '並木道を走る自転車を見た。',
    '後輩を手紙で励ました。',
    '後輩を資料を配る係にした。',
    '中学生のころはこの道を通いました。',
    '通行人に荷物を預けられた。',
    '返品の受付を済ませた。',
    '係員を案内して展示室に入った。',
    '母は旅先から弟が絵はがきを送ったことを知った。',
    '立ち会った弟が絵はがきを送った。',
    '鍋から皿に取り出した。',
    '会議で一週間延期した。',
    '友人と集合写真を撮った。',
    '改装に当たり二万円の器具を購入しました。',
    '店主と店員全員で片付けた。',
    '周囲の気温に近くなりました。',
    '新しいペンで署名しました。',
    '試験が終わった後を想像した。',
    '北口では手続きができます。',
    '向かいに富士山が見える。',
    '鳴き声を耳で聞き分けた。',
    '携帯電話を通話専用に設定した。',
    '画面が「受付」を返した。',
    '管理人から預かった宅配便を渡した。',
    '友人から預けられた荷物を返した。',
    '花壇の散水装置を使います。',
    '空調の購入は中止にした。',
    '運転手への援助のおかげで配達を続けられた。',
    '二つの案を比べて決めた。',
    '掲示した指示に従って作業した。',
    '郵送に先立ち契約書を印刷した。',
    '受付時間を二時間に限り、電話に応じる。',
    '六月以内の期間を限り、業務停止を命ずる。',
    '移行期間を限り、旧様式も受け付ける。',
    '実現に向けて所期の目的を達する必要がある。',
    '誤作動の原因は過熱にある。',
    '机の上には資料がある。',
    '会場へ駅までの地図を送った。',
    '年内を予定しています。',
    '議案に対しての意見を集めた。',
    '友達と酔って転んだ。',
    '久しぶりに会ったおとうとと朝まで話した。',
    '矢印を「従って」と読み替える。',
  ])('格助詞の別の役割と引用の境界を保つ %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('名詞直後で本当に重なった格助詞は残す', async () => {
    expect(await check('会った弟とと話す。')).toContainEqual(expect.objectContaining({ code: 'double-particle' }));
  });

  it('除外された範囲は越えず、画面上で隣接する書式には対応する', async () => {
    const masked = '受付　　を返してください。';
    const tokens = (await analyzer.analyze(masked)).filter(token => token.surface.trim());
    expect(checker.check(tokens, masked)).toEqual([]);
    expect(checker.check(tokens, masked, undefined, new Map([[2, 4]]))).toMatchObject([{
      code: 'verb-particle-mismatch',
      range: { start: { line: 0, character: 4 }, end: { line: 0, character: 5 } },
      suggestions: ['に'],
    }]);
  });
});
