import { DocumentCacheStore } from './documentCacheStore';

describe('解析キャッシュの更新（#9）', () => {
  const uri = 'file:///document.md';
  const store = new DocumentCacheStore();

  it('コードの削除後は、以前の除外範囲・コメント範囲・エンコード結果を残さない', () => {
    store.setAnalysisResult(uri, [], '`東京`',
      [{ start: 0, end: 4, type: 'inline-code', content: '`東京`', reason: 'コード' }], [0], [{ start: 2, end: 3 }]);
    store.setSemanticTokensCache(uri, { tokens: [], lineStarts: [0], semanticTokens: { data: [] } });
    store.setAnalysisResult(uri, [], '東京', [], [0]);
    expect(store.getEntry(uri)).toEqual({ tokens: [], text: '東京', excludedRanges: [], lineStarts: [0] });
    expect(store.getSemanticTokensCache(uri)).toBeUndefined();
  });

  it('空文書を有効な解析結果として保持し、削除時はキャッシュミスに戻す', () => {
    store.setAnalysisResult(uri, [], '', [], [0]);
    expect(store.getEntry(uri)?.text).toBe('');
    store.clear(uri);
    expect(store.getEntry(uri)).toBeUndefined();
  });
});
