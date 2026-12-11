import { DX, DY, Building, ROAD_SPECS, Roof, RoadType, Terrain, World, Zone } from '../core/world';
import {
  BASE_SUPPLY, COVER_SVCS, DENSITY_UNLOCK, MONTH_TICKS, ROAD_UNLOCK, ROAD_UPKEEP, SVC_DEFS, Svc, ZONE_PAINT_COST, ZONE_UNLOCK,
  canPlace, coverageMap, isDone,
} from '../core/services';
import { ARCH, Arch, CAPACITY_PER_TILE_FLOOR, pickRoof } from './archetypes';
import type { Action, BuildingInfo, Issue, Mode, MonthRecord, Patch, Reject, Stats } from './protocol';
import { mulberry32 } from './rng';

const emptyPatch = (): Patch => ({ roads: [], zones: [], flags: [], add: [], remove: [] });

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const JOB_VALUE = [0, 0, 30, 35, 60]; // tax base per job by Zone (housing uses residents)

function powerNeed(b: Building): number {
  if (b.svc) return b.svc === Svc.Park || b.svc === Svc.Power || b.svc === Svc.Water ? 0 : 4;
  return b.capacity * [0, 0.05, 0.08, 0.12, 0.1][b.zone];
}
function waterNeed(b: Building): number {
  if (b.svc) return ({ [Svc.School]: 3, [Svc.Hospital]: 6, [Svc.Police]: 1, [Svc.Fire]: 2, [Svc.Park]: 1 } as Record<number, number>)[b.svc] ?? 0;
  return b.capacity * [0, 0.06, 0.05, 0.1, 0.04][b.zone];
}

/**
 * Authoritative city simulation. No DOM / three.js / Math.random so it can run in a
 * Web Worker today and on the Node server (multiplayer) later with identical results.
 */
export class Sim {
  readonly world: World;
  readonly mode: Mode;
  tick = 0;
  pop = 0;
  peakPop = 0;
  money: number;
  loan = 0;
  debtMonths = 0;
  readonly taxes: [number, number, number, number] = [9, 9, 9, 9];
  readonly history: MonthRecord[] = [];
  readonly demand: [number, number, number, number] = [1, 0.3, 0.5, 0.1];

  private readonly rng: () => number;
  private nextId = 1;
  private pending: Patch = emptyPatch();
  private constructing: Building[] = [];
  private housingDone: number[] = [];
  private readonly done = new Set<number>();
  private readonly occ = new Map<number, number>();
  private readonly happy = new Map<number, number>();
  private readonly cover: Uint8Array[] = [];
  private coverDirty = true;
  private zoned: number[] = [];
  private zonedDirty = true;
  private agg = {
    capZ: [0, 0, 0, 0, 0],
    effJobs: 0,
    power: { use: 0, cap: BASE_SUPPLY },
    water: { use: 0, cap: BASE_SUPPLY },
    approval: 0.5,
    fill: 0,
    coverShare: [0, 0, 0, 0, 0],
    issues: [] as Issue[],
    budget: { tax: [0, 0, 0, 0] as [number, number, number, number], svc: 0, roads: 0, interest: 0 },
  };

  constructor(size: number, seed: number, mode: Mode = 'standard') {
    this.world = new World(size, seed);
    this.mode = mode;
    this.money = mode === 'sandbox' ? 0 : 25000;
    this.rng = mulberry32(seed * 7919 + 13);
    for (let i = 0; i < COVER_SVCS.length; i++) this.cover.push(new Uint8Array(size * size));
  }

  private get sandbox(): boolean {
    return this.mode === 'sandbox';
  }

  private unlocked(need: number): boolean {
    return this.sandbox || this.peakPop >= need;
  }

  private afford(cost: number): boolean {
    return this.sandbox || cost <= this.money;
  }

  private spend(cost: number): void {
    if (!this.sandbox) this.money -= cost;
  }

  // ---------- actions ----------

