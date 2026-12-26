import { technicalMeanings } from './technicalMeanings';
import { technicalKanaSpelling } from './technicalKanaSpelling';

describe('専門用語の検索に使う見出しと説明', () => {
  it('同じ分野で見出しと別名が衝突せず、説明が空にならない', () => {
    const seen = new Set<string>();
    for (const { term, domain, description, aliases } of technicalMeanings) {
      expect(description).toMatch(/^[^\s].+。$/u);
      expect(domain.trim()).not.toBe('');
      for (const name of [term, ...(aliases ?? [])]) {
        expect(name).toMatch(/^\S(?:.*\S)?$/u);
        expect(seen.has(domain + '/' + name)).toBe(false);
        seen.add(domain + '/' + name);
      }
    }
  });

  it('同名の機械部品と音声処理装置は分野を分け、役割の違いを記す', () => {
    const descriptions = technicalMeanings.filter(m => m.term === 'コンプレッサー');
    expect(descriptions.find(m => m.domain === '音声と映像')?.description).toContain('音量');
    expect(descriptions.find(m => m.domain === '流体と制御')?.description).toContain('圧力');
  });

  it.each([
    ['印刷と製本', '罫線加工', '筋押し', '折る'],
    ['形状測定', '平面度', '平面度', '平行'],
    ['電子部品', '水晶発振モジュール', '水晶発振器', 'クロック'],
    ['信号処理', 'ノッチフィルタ', 'ノッチフィルター', '周波数'],
    ['計測器', 'ジャイロセンサ', 'ジャイロスコープ', '角速度'],
    ['表計算とデータ処理', '混合参照', '複合参照', '固定']
  ])('別名と分野から語義が引ける %s %s', (domain, name, term, evidence) => {
    const entry = technicalMeanings.find(m => m.domain === domain && (m.term === name || m.aliases?.includes(name)));
    expect(entry?.term).toBe(term);
    expect(entry?.description).toContain(evidence);
  });
});

describe('分野語彙を使った片仮名の誤記', () => {
  it.each([
    ['ストレインゲージ', undefined],
    ['インタークーラー', undefined],
    ['ダンパー', undefined],
    ['レイヤー', undefined],
    ['トレッキング', undefined],
    ['トラッキング', undefined],
    ['トラッキグン', 'トラッキング'],
    ['サーモタスタット', 'サーモスタット'],
    ['ブレーキキャルパー', 'ブレーキキャリパー'],
    ['スーテタスバー', 'ステータスバー'],
    ['ルーティングテープル', 'ルーティングテーブル'],
    ['フライホーイル', 'フライホイール']
  ])('候補を確認する %s', (word, correction) => {
    expect(technicalKanaSpelling(word, 0, word)).toBe(correction);
  });
});
