import * as THREE from 'three';
import { Batch } from '../core/batch';
import { SZ, W } from '../core/iso';
import { theme, shade } from '../core/theme';
import { screen, FONT } from '../core/labels';
import { animate } from '../core/anim';
import { dashTexture, ribbonGeometry } from '../core/ribbon';
import { MACH, FG, type MachineState } from '../sim/plant';
import { bench, pallet } from './props';

/**
 * Milestone 3: production equipment as original low-poly models built from the reference shapes.
 * Static parts go into the merged solids batch; moving parts (press rams, die-cast platens,
 * CNC spindles, robot arms, conveyor parts, scan bars) are small separate meshes updated per frame.
 * Each builder is a self-contained function so glTF models can replace it later.
 */

const STC = ['#2ecc71', '#ffb300', '#ff4b4b'];
const LIGHT_COLS = ['#2ecc71', '#ffb300', '#ff3b3b'];
const lam = (c: THREE.ColorRepresentation) => new THREE.MeshLambertMaterial({ color: c });

/** Box mesh with its origin at the min corner, so position = W(u, v, z). */
function boxMesh(w: number, d: number, h: number, mat: THREE.Material) {
  const g = new THREE.BoxGeometry(w, h * SZ, d).translate(w / 2, (h * SZ) / 2, d / 2);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Vertical quad facing +v with origin at (u0, z0). */
function quadV(w: number, h: number, mat: THREE.Material) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h * SZ).translate(w / 2, (h * SZ) / 2, 0), mat);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
/** Static rod (hose / cable) between two world points, merged into a batch. */
function rod(b: Batch, a: [number, number, number], c: [number, number, number], r: number, col: string) {
  W(a[0], a[1], a[2], _a); W(c[0], c[1], c[2], _b);
  _d.subVectors(_b, _a);
  const g = new THREE.CylinderGeometry(r, r, _d.length(), 8).translate(0, _d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, _d.clone().normalize()));
  g.translate(_a.x, _a.y, _a.z);
  b.geometry(g, col);
  g.dispose();
}
/** Dynamic link: unit cylinder re-oriented each frame between two points. */
function linkMesh(r: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10).translate(0, 0.5, 0), mat);
  m.castShadow = true;
  return m;
}
function setLink(m: THREE.Mesh, a: number[], c: number[]) {
  W(a[0], a[1], a[2], _a); W(c[0], c[1], c[2], _b);
  _d.subVectors(_b, _a);
  const L = _d.length();
  m.position.copy(_a);
  m.quaternion.setFromUnitVectors(_up, _d.divideScalar(L || 1));
  m.scale.set(1, L, 1);
}

/* ---------------- stack lights (one instanced mesh for all machines) ---------------- */
interface Tower { m: MachineState; u: number; v: number; z: number }
const towers: Tower[] = [];
function tower(b: Batch, m: MachineState, u: number, v: number, z: number) {
  b.box(u, v, z, 0.12, 0.12, 0.35, '#4a5160', { edge: false });
  towers.push({ m, u, v, z });
}
function buildTowers(root: THREE.Object3D) {
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2 * SZ, 0.2).translate(0.1, 0.1 * SZ, 0.1),
    new THREE.MeshBasicMaterial(), towers.length * 3);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), col = new THREE.Color();
  towers.forEach((t, k) => { for (let i = 0; i < 3; i++) { W(t.u - 0.04, t.v - 0.04, t.z + 0.35 + i * 0.2, p); inst.setMatrixAt(k * 3 + i, m4.makeTranslation(p.x, p.y, p.z)); } });
  const on = LIGHT_COLS.map(c => new THREE.Color(c));
  const off = LIGHT_COLS.map(c => new THREE.Color(shade(c, 0.32)));
  animate(t => {
    towers.forEach((tw, k) => {
      const st = tw.m.st;
      for (let i = 0; i < 3; i++) {
        const lit = (st === 0 && i === 0) || (st === 1 && i === 1) || (st === 2 && i === 2 && ((t * 3) | 0) % 2 === 0);
        inst.setColorAt(k * 3 + i, col.copy(lit ? on[i] : off[i]));
      }
    });
    inst.instanceColor!.needsUpdate = true;
  });
  root.add(inst);
}

