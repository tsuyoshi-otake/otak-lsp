import { Uri, workspace } from 'vscode';
import type { ConfigurationMiddleware, DidChangeConfigurationMiddleware } from 'vscode-languageclient/node';
import { getDocumentPreset, isDocumentPreset } from '../../shared/src/proofreadingPresets';

function removeDefault(settings: unknown, path: string): void {
  if (!settings || typeof settings !== 'object') return;
  const record = settings as Record<string, unknown>;
  delete record[path];
  const dot = path.indexOf('.');
  if (dot > 0) removeDefault(record[path.slice(0, dot)], path.slice(dot + 1));
}

/** LSP の応答から、用途別の既定値と重なる VS Code の暗黙の既定値だけを取り除く。 */
export const presetWorkspaceMiddleware: Required<ConfigurationMiddleware & DidChangeConfigurationMiddleware> = {
  async configuration(params, token, next) {
    const result = await next(params, token);
    if (!Array.isArray(result)) return result;
    return result.map((value: unknown, i) => {
      const { section, scopeUri } = params.items[i];
      if (!section || !/^otakLsp(?:\.(?:proofreading|advanced|official))?$/.test(section)) return value;
      const config = workspace.getConfiguration('otakLsp', scopeUri ? Uri.parse(scopeUri) : undefined);
      const preset = getDocumentPreset(config.get('proofreading.preset'));
      if (!preset) return value;

      // 入れ子の otakLsp と個別セクションはサーバーでマージされる。両方で同じ判定を行う。
      const response = structuredClone(value);
      for (const [group, defaults] of Object.entries(preset)) {
        if (section !== 'otakLsp' && section !== `otakLsp.${group}`) continue;
        for (const key of Object.keys(defaults)) {
          const path = `${group}.${key}`;
          const source = config.inspect(path);
          if (!source || source.globalValue !== undefined || source.workspaceValue !== undefined ||
              source.workspaceFolderValue !== undefined || source.globalLanguageValue !== undefined ||
              source.workspaceLanguageValue !== undefined || source.workspaceFolderLanguageValue !== undefined) continue;
          removeDefault(response, section === 'otakLsp' ? path : key);
        }
      }
      return response;
    });
  },
  didChangeConfiguration(sections, next) {
    // 通常の変更通知には既定値が混ざる。用途別設定のときはサーバーから再取得する。
    const preset = workspace.getConfiguration('otakLsp').get('proofreading.preset');
    return next(isDocumentPreset(preset) ? undefined : sections);
  },
};
