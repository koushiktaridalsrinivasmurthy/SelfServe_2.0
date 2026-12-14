import * as THREE from 'three';
import { BACK, P, PX, UP, W, groundFromRef } from './iso';
import { CLOUD } from '../data/layout';

/**
 * Camera rig in reference-pixel space (same numbers as the Canvas 2D reference):
 *   cam = {x, y} reference px at the screen centre, k = screen px per reference px.
 * Drives an orthographic iso camera for the 3D scene and a 2D ortho camera for the overlay layer.
 * Smooth zoom / pan / pinch, fit-to-screen overview, focus on a module.
 */
// y1 covers the south yard road and the OUT gate at the front-left corner
const BOUNDS = { x0: -90, x1: 2760, y0: -1020, y1: 690 };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export class CameraRig {
  readonly cam = { x: 1300, y: -300, k: 0.5 };
  readonly tgt = { x: 1300, y: -300, k: 0.5 };
  fitK = 0.5;
  W = 1; H = 1;
  panelOpen = false;
  readonly camera3d: THREE.OrthographicCamera;
  readonly camera2d: THREE.OrthographicCamera;
  private _t = new THREE.Vector3();

  constructor() {
    this.camera3d = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
    this.camera3d.up.copy(UP);
    this.camera2d = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  }

  resize(w: number, h: number) {
    this.W = w; this.H = h;
    this.fitK = Math.min(w / (BOUNDS.x1 - BOUNDS.x0), (h * 0.85) / (BOUNDS.y1 - BOUNDS.y0));
  }

  overview() {
    const { W: w, H: h, fitK } = this;
    this.tgt.x = (BOUNDS.x0 + BOUNDS.x1) / 2 - w * 0.045 / fitK;
    this.tgt.y = (BOUNDS.y0 + BOUNDS.y1) / 2 - h * 0.012 / fitK;
    this.tgt.k = fitK;
  }

  focusOn(u: number, v: number, z: number, zoom: number) {
    const p = P(u, v, z);
    this.tgt.k = this.fitK * zoom * 0.78;
    // centre the module in the free area left of the detail panel (panelPx = panel width + margins)
    this.tgt.x = p[0] + this.panelShift() / this.tgt.k;
    this.tgt.y = p[1] + this.H * 0.02 / this.tgt.k;
  }

  focusCloud() {
    this.tgt.k = this.fitK * 1.5;
    // cloud in the free area left of the panel, with the uplinks to the server room visible below it
    this.tgt.x = CLOUD.x - 40 + this.panelShift() / this.tgt.k;
    this.tgt.y = CLOUD.y + 190;
  }

  /** Width (CSS px) the detail panel occupies on the right, measured by the UI when it opens. */
  panelPx = 0;
  private panelShift() { return this.panelOpen ? this.panelPx / 2 : 0; }

  snap() { Object.assign(this.cam, this.tgt); }

  /** Smoothly approach the target (real time, so slow frames never change camera speed). */
  update(rdt: number) {
    const k = 1 - Math.exp(-rdt * 3);
    this.cam.x += (this.tgt.x - this.cam.x) * k;
    this.cam.y += (this.tgt.y - this.cam.y) * k;
    this.cam.k += (this.tgt.k - this.cam.k) * k;
    this.apply();
  }

  apply() {
    const { x, y, k } = this.cam, hw = this.W / 2 / k, hh = this.H / 2 / k;
    // 3D: frustum in world units (1 ref px = 1/PX world along the camera's right/up axes)
    const c3 = this.camera3d;
    c3.left = -hw / PX; c3.right = hw / PX; c3.top = hh / PX; c3.bottom = -hh / PX;
    const [u, v] = groundFromRef(x, y);
    W(u, v, 0, this._t);
    c3.position.copy(this._t).addScaledVector(BACK, 600);
    c3.lookAt(this._t);
    c3.updateProjectionMatrix();
    // 2D overlay: reference px with y flipped
    const c2 = this.camera2d;
    c2.left = x - hw; c2.right = x + hw; c2.top = -(y - hh); c2.bottom = -(y + hh);
    c2.updateProjectionMatrix();
  }

  /** World (u,v,z) -> CSS pixels. */
  toScr(u: number, v: number, z = 0): [number, number] {
    const p = P(u, v, z);
    return this.refToScr(p[0], p[1]);
  }
  refToScr(x: number, y: number): [number, number] {
    return [(x - this.cam.x) * this.cam.k + this.W / 2, (y - this.cam.y) * this.cam.k + this.H / 2];
  }

  private clampTarget() {
    const { tgt } = this;
    tgt.k = clamp(tgt.k, this.fitK * 0.8, this.fitK * 4);
    tgt.x = clamp(tgt.x, BOUNDS.x0, BOUNDS.x1);
    tgt.y = clamp(tgt.y, BOUNDS.y0, BOUNDS.y1);
  }

  /** Zoom by factor f keeping the point under (sx, sy) fixed. */
  zoomAt(f: number, sx: number, sy: number) {
    const { tgt } = this;
    const wx = tgt.x + (sx - this.W / 2) / tgt.k, wy = tgt.y + (sy - this.H / 2) / tgt.k;
    tgt.k = clamp(tgt.k * f, this.fitK * 0.8, this.fitK * 4);
    tgt.x = wx - (sx - this.W / 2) / tgt.k;
    tgt.y = wy - (sy - this.H / 2) / tgt.k;
    this.clampTarget();
  }

  panBy(dx: number, dy: number) {
    this.tgt.x -= dx / this.cam.k;
    this.tgt.y -= dy / this.cam.k;
    this.clampTarget();
    this.cam.x = this.tgt.x; this.cam.y = this.tgt.y;
  }

  /**
   * Pointer input: drag to pan, wheel to zoom, two-finger pinch to zoom/pan.
   * onInteract fires on any user camera action (pauses the tour); onTap on a click without drag.
   */
  bind(el: HTMLElement, onInteract: () => void, onTap: (e: PointerEvent) => void) {
    const pts = new Map<number, { x: number; y: number }>();
    let moved = false, pinch0 = 0;
    el.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pts.size === 1) moved = false;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); moved = true; }
    });
    el.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (pts.size === 1) {
        if (!moved && Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (moved) { this.panBy(dx, dy); p.x = e.clientX; p.y = e.clientY; onInteract(); }
      } else if (pts.size === 2) {
        const before = [...pts.values()].map(q => ({ ...q }));
        p.x = e.clientX; p.y = e.clientY;
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const pmx = (before[0].x + before[1].x) / 2, pmy = (before[0].y + before[1].y) / 2;
        if (pinch0 > 0) this.zoomAt(d / pinch0, mx, my);
        pinch0 = d;
        this.panBy(mx - pmx, my - pmy);
        this.cam.k = this.tgt.k;
        onInteract();
      }
    });
    const end = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size === 0 && !moved && e.type === 'pointerup') onTap(e);
      if (pts.size < 2) pinch0 = 0;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoomAt(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY);
      onInteract();
    }, { passive: false });
  }
}
