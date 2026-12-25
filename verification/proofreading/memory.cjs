// measure.cjs --memory 用。終了処理に入る前の直近の標本と、プロセス全体の最大値を記録する。
const { isMainThread } = require('node:worker_threads');
const { writeSync } = require('node:fs');
if (isMainThread) {
  let last;
  const sample = () => {
    const cpu = process.cpuUsage();
    last = {
      label: process.env.MEASURE_LABEL,
      peakMiB: process.resourceUsage().maxRSS / 1024,
      idleMiB: process.memoryUsage.rss() / 1048576,
      cpuSeconds: (cpu.user + cpu.system) / 1e6,
    };
  };
  const timer = setInterval(sample, 250);
  timer.unref();
  process.on('exit', code => {
    if (code === 0 && last) writeSync(2, JSON.stringify(last) + '\n');
  });
}
