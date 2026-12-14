import * as THREE from 'three';
import { Batch, mulberry } from '../core/batch';
import { SZ, W } from '../core/iso';
import { theme } from '../core/theme';
import { label, screen } from '../core/labels';
import { animate } from '../core/anim';
import { IN_BARRIER, OUT_BARRIER, ROAD_U } from '../data/layout';
import { EXIT_V } from '../sim/sim';

/** Barrier arm pivots, exposed so the truck logic (milestone 4) can open them. */
export const barriers: { pivot: THREE.Object3D; gu: number; gv: number; phase: 'in' | 'out' }[] = [];

/** Factory premises: perimeter fence, pillars, trees, security booths, IN/OUT barriers, road arrows. */
export function buildPerimeter(root: THREE.Object3D, solids: Batch, glass: Batch) {
  // ---- fence: translucent mesh panels, rails, posts, wires ----
  const wires: number[] = [];
  const fence = (u0: number, v0: number, u1: number, v1: number) => {
    const H = 1.8, L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 4));
    for (let i = 0; i < n; i++) {
      const a = [u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n], b = [u0 + (u1 - u0) * (i + 1) / n, v0 + (v1 - v0) * (i + 1) / n];
      glass.poly([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], H], [a[0], a[1], H]], ['rgba(150,162,176,.24)', 'rgba(120,150,190,.20)'],
        u0 === u1 ? [-1, 0, 0] : [0, 0, 1]);
      solids.box(a[0] - 0.05, a[1] - 0.05, 0, 0.1, 0.1, H + 0.05, '#4b5565', { edge: false });
      const sl = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(2, Math.round(sl / 0.55));
      for (let j = 1; j < k; j++) {
        const q = [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k];
        wires.push(q[0], 0, q[1], q[0], H * SZ, q[1]);
      }
    }
    // rails
    const du = u1 - u0, dv = v1 - v0;
    for (const z of [H - 0.04, 0.04]) {
      if (du) solids.box(Math.min(u0, u1), v0 - 0.025, z, Math.abs(du), 0.05, 0.05, '#5c6676', { edge: false });
      else solids.box(u0 - 0.025, Math.min(v0, v1), z, 0.05, Math.abs(dv), 0.05, '#5c6676', { edge: false });
    }
  };
  fence(-14, -7, 61.5, -7); fence(61.5, -7, 61.5, 40.5); fence(61.5, 40.5, 46.1, 40.5);
  fence(38.4, 40.5, 38.6, 40.5); fence(38.6, 40.5, 38.6, 39.6); fence(38.6, 39.6, -14, 39.6);   // south fence moved out for a wider exit road
  fence(-14, 36.0, -14, 25.2); fence(-14, 22.2, -14, -7);
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const wm = new THREE.LineBasicMaterial({ color: theme.dark ? 0x8caad2 : 0x6e7a8a, transparent: true, opacity: 0.3 });
  theme.on(() => wm.color.set(theme.dark ? 0x8caad2 : 0x6e7a8a));
  root.add(new THREE.LineSegments(wg, wm));

  // gate pillars
  const pillar = (u: number, v: number) => { solids.box(u, v, 0, 0.4, 0.4, 2.3, '#4b5565'); solids.box(u - 0.05, v - 0.05, 2.3, 0.5, 0.5, 0.15, '#d9a400'); };
  pillar(38.4, 40.3); pillar(46.1, 40.3);                 // IN gate (east road)
  pillar(-14.2, 35.8); pillar(-14.2, 39.6);               // OUT gate (west, south yard road)
  pillar(-14.2, 25.2); pillar(-14.2, 21.9);

  // security booths (OUT gate, IN gate, pedestrian gate)
  const booth = (u: number, v: number) => {
    solids.box(u, v, 0, 1.5, 1.7, 2.1, '#e9eef6');
    solids.fU(u - 0.01, v + 0.25, v + 1.45, 1.0, 1.7, '#7fc5ff');
    solids.fV(v + 1.71, u + 0.2, u + 1.3, 1.0, 1.7, '#7fc5ff');
    solids.box(u - 0.15, v - 0.15, 2.1, 1.8, 2.0, 0.22, '#2f6fd0');
  };
  booth(-17.2, 40.3); booth(36.4, 39.8); booth(-12.6, 25.5);

  // barrier arms (red/white), pivot at the post top; closed = horizontal
  for (const [b, phase] of [[OUT_BARRIER, 'out'], [IN_BARRIER, 'in']] as const) {
    solids.box(b.u - 0.18, b.v - 0.18, 0, 0.36, 0.36, 1.2, '#4d5565');
    const arm = new Batch('barrier-arm');
    const L = b.len, n = Math.max(6, Math.round(b.len * 3.2));
    for (let i = 0; i < n; i++) arm.box(i * L / n, -0.08, -0.08, L / n, 0.16, 0.16, i % 2 ? '#ffffff' : '#c92a2a', { edge: false });
    const mesh = arm.build(new THREE.MeshLambertMaterial({ vertexColors: true }), { cast: true });
    const pivot = new THREE.Group();
    W(b.u, b.v, 1.2, pivot.position);
    // IN arm spans the east road along +u; OUT arm spans the south yard road along -v
    if (phase === 'out') pivot.rotation.y = Math.PI / 2;
    pivot.add(mesh);
    root.add(pivot);
    barriers.push({ pivot, gu: b.gu, gv: b.gv, phase });
  }
  root.add(label('OUT', { font: '800 24px', color: '#ffffff', bg: '#d93636', orient: 'bill', at: [-15.6, 40.3, 3.9], align: 'center' }));
  root.add(label('IN', { font: '800 24px', color: '#ffffff', bg: '#1fa85a', orient: 'bill', at: [37.4, 39.9, 3.9], align: 'center' }));

  // pedestrian turnstile with biometric scanner (west entry)
  {
    const u = -1.6, v = 22.2;
    solids.box(u, v, 0, 0.6, 0.5, 1.2, '#d9dee8'); solids.box(u, v + 2.1, 0, 0.6, 0.5, 1.2, '#d9dee8');
    solids.box(u, v + 0.6, 0.9, 0.4, 1.4, 0.08, '#c0392b', { edge: false });
    solids.box(u - 0.1, v + 0.7, 2.1, 0.2, 1.2, 0.5, '#1b2a6b');
    root.add(screen('v', v + 0.51, u + 0.1, u + 0.5, 0.7, 1.1, (g, w, h, t) => {
      const ok = ((t * 0.7) % 4) < 1;
      g.fillStyle = ok ? '#2ecc71' : '#2e7fd9'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = w * 0.06;
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.25, 0, Math.PI * 2); g.stroke();
    }, { ppu: 120, hz: 4 }));
    solids.box(u + 0.15, v + 0.1, 1.2, 0.3, 0.3, 0.15, '#35c6ff');
  }

  // road arrows: green toward the dock on the east road (IN), red toward the OUT gate on the south yard road
  const arrowGeo = new THREE.BufferGeometry();
  const ap = [[43, -1.3], [43.7, 0.4], [43, -0.15], [42.3, 0.4]].map(([u, v]) => [u - ROAD_U, v]);
  arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    ap[0][0], 0, ap[0][1], ap[2][0], 0, ap[2][1], ap[1][0], 0, ap[1][1],
    ap[0][0], 0, ap[0][1], ap[3][0], 0, ap[3][1], ap[2][0], 0, ap[2][1]], 3));
  const mkArrows = (from: number, to: number, col: string, op: number, west = false) => {
    const n = Math.ceil((to - from) / 2.4) + 1;
    const inst = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }), n);
    inst.frustumCulled = false; inst.renderOrder = 3;
    root.add(inst);
    const m4 = new THREE.Matrix4();
    animate(t => {
      let c = 0;
      for (let x = from; x < to; x += 2.4) {
        const d = x - ((t * 1.2) % 2.4) + 2.4;
        if (west) m4.makeRotationY(Math.PI / 2).setPosition(d, 0.04 * SZ, EXIT_V);   // tip toward -u
        else m4.makeTranslation(ROAD_U, 0.04 * SZ, d);
        inst.setMatrixAt(c++, m4);
      }
      inst.count = c; inst.instanceMatrix.needsUpdate = true;
    });
  };
  mkArrows(-24, 30, '#ff4b4b', 0.8, true);
  mkArrows(30, 44, '#2ecc71', 0.85);

  buildTrees(root);
}

