import { fbm, hash2 } from './noise';

export enum Terrain {
  Grass = 0,
  Water = 1,
  Sand = 2,
}

export enum RoadType {
  None = 0,
  Street = 1,
  Avenue = 2,
  Highway = 3,
}

export enum Zone {
  None = 0,
  Housing = 1,
  Shops = 2,
  Industry = 3,
  Offices = 4,
}

export enum Roof {
  Flat = 0,
  Hip = 1,
  Gable = 2,
}

/** Footprint is an axis-aligned tile rectangle. `face` = direction (0..3) the front looks at (towards the road). */
export interface Building {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  zone: Zone;
  density: number;
  floors: number;
  roof: Roof;
  wall: number;
  roofColor: number;
  face: number;
  born: number;
  buildTicks: number;
  capacity: number;
  /** Service kind (see core/services.ts Svc); 0 = ordinary zoned building. */
  svc: number;
  /** bit0 = no power, bit1 = no water */
  flags: number;
}

export interface RoadSpec {
  width: number; // fraction of a tile
  cost: number; // per tile (used from step 4)
}

export const ROAD_SPECS: Record<Exclude<RoadType, RoadType.None>, RoadSpec> = {
  [RoadType.Street]: { width: 0.64, cost: 10 },
  [RoadType.Avenue]: { width: 0.82, cost: 25 },
  [RoadType.Highway]: { width: 0.96, cost: 60 },
};

/** Directions: 0=+x (E), 1=+y (S), 2=-x (W), 3=-y (N). */
export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];

/**
 * Pure data model. No three.js import on purpose: in step 3 this moves into
 * the simulation Web Worker and the main thread only keeps a mirror.
 */
export class World {
  readonly size: number;
  readonly seed: number;
  readonly terrain: Uint8Array;
  readonly forest: Uint8Array;
  readonly roads: Uint8Array;
  readonly zones: Uint8Array;
  readonly density: Uint8Array;
  /** Building id occupying the tile (0 = none). */
  readonly bAt: Int32Array;
  readonly buildings = new Map<number, Building>();
  roadVersion = 0;
  forestVersion = 0;
  zoneVersion = 0;
  buildingVersion = 0;
  flagsVersion = 0;

  constructor(size = 128, seed = 7) {
    this.size = size;
    this.seed = seed;
    const n = size * size;
    this.terrain = new Uint8Array(n);
    this.forest = new Uint8Array(n);
    this.roads = new Uint8Array(n);
    this.zones = new Uint8Array(n);
    this.density = new Uint8Array(n);
    this.bAt = new Int32Array(n);
    this.generate();
  }

  idx(x: number, y: number): number {
    return y * this.size + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.size && y < this.size;
  }

  roadAt(x: number, y: number): RoadType {
    return this.inBounds(x, y) ? (this.roads[this.idx(x, y)] as RoadType) : RoadType.None;
  }

  canBuildRoad(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.terrain[this.idx(x, y)] !== Terrain.Water && this.bAt[this.idx(x, y)] === 0;
  }

  /** Validated road placement. Returns true if something changed. */
  setRoad(x: number, y: number, type: RoadType): boolean {
    if (type !== RoadType.None && !this.canBuildRoad(x, y)) return false;
    if (!this.inBounds(x, y)) return false;
    return this.applyRoad(x, y, type);
  }

  /** Unvalidated write (used when mirroring authoritative patches). */
  applyRoad(x: number, y: number, type: RoadType): boolean {
    const i = this.idx(x, y);
    let changed = false;
    if (this.roads[i] !== type) {
      this.roads[i] = type;
      this.roadVersion++;
      changed = true;
    }
    if (type !== RoadType.None) {
      if (this.forest[i]) {
        this.forest[i] = 0;
        this.forestVersion++;
        changed = true;
      }
      if (this.zones[i]) {
        this.zones[i] = 0;
        this.density[i] = 0;
        this.zoneVersion++;
        changed = true;
      }
    }
    return changed;
  }

  /** Is there a road within Chebyshev distance r of the tile? */
  roadNear(x: number, y: number, r: number): boolean {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (this.roadAt(x + dx, y + dy) !== RoadType.None) return true;
    return false;
  }

  canZone(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return false;
    const i = this.idx(x, y);
    return this.terrain[i] !== Terrain.Water && this.roads[i] === RoadType.None && this.bAt[i] === 0 && this.roadNear(x, y, 3);
  }

  applyZone(x: number, y: number, zone: Zone, density: number): boolean {
    const i = this.idx(x, y);
    if (this.zones[i] === zone && (zone === Zone.None || this.density[i] === density)) return false;
    this.zones[i] = zone;
    this.density[i] = zone === Zone.None ? 0 : density;
    this.zoneVersion++;
    if (zone !== Zone.None && this.forest[i]) {
      this.forest[i] = 0;
      this.forestVersion++;
    }
    return true;
  }

  addBuilding(b: Building): void {
    for (let yy = b.y; yy < b.y + b.h; yy++)
      for (let xx = b.x; xx < b.x + b.w; xx++) {
        const i = this.idx(xx, yy);
        this.bAt[i] = b.id;
        if (this.forest[i]) {
          this.forest[i] = 0;
          this.forestVersion++;
        }
      }
    this.buildings.set(b.id, b);
    this.buildingVersion++;
  }

  removeBuilding(id: number): Building | undefined {
    const b = this.buildings.get(id);
    if (!b) return undefined;
    for (let yy = b.y; yy < b.y + b.h; yy++)
      for (let xx = b.x; xx < b.x + b.w; xx++) this.bAt[this.idx(xx, yy)] = 0;
    this.buildings.delete(id);
    this.buildingVersion++;
    return b;
  }

  /** Bit mask of connected neighbours (bit d set => road in direction d). */
  roadMask(x: number, y: number): number {
    let m = 0;
    for (let d = 0; d < 4; d++) if (this.roadAt(x + DX[d], y + DY[d]) !== RoadType.None) m |= 1 << d;
    return m;
  }

  private generate(): void {
    const s = this.size;
    const seed = this.seed;
    // River with meandering centre line, plus a small lake.
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const cy = s * 0.62 + Math.sin(x * 0.045 + 1.3) * s * 0.1 + (fbm(x * 0.05, 3.3, seed) - 0.5) * s * 0.12;
        const width = 2.2 + fbm(x * 0.07, 9.1, seed + 5) * 2.2;
        const river = Math.abs(y - cy) < width;
        const lx = x - s * 0.78;
        const ly = y - s * 0.22;
        const lake = Math.hypot(lx, ly) < s * 0.07 + (fbm(x * 0.15, y * 0.15, seed + 9) - 0.5) * 6;
        if (river || lake) this.terrain[this.idx(x, y)] = Terrain.Water;
      }
    }
    // Sand shoreline.
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const i = this.idx(x, y);
        if (this.terrain[i] === Terrain.Water) continue;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (this.inBounds(nx, ny) && this.terrain[this.idx(nx, ny)] === Terrain.Water) this.terrain[i] = Terrain.Sand;
          }
      }
    }
    // Forests (kept clear around the starting area).
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const i = this.idx(x, y);
        if (this.terrain[i] !== Terrain.Grass) continue;
        const d = Math.hypot(x - s * 0.42, y - s * 0.38);
        if (d < s * 0.14) continue;
        const f = fbm(x * 0.07, y * 0.07, seed + 21);
        if (f > 0.5 && hash2(x, y, seed) < 0.55 + (f - 0.5) * 1.5) this.forest[i] = 1;
      }
    }
  }
}
