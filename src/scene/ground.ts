import * as THREE from 'three';
import { Batch, mulberry } from '../core/batch';
import { AISLE, theme, type TC } from '../core/theme';
import { W } from '../core/iso';
import { label } from '../core/labels';
import { dashTexture, ribbonGeometry } from '../core/ribbon';
import { animate } from '../core/anim';
import { AISLES, AMR_ROUTES, FG_FLOW, FG_ROUTE, FLOOR_OPERATORS, LANES, LANE_CAPTIONS, MACHINES, RAW_FLOWS, padDims } from '../data/layout';

/**
 * Site ground and the realistic shop floor: grass, yard, park, road, concrete slab, epoxy lanes,
 * aisles with zebra crossings, machine pads, operator mats, joints, stains, light pools,
 * yellow safety lines, hazard curb, lane captions, and the animated material-flow lines.
 */
export function buildGround(root: THREE.Object3D, base: Batch, solids: Batch, decals: Batch) {
  // ---- site (opaque base) ----
  base.fT(-0.03, -26, 72, -13, 48, ['#dcebd0', '#0e2620']);                 // grass
  base.fT(-0.02, -14, 61.5, -7, 39.6, ['#e2e6ed', '#0d1a36']);              // yard inside fence
  base.fT(-0.02, 38.6, 61.5, 38.5, 40.5, ['#e2e6ed', '#0d1a36']);
  base.fT(-0.015, 24, 43, -26, -8, ['#bfe0b0', '#16362e']);                  // park (remote offices)
  base.fT(-0.01, 39, 45.5, -7, 46, ['#aab2c0', '#1b2a48']);                 // east road: IN gate -> dock
  decals.dashed([42.2, -6.6], [42.2, 46], 0.004, 0.07, 0.76, 0.62, 'rgba(255,255,255,.3)');
  base.fT(-0.008, -26, 39, 36.1, 39.4, ['#aab2c0', '#1b2a48']);             // south yard road -> OUT gate (west)
  decals.dashed([-26, 37.75], [38.6, 37.75], 0.004, 0.07, 0.76, 0.62, 'rgba(255,255,255,.3)');
  decals.fT(0.02, 45, 46.4, 7, 12, AISLE);                                   // AMR apron

  // ---- concrete slab ----
  solids.box(0, 0, -0.45, 38, 36, 0.45, ['#cdd1d8', '#13203f'], { edge: false });

  // epoxy lanes with a soft centre sheen (vertex-colour gradient instead of a canvas gradient)
  const laneL = ['#b5bac3', '#bfc4cd', '#c9d3e2', '#c1c9d6', '#e4dcb2'];
  const laneD = ['#17284d', '#1a2c52', '#16284c', '#192b50', '#2b2e3e'];
  const mix = (hex: string, to: [number, number, number], k: number) => {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return `rgb(${c.map((x, i) => Math.round(x + (to[i] - x) * k)).join(',')})`;
  };
  LANES.forEach((r, i) => {
    const e: TC = [laneL[i], laneD[i]];
    const m: TC = [mix(laneL[i], [255, 255, 255], 0.22), mix(laneD[i], [120, 180, 255], 0.10)];
    decals.poly([[0.4, r[0], 0.01], [19, r[0], 0.01], [19, r[1], 0.01], [0.4, r[1], 0.01]], [e, m, m, e], [0, 1, 0]);
    decals.poly([[19, r[0], 0.01], [37.6, r[0], 0.01], [37.6, r[1], 0.01], [19, r[1], 0.01]], [m, e, e, m], [0, 1, 0]);
  });
  // aisles, dashed centre lines, zebra crossings
  for (const a of AISLES) {
    decals.fT(0.02, 0.4, 39.4, a - 0.85, a + 0.85, AISLE);
    decals.dashed([0.6, a], [38.8, a], 0.025, 0.055, 0.55, 0.48, 'rgba(255,255,255,.4)');
    for (let vv = a - 0.8; vv < a + 0.8; vv += 0.2) decals.fT(0.026, 0.55, 1.55, vv, vv + 0.1, 'rgba(255,255,255,.75)');
  }
  decals.fT(0.02, -0.4, 1.7, 0.4, 36, AISLE);    // cross walkway
  decals.fT(0.02, -14.5, 0, 22.8, 24.6, AISLE);   // entry walkway to the west pedestrian gate

  // expansion joints (+ fine grid in the Digital Twin theme)
  const joint: TC = ['rgba(0,0,0,.13)', 'rgba(80,160,255,.16)'];
  for (let u = 4; u < 38; u += 6) decals.line([u, 0.4], [u, 35.6], 0.016, 0.03, joint);
  for (let v = 5; v < 36; v += 5) decals.line([0.4, v], [37.6, v], 0.016, 0.03, joint);
  const grid: TC = ['rgba(0,0,0,0)', 'rgba(80,160,255,.16)'];
  for (let u = 2; u < 38; u += 2) decals.line([u, 0.4], [u, 35.6], 0.017, 0.035, grid);
  for (let v = 2; v < 36; v += 2) decals.line([0.4, v], [37.6, v], 0.017, 0.035, grid);

  // stains and scuffs (seeded like the reference)
  const rng = mulberry(5);
  for (let i = 0; i < 46; i++) {
    const u = rng() * 36 + 1, v = rng() * 24 + 0.7, r = rng() * 0.55 + 0.15;
    decals.disc(u, v, 0.018, r * 1.41, ['rgba(15,18,28,.07)', 'rgba(15,18,28,.18)'], ['rgba(15,18,28,.03)', 'rgba(15,18,28,.08)'], 14);
  }
  for (let i = 0; i < 22; i++) {
    const u = rng() * 34 + 2, v = rng() * 34 + 1;
    decals.line([u, v], [u + rng() * 3 + 1, v + (rng() - 0.5) * 0.25], 0.018, 0.05, ['rgba(10,10,15,.09)', 'rgba(10,10,15,.22)']);
  }
  // machine foundation pads with yellow corner marks
  for (const m of MACHINES) {
    if (m.kind === 'line') continue;
    const [w, d] = padDims(m.kind), u0 = m.u - w / 2, u1 = m.u + w / 2, v0 = m.v - d / 2, v1 = m.v + d / 2;
    decals.fT(0.02, u0, u1, v0, v1, ['rgba(0,0,0,.16)', 'rgba(0,0,0,.28)']);
    for (const [cu, cv, du, dv] of [[u0, v0, 1, 1], [u1, v0, -1, 1], [u0, v1, 1, -1], [u1, v1, -1, -1]]) {
      decals.line([cu, cv], [cu + du * 0.55, cv], 0.03, 0.08, '#f2b400');
      decals.line([cu, cv], [cu, cv + dv * 0.55], 0.03, 0.08, '#f2b400');
    }
  }
  // operator anti-fatigue mats
  for (const o of FLOOR_OPERATORS) {
    if (o.u < 0 || o.u > 37.5 || o.v > 35.8) continue;
    decals.fT(0.025, o.u - 0.85, o.u + 0.85, o.v - 0.5, o.v + 0.5, '#262b36');
    const y = 'rgba(242,180,0,.9)';
    decals.line([o.u - 0.85, o.v - 0.5], [o.u + 0.85, o.v - 0.5], 0.026, 0.035, y);
    decals.line([o.u - 0.85, o.v + 0.5], [o.u + 0.85, o.v + 0.5], 0.026, 0.035, y);
    decals.line([o.u - 0.85, o.v - 0.5], [o.u - 0.85, o.v + 0.5], 0.026, 0.035, y);
    decals.line([o.u + 0.85, o.v - 0.5], [o.u + 0.85, o.v + 0.5], 0.026, 0.035, y);
  }
  // overhead light pools
  for (let u = 5; u < 38; u += 8) for (let v = 3; v < 36; v += 7)
    decals.disc(u, v, 0.028, 5.1, ['rgba(255,255,245,.20)', 'rgba(150,200,255,.15)'], 'rgba(255,255,255,0)', 28);
  // yellow safety lines along every lane edge
  for (const a of [0.4, 7.95, 9.75, 14.3, 16.1, 21.3, 23.1, 28.6, 30.4, 35.6]) decals.line([0.4, a], [37.6, a], 0.03, 0.075, 'rgba(242,180,0,.8)');
  // hazard curb (black / yellow) along the visible slab edges
  decals.line([0, 36], [38, 36], 0.031, 0.17, '#1b1b1b');
  decals.dashed([0, 36], [38, 36], 0.032, 0.17, 0.48, 0.48, '#f2b400', 0.48);
  decals.line([0, 0], [0, 36], 0.031, 0.17, '#1b1b1b');
  decals.dashed([0, 0], [0, 36], 0.032, 0.17, 0.48, 0.48, '#f2b400', 0.48);

  // concrete speckle (tiny repeating noise texture, lit + shadowed like the floor)
  root.add(speckle());

  // lane captions: standing signs outside the floor's west edge, plus a pointer line on the ground
  for (const [txt, v] of LANE_CAPTIONS) {
    root.add(label(txt, { font: '800 italic 22px', color: ['#1b2a6b', '#dbe9ff'], orient: 'v', at: [-1.4, v, 0], align: 'right' }));
    decals.line([-1.2, v + 0.4], [2, v + 0.4], 0.035, 0.075, ['#2a3a9a', '#4f8ff0']);
    decals.disc(2, v + 0.4, 0.036, 0.22, '#f2b400', '#f2b400', 12);
  }
  root.add(label('IOT NETWORK', { font: '600 14px', color: ['rgba(200,40,40,.85)', 'rgba(255,90,90,.85)'], orient: 'v', at: [36, 8.85, 0.08], align: 'right', dx: -10 }));

  buildFlows(root);
}

