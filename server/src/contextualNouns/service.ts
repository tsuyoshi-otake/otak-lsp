import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { NounRequest, NounResponse, NounService, NounSuggestion } from './types';

const MAX_PENDING = 8;
const DEADLINE_MS = 8000;
const IDLE_MS = 30000;

interface Job {
  uri: string;
  request: NounRequest;
  promise: Promise<NounSuggestion[]>;
  resolve: (results: NounSuggestion[]) => void;
  timeout: NodeJS.Timeout;
}

/** 同時実行は1件。ワーカーの寿命と、応答・失敗・破棄時の要求の完了をここで管理する。 */
export function createNounService(warn: (message: string) => void): NounService {
  const pending = new Map<string, Job>();
  let worker: Worker | undefined;
  let running: Job | undefined;
  let idle: NodeJS.Timeout | undefined;
  let nextId = 0;
  let disposed = false;
  let retryAfter = 0;
  let failures = 0;

  function finish(job: Job, results: NounSuggestion[] = []) {
    clearTimeout(job.timeout);
    job.resolve(results);
  }

  function stop() {
    clearTimeout(idle);
    const old = worker;
    worker = undefined;
    if (running) finish(running);
    running = undefined;
    for (const job of pending.values()) finish(job);
    pending.clear();
    if (old) void old.terminate().catch(() => warn('名詞校正ワーカーの停止に失敗しました。'));
  }

  function fail(reason: string) {
    stop();
    // 自動再試行は行わない。障害が続く場合は次の要求を受け付ける間隔を延ばす。
    retryAfter = Date.now() + (30000 + Math.random() * 5000) * 2 ** Math.min(failures++, 4);
    warn('文脈による名詞校正を一時停止します（' + reason + '）。他の校正は継続します。');
  }

  function start() {
    const instance = new Worker(join(__dirname, 'contextualNounsWorker.js'), {
      stdout: true, stderr: true,
      // terminate() による停止時も、検出器が読み続ける辞書ファイルを閉じる。
      trackUnmanagedFds: true,
      // 大きな重みはヒープ外の固定長配列に置き、短命なオブジェクトの保持量を抑える。
      resourceLimits: { maxYoungGenerationSizeMb: 4, maxOldGenerationSizeMb: 64 }
    });
    // 標準出力は言語サーバーの通信に使われるため、実行環境の出力を混ぜない。
    instance.stdout.resume();
    instance.stderr.resume();
    instance.on('message', (reply: NounResponse) => {
      if (worker !== instance) return;
      if (!running || reply?.id !== running.request.id || !Array.isArray(reply.suggestions)) {
        fail('応答形式が不正');
        return;
      }
      failures = 0;
      finish(running, reply.suggestions);
      running = undefined;
      dispatch();
    });
    instance.on('error', () => { if (worker === instance) fail('起動または推論のエラー'); });
    instance.on('exit', () => { if (worker === instance) fail('予期しない終了'); });
    return instance;
  }

  function dispatch() {
    if (running) return;
    clearTimeout(idle);
    running = pending.values().next().value;
    if (!running) {
      idle = setTimeout(stop, IDLE_MS);
      idle.unref();
      return;
    }
    pending.delete(running.uri);
    try {
      worker ??= start();
      worker.postMessage(running.request);
    } catch {
      fail('ワーカーを利用できません');
    }
  }

  return {
    check(uri, sentences) {
      if (disposed || Date.now() < retryAfter || !sentences.length) return Promise.resolve([]);
      const previous = pending.get(uri);
      const active = running?.uri === uri ? running : undefined;
      const last = previous ?? active;
      if (last && JSON.stringify(last.request.sentences) === JSON.stringify(sentences)) return last.promise;
      // 実行中の古い要求は呼び出し元だけ先に解放し、返信を受け取るまで監視は続ける。
      if (active) active.resolve([]);
      if (previous) finish(previous);
      if (!previous && pending.size >= MAX_PENDING) return Promise.resolve([]);
      const request = { id: ++nextId, sentences };
      let resolve!: Job['resolve'];
      const promise = new Promise<NounSuggestion[]>(done => { resolve = done; });
      const timeout = setTimeout(() => {
        if (running?.request === request) fail('時間切れ');
        else if (pending.get(uri)?.request === request) {
          pending.delete(uri);
          resolve([]);
        }
      }, DEADLINE_MS);
      pending.set(uri, { uri, request, promise, resolve, timeout });
      dispatch();
      return promise;
    },
    dispose() {
      disposed = true;
      stop();
    }
  };
}
