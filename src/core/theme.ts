/** Light (Showroom, default) / Dark (Digital Twin) theme state. */
export type ThemeName = 'light' | 'dark';

/** A colour that can differ per theme: '#rrggbb' | 'rgba(r,g,b,a)' or a [light, dark] pair. */
export type TC = string | [string, string];

let current: ThemeName = 'light';
const listeners: Array<(t: ThemeName) => void> = [];

export const theme = {
  get name() { return current; },
  get dark() { return current === 'dark'; },
  set(t: ThemeName) {
    if (t === current) return;
    current = t;
    document.body.classList.toggle('dark', t === 'dark');
    listeners.forEach(f => f(t));
  },
  toggle() { theme.set(current === 'dark' ? 'light' : 'dark'); },
  on(f: (t: ThemeName) => void) { listeners.push(f); },
  pick(c: TC): string { return typeof c === 'string' ? c : (current === 'dark' ? c[1] : c[0]); },
};

/** Shared palette ported from the reference build. */
export const INK: TC = ['#1b2a6b', '#e9f1ff'];
export const AISLE: TC = ['#bfc7d4', '#223559'];

const rgbaCache = new Map<string, [number, number, number, number]>();
/** Parse '#rrggbb' or 'rgba(r,g,b,a)' / 'rgb(r,g,b)' to 0..1 RGBA. */
export function rgba(s: string): [number, number, number, number] {
  let c = rgbaCache.get(s);
  if (c) return c;
  if (s[0] === '#') {
    c = [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255, 1];
  } else {
    const n = s.replace(/rgba?\(|\)/g, '').split(',').map(Number);
    c = [n[0] / 255, n[1] / 255, n[2] / 255, n.length > 3 ? n[3] : 1];
  }
  rgbaCache.set(s, c);
  return c;
}

/** Same as the reference shade(): k<=1 darkens, k>1 lightens toward white. */
export function shade(hex: string, k: number): string {
  const [r, g, b] = rgba(hex);
  const f = (x: number) => Math.round((k <= 1 ? x * k : x + (1 - x) * (k - 1)) * 255);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