  apply(a: Action): Reject | null {
    const w = this.world;
    if (a.t === 'roads') {
      const todo: number[] = [];
      let cost = 0;
      for (let i = 0; i < a.tiles.length; i += 3) {
        const x = a.tiles[i];
        const y = a.tiles[i + 1];
        const type = a.tiles[i + 2] as RoadType;
        if (!ROAD_SPECS[type as 1 | 2 | 3]) continue;
        if (!this.unlocked(ROAD_UNLOCK[type])) return { reason: 'locked', need: ROAD_UNLOCK[type] };
        if (!w.inBounds(x, y) || !w.canBuildRoad(x, y) || w.roadAt(x, y) === type) continue;
        todo.push(x, y, type);
        cost += ROAD_SPECS[type as 1 | 2 | 3].cost;
      }
      if (!this.afford(cost)) return { reason: 'funds', need: cost };
      this.spend(cost);
      for (let i = 0; i < todo.length; i += 3) {
        const x = todo[i];
        const y = todo[i + 1];
        const hadZone = w.zones[w.idx(x, y)] !== 0;
        if (w.applyRoad(x, y, todo[i + 2] as RoadType)) {
          this.pending.roads.push(x, y, todo[i + 2]);
          if (hadZone) this.pending.zones.push(x, y, Zone.None, 0);
        }
      }
      this.zonedDirty = true;
    } else if (a.t === 'zone') {
      if (!this.unlocked(ZONE_UNLOCK[a.zone] ?? 0)) return { reason: 'locked', need: ZONE_UNLOCK[a.zone] };
      if (!this.unlocked(DENSITY_UNLOCK[a.density] ?? 0)) return { reason: 'locked', need: DENSITY_UNLOCK[a.density] };
      const todo: number[] = [];
      for (let i = 0; i < a.tiles.length; i += 2) {
        const x = a.tiles[i];
        const y = a.tiles[i + 1];
        if (!w.canZone(x, y)) continue;
        const ti = w.idx(x, y);
        if (w.zones[ti] === a.zone && w.density[ti] === a.density) continue;
        todo.push(x, y);
      }
      const cost = (todo.length / 2) * ZONE_PAINT_COST[a.zone];
      if (!this.afford(cost)) return { reason: 'funds', need: cost };
      this.spend(cost);
      for (let i = 0; i < todo.length; i += 2) {
        if (w.applyZone(todo[i], todo[i + 1], a.zone as Zone, a.density)) this.pending.zones.push(todo[i], todo[i + 1], a.zone, a.density);
      }
      this.zonedDirty = true;
    } else if (a.t === 'bulldoze') {
      for (let i = 0; i < a.tiles.length; i += 2) {
        const x = a.tiles[i];
        const y = a.tiles[i + 1];
        if (!w.inBounds(x, y)) continue;
        const ti = w.idx(x, y);
        if (w.bAt[ti]) this.removeBuilding(w.bAt[ti]);
        else if (w.roads[ti]) {
          w.applyRoad(x, y, RoadType.None);
          this.pending.roads.push(x, y, RoadType.None);
        } else if (w.zones[ti]) {
          w.applyZone(x, y, Zone.None, 0);
          this.pending.zones.push(x, y, Zone.None, 0);
        }
      }
      this.zonedDirty = true;
    } else if (a.t === 'place') {
      const def = SVC_DEFS[a.svc];
      if (!def) return { reason: 'blocked' };
      if (!this.unlocked(def.unlock)) return { reason: 'locked', need: def.unlock };
      if (!((a.w === def.w && a.h === def.h) || (a.w === def.h && a.h === def.w))) return { reason: 'blocked' };
      const fit = canPlace(w, a.x, a.y, a.w, a.h);
      if (!fit.ok) return { reason: 'blocked' };
      if (!this.afford(def.cost)) return { reason: 'funds', need: def.cost };
      this.spend(def.cost);
      for (let yy = a.y; yy < a.y + a.h; yy++)
        for (let xx = a.x; xx < a.x + a.w; xx++)
          if (w.zones[w.idx(xx, yy)] && w.applyZone(xx, yy, Zone.None, 0)) this.pending.zones.push(xx, yy, Zone.None, 0);
      const b: Building = {
        id: this.nextId++, x: a.x, y: a.y, w: a.w, h: a.h, zone: Zone.None, density: 1, floors: def.floors,
        roof: a.svc === Svc.Park || a.svc === Svc.School || a.svc === Svc.Police || a.svc === Svc.Fire ? Roof.Hip : Roof.Flat,
        wall: 0, roofColor: 0, face: fit.face, born: this.tick, buildTicks: 50 + a.w * a.h * 6,
        capacity: def.capacity, svc: a.svc, flags: 0,
      };
      w.addBuilding(b);
      this.constructing.push(b);
      this.pending.add.push(b);
      this.zonedDirty = true;
    } else if (a.t === 'tax') {
      if (a.zone >= 1 && a.zone <= 4) this.taxes[a.zone - 1] = Math.max(0, Math.min(25, Math.round(a.rate)));
    } else if (a.t === 'loan') {
      if (this.sandbox) return null;
      if (a.delta > 0) {
        if (this.loan + a.delta > 50000) return { reason: 'loan' };
        this.loan += a.delta;
        this.money += a.delta;
      } else if (a.delta < 0) {
        const pay = Math.min(-a.delta, this.loan);
        if (pay > this.money) return { reason: 'funds', need: pay };
        this.loan -= pay;
        this.money -= pay;
      }
    }
    return null;
  }

