/**
 * Tiny animation registry. Scene parts register update callbacks; main loop calls tick().
 * `t` is simulation time (scaled by Speed, stops on Pause), `rt` is real time.
 * `hz` throttles expensive updates (canvas screen redraws) to a fixed rate.
 */
type Fn = (t: number, rt: number, dt: number) => void;
interface Entry { fn: Fn; hz: number; acc: number }
const list: Entry[] = [];

export function animate(fn: Fn, hz = 0) { list.push({ fn, hz, acc: 1e9 }); }

export function tick(t: number, rt: number, dt: number, rdt: number) {
  for (const e of list) {
    if (!e.hz) { e.fn(t, rt, dt); continue; }
    e.acc += rdt;
    if (e.acc >= 1 / e.hz) { e.acc = 0; e.fn(t, rt, dt); }
  }
}
