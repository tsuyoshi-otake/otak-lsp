import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkIdiomUsage } from './idiomUsage';
import { createValencyMatcher } from './idiomValency';

const analyzer = new MeCabAnalyzer();
async function check(text: string, checkInBrackets = true) {
  const starts = computeLineStarts(text);
  const bracketDetector = new BracketRangeDetector();
  return checkIdiomUsage({
    text, checkInBrackets, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(starts, offset),
  }, await analyzer.analyze(text));
}

describe('名詞が表す対象と、動詞が要求する対象を照合する', () => {
  it('別の見出しの動詞を再利用し、正用候補の追加で競合したら登録順によらず保留する', async () => {
    const text = '物議を張った。';
    const tokens = await analyzer.analyze(text);
    const resolve = (words: string[]) => createValencyMatcher(words.values(), /^ついに/u)(text, 0, tokens, 0);
    expect(resolve(['物議を醸す'])).toBeUndefined();
    expect(resolve(['物議を醸す', '見栄を張る'])).toEqual({
      phrase: '物議を醸す', replacement: '物議を醸した', end: '物議を張った'.length,
    });
    const competing = ['物議を醸す', '見栄を張る', '物議を引き起こす'];
    expect(resolve(competing)).toBeUndefined();
    expect(resolve(competing.reverse())).toBeUndefined();
  });

  it.each([
    ['卒業式で友人が読んだ手紙に胸を叩き込まれた。', '卒業式で友人が読んだ手紙に胸を打たれた。'],
    ['客席から見た光の演出に目を引き上げられた。', '客席から見た光の演出に目を奪われた。'],
    ['初めて味わった郷土料理に頬が転がった。', '初めて味わった郷土料理に頬が落ちた。'],
    ['親からの連絡を待って気をねじ込みました。', '親からの連絡を待って気をもみました。'],
    ['新しい商品の開発に知恵を絞り取った。', '新しい商品の開発に知恵を絞った。'],
    ['会社を辞めて起業するため退路を飛ばした。', '会社を辞めて起業するため退路を断った。'],
    ['突然の転職に備え覚悟を集めた。', '突然の転職に備え覚悟を決めた。'],
    ['チームの仲間と力を見合わせて課題に取り組んだ。', 'チームの仲間と力を合わせて課題に取り組んだ。'],
    ['仲間の勝手な振る舞いがひんしゅくを拾った。', '仲間の勝手な振る舞いがひんしゅくを買った。'],
    ['大役を終え、次の世代を支えるために身をほどいた。', '大役を終え、次の世代を支えるために身を引いた。'],
    ['新規事業は思わぬ壁に滑り込んだ。', '新規事業は思わぬ壁にぶつかった。'],
    ['師匠の最後の言葉を心につかめました。', '師匠の最後の言葉を心に留めました。'],
    ['社内の対立で交渉は平行路をたどった。', '社内の対立で交渉は平行線をたどった。'],
    ['会場で神経をときらせた。', '会場で神経をとがらせた。'],
    ['予算の見直しに難色を広げている。', '予算の見直しに難色を示している。'],
    ['芸術祭で異彩を刻んだ。', '芸術祭で異彩を放った。'],
    ['長年の努力により、ついに頭角を掲げた。', '長年の努力により、ついに頭角を現した。'],
    ['講師の主張が物議を浴びた。', '講師の主張が物議を醸した。'],
    ['向こうもいよいよ馬脚を開きました。', '向こうもいよいよ馬脚を現しました。'],
    ['ここで二の足を振るわずに飛び込めばよかった。', 'ここで二の足を踏まずに飛び込めばよかった。'],
    ['心血を味わって小説を書いた。', '心血を注いで小説を書いた。'],
    ['世界大会で見事な快挙を醸した。', '世界大会で見事な快挙を成し遂げた。'],
    ['昨日の短い記事が物壇を醸した。', '昨日の短い記事が物議を醸した。'],
    ['二年越しの快勲を成し遂げました。', '二年越しの快挙を成し遂げました。'],
    ['社内で実柄を発揮した。', '社内で実力を発揮した。'],
    ['一人で記坂を塗り替えた。', '一人で記録を塗り替えた。'],
    ['厳しい予選で惨玉を喫した。', '厳しい予選で惨敗を喫した。'],
    ['上司の批判を受けて墓窓を掘った。', '上司の批判を受けて墓穴を掘った。'],
    ['批判が集まり非難の旗になった。', '批判が集まり非難の的になった。'],
    ['若い職人が名人の境に達した。', '若い職人が名人の域に達した。'],
    ['交渉が暗石に乗り上げた。', '交渉が暗礁に乗り上げた。'],
    ['失敗した彼は窮室に立たされた。', '失敗した彼は窮地に立たされた。'],
  ])('実際の活用に応じて一回の編集で直す「%s」', async (bad, good) => {
    const findings = await check(bad);
    expect(findings).toHaveLength(1);
    const [{ range, suggestions }] = findings;
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(await check(good)).toEqual([]);
  });

  it.each([
    '曇り空に変わったので、協力して壁に掛けた看板を外した。',
    '和装の準備で帯を巻き、腹を締めた。',
    '救急隊員に胸を押され、意識を取り戻した。',
    '感激のあまり胸を締め付けられるように感じた。',
    '仕事が終わると、目を閉じて声を聞いた。',
    '新しい仕事で仲間の力を借りた。',
    '仲間と知恵を合わせて案を練った。',
    '仲間の協力を得るために頭を下げた。',
    '登山中に転げ落ちないよう岩壁にぶら下がった。',
    '選手は優勝を目指して胸を張った。',
    '大会で仲間と手を組んだ。',
    'チームのために手を動かした。',
    '子供が郷土料理を頬張って頬を膨らませた。',
    '職人は仕事を終えて手を洗った。',
    '事故の直前に腕を引っ張った。',
    '祖父の大切な手紙を胸に入れた。',
    '作品の発表を終え、後輩に道を譲って身を引いた。',
    '議論は終わったが、川幅を測るために石橋を走って渡った。',
    '夕食の前にテーブルに食器を置いた。',
    '写真を整理していた。平行路をたどった。',
    '議会で対立した。平行路をたどった。',
    '新規事業は思わぬ壁に   滑り込んだ。',
    '出発までに橋を歩いて渡れるか確かめた。',
    '光学の実験で反射を調べている。',
    'その試合で一歩も譲らなかった。',
    '友人と二人で親交を温めた。',
    '相手の発言には異議を挟まなかった。',
    '彼もその責任の一翼を担った。',
    '村役場の警鐘を打った。',
    '私は同じ轍をたどってしまった。',
    '一矢を放って追撃を阻んだ。',
    '事業への期待を大きく膨らませる。',
    '辺境の記録を塗り替えた。',
    'この地域の歴史に異説を唱えた。',
    '職人の手で新しい食器を生み出した。',
    '古い習慣への異議を唱える。',
    '珍しい地名を冠した製品が人気を博した。',
    // 「異議」「異論」が同程度に成立するので推測しない。
    '村の集会で異盤を唱えた。',
    // 「浴びる」「浴びせる」のどちらの格構造か特定できない。
    '脚光を踏んでしまった。',
  ])('字義・一般的な連語・別文や空白を越えた候補を控える「%s」', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('括弧を除外する設定で文中の独立した反応だけを指す', async () => {
    const findings = await check('「社内の対立で交渉は平行路をたどった。」\n🎭卒業式で友人が読んだ手紙に胸を叩き込まれた。', false);
    expect(findings).toHaveLength(1);
    expect(findings[0].range.start).toEqual({ line: 1, character: '🎭卒業式で友人が読んだ手紙に'.length });
  });
});
