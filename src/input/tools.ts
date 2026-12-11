import * as THREE from 'three';
import { ROAD_SPECS, RoadType, Zone } from '../core/world';
import { SVC_DEFS, ZONE_PAINT_COST, canPlace } from '../core/services';
import type { SimClient } from '../game/client';
import { CameraRig } from '../render/cameraRig';
import { Ghost } from '../render/ghost';

export type ToolKind = 'select' | 'road' | 'zone' | 'place' | 'bulldoze';

export interface ToolState {
  kind: ToolKind;
  road: Exclude<RoadType, RoadType.None>;
  zone: Exclude<Zone, Zone.None>;
  density: 1 | 2 | 3;
  svc: number;
  rot: boolean;
  cat: 'services' | 'parks' | 'utilities';
}

type Tile = { x: number; y: number };

/** L-shaped drag path: dominant axis first, so corners/junctions appear on their own. */
export function dragPath(a: Tile, b: Tile, flip: boolean): Tile[] {
  const out: Tile[] = [];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const horizFirst = flip ? Math.abs(dx) < Math.abs(dy) : Math.abs(dx) >= Math.abs(dy);
  const seen = new Set<number>();
  const push = (x: number, y: number) => {
    const k = y * 100000 + x;
    if (!seen.has(k)) {
      seen.add(k);
      out.push({ x, y });
    }
  };
  if (horizFirst) {
    for (let i = 0; i <= Math.abs(dx); i++) push(a.x + i * sx, a.y);
    for (let j = 0; j <= Math.abs(dy); j++) push(b.x, a.y + j * sy);
  } else {
    for (let j = 0; j <= Math.abs(dy); j++) push(a.x, a.y + j * sy);
    for (let i = 0; i <= Math.abs(dx); i++) push(a.x + i * sx, b.y);
  }
  return out;
}

export class Input {
  readonly state: ToolState = { kind: 'road', road: RoadType.Street, zone: Zone.Housing, density: 1, svc: 1, rot: false, cat: 'services' };
  onChange: (() => void) | null = null;
  onTooltip: ((info: { n: number; cost: number } | null, x: number, y: number) => void) | null = null;
  onPick: ((x: number, y: number) => void) | null = null;
  /** Radius preview for the service being placed (read each frame by the renderer). */
  preview: { cx: number; cy: number; r: number; svc: number } | null = null;
  private downX = 0;
  private downY = 0;
  onTile: ((x: number, y: number) => void) | null = null;

  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly ndc = new THREE.Vector2();
  private readonly hit = new THREE.Vector3();

