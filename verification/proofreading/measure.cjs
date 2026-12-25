// 1入力1文書。全文解析の完了と公開診断の一致を確認してから候補を取得する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createMessageConnection, StreamMessageReader, StreamMessageWriter } = require('vscode-jsonrpc/node');

function profile(key) {
  if (key.startsWith('T')) return 'technical';
  const index = Number(key.match(/^[PR](\d+)/)?.[1]);
  if (key.startsWith('P')) return index <= 400 ? 'official-notice' : 'public-relations';
  if (key.startsWith('R')) return index <= 150 ? 'official-notice' : 'public-relations';
  return 'general';
}

async function main() {
  // 比較用のビルドを測るときだけ第3引数でサーバーのパスを渡す。
  const [input, output, bundle = path.resolve(__dirname, '../../server/out/main.js')] = process.argv.slice(2);
  if (!input || !output) throw new Error('入力JSONと保存先JSONLを指定してください。');
  const contents = fs.readFileSync(input, 'utf8').replace(/^\uFEFF/, '').trim();
  const rows = input.endsWith('.jsonl')
    ? contents.split('\n').map(line => JSON.parse(line))
    : JSON.parse(contents);
  const queue = rows.flatMap(r => r.bad !== undefined
    ? [{key: r.id + 'b', text: r.bad}, {key: r.id + 'g', text: r.good}]
    : [{key: r.id ?? r.key, text: r.text}]);
  assert.equal(queue.length, new Set(queue.map(q => q.key)).size);
  const fd = fs.openSync(output, 'wx');
  const server = spawn(process.execPath, [path.resolve(bundle), '--stdio'],
    { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
  const exited = once(server, 'exit');
  const rpc = createMessageConnection(new StreamMessageReader(server.stdout), new StreamMessageWriter(server.stdin));
  const published = new Map();
  const scoped = new Set();
  rpc.onRequest('workspace/configuration', ({ items }) => items.map(({ section, scopeUri }) => {
    if (scopeUri) scoped.add(scopeUri);
    const key = scopeUri?.split('/').pop().split('.')[0] ?? '';
    const settings = { proofreading: { preset: profile(key) }, hover: { enableWikipedia: false } };
    return section === 'otakLsp' ? settings : settings[section.split('.')[1]] ?? {};
  }));
  rpc.onRequest('workspace/semanticTokens/refresh', () => null);
  rpc.onNotification('textDocument/publishDiagnostics', ({uri, diagnostics}) => {
    if (scoped.has(uri)) published.set(uri, diagnostics);
  });
  rpc.onNotification('window/logMessage', () => {});
  rpc.listen();
  let finished = false;
  async function request(name, params) {
    let timeout;
    try {
      return await Promise.race([rpc.sendRequest(name, params), new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(name + ' timeout')), 45000);
      })]);
    } finally { clearTimeout(timeout); }
  }
  try {
    await request('initialize', {processId: process.pid, rootUri: null, capabilities: {workspace: {configuration: true}}});
    await rpc.sendNotification('initialized', {});
    let counter = 0;
    for (const row of [{key: 'warmup', text: '辞書を読み込みます。'}, ...queue]) {
      const { key, text } = row;
      assert.match(key, /^[A-Za-z0-9_-]+$/);
      assert.ok(text && !/[\r\n]/.test(text));
      const uri = 'file:///comparison/' + key + '.txt';
      await rpc.sendNotification('textDocument/didOpen', {textDocument: {uri, text, version: 1, languageId: 'plaintext'}});
      const start = performance.now();
      const result = await request('otakLsp/analyzeDocument', {uri});
      const ms = performance.now() - start;
      assert.equal(result.status, 'completed', key + ' ' + JSON.stringify(result));
      assert.ok(scoped.has(uri), key);
      const diagnostics = published.get(uri);
      assert.ok(diagnostics && diagnostics.length === result.diagnostics, key);
      const actions = diagnostics.length ? await request('textDocument/codeAction', {
        textDocument: {uri}, range: {start: {line: 0, character: 0}, end: {line: 0, character: text.length}},
        context: {diagnostics}
      }) : [];
      const hits = diagnostics.map(diag => {
        const { start, end } = diag.range;
        assert.equal(start.line + end.line, 0);
        assert.ok(start.character >= 0 && end.character >= start.character && end.character <= text.length);
        assert.equal(diag.data?.documentVersion, 1, key + ' ' + diag.code);
        const selected = actions.filter(a => {
          const ref = a.diagnostics?.[0];
          return ref?.code === diag.code && ref.message === diag.message &&
            ref.range.start.character === start.character && ref.range.end.character === end.character;
        });
        const suggestions = selected.filter(a => a.command?.command === 'otakLsp.showSuggestion')
          .map(a => a.command.arguments[0]);
        const expected = (diag.data?.suggestions ?? []).filter(s => typeof s === 'string' && s).slice(0, 3);
        assert.deepEqual(suggestions, expected, key + ' ' + diag.code);
        const fixes = selected.filter(a => a.edit && a.title.startsWith('修正を適用')).map(a => {
          const change = a.edit.documentChanges[0];
          assert.deepEqual(change.textDocument, {uri, version: 1});
          assert.equal(change.edits.length, 1);
          assert.deepEqual(change.edits[0].range, diag.range);
          return change.edits[0].newText;
        });
        return {code: diag.code, level: diag.severity, a: start.character, b: end.character,
          w: text.slice(start.character, end.character), message: diag.message, suggestions, fixes};
      });
      if (key !== 'warmup') {
        fs.writeSync(fd, JSON.stringify({key, text, preset: profile(key), ms, hits}) + '\n');
        if (++counter % 500 === 0) console.log(counter);
      }
      await rpc.sendNotification('textDocument/didClose', {textDocument: {uri}});
      scoped.delete(uri);
      published.delete(uri);
    }
    await request('shutdown', null);
    await rpc.sendNotification('exit');
    finished = true;
  } finally {
    fs.closeSync(fd);
    if (!finished) server.kill();
    const timer = setTimeout(() => server.kill(), 8000);
    const [code] = await exited.finally(() => { clearTimeout(timer); rpc.dispose(); });
    if (finished) assert.equal(code, 0);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
