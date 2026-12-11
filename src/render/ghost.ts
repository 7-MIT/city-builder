import * as THREE from 'three';

const OK = new THREE.Color('#5fd36b');
const BAD = new THREE.Color('#e5564a');
const NEUTRAL = new THREE.Color('#ffffff');

/** Pooled translucent tile markers (green = allowed, red = blocked). */
export class Ghost {
  readonly mesh: THREE.InstancedMesh;
  private readonly cap = 8192;

  constructor() {
    const geo = new THREE.BoxGeometry(0.96, 0.04, 0.96);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.cap);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.count = 0;
  }

  clear(): void {
    this.mesh.count = 0;
  }

  set(tiles: { x: number; y: number; ok: boolean | null }[]): void {
    const m = new THREE.Matrix4();
    const n = Math.min(tiles.length, this.cap);
    for (let i = 0; i < n; i++) {
      const t = tiles[i];
      m.makeTranslation(t.x + 0.5, 0.11, t.y + 0.5);
      this.mesh.setMatrixAt(i, m);
      this.mesh.setColorAt(i, t.ok === null ? NEUTRAL : t.ok ? OK : BAD);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
