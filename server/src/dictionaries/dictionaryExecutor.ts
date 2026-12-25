import * as path from 'path';
import { clearTimeout as clearIdle, setTimeout as scheduleIdle } from 'node:timers';
import { ConcurrencyLimiter } from '../utils/concurrencyLimiter';
import { SPELL_WORD_PATTERN } from '../utils/regexPatterns';
import { WorkerPool } from '../workers/workerPool';
import type { DictionaryWorkerRequest, DictionaryWorkerResult } from '../workers/dictionaryWorker';
import type { SpellWorkerRequest, SpellWorkerResult } from '../workers/spellCheck';

// この境界の全インスタンスで実Workerを最大2つに制限する。
const limiter = new ConcurrencyLimiter(() => 2);
const MAX_PENDING = 8;
const MAX_DIAGNOSTICS = 1000;
type SpellPool = WorkerPool<SpellWorkerRequest, SpellWorkerResult>;
// 連続入力時のみ標準辞書を読み込んだWorkerをひとつ保持する。貸出中は参照を外す。
let idleSpell: { pool: SpellPool; script: string; timer: NodeJS.Timeout } | undefined;

function takeSpellWorker() {
  const ready = idleSpell;
  if (ready) {
    clearIdle(ready.timer);
    idleSpell = undefined;
  }
  return ready;
}

function parkSpellWorker(pool: SpellPool, script: string): void {
  const timer = scheduleIdle(() => {
    if (idleSpell?.pool !== pool) return;
    idleSpell = undefined;
    // 終了を待っている時間も実Worker数に算入する。
    void limiter.run(() => pool.shutdown()).catch(error => process.emitWarning(String(error)));
  }, 500);
  idleSpell = { pool, script, timer };
}

/** 辞書の正規表現を隔離し、失敗時に同期実行へフォールバックしない。 */
export class DictionaryExecutor {
  constructor(
    private readonly workerScript = path.join(__dirname, 'dictionaryWorker.js'),
    private readonly deadlineMs = 5000,
  ) {
    if (!Number.isFinite(deadlineMs) || deadlineMs <= 0 || deadlineMs > 2_147_483_647) {
      throw new Error('Invalid dictionary execution deadline');
    }
  }

  run(request: Omit<DictionaryWorkerRequest, 'maxDiagnostics'>): Promise<DictionaryWorkerResult> {
    return this.execute(async timeLeft => {
      // 外部辞書は要求ごとの使い捨てにし、スペル用の待機Workerと合わせて上限を守る。
      const idle = takeSpellWorker();
      if (idle) await idle.pool.shutdown();
      const pool = new WorkerPool<DictionaryWorkerRequest, DictionaryWorkerResult>({
        workerScript: this.workerScript, size: 1, requestTimeoutMs: timeLeft(),
      });
      try {
        return await pool.submit({ ...request, maxDiagnostics: MAX_DIAGNOSTICS });
      } finally {
        await pool.shutdown();
      }
    });
  }

  runSpell(request: Omit<SpellWorkerRequest, 'maxDiagnostics'>): Promise<SpellWorkerResult> {
    // 空の文書や日本語だけの文書では綴り・繰り返しのいずれも発生しない。
    if (request.text.search(SPELL_WORD_PATTERN) < 0) return Promise.resolve({ diagnostics: [], truncated: false });
    return this.execute(async timeLeft => {
      const idle = takeSpellWorker();
      const reusable = idle && idle.script === this.workerScript && !idle.pool.isClosed() &&
        idle.pool.liveWorkerCount() > 0 && request.words.length === 0 ? idle.pool : undefined;
      if (idle && !reusable) await idle.pool.shutdown();
      const pool = reusable ?? new WorkerPool<SpellWorkerRequest, SpellWorkerResult>({
        workerScript: this.workerScript, size: 1,
      });
      let complete = false;
      try {
        // 前の文書の残り時間は再利用せず、今回のキュー待ちを差し引いて渡す。
        const result = await pool.submit({ ...request, maxDiagnostics: MAX_DIAGNOSTICS }, timeLeft());
        complete = true;
        return result;
      } finally {
        // 追加語のある辞書、失敗・時間切れのWorkerは別の文書に引き継がない。
        if (complete && !idleSpell && request.words.length === 0 && !pool.isClosed()) {
          parkSpellWorker(pool, this.workerScript);
        } else {
          await pool.shutdown();
        }
      }
    });
  }

  private execute<TResult>(run: (timeLeft: () => number) => Promise<TResult>): Promise<TResult> {
    if (limiter.activeCount >= 2 && limiter.pendingCount >= MAX_PENDING) {
      return Promise.reject(new Error('Dictionary execution queue is full'));
    }
    const deadline = Date.now() + this.deadlineMs;
    const timeLeft = () => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('Dictionary execution timed out while queued');
      return remaining;
    };
    return new Promise((resolve, reject) => {
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        reject(new Error('Dictionary execution timed out while queued'));
      }, this.deadlineMs);
      void limiter.run(async () => {
        if (expired) return undefined;
        clearTimeout(timer);
        return run(timeLeft);
      }).then(result => {
        if (!expired && result !== undefined) resolve(result);
      }, error => {
        if (!expired) reject(error);
      }).finally(() => clearTimeout(timer));
    });
  }
}
