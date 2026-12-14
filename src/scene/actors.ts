import * as THREE from 'three';
import { SZ, W } from '../core/iso';
import { theme } from '../core/theme';
import { label } from '../core/labels';
import { animate } from '../core/anim';
import { ACT, TR, gateOpen, type Mover } from '../sim/sim';
import { buildPeople } from './people';
import { barriers } from './perimeter';

/**
 * Milestone 4 actors: people (one instanced mesh per body part for ~60 figures),
 * AMRs (cyan underglow), forklifts, the truck with status tag, and barrier arms.
 * Local frame for every actor: +x forward, +y up (z units, scaled by SZ), +z lateral.
 */

/* ======================= VEHICLES ======================= */
/** Box in a vehicle's local frame: x0..x0+l forward, y0..y0+h up (z units), lateral z0..z0+w. */
function lbox(g: THREE.Group, x0: number, z0: number, y0: number, l: number, w: number, h: number, mat: THREE.Material, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h * SZ, w).translate(x0 + l / 2, (y0 + h / 2) * SZ, z0 + w / 2), mat);
  m.castShadow = shadow; g.add(m); return m;
}
const L = (c: string) => new THREE.MeshLambertMaterial({ color: c });

function amr(root: THREE.Object3D, m: Mover) {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshBasicMaterial({ color: '#35e0ff', transparent: true, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32).rotateX(-Math.PI / 2), glowMat);
  glow.position.y = 0.03 * SZ; glow.renderOrder = 2; g.add(glow);
  lbox(g, -0.65, -0.5, 0.1, 1.3, 1.0, 0.3, L('#ffb400'));
  lbox(g, -0.55, -0.4, 0.4, 1.1, 0.8, 0.08, L('#2b313c'), false);
  const head = new THREE.MeshBasicMaterial({ color: '#35e0ff' });
  lbox(g, 0.5, -0.4, 0.15, 0.16, 0.8, 0.12, head, false);
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12 * SZ, 14).translate(0.45, 0.46 * SZ, 0), head);
  g.add(lidar);
  const cargo = new THREE.Group();
  lbox(cargo, -0.5, -0.38, 0.48, 1.0, 0.76, 0.5, L('#4f7fb0'));
  lbox(cargo, -0.4, -0.3, 0.98, 0.8, 0.6, 0.12, L('#8fb4d8'), false);
  g.add(cargo);
  root.add(g);
  animate(t => {
    W(m.u, m.v, 0, g.position); g.rotation.y = m.yaw;
    cargo.visible = !!m.cargo;
    glowMat.opacity = 0.22 + 0.12 * Math.sin(t * 4 + m.ph) + (theme.dark ? 0.1 : 0);
    head.color.set(((t * 4) | 0) % 2 ? '#35e0ff' : '#0b6f8a');
  });
}

function forklift(root: THREE.Object3D, m: Mover) {
  const g = new THREE.Group();
  const dark = L('#2b313c');
  lbox(g, -0.8, -0.45, 0.2, 1.1, 0.9, 0.55, L('#f2a900'));
  lbox(g, -0.8, -0.45, 0.75, 0.6, 0.9, 0.2, L('#d98f00'));
  lbox(g, 0.3, -0.35, 0.15, 0.12, 0.7, 1.5, L('#444c5a'));                 // mast
  const forks = new THREE.Group();
  lbox(forks, 0.3, -0.38, 0, 0.8, 0.14, 0.08, L('#6a7385'), false);
  lbox(forks, 0.3, 0.24, 0, 0.8, 0.14, 0.08, L('#6a7385'), false);
  const load = new THREE.Group();
  lbox(load, 0.5, -0.5, 0.1, 0.95, 1.0, 0.12, L('#a77c45'));
  lbox(load, 0.55, -0.45, 0.22, 0.85, 0.9, 0.6, L('#c99b5f'));
  forks.add(load);
  g.add(forks);
  lbox(g, -0.7, -0.4, 1.0, 0.12, 0.08, 0.9, dark, false); lbox(g, -0.7, 0.32, 1.0, 0.12, 0.08, 0.9, dark, false);
  lbox(g, -0.1, -0.4, 1.0, 0.12, 0.08, 0.9, dark, false); lbox(g, -0.1, 0.32, 1.0, 0.12, 0.08, 0.9, dark, false);
  lbox(g, -0.7, -0.45, 1.9, 0.72, 0.9, 0.08, dark);                         // overhead guard
  lbox(g, -0.75, -0.3, 0.95, 0.3, 0.6, 0.3, L('#1b2230'), false);          // seat
  const wheel = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 12).rotateX(Math.PI / 2);
  for (const [x, z] of [[-0.55, -0.48], [-0.55, 0.48], [0.15, -0.48], [0.15, 0.48]]) {
    const w = new THREE.Mesh(wheel, L('#14171d')); w.position.set(x, 0.2 * SZ, z); g.add(w);
  }
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ffb000' });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), beaconMat); beacon.position.set(-0.35, 2.05 * SZ, 0); g.add(beacon);
  root.add(g);
  animate(t => {
    W(m.u, m.v, 0, g.position); g.rotation.y = m.yaw;
    load.visible = !!m.cargo;
    forks.position.y = (0.15 + (m.cargo ? 0.25 : 0)) * SZ;
    beaconMat.color.set(((t * 3) | 0) % 2 ? '#ffb000' : '#7a5400');
  });
}

