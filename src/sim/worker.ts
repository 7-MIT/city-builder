/// <reference lib="webworker" />
import { Sim } from './sim';
import type { FromWorker, ToWorker } from './protocol';

let sim: Sim | null = null;
let speed = 1;
let acc = 0;
let last = performance.now();
let lastStats = 0;

const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);

function flush(): void {
  if (!sim) return;
  const patch = sim.flush();
  if (patch) post({ t: 'patch', tick: sim.tick, patch });
}

function sendStats(): void {
  if (sim) post({ t: 'stats', stats: sim.stats() });
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.t === 'init') {
    sim = new Sim(m.size, m.seed, m.mode);
    last = performance.now();
    post({ t: 'ready' });
    sendStats();
  } else if (m.t === 'action' && sim) {
    flush(); // keep ordering: anything already pending goes out first
    const r = sim.apply(m.a);
    if (r) post({ t: 'reject', r });
    flush();
    sendStats();
  } else if (m.t === 'inspect' && sim) {
    post({ t: 'info', info: sim.inspect(m.id) });
  } else if (m.t === 'speed') {
    speed = m.v;
    sendStats();
  }
};

setInterval(() => {
  if (!sim) return;
  const now = performance.now();
  const dt = now - last;
  last = now;
  if (speed > 0) {
    acc += (dt / 100) * speed;
    let n = 0;
    while (acc >= 1 && n < 12) {
      sim.step();
      acc -= 1;
      n++;
    }
    if (acc > 12) acc = 0;
  }
  flush();
  if (now - lastStats > 250) {
    lastStats = now;
    sendStats();
  }
}, 50);
