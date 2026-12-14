import * as THREE from 'three';
import { canvasTexture } from './labels';

/**
 * Wide-line ribbons (WebGL lines are 1 px), with a repeating dash/dot texture whose offset can be
 * animated to make "marching" dashed flows. Points are 2D; `toWorld` lifts them into 3D.
 */
export function dashTexture(dash: number, gap: number, dots = false) {
  const c = document.createElement('canvas');
  const scale = 16;
  c.width = Math.max(4, Math.round((dash + gap) * scale)); c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  if (dots) { g.beginPath(); g.arc(dash * scale / 2, 8, Math.min(8, dash * scale / 2), 0, Math.PI * 2); g.fill(); }
  else g.fillRect(0, 0, dash * scale, 16);
  const t = canvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function ribbonGeometry(pts: [number, number][], width: number, period: number,
  toWorld: (x: number, y: number, out: THREE.Vector3) => THREE.Vector3) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3();
  let dist = 0;
  // one quad per segment (clean square corners); UV distance runs continuously along the path
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
    const nx = -dy * width / 2, ny = dx * width / 2;
    // extend by half width so consecutive segments overlap at corners
    const e = width / 2, ax = a[0] - dx * e * (i > 1 ? 1 : 0), ay = a[1] - dy * e * (i > 1 ? 1 : 0);
    const k = pos.length / 3;
    const d0 = dist - (i > 1 ? e : 0), d1 = dist + L;
    toWorld(ax + nx, ay + ny, v); pos.push(v.x, v.y, v.z);
    toWorld(ax - nx, ay - ny, v); pos.push(v.x, v.y, v.z);
    toWorld(b[0] + nx, b[1] + ny, v); pos.push(v.x, v.y, v.z);
    toWorld(b[0] - nx, b[1] - ny, v); pos.push(v.x, v.y, v.z);
    uv.push(d0 / period, 0, d0 / period, 1, d1 / period, 0, d1 / period, 1);
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    dist += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Split a polyline into straight segments for sharp corners (each corner gets its own ribbon run). */
export function densify(pts: [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}

export function quadBezier(p0: [number, number], c: [number, number], p1: [number, number], n = 48): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, q = 1 - f;
    out.push([q * q * p0[0] + 2 * q * f * c[0] + f * f * p1[0], q * q * p0[1] + 2 * q * f * c[1] + f * f * p1[1]]);
  }
  return out;
}
