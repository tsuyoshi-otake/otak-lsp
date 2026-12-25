/**
 * Glossary Description Tests
 * Feature: japanese-grammar-analyzer
 *
 * 用語図鑑の説明文は、ホバー品質に直結するため
 * 明らかに「適当」になりやすいテンプレ文言の混入を防ぐ。
 */

import { GLOSSARIES } from './glossaryData';

describe('用語図鑑の遅延読み込み', () => {
  it('設定と無効時の検索は辞書を読み込まず、最初の有効な検索で一度だけ初期化する', () => {
    const loadData = jest.fn(() => jest.requireActual<typeof import('./glossaryData')>('./glossaryData'));
    jest.doMock('./glossaryData', loadData);
    try {
      jest.isolateModules(() => {
        const api: typeof import('./glossary') = require('./glossary');
        expect(api.DEFAULT_ENABLED_GLOSSARIES).toEqual(GLOSSARIES.map(glossary => glossary.id));
        const rank = api.createGlossaryRank(api.DEFAULT_ENABLED_GLOSSARIES);
        expect(api.findGlossaryMatchWithRank('JavaScript', 1, new Map())).toBeNull();
        expect(loadData).not.toHaveBeenCalled();
        expect(api.findGlossaryMatchWithRank('JavaScript', 1, rank)?.hit.term).toBe('JavaScript');
        expect(api.findGlossaryMatchWithRank('otakLsp.showStatus', 3, rank)?.hit.id).toBe('otakLspSettings');
        expect(loadData).toHaveBeenCalledTimes(1);
      });
    } finally {
      jest.dontMock('./glossaryData');
    }
  });
});

describe('Glossary descriptions', () => {
  it('should not include legacy generic console placeholder text', () => {
    const forbidden = 'コンソール上のリソース名/設定項目として使われる';
    for (const glossary of GLOSSARIES) {
      for (const entry of glossary.entries) {
        expect(entry.description).not.toContain(forbidden);
      }
    }
  });
});

