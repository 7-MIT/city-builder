import * as THREE from 'three';
import { World } from '../core/world';

function iconTexture(glyph: 'bolt' | 'drop'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbf7ee';
  g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d9483b';
  g.beginPath(); g.arc(48, 48, 38, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  if (glyph === 'bolt') {
    g.beginPath(); g.moveTo(54, 18); g.lineTo(32, 54); g.lineTo(46, 54); g.lineTo(40, 78); g.lineTo(64, 40); g.lineTo(50, 40); g.closePath(); g.fill();
  } else {
    g.beginPath(); g.moveTo(48, 18); g.bezierCurveTo(70, 44, 70, 54, 70, 58); g.arc(48, 58, 22, 0, Math.PI, false); g.bezierCurveTo(26, 54, 26, 44, 48, 18); g.fill();
  }
  g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(22, 74); g.lineTo(74, 22); g.stroke(); // "off" slash
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Floating "no power / no water" icons above affected buildings. */
export class Alerts {
  readonly group = new THREE.Group();
  private readonly power: THREE.Points;
  private readonly water: THREE.Points;
  private fv = -1;
  private bv = -1;
  private readonly cap = 4000;

  constructor(private readonly world: World) {
    const mk = (glyph: 'bolt' | 'drop') => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.cap * 3), 3));
      const mat = new THREE.PointsMaterial({ map: iconTexture(glyph), size: 3.2, sizeAttenuation: true, transparent: true, alphaTest: 0.2, depthTest: false, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 30;
      geo.setDrawRange(0, 0);
      this.group.add(pts);
      return pts;
    };
    this.power = mk('bolt');
    this.water = mk('drop');
  }

  sync(): void {
    const w = this.world;
    if (w.flagsVersion === this.fv && w.buildingVersion === this.bv) return;
    this.fv = w.flagsVersion;
    this.bv = w.buildingVersion;
    const fill = (pts: THREE.Points, bit: number, lift: number) => {
      const a = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      let n = 0;
      for (const b of w.buildings.values()) {
        if (!(b.flags & bit) || n >= this.cap) continue;
        a.setXYZ(n++, b.x + b.w / 2 + lift, Math.max(0.5, b.floors * 0.4) + 0.9, b.y + b.h / 2);
      }
      a.needsUpdate = true;
      pts.geometry.setDrawRange(0, n);
    };
    fill(this.power, 1, 0);
    fill(this.water, 2, 0.9);
  }
}
