import * as THREE from 'three';
import { Svc } from '../core/services';
import { Building, Roof, World, Zone } from '../core/world';

const FLOOR_H = 0.4;
const INSET = 0.07;

const WALLS: Record<number, string[]> = {
  [Zone.Housing]: ['#f2e3c6', '#e9c9a4', '#d9a68a', '#f4d9d0', '#cfd8c4', '#e8d5a8', '#c9b79c', '#dfe3e8'],
  [Zone.Shops]: ['#f0d8a8', '#e8b98a', '#d8e0c0', '#f2c9c0', '#c8dcec', '#f4e6b8', '#e0c0d8', '#c2e0d0'],
  [Zone.Industry]: ['#c9c2b4', '#b3aca0', '#d5c3a0', '#a8b0b8', '#c7a28a', '#bdbdb0', '#9fa8a0', '#d0b890'],
  [Zone.Offices]: ['#b9d3e3', '#a6c4d8', '#d6dee6', '#9fb7c9', '#c5d0da', '#b0c9c4', '#c8c8d8', '#aac0d6'],
};
const ROOFS = ['#b5533c', '#8a3f33', '#a85d3a', '#6b4b45', '#7a6f66', '#9b4a3a'];

const WALL_C: Record<number, THREE.Color[]> = {};
for (const z of Object.keys(WALLS)) WALL_C[+z] = WALLS[+z].map((h) => new THREE.Color(h));
const ROOF_C = ROOFS.map((h) => new THREE.Color(h));
const SVC_WALL: Record<number, THREE.Color> = {
  [Svc.School]: new THREE.Color('#f2d27a'), [Svc.Hospital]: new THREE.Color('#f4f1ea'), [Svc.Police]: new THREE.Color('#9db7d6'),
  [Svc.Fire]: new THREE.Color('#e3ddd0'), [Svc.Park]: new THREE.Color('#86c56c'), [Svc.Power]: new THREE.Color('#bfc2c4'), [Svc.Water]: new THREE.Color('#a9cde0'),
};
const SVC_ROOF: Record<number, THREE.Color> = {
  [Svc.School]: new THREE.Color('#c8643c'), [Svc.Hospital]: new THREE.Color('#d9534f'), [Svc.Police]: new THREE.Color('#3f5f8f'),
  [Svc.Fire]: new THREE.Color('#c0392b'), [Svc.Park]: new THREE.Color('#4f9a4a'), [Svc.Power]: new THREE.Color('#e0b030'), [Svc.Water]: new THREE.Color('#3d7fa6'),
};

