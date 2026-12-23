import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity } from '../../../../shared/src/types';
import { HomophoneRule } from './homophoneRule';

describe('同音語の語義を文脈から判定する', () => {
  const rule = new HomophoneRule();
  const config = DEFAULT_ADVANCED_RULES_CONFIG;

  it.each<[string, string, string]>([
    ['予約客意外は控室に入れません。', '意外', '以外'],
    ['警備員は車の進路を空けるため、ゆっくり交代した。', '交代', '後退'],
    ['版画の色使いを観賞する授業だった。', '観賞', '鑑賞'],
    ['来月から路線バスの運賃を改訂する。', '改訂', '改定'],
    ['中心の線を基準にして、模様を左右対照に描いた。', '対照', '対称'],
    ['新しいすべり台を市の講演に設置した。', '講演', '公園'],
    ['工事のため国道に通行寄生がかかっている。', '寄生', '規制'],
    ['同封した返信用封筒で申込書を輸送してください。', '輸送', '郵送'],
    ['監査委員会は、報告を隠した担当者の責任を追求した。', '追求', '追及'],
    ['干し野菜を作るので、薄切りのニンジンを十分に完走させた。', '完走', '乾燥'],
    ['電車が急停車すると、座席の荷物が感性で前方に滑った。', '感性', '慣性'],
    ['駐車場を出る前に機械で料金を清算してください。', '清算', '精算'],
    ['壊れた取っ手は、ホームセンターで買った帰省の部品に替えた。', '帰省', '既製'],
    ['測定器が長さを性格に表示するか、基準となる棒で確かめた。', '性格', '正確'],
    ['署から派遣された掲示が防犯カメラの映像を調べた。', '掲示', '刑事'],
    ['試食会では、甘味と酸味に関する客の思考を調べた。', '思考', '嗜好'],
    ['採用の可否は書類と面接を踏まえて先行委員会が決める。', '先行', '選考'],
    ['休養が入り、今日中に予定していた打ち合わせを延期した。', '休養', '急用'],
    ['検査結果を意志に示して、次回の受診日を尋ねた。', '意志', '医師'],
    ['この塗料は酸に対して高い体制を持つ。', '体制', '耐性'],
    ['📋関係者意外の方は受付でお待ちください。', '意外', '以外'],
    ['トラックの進路を譲るため、数歩交代してください。', '交代', '後退'],
    ['参加者は油彩画の筆致をじっくり観賞した。', '観賞', '鑑賞'],
    ['入館料を段階的に改訂する予定です。', '改訂', '改定'],
    ['左右対照の図形を並べて比べる。', '対照', '対称'],
    ['ベンチを近所の講演に移設します。', '講演', '公園'],
    ['イベントの間は車の進入寄生を実施する。', '寄生', '規制'],
    ['レターパックで署名済みの書類を輸送しました。', '輸送', '郵送'],
    ['契約書を返信用の封筒に入れて輸送します。', '輸送', '郵送'],
    ['調査委員会が不正に関与した責任を追求しています。', '追求', '追及'],
    ['塗膜は日陰で自然に完走させてください。', '完走', '乾燥'],
    ['台車が急停止したとき、箱が感性で前へ飛んだ。', '感性', '慣性'],
    ['窓口で運賃の不足分を清算します。', '清算', '精算'],
    ['ネットで購入した帰省の金具を取り付けました。', '帰省', '既製'],
    ['計器で座標を性格に読み取ってください。', '性格', '正確'],
    ['警視庁から来た掲示が現場で事情を聞いた。', '掲示', '刑事'],
    ['食感について参加者の思考を尋ねた。', '思考', '嗜好'],
    ['応募者の面接後、先行委員会が合否を判定する。', '先行', '選考'],
    ['休養が入ったので、午後の面談を変更しました。', '休養', '急用'],
    ['診断書を意志に渡して確認してもらいました。', '意志', '医師'],
    ['この樹脂は紫外線への強い体制を示します。', '体制', '耐性'],
  ])('「%s」で周囲の語を保って候補を出す', (documentText, used, suggestion) => {
    const start = documentText.indexOf(used);
    const diagnostics = rule.check([], { documentText, sentences: [], config });
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: 'homophone',
      range: {
        start: { line: 0, character: start },
        end: { line: 0, character: start + used.length }
      },
      suggestions: [suggestion]
    });
    const corrected = documentText.replace(used, suggestion);
    expect(rule.check([], { documentText: corrected, sentences: [], config })).toEqual([]);
  });

  it.each([
    '予約客が意外な質問をした。',
    '選手は車を避けるために別の選手と交代した。',
    '窓辺で育てたランの花を観賞した。',
    '料金を説明する手引を改訂します。',
    '終盤の場面では上下の対照を強調した。',
    '市の講演に参加するため、公園のベンチを離れた。',
    '寄生が始まる時期と苗の生育を調べる。',
    '梱包した作品をトラックで輸送しました。',
    '研究班は事故が起きた理由を追求した。',
    '選手は山道を走る大会で十分に力を出して完走した。',
    '作家は鋭い感性で街の動きを捉えた。',
    '事業を閉じてから債権債務を清算した。',
    '夏の帰省の準備を進めました。',
    '性格に合う仕事を表示する。',
    '警察署の掲示が現場付近の注意事項を伝えている。',
    '回答者の思考をたどって判断の過程を分析する。',
    '先行委員会がまとめた資料を次の審議に使う。',
    '医師に勧められて休養を取り、午後の打ち合わせを延期した。',
    '本人の意志に反して検査結果を他人に示した。',
    '火災に備えて強い連携体制を持つ。',
    '車の進路を空けた。警備員はゆっくり交代した。',
    '津波で列車が止まりました。荷物が感性で前方に動くと比喩で表現します。',
    '事故があった。翌月から販売責任を追求する事業部の催しを開いた。',
    '工事中なので通行\n寄生が必要です。',
    '運賃を    改訂する。',
    '資料を読んだ。別の文では休養が入り、時間に余裕ができた。',
  ])('「%s」を誤って置換しない', (documentText) => {
    expect(rule.check([], { documentText, sentences: [], config })).toEqual([]);
  });

  it.each([
    '油彩画の構図を観賞しました。',
    '自動精算機で料金を清算します。',
    '香りに関する客の思考を分析した。',
    '休養が入り、会議を中止した。',
  ])('「%s」では意味の確認を情報レベルで促す', (documentText) => {
    const diagnostics = rule.check([], { documentText, sentences: [], config });
    expect(diagnostics.map(diagnostic => diagnostic.severity)).toEqual([DiagnosticSeverity.Information]);
  });

  it('括弧設定を変更したときに括弧外の誤記だけを検査する', () => {
    const documentText = '「予約客意外は控室に入れません。」来月から路線バスの運賃を改訂する。';
    const diagnostics = rule.check([], {
      documentText,
      sentences: [],
      config: { ...config, proofreadingCheckInBrackets: false }
    });
    expect(diagnostics.map(diagnostic => diagnostic.suggestions)).toEqual([['改定']]);
  });

  it('同じ表記でも文脈ごとに候補と診断レベルを選ぶ', () => {
    const documentText = '調査の対照は全社員です。配布する図は左右対照に描きます。';
    const diagnostics = rule.check([], { documentText, sentences: [], config });
    expect(diagnostics.map(({ severity, suggestions }) => [severity, suggestions])).toEqual([
      [DiagnosticSeverity.Warning, ['対象']],
      [DiagnosticSeverity.Information, ['対称']],
    ]);
  });
});
