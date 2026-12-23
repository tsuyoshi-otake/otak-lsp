/**
 * Grammar Checkerのユニットテスト
 * Feature: japanese-grammar-analyzer
 * 要件: 3.1, 3.2, 3.3, 3.4, 3.5
 */

import { GrammarChecker } from './checker';
import { Token } from '../../../shared/src/types';
import { MeCabAnalyzer } from '../mecab/analyzer';

describe('Grammar Checker', () => {
  let checker: GrammarChecker;

  beforeEach(() => {
    checker = new GrammarChecker();
  });

  /**
   * ヘルパー関数: トークンを作成
   */
  const createToken = (
    surface: string,
    pos: string,
    start: number,
    posDetail1: string = '*',
    baseForm: string = surface
  ): Token => {
    return new Token({
      surface,
      pos,
      posDetail1,
      posDetail2: '*',
      posDetail3: '*',
      conjugation: '*',
      conjugationForm: '*',
      baseForm,
      reading: surface,
      pronunciation: surface,
      start,
      end: start + surface.length
    });
  };

  describe('check', () => {
    it('should return empty array for empty token list', () => {
      const diagnostics = checker.check([]);
      expect(diagnostics).toHaveLength(0);
    });

    it('should return empty array for valid text', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('は', '助詞', 1, '係助詞'),
        createToken('学校', '名詞', 2),
        createToken('に', '助詞', 4, '格助詞'),
        createToken('行く', '動詞', 5)
      ];
      const diagnostics = checker.check(tokens);
      expect(diagnostics).toHaveLength(0);
    });
  });

  describe('Double particle detection (二重助詞)', () => {
    it('should detect "がが" pattern', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞'),
        createToken('行く', '動詞', 3)
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].code).toBe('double-particle');
      expect(diagnostics[0].message).toContain('がが');
    });

    it('should detect "をを" pattern', () => {
      const tokens = [
        createToken('本', '名詞', 0),
        createToken('を', '助詞', 1, '格助詞'),
        createToken('を', '助詞', 2, '格助詞'),
        createToken('読む', '動詞', 3)
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].code).toBe('double-particle');
    });

    it('should detect "にに" pattern', () => {
      const tokens = [
        createToken('学校', '名詞', 0),
        createToken('に', '助詞', 2, '格助詞'),
        createToken('に', '助詞', 3, '格助詞'),
        createToken('行く', '動詞', 4)
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].code).toBe('double-particle');
    });

    it('should not detect different consecutive particles', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('を', '助詞', 2, '格助詞'),
        createToken('行く', '動詞', 3)
      ];
      const diagnostics = checker.check(tokens);

      // 異なる助詞の連続は二重助詞ではない
      const doubleParticleErrors = diagnostics.filter(d => d.code === 'double-particle');
      expect(doubleParticleErrors).toHaveLength(0);
    });

    it('should provide suggestion for double particle', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞')
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics).toHaveLength(1);
      // メッセージに修正候補が含まれることを確認
      expect(diagnostics[0].message.length).toBeGreaterThan(0);
    });
  });

  describe('Particle sequence detection (助詞連続)', () => {
    it('should detect problematic particle sequence "がを"', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('を', '助詞', 2, '格助詞'),
        createToken('行く', '動詞', 3)
      ];
      const diagnostics = checker.check(tokens);

      const sequenceErrors = diagnostics.filter(d => d.code === 'particle-sequence');
      expect(sequenceErrors).toHaveLength(1);
    });

    it('should detect problematic particle sequence "をが"', () => {
      const tokens = [
        createToken('本', '名詞', 0),
        createToken('を', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞'),
        createToken('ある', '動詞', 3)
      ];
      const diagnostics = checker.check(tokens);

      const sequenceErrors = diagnostics.filter(d => d.code === 'particle-sequence');
      expect(sequenceErrors).toHaveLength(1);
    });

    it('should not flag valid particle combinations like "には"', () => {
      const tokens = [
        createToken('学校', '名詞', 0),
        createToken('に', '助詞', 2, '格助詞'),
        createToken('は', '助詞', 3, '係助詞'),
        createToken('行く', '動詞', 4)
      ];
      const diagnostics = checker.check(tokens);

      const sequenceErrors = diagnostics.filter(d => d.code === 'particle-sequence');
      expect(sequenceErrors).toHaveLength(0);
    });

    it('should not flag valid particle combinations like "では"', () => {
      const tokens = [
        createToken('ここ', '名詞', 0),
        createToken('で', '助詞', 2, '格助詞'),
        createToken('は', '助詞', 3, '係助詞'),
        createToken('ない', '形容詞', 4)
      ];
      const diagnostics = checker.check(tokens);

      const sequenceErrors = diagnostics.filter(d => d.code === 'particle-sequence');
      expect(sequenceErrors).toHaveLength(0);
    });
  });

  describe('Verb-particle mismatch detection (動詞-助詞不整合)', () => {
    it('should detect mismatch with intransitive verb and を', () => {
      const tokens = [
        createToken('学校', '名詞', 0),
        createToken('を', '助詞', 2, '格助詞'),
        createToken('行く', '動詞', 3)  // 「行く」は自動詞なので「を」とは合わない
      ];
      const diagnostics = checker.check(tokens);

      const mismatchErrors = diagnostics.filter(d => d.code === 'verb-particle-mismatch');
      expect(mismatchErrors).toHaveLength(1);
    });

    it('should not flag valid verb-particle combination', () => {
      const tokens = [
        createToken('本', '名詞', 0),
        createToken('を', '助詞', 1, '格助詞'),
        createToken('読む', '動詞', 2)  // 「読む」は他動詞なので「を」と合う
      ];
      const diagnostics = checker.check(tokens);

      const mismatchErrors = diagnostics.filter(d => d.code === 'verb-particle-mismatch');
      expect(mismatchErrors).toHaveLength(0);
    });

    it('should provide suggestion for verb-particle mismatch', () => {
      const tokens = [
        createToken('学校', '名詞', 0),
        createToken('を', '助詞', 2, '格助詞'),
        createToken('行く', '動詞', 3)
      ];
      const diagnostics = checker.check(tokens);

      const mismatchErrors = diagnostics.filter(d => d.code === 'verb-particle-mismatch');
      expect(mismatchErrors).toHaveLength(1);
      // メッセージに修正候補が含まれる
      expect(mismatchErrors[0].message.length).toBeGreaterThan(0);
    });

    it('「行っ」が「行う」と解析されても、直前の目的地を根拠に助詞を指摘する', () => {
      const tokens = [
        createToken('美術館', '名詞', 0),
        createToken('を', '助詞', 3, '格助詞'),
        createToken('行っ', '動詞', 4, '自立', '行う'),
        createToken('た', '助動詞', 6)
      ];
      expect(checker.check(tokens, '美術館を行った')).toMatchObject([{
        code: 'verb-particle-mismatch',
        range: { start: { line: 0, character: 3 }, end: { line: 0, character: 4 } },
        suggestions: ['に']
      }]);
      expect(checker.check(tokens.slice(0, -1), '美術館を行っ')).toEqual([]);
    });
  });

  describe('形態素解析された起点・経路・目的地', () => {
    const analyzer = new MeCabAnalyzer();

    it.each([
      '橋の補修は来月からを始めます。',
      '昨夜からを始めた。',
      '営業は正午からを開始します。',
      '点検は明日からを再開した。'
    ])('開始・再開の起点の直後に重ねた「を」の削除を提案する %s', async text => {
      const position = text.indexOf('からを') + 'から'.length;
      const diagnostics = checker.check(await analyzer.analyze(text), text);
      expect(diagnostics).toMatchObject([{
        code: 'particle-sequence',
        range: { start: { line: 0, character: position }, end: { line: 0, character: position + 1 } },
        suggestions: ['「を」を削除する']
      }]);
    });

    it.each([
      '出張の帰りに美術館を行った。',
      '図書館を行って資料を借りた。'
    ])('移動先の助詞に「に」を提案し、活用形は診断範囲に含めない %s', async text => {
      const position = text.indexOf('を行っ');
      const diagnostics = checker.check(await analyzer.analyze(text), text);
      expect(diagnostics).toMatchObject([{
        code: 'verb-particle-mismatch',
        range: { start: { line: 0, character: position }, end: { line: 0, character: position + 1 } },
        suggestions: ['に']
      }]);
    });

    it.each([
      '橋の補修は来月から始めます。',
      'ここからを起点とする。',
      '来月からを対象期間とする。',
      'ここからを始めとする。',
      'ここからを始める位置とする。',
      '明日からを開始日とする。',
      '山から海までを結ぶ。',
      '出張の帰りに美術館に行った。',
      '点検を行った。',
      '見学を行って資料を集めた。',
      '休憩中は庭を歩いたり、絵を描きます。',
      '休憩中は庭を歩いたり、絵を描いたりします。',
      '古い庭園を歩き、川沿いの遊歩道を走った。',
      '草原を走ってから、構内を歩いた。',
      '大通りを行って次の角を曲がる。'
    ])('起点の目的語化、通常の目的語、移動経路を許容する %s', async text => {
      expect(checker.check(await analyzer.analyze(text), text)).toEqual([]);
    });
  });

  describe('受け渡しの目的物と待ち合わせの場所', () => {
    const analyzer = new MeCabAnalyzer();

    it.each([
      ['保育士が園児に水筒が渡した。', 'が渡', 'を'],
      ['先輩が後輩に研究の資料が手渡しました。', 'が手渡', 'を'],
      ['係員が利用者に整理券が配らなかった。', 'が配', 'を'],
      ['配達員が事務所へ予備の鍵に届けた。', 'に届け', 'を'],
      ['担当者が取引先へ確認用の資料に送りました。', 'に送', 'を'],
      ['社員が上司に小包に手渡します。', 'に手渡', 'を'],
      ['昼休みに同僚と駅前の喫茶店を待ち合わせた。', 'を待ち合わせ', 'で'],
      ['取引先の担当者と中央広場を待ち合わせます。', 'を待ち合わせ', 'で'],
      ['改札口を待ち合わせしてから出発する。', 'を待ち合わせ', 'で']
    ])('文脈に合う助詞を提案し、活用を残す %s', async (text, target, suggestion) => {
      const position = text.indexOf(target);
      const diagnostics = checker.check(await analyzer.analyze(text), text);
      expect(diagnostics).toMatchObject([{
        code: 'verb-particle-mismatch',
        range: { start: { line: 0, character: position }, end: { line: 0, character: position + 1 } },
        suggestions: [suggestion]
      }]);

      const corrected = text.slice(0, position) + suggestion + text.slice(position + 1);
      expect(checker.check(await analyzer.analyze(corrected), corrected)).toEqual([]);
    });

    it.each([
      '児童に資料が届いた。',
      '係員が参加者に案内が送られたと伝えた。',
      '担任が児童に資料が渡せるか確認した。',
      '係員が利用者に「整理券が渡した」と記録した。',
      '配達員が事務所に届けた。',
      '配達員が予備の鍵を事務所に届けた。',
      '配達員が事務所へ担当者に届けた。',
      '配達員が本社へ郵便受けに届けた。',
      '配達員が事務所へ指定の日時に届ける。',
      '「駅前の喫茶店」を待ち合わせ場所に選んだ。',
      '駅前の喫茶店を待ち合わせ場所に選んだ。',
      '公園を待ち合わせる場所とする。',
      '待ち合わせのあと美術館に行った。',
      '駅前の喫茶店で同僚と待ち合わせた。',
      '喫茶店で同僚を待った。',
      '担当者を待ち合わせ相手に指定する。'
    ])('受身・可能・引用・移動先・相手に誤った助詞を提案しない %s', async text => {
      expect(checker.check(await analyzer.analyze(text), text)).toEqual([]);
    });

    it.each([
      ['係員が利用者に　　整理券が渡した。', 'を'],
      ['配達員が事務所へ　　予備の鍵に届けた。', 'を'],
      ['同僚と駅前の喫茶店　　を待ち合わせた。', 'で']
    ])('除外範囲を越えず、表示上隣接する書式境界では判定する %s', async (text, suggestion) => {
      const tokens = (await analyzer.analyze(text)).filter(token => token.surface.trim());
      expect(checker.check(tokens, text)).toEqual([]);

      const gap = text.indexOf('　　');
      expect(checker.check(tokens, text, undefined, new Map([[gap, gap + 2]]))).toMatchObject([{
        code: 'verb-particle-mismatch',
        suggestions: [suggestion]
      }]);
    });
  });

  describe('知らせる内容と連絡手段', () => {
    const analyzer = new MeCabAnalyzer();

    it.each([
      '受付の係員が明日の予定で知らせた。',
      '主催者が申し込みの締切で知らせます。',
      '事務局が抽選の結果で通知しました。',
      '担当者が会議の変更点で告知する。'
    ])('知らせる内容の「で」だけを指し「を」を提案する %s', async text => {
      const position = text.indexOf('で');
      const diagnostics = checker.check(await analyzer.analyze(text), text);
      expect(diagnostics).toMatchObject([{
        code: 'verb-particle-mismatch',
        range: { start: { line: 0, character: position }, end: { line: 0, character: position + 1 } },
        suggestions: ['を']
      }]);

      const corrected = text.slice(0, position) + 'を' + text.slice(position + 1);
      expect(checker.check(await analyzer.analyze(corrected), corrected)).toEqual([]);
    });

    it.each([
      '受付の係員が電話で知らせた。',
      '受付の係員が説明会で知らせた。',
      '受付の係員が日程を文書で知らせた。',
      '事務局が応募者にメールで通知した。',
      '担当者が掲示板で告知した。',
      '事務局が抽選の結果を当初の日程で通知した。',
      '担当者が別件の予定で知らせられなかった。'
    ])('通知手段・場所・日時の「で」を保ち、可能表現には提案しない %s', async text => {
      expect(checker.check(await analyzer.analyze(text), text)).toEqual([]);
    });

    it('通知する内容の名詞を除外範囲の後にある助詞につなげない', () => {
      const tokens = [
        createToken('予定', '名詞', 0),
        createToken('で', '助詞', 4, '格助詞'),
        createToken('知らせ', '動詞', 5, '自立', '知らせる'),
        createToken('た', '助動詞', 8)
      ];
      expect(checker.check(tokens, '予定　　で知らせた')).toEqual([]);
      expect(checker.check(tokens, '予定　　で知らせた', undefined, new Map([[2, 4]]))).toMatchObject([{
        code: 'verb-particle-mismatch',
        suggestions: ['を']
      }]);
    });
  });

  describe('Diagnostic format', () => {
    it('should include range information', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞')
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics[0].range).toBeDefined();
      expect(diagnostics[0].range.start).toBeDefined();
      expect(diagnostics[0].range.end).toBeDefined();
    });

    it('should include severity as warning', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞')
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics[0].severity).toBe(1); // Warning
    });

    it('should include source as otak-lsp', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞')
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics[0].source).toBe('otak-lsp');
    });
  });

  describe('Issue #25: 冗長な助動詞の診断コード', () => {
    it('で+です（助動詞+助動詞）は redundant-copula コードを報告する', () => {
      const tokens = [
        createToken('それ', '名詞', 0),
        createToken('で', '助動詞', 2),
        createToken('です', '助動詞', 3)
      ];
      const diagnostics = checker.check(tokens);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].code).toBe('redundant-copula');
      expect(diagnostics[0].suggestions).toEqual(['「で」を削除する']);
    });

    it('に+です（助詞+助動詞）も redundant-copula コードを報告する', () => {
      const tokens = [
        createToken('学校', '名詞', 0),
        createToken('に', '助詞', 2, '格助詞'),
        createToken('です', '助動詞', 3)
      ];
      const diagnostics = checker.check(tokens);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].code).toBe('redundant-copula');
    });
  });

  describe('Multiple errors', () => {
    it('should detect multiple errors in the same text', () => {
      const tokens = [
        createToken('私', '名詞', 0),
        createToken('が', '助詞', 1, '格助詞'),
        createToken('が', '助詞', 2, '格助詞'),
        createToken('学校', '名詞', 3),
        createToken('を', '助詞', 5, '格助詞'),
        createToken('行く', '動詞', 6)
      ];
      const diagnostics = checker.check(tokens);

      expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    });
  });
});
