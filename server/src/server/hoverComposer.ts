/**
 * Hover レスポンスの組み立て
 *
 * 形態素ホバー情報 + 用語図鑑 + 文複雑度メトリクスを合成する。
 */

import { Hover, TextDocumentPositionParams, TextDocuments } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { HoverProvider, HoverOptions } from '../hover/provider';
import { SentenceParser } from '../grammar/sentenceParser';
import { SentenceComplexityRule } from '../grammar/rules/sentenceComplexityRule';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { AdvancedRulesConfig } from '../../../shared/src/advancedTypes';
import { Configuration, SupportedLanguage, Token } from '../../../shared/src/types';
import { DocumentCacheEntry, DocumentCacheStore } from './documentCacheStore';
import { hasMinLength } from '../utils/stringUtils';
import { isNotEmpty } from '../utils/arrayUtils';
import { anyRangeContainsPoint, buildMaskedTextByKeepRanges, buildMaskedTextByMaskRanges, normalizeRanges, Range } from '../utils/rangeSweep';
import { markdownAnalysisExclusions } from '../parser/markdownFilter/codeRanges';

export interface HoverComposerDeps {
  documents: TextDocuments<TextDocument>;
  cacheStore: DocumentCacheStore;
  hoverProvider: HoverProvider;
  sentenceComplexityRule: SentenceComplexityRule;
  advancedRulesManager?: AdvancedRulesManager;
  getAdvancedConfig: () => AdvancedRulesConfig;
  /** 解析設定を取得する。指定時は OFF/対象外言語/解析範囲外のホバーを抑止する。 */
  getConfig?: (uri: string) => Configuration;
  hoverOptions?: HoverOptions;
}

interface HoverSource {
  text: string;
  ranges: readonly Range[];
  tables: boolean;
  codeBlocks: boolean;
}

// 用語の抽出はカーソル前後も読む。除外したURLやコメント外の文字が検索語に
// 入らないよう、同じ解析結果に対する初回ホバーでのみ位置を保った本文を作る。
const hoverSources = new WeakMap<DocumentCacheEntry, HoverSource>();

function getHoverSource(entry: DocumentCacheEntry, config?: Configuration): HoverSource {
  const tables = config?.excludeTableDelimiters !== false || config?.markdown?.analyzeTables === true;
  const codeBlocks = config?.markdown?.analyzeCodeBlocks === true;
  const cached = hoverSources.get(entry);
  if (cached && cached.tables === tables && cached.codeBlocks === codeBlocks) return cached;

  const ranges = normalizeRanges(entry.includedRanges ??
    markdownAnalysisExclusions(entry.excludedRanges, tables, codeBlocks));
  const text = entry.includedRanges
    ? buildMaskedTextByKeepRanges(entry.text, ranges)
    : buildMaskedTextByMaskRanges(entry.text, ranges);
  const source = { text, ranges, tables, codeBlocks };
  hoverSources.set(entry, source);
  return source;
}

function classifyComplexityLevel(score: number): string {
  if (score <= 25) return '低';
  if (score <= 50) return '中';
  if (score <= 75) return '高';
  return '非常に高';
}

function buildComplexityInfo(
  documentText: string,
  tokens: Token[],
  offset: number,
  sentenceComplexityRule: SentenceComplexityRule,
  advancedConfig: AdvancedRulesConfig
): string {
  const sentences = SentenceParser.parseSentences(documentText, tokens);
  const currentSentence = sentences.find((s) => offset >= s.start && offset < s.end);
  if (!currentSentence || !hasMinLength(currentSentence.text, 10)) {
    return '';
  }

  const metrics = sentenceComplexityRule.calculateMetrics(currentSentence, advancedConfig);
  const level = classifyComplexityLevel(metrics.score);

  const details: string[] = [
    `文字数: ${metrics.characterCount}`,
    `読点: ${metrics.commaCount}`,
  ];
  if (metrics.clauseDepth > 0) {
    details.push(`節深度: ${metrics.clauseDepth}`);
  }
  if (metrics.maxNoChainLength > 1) {
    details.push(`の連続: ${metrics.maxNoChainLength}`);
  }
  if (metrics.maxNounChainLength > 2) {
    details.push(`名詞連続: ${metrics.maxNounChainLength}`);
  }

  return `\n\n---\n\n**文複雑度**: ${metrics.score}/100（${level}）\n\n${details.join(' | ')}`;
}

export async function composeHoverResponse(
  params: TextDocumentPositionParams,
  deps: HoverComposerDeps
): Promise<Hover | null> {
  const uri = params.textDocument.uri;
  const document = deps.documents.get(uri);

  if (!document) {
    return null;
  }

  // Issue #14: OFF/対象外言語/解析範囲外の位置ではホバーを出さない。
  // 拒否対象はここで早期 return するため、HoverProvider/Wikipedia への問い合わせは発生しない。
  const config = deps.getConfig?.(uri);
  if (config) {
    if (!config.enableGrammarCheck && !config.enableSemanticHighlight) {
      return null;
    }
    if (!config.targetLanguages.includes(document.languageId as SupportedLanguage)) {
      return null;
    }
  }

  // スキップ時にも空トークンのキャッシュは作成される。存在確認だけでは
  // 未解析文書のフォールバック検索を防げないため、トークンと本文を照合する。
  const entry = deps.cacheStore.getEntry(uri);
  if (!entry || entry.tokens.length === 0 || entry.text !== document.getText()) {
    return null;
  }
  const offset = document.offsetAt(params.position);
  const { text: documentText, ranges } = getHoverSource(entry, config);
  const inside = anyRangeContainsPoint(ranges, offset);
  if (entry.includedRanges ? !inside : inside) {
    return null;
  }

  const version = document.version;
  const { tokens } = entry;
  const hoverResult = await deps.hoverProvider.provideHover(tokens, offset, documentText, deps.hoverOptions);
  // 同じ URI、同じ版で開き直す場合もある。旧本文の範囲を新しい文書へ変換しない。
  if (deps.documents.get(uri) !== document || document.version !== version || deps.cacheStore.getEntry(uri) !== entry) {
    return null;
  }

  let complexityInfo = '';
  if (isNotEmpty(tokens) && documentText && deps.advancedRulesManager) {
    complexityInfo = buildComplexityInfo(
      documentText,
      tokens,
      offset,
      deps.sentenceComplexityRule,
      deps.getAdvancedConfig()
    );
  }

  if (!hoverResult && !complexityInfo) {
    return null;
  }

  const contents = (hoverResult?.contents ?? '') + complexityInfo;

  let range = hoverResult?.range;
  if (!range && isNotEmpty(tokens)) {
    const token = tokens.find((t) => offset >= t.start && offset < t.end);
    if (token) {
      range = { start: token.start, end: token.end };
    }
  }

  if (!range) {
    return null;
  }

  return {
    contents: {
      kind: 'markdown',
      value: contents,
    },
    range: {
      start: document.positionAt(range.start),
      end: document.positionAt(range.end),
    },
  };
}
