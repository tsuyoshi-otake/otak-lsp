import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parentPort } from 'node:worker_threads';
import { NounModel } from './model';
import * as ort from 'onnxruntime-web/wasm';
import { scoreNouns } from './scoring';
import { NounTokenizer, NounReadings } from './tokenizer';
import type { NounModels, NounRequest, NounResponse, NounSuggestion } from './types';

// Node 向けの WASM 専用エントリを使用。ローダーも重みも固定された同梱ファイルのみを読む。
const tokenizer = new NounTokenizer(readFileSync(join(__dirname, 'nounVocabulary.bin')));
const lexicon = new NounReadings(readFileSync(join(__dirname, 'nounReadings.bin')));
const runtime = join(__dirname, 'ort-wasm-simd-threaded');
ort.env.logLevel = 'error';
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = {
  mjs: pathToFileURL(runtime + '.mjs').href,
  wasm: pathToFileURL(runtime + '.wasm').href,
};

let detector: NounModel | undefined;
let mlm: NounModel | undefined;
const models: NounModels = {
  detect: async ids => (detector ??= await NounModel.load('detector')).detect(ids),
  predict: async (ids, positions, forms) => (mlm ??= await NounModel.load('mlm')).predict(ids, positions, forms)
};

// 親は応答を受け取るまで次の要求を送らない。障害時は親がワーカーごと破棄する。
async function analyze({ id, sentences }: NounRequest): Promise<NounResponse> {
  const suggestions: NounSuggestion[] = [];
  for (const sentence of sentences) {
    suggestions.push(...await scoreNouns(sentence, tokenizer, lexicon, models));
  }
  return { id, suggestions };
}

parentPort!.on('message', (request: NounRequest) => {
  analyze(request).then(response => parentPort!.postMessage(response)).catch(() => {
    throw new Error('文脈による名詞の推論に失敗しました');
  });
});