  /** Returns accumulated changes since the last call, or null if there are none. */
  flush(): Patch | null {
    const p = this.pending;
    if (!p.roads.length && !p.zones.length && !p.add.length && !p.remove.length) return null;
    this.pending = emptyPatch();
    return p;
  }

  // ---------- simulation ----------

  step(): void {
    this.tick++;
    this.complete();
    if (this.tick % 10 === 0) {
      this.recompute();
      this.computeDemand();
    }
    this.grow();
    if (this.tick % 5 === 0) this.migrate();
    if (this.tick % MONTH_TICKS === 0) this.monthEnd();
  }

  stats(): Stats {
    const g = this.agg;
    return {
      tick: this.tick,
      mode: this.mode,
      money: Math.round(this.money),
      loan: this.loan,
      pop: this.pop,
      peakPop: this.peakPop,
      jobs: Math.round(g.effJobs),
      housingCap: g.capZ[Zone.Housing],
      demand: [...this.demand] as Stats['demand'],
      buildings: this.world.buildings.size,
      constructing: this.constructing.length,
      approval: g.approval,
      power: { use: Math.round(g.power.use), cap: g.power.cap },
      water: { use: Math.round(g.water.use), cap: g.water.cap },
      taxes: [...this.taxes] as Stats['taxes'],
      budget: g.budget,
      history: this.history,
      issues: g.issues,
      debtMonths: this.debtMonths,
      cover: g.coverShare,
    };
  }

