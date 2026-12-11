import * as THREE from 'three';
import { RoadType, Zone } from './core/world';
import { SimClient } from './game/client';
import { Buildings } from './render/buildings';
import { ZoneOverlay } from './render/zones';
import { Alerts } from './render/alerts';
import { TileTint } from './render/tint';
import { coverageMap, stampDisc } from './core/services';
import { createStage } from './render/scene';
import { buildTerrain, buildWater } from './render/terrain';
import { Trees } from './render/trees';
import { Roads } from './render/roads';
import { Ghost } from './render/ghost';
import { CameraRig } from './render/cameraRig';
import { Input } from './input/tools';
import { Hud } from './ui/hud';
import { detectLang, setLang } from './i18n';

setLang(detectLang());

const params = new URLSearchParams(location.search);
const size = Math.min(512, Math.max(32, Number(params.get('size')) || 128));
const mode = params.get('mode') === 'sandbox' ? 'sandbox' : 'standard';
const client = new SimClient(size, Number(params.get('seed')) || 7, mode);
const world = client.world; // read-only mirror; the simulation worker is authoritative

const canvas = document.getElementById('view') as HTMLCanvasElement;
const stage = createStage(canvas);
const rig = new CameraRig(size, size * 0.42, size * 0.4);
rig.bindKeys();

stage.scene.add(buildTerrain(world), buildWater(world));
const trees = new Trees(world);
const buildings = new Buildings(world);
const zoneOverlay = new ZoneOverlay(world);
const alerts = new Alerts(world);
const layerTint = new TileTint(world, 0.35, 0.05, 3);
const previewTint = new TileTint(world, 0.3, 0.06, 4);
const roads = new Roads(world);
const ghost = new Ghost();
stage.scene.add(trees.mesh, zoneOverlay.mesh, layerTint.mesh, previewTint.mesh, roads.group, buildings.group, ghost.mesh, alerts.group);

const input = new Input(canvas, client, stage.camera, rig, ghost);
const hud = new Hud(document.getElementById('ui')!, input, client);

// Shadow frustum follows the camera target.
const sunOffset = new THREE.Vector3(-0.55, 1, -0.35).normalize();
function updateSun(): void {
  const s = THREE.MathUtils.clamp(rig.dist * 1.15, 26, 130);
  const cam = stage.sun.shadow.camera;
  cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
  cam.near = 1; cam.far = 400;
  cam.updateProjectionMatrix();
  stage.sun.target.position.copy(rig.target);
  stage.sun.position.copy(rig.target).addScaledVector(sunOffset, 160);
}

// Map layer (service coverage) refreshes at most once a second; the placement radius follows the cursor.
let layerKey = '';
let layerAt = 0;
const LAYER_HEX: Record<number, string> = { 1: '#f0b43c', 2: '#e5675d', 3: '#4f86c6', 4: '#e0802f', 5: '#4cae5a' };
const discMap = new Uint8Array(size * size);
let previewKey = '';
function updateTints(now: number): void {
  const l = hud.layer;
  if (!l) layerTint.clear();
  else if (now - layerAt > 1000 || layerKey !== `${l}`) {
    layerAt = now;
    layerKey = `${l}`;
    layerTint.setMap(coverageMap(world, l, client.stats.tick), LAYER_HEX[l] ?? '#ffffff');
  }
  const p = input.preview;
  if (!p) { previewTint.clear(); previewKey = ''; return; }
  const key = `${p.cx},${p.cy},${p.r}`;
  if (key === previewKey) return;
  previewKey = key;
  discMap.fill(0);
  stampDisc(world, discMap, p.cx, p.cy, p.r);
  previewTint.setMap(discMap, LAYER_HEX[p.svc] ?? '#ffffff');
}

let last = performance.now();
let acc = 0;
let frames = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  frames++;
  if (acc >= 0.5) { hud.setFps(Math.round(frames / acc)); acc = 0; frames = 0; }
  rig.update(dt);
  rig.apply(stage.camera);
  updateSun();
  trees.sync();
  roads.sync();
  zoneOverlay.setStrength(input.state.kind === 'zone');
  zoneOverlay.sync();
  buildings.sync();
  buildings.update(client.tickF());
  alerts.sync();
  updateTints(now);
  stage.renderer.render(stage.scene, stage.camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug / test hook (also used by the automated screenshot script).
(window as unknown as { __cb: unknown }).__cb = { world, client, rig, input, RoadType, Zone, buildings };
