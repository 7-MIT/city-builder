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
  roadVersion = 0;
  forestVersion = 0;

  constructor(size = 128, seed = 7) {
    this.size = size;
    this.seed = seed;
    const n = size * size;
    this.terrain = new Uint8Array(n);
    this.forest = new Uint8Array(n);
    this.roads = new Uint8Array(n);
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
    return this.inBounds(x, y) && this.terrain[this.idx(x, y)] !== Terrain.Water;
  }

  /** Returns true if something changed. */
  setRoad(x: number, y: number, type: RoadType): boolean {
    if (!this.canBuildRoad(x, y)) return false;
    const i = this.idx(x, y);
    let changed = false;
    if (this.roads[i] !== type) {
      this.roads[i] = type;
      this.roadVersion++;
      changed = true;
    }
    if (type !== RoadType.None && this.forest[i]) {
      this.forest[i] = 0;
      this.forestVersion++;
      changed = true;
    }
    return changed;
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