  /** Walks every completed building: utilities, jobs, happiness, projected budget, issues. Runs ~1x per second. */
  private recompute(): void {
    const w = this.world;
    const g = this.agg;
    if (this.coverDirty) {
      COVER_SVCS.forEach((k, i) => (this.cover[i] = coverageMap(w, k, this.tick)));
      this.coverDirty = false;
    }
    const capZ = [0, 0, 0, 0, 0];
    let powerCap = BASE_SUPPLY;
    let waterCap = BASE_SUPPLY;
    const list: Building[] = [];
    for (const b of w.buildings.values()) {
      if (!this.done.has(b.id)) continue;
      list.push(b);
      if (b.svc === Svc.Power) powerCap += SVC_DEFS[Svc.Power].capacity;
      else if (b.svc === Svc.Water) waterCap += SVC_DEFS[Svc.Water].capacity;
      else if (!b.svc) capZ[b.zone] += b.capacity;
    }

    // allocate utilities: services first, then zoned buildings by age
    let pLeft = powerCap;
    let wLeft = waterCap;
    let pUse = 0;
    let wUse = 0;
    let effJobs = 0;
    const alloc = (b: Building) => {
      const pn = powerNeed(b);
      const wn = waterNeed(b);
      let f = 0;
      if (pn > 0) {
        pUse += pn;
        if (pLeft >= pn) pLeft -= pn;
        else f |= 1;
      }
      if (wn > 0) {
        wUse += wn;
        if (wLeft >= wn) wLeft -= wn;
        else f |= 2;
      }
      if (f !== b.flags) {
        b.flags = f;
        this.pending.flags.push(b.id, f);
      }
      if (!b.svc && b.zone !== Zone.Housing && f === 0) effJobs += b.capacity;
    };
    for (const b of list) if (b.svc) alloc(b);
    for (const b of list) if (!b.svc) alloc(b);

    // peak population / bankruptcy penalty
    if (this.pop > this.peakPop) this.peakPop = this.pop;
    const jobsRatio = effJobs / Math.max(1, this.pop * 0.55);
    const empBonus = Math.min(1.2, jobsRatio) * 0.12;
    const penalty = this.debtMonths >= 3 ? 0.2 : 0;
    const taxAdj = Math.max(-0.12, Math.min(0.06, (9 - this.taxes[0]) * 0.01));

    // housing happiness and coverage shares
    let occSum = 0;
    let happySum = 0;
    const covOcc = [0, 0, 0, 0, 0];
    let noPowerOcc = 0;
    let noWaterOcc = 0;
    const bonus = [0.08, 0.1, 0.08, 0.08, 0.07];
    this.happy.clear();
    for (const id of this.housingDone) {
      const b = w.buildings.get(id);
      if (!b) continue;
      const o = this.occ.get(id) ?? 0;
      const ci = w.idx(Math.min(w.size - 1, Math.floor(b.x + b.w / 2)), Math.min(w.size - 1, Math.floor(b.y + b.h / 2)));
      let h = 0.3 + empBonus + taxAdj - penalty;
      for (let k = 0; k < COVER_SVCS.length; k++) {
        if (this.cover[k][ci]) {
          h += bonus[k];
          covOcc[k] += o;
        }
      }
      if (b.flags & 1) { h -= 0.15; noPowerOcc += o; }
      if (b.flags & 2) { h -= 0.15; noWaterOcc += o; }
      h = clamp01(h);
      this.happy.set(id, h);
      occSum += o;
      happySum += o * h;
    }
    g.approval = occSum > 0 ? happySum / occSum : 0.5;
    g.coverShare = covOcc.map((c) => (occSum > 0 ? c / occSum : 0));
    g.capZ = capZ;
    g.effJobs = effJobs;
    g.power = { use: pUse, cap: powerCap };
    g.water = { use: wUse, cap: waterCap };
    g.fill = effJobs > 0 ? Math.min(1, (this.pop * 0.6) / effJobs) : 0;

    // projected monthly budget
    const tax: [number, number, number, number] = [0, 0, 0, 0];
    tax[0] = occSum * 40 * (this.taxes[0] / 100);
    let svcUp = 0;
    for (const b of list) {
      if (b.svc) svcUp += SVC_DEFS[b.svc].upkeep;
      else if (b.zone !== Zone.Housing && b.flags === 0) tax[b.zone - 1] += b.capacity * JOB_VALUE[b.zone] * (this.taxes[b.zone - 1] / 100) * g.fill;
    }
    let roadUp = 0;
    for (let i = 0; i < w.roads.length; i++) if (w.roads[i]) roadUp += ROAD_UPKEEP[w.roads[i]];
    g.budget = { tax, svc: svcUp, roads: Math.round(roadUp), interest: Math.round(this.loan * 0.02) };

    // issues
    const issues: Issue[] = [];
    const nNoPower = list.filter((b) => b.flags & 1).length;
    const nNoWater = list.filter((b) => b.flags & 2).length;
    if (nNoPower) issues.push({ code: 'no_power', n: nNoPower });
    if (nNoWater) issues.push({ code: 'no_water', n: nNoWater });
    const need: [string, number, number][] = [
      ['need_school', SVC_DEFS[Svc.School].unlock, 0],
      ['need_hospital', SVC_DEFS[Svc.Hospital].unlock, 1],
      ['need_police', SVC_DEFS[Svc.Police].unlock, 2],
      ['need_fire', SVC_DEFS[Svc.Fire].unlock, 3],
      ['need_park', 100, 4],
    ];
    for (const [code, at, k] of need) if (this.pop >= at && 1 - g.coverShare[k] > 0.3) issues.push({ code, n: Math.round((1 - g.coverShare[k]) * 100) });
    if (this.pop > 40 && jobsRatio < 0.7) issues.push({ code: 'unemployment', n: Math.round((1 - Math.min(1, jobsRatio)) * 100) });
    if (this.taxes[0] > 12) issues.push({ code: 'high_tax', n: this.taxes[0] });
    if (this.debtMonths > 0 || this.money < 0) issues.push({ code: 'debt', n: Math.round(-this.money) });
    g.issues = issues;
    void noPowerOcc;
    void noWaterOcc;
  }

  private monthEnd(): void {
    const g = this.agg;
    const income = g.budget.tax.reduce((a, c) => a + c, 0);
    const expense = g.budget.svc + g.budget.roads + g.budget.interest;
    if (!this.sandbox) this.money += income - expense;
    this.debtMonths = this.money < 0 ? this.debtMonths + 1 : 0;
    this.history.push({ income: Math.round(income), expense: Math.round(expense), money: Math.round(this.money) });
    if (this.history.length > 24) this.history.shift();
  }

