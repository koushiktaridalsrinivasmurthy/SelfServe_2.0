import * as THREE from 'three';
import { P } from '../core/iso';
import { theme, type TC } from '../core/theme';
import { canvasTexture, FONT } from '../core/labels';
import { dashTexture, quadBezier, ribbonGeometry } from '../core/ribbon';
import { animate } from '../core/anim';
import { CLOUD, ERP } from '../data/layout';

/**
 * Screen-space layer (drawn after the 3D scene, in reference pixels, pans/zooms with the camera):
 * AMG-mIoT cloud, ERP/SAP, server uplinks, remote devices and dotted links from remote sites.
 * Overlay coordinates: three (x, -y) where (x, y) are reference pixels (y down).
 */
const toO = (x: number, y: number, out: THREE.Vector3) => out.set(x, -y, 0);
let order = 0;
function add(root: THREE.Object3D, m: THREE.Object3D) { m.renderOrder = order++; root.add(m); return m; }

/** A canvas-drawn sprite at reference-pixel rect (x, y, w, h); res = canvas px per ref px. */
function canvasRect(root: THREE.Object3D, x: number, y: number, w: number, h: number, res: number,
  draw: (g: CanvasRenderingContext2D, t: number) => void, opts: { hz?: number; themed?: boolean; shear?: number } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const g = c.getContext('2d')!;
  const tex = canvasTexture(c);
  const redraw = (t: number) => { g.setTransform(res, 0, 0, res, 0, 0); g.clearRect(0, 0, w, h); draw(g, t); tex.needsUpdate = true; };
  redraw(0);
  if (opts.hz) animate(t => redraw(t), opts.hz);
  if (opts.themed) theme.on(() => redraw(0));
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(x + w / 2, -(y + h / 2), 0);
  if (opts.shear) { // y' = y + shear * (x - x0)  (reference ctx.transform(1, shear, 0, 1))
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - opts.shear * (p.getX(i) - x));
  }
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  return add(root, m);
}

function dashedLine(root: THREE.Object3D, pts: [number, number][], width: number, dash: number, gap: number, col: TC, speed: number, dots = false, opacity = 1) {
  // faint continuous track under the dashes/dots so every link reads as a line, not just moving dots
  const track = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, color: theme.pick(col), opacity: 0.4 * opacity, side: THREE.DoubleSide });
  add(root, new THREE.Mesh(ribbonGeometry(pts, Math.max(1.6, width * 0.45), 100, toO), track));
  const tex = dashTexture(dash, gap, dots);
  // no mipmaps: keeps small dots/dashes solid at overview zoom instead of averaging them into a faint blur
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: theme.pick(col), opacity, side: THREE.DoubleSide });
  if (typeof col !== 'string') theme.on(() => { mat.color.set(theme.pick(col)); track.color.set(theme.pick(col)); });
  add(root, new THREE.Mesh(ribbonGeometry(pts, width, dash + gap, toO), mat));
  if (speed) animate(t => { tex.offset.x = -t * speed / (dash + gap); });
}

function cloudPath(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.beginPath();
  for (const c of [[-110, 12, 58], [-52, -28, 68], [34, -44, 78], [104, -4, 60], [8, 22, 72]]) {
    g.moveTo(x + (c[0] + c[2]) * s, y + c[1] * s); g.arc(x + c[0] * s, y + c[1] * s, c[2] * s, 0, Math.PI * 2);
  }
}

/** Soft glowing dot that travels along a path. */
function glowDot(root: THREE.Object3D, path: [number, number][], period: number, phase: number, r: number, col = 'rgba(80,200,255,') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, col + '0.9)'); gr.addColorStop(1, col + '0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false }));
  add(root, m);
  animate(t => {
    const f = ((t / period + phase) % 1) * (path.length - 1), i = Math.floor(f), k = f - i;
    const a = path[i], b = path[Math.min(path.length - 1, i + 1)];
    m.position.set(a[0] + (b[0] - a[0]) * k, -(a[1] + (b[1] - a[1]) * k), 0);
  });
}

/** Badge centres of the wireless devices (reference px). */
const wifiDevices: [number, number][] = [];

