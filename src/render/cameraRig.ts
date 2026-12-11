import * as THREE from 'three';

/** Orbit camera around a ground target with smoothing. */
export class CameraRig {
  readonly target = new THREE.Vector3();
  yaw = Math.PI / 4;
  pitch = 0.92;
  dist = 46;

  private tTarget = new THREE.Vector3();
  private tYaw = this.yaw;
  private tPitch = this.pitch;
  private tDist = this.dist;
  private readonly keys = new Set<string>();
  private readonly mapSize: number;

  static readonly MIN_DIST = 7;
  static readonly MAX_DIST = 230;
  static readonly MIN_PITCH = 0.32;
  static readonly MAX_PITCH = 1.38;

  constructor(mapSize: number, startX: number, startY: number) {
    this.mapSize = mapSize;
    this.target.set(startX, 0, startY);
    this.tTarget.copy(this.target);
  }

  bindKeys(): void {
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private get right(): [number, number] {
    return [Math.cos(this.tYaw), -Math.sin(this.tYaw)];
  }
  private get forward(): [number, number] {
    return [-Math.sin(this.tYaw), -Math.cos(this.tYaw)];
  }

  /** Grab-the-ground drag in screen pixels. */
  dragPan(dx: number, dy: number): void {
    const k = this.tDist * 0.0014;
    const [rx, rz] = this.right;
    const [fx, fz] = this.forward;
    const ky = k / Math.max(0.35, Math.sin(this.tPitch));
    this.tTarget.x += -rx * dx * k + fx * dy * ky;
    this.tTarget.z += -rz * dx * k + fz * dy * ky;
    this.clampTarget();
  }

  dragRotate(dx: number, dy: number): void {
    this.tYaw -= dx * 0.006;
    this.tPitch = THREE.MathUtils.clamp(this.tPitch + dy * 0.004, CameraRig.MIN_PITCH, CameraRig.MAX_PITCH);
  }

  rotateBy(a: number): void {
    this.tYaw += a;
  }

  zoomBy(factor: number): void {
    this.tDist = THREE.MathUtils.clamp(this.tDist * factor, CameraRig.MIN_DIST, CameraRig.MAX_DIST);
  }

  private clampTarget(): void {
    const m = this.mapSize;
    this.tTarget.x = THREE.MathUtils.clamp(this.tTarget.x, 0, m);
    this.tTarget.z = THREE.MathUtils.clamp(this.tTarget.z, 0, m);
  }

  update(dt: number): void {
    // keyboard
    let mx = 0;
    let mz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (mx || mz) {
      const sp = this.tDist * 0.9 * dt * (this.keys.has('ShiftLeft') ? 2 : 1);
      const [rx, rz] = this.right;
      const [fx, fz] = this.forward;
      this.tTarget.x += (rx * mx + fx * mz) * sp;
      this.tTarget.z += (rz * mx + fz * mz) * sp;
      this.clampTarget();
    }
    if (this.keys.has('KeyQ')) this.tYaw += 1.6 * dt;
    if (this.keys.has('KeyE')) this.tYaw -= 1.6 * dt;

    const a = 1 - Math.exp(-dt * 12);
    this.target.lerp(this.tTarget, a);
    this.yaw += (this.tYaw - this.yaw) * a;
    this.pitch += (this.tPitch - this.pitch) * a;
    this.dist += (this.tDist - this.dist) * a;
  }

  apply(cam: THREE.PerspectiveCamera): void {
    const cp = Math.cos(this.pitch);
    cam.position.set(
      this.target.x + this.dist * cp * Math.sin(this.yaw),
      this.dist * Math.sin(this.pitch),
      this.target.z + this.dist * cp * Math.cos(this.yaw),
    );
    cam.lookAt(this.target);
  }
}