  private computeDemand(): void {
    const pop = this.pop;
    const g = this.agg;
    const jobs = g.effJobs;
    const clamp = clamp01;
    const taxF = (z: number) => Math.max(0.2, Math.min(1.25, 1 - (this.taxes[z] - 9) * 0.04));
    const housingTarget = jobs * 2 + 80;
    this.demand[0] = clamp((housingTarget - g.capZ[Zone.Housing]) / Math.max(housingTarget, 1)) * taxF(0);
    const shopsTarget = 0.3 * pop + 6;
    this.demand[1] = clamp((shopsTarget - g.capZ[Zone.Shops]) / (shopsTarget + 6)) * taxF(1);
    const indTarget = 0.25 * pop + 12;
    this.demand[2] = clamp((indTarget - g.capZ[Zone.Industry]) / (indTarget + 8)) * taxF(2);
    const offTarget = 0.2 * pop + 4;
    this.demand[3] = clamp((offTarget - g.capZ[Zone.Offices]) / (offTarget + 12)) * taxF(3);
  }

  /** Details for the inspector panel. */
  inspect(id: number): BuildingInfo | null {
    const b = this.world.buildings.get(id);
    if (!b) return null;
    const w = this.world;
    const done = this.done.has(id);
    const ci = w.idx(Math.min(w.size - 1, Math.floor(b.x + b.w / 2)), Math.min(w.size - 1, Math.floor(b.y + b.h / 2)));
    let tax = 0;
    if (done && !b.svc) {
      if (b.zone === Zone.Housing) tax = (this.occ.get(id) ?? 0) * 40 * (this.taxes[0] / 100);
      else if (b.flags === 0) tax = b.capacity * JOB_VALUE[b.zone] * (this.taxes[b.zone - 1] / 100) * this.agg.fill;
    }
    return {
      id, x: b.x, y: b.y, w: b.w, h: b.h, zone: b.zone, svc: b.svc, density: b.density, floors: b.floors, capacity: b.capacity,
      occ: this.occ.get(id) ?? 0,
      happy: this.happy.get(id) ?? -1,
      flags: b.flags,
      done,
      progress: Math.max(0, Math.min(1, (this.tick - b.born) / b.buildTicks)),
      tax: Math.round(tax),
      upkeep: b.svc ? SVC_DEFS[b.svc].upkeep : 0,
      cover: COVER_SVCS.map((_, k) => this.cover[k][ci] === 1),
    };
  }

  private complete(): void {
    if (!this.constructing.length) return;
    const still: Building[] = [];
    for (const b of this.constructing) {
      if (isDone(b, this.tick)) {
        this.done.add(b.id);
        if (b.svc) this.coverDirty = true;
        if (b.zone === Zone.Housing && !b.svc) {
          this.housingDone.push(b.id);
          this.occ.set(b.id, 0);
        }
      } else still.push(b);
    }
    this.constructing = still;
  }

  private rebuildZoned(): void {
    const w = this.world;
    const list: number[] = [];
    for (let i = 0; i < w.zones.length; i++) if (w.zones[i] && !w.bAt[i]) list.push(i);
    this.zoned = list;
    this.zonedDirty = false;
  }

  private grow(): void {
    if (this.zonedDirty && this.tick % 5 === 0) this.rebuildZoned();
    if (!this.zoned.length) return;
    const maxConstructing = 4 + Math.floor(Math.sqrt(this.pop));
    for (let attempt = 0; attempt < 4; attempt++) {
      if (this.constructing.length >= maxConstructing) return;
      const ti = this.zoned[Math.floor(this.rng() * this.zoned.length)];
      const w = this.world;
      if (w.bAt[ti]) continue;
      const zone = w.zones[ti] as Zone;
      if (this.rng() > this.demand[zone - 1] * 0.5) continue;
      const x = ti % w.size;
      const y = Math.floor(ti / w.size);
      if (this.tryPlace(x, y, zone, w.density[ti])) this.zonedDirty = true;
    }
  }

  private tryPlace(x: number, y: number, zone: Zone, density: number): boolean {
    const w = this.world;
    const faces: number[] = [];
    for (let d = 0; d < 4; d++) if (w.roadAt(x + DX[d], y + DY[d]) !== RoadType.None) faces.push(d);
    if (!faces.length) return false;
    const face = faces[Math.floor(this.rng() * faces.length)];
    const options = [...(ARCH[zone]?.[density] ?? ARCH[zone][1])];
    // random order, so lots vary; smaller ones remain as fallbacks
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    for (const arch of options) {
      const rect = this.fit(x, y, face, zone, arch);
      if (rect) {
        this.spawn(rect, face, zone, density, arch);
        return true;
      }
    }
    return false;
  }

