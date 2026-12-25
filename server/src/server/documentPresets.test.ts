import { readFileSync } from 'node:fs';
import { DOCUMENT_PRESETS } from '../../../shared/src/proofreadingPresets';
import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../shared/src/advancedTypes';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { createConfigManager, resolveConfiguration } from './configManager';

describe('文書別校正プリセット', () => {
  const config = (preset: string) => resolveConfiguration({ proofreading: { preset } });

  it('VS Code から全用途を選べて、すべての項目が公開設定と整合する', () => {
    const properties = JSON.parse(readFileSync('package.json', 'utf8')).contributes.configuration.properties;
    const setting = properties['otakLsp.proofreading.preset'];
    expect(setting.default).toBe('custom');
    expect(setting.scope).toBe('resource');
    expect(setting.enum).toEqual(['video-default', 'custom', ...Object.keys(DOCUMENT_PRESETS)]);
    expect(setting.enumItemLabels).toHaveLength(setting.enum.length);
    expect(setting.enumDescriptions).toHaveLength(setting.enum.length);
    for (const [name, preset] of Object.entries(DOCUMENT_PRESETS)) {
      expect(config(name).proofreadingConfig.preset).toBe(name);
      for (const [section, values] of Object.entries(preset)) {
        for (const [key, value] of Object.entries(values)) {
          const entry = properties[`otakLsp.${section}.${key}`];
          expect(entry).toMatchObject({ type: typeof value, scope: 'resource' });
          if (entry.enum) expect(entry.enum).toContain(value);
        }
      }
    }
  });

  it('一般文章は誤字・同音語に注力し、業務メールは敬体と敬語を確認する', () => {
    expect(config('general').advancedConfig).toMatchObject({
      enableHomophone: true, enableKanjiOpening: false, proofreadingOldKanjiOnly: true,
      enableBulletPunctuation: false, proofreadingPreferPolite: false,
    });
    expect(config('business-email').advancedConfig).toMatchObject({
      enableHonorificError: true, proofreadingPreferPolite: true, longSentenceThreshold: 100,
    });
  });

  it('告示は漢字の接続詞と送り仮名、広報は敬体と読みやすさを優先する', () => {
    expect(config('official-notice').advancedConfig).toMatchObject({
      proofreadingOfficialPunctuation: true,
      preferKanjiConjunctions: true, proofreadingOkuriganaMode: 'public-text-honkoku',
      enableJouyouKanji: true, enableBulletPunctuation: true,
    });
    expect(config('public-relations').advancedConfig).toMatchObject({
      proofreadingOfficialPunctuation: true,
      preferKanjiConjunctions: false, proofreadingOkuriganaMode: 'public-text',
      proofreadingPreferPolite: true, longSentenceThreshold: 80, commaCountThreshold: 3,
    });
  });

  it('技術文書で英語検査を有効にしても、ほかの文書や既定値に影響しない', () => {
    const technical = config('technical');
    expect(technical.proofreadingConfig.categories.spell).toMatchObject({
      enable: true, checkUppercase: true, checkAllCaps: false,
    });
    expect(technical.advancedConfig).toMatchObject({ enableTermNotation: true, enableTableColumnMismatch: true });
    for (const name of ['custom', 'unknown', '__proto__', 'constructor']) {
      expect(config(name).proofreadingConfig.preset).toBe('custom');
      expect(config(name).proofreadingConfig.categories.spell.enable).toBe(false);
    }
  });

  it('創作は会話文への指摘を減らし、地の文の誤字と括弧の対応は確認する', () => {
    const creative = config('creative');
    expect(creative.advancedConfig).toMatchObject({
      enableStyleConsistency: false, enableLongSentence: false, enableAmbiguousTerm: false,
      enableMissingSubject: false, enableBracketQuoteMismatch: true,
    });
    const rules = new ProofreadingRulesManager(creative.proofreadingConfig);
    const typos = rules.checkText('「こんにちわ。」少しづつ進む。', []).filter(d => d.code === 'kana-usage');
    expect(typos).toHaveLength(1);
    expect(typos[0].suggestions).toContain('少しずつ');
  });

  it('明示値を優先し、無効な個別設定は用途の既定値を保つ', () => {
    const notice = resolveConfiguration({
      official: { preferKanjiConjunctions: false },
      proofreading: { preset: 'official-notice', termBase: { okuriganaMode: 'public-text' } },
    });
    expect(notice.advancedConfig).toMatchObject({
      preferKanjiConjunctions: false, proofreadingOkuriganaMode: 'public-text',
    });
    const guide = resolveConfiguration({ proofreading: {
      preset: 'public-relations',
      expression: { preferPolite: false },
      length: { sentence: 300, comma: -1 },
      'length.sentence': 105,
      dictionaries: { proofreading: ['custom.json'] },
    } });
    expect(guide.advancedConfig).toMatchObject({
      proofreadingPreferPolite: false, longSentenceThreshold: 105, commaCountThreshold: 3,
    });
    expect(guide.proofreadingConfig.dictionaries.proofreading).toEqual(['custom.json']);
  });

  it('設定の切替で前の用途の値が残らず、無関係な高度設定を保つ', () => {
    let advanced = structuredClone(DEFAULT_ADVANCED_RULES_CONFIG);
    const manager = createConfigManager(
      { getConfig: () => advanced, updateConfig: patch => { advanced = { ...advanced, ...patch }; } },
      new ProofreadingRulesManager(),
      { setWikipediaEnabled() {}, setGlossaryEnabled() {}, setEnabledGlossaries() {}, setEnabledGlossaryGroups() {} }
    );
    manager.applySettings({ advanced: { enableTermNotation: false }, proofreading: { preset: 'official-notice' } });
    expect(manager.getAdvancedConfig().preferKanjiConjunctions).toBe(true);
    manager.handleLspConfigChange({ proofreading: { preset: 'creative' } });
    expect(manager.getAdvancedConfig()).toMatchObject({ preferKanjiConjunctions: false, enableWeakExpression: false });
    manager.handleLspConfigChange({ proofreading: { preset: 'custom' } });
    expect(manager.getAdvancedConfig()).toMatchObject({
      enableWeakExpression: true, enableBulletPunctuation: true, enableTermNotation: false,
    });
  });
});
