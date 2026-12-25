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
