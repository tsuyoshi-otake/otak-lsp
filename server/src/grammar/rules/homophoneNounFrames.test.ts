import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { HomophoneRule } from './homophoneRule';

describe('名詞の格関係と意味分野を使う同音語の候補', () => {
  const rule = new HomophoneRule();
  function check(documentText: string, tokens: Token[] = []) {
    return rule.check(tokens, { documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG });
  }

  it.each([
    ['新しい診療所の当直の意志が患者を診察した。', '意志', '医師'],
    ['日没前に港の定期連絡船の運行状況を確認する。', '運行', '運航'],
    ['災害対策条例を公布し、再入場証を公布する。', '再入場証を公布', '再入場証を交付'],
    ['追加の廃棄物処理規則を交付する。', '交付', '公布'],
    ['深夜に庁内の分電盤に以上が見つかった。', '以上', '異常'],
    ['研究棟の野外学習施設を一般に解放した。', '解放', '開放'],
    ['摘んだ茶葉の重さを計った。', '計った', '量った'],
    ['夏合宿で悲しい怪談を聞き、夜に聞いた階段が怖かった。', '階段', '怪談'],
    ['今夜は地域の合同合唱団の新作オペラを鑑賞する。演劇を干渉した。', '干渉', '鑑賞'],
    ['飼育中の蝶が羽化する課程を動画に残した。', '課程', '過程'],
    ['損失の保証の範囲を見直す。', '保証', '補償'],
    ['小型の冷却装置の補償期間を調べる。', '補償', '保証'],
    ['運営規則の別表で表決権の講師を認める。', '講師', '行使'],
    ['任意の項目だけ検索対称を絞り込む。', '対称', '対象'],
    ['プログラムを含む圧縮書庫を解答した。', '解答', '解凍'],
    ['黒豆の味噌には麦の工事を加えます。', '工事', '麹'],
    ['小学校の耐震回収計画を公表する。', '回収', '改修'],
    ['学芸会で読んだ階段を従妹に聞かせた。', '階段', '怪談'],
    ['気球がゆっくりと加工し始めた。', '加工', '下降'],
    ['山から吹く冷たい風邪が旗を揺らした。', '風邪', '風'],
    ['調剤室で投与した抗生物質に対する体制が生じた。', '体制', '耐性'],
    ['新型給水装置の制御回路の基盤に部品を実装する。', '基盤', '基板'],
    ['再構築後の在庫連携基板を統合した。', '基板', '基盤'],
    ['建物の避難経路を確報する。', '確報', '確保'],
    ['貸与期間が終了したら、交換用端末を変換する。', '変換', '返還'],
    ['炭鉱では鉱石を採択していた。', '採択', '採掘'],
    ['障害発生時の検出の制度を高める。', '制度', '精度'],
  ])('「%s」の対象だけを置き換え、正用には指摘しない', (documentText, before, after) => {
    const results = check(documentText);
    expect(results).toHaveLength(1);
    const item = results[0];
    expect(documentText.slice(0, item.range.start.character) + item.suggestions?.[0] +
      documentText.slice(item.range.end.character)).toBe(documentText.replace(before, after));
    expect(check(documentText.replace(before, after))).toEqual([]);
  });

  it('未登録の同音名詞は二つの独立した手がかりを要求し、人名や読みに矛盾する語は保護する', () => {
    const text = '🧪地域の演劇を勘照した。';
    const start = text.indexOf('勘照');
    function unknown(reading: string, posDetail1: string) {
      return new Token({
        surface: '勘照', baseForm: '勘照', pos: '名詞', reading, posDetail1, posDetail2: '*',
        posDetail3: '*', conjugation: '*', conjugationForm: '*', pronunciation: '*', start, end: start + 2
      });
    }
    expect(check(text, [unknown('かんしょう', 'サ変接続')])).toMatchObject([{
      range: { start: { character: start }, end: { character: start + 2 } },
      severity: DiagnosticSeverity.Information, suggestions: ['鑑賞']
    }]);
    expect(check(text, [unknown('カンショウ', '固有名詞')])).toEqual([]);
    expect(check(text, [unknown('ケンショウ', '一般')])).toEqual([]);
    expect(check(text.replace('演劇', '事情'), [unknown('カンショウ', '一般')])).toEqual([]);
  });

  it('新造した複合語でも交通手段を示す末尾語から判断する', () => {
    for (const prefix of ['アトラス', 'ケプラー', 'パルサー']) {
      for (const mode of ['巡回バス', '観光列車', '実験モノレール']) {
        const subject = prefix + mode;
        const documentText = '🚉' + subject + 'の運航予定を掲示する。';
        expect(check(documentText).flatMap(item => item.suggestions)).toEqual(['運行']);
        expect(check(documentText.replace('運航', '運行'))).toEqual([]);
      }
    }
  });

  it('登録した近音語の読みが辞書と異なる場合には候補を出さない', () => {
    const text = '児童が通う格好には校庭がある。';
    const start = text.indexOf('格好');
    const token = (reading: string) => new Token({
      surface: '格好', baseForm: '格好', pos: '名詞', reading, posDetail1: '一般', posDetail2: '*',
      posDetail3: '*', conjugation: '*', conjugationForm: '*', pronunciation: '*', start, end: start + 2
    });
    expect(check(text, [token('カッコウ')]).flatMap(item => item.suggestions)).toEqual(['学校']);
    expect(check(text, [token('コウコウ')])).toEqual([]);
  });

  it.each([
    '国際線の運航と直行バスの運行を取りやめる。',
    '検査結果に異常がなければ三日以上休む必要はない。',
    '「旅客機の運行」の表記は避ける。',
    '「交通規正」は誤記として挙げられている。',
    '「航空機の運行」という言葉の使用例を調べる。',
    '船を見てから、協会の運行予定を確認した。',
    '芸術を語る人の感性を尊重する。',
    '奈良の寺を撮影する。気球の模型を加工した。',
    '自治体の補助金を交付する条例を公布した。',
    '弟は毎日階段を走って上る。',
    '機械を開発する機会があった。',
    '薬剤に対する監視体制を見直した。',
    '高等教育の課程で発酵の過程を学ぶ。',
    '説明書の改訂に伴って設計図の構成を変えた。',
    '公園に向かう船。「運行」を辞典で引く。',
    '試験用の制御基板を交換し、通信基盤を強化した。',
    '農園で日本の葡萄の歴史を学ぶ。',
    '職員が風邪で学校を休み、強風で帽子が飛んだ。',
    '気球の外装をゆっくりと加工した。',
    '学生が学校に通う格好は制服に限らない。',
    '味噌工場の配管工事を発注した。',
    '地震で壊れた備品を回収した後、校舎の改修工事に着手した。',
    '自治体の給付金と個人の寄付金を分けて記帳する。',
    '寄付者から受け取った寄付金を振り込む。',
    '選考委員会は展示候補の鉱石を採択した。',
    '新薬の降圧効果を記録する。',
    '規則に反する行為の処分について審議した。',
    '物語の舞台にした階段が怖いので手すりを付けた。',
    '家庭用洗剤の製造過程で生じた廃棄物を測った。',
    '気圧が下がると、空模様も変わりやすい天気になる。',
    '研究所での実験の対照群と比較した。',
  ])('「%s」は併存する語や引用を保護する', documentText => {
    expect(check(documentText)).toEqual([]);
  });
});
