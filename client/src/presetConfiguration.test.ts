import { presetWorkspaceMiddleware } from './presetConfiguration';

const mockGetConfiguration = jest.fn();
jest.mock('vscode', () => ({
  Uri: { parse: (uri: string) => ({ uri }) },
  workspace: { getConfiguration: (...args: unknown[]) => mockGetConfiguration(...args) },
}), { virtual: true });

describe('文書別プリセットの設定同期', () => {
  const token = { isCancellationRequested: false, onCancellationRequested: jest.fn() };
  beforeEach(() => { mockGetConfiguration.mockReset(); });

  it('VS Code の既定値だけを省き、同じ値を明示した設定はスコープごとに保つ', async () => {
    const section = 'otakLsp.proofreading';
    const input = {
      preset: 'technical',
      spell: { enable: false, checkUppercase: false, checkAllCaps: false },
      termBase: { jouyouKanji: true },
    };
    const first = 'file:///first/guide.md';
    const second = 'file:///second/guide.md';
    mockGetConfiguration.mockImplementation((_section: string, scope: { uri: string }) => ({
      get: () => 'technical',
      inspect: (path: string) => ({
        defaultValue: false,
        workspaceFolderValue: path === 'proofreading.spell.enable' && scope.uri === first ? false : undefined,
        globalValue: path === 'proofreading.termBase.jouyouKanji' ? true : undefined,
      }),
    }));
    const result = await presetWorkspaceMiddleware.configuration({
      items: [
        { section: 'otakLsp', scopeUri: first },
        { section, scopeUri: first },
        { section, scopeUri: second },
      ],
    }, token, () => [{ proofreading: input }, input, input]);
    const kept = { preset: 'technical', spell: { enable: false, checkAllCaps: false }, termBase: { jouyouKanji: true } };
    expect(result).toEqual([{ proofreading: kept }, kept, { ...kept, spell: { checkAllCaps: false } }]);
    expect(input.spell.checkUppercase).toBe(false);
  });

  it('公文書の接続詞と高度設定も、変更されるキーだけを省く', async () => {
    mockGetConfiguration.mockReturnValue({
      get: () => 'official-notice',
      inspect: () => ({ defaultValue: false }),
    });
    const official = { enableBulletPunctuation: true, preferKanjiConjunctions: false };
    const result = await presetWorkspaceMiddleware.configuration({
      items: [{ section: 'otakLsp.official' }, { section: 'otakLsp' }, { section: 'unrelated' }],
    }, token, () => [official, { official }, official]);
    const kept = { enableBulletPunctuation: true };
    expect(result).toEqual([kept, { official: kept }, official]);
    mockGetConfiguration.mockReturnValue({
      get: () => 'creative',
      inspect: (path: string) => path === 'advanced.enableWeakExpression'
        ? { workspaceValue: true } : { defaultValue: true },
    });
    expect(await presetWorkspaceMiddleware.configuration({
      items: [{ section: 'otakLsp.advanced' }],
    }, token, () => [{ enablePronounMix: true, enableTermNotation: true, enableWeakExpression: true }]))
      .toEqual([{ enableTermNotation: true, enableWeakExpression: true }]);
  });

  it.each(['custom', 'video-default', 'technical'])('変更通知で %s の再取得方法を選ぶ', async preset => {
    mockGetConfiguration.mockReturnValue({ get: () => preset });
    const next = jest.fn().mockResolvedValue(undefined);
    await presetWorkspaceMiddleware.didChangeConfiguration(['otakLsp'], next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(preset === 'technical' ? undefined : ['otakLsp']);
  });
});