/* ---------------- machine status rings on the floor ---------------- */
function statusRings(root: THREE.Object3D) {
  for (const m of MACH) {
    if (m.kind === 'line') continue;
    const r = m.kind === 'dc' ? 2.9 : 2.0;
    const mat = new THREE.MeshBasicMaterial({ color: STC[0], transparent: true, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.035, r + 0.035, 64).rotateX(-Math.PI / 2), mat);
    W(m.u, m.v, 0.04, ring.position);
    ring.renderOrder = 2;
    root.add(ring);
    animate(t => { mat.color.set(STC[m.st]); mat.opacity = (theme.dark ? 0.55 : 0.35) + 0.25 * Math.sin(t * 3 + m.ph); });
  }
}

/* ======================= PRESS ======================= */
function press(root: THREE.Object3D, b: Batch, glass: Batch, m: MachineState) {
  const u = m.u - 1.2, v = m.v - 1.1, col = m.col!;
  b.box(u, v, 0, 2.4, 2.2, 0.45, '#394457');
  b.box(u + 0.1, v + 0.2, 0.45, 2.2, 1.8, 0.7, col);
  b.box(u + 1.85, v + 0.2, 1.15, 0.45, 1.8, 1.5, col);
  b.box(u + 0.6, v + 0.5, 1.15, 1.2, 1.2, 0.18, '#262c38');          // bolster
  b.box(u + 0.1, v + 0.2, 1.15, 0.45, 1.8, 1.5, col);                 // front column
  b.box(u, v + 0.1, 2.65, 2.4, 2.0, 0.7, shade(col, 1.02));
  b.cyl(u + 1.2, v + 1.1, 3.35, 0.5, 0.45, '#2b3342');                // motor / flywheel
  b.box(u + 2.55, v + 1.35, 0, 0.5, 0.6, 1.25, '#dfe4ec');            // control desk
  b.box(u + 2.5, v + 0.1, 0, 0.6, 0.9, 0.9, '#2d3a50');               // hydraulic unit
  rod(b, [u + 2.5, v + 0.5, 0.8], [u + 2.2, v + 0.7, 2.2], 0.04, '#9aa4b4');
  for (const pu of [u - 0.15, u + 2.5]) b.box(pu, v + 2.5, 0, 0.1, 0.1, 1.75, '#ffcf1a', { edge: false });
  glass.fV(v + 2.55, u - 0.1, u + 2.6, 0.2, 1.7, 'rgba(255,207,26,.14)');   // light curtain
  // moving ram
  const ram = boxMesh(1.3, 1.3, 0.55, lam('#a9b4c3'));
  root.add(ram);
  const hmi = new THREE.MeshBasicMaterial({ color: '#4fc3ff' });
  const sc = quadV(0.4, 0.45, hmi); W(u + 2.6, v + 1.955, 0.7, sc.position); root.add(sc);
  tower(b, m, u + 0.15, v + 1.85, 3.35);
  animate(t => {
    const run = m.st === 0, s = run ? (Math.sin(t * 2.4 + m.ph) + 1) / 2 : 0.05;
    W(u + 0.55, v + 0.45, 2.05 - s * 0.85, ram.position);
    hmi.color.set(run ? '#4fc3ff' : '#33415f');
  });
}

