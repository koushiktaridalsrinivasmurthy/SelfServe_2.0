import * as THREE from 'three';
import { W } from '../core/iso';
import { animate } from '../core/anim';
import { FLOOR_OPERATORS } from '../data/layout';
import { ACT, type Mover, type Look } from '../sim/sim';

/**
 * People: low-poly but human-proportioned figures (≈1.8 m), built in code (offline, no assets).
 * Jointed limbs (hip/knee, shoulder/elbow), tapered torso, neck, oval head, hands, shoes,
 * hard hat with brim, optional hi-vis vest and tablet. One InstancedMesh per body part, so all
 * ~60 figures cost ~20 draw calls. Swap for licensed rigged glTF characters later if available.
 *
 * Local frame per person: +x forward, +y up (metres), +z = person's right.
 */
interface Person { u: number; v: number; yaw: number; look: Look; ph: number; skin: string; trousers: string; mover?: Mover }

const SKIN = ['#e3b48f', '#d19c74', '#b97d57', '#9a6240', '#7d4d31'];
const TROUSERS = ['#25304a', '#2b2f3a', '#1f2a40', '#3a3f4a'];
const yawToward = (du: number, dv: number) => Math.atan2(-dv, du);
const SCALE = 0.9;   // figure scale in world units (matches the reference figure size next to machines)

function staticPeople(): Omit<Person, 'skin' | 'trousers'>[] {
  const P: Omit<Person, 'skin' | 'trousers'>[] = [];
  const add = (u: number, v: number, yaw: number, look: Look, ph = Math.random() * 6) => P.push({ u, v, yaw, look, ph });
  for (const o of FLOOR_OPERATORS) add(o.u, o.v, yawToward(0, -1), { col: o.col, hat: o.hat, tab: o.tab }, o.ph);
  add(47.8, 13.2, yawToward(0, -1), { col: '#2f7fd0', hat: '#ffd400' }, 0.4);
  add(49.1, 13.2, yawToward(0, -1), { col: '#3a8f9e', hat: '#ffffff' }, 2.1);
  add(51, 19.2, yawToward(1, 0), { col: '#2f7fd0', hat: '#ffffff' }, 1);
  add(54.6, 20.9, yawToward(0, -1), { col: '#6b3b6e', hat: '#ffd400' }, 2.7);
  add(57, 18.6, yawToward(1, 0), { col: '#3d3d4a', hat: '#ffffff' }, 0.5);
  add(53.5, 30.4, yawToward(1, 0), { col: '#2f7fd0', hat: '#ffffff' }, 0.3);
  add(53.5, 33.3, yawToward(1, 0), { col: '#3a8f9e', hat: '#ffd400' }, 1.9);
  add(50.3, 31.8, yawToward(1, 0), { col: '#2f7fd0', hat: '#ffffff' }, 2.5);
  add(50.3, 35.6, yawToward(1, 0), { col: '#6b3b6e', hat: '#ffd400' }, 0.9);
  // production office (glass, behind the press line): planner at a desk, supervisor at the plan board
  add(18.15, -3.15, yawToward(0, -1), { col: '#2f7fd0', hat: '#ffffff', tab: true }, 1.2);
  add(19.6, -5.5, yawToward(0, 1), { col: '#3a8f9e', hat: '#ffd400' }, 2.4);
  const guard: Look = { col: '#1b2a6b', hat: '#1b2a6b', vest: true };
  add(-11.3, 24.0, yawToward(1, 0), guard, 0.5);
  add(38.4, 38.6, yawToward(-1, 1), guard, 1.7);
  add(45.2, -8.4, yawToward(-1, 1), guard, 2.9);
  add(-11.4, 21.4, yawToward(1, 0), guard, 2.2);
  return P;
}

