// Đo tải server (bật bằng FE_METRICS=1): CPU, RAM, trễ event loop, thời gian mỗi tick.
import { monitorEventLoopDelay } from 'perf_hooks';
export const rooms = new Set<{ clients: { length: number } }>();
let n = 0, sum = 0, max = 0;
export const recordTick = (ms: number) => { n++; sum += ms; if (ms > max) max = ms; };

export function startReporter(everyMs = 5000) {
  const h = monitorEventLoopDelay({ resolution: 10 }); h.enable();
  let last = process.cpuUsage(), lastT = Date.now();
  setInterval(() => {
    const cpu = process.cpuUsage(last), now = Date.now(), wall = (now - lastT) * 1000;
    last = process.cpuUsage(); lastT = now;
    let clients = 0; rooms.forEach(r => clients += r.clients.length);
    console.log('METRICS ' + JSON.stringify({
      rooms: rooms.size, clients, cpuPct: +(((cpu.user + cpu.system) / wall) * 100).toFixed(1),
      rssMB: Math.round(process.memoryUsage().rss / 1048576),
      loopP50: +(h.percentile(50) / 1e6).toFixed(1), loopP99: +(h.percentile(99) / 1e6).toFixed(1), loopMax: +(h.max / 1e6).toFixed(1),
      tickAvgMs: n ? +(sum / n).toFixed(3) : 0, tickMaxMs: +max.toFixed(2), ticks: n,
    }));
    h.reset(); n = 0; sum = 0; max = 0;
  }, everyMs);
}
