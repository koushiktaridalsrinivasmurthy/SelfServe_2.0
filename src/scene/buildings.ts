import * as THREE from 'three';
import { Batch } from '../core/batch';
import { INK } from '../core/theme';
import { SZ } from '../core/iso';
import { label, screen, FONT } from '../core/labels';
import { animate } from '../core/anim';
import { bench, cabinet, chair, extinguisher, pallet, rackV } from './props';
import { MACH } from '../sim/plant';
import { SIM } from '../sim/state';

const WALL = '#6e1f2b', WALL2 = '#7d2c38';

/** Helper: draw in a unit space (wU × hU, y up) on a canvas of w × h pixels. */
function units(g: CanvasRenderingContext2D, w: number, h: number, wU: number, hU: number) {
  g.setTransform(w / wU, 0, 0, -h / hU, 0, h);
}
function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, sz: number, col: string, align: CanvasTextAlign = 'left', weight = 700) {
  g.save(); g.scale(1, -1); g.font = `${weight} ${sz}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, -y); g.restore();
}

/** Free-standing big screen (andon or OEE dashboard) facing +v. */
function bigScreen(root: THREE.Object3D, b: Batch, u: number, v: number, kind: 'andon' | 'oee') {
  b.box(u + 0.8, v + 0.2, 0, 0.5, 0.4, 0.15, '#3a4152');
  b.box(u + 0.97, v + 0.33, 0.15, 0.15, 0.15, 1.2, '#4a5263', { edge: false });
  b.box(u, v, 1.3, 2.2, 0.2, 1.2, '#0d121c');
  root.add(screen('v', v + 0.205, u + 0.06, u + 2.14, 1.34, 2.46, (g, w, h, t) => {
    units(g, w, h, 2.08, 1.12);
    if (kind === 'andon') {
      g.fillStyle = '#0d121c'; g.fillRect(0, 0, 2.08, 1.12);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        const s = Math.sin(t * 0.5 + r * 2 + c * 1.3);
        g.fillStyle = s > 0.45 ? '#ffb300' : s > -0.6 ? '#2ecc71' : '#ff4b4b';
        g.fillRect(0.06 + c * 0.39, 0.06 + r * 0.34, 0.34, 0.3);
      }
    } else {
      g.fillStyle = '#eef3fa'; g.fillRect(0, 0, 2.08, 1.12);
      for (let i = 0; i < 7; i++) { const hh = 0.15 + 0.5 * Math.abs(Math.sin(t * 0.7 + i * 1.1)); g.fillStyle = i % 3 ? '#2f8fe0' : '#2ecc71'; g.fillRect(0.14 + i * 0.27, 0.11, 0.18, hh); }
      for (let c = 0; c < 4; c++) { const s = Math.sin(t * 0.4 + c * 2); g.fillStyle = s > 0.3 ? '#2ecc71' : s > -0.4 ? '#ffcf1a' : '#ff5a4d'; g.fillRect(0.14 + c * 0.48, 0.66, 0.4, 0.35); }
    }
  }, { ppu: 140 }));
}

/** Small blinking/colour-cycling screen (consoles, red units, desks). */
function blinkScreen(root: THREE.Object3D, orient: 'u' | 'v', at: number, a0: number, a1: number, z0: number, z1: number, colors: (t: number) => string) {
  root.add(screen(orient, at, a0, a1, z0, z1, (g, w, h, t) => { g.fillStyle = colors(t); g.fillRect(0, 0, w, h); }, { ppu: 20, hz: 2 }));
}

/* ======================= WAREHOUSE ======================= */
function warehouse(root: THREE.Object3D, b: Batch, decals: Batch) {
  const u = 46, v = -4, w = 13, d = 13, h = 3.8;
  b.box(u, v, 0, w, d, h, '#dbe1ea');
  b.fU(u - 0.01, 0.6, 5.8, 0, 2.8, '#0f1830');
  for (let i = 0; i < 4; i++) b.fU(u - 0.02, 0.9 + i * 1.2, 1.8 + i * 1.2, 0.1, 1.5 + (i % 2) * 0.8, i % 2 ? '#c99b5f' : '#6f8fb8');
  b.fU(u - 0.02, 0.6, 5.8, 2.8, 3.1, '#f2b400');
  b.box(u - 0.4, v - 0.4, h, w + 0.8, d + 0.8, 0.45, '#3a7ae0');
  for (let x = u; x < u + w; x += 1.3) decals.line([x, v], [x, v + d], h + 0.46, 0.05, 'rgba(255,255,255,.28)');
  root.add(label('WAREHOUSE', { font: 'bold 15px', color: '#ffffff', orient: 'bill', at: [45.6, 3.2, 4.0], align: 'left', dx: -8 }));
}

/* ============ OFFICE BLOCK: Stores | Office (production & maintenance) | Server room ============ */
function officeBlock(root: THREE.Object3D, b: Batch) {
  const U0 = 46, V0 = 10, Wd = 14.5, D = 15.5;
  b.fT(0.06, U0, U0 + Wd, V0, V0 + 6.4, ['#cfd5df', '#26375a']);          // stores
  b.fT(0.06, U0, U0 + Wd, V0 + 6.4, V0 + 11.9, ['#dde6f4', '#2a3f69']);   // office
  b.fT(0.06, U0, U0 + Wd, V0 + 11.9, V0 + D, ['#c4ccd9', '#1f3254']);     // server room
  // walls
  b.box(60, V0, 0, 0.35, D, 2.6, WALL);
  b.box(U0, V0 - 0.35, 0, Wd, 0.35, 2.6, WALL);
  for (const pv of [V0 + 6.4, V0 + 11.9]) { b.box(U0, pv - 0.15, 0, 53.2 - U0, 0.3, 1.45, WALL2); b.box(55, pv - 0.15, 0, U0 + Wd - 55, 0.3, 1.45, WALL2); }
  b.box(45.7, V0, 0, 0.3, D, 0.5, WALL);
  b.box(U0, V0 + D, 0, Wd, 0.3, 0.5, WALL);
  // STORES
  for (const [u, v, n] of [[57.4, 10.7, 3], [57.4, 13.5, 2], [54.3, 10.7, 2], [54.3, 13.5, 3]]) rackV(b, u, v, n);
  bench(b, 47.2, 11.4);
  bigScreen(root, b, 46.9, 15.3, 'andon');
  // OFFICE: meeting table, chairs, cabinets, utility unit
  b.box(51.5, 18.2, 0.75, 4.6, 1.3, 0.12, '#d9b27c');
  for (const [lu, lv] of [[51.7, 18.4], [55.9, 18.4], [51.7, 19.3], [55.9, 19.3]]) b.box(lu, lv, 0, 0.12, 0.12, 0.75, '#555555', { edge: false });
  for (const x of [52.4, 54.2]) b.box(x, 18.5, 0.87, 0.55, 0.35, 0.05, '#222222', { edge: false });
  b.box(53.4, 18.7, 0.87, 0.5, 0.4, 0.1, '#e8ecf2');
  for (const x of [52.2, 54, 55.8]) { chair(b, x, 17.4); chair(b, x, 20.1); }
  for (const cv of [17.2, 18.2, 19.2, 20.2]) cabinet(b, 58.6, cv);
  redUnit(root, b, 56.2, 20.8);
  // SERVER ROOM: yellow duct, SERVER rack, PC desk, OEE wall screen
  b.box(58.7, 22.2, 1.8, 0.7, 3.3, 0.55, '#e2c26c'); b.box(58.7, 22.2, 0, 0.7, 0.7, 1.8, '#d9b55a'); b.box(56.9, 22.2, 1.8, 1.9, 0.7, 0.55, '#e2c26c');
  b.box(59, 23, 0, 0.9, 1.1, 2.2, '#2a3140');
  root.add(screen('v', 24.105, 59.1, 59.9, 0.2, 2.2, (g, w, h, t) => {
    g.fillStyle = '#2a3140'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const y = h - (0.4 + i * 0.33) / 2 * h;
      g.fillStyle = '#1a2030'; g.fillRect(w * 0.0, y, w, 0.2 / 2 * h);
      g.fillStyle = (((t * 2 + i) | 0) % 3) ? '#2ecc71' : '#35c6ff'; g.fillRect(w * 0.62, y + 0.025 * h, w * 0.25, 0.08 / 2 * h);
    }
  }, { ppu: 60, hz: 4 }));
  redUnit(root, b, 57.3, 24.2);
  b.box(53.8, 23.4, 0, 1.6, 0.8, 0.8, '#d9dee8'); b.box(54.3, 23.5, 0.8, 0.6, 0.1, 0.45, '#151b2a');
  blinkScreen(root, 'v', 23.605, 54.35, 54.85, 0.9, 1.2, t => ((t * 0.5) | 0) % 2 ? '#4fb3ff' : '#2ecc71');
  bigScreen(root, b, 50.2, 23.6, 'oee');
  // room labels on the east wall
  // room signs: camera-facing cards above the east wall, drawn on top so walls never hide them
  const lab = (s: string, v: number, col: [string, string] | string, align: 'center' | 'right' = 'center') => {
    const m = label(s, { font: '700 19px', color: col, bg: ['rgba(255,255,255,.94)', 'rgba(10,22,50,.92)'], orient: 'bill', at: [59.6, v, 4.3], align });
    (m.material as THREE.MeshBasicMaterial).depthTest = false; m.renderOrder = 9;
    root.add(m);
  };
  lab('Stores', 10.8, INK as [string, string]); lab('Office: Production & Maintenance', 15.6, INK as [string, string], 'right');   // ends left of the ERP/SAP cloud
  lab('SERVER', 23.4, '#e03030');
}

function redUnit(root: THREE.Object3D, b: Batch, u: number, v: number) {
  b.box(u, v, 0, 0.9, 0.9, 1.05, '#c0392b');
  b.box(u + 0.1, v + 0.1, 1.05, 0.7, 0.7, 0.2, '#2b3140');
  blinkScreen(root, 'v', v + 0.905, u + 0.1, u + 0.8, 0.5, 0.95, t => ((t * 0.6) | 0) % 2 ? '#1a2230' : '#4fe39a');
}

/* ======================= IoT COMMAND CENTER (6 big TVs) ======================= */
type TV = 'oee' | 'andon' | 'mes' | 'maint' | 'spc' | 'cloud';
const TV_TITLE: Record<TV, string> = { oee: 'REAL-TIME OEE', andon: 'VISUAL FACTORY ANDON', mes: 'MES & TRACEABILITY', maint: 'MAINTENANCE HEALTH', spc: 'QUALITY 4.0 · SMART SPC', cloud: 'AMG-mIoT CLOUD' };
function tvDraw(kind: TV) {
  return (g: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const W2 = 2.5, H2 = 1.4;
    units(g, w, h, W2, H2);
    g.fillStyle = '#071022'; g.fillRect(0, 0, W2, H2);
    g.fillStyle = '#12306b'; g.fillRect(0, H2 - 0.24, W2, 0.24);
    txt(g, TV_TITLE[kind], 0.08, H2 - 0.17, 0.15, '#cfe8ff');
    if (kind === 'oee') {
      txt(g, Math.round(84 + 3 * Math.sin(t * 0.4)) + '%', 0.12, 0.42, 0.55, '#2ecc71', 'left', 800);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 3 ? '#35c6ff' : '#2ecc71'; g.fillRect(1.15 + i * 0.22, 0.12, 0.15, 0.2 + 0.55 * Math.abs(Math.sin(t * 0.7 + i))); }
    } else if (kind === 'andon') {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const s = Math.sin(t * 0.5 + r * 2 + c * 1.3); g.fillStyle = s > 0.45 ? '#ffb300' : s > -0.6 ? '#2ecc71' : '#ff4b4b'; g.fillRect(0.1 + c * 0.47, 0.1 + r * 0.33, 0.4, 0.26); }
    } else if (kind === 'mes') {
      for (let r = 0; r < 4; r++) { const y = 0.88 - r * 0.24; g.fillStyle = '#4a6aa8'; g.fillRect(0.1, y, 0.75, 0.11); g.fillStyle = '#1b2b55'; g.fillRect(0.95, y, 1.4, 0.11); g.fillStyle = '#35c6ff'; g.fillRect(0.95, y, 1.4 * (0.15 + 0.85 * ((t * 0.08 + r * 0.27) % 1)), 0.11); }
    } else if (kind === 'maint') {
      g.strokeStyle = '#ff5a4d'; g.lineWidth = 0.02; g.beginPath(); g.moveTo(0.1, 0.95); g.lineTo(2.4, 0.95); g.stroke();
      g.strokeStyle = '#35c6ff'; g.lineWidth = 0.035; g.beginPath();
      for (let i = 0; i < 40; i++) { const x = 0.1 + i * 0.058, y = 0.55 + 0.22 * Math.sin(i * 0.35 + t * 1.2) + 0.08 * Math.sin(i * 0.9 + t * 0.7); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    } else if (kind === 'spc') {
      g.strokeStyle = '#ff5a4d'; g.lineWidth = 0.02;
      for (const y of [0.2, 1.0]) { g.beginPath(); g.moveTo(0.1, y); g.lineTo(2.4, y); g.stroke(); }
      g.strokeStyle = '#cfe8ff'; g.lineWidth = 0.025; g.beginPath();
      for (let i = 0; i < 22; i++) { const x = 0.12 + i * 0.105, y = 0.6 + 0.2 * Math.sin(i * 2.3 + t * 1.1); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    } else {
      for (let i = 0; i < 3; i++) { g.fillStyle = ['#2ecc71', '#35c6ff', '#ffcf1a'][i]; g.fillRect(0.1 + i * 0.8, 0.62, 0.7, 0.46); }
      g.fillStyle = '#35c6ff';
      for (let i = 0; i < 14; i++) g.fillRect(0.1 + i * 0.17, 0.1, 0.12, 0.1 + 0.3 * Math.abs(Math.sin(t * 0.6 + i)));
    }
  };
}

function commandCenter(root: THREE.Object3D, b: Batch) {
  const U0 = 47, V0 = 28, Wd = 11, D = 10, H = 4.2;
  b.fT(0.06, U0, U0 + Wd, V0, V0 + D, ['#d6deec', '#17274a']);
  b.fT(0.065, U0 + 1, U0 + Wd - 1, V0 + 1, V0 + D - 1, ['#e5ecf8', '#1c3260']);
  b.box(58, V0, 0, 0.35, D, H, '#1d2c5e');
  b.box(U0, V0 - 0.35, 0, Wd, 0.35, H, '#243670');
  b.box(46.7, V0, 0, 0.3, D, 0.5, '#243670');
  b.box(U0, V0 + D, 0, Wd, 0.3, 0.5, '#243670');
  const kinds: TV[] = ['oee', 'andon', 'mes', 'maint', 'spc', 'cloud'];
  kinds.forEach((k, i) => {
    const v0 = 28.7 + (i % 3) * 3.1, z0 = i < 3 ? 0.7 : 2.4;
    b.box(57.86, v0 - 0.1, z0 - 0.1, 0.14, 2.7, 1.6, '#0a0e17', { edge: false });
    root.add(screen('u', 57.845, v0, v0 + 2.5, z0, z0 + 1.4, tvDraw(k), { ppu: 180, hz: 5 }));
  });
  for (const u of [54.6, 51.4]) for (let i = 0; i < 3; i++) {
    const v = 29.1 + i * 2.9;
    b.box(u, v, 0, 1.0, 2.4, 0.8, '#cfd8e6');
    for (const dv of [0.15, 1.25]) {
      b.box(u + 0.55, v + dv, 0.8, 0.1, 0.95, 0.55, '#0b0f18', { edge: false });
      const ph = i + dv;
      blinkScreen(root, 'u', u + 0.535, v + dv + 0.06, v + dv + 0.89, 0.88, 1.28, t => { const s = ((t * 0.4 + ph) | 0) % 3; return s === 0 ? '#2ecc71' : s === 1 ? '#35c6ff' : '#ffcf1a'; });
    }
  }
  { // camera-facing sign above the command center, never hidden by walls or posts
    const m = label('IoT COMMAND CENTER', { font: '800 24px', color: INK, bg: ['rgba(255,255,255,.94)', 'rgba(10,22,50,.92)'], orient: 'bill', at: [52.5, 30, 5.6], align: 'center' });   // left of the module-13 badge
    (m.material as THREE.MeshBasicMaterial).depthTest = false; m.renderOrder = 9; root.add(m);
  }
}

/* ======================= REMOTE OFFICES & FACTORY (park) ======================= */
function tower(b: Batch, u: number, v: number, w: number, d: number, h: number, col: string, glass: string) {
  b.box(u, v, 0, w, d, h, col);
  for (let z = 0.8; z < h - 0.4; z += 0.9) {
    for (let a = u + 0.4; a < u + w - 0.5; a += 0.8) b.fV(v + d + 0.01, a, a + 0.45, z, z + 0.5, glass);
    for (let c = v + 0.4; c < v + d - 0.5; c += 0.8) b.fU(u - 0.01, c, c + 0.45, z, z + 0.5, glass);
  }
  b.fT(h + 0.005, u + 0.2, u + w - 0.2, v + 0.2, v + d - 0.2, lighten(col));
}
function lighten(hex: string) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).map(x => Math.round(x + (255 - x) * 0.2));
  return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
}
function remoteFactory(root: THREE.Object3D, b: Batch, u: number, v: number) {
  b.box(u, v, 0, 6, 4, 2.2, '#cdd4e0');
  for (let i = 0; i < 3; i++) { b.box(u + i * 2, v, 2.2, 2, 4, 0.5, '#2f6fd0'); b.fU(u + i * 2 - 0.01, v + 0.2, v + 3.8, 2.25, 2.65, '#bfe5ff'); }
  b.fV(v + 4.01, u + 0.5, u + 2.2, 0.2, 1.6, '#2a3350');
  for (let x = u + 2.8; x < u + 5.8; x += 0.9) b.fV(v + 4.01, x, x + 0.6, 1.1, 1.8, '#7fb8e8');
  b.cyl(u + 5.3, v + 3.2, 2.2, 0.32, 2.0, '#9aa2b3');
  // chimney smoke puffs
  const puffs: THREE.Mesh[] = [];
  const pm = new THREE.MeshBasicMaterial({ color: '#969faf', transparent: true, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), pm.clone());
    root.add(m); puffs.push(m);
  }
  animate(t => puffs.forEach((m, i) => {
    const f = (t * 0.3 + i / 3) % 1;
    m.position.set(u + 5.3 + f * 0.35, (4.4 + f * 2) * SZ, v + 3.2 + f * 0.35);
    m.scale.setScalar(0.6 + f * 1.4);
    (m.material as THREE.MeshBasicMaterial).opacity = 0.5 - f * 0.5;
  }));
}

/* ======================= PRODUCTION ANDON TV stand (behind the press line) ======================= */
/**
 * Floor-standing 2-post TV stand in the gap behind Press 3 / Press 4, facing the shop floor (+v).
 * Live (simulated) display: status + OEE of every press and die-cast machine, and plan vs actual.
 */
function productionAndon(root: THREE.Object3D, b: Batch) {
  // stands on the yard strip behind the press line (slab edge is v = 0), clear of the presses and their tags
  const u0 = 17.6, u1 = 21.0, v = -1.3, z0 = 2.3, z1 = 4.4, W = u1 - u0, H = z1 - z0;
  // base feet, two posts, rear housing and a header bar
  for (const pu of [u0 + 0.55, u1 - 0.75]) {
    b.box(pu - 0.25, v - 0.35, 0, 0.7, 0.9, 0.12, '#3a4152');
    b.box(pu, v - 0.05, 0.12, 0.2, 0.2, z0 - 0.05, '#4a5263', { edge: false });
  }
  b.box(u0 - 0.08, v - 0.18, z0 - 0.08, W + 0.16, 0.2, H + 0.16, '#0b1019');
  b.box(u0 - 0.08, v - 0.18, z1 + 0.08, W + 0.16, 0.2, 0.32, '#1b2a6b');
  root.add(label('PRODUCTION ANDON', { font: '800 13px', color: '#ffffff', orient: 'v', at: [u0 + W / 2, v + 0.03, z1 + 0.15], align: 'center' }));
  const STC = ['#22c55e', '#f5b301', '#ef4444'];
  const ids = MACH.filter(m => m.kind === 'press' || m.kind === 'dc');
  root.add(screen('v', v + 0.03, u0, u1, z0, z1, (g, w, h, t) => {
    units(g, w, h, W, H);
    g.fillStyle = '#0a0f1a'; g.fillRect(0, 0, W, H);
    // header
    g.fillStyle = '#13204a'; g.fillRect(0, H - 0.26, W, 0.26);
    txt(g, 'PRESS & DIE CAST LINE', 0.08, H - 0.18, 0.13, '#ffffff', 'left', 800);
    txt(g, 'SHIFT A  ' + new Date().toLocaleTimeString('en-GB'), W - 0.08, H - 0.18, 0.1, '#9fc3ff', 'right');
    // machine tiles: 6 presses (row 1), 5 die casts (row 2)
    const tileW = (W - 0.16 - 5 * 0.05) / 6, tileH = 0.5;
    ids.forEach((m, i) => {
      const row = m.kind === 'press' ? 0 : 1, col = row === 0 ? i : i - 6;
      const x = 0.08 + col * (tileW + 0.05), y = H - 0.36 - tileH - row * (tileH + 0.06);
      const alarm = m.st === 2 && (t * 2 | 0) % 2 === 0;
      g.fillStyle = alarm ? '#7f1d1d' : STC[m.st]; g.fillRect(x, y, tileW, tileH);
      txt(g, m.kind === 'press' ? 'P' + (i + 1) : 'DC' + (i - 5), x + tileW / 2, y + 0.3, 0.13, '#0a0f1a', 'center', 800);
      txt(g, Math.round(m.oee) + '%', x + tileW / 2, y + 0.1, 0.11, '#0a0f1a', 'center', 700);
    });
    // plan vs actual
    const plan = 12800, act = Math.round(SIM.parts), eff = Math.min(100, act / plan * 100);
    const by = 0.1;
    [['PLAN', plan.toLocaleString('en-IN'), '#9fc3ff'], ['ACTUAL', act.toLocaleString('en-IN'), '#ffffff'], ['EFF.', eff.toFixed(1) + '%', eff > 95 ? '#22c55e' : '#f5b301']]
      .forEach(([k, val, c], j) => {
        const x = 0.08 + j * (W - 0.16) / 3;
        txt(g, k, x, by + 0.2, 0.08, '#7f8db0', 'left', 700);
        txt(g, val, x, by + 0.03, 0.15, c, 'left', 800);
      });
  }, { ppu: 200, hz: 2 }));
}

/* ======================= PRODUCTION OFFICE (glass, behind the ANDON stand) ======================= */
/**
 * Glass-walled shop-floor production office on the yard strip behind the press line:
 * aluminium frame, see-through walls (door gap facing the floor), four desks with monitors and chairs
 * facing a production-plan board on the back wall.
 */
function productionOffice(root: THREE.Object3D, b: Batch) {
  const u0 = 14.4, u1 = 24.6, v0 = -6.4, v1 = -2.8, h = 2.6;
  const glass = new Batch('office-glass');
  // floor and frame
  b.fT(0.03, u0, u1, v0, v1, ['#eef1f5', '#1a2a4c']);
  const post = (u: number, v: number) => b.box(u - 0.06, v - 0.06, 0, 0.12, 0.12, h, '#9aa4b4', { edge: false });
  for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 4) { post(u, v0); post(u, v1); }
  for (const v of [v0 + (v1 - v0) / 2]) { post(u0, v); post(u1, v); }
  b.box(u0 - 0.06, v0 - 0.06, h, u1 - u0 + 0.12, 0.12, 0.1, '#9aa4b4', { edge: false });
  b.box(u0 - 0.06, v1 - 0.06, h, u1 - u0 + 0.12, 0.12, 0.1, '#9aa4b4', { edge: false });
  b.box(u0 - 0.06, v0 - 0.06, h, 0.12, v1 - v0 + 0.12, 0.1, '#9aa4b4', { edge: false });
  b.box(u1 - 0.06, v0 - 0.06, h, 0.12, v1 - v0 + 0.12, 0.1, '#9aa4b4', { edge: false });
  // see-through walls (front wall has a door gap in the middle)
  const G: [string, string] = ['rgba(170,215,245,.22)', 'rgba(90,170,255,.16)'];
  const doorA = 19.0, doorB = 20.2;
  glass.poly([[u0, v0, 0], [u1, v0, 0], [u1, v0, h], [u0, v0, h]], G, [0, 0, 1]);
  glass.poly([[u0, v1, 0], [doorA, v1, 0], [doorA, v1, h], [u0, v1, h]], G, [0, 0, 1]);
  glass.poly([[doorB, v1, 0], [u1, v1, 0], [u1, v1, h], [doorB, v1, h]], G, [0, 0, 1]);
  glass.poly([[u0, v0, 0], [u0, v1, 0], [u0, v1, h], [u0, v0, h]], G, [-1, 0, 0]);
  glass.poly([[u1, v0, 0], [u1, v1, 0], [u1, v1, h], [u1, v0, h]], G, [-1, 0, 0]);
  const gm = glass.build(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 6 });
  root.add(gm);
  // frosted band with the office name on the front glass
  b.fV(v1 + 0.01, u0 + 0.3, doorA - 0.3, 1.0, 1.25, ['#d7e6f3', '#24406e']);
  b.fV(v1 + 0.01, doorB + 0.3, u1 - 0.3, 1.0, 1.25, ['#d7e6f3', '#24406e']);
  // desks with monitors (screens face the person at the desk, toward the back wall)
  for (const du of [15.0, 17.3, 20.6, 22.9]) {
    b.box(du, -4.2, 0.72, 1.7, 0.75, 0.06, '#d9b27c');
    for (const lu of [du + 0.05, du + 1.55]) b.box(lu, -4.15, 0, 0.1, 0.65, 0.72, '#6b7280', { edge: false });
    for (const mu of [du + 0.2, du + 0.95]) {
      b.box(mu, -4.25, 0.78, 0.55, 0.06, 0.4, '#151b2a', { edge: false });
      blinkScreen(root, 'v', -4.18, mu + 0.03, mu + 0.52, 0.81, 1.15, t => ((t * 0.3 + mu) | 0) % 3 ? '#4fb3ff' : '#2ecc71');
    }
    chair(b, du + 0.6, -3.3);
  }
  // production-plan board on the back wall, facing into the office (and the shop floor)
  b.box(16.2, v0 + 0.05, 1.15, 6.0, 0.12, 1.4, '#1b2333');
  root.add(screen('v', v0 + 0.18, 16.3, 22.1, 1.2, 2.5, (g, w, h2, t) => {
    const Wu = 5.8, Hu = 1.3;
    units(g, w, h2, Wu, Hu);
    g.fillStyle = '#f4f7fb'; g.fillRect(0, 0, Wu, Hu);
    g.fillStyle = '#1b2a6b'; g.fillRect(0, Hu - 0.22, Wu, 0.22);
    txt(g, 'PRODUCTION PLAN · THIS WEEK', 0.1, Hu - 0.16, 0.12, '#ffffff', 'left', 800);
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const lines = ['Presses', 'Die Cast', 'Assembly', 'Machining'];
    const cw = (Wu - 1.1) / days.length;
    days.forEach((d, i) => txt(g, d, 1.1 + i * cw + cw / 2, Hu - 0.36, 0.08, '#5b6a9a', 'center', 800));
    lines.forEach((ln, r) => {
      const y = Hu - 0.56 - r * 0.2;
      txt(g, ln, 0.1, y + 0.03, 0.09, '#1b2a6b', 'left', 700);
      days.forEach((_, i) => {
        const done = i < 3 || (i === 3 && ((t * 0.2 + r) % 2) < 1.4);   // simulated: first days complete
        g.fillStyle = done ? '#22c55e' : i === 3 ? '#f5b301' : '#cbd5e1';
        g.fillRect(1.1 + i * cw + 0.04, y - 0.04, cw - 0.08, 0.14);
      });
    });
  }, { ppu: 160, hz: 1 }));
  // sign
  const sign = label('SHOP FLOOR OFFICE', { font: '800 13px', color: INK, bg: ['rgba(255,255,255,.94)', 'rgba(10,22,50,.92)'], orient: 'bill', at: [14.6, -6.2, 3.3], align: 'center' });   // above the back-left corner, clear of the desks
  (sign.material as THREE.MeshBasicMaterial).depthTest = false; sign.renderOrder = 9;
  root.add(sign);
}

/* ======================= BACK YARD behind the press line (v −7 … 0) ======================= */
/** Billboard sign that stays readable above walls and racks. */
function yardSign(root: THREE.Object3D, text: string, u: number, v: number, z: number) {
  const s = label(text, { font: '800 13px', color: INK, bg: ['rgba(255,255,255,.94)', 'rgba(10,22,50,.92)'], orient: 'bill', at: [u, v, z], align: 'center' });
  (s.material as THREE.MeshBasicMaterial).depthTest = false; s.renderOrder = 9;
  root.add(s);
}
/** Painted floor zone: light tint and a yellow safety border. */
function floorZone(b: Batch, u0: number, u1: number, v0: number, v1: number) {
  b.fT(0.02, u0, u1, v0, v1, ['#e9edf3', '#16233f']);
  const Y: [string, string] = ['#f2b400', '#c99400'];
  b.line([u0, v0], [u1, v0], 0.025, 0.12, Y); b.line([u1, v0], [u1, v1], 0.025, 0.12, Y);
  b.line([u1, v1], [u0, v1], 0.025, 0.12, Y); b.line([u0, v1], [u0, v0], 0.025, 0.12, Y);
}
/** Horizontal cylinder with its axis along v (a steel coil lying on a saddle). */
function coil(b: Batch, u: number, v: number, r: number, len: number) {
  const outer = new THREE.CylinderGeometry(r, r, len, 22).rotateX(Math.PI / 2).scale(1, SZ, 1).translate(u, (r + 0.18) * SZ, v);
  b.geometry(outer, ['#a7b0bb', '#56606e']); outer.dispose();
  const eye = new THREE.CylinderGeometry(r * 0.42, r * 0.42, len + 0.02, 16).rotateX(Math.PI / 2).scale(1, SZ, 1).translate(u, (r + 0.18) * SZ, v);
  b.geometry(eye, ['#3b434f', '#151b25']); eye.dispose();
  b.box(u - r * 0.8, v - len / 2 - 0.05, 0, r * 1.6, len + 0.1, 0.22, '#3a4152');   // saddle
}

/**
 * Fills the strip between the north fence and the press line with what a real press / die-cast shop keeps there:
 * coil & sheet store under a gantry crane, RFID die store with a die-change cart (left of the shop-floor office),
 * compressed-air utilities with energy meters and scrap bins (right of it).
 */
function backYard(root: THREE.Object3D, b: Batch) {
  /* ---- coil & sheet store under a gantry crane ---- */
  const c0 = -11.4, c1 = -1.8, v0 = -6.5, v1 = -0.8;
  floorZone(b, c0, c1, v0, v1);
  for (const cu of [-10.1, -7.8, -5.5]) for (const cv of [-5.1, -2.3]) coil(b, cu, cv, 0.72, 1.15);
  // sheet bundles on dunnage
  for (const [su, sv, n] of [[-3.6, -5.6, 5], [-3.6, -3.3, 3]] as [number, number, number][]) {
    b.box(su - 0.85, sv - 0.65, 0, 1.7, 1.3, 0.12, '#7a5a35');
    for (let i = 0; i < n; i++) b.box(su - 0.8, sv - 0.6, 0.12 + i * 0.09, 1.6, 1.2, 0.08, i % 2 ? '#c3cad3' : '#b3bbc6', { edge: i === n - 1 });
  }
  // gantry crane: four legs, end beams, twin bridge girders, trolley and hook
  const CY = '#f2b400', CD = '#c98f00', zc = 4.3;
  for (const lu of [c0 + 0.1, c1 - 0.35]) {
    for (const lv of [v0 + 0.1, v1 - 0.35]) b.box(lu, lv, 0, 0.25, 0.25, zc, CY);
    b.box(lu - 0.05, v0 + 0.05, zc, 0.35, v1 - v0 - 0.1, 0.3, CD);
  }
  for (const gv of [-4.05, -3.35]) b.box(c0 + 0.1, gv, zc + 0.3, c1 - c0 - 0.2, 0.22, 0.35, CY);
  b.box(-7.4, -4.15, zc + 0.05, 0.9, 1.2, 0.5, '#2b313c');                 // trolley
  b.box(-7.0, -3.6, 1.9, 0.04, 0.04, zc - 1.85, '#2b313c', { edge: false });   // hoist rope
  b.box(-7.2, -3.8, 1.6, 0.44, 0.44, 0.3, '#e0402a');                    // hook block
  yardSign(root, 'COIL & SHEET STORE', (c0 + c1) / 2, v0 + 0.3, 5.6);

  /* ---- RFID die store + die-change cart ---- */
  const d0 = -0.6, d1 = 13.4;
  floorZone(b, d0, d1, -6.6, -2.4);
  const UP = '#2c5fa8', BEAM = '#e07b1f';
  const DIE = ['#5b6b7d', '#4f6f5a', '#6b5b7d', '#7d6b4f'];
  for (const [rv, depth] of [[-6.4, 1.2], [-4.1, 1.2]] as [number, number][]) {
    const bays = 4, bw = (d1 - d0 - 0.6) / bays;
    for (let i = 0; i <= bays; i++) { const u = d0 + 0.3 + i * bw; b.box(u - 0.08, rv, 0, 0.16, 0.12, 2.9, UP, { edge: false }); b.box(u - 0.08, rv + depth - 0.12, 0, 0.16, 0.12, 2.9, UP, { edge: false }); }
    for (const lz of [0.15, 1.1, 2.05]) {
      b.box(d0 + 0.3, rv, lz, d1 - d0 - 0.6, 0.12, 0.14, BEAM, { edge: false });
      b.box(d0 + 0.3, rv + depth - 0.12, lz, d1 - d0 - 0.6, 0.12, 0.14, BEAM, { edge: false });
      for (let i = 0; i < bays; i++) {
        if ((i * 3 + lz * 7 | 0) % 5 === 4) continue;                       // a few empty slots: dies out at the presses
        const u = d0 + 0.3 + i * bw + 0.25, col = DIE[(i + (lz * 10 | 0)) % DIE.length];
        b.box(u, rv + 0.12, lz + 0.14, bw * 0.42, depth - 0.24, 0.62, col);
        b.box(u + bw * 0.5, rv + 0.12, lz + 0.14, bw * 0.36, depth - 0.24, 0.5, DIE[(i + 2) % DIE.length]);
        b.box(u + 0.05, rv + depth - 0.13, lz + 0.42, 0.18, 0.02, 0.12, '#22c55e', { edge: false });   // RFID tag
      }
    }
  }
  // die-change cart parked in front of the racks, a die on top
  b.box(3.0, -2.1, 0.12, 2.2, 1.1, 0.35, '#f2b400');
  for (const wu of [3.2, 4.8]) for (const wv of [-2.15, -1.15]) b.box(wu, wv, 0, 0.25, 0.12, 0.2, '#14171d', { edge: false });
  b.box(3.4, -1.95, 0.47, 1.3, 0.8, 0.55, DIE[0]);
  b.box(5.25, -1.95, 0.47, 0.12, 0.8, 1.0, '#3a4152', { edge: false });   // push handle
  yardSign(root, 'DIE STORE · RFID TRACKED', (d0 + d1) / 2, -6.2, 4.4);

  /* ---- compressed-air utilities with energy meters ---- */
  const k0 = 25.4, k1 = 33.0;
  floorZone(b, k0, k1, -6.6, -1.4);
  for (const cu of [25.9, 28.5]) {
    b.box(cu, -6.2, 0, 2.2, 1.5, 1.75, ['#3d5a80', '#2c4466']);
    for (let i = 0; i < 4; i++) b.fV(-4.69, cu + 0.25 + i * 0.45, cu + 0.55 + i * 0.45, 0.4, 1.4, ['#2a3f5c', '#1a2a40']);   // cooling grille
    b.box(cu + 1.55, -4.72, 0.9, 0.5, 0.04, 0.55, '#151b2a', { edge: false });                                       // meter housing
    blinkScreen(root, 'v', -4.67, cu + 1.59, cu + 2.01, 0.95, 1.4, t => ((t * 0.7 + cu) | 0) % 4 ? '#22c55e' : '#4fb3ff');
  }
  // dryer and vertical air receiver tank
  b.box(31.0, -6.2, 0, 1.0, 1.1, 1.5, ['#c9ced6', '#5e6878']);
  b.cyl(32.2, -3.4, 0, 0.55, 2.6, ['#d5dae1', '#667080'], 20);
  b.cyl(32.2, -3.4, 2.6, 0.35, 0.18, ['#bfc5ce', '#566070'], 20);
  b.box(31.9, -3.7, 0, 0.6, 0.6, 0.15, '#3a4152');
  // air header pipe along the fence, drops to each unit
  b.box(25.6, -6.45, 2.3, 7.0, 0.16, 0.16, '#3fa34d', { edge: false });
  for (const pu of [27.0, 29.6, 31.5]) b.box(pu, -6.45, 1.5, 0.12, 0.16, 0.8, '#3fa34d', { edge: false });
  yardSign(root, 'UTILITIES · ENERGY MONITORED', 29.2, -6.2, 3.7);

  /* ---- scrap & recycle bins ---- */
  floorZone(b, 33.6, 38.0, -6.6, -3.0);
  ([['#2e7d32', '#6b7280'], ['#1565c0', '#9aa3ad'], ['#e65100', '#a1887f']] as [string, string][]).forEach(([c, fill], i) => {
    const u = 34.0 + i * 1.3;
    b.box(u, -6.2, 0, 1.15, 2.6, 1.1, c);
    b.box(u + 0.08, -6.12, 1.1, 0.99, 2.44, 0.06, fill, { edge: false });   // contents
  });
  yardSign(root, 'SCRAP & RECYCLE', 35.8, -6.2, 2.6);
}

/* ======================= ANDON BOARD on the shop floor ======================= */
function andonBoard(root: THREE.Object3D, b: Batch) {
  const u = 37.9, v = 7;   // posts kept west of the AGV lanes
  b.box(u, v, 0, 0.18, 0.18, 2.6, '#555e6e', { edge: false });
  b.box(u + 0.8, v, 0, 0.18, 0.18, 2.6, '#555e6e', { edge: false });
  b.box(u - 0.3, v - 0.1, 2.6, 1.9, 0.3, 1.3, '#0a1020');
  root.add(screen('v', v + 0.205, u - 0.25, u + 1.55, 2.65, 3.85, (g, w, h, t) => {
    units(g, w, h, 1.8, 1.2);
    g.fillStyle = '#0a1020'; g.fillRect(0, 0, 1.8, 1.2);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const on = Math.sin(t * 0.5 + r * 2 + c * 1.3) > 0.5 ? '#ffb300' : (Math.sin(t * 0.3 + c + r * 5) > -0.6 ? '#2ecc71' : '#ff4b4b');
      g.fillStyle = on; g.fillRect(0.05 + c * 0.27 + 0.0, 0.05 + r * 0.34 + 0.0, 0.15, 0.2);
    }
  }, { ppu: 140 }));
}

export function buildBuildings(root: THREE.Object3D, b: Batch, decals: Batch) {
  warehouse(root, b, decals);
  officeBlock(root, b);
  commandCenter(root, b);
  andonBoard(root, b);
  productionAndon(root, b);
  productionOffice(root, b);
  backYard(root, b);
  // remote offices (HQ tower, branch offices) and the remote factory, in the park
  tower(b, 27, -22, 4, 3.5, 6, '#c0553a', '#ffd9a8');
  tower(b, 31.2, -21.5, 3.5, 3, 4.6, '#c96a4a', '#ffe3bd');
  tower(b, 32, -17, 5, 4, 11, '#2c78d6', '#bfe5ff');
  remoteFactory(root, b, 26, -12.8);
  // props on the floor: raw-material pallets, fire extinguishers
  for (const [u, v, n, c] of [[36.0, 1.3, 3, '#c99b5f'], [36.0, 3.0, 2, '#b78a52'], [32.2, 21.9, 2, '#c99b5f']] as [number, number, number, string][]) pallet(b, u, v, n, c);
  for (const [u, v] of [[1.6, 0.7], [1.6, 24.7], [37.2, 0.7], [37.2, 24.7]]) extinguisher(b, u, v);
  // finished-goods pallet pile at the AMR drop (44.9, 7.6)
  pallet(b, 44.4, 7.0, 2, '#d6a96b');
}