  private hover: Tile | null = null;
  private start: Tile | null = null;
  private mode: 'none' | 'pan' | 'rotate' | 'draw' = 'none';
  private lastX = 0;
  private lastY = 0;
  private spaceDown = false;
  private flip = false;
  private get world() { return this.client.world; }
  private readonly touches = new Map<number, { x: number; y: number }>();
  private pinch: { dist: number; ang: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly client: SimClient,
    private readonly cam: THREE.PerspectiveCamera,
    private readonly rig: CameraRig,
    private readonly ghost: Ghost,
  ) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.rig.zoomBy(Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.04 : 0.0013)));
    }, { passive: false });
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.spaceDown = false;
      if (e.code === 'AltLeft' || e.code === 'AltRight') {
        this.flip = false;
        this.refreshGhost();
      }
    });
  }

  setTool(kind: ToolKind): void {
    this.state.kind = kind;
    this.cancel();
    this.onChange?.();
  }

  setRoad(type: ToolState['road']): void {
    this.state.road = type;
    this.state.kind = 'road';
    this.cancel();
    this.onChange?.();
  }

  setPlace(svc: number, cat?: ToolState['cat']): void {
    this.state.svc = svc;
    if (cat) this.state.cat = cat;
    this.state.kind = 'place';
    this.cancel();
    this.onChange?.();
  }

  setZone(z: ToolState['zone']): void {
    this.state.zone = z;
    this.state.kind = 'zone';
    this.cancel();
    this.onChange?.();
  }

  setDensity(d: 1 | 2 | 3): void {
    this.state.density = d;
    this.state.kind = 'zone';
    this.onChange?.();
  }

  onSpeedKey: ((key: 'pause' | 'faster' | 'slower') => void) | null = null;

  private key(e: KeyboardEvent): void {
    if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
    switch (e.code) {
      case 'Space': this.spaceDown = true; e.preventDefault(); break;
      case 'KeyT': this.setTool('road'); break;
      case 'KeyZ': this.setTool('zone'); break;
      case 'KeyR': if (this.state.kind === 'place') { this.state.rot = !this.state.rot; this.updateHoverGhost(); } break;
      case 'KeyB': this.setTool('bulldoze'); break;
      case 'KeyP': this.onSpeedKey?.('pause'); break;
      case 'Equal': case 'NumpadAdd': this.onSpeedKey?.('faster'); break;
      case 'Minus': case 'NumpadSubtract': this.onSpeedKey?.('slower'); break;
      case 'Tab': if (this.state.kind === 'zone') { e.preventDefault(); this.setDensity((this.state.density % 3 + 1) as 1 | 2 | 3); } break;
      case 'KeyV': this.setTool('select'); break;
      case 'Escape': if (this.mode === 'draw') this.cancel(); else if (this.state.kind !== 'select') this.setTool('select'); else this.onSpeedKey?.('pause'); break;
      case 'Digit1': if (this.state.kind === 'road') this.setRoad(RoadType.Street); else if (this.state.kind === 'zone') this.setZone(Zone.Housing); break;
      case 'Digit2': if (this.state.kind === 'road') this.setRoad(RoadType.Avenue); else if (this.state.kind === 'zone') this.setZone(Zone.Shops); break;
      case 'Digit3': if (this.state.kind === 'road') this.setRoad(RoadType.Highway); else if (this.state.kind === 'zone') this.setZone(Zone.Industry); break;
      case 'Digit4': if (this.state.kind === 'zone') this.setZone(Zone.Offices); break;
      case 'AltLeft': case 'AltRight': this.flip = true; this.refreshGhost(); e.preventDefault(); break;
    }
  }

  private cancel(): void {
    this.mode = 'none';
    this.start = null;
    this.ghost.clear();
    this.preview = null;
    this.onTooltip?.(null, 0, 0);
    this.updateHoverGhost();
  }

  /** Ground tile under pointer, or null if the ray misses the map. */
  pick(clientX: number, clientY: number): Tile | null {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.cam);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return null;
    const x = Math.floor(this.hit.x);
    const y = Math.floor(this.hit.z);
    return this.world.inBounds(x, y) ? { x, y } : null;
  }

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.downX = e.clientX;
    this.downY = e.clientY;
    if (e.pointerType === 'touch') {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size === 2) {
        this.cancel();
        this.mode = 'pan';
        this.pinch = this.pinchMetrics();
        return;
      }
    }
    if (e.button === 2) { this.mode = 'rotate'; return; }
    if (e.button === 1 || this.spaceDown) { this.mode = 'pan'; return; }
    if (e.button !== 0) return;
    if (this.state.kind === 'select') {
      this.mode = 'pan';
      return;
    }
    const t = this.pick(e.clientX, e.clientY);
    if (!t) return;
    if (this.state.kind === 'place') { this.placeAt(t); return; }
    this.start = t;
    this.mode = 'draw';
    this.refreshGhost();
  }

  private pinchMetrics(): { dist: number; ang: number } {
    const [a, b] = [...this.touches.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  private move(e: PointerEvent): void {
    if (e.pointerType === 'touch' && this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size === 2 && this.pinch) {
        const m = this.pinchMetrics();
        this.rig.zoomBy(this.pinch.dist / Math.max(10, m.dist));
        this.rig.rotateBy(-(m.ang - this.pinch.ang));
        this.pinch = m;
        return;
      }
    }
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    if (this.mode === 'pan') { this.rig.dragPan(dx, dy); return; }
    if (this.mode === 'rotate') { this.rig.dragRotate(dx, dy); return; }
    if ((e.target as HTMLElement) !== this.canvas && this.mode === 'none') {
      this.hover = null;
      this.ghost.clear();
      return;
    }
    this.hover = this.pick(e.clientX, e.clientY);
    if (this.hover) this.onTile?.(this.hover.x, this.hover.y);
    if (this.mode === 'draw') this.refreshGhost(e.clientX, e.clientY);
    else this.updateHoverGhost();
  }

  private up(e: PointerEvent): void {
    this.touches.delete(e.pointerId);
    if (this.touches.size < 2) this.pinch = null;
    if (this.mode === 'draw' && e.button === 0) {
      const end = this.pick(e.clientX, e.clientY) ?? this.hover;
      if (this.start && end) this.commit(this.tiles(this.start, end));
      this.start = null;
      this.mode = 'none';
      this.ghost.clear();
      this.onTooltip?.(null, 0, 0);
      this.updateHoverGhost();
      return;
    }
    if (this.mode === 'pan' && this.state.kind === 'select' && e.button === 0 && this.touches.size === 0 && Math.hypot(e.clientX - this.downX, e.clientY - this.downY) < 5) {
      const t = this.pick(e.clientX, e.clientY);
      if (t) this.onPick?.(t.x, t.y);
    }
    if (this.mode !== 'draw') this.mode = 'none';
  }

  private tiles(a: Tile, b: Tile): Tile[] {
    if (this.state.kind === 'bulldoze' || this.state.kind === 'zone') {
      const out: Tile[] = [];
      for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++)
        for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) out.push({ x, y });
      return out;
    }
    return dragPath(a, b, this.flip);
  }

  private commit(tiles: Tile[]): void {
    const st = this.state;
    if (st.kind === 'road') {
      const flat: number[] = [];
      for (const t of tiles) if (this.world.canBuildRoad(t.x, t.y) && this.world.roadAt(t.x, t.y) !== st.road) flat.push(t.x, t.y, st.road);
      if (flat.length) this.client.send({ t: 'roads', tiles: flat });
    } else if (st.kind === 'zone') {
      const flat: number[] = [];
      for (const t of tiles) if (this.world.canZone(t.x, t.y)) flat.push(t.x, t.y);
      if (flat.length) this.client.send({ t: 'zone', tiles: flat, zone: st.zone, density: st.density });
    } else if (st.kind === 'bulldoze') {
      const flat: number[] = [];
      for (const t of tiles) if (this.removable(t.x, t.y)) flat.push(t.x, t.y);
      if (flat.length) this.client.send({ t: 'bulldoze', tiles: flat });
    }
  }

  private removable(x: number, y: number): boolean {
    const w = this.world;
    const i = w.idx(x, y);
    return w.bAt[i] !== 0 || w.roads[i] !== RoadType.None || w.zones[i] !== 0;
  }

  private tileOk(x: number, y: number): boolean | null {
    const k = this.state.kind;
    if (k === 'bulldoze') return this.removable(x, y) ? false : null;
    if (k === 'zone') return this.world.canZone(x, y);
    return this.world.canBuildRoad(x, y);
  }

  private refreshGhost(cx?: number, cy?: number): void {
    if (this.mode !== 'draw' || !this.start) return;
    const end = this.hover ?? this.start;
    const tiles = this.tiles(this.start, end);
    const shown = this.state.kind === 'bulldoze' ? tiles.filter((t) => this.removable(t.x, t.y)) : tiles;
    this.ghost.set(shown.map((t) => ({ x: t.x, y: t.y, ok: this.tileOk(t.x, t.y) })));
    if (cx !== undefined && cy !== undefined) this.onTooltip?.({ n: shown.length, cost: this.cost(shown) }, cx, cy);
  }

  private cost(tiles: Tile[]): number {
    const st = this.state;
    if (st.kind === 'road') return tiles.filter((t) => this.world.canBuildRoad(t.x, t.y) && this.world.roadAt(t.x, t.y) !== st.road).length * ROAD_SPECS[st.road].cost;
    if (st.kind === 'zone') return tiles.filter((t) => this.world.canZone(t.x, t.y)).length * ZONE_PAINT_COST[st.zone];
    return 0;
  }

  /** Footprint for the selected service, centred on the hovered tile. */
  private footprint(t: Tile): { x: number; y: number; w: number; h: number } {
    const d = SVC_DEFS[this.state.svc];
    const w = this.state.rot ? d.h : d.w;
    const h = this.state.rot ? d.w : d.h;
    return { x: t.x - Math.floor((w - 1) / 2), y: t.y - Math.floor((h - 1) / 2), w, h };
  }

  private placeAt(t: Tile): void {
    const f = this.footprint(t);
    this.client.send({ t: 'place', svc: this.state.svc, x: f.x, y: f.y, w: f.w, h: f.h });
  }

  private updateHoverGhost(): void {
    if (this.mode === 'draw') return;
    this.preview = null;
    if (!this.hover || this.state.kind === 'select') { this.ghost.clear(); this.onTooltip?.(null, 0, 0); return; }
    if (this.state.kind === 'place') {
      const f = this.footprint(this.hover);
      const ok = canPlace(this.world, f.x, f.y, f.w, f.h).ok;
      const tiles: { x: number; y: number; ok: boolean }[] = [];
      for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) tiles.push({ x, y, ok });
      this.ghost.set(tiles);
      const d = SVC_DEFS[this.state.svc];
      if (d.radius) this.preview = { cx: f.x + f.w / 2, cy: f.y + f.h / 2, r: d.radius, svc: this.state.svc };
      return;
    }
    const t = this.hover;
    this.ghost.set([{ x: t.x, y: t.y, ok: this.state.kind === 'bulldoze' ? (this.removable(t.x, t.y) ? false : null) : this.tileOk(t.x, t.y) }]);
  }
}
