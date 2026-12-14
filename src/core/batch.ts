import * as THREE from 'three';
import { SZ, W } from './iso';
import { rgba, theme, type TC } from './theme';

/**
 * Collects many small static shapes into ONE merged mesh (one draw call).
 * Every vertex stores a light-theme and a dark-theme RGBA colour; switching theme swaps the
 * colour buffer (no rebuild). Coordinates are reference world units (u, v, z).
 */
export interface BoxOpts { edge?: boolean }
type V3 = [number, number, number];

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class Batch {
  private pos: number[] = [];
  private nrm: number[] = [];
  private colL: number[] = [];
  private colD: number[] = [];
  private edg: number[] = [];
  mesh?: THREE.Mesh;
  edges?: THREE.LineSegments;
  private colAttr?: THREE.BufferAttribute;
  private colArrL?: Float32Array;
  private colArrD?: Float32Array;

  constructor(readonly name: string) {}

  private pushColor(c: TC, n: number) {
    const l = rgba(typeof c === 'string' ? c : c[0]);
    const d = rgba(typeof c === 'string' ? c : c[1]);
    for (let i = 0; i < n; i++) { this.colL.push(...l); this.colD.push(...d); }
  }

  /** Append any BufferGeometry already positioned in Three.js world space. */
  geometry(g: THREE.BufferGeometry, col: TC) {
    const ng = g.index ? g.toNonIndexed() : g;
    const p = ng.getAttribute('position'), nr = ng.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(nr.getX(i), nr.getY(i), nr.getZ(i));
    }
    this.pushColor(col, p.count);
    if (ng !== g) ng.dispose();
  }

  /** Axis-aligned box: origin corner (u,v,z), size w (u) × d (v) × h (z). */
  box(u: number, v: number, z: number, w: number, d: number, h: number, col: TC, o: BoxOpts = {}) {
    if (w <= 0 || d <= 0 || h <= 0) return;
    const g = new THREE.BoxGeometry(w, h * SZ, d);
    g.translate(u + w / 2, (z + h / 2) * SZ, v + d / 2);
    this.geometry(g, col);
    g.dispose();
    if (o.edge !== false && w > 0.25 && d > 0.25) {
      const x0 = u, x1 = u + w, y0 = z * SZ, y1 = (z + h) * SZ, z0 = v, z1 = v + d;
      const E = this.edg;
      const seg = (a: V3, b: V3) => E.push(...a, ...b);
      // visible silhouette edges only (top rectangle + the 3 verticals facing the viewer)
      seg([x0, y1, z0], [x1, y1, z0]); seg([x1, y1, z0], [x1, y1, z1]); seg([x1, y1, z1], [x0, y1, z1]); seg([x0, y1, z1], [x0, y1, z0]);
      seg([x0, y0, z0], [x0, y1, z0]); seg([x0, y0, z1], [x0, y1, z1]); seg([x1, y0, z1], [x1, y1, z1]);
      seg([x0, y0, z1], [x1, y0, z1]); seg([x0, y0, z0], [x0, y0, z1]);
    }
  }

  /** Vertical cylinder centred at (u,v), from z to z+h. */
  cyl(u: number, v: number, z: number, r: number, h: number, col: TC, seg = 18) {
    const g = new THREE.CylinderGeometry(r, r, h * SZ, seg);
    g.translate(u, (z + h / 2) * SZ, v);
    this.geometry(g, col);
    g.dispose();
  }

  /** Polygon (convex, ≥3 points in world u,v,z). `hint` = which side should face the viewer. */
  poly(pts: V3[], col: TC | TC[], hint: V3) {
    const P = pts.map(p => W(p[0], p[1], p[2], new THREE.Vector3()));
    _a.subVectors(P[1], P[0]); _b.subVectors(P[2], P[0]);
    _n.crossVectors(_a, _b).normalize();
    _c.set(hint[0], hint[1], hint[2]);
    // per-vertex colours when an array of the same length as pts is given (a [light,dark] pair has length 2)
    const cols = Array.isArray(col) && col.length === pts.length ? (col as TC[]) : null;
    let order = P.map((_, i) => i);
    if (_n.dot(_c) < 0) { order = order.reverse(); _n.negate(); }
    for (let i = 1; i < order.length - 1; i++) {
      for (const k of [order[0], order[i], order[i + 1]]) {
        _v.copy(P[k]);
        this.pos.push(_v.x, _v.y, _v.z);
        this.nrm.push(_n.x, _n.y, _n.z);
        this.pushColor(cols ? cols[k] : (col as TC), 1);
      }
    }
  }

  /** Flat ground quad at height z (reference fT). */
  fT(z: number, u0: number, u1: number, v0: number, v1: number, col: TC | TC[]) {
    this.poly([[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], col, [0, 1, 0]);
  }
  /** Vertical quad on plane v = const, facing +v (reference fV). */
  fV(v: number, u0: number, u1: number, z0: number, z1: number, col: TC) {
    this.poly([[u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1]], col, [0, 0, 1]);
  }
  /** Vertical quad on plane u = const, facing -u (reference fU). */
  fU(u: number, v0: number, v1: number, z0: number, z1: number, col: TC) {
    this.poly([[u, v0, z0], [u, v1, z0], [u, v1, z1], [u, v0, z1]], col, [-1, 0, 0]);
  }
  /** Flat strip on the ground between two points (a painted line), width in world units. */
  line(a: [number, number], b: [number, number], z: number, width: number, col: TC) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * width / 2, ny = dx / L * width / 2;
    this.poly([[a[0] + nx, a[1] + ny, z], [b[0] + nx, b[1] + ny, z], [b[0] - nx, b[1] - ny, z], [a[0] - nx, a[1] - ny, z]], col, [0, 1, 0]);
  }
  /** Dashed ground line (dash/gap in world units), optional phase. */
  dashed(a: [number, number], b: [number, number], z: number, width: number, dash: number, gap: number, col: TC, phase = 0) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    for (let s = -phase; s < L; s += dash + gap) {
      const s0 = Math.max(0, s), s1 = Math.min(L, s + dash);
      if (s1 <= s0) continue;
      this.line([a[0] + dx * s0 / L, a[1] + dy * s0 / L], [a[0] + dx * s1 / L, a[1] + dy * s1 / L], z, width, col);
    }
  }
  /** Ground ellipse/circle (fan) with separate centre and rim colour (for soft pools / stains). */
  disc(u: number, v: number, z: number, r: number, center: TC, rim: TC, seg = 20, ry = r) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      this.poly([[u, v, z], [u + Math.cos(a0) * r, v + Math.sin(a0) * ry, z], [u + Math.cos(a1) * r, v + Math.sin(a1) * ry, z]],
        [center, rim, rim], [0, 1, 0]);
    }
  }

  get empty() { return this.pos.length === 0; }

  build(material: THREE.Material, opts: { cast?: boolean; receive?: boolean; renderOrder?: number } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    this.colArrL = new Float32Array(this.colL);
    this.colArrD = new Float32Array(this.colD);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(theme.dark ? this.colArrD : this.colArrL), 4);
    g.setAttribute('color', this.colAttr);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.name = this.name;
    m.castShadow = !!opts.cast;
    m.receiveShadow = opts.receive !== false;
    m.renderOrder = opts.renderOrder ?? 0;
    m.matrixAutoUpdate = false;
    this.mesh = m;
    if (this.edg.length) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(this.edg, 3));
      this.edges = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x081028, transparent: true, opacity: 0.32 }));
      this.edges.matrixAutoUpdate = false;
      this.edges.name = this.name + '-edges';
    }
    theme.on(t => {
      this.colAttr!.copyArray(t === 'dark' ? this.colArrD! : this.colArrL!);
      this.colAttr!.needsUpdate = true;
    });
    this.pos = []; this.nrm = []; this.colL = []; this.colD = []; this.edg = [];
    return m;
  }
}

/** Seeded RNG (same as the reference, so tree/stain placement matches). */
export function mulberry(a: number) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
