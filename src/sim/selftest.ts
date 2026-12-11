// Headless simulation checks:  npm test
import { RoadType, Zone, DX, DY } from '../core/world';
import { Sim } from './sim';

function build(seed: number): Sim {
  const sim = new Sim(64, seed);
  const w = sim.world;
  // Find a dry stretch near the middle-left and lay a grid of streets.
  const roads: number[] = [];
  for (let x = 8; x <= 44; x++) roads.push(x, 14, RoadType.Avenue, x, 26, RoadType.Street);
  for (let y = 14; y <= 26; y++) roads.push(14, y, RoadType.Street, 30, y, RoadType.Street, 44, y, RoadType.Street);
  sim.apply({ t: 'roads', tiles: roads });
  const zoneRect = (x0: number, y0: number, x1: number, y1: number, z: Zone, d: number) => {
    const tiles: number[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push(x, y);
    sim.apply({ t: 'zone', tiles, zone: z, density: d });
  };
  zoneRect(15, 15, 29, 19, Zone.Housing, 1);
  zoneRect(15, 21, 29, 25, Zone.Housing, 2);
  zoneRect(31, 15, 43, 19, Zone.Shops, 2);
  zoneRect(31, 21, 43, 25, Zone.Industry, 1);
  zoneRect(9, 15, 13, 25, Zone.Offices, 3);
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

console.log(`OK  buildings=${w.buildings.size} pop=${s.pop} jobs=${s.jobs} hash=${a.hash()}`);
