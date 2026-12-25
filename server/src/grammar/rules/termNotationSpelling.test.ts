import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { TermNotationRule } from './termNotationRule';

const rule = new TermNotationRule();
const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableWebTechDictionary: true };

describe('技術用語辞書の近似表記', () => {
  it.each([
    ['Power Shell', 'PowerShell'],
    ['visual Studio CODE', 'Visual Studio Code'],
    ['gitHubPages', 'GitHub Pages'],
    ['CloudFlare', 'Cloudflare'],
    ['OpenShfit', 'OpenShift'],
    ['コンスラトクタ', 'コンストラクタ'],
    ['インポーート', 'インポート'],
    ['エンコーデイング', 'エンコーディング'],
    ['スクリーショット', 'スクリーンショット'],
    ['ニューラルネトワーク', 'ニューラルネットワーク'],
  ])('新しい資料の「%s」に単独候補を示す', (incorrect, correct) => {
    const prefix = '😀試行段階の';
    const text = prefix + incorrect + 'を検討中。';
    expect(rule.detectIncorrectNotation(text, config)).toEqual([{ incorrect, correct, index: prefix.length }]);
  });

  it('長音の異表記、一般語、複合語の一部分、パス、正しい製品名を除く', () => {
    const text = 'サーバ、サーバー、ウインドウ、ウィンドウ、メモリー、パラメタ、コンテスト、' +
      'クラウドネイティブ、サンプルコンスラトクタ、/tmp/OpenShfit/、GitHub Pages、Visual Studio Code。';
    expect(rule.detectIncorrectNotation(text, config)).toEqual([]);
  });

  it('他分野の正式名称を別の候補に変えず、その辞書が無効な場合の表記も維持する', () => {
    const text = 'OpenAIの説明ではOpenAPIの仕様を参照する。';
    for (const enableGenerativeAIDictionary of [false, true]) {
      expect(rule.detectIncorrectNotation(text, { ...config, enableGenerativeAIDictionary })).toEqual([]);
    }
    expect(rule.detectIncorrectNotation('openai', { ...config, enableGenerativeAIDictionary: false })).toEqual([]);
  });

  it('有効な辞書とコード除外を尊重し、カタカナの範囲をUTF-16で返す', () => {
    const documentText = '😀`インポーート`とインポーートの比較。';
    const diags = rule.check([], { documentText, sentences: [], config });
    expect(diags.map(d => d.range.start.character)).toEqual([documentText.lastIndexOf('インポーート')]);
    expect(rule.detectIncorrectNotation(documentText, { ...config, enableWebTechDictionary: false })).toEqual([]);
  });
});
