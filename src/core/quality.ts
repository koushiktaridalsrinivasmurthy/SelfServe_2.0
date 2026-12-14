/**
 * Render quality presets, chosen per stand PC without rebuilding:
 *   URL   ?quality=ultra|high|medium|low   (also ?fps=1 to show the FPS meter)
 *   keys  P = FPS meter on/off, Q = cycle quality (saved on this PC in localStorage)
 * Default "high" targets 60 fps at 4K on a mid-range dedicated GPU.
 */
export type Quality = 'ultra' | 'high' | 'medium' | 'low';
export interface QualitySettings {
  /** Max device-pixel-ratio used for the canvas (4K panels usually report 1–1.5). */
  maxDpr: number;
  /** Shadow map size, 0 = shadows off. */
  shadow: number;
  /** Shadow refresh rate (Hz): the scene is mostly static, so moving shadows need not update every frame. */
  shadowHz: number;
}
export const PRESETS: Record<Quality, QualitySettings> = {
  ultra: { maxDpr: 2, shadow: 4096, shadowHz: 60 },
  high: { maxDpr: 1.5, shadow: 4096, shadowHz: 30 },
  medium: { maxDpr: 1, shadow: 2048, shadowHz: 20 },
  low: { maxDpr: 1, shadow: 0, shadowHz: 0 },
};
const ORDER: Quality[] = ['ultra', 'high', 'medium', 'low'];
const KEY = 'twin.quality';

function initial(): Quality {
  const q = new URLSearchParams(location.search).get('quality') ?? safeGet(KEY);
  return (ORDER as string[]).includes(q ?? '') ? q as Quality : 'high';
}
function safeGet(k: string) { try { return localStorage.getItem(k); } catch { return null; } }

export const quality = {
  name: initial(),
  get s() { return PRESETS[this.name]; },
  next() { this.name = ORDER[(ORDER.indexOf(this.name) + 1) % ORDER.length]; try { localStorage.setItem(KEY, this.name); } catch { /* ignore */ } return this.name; },
};

/** Small FPS / frame-time / draw-call meter (bottom-left), for tuning on the stand PC. */
export class FpsMeter {
  private el = document.createElement('div');
  private frames = 0; private acc = 0; private worst = 0;
  on = new URLSearchParams(location.search).has('fps');
  constructor() {
    this.el.id = 'fps';
    document.body.appendChild(this.el);
    this.el.style.display = this.on ? '' : 'none';
  }
  toggle() { this.on = !this.on; this.el.style.display = this.on ? '' : 'none'; }
  frame(rdt: number, info: { calls: number; triangles: number }, w: number, h: number, dpr: number) {
    if (!this.on) return;
    this.frames++; this.acc += rdt; this.worst = Math.max(this.worst, rdt);
    if (this.acc < 0.5) return;
    const fps = this.frames / this.acc;
    this.el.textContent = `${fps.toFixed(0)} fps · worst ${(this.worst * 1000).toFixed(0)} ms · ${info.calls} draws · ${(info.triangles / 1000).toFixed(0)}k tris · ${Math.round(w * dpr)}×${Math.round(h * dpr)} · ${quality.name}`;
    this.el.classList.toggle('bad', fps < 50);
    this.frames = 0; this.acc = 0; this.worst = 0;
  }
}