/* ======================= DIE CASTING ======================= */
function dieCast(root: THREE.Object3D, b: Batch, m: MachineState) {
  const u = m.u - 2.2, v = m.v - 1.1;
  b.box(u, v, 0, 4.4, 2.2, 0.4, '#28334a');
  b.box(u + 0.1, v + 0.2, 0.4, 4.2, 1.8, 0.5, '#1b4e92');
  b.box(u + 3.2, v + 0.5, 0.9, 1.1, 1.2, 1.0, '#1f60b0');            // injection unit
  for (const dv of [0.35, 1.65]) for (const dz of [1.1, 1.9]) b.box(u + 1.4, v + dv, dz, 1.9, 0.1, 0.1, '#f2c200', { edge: false }); // tie bars
  b.box(u + 0.15, v + 0.1, 0.9, 0.9, 2.0, 1.8, '#1f60b0');           // fixed platen
  b.box(u + 0.15, v + 0.1, 2.7, 0.9, 2.0, 0.25, '#f2c200');
  b.box(u + 3.2, v + 0.5, 1.9, 1.1, 1.2, 0.2, '#f2c200');
  b.box(u + 1.2, v - 0.7, 0, 2.0, 0.6, 0.9, '#3a4a66');             // holding furnace
  b.box(u + 1.3, v - 0.65, 0.9, 0.5, 0.5, 0.35, '#c9d3e0');
  rod(b, [u + 1.6, v - 0.2, 0.9], [u + 1.3, v + 0.3, 1.5], 0.06, '#aeb8c8');
  rod(b, [u + 2.4, v - 0.2, 0.7], [u + 3.3, v + 0.6, 1.1], 0.06, '#aeb8c8');
  b.fV(v + 2.11, u + 0.2, u + 1.0, 0.95, 2.0, '#16407a');
  const shot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5 * SZ, 16).translate(0, 0.25 * SZ, 0), lam('#c9d3e0'));
  shot.castShadow = true;
  const platen = boxMesh(0.35, 1.8, 1.5, lam('#7ba9de'));
  root.add(shot, platen);
  // steam puffs while the die opens
  const puffMat = new THREE.MeshBasicMaterial({ color: '#ebf0f8', transparent: true, depthWrite: false });
  const puffs = [0, 1, 2].map(() => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), puffMat.clone()); root.add(p); return p; });
  tower(b, m, u + 0.2, v + 1.9, 2.95);
  animate(t => {
    const run = m.st === 0, st = run ? (Math.sin(t * 1.6 + m.ph) + 1) / 2 : 0;
    W(u + 4.0 + st * 0.35, v + 1.1, 1.2, shot.position);
    W(u + 1.0 + st * 0.5, v + 0.2, 0.9, platen.position);
    puffs.forEach((p, i) => {
      const f = (t * 0.5 + i / 3 + m.ph) % 1;
      p.visible = run && st > 0.55;
      W(u + 1.2 + f * 0.25, v + 1.1 + f * 0.25, 1.9 + f * 1.6, p.position);
      p.scale.setScalar(0.6 + f * 1.4);
      (p.material as THREE.MeshBasicMaterial).opacity = (1 - f) * 0.45;
    });
  });
}

