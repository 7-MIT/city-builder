import { Building, DX, DY, RoadType, Terrain, World } from './world';

export enum Svc {
  None = 0,
  School = 1,
  Hospital = 2,
  Police = 3,
  Fire = 4,
  Park = 5,
  Power = 6,
  Water = 7,
}

export interface SvcDef {
  w: number;
  h: number;
  floors: number;
  cost: number;
  upkeep: number; // per month
  radius: number; // tiles, 0 = no coverage area
  capacity: number; // supply units for Power / Water
  unlock: number; // residents needed (peak population)
}

export const SVC_DEFS: Record<number, SvcDef> = {
  [Svc.School]: { w: 2, h: 2, floors: 2, cost: 600, upkeep: 12, radius: 15, capacity: 0, unlock: 50 },
  [Svc.Hospital]: { w: 3, h: 2, floors: 3, cost: 1500, upkeep: 30, radius: 19, capacity: 0, unlock: 300 },
  [Svc.Police]: { w: 2, h: 2, floors: 2, cost: 700, upkeep: 15, radius: 16, capacity: 0, unlock: 120 },
  [Svc.Fire]: { w: 2, h: 2, floors: 2, cost: 700, upkeep: 15, radius: 16, capacity: 0, unlock: 120 },
  [Svc.Park]: { w: 2, h: 2, floors: 0, cost: 200, upkeep: 3, radius: 9, capacity: 0, unlock: 0 },
  [Svc.Power]: { w: 3, h: 3, floors: 2, cost: 2000, upkeep: 40, radius: 0, capacity: 150, unlock: 0 },
  [Svc.Water]: { w: 2, h: 2, floors: 2, cost: 800, upkeep: 15, radius: 0, capacity: 100, unlock: 0 },
};

/** Services that cover an area. Order = index used in stats.cover. */
export const COVER_SVCS: Svc[] = [Svc.School, Svc.Hospital, Svc.Police, Svc.Fire, Svc.Park];

export const BASE_SUPPLY = 50; // free power + water from the outside grid

export const ZONE_PAINT_COST = [0, 2, 3, 3, 4]; // by Zone
export const ROAD_UPKEEP: Record<number, number> = { 1: 0.5, 2: 1.2, 3: 3 };
export const MONTH_TICKS = 1200; // 5 game days of 240 ticks
export const DAYS_PER_MONTH = 5;

export const ROAD_UNLOCK: Record<number, number> = { 1: 0, 2: 100, 3: 500 };
export const ZONE_UNLOCK = [0, 0, 0, 0, 200]; // by Zone (offices later)
export const DENSITY_UNLOCK = [0, 0, 150, 800]; // by density 1..3

export const LEVELS = [
  { key: 'village', at: 0 },
  { key: 'smalltown', at: 150 },
  { key: 'town', at: 600 },
  { key: 'city', at: 2500 },
  { key: 'metropolis', at: 10000 },
];

export function levelOf(pop: number): { idx: number; progress: number; next: number | null } {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (pop >= LEVELS[i].at) idx = i;
  const next = idx + 1 < LEVELS.length ? LEVELS[idx + 1].at : null;
  const progress = next === null ? 1 : (pop - LEVELS[idx].at) / (next - LEVELS[idx].at);
  return { idx, progress: Math.max(0, Math.min(1, progress)), next };
}

export function isDone(b: Building, tick: number): boolean {
  return tick >= b.born + b.buildTicks;
}

/** Can a service footprint go here, and which direction does its front face (towards a road)? */
export function canPlace(world: World, x: number, y: number, w: number, h: number): { ok: boolean; face: number } {
  const bad = { ok: false, face: 0 };
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      if (!world.inBounds(xx, yy)) return bad;
      const i = world.idx(xx, yy);
      if (world.terrain[i] === Terrain.Water || world.roads[i] !== RoadType.None || world.bAt[i] !== 0) return bad;
    }
  const sides: [number, () => boolean][] = [
    [0, () => rangeHasRoad(world, x + w, y, 1, h)],
    [1, () => rangeHasRoad(world, x, y + h, w, 1)],
    [2, () => rangeHasRoad(world, x - 1, y, 1, h)],
    [3, () => rangeHasRoad(world, x, y - 1, w, 1)],
  ];
  for (const [face, test] of sides) if (test()) return { ok: true, face };
  return bad;
}

function rangeHasRoad(world: World, x: number, y: number, w: number, h: number): boolean {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (world.roadAt(xx, yy) !== RoadType.None) return true;
  return false;
}

/** 1 where a completed service building of this kind reaches the tile. */
export function coverageMap(world: World, svc: Svc, tick: number): Uint8Array {
  const out = new Uint8Array(world.size * world.size);
  const r = SVC_DEFS[svc].radius;
  if (!r) return out;
  for (const b of world.buildings.values()) {
    if (b.svc !== svc || !isDone(b, tick)) continue;
    stampDisc(world, out, b.x + b.w / 2, b.y + b.h / 2, r);
  }
  return out;
}

export function stampDisc(world: World, out: Uint8Array, cx: number, cy: number, r: number): void {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(world.size - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(world.size - 1, Math.ceil(cy + r));
  const r2 = r * r;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r2) out[world.idx(x, y)] = 1;
    }
}

export { DX, DY };
