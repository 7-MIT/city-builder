import type { Building } from '../core/world';

/** Player actions. Tile lists are flat number arrays to keep messages small. */
export type Action =
  | { t: 'roads'; tiles: number[] } // [x, y, type, ...]
  | { t: 'zone'; tiles: number[]; zone: number; density: number } // [x, y, ...]
  | { t: 'bulldoze'; tiles: number[] }; // [x, y, ...]

export interface Patch {
  roads: number[]; // [x, y, type, ...]
  zones: number[]; // [x, y, zone, density, ...]
  add: Building[];
  remove: number[];
}

export interface Stats {
  tick: number;
  pop: number;
  jobs: number;
  housingCap: number;
  demand: [number, number, number, number]; // housing, shops, industry, offices (0..1)
  buildings: number;
  constructing: number;
}

export type ToWorker =
  | { t: 'init'; size: number; seed: number }
  | { t: 'action'; a: Action }
  | { t: 'speed'; v: number };

export type FromWorker =
  | { t: 'ready' }
  | { t: 'patch'; tick: number; patch: Patch }
  | { t: 'stats'; stats: Stats };

export const TICKS_PER_SEC = 10;
export const TICKS_PER_DAY = 240; // 24 s per game day at 1x