/* ======================= CNC (VMC / LATHE) ======================= */
function cnc(root: THREE.Object3D, b: Batch, m: MachineState) {
  const u = m.u - 1.5, v = m.v - 1.2, w = 3, d = 2.4, body = m.body!, vf = v + d;
  b.box(u, v, 0, w, d, 0.3, '#262a31');
  b.box(u, v, 0.3, w, d, 1.55, body);
  b.box(u + 0.15, v + 0.15, 1.85, w - 0.5, d - 0.4, 0.55, body === '#2a2e36' ? '#282c33' : '#e2e5ea');
  if (m.kind === 'lathe') { b.box(u + 0.2, v + 0.4, 2.4, 1.1, 1.3, 0.35, '#3a404c'); b.cyl(u + 2.2, v + 0.9, 2.4, 0.35, 0.35, '#3a404c'); }
  else b.box(u + 0.5, v + 0.3, 2.4, 1.6, 1.6, 0.25, '#3a404c');
  for (let i = 0; i < 8; i++) b.fV(vf + 0.005, u + i * 0.375, u + i * 0.375 + 0.19, 0.03, 0.27, '#f2c200');   // hazard stripes on the plinth
  b.box(u - 0.6, v + 0.6, 0, 0.6, 1.2, 0.65, '#4b5566');                 // chip conveyor
  b.box(u - 0.63, v + 0.57, 0.65, 0.66, 1.26, 0.08, '#7d8799');
  rod(b, [u, v + 1.2, 0.9], [u - 0.3, v + 1.2, 0.7], 0.04, '#1a1d24');
  b.fV(vf + 0.003, u + 0.2, u + 2.0, 0.55, 1.7, '#10161f');              // door window
  b.box(u + 2.1, vf - 0.05, 0.75, 0.8, 0.38, 1.05, '#1c2028');           // control pendant
  b.fV(vf + 0.34, u + 2.22, u + 2.78, 0.82, 0.95, '#5d6678');
  b.fV(vf + 0.012, u + 1.88, u + 2.0, 0.9, 1.5, '#9aa4b4');              // door handle
  b.cyl(u + 2.35, vf + 0.18, 1.8, 0.1, 0.07, '#e03030', 10);             // e-stop
  // window glow (machining light), spindle, HMI, door light strip
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffaa46', transparent: true, depthWrite: false });
  const glow = quadV(1.7, 1.05, glowMat); W(u + 0.25, vf + 0.007, 0.6, glow.position); root.add(glow);
  const spindle = new THREE.Group();
  const sp1 = quadV(0.16, 0.55, new THREE.MeshBasicMaterial({ color: '#d8e0ea' })); W(0, 0, 1.05, sp1.position);
  const sp2 = quadV(0.24, 0.13, new THREE.MeshBasicMaterial({ color: '#8896aa' })); W(-0.04, 0, 0.95, sp2.position);
  spindle.add(sp1, sp2); root.add(spindle);
  const spark = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
  root.add(spark);
  const hmi = new THREE.MeshBasicMaterial({ color: '#3fb6ff' });
  const sc = quadV(0.64, 0.7, hmi); W(u + 2.18, vf + 0.345, 1.0, sc.position); root.add(sc);
  const strip = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
  const st = quadV(1.8, 0.05, strip); W(u + 0.2, vf + 0.008, 1.78, st.position); root.add(st);
  tower(b, m, u + w - 0.3, v + 0.3, 2.65);
  animate(t => {
    const run = m.st === 0;
    glowMat.color.set(run ? '#ffaa46' : '#4678c8');
    glowMat.opacity = run ? 0.35 + 0.2 * Math.sin(t * 9 + m.ph) : 0.12;
    const sx = u + 0.4 + (run ? (Math.sin(t * 2.6 + m.ph) + 1) / 2 * 1.2 : 0.3);
    W(sx, vf + 0.01, 0, spindle.position);
    spark.visible = run;
    W(sx + 0.1, vf + 0.012, 0.95, spark.position);
    (spark.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 23 + m.ph);
    hmi.color.set(run ? '#3fb6ff' : '#27456d');
    strip.opacity = run ? 0.9 : 0.3;
  });
}

/* ======================= ROBOT ARM ======================= */
function robot(root: THREE.Object3D, b: Batch, u: number, v: number, ph: number) {
  b.cyl(u, v, 0, 0.45, 0.5, '#3d4452');
  const yel = lam('#ffcf1a'), dark = lam('#2b3140');
  const l0 = linkMesh(0.13, yel), l1 = linkMesh(0.12, yel), l2 = linkMesh(0.09, yel);
  const joints = [0, 1, 2].map(() => { const j = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), dark); j.castShadow = true; return j; });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2 * SZ, 0.22), lam('#222222'));
  root.add(l0, l1, l2, grip, ...joints);
  animate(t => {
    const yaw = Math.sin(t * 0.9 + ph) * 0.9 + 1.9, p1 = 1.0 + 0.25 * Math.sin(t * 1.7 + ph), p2 = -0.5 + 0.55 * Math.sin(t * 2.1 + ph);
    const S = [u, v, 1.0];
    const E = [S[0] + Math.cos(yaw) * Math.cos(p1) * 1.2, S[1] + Math.sin(yaw) * Math.cos(p1) * 1.2, S[2] + Math.sin(p1) * 1.2];
    const Wr = [E[0] + Math.cos(yaw) * Math.cos(p2) * 1.1, E[1] + Math.sin(yaw) * Math.cos(p2) * 1.1, E[2] + Math.sin(p2) * 1.1];
    setLink(l0, [u, v, 0.5], S); setLink(l1, S, E); setLink(l2, E, Wr);
    [S, E, Wr].forEach((q, i) => W(q[0], q[1], q[2], joints[i].position));
    W(Wr[0], Wr[1], Wr[2] - 0.15, grip.position);
  });
}

