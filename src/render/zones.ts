import * as THREE from 'three';
import { World, Zone } from '../core/world';

const COLORS: Record<number, string> = {
  [Zone.Housing]: '#5fbf6a',
  [Zone.Shops]: '#4a9fd8',
  [Zone.Industry]: '#e3a638',
  [Zone.Offices]: '#9a74d6',
};

export const ZONE_HEX = COLORS;

/** Painted-zone tint, one translucent tile per zoned cell; stronger while the zone tool is active. */
export class ZoneOverlay {
  readonly mesh: THREE.InstancedMesh;
  private readonly world: World;
  private version = -1;
  private bversion = -1;
  private readonly mat: THREE.MeshBasicMaterial;

  constructor(world: World) {
    this.world = world;
    const geo = new THREE.PlaneGeometry(0.94, 0.94);
    geo.rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: false,
    });
    const cap = world.size * world.size;
    this.mesh = new THREE.InstancedMesh(geo, this.mat, cap);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.count = 0;
  }

  setStrength(active: boolean): void {
    this.mat.opacity = active ? 0.62 : 0.3;
  }

  sync(): void {
    const w = this.world;
    if (w.zoneVersion === this.version && w.buildingVersion === this.bversion) return;
    this.version = w.zoneVersion;
    this.bversion = w.buildingVersion;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let n = 0;
    for (let y = 0; y < w.size; y++) {
      for (let x = 0; x < w.size; x++) {
        const i = w.idx(x, y);
        const z = w.zones[i];
        if (!z || w.bAt[i]) continue; // tint only tiles that are still free
        m.makeTranslation(x + 0.5, 0.03, y + 0.5);
        this.mesh.setMatrixAt(n, m);
        c.set(COLORS[z]).multiplyScalar(0.7 + 0.15 * w.density[i]);
        this.mesh.setColorAt(n, c);
        n++;
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