function speckle() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!, id = g.createImageData(256, 256), r = mulberry(11);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = r() > 0.5 ? 255 : 0;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
    id.data[i + 3] = r() < 0.45 ? 0 : 14;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(38 / 5, 36 / 5);
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(38, 36), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  W(19, 18, 0.014, m.position);
  m.receiveShadow = true;
  m.renderOrder = 1;
  m.name = 'speckle';
  return m;
}

/**
 * Material flows (manager's concept): blue dashed = raw material inbound, red = finished goods outbound.
 * Dotted line kept, small arrowheads (user feedback). Dashes march via texture offset; arrowheads glide.
 */
function buildFlows(root: THREE.Object3D) {
  const toGround = (z: number) => (x: number, y: number, out: THREE.Vector3) => W(x, y, z, out);
  // faint AMR route lines
  const routeTex = dashTexture(0.34, 0.34);
  const routes: { pts: [number, number][]; col: TC }[] = [
    ...AMR_ROUTES.map(pts => ({ pts, col: ['#2962b2', '#3b8dff'] as TC })),
    { pts: FG_ROUTE, col: ['#b23434', '#ff4b4b'] as TC },
  ];
  for (const r of routes) {
    const t = routeTex.clone(); t.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: theme.dark ? 0.6 : 0.7, color: theme.pick(r.col), side: THREE.DoubleSide });
    theme.on(() => { mat.color.set(theme.pick(r.col)); mat.opacity = theme.dark ? 0.6 : 0.7; });
    const mesh = new THREE.Mesh(ribbonGeometry(r.pts, 0.13, 0.69, toGround(0.05)), mat);
    mesh.renderOrder = 2;
    root.add(mesh);
    animate(tt => { t.offset.x = -tt * 30 / 29 / 0.69; });
  }
  // flow lines with arrowheads
  const flowTex = dashTexture(0.31, 0.275);
  const flows = [...RAW_FLOWS.map(pts => ({ pts, col: '#3b8dff' })), { pts: FG_FLOW, col: '#ff4b4b' }];
  const arrowGeo = new THREE.BufferGeometry();
  arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute([0.26, 0, 0, -0.1, 0, -0.17, -0.1, 0, 0.17], 3));
  arrowGeo.computeVertexNormals();
  for (const f of flows) {
    const t = flowTex.clone(); t.needsUpdate = true;
    const mesh = new THREE.Mesh(ribbonGeometry(f.pts, 0.16, 0.585, toGround(0.06)),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9, color: f.col, side: THREE.DoubleSide }));
    mesh.renderOrder = 3;
    root.add(mesh);
    animate(tt => { t.offset.x = -tt * 26 / 29 / 0.585; });
    // arrowheads every 3.6 units along the path, moving with the flow
    const seg: number[] = []; let tot = 0;
    for (let i = 1; i < f.pts.length; i++) { const l = Math.hypot(f.pts[i][0] - f.pts[i - 1][0], f.pts[i][1] - f.pts[i - 1][1]); seg.push(l); tot += l; }
    const n = Math.ceil(tot / 3.6) + 1;
    const inst = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicMaterial({ color: f.col, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), n);
    inst.renderOrder = 4;
    inst.frustumCulled = false;
    root.add(inst);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    animate(tt => {
      let c = 0;
      for (let d = (tt * 1.5) % 3.6; d < tot && c < n; d += 3.6) {
        let k = 0, a = d;
        while (k < seg.length - 1 && a > seg[k]) { a -= seg[k]; k++; }
        const p0 = f.pts[k], p1 = f.pts[k + 1], L = seg[k] || 1, du = (p1[0] - p0[0]) / L, dv = (p1[1] - p0[1]) / L;
        W(p0[0] + du * a, p0[1] + dv * a, 0.07, p);
        q.setFromAxisAngle(up, Math.atan2(-dv, du));
        inst.setMatrixAt(c++, m4.compose(p, q, s));
      }
      inst.count = c;
      inst.instanceMatrix.needsUpdate = true;
    });
  }
}