/* ======================= ASSEMBLY CONVEYOR ======================= */
export const CONV_V = 17.5;      // reference convSlice v (12.3) + VOFF (5.2)
export const BELT_N = 10;
/** u of belt part i at sim time t (shared by the 3D parts and the AI vision overlay). */
export const beltU = (i: number, t: number) => 3 + ((t * 1.1 + i * 3.2) % 33);
function conveyor(root: THREE.Object3D, b: Batch) {
  const v = CONV_V;
  for (let u0 = 3; u0 < 35; u0 += 2) {
    b.box(u0, v + 0.1, 0, 0.12, 0.8, 0.8, '#46505f', { edge: false });
    b.box(u0 + 1.88, v + 0.1, 0, 0.12, 0.8, 0.8, '#46505f', { edge: false });
    b.box(u0, v, 0.8, 2, 1.0, 0.22, '#2b313c');
    b.fU(u0 - 0.005, v + 0.1, v + 0.9, 0.8, 1.02, '#1d8ed9');
    b.box(u0 + 0.1, v + 0.93, 0.82, 0.07, 0.07, 0.5, '#aab4c3', { edge: false });
    b.box(u0 + 1.9, v + 0.93, 0.82, 0.07, 0.07, 0.5, '#aab4c3', { edge: false });
  }
  b.fT(1.025, 3.05, 34.95, v + 0.1, v + 0.9, '#3a4352');                // belt
  b.box(3, v + 0.93, 1.03, 32, 0.05, 0.28, '#cfd6e2', { edge: false });  // guard rail
  // moving belt cleats: a ribbon with a stripe texture whose offset follows the belt speed
  const tex = dashTexture(0.06, 0.44);
  const belt = new THREE.Mesh(ribbonGeometry([[3.05, v + 0.5], [34.95, v + 0.5]], 0.8, 0.5, (x, y, o) => W(x, y, 1.03, o)),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  root.add(belt);
  animate(t => { tex.offset.x = -(t * 1.1) / 0.5; });
  // parts riding on the belt (10, as in the reference)
  const N = BELT_N;
  const parts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.45 * SZ, 0.7).translate(0.35, 0.225 * SZ, 0.35), new THREE.MeshLambertMaterial(), N);
  parts.castShadow = true;
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) parts.setColorAt(i, c.set(i % 3 ? '#d9a441' : '#9fb2c8'));
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  animate(t => {
    for (let i = 0; i < N; i++) {
      const u = beltU(i, t);
      if (u < 34.4) { W(u, v + 0.15, 1.03, p); parts.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); }
      else parts.setMatrixAt(i, zero);
    }
    parts.instanceMatrix.needsUpdate = true;
  });
  root.add(parts);
  // finished-goods pallet at the conveyor end (stack height from FG.n)
  pallet(b, 33.9, 17.0 - 0.2, 0, '#d6a96b', false);
  const fg = [0, 1, 2, 3].map(i => { const bx = boxMesh(1.0, 1.0, 0.4, lam('#d6a96b')); W(33.95, 16.85, 0.14 + i * 0.42, bx.position); root.add(bx); return bx; });
  animate(() => fg.forEach((bx, i) => { bx.visible = i < Math.min(4, FG.n | 0); }));
  // benches and robots along the line
  for (const bu of [4.5, 9, 19, 24, 29]) bench(b, bu, 18.75);
  [8, 16, 23.5, 29].forEach((ru, i) => robot(root, b, ru, 16.6, i * 1.7));
}

