/** 文頭は文書の絶対位置、名詞の範囲は文頭からの相対位置。いずれも UTF-16。 */
export interface NounSentence {
  start: number;
  text: string;
  nouns: { a: number; b: number; reading: string }[];
}

export interface NounSuggestion {
  a: number;
  b: number;
  suggestions: string[];
}

export interface NounModels {
  detect(ids: number[]): Promise<Float32Array>;
  /** 位置ごとに全語彙の得点を返す。表記列を指定した場合は各表記のその位置の得点だけを同じ順で返す。 */
  predict(ids: number[], positions: number[], forms?: number[][]): Promise<Float32Array>;
}

export interface NounService {
  check(uri: string, sentences: readonly NounSentence[]): Promise<NounSuggestion[]>;
  dispose(): void;
}

export interface NounRequest {
  id: number;
  sentences: readonly NounSentence[];
}

export interface NounResponse {
  id: number;
  suggestions: NounSuggestion[];
}
