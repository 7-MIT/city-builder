import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash2 } from '../core/noise';
import { World } from '../core/world';

function treeGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.05, 0.07, 0.35, 5).toNonIndexed();
  trunk.translate(0, 0.175, 0);
  const lower = new THREE.ConeGeometry(0.3, 0.6, 6).toNonIndexed();
  lower.translate(0, 0.62, 0);
  const upper = new THREE.ConeGeometry(0.21, 0.5, 6).toNonIndexed();
  upper.translate(0, 0.98, 0);
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.getAttribute('position').count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  };
  paint(trunk, '#6b4b32');
  paint(lower, '#ffffff');
  paint(upper, '#ffffff');
  return mergeGeometries([trunk, lower, upper])!;
}

const TINTS = ['#6fae52', '#7dbb5a', '#5fa356', '#8cc263', '#68a850'].map((h) => new THREE.Color(h));

export class Trees {
  readonly mesh: THREE.InstancedMesh;
  private readonly world: World;
  private version = -1;
  private readonly perTile = 2;

  constructor(world: World) {
    this.world = world;
    const cap = world.size * world.size * this.perTile;
    this.mesh = new THREE.InstancedMesh(
      treeGeometry(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
      cap,
    );
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  sync(): void {
    const w = this.world;
    if (w.forestVersion === this.version) return;
    this.version = w.forestVersion;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    let n = 0;
    for (let y = 0; y < w.size; y++) {
      for (let x = 0; x < w.size; x++) {
        if (!w.forest[w.idx(x, y)]) continue;
        for (let k = 0; k < this.perTile; k++) {
          const h = hash2(x * 3 + k, y * 7 + k, 41);
          if (k === 1 && h < 0.35) continue;
          p.set(x + 0.2 + hash2(x, y, 50 + k) * 0.6, 0, y + 0.2 + hash2(x, y, 60 + k) * 0.6);
          const s = 0.8 + hash2(x, y, 70 + k) * 0.9;
          sc.set(s, s * (0.9 + h * 0.5), s);
          e.set(0, h * 6.28, 0);
          q.setFromEuler(e);
          m.compose(p, q, sc);
          this.mesh.setMatrixAt(n, m);
          this.mesh.setColorAt(n, TINTS[Math.floor(h * TINTS.length) % TINTS.length]);
          n++;
        }
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
