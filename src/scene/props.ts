import { Batch } from '../core/batch';

/** Small reusable static props (ported from the reference shapes). All add into a solids batch. */

export function pallet(b: Batch, u: number, v: number, n: number, col = '#c99b5f', cap = true) {
  b.box(u, v, 0, 1.1, 1.1, 0.14, '#a77c45');
  for (let i = 0; i < n; i++) b.box(u + 0.05, v + 0.05, 0.14 + i * 0.42, 1.0, 1.0, 0.4, col);
  if (cap && n) b.box(u + 0.04, v + 0.04, 0.14 + n * 0.42, 1.02, 1.02, 0.03, '#e9eef6', { edge: false });
}

export function extinguisher(b: Batch, u: number, v: number) {
  b.box(u - 0.1, v - 0.1, 0, 0.2, 0.2, 0.1, '#444444', { edge: false });
  b.cyl(u, v, 0.1, 0.13, 0.65, '#d62828', 12);
  b.box(u - 0.04, v - 0.04, 0.75, 0.08, 0.08, 0.12, '#222222', { edge: false });
  b.box(u - 0.04, v - 0.04, 0.9, 0.08, 0.08, 0.9, '#555555', { edge: false });
  b.box(u - 0.28, v - 0.04, 1.55, 0.56, 0.06, 0.4, '#1fa85a', { edge: false });
}

export function toolCabinet(b: Batch, u: number, v: number) {
  b.box(u, v, 0, 0.9, 0.6, 1.3, '#c0392b');
  for (let i = 0; i < 4; i++) b.fV(v + 0.61, u + 0.05, u + 0.85, 0.1 + i * 0.3, 0.35 + i * 0.3, i % 2 ? '#a93226' : '#cf4436');
}

/** Work bench with tote, tray and a small monitor (screen colour static here). */
export function bench(b: Batch, u: number, v: number) {
  b.box(u, v, 0, 0.14, 0.8, 0.9, '#555f70', { edge: false });
  b.box(u + 1.66, v, 0, 0.14, 0.8, 0.9, '#555f70', { edge: false });
  b.box(u, v, 0.9, 1.8, 0.9, 0.15, '#cfd6e2');
  b.box(u + 0.2, v + 0.15, 1.05, 0.5, 0.4, 0.25, '#d9a441');
  b.box(u + 1.0, v + 0.2, 1.05, 0.5, 0.35, 0.1, '#3b4658');
  b.box(u + 0.9, v + 0.05, 1.15, 0.5, 0.1, 0.5, '#1b2230');
  b.fV(v + 0.155, u + 0.95, u + 1.35, 1.2, 1.6, '#4fb3ff');
}

/** Storage rack running along v, n = filled levels. */
export function rackV(b: Batch, u: number, v: number, n: number) {
  for (const [du, dv] of [[0, 0], [0, 2.4], [1.0, 0], [1.0, 2.4]]) b.box(u + du, v + dv, 0, 0.1, 0.1, 2.2, '#2a5aa8', { edge: false });
  for (let i = 0; i < 3; i++) {
    b.box(u, v, 0.3 + i * 0.7, 1.1, 2.5, 0.07, '#f08a24', { edge: false });
    for (let j = 0; j < 2; j++) if (n > i || (j === 0 && n >= i)) b.box(u + 0.12, v + 0.12 + j * 1.2, 0.37 + i * 0.7, 0.85, 1.05, 0.5, (i + j) % 2 ? '#b78a52' : '#d6a96b');
  }
}

export function chair(b: Batch, u: number, v: number) {
  b.box(u, v, 0, 0.5, 0.5, 0.5, '#2b3140', { edge: false });
  b.box(u, v, 0.5, 0.5, 0.1, 0.6, '#2b3140', { edge: false });
}

export function cabinet(b: Batch, u: number, v: number) {
  b.box(u, v, 0, 1, 0.95, 1.9, '#c9d0dc');
  for (let i = 0; i < 4; i++) b.fU(u - 0.01, v + 0.1, v + 0.85, 0.2 + i * 0.43, 0.55 + i * 0.43, i % 2 ? '#aab4c6' : '#dfe5ee');
}
