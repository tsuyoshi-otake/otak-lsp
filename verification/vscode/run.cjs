// npm run compile 後に node verification/vscode/run.cjs <Code実行ファイル> [VSIX展開先のextensionディレクトリ]
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const executable = process.argv[2];
if (!executable || !fs.existsSync(executable)) throw new Error('VS Code実行ファイルを指定してください');
const extension = process.argv[3] ? path.resolve(process.argv[3]) : path.resolve(__dirname, '../..');
const temp = path.join(os.homedir(), 'tmp');
fs.mkdirSync(temp, { recursive: true });
const root = fs.mkdtempSync(path.join(temp, 'otak-lsp-editor-'));
const profile = path.join(root, 'profile');
const workspace = path.join(root, 'workspace');
const log = path.join(root, 'editor.log');
const result = path.join(root, 'result.json');

async function run() {
  fs.mkdirSync(path.join(profile, 'User'), { recursive: true });
  fs.mkdirSync(workspace);
  fs.writeFileSync(path.join(profile, 'User', 'settings.json'), JSON.stringify({
    'update.mode': 'none', 'extensions.autoUpdate': false, 'telemetry.telemetryLevel': 'off',
    'workbench.startupEditor': 'none', 'files.autoSave': 'off', 'otakLsp.hover.enableWikipedia': false
  }));
  for (const name of ['sample.txt', 'sample.md']) fs.writeFileSync(path.join(workspace, name), '');

  const env = { ...process.env, OTAK_EDITOR_DIR: root, TEMP: root, TMP: root, TMPDIR: root };
  delete env.NODE_PATH;
  delete env.ELECTRON_RUN_AS_NODE;
  const fd = fs.openSync(log, 'w');
  let timedOut = false;
  let code;
  try {
    code = await new Promise((resolve, reject) => {
      const child = cp.spawn(executable, [
        '--new-window', '--user-data-dir', profile, '--extensions-dir', path.join(root, 'extensions'),
        '--extensionDevelopmentPath=' + extension, '--extensionTestsPath=' + path.join(__dirname, 'edit.cjs'),
        '--skip-welcome', '--skip-release-notes', workspace
      ], { env, windowsHide: true, stdio: ['ignore', fd, fd] });
      const timeout = setTimeout(() => {
        timedOut = true;
        if (process.platform === 'win32') {
          cp.spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 15000 });
        } else {
          child.kill('SIGKILL');
        }
      }, 90000);
      child.on('error', error => { clearTimeout(timeout); reject(error); });
      child.on('close', status => { clearTimeout(timeout); resolve(status); });
    });
  } finally {
    fs.closeSync(fd);
  }
  const report = fs.existsSync(result) && JSON.parse(fs.readFileSync(result, 'utf8'));
  if (!report?.passed || code !== 0 || timedOut) {
    throw new Error(report?.error || fs.readFileSync(log, 'utf8').slice(-1800) || 'VS Codeの検証が完了しませんでした');
  }
  console.log(report);
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  if (path.dirname(root) !== temp || !path.basename(root).startsWith('otak-lsp-editor-') ||
      fs.realpathSync(root) !== path.join(fs.realpathSync(temp), path.basename(root))) {
    throw new Error('一時ディレクトリの範囲不一致');
  }
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
});
