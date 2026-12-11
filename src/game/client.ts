import { RoadType, World } from '../core/world';
import type { Action, FromWorker, Patch, Stats, ToWorker } from '../sim/protocol';
import { TICKS_PER_DAY } from '../sim/protocol';

/** Main-thread side of the simulation: owns the Worker and keeps a read-only mirror of the world. */
export class SimClient {
  readonly world: World;
  stats: Stats = { tick: 0, pop: 0, jobs: 0, housingCap: 0, demand: [0, 0, 0, 0], buildings: 0, constructing: 0 };
  speed = 1;
  onStats: ((s: Stats) => void) | null = null;
  ready = false;

  private readonly worker: Worker;
  private tickBase = 0;
  private tickBaseAt = performance.now();

  constructor(size: number, seed: number) {
    this.world = new World(size, seed);
    this.worker = new Worker(new URL('../sim/worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.receive(e.data);
    this.post({ t: 'init', size, seed });
  }

  private post(m: ToWorker): void {
    this.worker.postMessage(m);
  }

  send(a: Action): void {
    this.post({ t: 'action', a });
  }

  setSpeed(v: number): void {
    this.speed = v;
    this.tickBaseAt = performance.now();
    this.post({ t: 'speed', v });
  }

  /** Simulated tick with sub-tick interpolation, for smooth construction animation. */
  tickF(): number {
    if (this.speed === 0) return this.tickBase;
    const dt = (performance.now() - this.tickBaseAt) / 100;
    return this.tickBase + Math.min(dt * this.speed, 3 * this.speed);
  }

  private receive(m: FromWorker): void {
    if (m.t === 'ready') this.ready = true;
    else if (m.t === 'patch') {
      this.applyPatch(m.patch);
      this.syncTick(m.tick);
    } else if (m.t === 'stats') {
      this.stats = m.stats;
      this.syncTick(m.stats.tick);
      this.onStats?.(m.stats);
    }
  }

  private syncTick(tick: number): void {
    if (tick >= this.tickBase) {
      this.tickBase = tick;
      this.tickBaseAt = performance.now();
    }
  }

  private applyPatch(p: Patch): void {
    const w = this.world;
    for (const id of p.remove) w.removeBuilding(id);
    for (let i = 0; i < p.roads.length; i += 3) w.applyRoad(p.roads[i], p.roads[i + 1], p.roads[i + 2] as RoadType);
    for (let i = 0; i < p.zones.length; i += 4) w.applyZone(p.zones[i], p.zones[i + 1], p.zones[i + 2], p.zones[i + 3]);
    for (const b of p.add) w.addBuilding(b);
  }
}

/** Game clock helpers (tick -> calendar). */
export function gameDate(tick: number, lang: string): { date: string; time: string } {
  const day = Math.floor(tick / TICKS_PER_DAY);
  const minutes = Math.floor(((tick % TICKS_PER_DAY) / TICKS_PER_DAY) * 24 * 60);
  const d = new Date(Date.UTC(2000, 0, 1) + day * 86400000);
  const date = d.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return { date, time };
}
