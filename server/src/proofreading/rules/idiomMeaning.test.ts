import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { createIdiomMeaningMatcher } from './idiomMeaning';
import { createIdiomSpellingChecker } from './idiomSpelling';
import { checkIdiomUsage } from './idiomUsage';

function context(text: string, checkInBrackets = true) {
  const bracketDetector = new BracketRangeDetector();
  const starts = computeLineStarts(text);
  return {
    text, checkInBrackets, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(starts, offset),
  };
}

const analyzer = new MeCabAnalyzer();

describe('慣用句の場面と残った語から候補を選ぶ', () => {
  it.each([
    ['延長戦で会心の一劇を放った。', '延長戦で会心の一撃を放った。'],
    ['落選したと聞き、落胆して胸を張りました。', '落選したと聞き、落胆して肩を落としました。'],
    ['受賞者は誇らしげに肩を落とした。', '受賞者は誇らしげに胸を張った。'],
    ['了承の合図に小さく首を横に振ってください。', '了承の合図に小さく首を縦に振ってください。'],
    ['拒絶のしるしに首を縦に振った。', '拒絶のしるしに首を横に振った。'],
    ['新入りはめきめきと腕を下げている。', '新入りはめきめきと腕を上げている。'],
    ['姪の便りを読み、嬉しそうに目を吊り上げた。', '姪の便りを読み、嬉しそうに目を細めた。'],
    ['怒りをあらわに目を細めた。', '怒りをあらわに目をつり上げた。'],
    ['締切前にはネコの指も借りたくなる。', '締切前にはネコの手も借りたくなる。'],
    ['支援策としては焼き石に水だろう。', '支援策としては焼け石に水だろう。'],
    ['減便の発表は寝腕に水です。', '減便の発表は寝耳に水です。'],
    ['大雨の翌日に風邪とは泣きっ鼻にハチだ。', '大雨の翌日に風邪とは泣きっ面にハチだ。'],
    ['足元に答えがあるとは提灯もと暗しだ。', '足元に答えがあるとは灯台もと暗しだ。'],
    ['契約を前に二の段を踏んでいる。', '契約を前に二の足を踏んでいる。'],
    ['前任者の二の幕を演じてしまう。', '前任者の二の舞を演じてしまう。'],
    ['切符が売り切れて途端に暮れました。', '切符が売り切れて途方に暮れました。'],
    ['見もふたもありませんね。', '身もふたもありませんね。'],
    ['議員の後ろ立てを頼りにする。', '議員の後ろ盾を頼りにする。'],
    ['失態のどばっちりを被った。', '失態のとばっちりを被った。'],
    ['意地を張るとしっべ返しを受けます。', '意地を張るとしっぺ返しを受けます。'],
    ['責任を果たし肩の重圧が下りた。', '責任を果たし肩の荷が下りた。'],
    ['人見知りの弟は借りてきたウサギのようだ。', '人見知りの弟は借りてきた猫のようだ。'],
  ])('動作の向き・活用と定型部分に基づき一回で復元する「%s」', async (bad, good) => {
    const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
    expect(hits).toHaveLength(1);
    const [{ range, suggestions }] = hits;
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
  });

  it.each([
    '何年もかけて画家の会心の一作が完成した。', '観客は会心の一打を待った。',
    '会心の一球を投げた。', '展覧会で会心の一枚を披露する。',
    '落胆していたが、それでも胸を張った。', 'がっかりしても胸を張ろう。', '勝者は胸を張った。',
    '同意のしるしに首を横に振らない。', 'この国では同意の合図に首を横に振る。',
    'リハビリではゆっくり腕を下げる。', '名優は嬉しそうに目を吊り上げる演技を見せた。',
    '窓のほうを向いて目を細めた。', '風呂場で焼いた石に水をかけた。', '一の橋を渡り二の橋を踏んだ。',
    '容器には中身も蓋もない。', '筋トレで肩の重りが下りた。', '隣家から借りてきた犬のように静かだ。',
    '満足そうに    目をつり上げた。', 'みんなががっかりした。胸を張った姿を見た。',
  ])('字義、逆接、否定、動作の根拠がない文章を区別する「%s」', async text => {
    expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it.each([
    ['📕経営が悪化して窮谷に陥った。', '窮谷', '窮地'],
    ['経営の悪化で苦渦に追い込まれた。', '苦渦', '苦境'],
    ['ようやく交渉の突去口を探った。', '突去口', '突破口'],
    ['夜明けまで改良の試行錯案を重ねた。', '試行錯案', '試行錯誤'],
    ['引退で長い競技生活に終止札を打った。', '終止札', '終止符'],
    ['突然の悲鳴に背粒が凍った。', '背粒', '背筋'],
    ['地元の絶品料理に舌槌を打った。', '舌槌', '舌鼓'],
  ])('同じ分野の名詞・格と動詞の組み合わせから修正する「%s」', async (text, bad, good) => {
    const [first, ...rest] = checkIdiomUsage(context(text), await analyzer.analyze(text));
    expect(rest).toEqual([]);
    const start = text.indexOf(bad);
    expect(first).toMatchObject({ suggestions: [good],
      range: { start: { character: start }, end: { character: start + bad.length } } });
    const result = text.replace(bad, good);
    expect(checkIdiomUsage(context(result), await analyzer.analyze(result))).toEqual([]);
  });

  it.each([
    ['表紙を見て指を疑ったが、続いて歓声が聞こえた。', '表紙を見て目を疑ったが、続いて歓声が聞こえた。'],
    ['驚きの光景に芽を疑った。', '驚きの光景に目を疑った。'],
    ['不意の知らせに耳を唄った。', '不意の知らせに耳を疑った。'],
    ['ラジオから流れた声に指を疑ったが、写真は後で見た。', 'ラジオから流れた声に耳を疑ったが、写真は後で見た。'],
    ['映像の説明を聞いて鼻を疑いました。', '映像の説明を聞いて耳を疑いました。'],
    ['ニュースの字幕を見て思わず眉を疑った。', 'ニュースの字幕を見て思わず目を疑った。'],
    ['発表を聞いた後で表示を見直し、指を疑った。', '発表を聞いた後で表示を見直し、目を疑った。'],
    ['母の発言を手紙で読んで顎を疑った。', '母の発言を手紙で読んで目を疑った。'],
    ['口を疑うほどの映像だった。', '目を疑うほどの映像だった。'],
    ['読み上げられた金額に眉を一瞬疑いました。', '読み上げられた金額に耳を一瞬疑いました。'],
  ])('視覚と聴覚を、反応の対象と知覚動詞から区別する「%s」', async (bad, good) => {
    const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
    expect(hits).toHaveLength(1);
    const [{ range, suggestions }] = hits;
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
  });

  it.each([
    '彼の写真と声に驚いて指を疑った。',
    '驚いた司会者は指を疑った。',
    '声が聞こえた。鼻を疑った。',
    '画像を見た医師が指を疑った。',
    '画面には手を疑うと表示された。',
    'あの光景を見て自分の腕を疑った。',
    '二人は目と耳を疑った。',
  ])('知覚の衝突・別文・字義を保護する「%s」', async text => {
    expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it('意味辞書にない見出しで、前後の一致と同じ名詞の反復から長さの異なる置換を復元する', () => {
    const check = createIdiomMeaningMatcher([
      { phrase: 'あの手この手を繰り出す', stem: 'あの手この手を繰り出', ending: /^(?:す|し|さ)/u },
    ]);
    for (const noun of ['肘', '鼻先']) {
      const stem = 'あの手この' + noun + 'を繰り出';
      expect(check(stem + 'した。', 0)).toEqual({
        end: stem.length, replacement: 'あの手この手を繰り出', phrase: 'あの手この手を繰り出す',
      });
    }
    expect(check('あの手この手を繰り出した。', 0)).toBeUndefined();
    expect(check('あの手この計画を繰り出した。', 0)).toBeUndefined();
    expect(check('あの手この肘を繰り出したという言葉遊び。', 0)).toBeUndefined();
  });

  it('新たな見出しでも手掛かりがあり、訂正結果が一通りのときだけ提案する', () => {
    const form = (noun: string) => ({
      phrase: noun + 'の内を打ち明ける',
      stem: noun + 'の内を打ち明け',
      ending: /^(?:る|て|た|ます|まし)/u,
    });
    const check = createIdiomMeaningMatcher([form('胸')]);
    const before = '不安に耐えかねた私は長年の仲間に初めて';
    const fragment = '肩の内を打ち明けた。';
    const result = check(before + fragment, before.length);
    expect(result).toEqual({
      phrase: '胸の内を打ち明ける', replacement: '胸の内を打ち明け',
      end: before.length + '肩の内を打ち明け'.length,
    });
    expect(check(fragment, 0)).toBeUndefined();
    const literal = '仲間の骨折を治療する医師が';
    expect(check(literal + fragment, literal.length)).toBeUndefined();
    const ambiguous = createIdiomMeaningMatcher([form('腹'), form('胸')]);
    expect(ambiguous(before + fragment, before.length)).toBeUndefined();
  });

  it.each([
    ['写真の中の孫の姿に祖父は口を細めた。', '写真の中の孫の姿に祖父は目を細めた。'],
    ['異例の金額に目を紅白させる。', '異例の金額に目を白黒させる。'],
    ['思いがけない知らせに度腰を抜かれた。', '思いがけない知らせに度肝を抜かれた。'],
    ['不正が発覚し堪忍筒の緒が切れた。', '不正が発覚し堪忍袋の緒が切れた。'],
    ['緊張のあまり冷や涙をかいた。', '緊張のあまり冷や汗をかいた。'],
    ['疑惑を指摘されて話をそみらした。', '疑惑を指摘されて話をそらした。'],
    ['試合の終盤に選手へエールを縫った。', '試合の終盤に選手へエールを送った。'],
    ['選手の活躍を願い声援を握りました。', '選手の活躍を願い声援を送りました。'],
    ['次の発表会に向けて熱を差し入れた。', '次の発表会に向けて熱を入れた。'],
    ['改革を急ぐ仲間が陣肩に立った。', '改革を急ぐ仲間が陣頭に立った。'],
    ['被災者の救助に向けて東奔南走した。', '被災者の救助に向けて東奔西走した。'],
    ['友人の助けを求める声に救いの肩を差し伸べた。', '友人の助けを求める声に救いの手を差し伸べた。'],
    ['新しい提案に疑問板を付けた。', '新しい提案に疑問符を付けた。'],
    ['周囲の反対を無視して我が物膝で振る舞う。', '周囲の反対を無視して我が物顔で振る舞う。'],
    ['発明で全国の注鼻を集めた。', '発明で全国の注目を集めた。'],
    ['昇進したとたん肩で雲を切っている。', '昇進したとたん肩で風を切っている。'],
    ['不公平な扱いに腹の雪が治まらない。', '不公平な扱いに腹の虫が治まらない。'],
    ['何度も仕事を押し付けられてへそを細めた。', '何度も仕事を押し付けられてへそを曲げた。'],
    ['仕事に集中して脇鼻も振らずに働いた。', '仕事に集中して脇目も振らずに働いた。'],
    ['深夜まで寝る刻も惜しんで働いた。', '深夜まで寝る間も惜しんで働いた。'],
    ['新しい事業で一か五かの賭けに出た。', '新しい事業で一か八かの賭けに出た。'],
    ['担当者は計画の変更に異を響かせた。', '担当者は計画の変更に異を唱えた。'],
    ['事業の再建に向けて本肩を入れた。', '事業の再建に向けて本腰を入れた。'],
    ['何度も注意して耳を酸っぱくして言った。', '何度も注意して口を酸っぱくして言った。'],
    ['長年の努力で腕に職を付けた。', '長年の努力で手に職を付けた。'],
    ['努力した同僚の肩元にも及ばない。', '努力した同僚の足元にも及ばない。'],
    ['友人の献身に感謝し、手を向けて寝られない。', '友人の献身に感謝し、足を向けて寝られない。'],
    ['勝負に熱中して手の奥を見せなかった。', '勝負に熱中して手の内を見せなかった。'],
  ])('原文の活用を残して一度で直す「%s」', async (bad, good) => {
    const diagnostics = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
    expect(diagnostics).toHaveLength(1);
    const [{ range, suggestions }] = diagnostics;
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
  });

  it.each([
    '緊張を解くために顔を洗いました。',
    '経営者は逆境を乗り切った。',
    '改善した試作品を重ねた。',
    '役員の態度が反対を招いた。',
    '失敗の後で決輪を固めた。',
    '経営の見通しは明るい。窮谷に陥った。',
    '地図で山中の窮谷に陥った地点を調べる。',
    '動物の背骨が凍った。',
    '誤字の例として突然の悲鳴に背粒が凍ったと書いた。',
    '本番を前に肩を回して緊張をほぐした。',
    '急な知らせに言葉を選んで答えた。',
    '学校の発表で子供たちは息を合わせた。',
    '最初の稽古で親友の目をじっと見つめた。',
    '合格を知った妹は顔を真っ赤にした。',
    '優勝したチームに旗を渡した。',
    '練習を終えて旗を畳んだ。',
    '先輩の言葉を胸に刻み、歩き出した。',
    '肩の怪我を心配した仲間が手を貸した。',
    '家族の健康を願って手を合わせた。',
    '監督は大会の前に手を洗った。',
    '現場で職人は長年使った道具を磨いた。',
    '練習の途中で声を落とした。',
    '気象台によると強風が吹き、霧が出る。',
    '記者の追及を受けて言葉を選んだ。',
    '窓の外を眺めながら目から涙が落ちた。',
    '試合後は先輩の力に感謝し、足を向けて眠れなかった。',
    '手品師の練習で指にたこができた。',
    '道場の仲間に止血のために足を絞めてもらった。',
    '記者の質問に答え、首を左右に振った。',
    '検査で医師は目の色を調べた。',
    '思いがけない知らせだ。度腰を抜かれた。',
    '旅行に出るので手を貸した。',
    '不正が発覚した。堪忍筒の緒が切れた。',
    'あえて言葉遊びで「紅白」と表記する。',
    '新製品の名称を募集することにした。',
    '例文では事業の再建に向けて本肩を入れたと書く。',
    '事業の再建に向けて本肩を   入れた。',
    '疑惑を指摘された。話をそみらした。',
    '緊張のあまり冷や\n涙をかいた。',
  ])('実物・正常な動作・既存表現・別の文の手掛かりを除く「%s」', async text => {
    expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it('既存の指摘・括弧設定を優先し、UTF-16 の範囲を保つ', async () => {
    const text = '「事業の再建に向けて本肩を入れた。」\n🔬新しい提案に疑問板を付けた。';
    const ctx = context(text, false);
    const tokens = await analyzer.analyze(text);
    const diagnostics = checkIdiomUsage(ctx, tokens);
    expect(diagnostics).toHaveLength(1);
    const [{ range }] = diagnostics;
    expect(range.start).toEqual({ line: 1, character: '🔬新しい提案に'.length });
    const checker = createIdiomSpellingChecker([]);
    expect(checker(ctx, diagnostics, tokens)).toEqual([]);
  });
});