/** Standard Wi-Fi symbol (dot + three arcs) in a white round badge; the arcs light up one after another. */
function wifiIcon(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#fff'; g.strokeStyle = '#1f8fe0'; g.lineWidth = 2;
  g.beginPath(); g.arc(18, 18, 16, 0, Math.PI * 2); g.fill(); g.stroke();
  const step = Math.floor(t * 3) % 5;   // 0: dot only … 3: all arcs, 4: hold
  g.lineCap = 'round'; g.lineWidth = 2.8;
  for (let i = 0; i < 3; i++) {
    g.strokeStyle = i < step ? '#1f8fe0' : 'rgba(31,143,224,.22)';
    g.beginPath(); g.arc(18, 26, 5 + i * 4.5, Math.PI * 1.25, Math.PI * 1.75); g.stroke();
  }
  g.lineCap = 'butt';
  g.fillStyle = '#1f8fe0'; g.beginPath(); g.arc(18, 26, 2.4, 0, Math.PI * 2); g.fill();
}

export function buildOverlay(root: THREE.Object3D) {
  const { x: CX, y: CY, s } = CLOUD;
  const SRV = P(59.5, 23.5, 2.2);

  // ERP/SAP link to the server room, server uplinks with packets
  // ERP/SAP link: straight down from the ERP cloud, then across into the server room (right angles, no slant)
  const ex = ERP.x + 30, ey = SRV[1] - 28;
  add(root, new THREE.Mesh(ribbonGeometry([[ex, ERP.y + 28], [ex, ey], [SRV[0] - 45, ey]], 2.4, 100, toO),
    (() => { const m = new THREE.MeshBasicMaterial({ color: theme.dark ? '#35b8ff' : '#1f8fe0', depthTest: false, transparent: true, side: THREE.DoubleSide }); theme.on(() => m.color.set(theme.dark ? '#35b8ff' : '#1f8fe0')); return m; })()));
  // two straight uplinks, routed at right angles: up from the server room, then vertically into the cloud
  // (one carries data up to the cloud, the other brings dashboards/commands back down)
  for (const [k, dir] of [[0, 1], [1, -1]] as const) {
    const xc = CX - 70 + k * 34, yTurn = SRV[1] - 70 - k * 18, x0 = SRV[0] - 20 + k * 30;
    const pts: [number, number][] = dir > 0
      ? [[x0, SRV[1] - 34], [x0, yTurn], [xc, yTurn], [xc, CY + 92]]
      : [[xc, CY + 92], [xc, yTurn], [x0, yTurn], [x0, SRV[1] - 34]];
    dashedLine(root, pts, 3, 9, 8, '#e24040', 20);
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), len = seg.reduce((a, b) => a + b, 0);
    const packets = Array.from({ length: 3 }, () => add(root, new THREE.Mesh(new THREE.CircleGeometry(5, 16), new THREE.MeshBasicMaterial({ color: '#ff4b4b', depthTest: false, transparent: true }))));
    animate(t => packets.forEach((p, n) => {
      let d = ((t * 0.25 + n / 3) % 1) * len, i = 0;
      while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const a = pts[i], b = pts[i + 1], q = d / seg[i];
      p.position.set(a[0] + (b[0] - a[0]) * q, -(a[1] + (b[1] - a[1]) * q), 0);
    }));
  }

  // AMG-mIoT cloud (3D extruded look) + live dashboard tile
  canvasRect(root, CX - 210, CY - 160, 440, 320, 3, g => {
    const x = 210, y = 160;
    for (let i = 14; i > 0; i--) { cloudPath(g, x + i * 1.5, y + i * 1.9, s); const k = 0.55 + i * 0.02; g.fillStyle = `rgb(${Math.round(0x1a * k)},${Math.round(0x6f * k)},${Math.round(0xb5 * k)})`; g.fill(); }
    cloudPath(g, x, y, s);
    const gr = g.createLinearGradient(x, y - 120, x, y + 90); gr.addColorStop(0, '#5ec3ff'); gr.addColorStop(1, '#1f8fe0');
    g.fillStyle = gr; g.fill();
    // upright product name (no slant) + SaaS subtitle
    g.save(); g.translate(x + 2, y - 10); g.textAlign = 'center';
    g.font = `900 48px ${FONT}`;
    g.fillStyle = '#0b4f8e'; g.fillText('AMG-mIoT', 2, 3); g.fillStyle = '#fff'; g.fillText('AMG-mIoT', 0, 0);
    g.font = `700 19px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText('Cloud SaaS Platform', 0, 34);
    g.restore();
  });
  // live dashboard: a monitor on a stand showing what the cloud computes (line trend, bars, OEE gauge)
  canvasRect(root, CX + 100, CY + 30, 150, 132, 3, (g, t) => {
    // stand
    g.fillStyle = '#56607a'; g.fillRect(68, 104, 14, 16); g.beginPath(); g.roundRect(48, 118, 54, 8, 4); g.fill();
    // bezel + screen
    g.fillStyle = '#1a2236'; g.beginPath(); g.roundRect(0, 0, 150, 108, 8); g.fill();
    g.fillStyle = '#0d1a33'; g.fillRect(6, 6, 138, 96);
    // header bar
    g.fillStyle = '#1f8fe0'; g.fillRect(6, 6, 138, 15);
    g.fillStyle = '#fff'; g.font = `800 10px ${FONT}`; g.textAlign = 'left'; g.fillText('LIVE DASHBOARD', 11, 17);
    g.fillStyle = Math.floor(t * 2) % 2 ? '#2ecc71' : '#1b6b3f'; g.beginPath(); g.arc(136, 13.5, 3.2, 0, Math.PI * 2); g.fill();
    // line trend (moving)
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(11, 32 + k * 12); g.lineTo(92, 32 + k * 12); g.stroke(); }
    g.strokeStyle = '#35e0ff'; g.lineWidth = 2.4; g.beginPath();
    for (let i = 0; i <= 20; i++) { const x = 11 + i * 4.05, y = 50 - 12 * (0.5 + 0.5 * Math.sin(i * 0.7 + t * 1.6)) - 4 * Math.sin(i * 1.9 + t); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    // bars
    const bc = ['#2ecc71', '#2ecc71', '#ffcf1a', '#2ecc71', '#ff5a4d', '#2ecc71', '#2ecc71'];
    for (let i = 0; i < 7; i++) {
      const h = 10 + 22 * (0.5 + 0.5 * Math.sin(t * 1.2 + i * 1.3));
      g.fillStyle = bc[i]; g.fillRect(12 + i * 11.5, 96 - h, 8, h);
    }
    // OEE gauge
    const oee = 0.8 + 0.04 * Math.sin(t * 0.5);
    g.lineCap = 'round'; g.lineWidth = 7;
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.arc(119, 56, 17, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    g.strokeStyle = '#2ecc71'; g.beginPath(); g.arc(119, 56, 17, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * oee)); g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 11px ${FONT}`; g.fillText(Math.round(oee * 100) + '%', 119, 60);
    g.font = `700 8px ${FONT}`; g.fillStyle = '#9fc3ff'; g.fillText('OEE', 119, 84);
    g.fillStyle = '#ffcf1a'; g.font = `800 9px ${FONT}`; g.fillText('⚠ 1 alert', 119, 96);
  }, { hz: 6 });
  // ERP/SAP cloud
  canvasRect(root, ERP.x - 70, ERP.y - 50, 140, 90, 4, g => {
    cloudPath(g, 70, 50, 0.34); g.fillStyle = theme.dark ? '#2a6fa8' : '#9fd3f2'; g.fill();
    g.fillStyle = theme.dark ? '#fff' : '#1b2a6b'; g.font = `700 21px ${FONT}`; g.textAlign = 'center'; g.fillText('ERP/SAP', 70, 58);
  }, { themed: true });

  // remote devices: laptop + phone with wifi waves
  const lx = 640, ly = -760, px = 760, py = -760;
  canvasRect(root, lx - 5, ly - 80, 95, 100, 4, g => {
    g.translate(5, 80);
    g.fillStyle = '#1a2236'; g.beginPath(); g.moveTo(0, 0); g.lineTo(54, -27); g.lineTo(54, -72); g.lineTo(0, -45); g.closePath(); g.fill();
    g.fillStyle = '#35b8ff'; g.beginPath(); g.moveTo(5, -6); g.lineTo(49, -28); g.lineTo(49, -66); g.lineTo(5, -44); g.closePath(); g.fill();
    g.fillStyle = '#2b3142'; g.beginPath(); g.moveTo(0, 0); g.lineTo(54, -27); g.lineTo(84, -12); g.lineTo(30, 15); g.closePath(); g.fill();
  });
  canvasRect(root, px - 2, py - 82, 38, 78, 4, g => {
    g.fillStyle = '#1a2236'; g.beginPath(); g.roundRect(2, 2, 34, 74, 5); g.fill(); g.fillStyle = '#35b8ff'; g.fillRect(5, 6, 28, 62);
  });
  // wireless: radio pulses spreading from each device + the familiar Wi-Fi symbol in a round badge
  wifiDevices.length = 0;
  for (const [wx, wy, ph] of [[lx + 30, ly - 96, 0], [px + 17, py - 96, 0.5]]) {
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(15, 17.5, 40),
        new THREE.MeshBasicMaterial({ color: '#35b8ff', transparent: true, depthTest: false, depthWrite: false }));
      ring.position.set(wx, -wy, 0);
      add(root, ring);
      animate(t => {
        const k = (t * 0.6 + ph + i * 0.5) % 1;
        ring.scale.setScalar(1 + k * 1.6);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k);
      });
    }
    canvasRect(root, wx - 18, wy - 18, 36, 36, 6, (g, t) => wifiIcon(g, t + ph * 2), { hz: 8 });
    wifiDevices.push([wx, wy]);
  }
  canvasRect(root, lx - 22, ly + 26, 170, 24, 4, g => {
    g.fillStyle = theme.dark ? 'rgba(10,22,50,.9)' : 'rgba(255,255,255,.95)';
    g.strokeStyle = '#1f8fe0'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(1, 1, 168, 22, 11); g.fill(); g.stroke();
    g.fillStyle = theme.dark ? '#cfe3ff' : '#1b2a6b'; g.font = `800 11.5px ${FONT}`; g.textAlign = 'center';
    g.fillText('REMOTE ACCESS · Wi-Fi / 5G', 85, 16);
  }, { themed: true });

  // dotted links from devices / branch office / remote factory to the cloud, with travelling glow
  const LC: TC = ['#3c6fb0', '#8fc9ff'];
  const main = quadBezier([px + 34, py - 90], [1500, -1130], [CX - 170, CY + 10]);
  // data transfer both ways: blue = data up to the cloud, green = dashboards / commands back down
  const UP = 'rgba(80,200,255,', DOWN = 'rgba(60,220,120,';
  dashedLine(root, main, 6, 4, 8, LC, 30, true);
  glowDot(root, main, 1 / 0.12, 0, 22, UP); glowDot(root, main, 1 / 0.12, 0.5, 22, UP);
  glowDot(root, [...main].reverse(), 1 / 0.1, 0.25, 20, DOWN);
  const b1 = P(28.5, -20.5, 6.4), f1 = P(29, -10.8, 3);
  const l1 = quadBezier([b1[0], b1[1]], [1100, -1090], [CX - 170, CY + 20]);
  const l2 = quadBezier([f1[0], f1[1]], [1000, -1090], [CX - 170, CY + 30]);
  dashedLine(root, l1, 5.5, 4, 8, LC, 30, true); glowDot(root, l1, 1 / 0.12, 0.35, 20, UP); glowDot(root, [...l1].reverse(), 1 / 0.1, 0.8, 18, DOWN);
  dashedLine(root, l2, 5.5, 4, 8, LC, 30, true); glowDot(root, l2, 1 / 0.12, 0.7, 20, UP); glowDot(root, [...l2].reverse(), 1 / 0.1, 0.1, 18, DOWN);
  // small legend for the two directions, beside the cloud
  canvasRect(root, CX + 75, CY + 172, 200, 40, 4, g => {   // under the dashboard, clear of the uplinks and ERP
    g.fillStyle = theme.dark ? 'rgba(10,22,50,.85)' : 'rgba(255,255,255,.92)';
    g.beginPath(); g.roundRect(0, 0, 200, 40, 8); g.fill();
    g.font = `700 11px ${FONT}`; g.fillStyle = theme.dark ? '#cfe3ff' : '#1b2a6b';
    g.fillStyle = '#35b8ff'; g.beginPath(); g.arc(12, 13, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2ecc71'; g.beginPath(); g.arc(12, 29, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = theme.dark ? '#cfe3ff' : '#1b2a6b';
    g.fillText('Machine data → cloud', 24, 17); g.fillText('Dashboards / commands → users', 24, 33);
  }, { themed: true });

  // "REMOTE / OFFICES & FACTORIES" heading (skewed like the reference)
  const ink = () => theme.dark ? '#cfe3ff' : '#1b2a6b';
  canvasRect(root, 40, -470 - 44, 230, 60, 4, g => {
    g.fillStyle = ink(); g.font = `italic 900 44px ${FONT}`; g.fillText('REMOTE', 0, 44);
  }, { themed: true, shear: -0.45 });
  canvasRect(root, 207, -512 - 22, 140, 60, 4, g => {
    g.fillStyle = ink(); g.font = `italic 800 22px ${FONT}`; g.fillText('OFFICES &', 8, 22); g.fillText('FACTORIES', 0, 48);
  }, { themed: true, shear: -0.3 });
}