/* ======================= AI CAMERA SCANNING TUNNEL ======================= */
function aiTunnel(root: THREE.Object3D, b: Batch, glass: Batch) {
  const u = 14, v = 17.2;
  b.box(u, v, 1.0, 0.25, 1.6, 1.4, '#17a0b4');
  b.box(u + 3.75, v, 1.0, 0.25, 1.6, 1.4, '#17a0b4');
  b.box(u, v, 2.4, 4, 1.6, 0.55, '#1fb7cc');
  b.fT(2.96, u + 0.3, u + 3.7, v + 0.3, v + 1.3, '#0f7f90');
  const scan = quadV(0.35, 1.4, new THREE.MeshBasicMaterial({ color: '#50ffc8', transparent: true, opacity: 0.45, depthWrite: false }));
  root.add(scan);
  animate(t => W(u + 0.3 + ((t * 1.1) % 3.4), v + 1.61, 1.0, scan.position));
  // two overhead AI cameras with viewing cones
  const leds: THREE.MeshBasicMaterial[] = [];
  for (const x of [u + 0.9, u + 2.6]) {
    b.cyl(x, v + 0.8, 2.96, 0.17, 0.3, '#1b1f2a', 12);
    const led = new THREE.MeshBasicMaterial({ color: '#8b5cf6' });
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), led); W(x, v + 0.8, 3.3, s.position); root.add(s); leds.push(led);
    glass.poly([[x, v + 0.8, 2.95], [x - 0.55, v + 0.2, 1.05], [x + 0.55, v + 1.4, 1.05]], 'rgba(139,92,246,.18)', [-1, 0, 1]);
  }
  animate(t => leds.forEach(l => l.color.set(((t * 4) | 0) % 2 ? '#8b5cf6' : '#4c2a9a')));
}