/* ---- geometry (metres). Limbs hang down from their pivot (origin at the joint). ---- */
function limb(r: number, len: number, rTop = r) {
  // tapered capsule-like limb: cylinder + rounded ends
  const g = new THREE.CylinderGeometry(rTop, r, len, 10, 1).translate(0, -len / 2, 0);
  const top = new THREE.SphereGeometry(rTop, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const bot = new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, -len, 0);
  return merge([g, top, bot]);
}
function merge(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [], nrm: number[] = [];
  for (const g0 of gs) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return out;
}
/** Torso: tapered, flattened front-to-back, slightly wider at the chest. Origin at the waist. */
function torsoGeo(h: number, rWaist: number, rChest: number, depth = 0.62) {
  const pts = [
    new THREE.Vector2(rWaist, 0), new THREE.Vector2(rWaist * 1.03, h * 0.25), new THREE.Vector2(rChest, h * 0.7),
    new THREE.Vector2(rChest * 0.92, h * 0.9), new THREE.Vector2(rChest * 0.55, h), new THREE.Vector2(0.001, h * 1.01),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.scale(depth, 1, 1);           // x = front/back (thinner), z = shoulders (wider)
  g.computeVertexNormals();
  return g;
}

const H = { hip: 0.93, thigh: 0.44, shin: 0.43, waist: 0.95, torso: 0.55, shoulder: 1.43, upper: 0.29, fore: 0.26, neck: 1.5, head: 1.66 };

export function buildPeople(root: THREE.Object3D) {
  const rnd = (a: string[], i: number) => a[(i * 7 + 3) % a.length];
  const people: Person[] = staticPeople().map((p, i) => ({ ...p, skin: rnd(SKIN, i), trousers: rnd(TROUSERS, i) }));
  for (const m of ACT) if (m.kind === 'walk') {
    const i = people.length;
    people.push({ u: m.u, v: m.v, yaw: 0, look: m.look!, ph: m.ph, mover: m, skin: rnd(SKIN, i), trousers: rnd(TROUSERS, i) });
  }
  const N = people.length;

  const G = {
    thigh: limb(0.075, H.thigh, 0.09),
    shin: limb(0.055, H.shin, 0.068),
    shoe: new THREE.BoxGeometry(0.27, 0.09, 0.115).translate(0.05, 0.045, 0),
    pelvis: torsoGeo(0.18, 0.15, 0.165, 0.7).translate(0, -0.12, 0),
    torso: torsoGeo(H.torso, 0.15, 0.205),
    vest: torsoGeo(0.36, 0.163, 0.215, 0.66).translate(0, 0.14, 0),
    stripe: new THREE.CylinderGeometry(0.2, 0.19, 0.045, 14).scale(0.68, 1, 1),
    upper: limb(0.045, H.upper, 0.058),
    fore: limb(0.038, H.fore, 0.044),
    hand: new THREE.SphereGeometry(0.048, 8, 6).scale(1, 1.25, 0.7),
    neck: new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8).translate(0, 0.06, 0),
    head: new THREE.SphereGeometry(0.105, 16, 12).scale(0.95, 1.18, 0.88),
    hat: new THREE.SphereGeometry(0.125, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.95, 0.95),
    brim: new THREE.CylinderGeometry(0.155, 0.155, 0.014, 18).translate(0.025, 0, 0),
    tablet: new THREE.BoxGeometry(0.02, 0.24, 0.18),
  };
  const mk = (g: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
    const im = new THREE.InstancedMesh(g, mat, N);
    im.castShadow = shadow; im.receiveShadow = false; im.frustumCulled = false;
    root.add(im); return im;
  };
  const lam = (c?: string) => new THREE.MeshLambertMaterial(c ? { color: c } : {});
  const I = {
    thighL: mk(G.thigh, lam()), thighR: mk(G.thigh, lam()),
    shinL: mk(G.shin, lam()), shinR: mk(G.shin, lam()),
    shoeL: mk(G.shoe, lam('#16181d')), shoeR: mk(G.shoe, lam('#16181d')),
    pelvis: mk(G.pelvis, lam()), torso: mk(G.torso, lam()),
    vest: mk(G.vest, lam('#ffc400')), stripe: mk(G.stripe, lam('#e8eef5'), false),
    upperL: mk(G.upper, lam()), upperR: mk(G.upper, lam()),
    foreL: mk(G.fore, lam()), foreR: mk(G.fore, lam()),
    handL: mk(G.hand, lam()), handR: mk(G.hand, lam()),
    neck: mk(G.neck, lam(), false), head: mk(G.head, lam()),
    hat: mk(G.hat, lam()), brim: mk(G.brim, lam(), false),
    tablet: mk(G.tablet, new THREE.MeshBasicMaterial({ color: '#4fb3ff' }), false),
  };
  const c = new THREE.Color();
  people.forEach((p, i) => {
    for (const k of ['thighL', 'thighR', 'shinL', 'shinR', 'pelvis'] as const) I[k].setColorAt(i, c.set(p.trousers));
    for (const k of ['torso', 'upperL', 'upperR', 'foreL', 'foreR'] as const) I[k].setColorAt(i, c.set(p.look.col));
    for (const k of ['handL', 'handR', 'neck', 'head'] as const) I[k].setColorAt(i, c.set(p.skin));
    I.hat.setColorAt(i, c.set(p.look.hat)); I.brim.setColorAt(i, c.set(p.look.hat).multiplyScalar(0.92));
  });

  // matrix helpers: chain transforms like a tiny skeleton
  const base = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(SCALE, SCALE, SCALE);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const A = new THREE.Matrix4(), B = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4(), out = new THREE.Matrix4();
  /** world = base * T(x,y,z) * Rz(a) [* T(0,-len,0) * Rz(b)] */
  const joint = (parent: THREE.Matrix4, dst: THREE.Matrix4, x: number, y: number, z: number, a: number, rx = 0) => {
    T.makeTranslation(x, y, z); dst.multiplyMatrices(parent, T);
    if (rx) { R.makeRotationX(rx); dst.multiply(R); }
    if (a) { R.makeRotationZ(a); dst.multiply(R); }
    return dst;
  };
  const put = (im: THREE.InstancedMesh, i: number, m: THREE.Matrix4) => im.setMatrixAt(i, m);

  animate(t => {
    for (let i = 0; i < N; i++) {
      const p = people[i], m = p.mover;
      if (m) { p.u = m.u; p.v = m.v; p.yaw = m.yaw; }
      const walking = !!m?.moving, ph = m ? m.ph : p.ph;
      const s = Math.sin(ph);
      const bob = walking ? Math.abs(Math.cos(ph)) * 0.035 : Math.sin(t * 1.6 + ph) * 0.006;
      base.compose(W(p.u, p.v, 0, pos), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.yaw), sc);

      // legs: hip swing, knee bends when the leg swings back / lifts
      const hipL = walking ? s * 0.45 : 0, hipR = walking ? -s * 0.45 : 0;
      const kneeL = walking ? -Math.max(0, -Math.cos(ph)) * 0.75 - 0.05 : -0.03;
      const kneeR = walking ? -Math.max(0, Math.cos(ph)) * 0.75 - 0.05 : -0.03;
      for (const [side, hip, knee, th, sh, so] of [[-1, hipL, kneeL, I.thighL, I.shinL, I.shoeL], [1, hipR, kneeR, I.thighR, I.shinR, I.shoeR]] as const) {
        joint(base, A, 0, H.hip + bob, side * 0.09, hip); put(th, i, A);
        joint(A, B, 0, -H.thigh, 0, knee); put(sh, i, B);
        joint(B, out, -0.02, -H.shin - 0.06, 0, -(hip + knee)); put(so, i, out);
      }
      // body
      const lean = walking ? 0.05 : 0.08;            // slight forward lean (working at the machine)
      joint(base, A, 0, H.waist + bob, 0, -lean);
      put(I.pelvis, i, A); put(I.torso, i, A);
      if (p.look.vest) {
        put(I.vest, i, A);
        joint(A, out, 0, 0.36, 0, 0); put(I.stripe, i, out);
      } else { I.vest.setMatrixAt(i, zero); I.stripe.setMatrixAt(i, zero); }
      // arms: walking = opposite swing; working = hands forward, elbows bent, small busy motion
      const a = t * 3.2 + ph;
      const shL = walking ? -s * 0.4 : 0.55 + Math.sin(a) * 0.18;
      const shR = walking ? s * 0.4 : 0.45 + Math.cos(a * 1.1) * 0.2;
      const elL = walking ? 0.25 : 1.0 + Math.sin(a + 1) * 0.15;
      const elR = walking ? 0.25 : 1.1 + Math.cos(a) * 0.18;
      for (const [side, sh, el, up, fo, ha] of [[-1, shL, elL, I.upperL, I.foreL, I.handL], [1, shR, elR, I.upperR, I.foreR, I.handR]] as const) {
        joint(A, B, 0, H.shoulder - H.waist - 0.02, side * 0.215, sh, side * -0.08); put(up, i, B);
        joint(B, out, 0, -H.upper, 0, el); put(fo, i, out);
        joint(out, B, 0, -H.fore - 0.03, 0, 0); put(ha, i, B);
      }
      // neck, head, hard hat
      joint(A, B, 0, H.neck - H.waist - 0.04, 0, lean * 0.5); put(I.neck, i, B);
      joint(B, out, 0.005, 0.2, 0, 0); put(I.head, i, out);
      joint(B, out, 0.0, 0.25, 0, 0); put(I.hat, i, out); put(I.brim, i, out);
      if (p.look.tab) { joint(A, out, 0.3, 0.28, 0.08, -0.5); put(I.tablet, i, out); } else I.tablet.setMatrixAt(i, zero);
    }
    for (const im of Object.values(I)) im.instanceMatrix.needsUpdate = true;
  });
  return people;
}
