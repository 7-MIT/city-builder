import * as THREE from 'three';
import { DX, DY, ROAD_SPECS, RoadType, World } from '../core/world';

const ASPHALT: Record<number, string> = { [RoadType.Street]: '#5b5e63', [RoadType.Avenue]: '#4d5055', [RoadType.Highway]: '#3f4247' };
const WALK: Record<number, string> = { [RoadType.Street]: '#cfc8b8', [RoadType.Avenue]: '#c7c0b0', [RoadType.Highway]: '#9a9ea3' };
const WHITE = '#f2efe6';
const YELLOW = '#e8b83c';

const Y_ASPH = 0.062;
const Y_MARK = 0.075;

/** Growable instanced box: unit cube, per-instance scale/position/colour written directly. */
class BoxBatch {
  mesh: THREE.InstancedMesh;
  n = 0;
  private cap = 0;
  private readonly geo = new THREE.BoxGeometry(1, 1, 1);
  private readonly mat: THREE.Material;
  private readonly parent: THREE.Group;
  private readonly receive: boolean;

  constructor(parent: THREE.Group, mat: THREE.Material, receive: boolean) {
    this.parent = parent;
    this.mat = mat;
    this.receive = receive;
    this.mesh = this.alloc(1024);
  }

  private alloc(cap: number): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, cap);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.receiveShadow = this.receive;
    m.frustumCulled = false;
    m.count = 0;
    this.cap = cap;
    this.parent.add(m);
    return m;
  }

  begin(needed: number): void {
    if (needed > this.cap) {
      this.parent.remove(this.mesh);
      this.mesh.dispose();
      let c = this.cap;
      while (c < needed) c *= 2;
      this.mesh = this.alloc(c);
    }
    this.n = 0;
  }

  put(px: number, py: number, pz: number, sx: number, sy: number, sz: number, color: THREE.Color): void {
    const a = this.mesh.instanceMatrix.array as Float32Array;
    const o = this.n * 16;
    a[o] = sx; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = sz; a[o + 11] = 0;
    a[o + 12] = px; a[o + 13] = py; a[o + 14] = pz; a[o + 15] = 1;
    const ca = this.mesh.instanceColor!.array as Float32Array;
    ca[this.n * 3] = color.r; ca[this.n * 3 + 1] = color.g; ca[this.n * 3 + 2] = color.b;
    this.n++;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

export class Roads {
  readonly group = new THREE.Group();
  private readonly world: World;
  private version = -1;
  private readonly walk: BoxBatch;
  private readonly asphalt: BoxBatch;
  private readonly marks: BoxBatch;
  private readonly cAsphalt: Record<number, THREE.Color> = {};
  private readonly cWalk: Record<number, THREE.Color> = {};
  private readonly cWhite = new THREE.Color(WHITE);
  private readonly cYellow = new THREE.Color(YELLOW);

  constructor(world: World) {
    this.world = world;
    const std = (rough: number) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0 });
    this.walk = new BoxBatch(this.group, std(0.95), true);
    this.asphalt = new BoxBatch(this.group, std(0.9), true);
    this.marks = new BoxBatch(this.group, std(0.7), false);
    for (const k of [RoadType.Street, RoadType.Avenue, RoadType.Highway]) {
      this.cAsphalt[k] = new THREE.Color(ASPHALT[k]);
      this.cWalk[k] = new THREE.Color(WALK[k]);
    }
  }

  sync(): void {
    const w = this.world;
    if (w.roadVersion === this.version) return;
    this.version = w.roadVersion;
    let r = 0;
    for (let i = 0; i < w.roads.length; i++) if (w.roads[i]) r++;
    this.walk.begin(r);
    this.asphalt.begin(r * 5);
    this.marks.begin(r * 12);

    for (let y = 0; y < w.size; y++) {
      for (let x = 0; x < w.size; x++) {
        const type = w.roadAt(x, y);
        if (type === RoadType.None) continue;
        this.tile(x, y, type, w.roadMask(x, y));
      }
    }
    this.walk.end();
    this.asphalt.end();
    this.marks.end();
  }

  private tile(x: number, y: number, type: RoadType, mask: number): void {
    const cx = x + 0.5;
    const cz = y + 0.5;
    const wd = ROAD_SPECS[type as 1 | 2 | 3].width;
    this.walk.put(cx, 0.025, cz, 1, 0.05, 1, this.cWalk[type]);
    const ca = this.cAsphalt[type];

    let arms = 0;
    for (let d = 0; d < 4; d++) if (mask & (1 << d)) arms++;

    // Straight pieces are a single slab (no internal seams); everything else = centre square + abutting arms.
    if (mask === 0b0101) {
      this.asphalt.put(cx, Y_ASPH - 0.01, cz, 1, 0.02, wd, ca);
    } else if (mask === 0b1010) {
      this.asphalt.put(cx, Y_ASPH - 0.01, cz, wd, 0.02, 1, ca);
    } else {
      this.asphalt.put(cx, Y_ASPH - 0.01, cz, wd, 0.02, wd, ca);
      const armLen = 0.5 - wd / 2;
      const armMid = (0.5 + wd / 2) / 2;
      for (let d = 0; d < 4; d++) {
        if (!(mask & (1 << d))) continue;
        const horiz = DX[d] !== 0;
        this.asphalt.put(cx + DX[d] * armMid, Y_ASPH - 0.01, cz + DY[d] * armMid, horiz ? armLen : wd, 0.02, horiz ? wd : armLen, ca);
      }
    }
    if (arms > 2) return; // junctions stay unmarked for now

    // lane markings per arm (centre → edge)
    for (let d = 0; d < 4; d++) {
      if (!(mask & (1 << d))) continue;
      const horiz = DX[d] !== 0;
      const mx = (len: number, from: number) => cx + DX[d] * (from + len / 2);
      const mz = (len: number, from: number) => cz + DY[d] * (from + len / 2);
      const line = (from: number, len: number, off: number, thick: number, color: THREE.Color) => {
        const px = horiz ? mx(len, from) : cx + off;
        const pz = horiz ? cz + off : mz(len, from);
        this.marks.put(px, Y_MARK, pz, horiz ? len : thick, 0.01, horiz ? thick : len, color);
      };
      if (type === RoadType.Street) {
        line(0.06, 0.32, 0, 0.035, this.cWhite);
      } else if (type === RoadType.Avenue) {
        line(0, 0.5, -0.03, 0.025, this.cYellow);
        line(0, 0.5, 0.03, 0.025, this.cYellow);
      } else {
        line(0.04, 0.32, 0, 0.035, this.cWhite);
        line(0, 0.5, -(wd / 2 - 0.05), 0.03, this.cWhite);
        line(0, 0.5, wd / 2 - 0.05, 0.03, this.cWhite);
      }
    }
  }
}