/* ======================= AI AUTO BALLOONING SCREEN ======================= */
function balloonScreen(root: THREE.Object3D, b: Batch) {
  const u = 35.1, v = 26.0;
  b.box(u + 0.95, v + 0.22, 0, 0.16, 0.16, 1.3, '#4a5263', { edge: false });
  b.box(u + 0.7, v + 0.1, 0, 0.65, 0.45, 0.12, '#3a4152');
  b.box(u, v, 1.3, 2.5, 0.2, 1.4, '#0d121c');
  const B8 = [[0.35, 0.9, 0.55, 0.88], [0.35, 0.3, 0.55, 0.3], [1.2, 1.0, 1.2, 0.88], [2.2, 0.85, 2.05, 0.7], [2.2, 0.4, 2.05, 0.4], [1.5, 0.05, 1.4, 0.14], [0.9, 0.05, 0.8, 0.14], [1.2, 0.58, 1.2, 0.58]];
  root.add(screen('v', v + 0.205, u, u + 2.5, 1.38, 2.62, (g, w, h, t) => {
    const wU = 2.5, hU = 1.24;
    g.setTransform(w / wU, 0, 0, -h / hU, 0, h);
    const txt = (s: string, x: number, y: number, sz: number, col: string, align: CanvasTextAlign = 'center') => {
      g.save(); g.scale(1, -1); g.font = `800 ${sz}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, -y); g.restore();
    };
    g.fillStyle = '#0d121c'; g.fillRect(0, 0, wU, hU);
    g.fillStyle = '#f6f8fc'; g.fillRect(0.05, 0, wU - 0.1, hU);
    g.fillStyle = '#4c2a9a'; g.fillRect(0.05, hU - 0.24, wU - 0.1, 0.24);
    txt('AI AUTO BALLOONING', 0.14, hU - 0.17, 0.15, '#fff', 'left');
    // part drawing with dimension lines
    g.strokeStyle = '#1b2a6b'; g.lineWidth = 0.022; g.strokeRect(0.55, 0.28, 1.3, 0.6);
    g.beginPath(); g.arc(1.2, 0.58, 0.2, 0, Math.PI * 2); g.moveTo(0.55, 0.58); g.lineTo(1.85, 0.58); g.moveTo(1.2, 0.28); g.lineTo(1.2, 0.88); g.stroke();
    g.strokeStyle = '#6b7aa8'; g.lineWidth = 0.014; g.beginPath();
    g.moveTo(0.55, 0.14); g.lineTo(1.85, 0.14); g.moveTo(0.55, 0.1); g.lineTo(0.55, 0.2); g.moveTo(1.85, 0.1); g.lineTo(1.85, 0.2); g.moveTo(2.05, 0.28); g.lineTo(2.05, 0.88); g.stroke();
    // red numbered balloons appear one by one
    const n = Math.min(8, (t % 11) | 0);
    for (let i = 0; i < n; i++) {
      const q = B8[i];
      g.strokeStyle = '#d62828'; g.lineWidth = 0.014; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], 0.085, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d62828'; g.lineWidth = 0.025; g.stroke();
      txt(String(i + 1), q[0], q[1] - 0.035, 0.1, '#d62828');
    }
    // scan line
    g.fillStyle = 'rgba(139,92,246,.55)'; g.fillRect(0.1 + ((t * 0.5) % 1) * (wU - 0.2), 0, 0.03, hU - 0.24);
  }, { ppu: 220, hz: 12 }));
}

/* ======================= CMM (inspection) ======================= */
function cmm(root: THREE.Object3D, b: Batch) {
  const u = 34.3, v = 22.1;      // reference (34.3, 16.3) + VOFF 5.8
  b.box(u, v, 0, 3, 2.2, 0.6, '#38404f');
  b.box(u + 0.2, v + 0.2, 0.6, 2.6, 1.8, 0.22, '#5a6577');
  b.box(u + 0.3, v + 0.3, 0.82, 0.15, 1.6, 1.2, '#e6eaf0');
  b.box(u + 3.3, v + 0.5, 0, 0.12, 0.12, 1.1, '#444444', { edge: false });
  b.box(u + 3.0, v + 0.35, 1.1, 0.7, 0.1, 0.5, '#0b1226');
  const bridge = boxMesh(0.15, 1.6, 1.2, lam('#e6eaf0'));
  const top = boxMesh(2.4, 1.6, 0.12, lam('#e6eaf0')); W(u + 0.3, v + 0.3, 2.0, top.position);
  const probe = boxMesh(0.04, 0.04, 0.7, lam('#ff4b4b'));
  const mon = new THREE.MeshBasicMaterial({ color: '#2ecc71' });
  const sc = quadV(0.6, 0.4, mon); W(u + 3.05, v + 0.46, 1.15, sc.position);
  root.add(bridge, top, probe, sc);
  animate(t => {
    const x = u + 0.5 + (Math.sin(t * 0.8) + 1) * 0.7;
    W(x, v + 0.3, 0.82, bridge.position);
    W(x + 0.05, v + 1.08, 1.3, probe.position);
    mon.color.set(Math.sin(t) > 0 ? '#2ecc71' : '#35c6ff');
  });
}

export function buildMachines(root: THREE.Object3D, b: Batch, glass: Batch) {
  for (const m of MACH) {
    if (m.kind === 'press') press(root, b, glass, m);
    else if (m.kind === 'dc') dieCast(root, b, m);
    else if (m.kind === 'vmc' || m.kind === 'lathe') cnc(root, b, m);
  }
  conveyor(root, b);
  aiTunnel(root, b, glass);
  balloonScreen(root, b);
  cmm(root, b);
  buildTowers(root);
  statusRings(root);
}
