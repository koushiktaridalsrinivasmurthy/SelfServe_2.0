import * as THREE from 'three';
import './ui/styles.css';
import { buildUI, UI } from './ui/ui';
import { CameraRig } from './core/camera';
import { Batch } from './core/batch';
import { W } from './core/iso';
import { setMaxAnisotropy } from './core/labels';
import { tick } from './core/anim';
import { clock } from './sim/state';
import { theme } from './core/theme';
import { buildGround } from './scene/ground';
import { buildPerimeter } from './scene/perimeter';
import { buildBuildings } from './scene/buildings';
import { buildOverlay } from './scene/overlay2d';
import { buildMachines } from './scene/machines';
import { buildActors } from './scene/actors';
import { simulate, onEvent, TR, ACT } from './sim/sim';
import { quality, FpsMeter } from './core/quality';

/*
 * Digital Twin Experience Center — WebGL rebuild.
 * Colours are authored in sRGB like the Canvas reference; colour management is off so lighting
 * multiplies those values directly (matches the reference face shading: top 1.1, left .82, right .62).
 */
THREE.ColorManagement.enabled = false;

const canvas = buildUI(document.getElementById('app')!);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;   // PCFSoftShadowMap was removed in three r18x; PCF + shadow.radius gives the soft edge
renderer.autoClear = false;
renderer.info.autoReset = false;          // two renders per frame (scene + overlay): reset once per frame
renderer.shadowMap.autoUpdate = false;     // shadows refreshed at the preset rate (see frame())
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

const rig = new CameraRig();
const scene = new THREE.Scene();
const overlay = new THREE.Scene();

// background: soft radial gradient (white -> pale blue showroom; navy -> near-black digital twin)
const bgCanvas = document.createElement('canvas');
bgCanvas.width = bgCanvas.height = 512;
const bgTex = new THREE.CanvasTexture(bgCanvas);
function paintBackground() {
  const g = bgCanvas.getContext('2d')!, gr = g.createRadialGradient(256, 246, 40, 256, 256, 380);
  if (theme.dark) { gr.addColorStop(0, '#0e1d3f'); gr.addColorStop(1, '#030814'); }
  else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e3ebf6'); }
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  bgTex.needsUpdate = true;
}
paintBackground();
theme.on(paintBackground);
scene.background = bgTex;

// ---- lighting: ambient .62 + directional .6 from (-u, up, -v) => top 1.1, -u face .82, +v face .62 ----
const AMB = 0.62, DIR = 0.6;
scene.add(new THREE.AmbientLight(0xffffff, AMB * Math.PI));
const sun = new THREE.DirectionalLight(0xffffff, DIR * Math.PI);
const L = new THREE.Vector3(-0.333, 0.8, -0.5).normalize();
const center = W(23, 8, 0);
sun.position.copy(center).addScaledVector(L, 120);
sun.target.position.copy(center);
sun.castShadow = quality.s.shadow > 0;
sun.shadow.mapSize.set(quality.s.shadow || 1024, quality.s.shadow || 1024);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 20, far: 260 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 3;
sun.shadow.intensity = 0.45;
scene.add(sun, sun.target);

// ---- static batches ----
const base = new Batch('site-ground');       // opaque ground areas
const solids = new Batch('solids');          // boxes, buildings, props (cast + receive shadows)
const decals = new Batch('floor-decals');    // floor paint, lines, pads (transparent, on top of slab)
const glass = new Batch('glass');            // translucent fence panels

const root = new THREE.Group();
scene.add(root);
buildGround(root, base, solids, decals);
buildPerimeter(root, solids, glass);
buildBuildings(root, solids, decals);
buildMachines(root, solids, glass);
buildActors(root);
buildOverlay(overlay);

// Flat ground was drawn unshaded in the reference; lit tops come out at 1.1x, so pre-scale ground by 1/1.1.
const GROUND_TINT = new THREE.Color(1 / 1.1, 1 / 1.1, 1 / 1.1);
root.add(base.build(new THREE.MeshLambertMaterial({ vertexColors: true, color: GROUND_TINT }), { receive: true }));
const solidMesh = solids.build(new THREE.MeshLambertMaterial({ vertexColors: true }), { cast: true, receive: true });
root.add(solidMesh);
if (solids.edges) root.add(solids.edges);
root.add(decals.build(new THREE.MeshLambertMaterial({ vertexColors: true, color: GROUND_TINT, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { receive: true, renderOrder: 1 }));
root.add(glass.build(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { receive: false, renderOrder: 6 }));

// ---- UI + input ----
document.body.classList.add('welcome');
const ui = new UI(rig);
onEvent(s => ui.logEvent(s));
let dragging = false;
canvas.addEventListener('pointerdown', () => { dragging = true; });
addEventListener('pointerup', () => { dragging = false; });
rig.bind(canvas, () => ui.interacted(), () => ui.tap());

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.s.maxDpr));
  renderer.setSize(w, h, false);
  rig.resize(w, h);
  if (ui.sel < 0) { rig.overview(); rig.cam.k = rig.tgt.k; }
}
addEventListener('resize', resize);
resize();
rig.overview(); rig.snap();

// ---- loop: real dt clamped, simulation time scaled by Speed and stopped by Pause ----
let last = performance.now(), rt = 0, shadowT = 0;
const fps = new FpsMeter();
function applyQuality() {
  const q = quality.s;
  sun.castShadow = q.shadow > 0;
  renderer.shadowMap.enabled = q.shadow > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  // materials compile against the shadow setting; recompile once after a change
  scene.traverse(o => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { x.needsUpdate = true; }); });
  renderer.shadowMap.needsUpdate = true;
  resize();
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'p') fps.toggle();
  else if (k === 'q') { quality.next(); applyQuality(); ui.logEvent('Render quality: ' + quality.name.toUpperCase()); }
});
// kiosk hygiene: after 6 h running, reload if the welcome screen is showing (the tour loop also reloads at its start)
setInterval(() => { if (performance.now() > 6 * 3600e3 && ui.welcomeOn) location.reload(); }, 60e3);
/** Video export (kiosk `--record`): the shell steps frames itself with a fixed dt instead of the display clock. */
let manual = false;
function frame(ts: number) {
  if (manual) { requestAnimationFrame(frame); return; }
  const rdt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
  last = ts;
  step(rdt);
  requestAnimationFrame(frame);
}
function step(rdt: number) {
  rt += rdt;
  const dt = clock.advance(rdt);
  simulate(dt);
  tick(clock.T, rt, dt, rdt);
  ui.update(rdt, dragging);
  rig.update(rdt);
  if (quality.s.shadow) {
    shadowT -= rdt;
    if (shadowT <= 0) { renderer.shadowMap.needsUpdate = true; shadowT = 1 / quality.s.shadowHz; }
  }
  renderer.info.reset();
  renderer.clear();
  renderer.render(scene, rig.camera3d);
  renderer.clearDepth();
  renderer.render(overlay, rig.camera2d);
  fps.frame(rdt, renderer.info.render, innerWidth, innerHeight, renderer.getPixelRatio());
}
requestAnimationFrame(frame);
/** Frame-by-frame rendering for the tour video: manualStep(true) stops the display clock, then each stepFrame(dt) renders one frame. */
function manualStep(on: boolean) { manual = on; last = performance.now(); }
function stepFrame(dt: number) { step(dt); }

// debug handle for testing in the browser console
(window as unknown as { __twin: unknown }).__twin = { rig, ui, renderer, scene, overlay, clock, TR, ACT, simulate, manualStep, stepFrame };
