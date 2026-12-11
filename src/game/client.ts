import { RoadType, World } from '../core/world';
import { DAYS_PER_MONTH, MONTH_TICKS } from '../core/services';
import type { Action, BuildingInfo, FromWorker, Mode, Patch, Reject, Stats, ToWorker } from '../sim/protocol';
import { TICKS_PER_DAY } from '../sim/protocol';

/** Main-thread side of the simulation: owns the Worker and keeps a read-only mirror of the world. */
export class SimClient {
  readonly world: World;
  stats: Stats = {
    tick: 0, mode: 'standard', money: 0, loan: 0, pop: 0, peakPop: 0, jobs: 0, housingCap: 0, demand: [0, 0, 0, 0], buildings: 0, constructing: 0,
    approval: 0.5, power: { use: 0, cap: 0 }, water: { use: 0, cap: 0 }, taxes: [9, 9, 9, 9],
    budget: { tax: [0, 0, 0, 0], svc: 0, roads: 0, interest: 0 }, history: [], issues: [], debtMonths: 0, cover: [0, 0, 0, 0, 0],
  };
  speed = 1;
  onStats: ((s: Stats) => void) | null = null;
  onReject: ((r: Reject) => void) | null = null;
  onInfo: ((i: BuildingInfo | null) => void) | null = null;
  readonly mode: Mode;
  ready = false;

  private readonly worker: Worker;
  private tickBase = 0;
  private tickBaseAt = performance.now();

  constructor(size: number, seed: number, mode: Mode = 'standard') {
    this.mode = mode;
    this.world = new World(size, seed);
    this.worker = new Worker(new URL('../sim/worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.receive(e.data);
    this.post({ t: 'init', size, seed, mode });
  }

  private post(m: ToWorker): void {
    this.worker.postMessage(m);
  }

  send(a: Action): void {
    this.post({ t: 'action', a });
  }

  inspect(id: number): void {
    this.post({ t: 'inspect', id });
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
    else if (m.t === 'reject') this.onReject?.(m.r);
    else if (m.t === 'info') this.onInfo?.(m.info);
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
    if (p.flags.length) {
      for (let i = 0; i < p.flags.length; i += 2) {
        const b = w.buildings.get(p.flags[i]);
        if (b) b.flags = p.flags[i + 1];
      }
      w.flagsVersion++;
    }
  }
}

/** Game clock: 5-day months, 12 months a year, 240 ticks per day. */
export function gameDate(tick: number, lang: string): { date: string; time: string; month: number } {
  const month = Math.floor(tick / MONTH_TICKS);
  const day = Math.floor((tick % MONTH_TICKS) / TICKS_PER_DAY) + 1;
  const year = 2000 + Math.floor(month / 12);
  const mName = new Date(Date.UTC(2001, month % 12, 1)).toLocaleDateString(lang, { month: 'short', timeZone: 'UTC' });
  const minutes = Math.floor(((tick % TICKS_PER_DAY) / TICKS_PER_DAY) * 24 * 60);
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  void DAYS_PER_MONTH;
  return { date: `${mName} ${Math.min(day, DAYS_PER_MONTH)}, ${year}`, time, month };
}
