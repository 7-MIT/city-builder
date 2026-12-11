// Headless simulation checks:  npm test
import { RoadType, Zone, DX, DY } from '../core/world';
import { Sim } from './sim';
import { Svc, SVC_DEFS } from '../core/services';

function build(seed: number, mode: 'standard' | 'sandbox' = 'sandbox'): Sim {
  const sim = new Sim(64, seed, mode);
  const w = sim.world;
  // Find a dry stretch near the middle-left and lay a grid of streets.
  const roads: number[] = [];
  const main = mode === 'sandbox' ? RoadType.Avenue : RoadType.Street;
  for (let x = 8; x <= 44; x++) roads.push(x, 14, main, x, 26, RoadType.Street);
  for (let y = 14; y <= 26; y++) roads.push(14, y, RoadType.Street, 30, y, RoadType.Street, 44, y, RoadType.Street);
  sim.apply({ t: 'roads', tiles: roads });
  const zoneRect = (x0: number, y0: number, x1: number, y1: number, z: Zone, d: number) => {
    const tiles: number[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push(x, y);
    sim.apply({ t: 'zone', tiles, zone: z, density: d });
  };
  zoneRect(15, 15, 29, 19, Zone.Housing, 1);
  zoneRect(15, 21, 29, 25, Zone.Housing, mode === 'sandbox' ? 2 : 1);
  zoneRect(31, 15, 43, 19, Zone.Shops, mode === 'sandbox' ? 2 : 1);
  zoneRect(31, 21, 43, 25, Zone.Industry, 1);
  if (mode === 'sandbox') zoneRect(9, 15, 13, 25, Zone.Offices, 3);
  void w;
  return sim;
}

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

const a = build(7);
for (let i = 0; i < 9000; i++) a.step();
const w = a.world;
const s = a.stats();
console.log('stats', JSON.stringify(s));
assert(w.buildings.size > 20, `expected >20 buildings, got ${w.buildings.size}`);
assert(s.pop > 0, 'population should be > 0');

// integrity: no overlap, matching zone, no road under building, road adjacency
const seen = new Int32Array(w.size * w.size);
for (const b of w.buildings.values()) {
  let adj = false;
  for (let y = b.y; y < b.y + b.h; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = w.idx(x, y);
      assert(seen[i] === 0, `overlap at ${x},${y}`);
      seen[i] = b.id;
      assert(w.bAt[i] === b.id, 'bAt mismatch');
      assert(w.zones[i] === b.zone, `zone mismatch for building ${b.id}`);
      assert(w.roads[i] === 0, 'building on road');
      for (let d = 0; d < 4; d++) if (w.roadAt(x + DX[d], y + DY[d]) !== RoadType.None) adj = true;
    }
  assert(adj, `building ${b.id} has no adjacent road`);
}

// determinism
const b2 = build(7);
for (let i = 0; i < 9000; i++) b2.step();
assert(a.hash() === b2.hash(), 'same seed must give identical result');

// bulldoze a building then its road
const first = [...w.buildings.values()][0];
a.flush();
a.apply({ t: 'bulldoze', tiles: [first.x, first.y] });
const p = a.flush();
assert(!!p && p.remove.includes(first.id), 'bulldoze should remove the building');
assert(!w.buildings.has(first.id), 'building must be gone from world');

// roads cannot be placed on buildings
const other = [...w.buildings.values()][0];
a.apply({ t: 'roads', tiles: [other.x, other.y, RoadType.Street] });
assert(w.roads[w.idx(other.x, other.y)] === 0, 'road must not overwrite a building');

// ---- standard mode: money, unlocks, services, utilities ----
{
  const sim = build(11, 'standard');
  const m0 = sim.money;
  assert(m0 < 25000, `building roads/zones must cost money (left ${m0})`);
  const w2 = sim.world;
  // unaffordable action is rejected as a whole
  const poor = new Sim(64, 3, 'standard');
  poor.money = 5;
  const rej = poor.apply({ t: 'roads', tiles: [20, 20, 1, 21, 20, 1, 22, 20, 1] });
  assert(rej?.reason === 'funds', 'should reject for lack of funds');
  assert(poor.world.roads[poor.world.idx(20, 20)] === 0, 'rejected action must not change the world');
  // locked content
  const lock = new Sim(64, 3, 'standard');
  assert(lock.apply({ t: 'place', svc: Svc.Hospital, x: 5, y: 5, w: 3, h: 2 })?.reason === 'locked', 'hospital should be locked at start');
  assert(lock.apply({ t: 'roads', tiles: [20, 20, 3] })?.reason === 'locked', 'highway should be locked at start');
  for (let i = 0; i < 12000; i++) sim.step();
  const s2 = sim.stats();
  console.log('standard stats', JSON.stringify({ money: s2.money, pop: s2.pop, jobs: s2.jobs, approval: +s2.approval.toFixed(2), power: s2.power, water: s2.water, issues: s2.issues, hist: s2.history.length }));
  assert(s2.history.length >= 9, 'monthly history should accumulate');
  assert(s2.power.use > 0, 'power use should be tracked');

  // power plant fixes shortage
  const hasNoPower = [...w2.buildings.values()].some((b) => b.flags & 1);
  const sb = build(5, 'sandbox');
  for (let i = 0; i < 12000; i++) sb.step();
  const short = [...sb.world.buildings.values()].filter((b) => b.flags & 1).length;
  console.log('buildings without power before plant:', short, '(standard run:', hasNoPower, ')');
  // place a plant + water pump on free road-side tiles
  let placed = 0;
  for (const svc of [Svc.Power, Svc.Water]) {
    const d = SVC_DEFS[svc];
    outer: for (let y = 2; y < 60; y++) for (let x = 2; x < 60; x++) {
      const r = sb.apply({ t: 'place', svc, x, y, w: d.w, h: d.h });
      if (!r && sb.world.bAt[sb.world.idx(x, y)]) { placed++; break outer; }
    }
  }
  assert(placed === 2, `plant + pump should be placeable (placed ${placed})`);
  for (let i = 0; i < 600; i++) sb.step();
  const after = [...sb.world.buildings.values()].filter((b) => b.flags & 1).length;
  assert(after <= short, 'a power plant must not increase shortages');
  // service coverage raises approval
  const a0 = sb.stats().approval;
  for (const svc of [Svc.School, Svc.Police, Svc.Fire, Svc.Park]) {
    const d = SVC_DEFS[svc];
    outer2: for (let y = 2; y < 60; y++) for (let x = 2; x < 60; x++) {
      const r = sb.apply({ t: 'place', svc, x, y, w: d.w, h: d.h });
      if (!r && sb.world.bAt[sb.world.idx(x, y)]) break outer2;
    }
  }
  for (let i = 0; i < 900; i++) sb.step();
  const a1 = sb.stats().approval;
  console.log('approval before/after services', a0.toFixed(2), a1.toFixed(2));
  assert(a1 >= a0 - 0.01, 'services must not lower approval');
  // loan
  const ln = new Sim(64, 3, 'standard');
  ln.apply({ t: 'loan', delta: 10000 });
  assert(ln.loan === 10000 && ln.money === 35000, 'loan should add money');
  assert(ln.apply({ t: 'loan', delta: 60000 })?.reason === 'loan', 'loan cap');
  ln.apply({ t: 'loan', delta: -4000 });
  assert(ln.loan === 6000, 'repay reduces loan');
}

console.log(`OK  buildings=${w.buildings.size} pop=${s.pop} jobs=${s.jobs} hash=${a.hash()}`);
