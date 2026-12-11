import * as THREE from 'three';
import { World } from '../core/world';

/** Translucent per-tile tint (service coverage overlay and placement radius preview). */
export class TileTint {
  readonly mesh: THREE.InstancedMesh;
  private readonly world: World;

  constructor(world: World, opacity: number, y: number, order: number) {
    this.world = world;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    const cap = world.size * world.size;
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.position.y = y;
    this.mesh.count = 0;
  }

  clear(): void {
    this.mesh.count = 0;
  }

  /** Tint every tile where map[i] is non-zero. */
  setMap(map: Uint8Array, hex: string): void {
    const w = this.world;
    const m = new THREE.Matrix4();
    const c = new THREE.Color(hex);
    let n = 0;
    for (let i = 0; i < map.length; i++) {
      if (!map[i]) continue;
      m.makeTranslation((i % w.size) + 0.5, 0, Math.floor(i / w.size) + 0.5);
      this.mesh.setMatrixAt(n, m);
      this.mesh.setColorAt(n, c);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