/* ======================= TRUCK ======================= */
function truck(root: THREE.Object3D) {
  // built in world-aligned offsets from (TR.u, TR.v); cab at the north end (−v), it drives −v
  const g = new THREE.Group();
  const mats: THREE.Material[] = [];
  const M = (c: string, basic = false) => { const m = basic ? new THREE.MeshBasicMaterial({ color: c }) : L(c); m.transparent = true; mats.push(m); return m; };
  const b = (u: number, v: number, z: number, w: number, d: number, h: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h * SZ, d).translate(u + w / 2, (z + h / 2) * SZ, v + d / 2), mat);
    m.castShadow = true; g.add(m); return m;
  };
  const u = -1.1;
  b(u + 0.05, -3.6, 0.55, 2.1, 1.7, 1.9, M('#8a1f2e'));           // cab
  b(u + 0.04, -3.4, 1.3, 0.02, 1.0, 0.8, M('#a9d4f2', true));      // side window
  b(u + 0.1, -3.62, 1.35, 1.9, 0.02, 0.75, M('#a9d4f2', true));    // windscreen
  b(u + 0.05, -3.6, 2.45, 2.1, 0.5, 0.25, M('#7a1a28'));
  b(u, -1.9, 0.55, 2.2, 5.6, 0.25, M('#2a2f3a'));                 // chassis
  b(u, -1.9, 0.8, 2.2, 5.6, 2.5, M('#f3f5f8'));                   // box body
  b(u - 0.01, -1.5, 1.1, 0.02, 4.8, 0.5, M('#1f6fd0'));            // livery stripe
  b(u + 0.1, 3.7, 0.95, 0.95, 0.02, 2.25, M('#e4e8ee'));           // rear doors
  b(u + 1.15, 3.7, 0.95, 0.95, 0.02, 2.25, M('#e4e8ee'));
  b(u + 0.12, 3.71, 0.95, 0.33, 0.02, 0.25, M('#d62828', true));   // tail lights
  b(u + 1.75, 3.71, 0.95, 0.33, 0.02, 0.25, M('#d62828', true));
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16).rotateZ(Math.PI / 2);
  const wm = M('#14171d');
  for (const dv of [-2.9, 0.7, 2.3]) for (const du of [u + 0.1, u + 2.1]) {
    const w = new THREE.Mesh(wheel, wm); w.position.set(du, 0.42 * SZ, dv); g.add(w);
  }
  root.add(g);
  // status tag above the truck
  const tags = {
    in: label('INBOUND', { font: '800 17px', color: '#ffffff', bg: '#2f80ff', orient: 'bill', at: [0, 0, 0], align: 'center' }),
    unl: label('UNLOADING', { font: '800 17px', color: '#ffffff', bg: '#2f80ff', orient: 'bill', at: [0, 0, 0], align: 'center' }),
    ld: label('LOADING', { font: '800 17px', color: '#ffffff', bg: '#e03a3a', orient: 'bill', at: [0, 0, 0], align: 'center' }),
    out: label('OUTBOUND', { font: '800 17px', color: '#ffffff', bg: '#e03a3a', orient: 'bill', at: [0, 0, 0], align: 'center' }),
  };
  const tagOffset = Object.fromEntries(Object.entries(tags).map(([k, m]) => [k, m.position.clone()])) as Record<keyof typeof tags, THREE.Vector3>;
  for (const m of Object.values(tags)) root.add(m);
  const tmp = new THREE.Vector3();
  animate(() => {
    const vis = TR.a > 0.01;
    g.visible = vis;
    W(TR.u, TR.v, 0, g.position); g.rotation.y = TR.yaw;
    for (const m of mats) (m as THREE.MeshLambertMaterial).opacity = TR.a;
    const key: keyof typeof tags = TR.st === 'in' ? 'in' : TR.st === 'out' ? 'out' : TR.since < 13 ? 'unl' : 'ld';
    (Object.keys(tags) as (keyof typeof tags)[]).forEach(k => {
      const m = tags[k];
      m.visible = vis && k === key;
      if (m.visible) { m.position.copy(tagOffset[k]).add(W(TR.u, TR.v, 4.2, tmp)); (m.material as THREE.MeshBasicMaterial).opacity = TR.a; }
    });
  });
}

/* ======================= BARRIERS ======================= */
function barrierLogic() {
  animate(() => { for (const b of barriers) b.pivot.rotation.z = gateOpen(b.gu, b.gv, b.phase) * 1.25; });
}

export function buildActors(root: THREE.Object3D) {
  const people = buildPeople(root);
  for (const m of ACT) { if (m.kind === 'amr') amr(root, m); else if (m.kind === 'fork') forklift(root, m); }
  truck(root);
  barrierLogic();
  return { people };
}
