import * as THREE from 'three';
import { fbm, hash2 } from '../core/noise';
import { Terrain, World } from '../core/world';

const GRASS_A = new THREE.Color('#8db95a');
const GRASS_B = new THREE.Color('#a3c768');
const SAND = new THREE.Color('#d9c48c');
const BED = new THREE.Color('#6f8f93');

/** One flat quad per tile with vertex colours (cheap, no textures). */
export function buildTerrain(world: World): THREE.Mesh {
  const s = world.size;
  const pos = new Float32Array(s * s * 12);
  const col = new Float32Array(s * s * 12);
  const idx = new Uint32Array(s * s * 6);
  const c = new THREE.Color();
  let v = 0;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const t = world.terrain[world.idx(x, y)];
      const h = t === Terrain.Water ? -0.18 : 0;
      const o = v * 3;
      pos.set([x, h, y, x + 1, h, y, x + 1, h, y + 1, x, h, y + 1], o);
      if (t === Terrain.Water) c.copy(BED);
      else if (t === Terrain.Sand) c.copy(SAND);
      else c.copy(GRASS_A).lerp(GRASS_B, fbm(x * 0.09, y * 0.09, 3));
      const j = 0.975 + hash2(x, y, 11) * 0.05;
      c.multiplyScalar(j);
      for (let k = 0; k < 4; k++) {
        col[o + k * 3] = c.r;
        col[o + k * 3 + 1] = c.g;
        col[o + k * 3 + 2] = c.b;
      }
      const q = (y * s + x) * 6;
      idx.set([v, v + 2, v + 1, v, v + 3, v + 2], q);
      v += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  m.receiveShadow = true;
  return m;
}

/** Water surface above the river bed. */
export function buildWater(world: World): THREE.Mesh {
  const s = world.size;
  const geo = new THREE.PlaneGeometry(s + 80, s + 80);
  geo.rotateX(-Math.PI / 2);
  geo.translate(s / 2, 0, s / 2);
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: '#4f9fc4', roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.82 }),
  );
  m.position.y = -0.07;
  m.receiveShadow = true;
  return m;
}