function gableGeometry(): THREE.BufferGeometry {
  const v: number[] = [];
  const tri = (...p: number[]) => v.push(...p);
  // ridge along x, base y=0, ridge y=1
  tri(-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0);
  tri(-0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0);
  tri(0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0);
  tri(0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0);
  tri(0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0);
  tri(-0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/** Instanced box/roof batch with a shared slot index across all batches. */
class Batch {
  mesh: THREE.InstancedMesh;
  constructor(private readonly parent: THREE.Group, private readonly geo: THREE.BufferGeometry, private readonly mat: THREE.Material, private cap: number, private readonly shadow: boolean) {
    this.mesh = this.make(cap);
  }
  private make(cap: number): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, cap);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.castShadow = this.shadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    this.parent.add(m);
    return m;
  }
  grow(cap: number): void {
    const old = this.mesh;
    const next = this.make(cap);
    (next.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
    (next.instanceColor!.array as Float32Array).set(old.instanceColor!.array as Float32Array);
    next.count = old.count;
    next.instanceMatrix.needsUpdate = true;
    next.instanceColor!.needsUpdate = true;
    this.parent.remove(old);
    old.dispose();
    this.mesh = next;
    this.cap = cap;
  }
  get capacity(): number {
    return this.cap;
  }
}

/** Shared night factor for lit windows (driven by the day/night cycle in step 5). */
export const nightUniform = { value: 0 };

function bodyMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = nightUniform;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalPos;\nvarying vec3 vSizeV;\nvarying vec3 vNrm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSizeV = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLocalPos = position;
        vNrm = normal;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNight;
        varying vec3 vLocalPos;
        varying vec3 vSizeV;
        varying vec3 vNrm;
        float cbHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float gWin = 0.0;
        float gLit = 0.0;
        {
          vec3 an = abs(vNrm);
          if (an.y < 0.5) {
            bool faceX = an.x > an.z;
            float lenAlong = faceX ? vSizeV.z : vSizeV.x;
            float coord = (faceX ? vLocalPos.z : vLocalPos.x) + 0.5;
            float nx = max(1.0, floor(lenAlong / 0.42));
            vec2 uv = vec2(coord * nx, vLocalPos.y * vSizeV.y / 0.4);
            vec2 f = fract(uv);
            float inX = step(0.2, f.x) * step(f.x, 0.8);
            float inY = step(0.28, f.y) * step(f.y, 0.78);
            gWin = inX * inY * step(0.3, uv.y);
            gLit = step(0.45, cbHash(floor(uv) + floor(vSizeV.xz * 7.0)));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.27, 0.35), gWin * 0.85);
          }
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * gWin * gLit * uNight * 1.6;`,
      );
  };
  mat.customProgramCacheKey = () => 'cb-body-windows-v1';
  return mat;
}

/** All buildings: one shared slot per building across body / roof batches. */
export class Buildings {
  readonly group = new THREE.Group();
  private readonly world: World;
  private readonly body: Batch;
  private readonly hip: Batch;
  private readonly gable: Batch;
  private readonly cap: Batch;
  private readonly slot = new Map<number, number>();
  readonly ids: number[] = [];
  private readonly constructing = new Set<number>();
  private version = -1;
  private known = new Set<number>();
  private readonly tmp = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly qY90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly col = new THREE.Color();

  constructor(world: World) {
    this.world = world;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
    hip.rotateY(Math.PI / 4);
    hip.translate(0, 0.5, 0);
    const roofMat = () => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, flatShading: true });
    const n0 = 2048;
    this.body = new Batch(this.group, box, bodyMaterial(), n0, true);
    this.hip = new Batch(this.group, hip, roofMat(), n0, true);
    this.gable = new Batch(this.group, gableGeometry(), roofMat(), n0, true);
    this.cap = new Batch(this.group, box.clone(), roofMat(), n0, false);
  }

  get count(): number {
    return this.ids.length;
  }

  /** Add/remove instances to match the mirrored world. */
  sync(): void {
    const w = this.world;
    if (w.buildingVersion === this.version) return;
    this.version = w.buildingVersion;
    // removed
    for (const id of [...this.known]) if (!w.buildings.has(id)) this.remove(id);
    // added
    for (const b of w.buildings.values()) if (!this.known.has(b.id)) this.add(b);
  }

  private add(b: Building): void {
    const n = this.ids.length;
    if (n >= this.body.capacity) {
      const c = this.body.capacity * 2;
      this.body.grow(c);
      this.hip.grow(c);
      this.gable.grow(c);
      this.cap.grow(c);
    }
    this.slot.set(b.id, n);
    this.ids.push(b.id);
    this.known.add(b.id);
    this.constructing.add(b.id);
    for (const bt of this.all()) bt.mesh.count = n + 1;
    this.write(n, b, 0);
  }

  private remove(id: number): void {
    const s = this.slot.get(id);
    if (s === undefined) return;
    const last = this.ids.length - 1;
    if (s !== last) {
      const moved = this.ids[last];
      for (const bt of this.all()) {
        const m = bt.mesh;
        (m.instanceMatrix.array as Float32Array).copyWithin(s * 16, last * 16, last * 16 + 16);
        (m.instanceColor!.array as Float32Array).copyWithin(s * 3, last * 3, last * 3 + 3);
      }
      this.ids[s] = moved;
      this.slot.set(moved, s);
    }
    this.ids.pop();
    this.slot.delete(id);
    this.known.delete(id);
    this.constructing.delete(id);
    for (const bt of this.all()) {
      bt.mesh.count = this.ids.length;
      bt.mesh.instanceMatrix.needsUpdate = true;
      bt.mesh.instanceColor!.needsUpdate = true;
    }
  }

  private all(): Batch[] {
    return [this.body, this.hip, this.gable, this.cap];
  }

  /** Animate construction for buildings that are still going up. */
  update(tickF: number): void {
    if (!this.constructing.size) return;
    for (const id of [...this.constructing]) {
      const b = this.world.buildings.get(id);
      const s = this.slot.get(id);
      if (!b || s === undefined) {
        this.constructing.delete(id);
        continue;
      }
      const p = Math.max(0, Math.min(1, (tickF - b.born) / b.buildTicks));
      this.write(s, b, p);
      if (p >= 1) this.constructing.delete(id);
    }
  }

  private zero(m: THREE.InstancedMesh, s: number): void {
    const a = m.instanceMatrix.array as Float32Array;
    a.fill(0, s * 16, s * 16 + 16);
    a[s * 16 + 15] = 1;
    m.instanceMatrix.needsUpdate = true;
  }

  private put(m: THREE.InstancedMesh, s: number, px: number, py: number, pz: number, sx: number, sy: number, sz: number, rotY: boolean, c: THREE.Color): void {
    this.p.set(px, py, pz);
    this.s.set(sx, sy, sz);
    this.q.copy(rotY ? this.qY90 : this.identity());
    this.tmp.compose(this.p, this.q, this.s);
    this.tmp.toArray(m.instanceMatrix.array as unknown as number[], s * 16);
    const ca = m.instanceColor!.array as Float32Array;
    ca[s * 3] = c.r;
    ca[s * 3 + 1] = c.g;
    ca[s * 3 + 2] = c.b;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor!.needsUpdate = true;
  }

  private id = new THREE.Quaternion();
  private identity(): THREE.Quaternion {
    return this.id;
  }

  /** A lawn with one bushy tree; no windows to speak of. */
  private writePark(s: number, b: Building, p: number): void {
    const cx = b.x + b.w / 2;
    const cz = b.y + b.h / 2;
    this.put(this.body.mesh, s, cx, 0, cz, b.w - 0.08, 0.06 * Math.min(1, p / 0.5), b.h - 0.08, false, SVC_WALL[Svc.Park]);
    this.zero(this.gable.mesh, s);
    this.zero(this.cap.mesh, s);
    const k = p < 0.5 ? 0 : (p - 0.5) / 0.5;
    this.zero(this.hip.mesh, s);
    if (k > 0) this.put(this.hip.mesh, s, cx, 0.06, cz, Math.min(b.w, b.h) * 0.45 * k, 1.1 * k, Math.min(b.w, b.h) * 0.45 * k, false, SVC_ROOF[Svc.Park]);
  }

  private write(s: number, b: Building, p: number): void {
    const cx = b.x + b.w / 2;
    const cz = b.y + b.h / 2;
    const w = b.w - INSET * 2;
    const d = b.h - INSET * 2;
    if (b.svc === Svc.Park) return this.writePark(s, b, p);
    const fullH = b.floors * FLOOR_H;
    const bodyP = Math.min(1, p / 0.85);
    const ease = 1 - Math.pow(1 - bodyP, 2.2);
    const h = Math.max(0.04, fullH * ease);
    const wall = b.svc ? SVC_WALL[b.svc] : WALL_C[b.zone][b.wall % 8];
    this.put(this.body.mesh, s, cx, 0, cz, w, h, d, false, wall);

    const roofP = p < 0.85 ? 0 : (p - 0.85) / 0.15;
    const rs = roofP * roofP * (3 - 2 * roofP);
    this.zero(this.hip.mesh, s);
    this.zero(this.gable.mesh, s);
    this.zero(this.cap.mesh, s);
    if (rs <= 0) return;
    const roofH = Math.min(0.9, 0.3 + 0.14 * Math.min(w, d)) * rs;
    const rc = b.svc ? SVC_ROOF[b.svc] : ROOF_C[b.roofColor % ROOF_C.length];
    if (b.roof === Roof.Hip) {
      this.put(this.hip.mesh, s, cx, fullH, cz, w + 0.1, roofH, d + 0.1, false, rc);
    } else if (b.roof === Roof.Gable) {
      // ridge parallel to the longer side; squares follow the road direction
      const ridgeAlongX = w > d + 1e-6 ? true : d > w + 1e-6 ? false : b.face === 1 || b.face === 3;
      if (ridgeAlongX) this.put(this.gable.mesh, s, cx, fullH, cz, w + 0.1, roofH, d + 0.1, false, rc);
      else this.put(this.gable.mesh, s, cx, fullH, cz, d + 0.1, roofH, w + 0.1, true, rc);
    } else {
      this.col.copy(wall).multiplyScalar(0.72);
      this.put(this.cap.mesh, s, cx, fullH, cz, w + 0.06, 0.07 * rs, d + 0.06, false, this.col);
    }
  }
}
