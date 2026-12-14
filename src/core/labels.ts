import * as THREE from 'three';
import { BACK, PX, RIGHT, SZ, UP, W } from './iso';
import { theme, type TC } from './theme';
import { animate } from './anim';

export const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';

let maxAniso = 8;
export function setMaxAnisotropy(n: number) { maxAniso = n; }

export function canvasTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = maxAniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}

/**
 * Orientation of a label in the iso scene:
 *  'v'    vertical sign facing +v, text runs along +u   (reference: ctx.transform(1,-.5,0,1))
 *  'u'    vertical sign facing -u, text runs along +v   (reference: ctx.transform(1,.5,0,1))
 *  'bill' screen-aligned (camera never rotates, so a fixed orientation is enough)
 */
export type Orient = 'v' | 'u' | 'bill';

export interface LabelOpts {
  font: string;             // CSS font without family, size in reference px, e.g. '800 italic 22px'
  color: TC;
  orient: Orient;
  at: [number, number, number]; // u, v, z (baseline for 'v'/'u', centre for 'bill')
  align?: 'left' | 'right' | 'center';
  bg?: TC;                  // pill background (billboards)
  res?: number;             // canvas px per reference px (sharpness at high zoom)
  dx?: number;              // shift along text direction in reference px
}

const measure = document.createElement('canvas').getContext('2d')!;

/** Sharp text rendered once into a canvas texture; redrawn on theme change. */
export function label(text: string, o: LabelOpts): THREE.Mesh {
  const res = o.res ?? 6;
  const sizePx = parseFloat(/(\d+(\.\d+)?)px/.exec(o.font)![1]);
  const fontCss = o.font + ' ' + FONT;
  measure.font = fontCss;
  const pad = o.bg ? sizePx * 0.8 : sizePx * 0.15;
  const wPx = Math.ceil(measure.measureText(text).width + pad * 2);
  const hPx = Math.ceil(o.bg ? sizePx * 1.55 : sizePx * 1.4);
  const base = o.bg ? hPx / 2 : sizePx * 1.02; // baseline (or middle) from the top in px
  const c = document.createElement('canvas');
  c.width = Math.ceil(wPx * res); c.height = Math.ceil(hPx * res);
  const g = c.getContext('2d')!;
  const tex = canvasTexture(c);
  const draw = () => {
    g.setTransform(res, 0, 0, res, 0, 0);
    g.clearRect(0, 0, wPx, hPx);
    if (o.bg) {
      g.fillStyle = theme.pick(o.bg);
      g.beginPath(); g.roundRect(0, 0, wPx, hPx, Math.min(8, hPx / 2)); g.fill();
    }
    g.font = fontCss;
    g.fillStyle = theme.pick(o.color);
    g.textBaseline = o.bg ? 'middle' : 'alphabetic';
    g.textAlign = 'center';
    g.fillText(text, wPx / 2, base + (o.bg ? 1 : 0));
    tex.needsUpdate = true;
  };
  draw();
  if (typeof o.color !== 'string' || (o.bg && typeof o.bg !== 'string')) theme.on(draw);

  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const [u, v, z] = o.at;
  const align = o.align ?? 'left';
  let geo: THREE.PlaneGeometry;
  const mesh = new THREE.Mesh();
  if (o.orient === 'bill') {
    geo = new THREE.PlaneGeometry(wPx / PX, hPx / PX);
    const ax = align === 'left' ? wPx / 2 : align === 'right' ? -wPx / 2 : 0;
    geo.translate((ax + (o.dx ?? 0)) / PX, 0, 0);
    const m = new THREE.Matrix4().makeBasis(RIGHT, UP, BACK);
    mesh.quaternion.setFromRotationMatrix(m);
    W(u, v, z, mesh.position).addScaledVector(BACK, 8); // pull toward camera so it is never hidden
  } else {
    // text px -> world: 26 px per unit along u or v, 24 px per unit of height (then * SZ)
    const wW = wPx / 26, hW = hPx / 24 * SZ;
    geo = new THREE.PlaneGeometry(wW, hW);
    const ax = align === 'left' ? wW / 2 : align === 'right' ? -wW / 2 : 0;
    geo.translate(ax + (o.dx ?? 0) / 26, hW / 2 - (hPx - base) / 24 * SZ, 0);
    if (o.orient === 'u') mesh.rotation.y = -Math.PI / 2;
    W(u, v, z, mesh.position);
  }
  mesh.geometry = geo;
  mesh.material = mat;
  mesh.renderOrder = 5;
  mesh.name = 'label:' + text;
  return mesh;
}

/**
 * An animated screen: a canvas drawn in its own pixel space and mapped on a vertical quad.
 * 'v' = on plane v=const facing +v spanning u0..u1; 'u' = on plane u=const facing -u spanning v0..v1.
 */
export function screen(orient: 'u' | 'v', at: number, a0: number, a1: number, z0: number, z1: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void, opts: { ppu?: number; hz?: number; skewToU?: boolean } = {}) {
  const ppu = opts.ppu ?? 160;
  const wU = a1 - a0, hU = z1 - z0;
  const c = document.createElement('canvas');
  c.width = Math.ceil(wU * ppu); c.height = Math.ceil(hU * ppu);
  const g = c.getContext('2d')!;
  const tex = canvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const geo = new THREE.PlaneGeometry(wU, hU * SZ);
  const mesh = new THREE.Mesh(geo, mat);
  if (orient === 'v') { W(a0 + wU / 2, at, z0 + hU / 2, mesh.position); }
  else { mesh.rotation.y = -Math.PI / 2; W(at, a0 + wU / 2, z0 + hU / 2, mesh.position); }
  const redraw = (t: number) => { g.setTransform(1, 0, 0, 1, 0, 0); draw(g, c.width, c.height, t); tex.needsUpdate = true; };
  redraw(0);
  if (opts.hz !== 0) animate((t) => redraw(t), opts.hz ?? 4);
  mesh.name = 'screen';
  return mesh;
}
