import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkIdiomUsage } from './idiomUsage';

const analyzer = new MeCabAnalyzer();
async function corrections(text: string, checkInBrackets = true): Promise<string[]> {
  const bracketDetector = new BracketRangeDetector();
  const diagnostics = checkIdiomUsage({
    text, checkInBrackets, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: character => ({ line: 0, character }),
  }, await analyzer.analyze(text));
  return diagnostics.flatMap(({ range, suggestions }) => (suggestions ?? []).map(suggestion =>
    text.slice(0, range.start.character) + suggestion + text.slice(range.end.character)));
}

describe('ことわざの語形と構成語', () => {
  it.each([
    ['母の口癖は「早起きは三文を徳」だった。', 'を徳', 'の徳'],
    ['祖父から『芸を身を助ける』と教わった。', '芸を', '芸は'],
    ['「背水を陣」とはどういう意味ですか。', '水を', '水の'],
    ['「類は友が呼ぶ」と言うからね。', '友が', '友を'],
    ['師の口癖は石の横にも三年だ。', '横', '上'],
    ['こんな日こそ急げば、回れで行こう。', '急げ', '急が'],
    ['サルも枝から落ちるという格言を学ぶ。', '枝', '木'],
    ['弘法大師にはふでのあやまりとは驚いた。', 'には', 'にも'],
    ['確認はいわば転んだ先のつえだ。', '転んだ', '転ばぬ'],
    ['ちりにも積もれば、山になると聞いた。', 'にも', 'も'],
    ['いぬも走ればぼうにあたると教わった。', '走れ', '歩け'],
    ['いつの間にか、帳頭が合わなくなった。', '帳頭', '帳尻'],
    ['帳腰合わせを急ぐ。', '帳腰', '帳尻'],
    ['雲をかすむような企画を練る。', 'かす', 'つか'],
    ['誰も懲りず喉先過ぎれば熱さを忘れる。', '喉先', '喉元'],
    ['ここで立つ背を失えば困る。', '立つ背', '立つ瀬'],
    ['根も枝もないデマを否定した。', '枝', '葉'],
    ['図星だったので耳が堅かった。', '堅', '痛'],
    ['自分も身につかされてしまった。', 'つか', 'つま'],
    ['お金に縫い目は付けずに選んだ。', '縫い目', '糸目'],
    ['帯に長し、襷に長しという品だ。', '長し、', '短し、'],
    ['やっと気づいたが後の祭日です。', '祭日', '祭り'],
    ['説教しても羊の耳に念仏だ。', '羊', '馬'],
    ['羊の耳に念仏で忠告が届かない。', '羊', '馬'],
    ['何度忠告しても馬の耳にバラードだった。', 'バラード', '念仏']
  ])('前後と活用を残して直す「%s」', async (body, wrong, right) => {
    const text = '📘、' + body;
    const expected = text.replace(wrong, right);
    expect(await corrections(text)).toContain(expected);
    expect(await corrections(expected)).toEqual([]);
  });

  it.each([
    '音楽劇の題名は「芸を身を助ける」である。',
    '「猫の小判」はどこにしまったのか。',
    '「類は友を呼ぶ」と笑い合った。',
    '友人の駄作を「絵に描いたような失敗」と呼んだ。',
    '急げば回れる場所が二つある。',
    '弘法には筆の誤りがあったのか。',
    '杖を拾い、転んだ先の杖も片づけた。',
    '転ばない先の杖として保険に入った。',
    '野生の猿も枝から落ちるという研究がある。',
    '散歩中に犬も走れば棒に当たることがある。',
    '帳簿を合わせてから帳面を閉じる。',
    '雲をはさむような風景を撮影した。',
    '根も幹もない植物の話をした。',
    '忠告しても耳が遠いので聞こえなかった。',
    '医師の指摘では耳の軟骨が硬い。',
    '針金に縫い目をつけない細工をした。',
    '連休の後の祭日だったと気づいた。',
    '供養のため僧侶は羊の耳に念仏を唱えた。',
    '図星だった。耳が硬い。'
  ])('別の表現や字義どおりの文を残す「%s」', async text => {
    expect(await corrections(text)).toEqual([]);
  });

  it('括弧内の除外とマスクされた区間を守る', async () => {
    expect(await corrections('「背水を陣」と書かれていた。', false)).toEqual([]);
    expect(await corrections('「芸を身を助ける』の由来は何ですか。')).toEqual([]);
    expect(await corrections('「急げば回れ」', false)).toEqual([]);
    expect(await corrections('急げば  回れ。')).toEqual([]);
  });
});
