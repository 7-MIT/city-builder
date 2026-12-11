import type { Building } from '../core/world';

export type Mode = 'standard' | 'sandbox';

/** Player actions. Tile lists are flat number arrays to keep messages small. */
export type Action =
  | { t: 'roads'; tiles: number[] } // [x, y, type, ...]
  | { t: 'zone'; tiles: number[]; zone: number; density: number } // [x, y, ...]
  | { t: 'bulldoze'; tiles: number[] } // [x, y, ...]
  | { t: 'place'; svc: number; x: number; y: number; w: number; h: number }
  | { t: 'tax'; zone: number; rate: number } // zone 1..4
  | { t: 'loan'; delta: number }; // >0 borrow, <0 repay

export interface Reject {
  reason: 'funds' | 'locked' | 'blocked' | 'loan';
  need?: number;
}

export interface Patch {
  roads: number[]; // [x, y, type, ...]
  zones: number[]; // [x, y, zone, density, ...]
  flags: number[]; // [buildingId, flags, ...]
  add: Building[];
  remove: number[];
}

export interface BudgetView {
  tax: [number, number, number, number]; // projected monthly tax per zone
  svc: number;
  roads: number;
  interest: number;
}

export interface MonthRecord {
  income: number;
  expense: number;
  money: number;
}

export interface Issue {
  code: string;
  n: number;
}

export interface Stats {
  tick: number;
  mode: Mode;
  money: number;
  loan: number;
  pop: number;
  peakPop: number;
  jobs: number; // effective jobs (powered + watered)
  housingCap: number;
  demand: [number, number, number, number]; // housing, shops, industry, offices (0..1)
  buildings: number;
  constructing: number;
  approval: number; // 0..1
  power: { use: number; cap: number };
  water: { use: number; cap: number };
  taxes: [number, number, number, number];
  budget: BudgetView;
  history: MonthRecord[];
  issues: Issue[];
  debtMonths: number;
  cover: number[]; // share of residents covered per COVER_SVCS (0..1)
}

export interface BuildingInfo {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  zone: number;
  svc: number;
  density: number;
  floors: number;
  capacity: number;
  occ: number;
  happy: number; // 0..1, -1 if n/a
  flags: number;
  done: boolean;
  progress: number;
  tax: number; // estimated monthly tax contribution
  upkeep: number;
  cover: boolean[]; // per COVER_SVCS at the building
}

export type ToWorker =
  | { t: 'init'; size: number; seed: number; mode: Mode }
  | { t: 'action'; a: Action }
  | { t: 'inspect'; id: number }
  | { t: 'speed'; v: number };

export type FromWorker =
  | { t: 'ready' }
  | { t: 'patch'; tick: number; patch: Patch }
  | { t: 'stats'; stats: Stats }
  | { t: 'reject'; r: Reject }
  | { t: 'info'; info: BuildingInfo | null };

export const TICKS_PER_SEC = 10;
export const TICKS_PER_DAY = 240; // 24 s per game day at 1x
