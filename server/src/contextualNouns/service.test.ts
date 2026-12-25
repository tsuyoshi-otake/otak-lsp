import { EventEmitter } from 'node:events';
import { Worker } from 'node:worker_threads';
import { createNounService } from './service';
import type { NounRequest, NounService } from './types';

jest.mock('node:worker_threads', () => ({ Worker: jest.fn() }));

class FakeWorker extends EventEmitter {
  stdout = { resume: jest.fn() };
  stderr = { resume: jest.fn() };
  postMessage = jest.fn<void, [NounRequest]>();
  terminate = jest.fn(async () => 0);
  reply(index = 0) {
    this.emit('message', { id: this.postMessage.mock.calls[index][0].id, suggestions });
  }
}

const input = [{ start: 0, text: '作品を鑑賞。', nouns: [{ a: 3, b: 5, reading: 'カンショウ' }] }];
const suggestions = [{ a: 3, b: 5, suggestions: ['観賞'] }];
const warn = jest.fn();
let service: NounService;
let worker: FakeWorker;

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
  worker = new FakeWorker();
  (Worker as unknown as jest.Mock).mockImplementation(() => worker);
  service = createNounService(warn);
});

afterEach(() => {
  service.dispose();
  expect(jest.getTimerCount()).toBe(0);
  jest.useRealTimers();
});

test('必要時だけ起動し、同じ文書の同一内容を共有して、待機後に停止する', async () => {
  expect(await service.check('a', [])).toEqual([]);
  expect(Worker).not.toHaveBeenCalled();
  const result = service.check('a', input);
  expect(Worker).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ trackUnmanagedFds: true }));
  expect(service.check('a', [...input])).toBe(result);
  const other = service.check('b', input);
  expect(worker.postMessage).toHaveBeenCalledTimes(1);
  expect(worker.postMessage.mock.calls[0][0]).toEqual({ id: 1, sentences: input });
  worker.reply();
  expect(await result).toEqual(suggestions);
  worker.reply(1);
  expect(await other).toEqual(suggestions);
  jest.advanceTimersByTime(29999);
  expect(worker.terminate).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

test('実行中の旧版と待っている中間版を破棄し、最新版だけに応答する', async () => {
  const old = service.check('a', input);
  const middle = service.check('a', [{ ...input[0], start: 1 }]);
  const last = service.check('a', [{ ...input[0], start: 2 }]);
  expect(await Promise.all([old, middle])).toEqual([[], []]);
  worker.reply();
  expect(worker.postMessage.mock.calls[1][0].sentences[0].start).toEqual(2);
  worker.reply(1);
  expect(await last).toEqual(suggestions);
});

test('待ち件数には上限を設け、終了後は起動せず、二重終了しない', async () => {
  const requests = Array.from({ length: 9 }, (_, i) => service.check(String(i), input));
  expect(await service.check('over', input)).toEqual([]);
  service.dispose();
  service.dispose();
  expect(await Promise.all(requests)).toEqual(requests.map(() => []));
  expect(await service.check('other', input)).toEqual([]);
  expect(worker.terminate).toHaveBeenCalledTimes(1);
  expect(Worker).toHaveBeenCalledTimes(1);
});

test.each(['error', 'exit', 'message', 'deadline'])('障害 %s で全要求を終了し、休止後の新規要求で復帰する', async event => {
  const old = worker;
  const requests = [service.check('a', input), service.check('b', input)];
  if (event === 'deadline') jest.advanceTimersByTime(8000);
  else old.emit(event, null);
  old.emit('exit', 1);
  expect(await Promise.all(requests)).toEqual([[], []]);
  expect(await service.check('a', input)).toEqual([]);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(old.terminate).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(35000);
  expect(Worker).toHaveBeenCalledTimes(1);
  worker = new FakeWorker();
  const retry = service.check('a', input);
  old.reply();
  old.emit('exit', 1);
  worker.reply();
  expect(await retry).toEqual(suggestions);
});

test.each(['起動', '送信'])('%s の同期例外では原稿を記録せず空配列を返す', async stage => {
  const fail = () => { throw new Error(input[0].text); };
  if (stage === '起動') (Worker as unknown as jest.Mock).mockImplementationOnce(fail);
  else worker.postMessage.mockImplementationOnce(fail);
  expect(await service.check('a', input)).toEqual([]);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(warn.mock.calls)).not.toContain(input[0].text);
});
