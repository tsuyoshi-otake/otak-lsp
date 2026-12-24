/**
 * DiagnosticsPublisher Module
 * Feature: main-ts-refactoring
 * Requirements: 1.1, 1.2, 2.5, 4.5
 *
 * 診断結果のLSPクライアントへの送信を担当
 */

import { DiagnosticSeverity as LSPDiagnosticSeverity, Diagnostic as LSPDiagnostic } from 'vscode-languageserver/node';

/**
 * DiagnosticsPublisherインターフェース
 */
export interface DiagnosticsPublisher {
  /**
   * 診断結果を送信
   */
  publish(uri: string, diagnostics: LSPDiagnostic[]): void;

  /**
   * 診断結果をクリア
   */
  clear(uri: string): void;

  /** クライアントから戻った診断を照合する。同一文書で最後に公開した一式だけを返す。 */
  current?(uri: string): readonly LSPDiagnostic[];
  /** 変更前の診断を再利用しない。画面上の診断は再解析時に更新する。 */
  invalidate?(uri?: string): void;
}

/**
 * 診断重大度を変換
 */
export function convertSeverity(severity: number): LSPDiagnosticSeverity {
  switch (severity) {
    case 0:
      return LSPDiagnosticSeverity.Error;
    case 1:
      return LSPDiagnosticSeverity.Warning;
    case 2:
      return LSPDiagnosticSeverity.Information;
    case 3:
      return LSPDiagnosticSeverity.Hint;
    default:
      return LSPDiagnosticSeverity.Warning;
  }
}

/**
 * DiagnosticsPublisherを作成
 *
 * @param sendDiagnostics 診断情報送信関数（connection.sendDiagnostics）
 */
export function createDiagnosticsPublisher(
  sendDiagnostics: (params: { uri: string; diagnostics: LSPDiagnostic[] }) => void
): DiagnosticsPublisher {
  const published = new Map<string, readonly LSPDiagnostic[]>();
  return {
    publish(uri: string, diagnostics: LSPDiagnostic[]): void {
      published.delete(uri);
      sendDiagnostics({ uri, diagnostics });
      if (diagnostics.length > 0) published.set(uri, diagnostics);
    },

    clear(uri: string): void {
      published.delete(uri);
      sendDiagnostics({ uri, diagnostics: [] });
    },
    current: uri => published.get(uri) ?? [],
    invalidate(uri) {
      if (uri === undefined) published.clear();
      else published.delete(uri);
    },
  };
}