  /** Find a footprint of arch size that contains the anchor tile and fits the painted free zone. */
  private fit(x: number, y: number, face: number, zone: Zone, arch: Arch): { x: number; y: number; w: number; h: number } | null {
    const w = this.world;
    const alongX = DX[face] === 0 ? 1 : 0; // road runs along x when the face is vertical
    const ax = alongX;
    const ay = 1 - alongX;
    const awayX = -DX[face];
    const awayY = -DY[face];
    const offsets = [...Array(arch.w).keys()];
    // try a random start offset first
    const first = Math.floor(this.rng() * arch.w);
    offsets.sort((a, b) => (a === first ? -1 : b === first ? 1 : a - b));
    for (const s of offsets) {
      let ok = true;
      let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
      for (let i = 0; i < arch.w && ok; i++) {
        for (let j = 0; j < arch.d; j++) {
          const tx = x + ax * (i - s) + awayX * j;
          const ty = y + ay * (i - s) + awayY * j;
          if (!w.inBounds(tx, ty)) { ok = false; break; }
          const ti = w.idx(tx, ty);
          if (w.zones[ti] !== zone || w.bAt[ti] || w.roads[ti] || w.terrain[ti] === Terrain.Water) { ok = false; break; }
          if (tx < minX) minX = tx;
          if (ty < minY) minY = ty;
          if (tx > maxX) maxX = tx;
          if (ty > maxY) maxY = ty;
        }
      }
      if (ok) return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    }
    return null;
  }

  private spawn(rect: { x: number; y: number; w: number; h: number }, face: number, zone: Zone, density: number, arch: Arch): void {
    const r = this.rng;
    const floors = arch.fMin + Math.floor(r() * (arch.fMax - arch.fMin + 1));
    const area = rect.w * rect.h;
    const b: Building = {
      id: this.nextId++,
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      zone,
      density,
      floors,
      roof: pickRoof(zone, density, r()),
      wall: Math.floor(r() * 8),
      roofColor: Math.floor(r() * 6),
      face,
      born: this.tick,
      buildTicks: 40 + floors * 8 + area * 4,
      capacity: Math.max(2, Math.round(area * floors * CAPACITY_PER_TILE_FLOOR[zone])),
      svc: 0,
      flags: 0,
    };
    this.world.addBuilding(b);
    this.constructing.push(b);
    this.pending.add.push(b);
  }

  private removeBuilding(id: number): void {
    const b = this.world.removeBuilding(id);
    if (!b) return;
    this.pending.remove.push(id);
    this.constructing = this.constructing.filter((c) => c.id !== id);
    if (this.done.delete(id)) {
      if (b.svc) this.coverDirty = true;
      if (b.zone === Zone.Housing && !b.svc) {
        this.pop -= this.occ.get(id) ?? 0;
        this.occ.delete(id);
        const k = this.housingDone.indexOf(id);
        if (k >= 0) this.housingDone.splice(k, 1);
      }
    }
    this.happy.delete(id);
  }

  private migrate(): void {
    const n = this.housingDone.length;
    if (!n) return;
    const g = this.agg;
    const jobs = g.effJobs;
    const inflow = jobs * 2.2 + 12 > this.pop && g.approval >= 0.35;
    const outflow = g.approval < 0.22 || this.pop > jobs * 2.8 + 25;
    if (outflow === inflow) return;
    const events = Math.ceil(n / 2);
    for (let k = 0; k < events; k++) {
      const id = this.housingDone[Math.floor(this.rng() * n)];
      const b = this.world.buildings.get(id);
      if (!b) continue;
      const cur = this.occ.get(id) ?? 0;
      const delta = 1 + Math.floor(this.rng() * 3);
      if (inflow) {
        const next = Math.min(b.capacity, cur + delta);
        this.occ.set(id, next);
        this.pop += next - cur;
      } else if (cur > 0) {
        const next = Math.max(0, cur - delta);
        this.occ.set(id, next);
        this.pop += next - cur;
      }
    }
  }

  /** Cheap fingerprint for determinism tests. */
  hash(): number {
    let h = (this.tick | 0) ^ Math.round(this.money);
    for (const b of this.world.buildings.values()) {
      h = Math.imul(h ^ (b.id * 31 + b.x * 7 + b.y * 13 + b.floors * 17 + b.w * 3 + b.h), 2654435761);
    }
    return (h ^ this.pop) >>> 0;
  }
}