/** Trees outside the fence and in the park: instanced trunks + 3-lobe crowns (seeded like the reference). */
function buildTrees(root: THREE.Object3D) {
  const pts: [number, number, number][] = [];
  const rng = mulberry(23);
  const tree = (u: number, v: number) => { const s = 0.85 + rng() * 0.5; if (!(u < -13 && v > 34.8 && v < 41.2)) pts.push([u, v, s]); };
  for (let v = -9; v < 41; v += 3.3) tree(-18.5 + rng() * 1.8, v + rng() * 1.2);
  for (let u = -14; u < 36; u += 3.6) tree(u + rng() * 1.2, 42 + rng() * 1.8);
  for (let u = 36; u < 62; u += 3.7) { if (u > 35.5 && u < 47.5) continue; tree(u + rng() * 1.2, 44 + rng() * 1.5); }
  for (let v = -8; v < 43; v += 3.4) tree(65.2 + rng() * 1.6, v + rng() * 1.2);
  for (let u = -15; u < 22; u += 3.6) tree(u + rng() * 1.2, -10.5 - rng() * 1.5);
  for (let u = 47.5; u < 62; u += 3.6) tree(u + rng() * 1.2, -10.5 - rng() * 1.5);
  for (const [u, v] of [[28, -17], [36, -14.2], [30.5, -14.5], [37, -21]]) pts.push([u, v, 1]);

  const trunkG = new THREE.CylinderGeometry(0.13, 0.15, 1.1 * SZ, 8).translate(0, 0.55 * SZ, 0);
  // crown: main sphere + two lobes offset along the screen-right axis (u+v)
  const crown = new Batch('crown');
  const s1 = new THREE.IcosahedronGeometry(0.62, 2).scale(1, SZ * 1.15, 1).translate(0, 2.0 * SZ, 0);
  const s2 = new THREE.IcosahedronGeometry(0.5, 2).scale(1, SZ * 1.15, 1).translate(-0.24, 1.72 * SZ, -0.24);
  const s3 = new THREE.IcosahedronGeometry(0.5, 2).scale(1, SZ * 1.15, 1).translate(0.24, 1.72 * SZ, 0.24);
  crown.geometry(s1, '#ffffff'); crown.geometry(s2, '#ffffff'); crown.geometry(s3, '#ffffff');
  const crownMesh = crown.build(new THREE.MeshLambertMaterial());
  const crownMat = new THREE.MeshLambertMaterial({ color: theme.dark ? '#2f8a4c' : '#4fb565' });
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#6b4a2b' });
  theme.on(() => crownMat.color.set(theme.dark ? '#2f8a4c' : '#4fb565'));
  const trunks = new THREE.InstancedMesh(trunkG, trunkMat, pts.length);
  const crowns = new THREE.InstancedMesh(crownMesh.geometry, crownMat, pts.length);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  pts.forEach(([u, v, sc], i) => {
    W(u, v, 0, p); s.setScalar(sc);
    m4.compose(p, q, s);
    trunks.setMatrixAt(i, m4); crowns.setMatrixAt(i, m4);
  });
  for (const m of [trunks, crowns]) { m.castShadow = true; m.receiveShadow = true; root.add(m); }
}
