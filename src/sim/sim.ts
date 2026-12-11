import { DX, DY, Building, RoadType, Terrain, World, Zone } from '../core/world';
import { ARCH, Arch, CAPACITY_PER_TILE_FLOOR, pickRoof } from './archetypes';
import type { Action, Patch, Stats } from './protocol';
import { mulberry32 } from './rng';

const emptyPatch = (): Patch => ({ roads: [], zones: [], add: [], remove: [] });

/**
 * Authoritative city simulation. No DOM / three.js / Math.random so it can run in a
 * Web Worker today and on the Node server (multiplayer) later with identical results.
 */
export class Sim {
  readonly world: World;
  tick = 0;
  pop = 0;
  readonly demand: [number, number, number, number] = [1, 0.3, 0.5, 0.1];

  private readonly rng: () => number;
  private nextId = 1;
  private pending: Patch = emptyPatch();
  private constructing: Building[] = [];
  private housingDone: number[] = [];
  private readonly done = new Set<number>();
  private readonly occ = new Map<number, number>();
  private readonly cap = [0, 0, 0, 0, 0]; // completed capacity per zone
  private zoned: number[] = [];
  private zonedDirty = true;

  constructor(size: number, seed: number) {
    this.world = new World(size, seed);
    this.rng = mulberry32(seed * 7919 + 13);
  }

  // ---------- actions ----------

  apply(a: Action): void {
    const w = this.world;
    if (a.t === 'roads') {
      for (let i = 0; i < a.tiles.length; i += 3) {
        const x = a.tiles[i];
        const y = a.tiles[i + 1];
        const type = a.tiles[i + 2] as RoadType;
        if (!w.inBounds(x, y) || !w.canBuildRoad(x, y)) continue;
        const hadZone = w.zones[w.idx(x, y)] !== 0;
        if (w.applyRoad(x, y, type)) {
          this.pending.roads.push(x, y, type);
          if (hadZone) this.pending.zones.push(x, y, Zone.None, 0);
        }
      }
      this.zonedDirty = true;
    } else if (a.t === 'zone') {
      for (let i = 0; i < a.tiles.length; i += 2) {
        const x = a.tiles[i];
        const y = a.tiles[i + 1];
        if (!w.canZone(x, y)) continue;
        if (w.applyZone(x, y, a.zone as Zone, a.density)) this.pending.zones.push(x, y, a.zone, a.density);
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
    }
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
    if (this.tick % 10 === 0) this.computeDemand();
    this.complete();
    this.grow();
    if (this.tick % 5 === 0) this.migrate();
  }

  stats(): Stats {
    return {
      tick: this.tick,
      pop: this.pop,
      jobs: this.jobs(),
      housingCap: this.cap[Zone.Housing],
      demand: [...this.demand] as Stats['demand'],
      buildings: this.world.buildings.size,
      constructing: this.constructing.length,
    };
  }

  private jobs(): number {
    return this.cap[Zone.Shops] + this.cap[Zone.Industry] + this.cap[Zone.Offices];
  }

  private computeDemand(): void {
    const pop = this.pop;
    const jobs = this.jobs();
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const housingTarget = jobs * 2 + 80;
    this.demand[0] = clamp((housingTarget - this.cap[Zone.Housing]) / Math.max(housingTarget, 1));
    const shopsTarget = 0.3 * pop + 6;
    this.demand[1] = clamp((shopsTarget - this.cap[Zone.Shops]) / (shopsTarget + 6));
    const indTarget = 0.25 * pop + 12;
    this.demand[2] = clamp((indTarget - this.cap[Zone.Industry]) / (indTarget + 8));
    const offTarget = 0.2 * pop + 4;
    this.demand[3] = clamp((offTarget - this.cap[Zone.Offices]) / (offTarget + 12));
  }

  private complete(): void {
    if (!this.constructing.length) return;
    const still: Building[] = [];
    for (const b of this.constructing) {
      if (this.tick >= b.born + b.buildTicks) {
        this.done.add(b.id);
        this.cap[b.zone] += b.capacity;
        if (b.zone === Zone.Housing) {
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
      this.cap[b.zone] -= b.capacity;
      if (b.zone === Zone.Housing) {
        this.pop -= this.occ.get(id) ?? 0;
        this.occ.delete(id);
        const k = this.housingDone.indexOf(id);
        if (k >= 0) this.housingDone.splice(k, 1);
      }
    }
  }

  private migrate(): void {
    const n = this.housingDone.length;
    if (!n) return;
    const jobs = this.jobs();
    const inflow = jobs * 2.2 + 12 > this.pop;
    const outflow = this.pop > jobs * 2.8 + 25;
    if (!inflow && !outflow) return;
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
      } else if (outflow && cur > 0) {
        const next = Math.max(0, cur - delta);
        this.occ.set(id, next);
        this.pop += next - cur;
      }
    }
  }

  /** Cheap fingerprint for determinism tests. */
  hash(): number {
    let h = this.tick | 0;
    for (const b of this.world.buildings.values()) {
      h = Math.imul(h ^ (b.id * 31 + b.x * 7 + b.y * 13 + b.floors * 17 + b.w * 3 + b.h), 2654435761);
    }
    return (h ^ this.pop) >>> 0;
  }
}
