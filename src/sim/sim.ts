import { AMR_STOPS, LANE_DN, LANE_UP } from '../data/layout';
import { MACH, FG } from './plant';
import { SIM, clock, onReset } from './state';

/**
 * Simulation (ported as-is from the reference build). Pure data: no rendering here.
 * Movers follow waypoint lists with wait times, actions (pick/drop) and hold conditions.
 * All values are SIMULATED for the exhibition demo.
 */
export interface Wp { p: [number, number]; t?: number; act?: (m: Mover) => void; cond?: (m: Mover) => boolean }
export type Kind = 'amr' | 'fork' | 'walk';
export interface Look { col: string; hat: string; vest?: boolean; tab?: boolean }

export class Mover {
  u: number; v: number; i: number; w = 0; cargo = 0; ph = Math.random() * 6;
  du = 1; dv = 0; yaw = 0; moving = false; hold: ((m: Mover) => boolean) | null = null;
  /** Traffic: position in ACT (lower = higher priority at crossings), what stopped it this frame, time spent stopped. */
  id = 0; blockedBy: Mover | null = null; stopped = 0;
  /** start = index of the waypoint it starts at (spreads vehicles out so they don't all begin at the dock). */
  constructor(readonly kind: Kind, readonly wps: Wp[], readonly sp: number, readonly look?: Look, readonly start = 0) {
    this.u = wps[start].p[0]; this.v = wps[start].p[1]; this.i = (start + 1) % wps.length;
    this.yaw = 0;
  }
  reset() {
    const w = this.wps[this.start];
    this.u = w.p[0]; this.v = w.p[1]; this.i = (this.start + 1) % this.wps.length;
    this.w = 0; this.hold = null; this.cargo = 0; this.moving = false; this.blockedBy = null; this.stopped = 0;
  }
  update(dt: number) {
    if (dt <= 0) return;
    this.blockedBy = null;
    if (this.hold) { if (!this.hold(this)) return; this.hold = null; }
    if (this.w > 0) { this.w -= dt; this.moving = false; return; }
    const wp = this.wps[this.i], dx = wp.p[0] - this.u, dy = wp.p[1] - this.v, d = Math.hypot(dx, dy), st = this.sp * dt;
    if (d <= st) {
      this.u = wp.p[0]; this.v = wp.p[1];
      wp.act?.(this);
      this.w = wp.t || 0; this.hold = wp.cond || null;
      this.i = (this.i + 1) % this.wps.length;
      this.moving = false;
    } else {
      this.du = dx / d; this.dv = dy / d;
      const nu = this.u + this.du * st, nv = this.v + this.dv * st;
      if (blocked(this, nu, nv)) { this.moving = false; this.stopped += dt; }
      else { this.u = nu; this.v = nv; this.moving = true; this.stopped = 0; this.ph += dt * this.sp * 3.4; }
    }
    releaseZones(this);
    // turn smoothly toward travel direction (yaw about the vertical axis; local +x = forward)
    const target = Math.atan2(-this.dv, this.du);
    let diff = target - this.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.yaw += diff * Math.min(1, dt * 7);
  }
}

/* ---------------- truck cycle: IN gate (east road) -> dock -> U-turn -> south yard road -> OUT gate (west) ---------------- */
type Pt = [number, number];
/** Polyline with arc-length lookup. */
function path(pts: Pt[]) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = acc[acc.length - 1];
  const at = (s: number): Pt => {
    s = clamp(s, 0, len);
    let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
    const k = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
  };
  return { len, at };
}
export const TRUCK_PARK: Pt = [43, -1.5];
/** y of the south yard road (between the slab and the south fence) that leads to the OUT gate. */
export const EXIT_V = 37.75;
const IN_PATH = path([[43, 47], TRUCK_PARK]);
/** Out: U-turn on the road north of the dock, then south on the truck lane (u = 43, east of the AGV lanes), then west to the OUT gate. */
const OUT_PATH = path([TRUCK_PARK, [43.3, -3.6], [42.6, -5.1], [41.2, -5.4], [40.1, -4.4], [40.3, -2.6], [41.6, -0.6], [42.8, 1.4], [43, 4.0],
  [43, 34.6], [42.3, 36.9], [40.4, EXIT_V], [38.6, EXIT_V], [-14, EXIT_V], [-26, EXIT_V]]);
const PH = { in: 10, park: 28, out: 24, away: 6 };
export const TR = {
  T: PH.in + PH.park + PH.out + PH.away, t0: 0,
  v: 47, u: 43.0, yaw: 0, st: 'away' as 'in' | 'parked' | 'out' | 'away', since: 0, a: 0, load: 0, cnt: 0, pin: 0, pout: 0,
};
const ease = (x: number) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
function clamp(x: number, a: number, b: number) { return Math.max(a, Math.min(b, x)); }
interface Pose { u: number; v: number; yaw: number; st: typeof TR.st; a: number; since: number }
function poseOn(p: ReturnType<typeof path>, s: number, o: Pose) {
  const [u, v] = p.at(s), ahead = p.at(s + 1.6), back = p.at(s - 0.4);
  o.u = u; o.v = v;
  const du = ahead[0] - back[0], dv = ahead[1] - back[1];
  if (Math.hypot(du, dv) > 1e-3) o.yaw = Math.atan2(-du, -dv);   // cab faces the direction of travel
}
/** Truck pose at sim time t (pure: also used to look ahead along its route). */
function truckPose(t: number, o: Pose): Pose {
  const c = (((t - TR.t0) % TR.T) + TR.T) % TR.T;
  let fade = 1;
  if (c < PH.in) { const s = IN_PATH.len * ease(c / PH.in); poseOn(IN_PATH, s, o); fade = s / 6; o.st = 'in'; }
  else if (c < PH.in + PH.park) { poseOn(IN_PATH, IN_PATH.len, o); o.st = 'parked'; o.since = c - PH.in; }
  else if (c < PH.in + PH.park + PH.out) {
    const s = OUT_PATH.len * ease((c - PH.in - PH.park) / PH.out);
    poseOn(OUT_PATH, s, o); fade = clamp((OUT_PATH.len - s) / 6, 0, 1); o.st = 'out';
  } else { poseOn(OUT_PATH, OUT_PATH.len, o); fade = 0; o.st = 'away'; }
  o.a = clamp(fade, 0, 1);
  return o;
}
/** The driver brakes for any AGV / forklift in front of the truck (its route over the next second): the cycle clock pauses. */
function truckUpdate(t: number, dt = 0) {
  truckPose(t, TR);
  if ((TR.st !== 'in' && TR.st !== 'out') || dt <= 0) return;
  for (let k = 0; k <= 4; k++) {
    const q = truckPose(t + k * 0.25, _pose), fu = -Math.sin(q.yaw), fv = -Math.cos(q.yaw);
    for (const m of ACT) if (m.kind !== 'walk' && truckGap(q.u, q.v, fu, fv, m.u, m.v) < DIM[m.kind][1] + 0.1) {   // about to touch it (well inside the gap vehicles wait at: no mutual wait)
      TR.t0 += dt; truckPose(t, TR); return;   // wait (and re-pose at the held position)
    }
  }
}

/* ---------------- traffic rules (AGVs and forklifts) ---------------- */
/** Distance from point (pu,pv) to the truck body (cab front +3.6, rear -3.7 along its heading, 1.1 each side). */
function truckGap(tu: number, tv: number, fu: number, fv: number, pu: number, pv: number) {
  const ru = pu - tu, rv = pv - tv, a = ru * fu + rv * fv, l = Math.abs(ru * fv - rv * fu);
  const da = a > 3.6 ? a - 3.6 : a < -3.7 ? -3.7 - a : 0, dl = Math.max(0, l - 1.1);
  return Math.hypot(da, dl);
}
/** Vehicle 'radius' used against the truck. */
const VR: Record<Kind, number> = { amr: 0.75, fork: 0.7, walk: 0.3 };   // fork: its forks reach the parked truck's tail (gap 1.2) to load
/** Truck poses now and over the next 5 s: vehicles never drive into that ground. */
const CORR: [number, number, number, number][] = [];
const _pose: Pose = { u: 0, v: 0, yaw: 0, st: 'away', a: 0, since: 0 };
function truckCorridor(t: number) {
  CORR.length = 0;
  for (let k = 0; k <= 20; k++) {
    const q = truckPose(t + k * 0.25, _pose);
    if (q.a < 0.05) continue;
    CORR.push([q.u, q.v, -Math.sin(q.yaw), -Math.cos(q.yaw)]);   // position + unit vector the cab points to
  }
}
/**
 * One-vehicle-at-a-time zones (AGV traffic control): nobody ever stops inside one, so crossings never jam.
 *  - dock apron: both AGV lanes, the truck lane and the dock spots (rows 7.6 … 10.8)
 *  - aisle 29.5, shared by AGV-03 and the SME forklift
 */
interface Zone { u0: number; u1: number; v0: number; v1: number; holder: Mover | null }
const ZONES: Zone[] = [
  { u0: 37.9, u1: 46.2, v0: 6.9, v1: 12.2, holder: null },   // waiting spots stay clear of the lanes
  { u0: 3.5, u1: 39.1, v0: 28.7, v1: 31.0, holder: null },
];
const inZ = (z: Zone, u: number, v: number) => u > z.u0 && u < z.u1 && v > z.v0 && v < z.v1;
function releaseZones(m: Mover) {
  if (m.kind === 'walk') return;
  for (const z of ZONES) {
    const inside = inZ(z, m.u, m.v);
    if (z.holder === m && !inside) z.holder = null;
    else if (!z.holder && inside) z.holder = m;   // e.g. starting inside a zone
  }
}
/** Half-length (front) and half-width of each kind's footprint. */
const DIM: Record<Kind, [number, number]> = { amr: [0.7, 0.5], fork: [1.1, 0.55], walk: [0.2, 0.15] };
/**
 * May mover m step to (nu, nv)? Vehicles stop for: the truck's path, anything ahead in their lane
 * (vehicle or person), and a single-track zone another vehicle holds. People never stop (vehicles give way).
 * Two vehicles waiting on each other at a crossing: the lower id goes first.
 */
function blocked(m: Mover, nu: number, nv: number): boolean {
  if (m.kind === 'walk') {   // people wait for a moving vehicle right in front of them (vehicles wait for people too)
    for (const o of ACT) {
      if (o.kind === 'walk' || !o.moving) continue;
      const ru = o.u - m.u, rv = o.v - m.v, along = ru * m.du + rv * m.dv;
      if (along > 0 && along < 1.3 && Math.abs(ru * m.dv - rv * m.du) < 0.9) { m.blockedBy = o; return true; }
    }
    return false;
  }
  if (CORR.length) {
    const R = VR[m.kind] + 0.4;   // wait gap
    let dNow = Infinity, dNext = Infinity;
    for (const [cu, cv, fu, fv] of CORR) {
      dNow = Math.min(dNow, truckGap(cu, cv, fu, fv, m.u, m.v));
      dNext = Math.min(dNext, truckGap(cu, cv, fu, fv, nu, nv));
    }
    // don't move closer to the truck's path; one already in its way (the truck is braking for it) keeps going to clear it
    if (dNext < R && dNext < dNow && dNow > DIM[m.kind][1] + 0.2) return true;
  }
  const [hl, hw] = DIM[m.kind], fu = m.du, fv = m.dv;
  for (const o of ACT) {
    if (o === m) continue;
    const [ohl, ohw] = DIM[o.kind];
    const ru = o.u - m.u, rv = o.v - m.v;
    const along = ru * fu + rv * fv, lat = Math.abs(ru * fv - rv * fu);
    if (along <= 0 || lat >= hw + ohw + 0.1 || along >= hl + Math.max(ohl, ohw) + 0.5) continue;
    // deadlock breaker: two vehicles waiting on each other, the lower id passes if it keeps a safe gap
    if (o.kind !== 'walk' && o.blockedBy === m && m.id < o.id && Math.hypot(o.u - nu, o.v - nv) > hw + ohw + 0.25) continue;
    m.blockedBy = o;
    return true;
  }
  for (const z of ZONES) {
    if (!inZ(z, nu, nv) || inZ(z, m.u, m.v)) continue;
    if (z.holder && z.holder !== m) return true;
    z.holder = m;
  }
  return false;
}
/** Start the truck's IN approach `inSec` seconds from now (used so the tour opens on an arriving truck). */
export function cueTruck(inSec: number) { TR.t0 = clock.T + inSec; truckUpdate(clock.T); }
/** Barrier opening 0..1 for a gate at (gu, gv); each gate opens only for its own phase. */
export const gateOpen = (gu: number, gv: number, phase: 'in' | 'out') =>
  TR.st === phase && TR.a > 0.05 ? ease(clamp((8 - Math.hypot(TR.u - gu, TR.v - gv)) / 4, 0, 1)) : 0;
const waitTruck = () => TR.st === 'parked' && TR.since > 1.8 && TR.since < PH.park - 8;

/* ---------------- movers ---------------- */
export const ACT: Mover[] = [];
export const PILE = { n: 0 };
// AGVs: out to the floor on LANE_UP, back to the dock on LANE_DN (one-way lanes, never head-on)
const amrRoute = (dockV: number, av: number, stops: number[]): Wp[] => stops.flatMap(s => [
  { p: [44.9, dockV], t: 1.4, act: (m: Mover) => { m.cargo = 1; } },
  { p: [LANE_UP, dockV] }, { p: [LANE_UP, av] },
  { p: [s, av], t: 2.2, act: (m: Mover) => { m.cargo = 0; } },
  { p: [LANE_DN, av] }, { p: [LANE_DN, dockV] },
] as Wp[]);
// each AGV starts at its first delivery stop on the floor (index 3), not all at the dock
AMR_STOPS.forEach(([dock, av, stops], i) => ACT.push(new Mover('amr', amrRoute(dock, av, stops), 2.4 + i * 0.2, undefined, 3)));
ACT.push(new Mover('amr', [
  { p: [35.4, 18], t: 0.5, cond: () => FG.n >= 3.9, act: m => { m.cargo = 1; FG.n = 0; } },
  { p: [LANE_DN, 18] }, { p: [LANE_DN, 7.6] },
  { p: [44.9, 7.6], t: 1.5, act: m => { m.cargo = 0; PILE.n = Math.min(3, PILE.n + 1); } },
  { p: [LANE_UP, 7.6] }, { p: [LANE_UP, 18] },
], 2.4));
// forklifts: dock loader (waits for the truck), stores, SME aisle
ACT.push(new Mover('fork', [
  { p: [45.3, 6.0], cond: () => waitTruck() },
  { p: [45.3, 4.4], t: 0.8, act: m => { m.cargo = 1; PILE.n = Math.max(0, PILE.n - 1); } },
  { p: [43, 4.4] }, { p: [43, 3.4], t: 1, act: m => { m.cargo = 0; TR.load++; } },
  { p: [43, 3.4], t: 0.6, act: m => { m.cargo = 1; } },
  { p: [43, 4.4] }, { p: [45.3, 4.4] }, { p: [45.3, 6.0], t: 0.8, act: m => { m.cargo = 0; } },
], 2.2));
ACT.push(new Mover('fork', [{ p: [51.7, 11.3] }, { p: [51.7, 15.3], t: 1, act: m => { m.cargo = 1; } }, { p: [53.3, 15.3] }, { p: [53.3, 11.3], t: 1, act: m => { m.cargo = 0; } }], 1.8));
ACT.push(new Mover('fork', [{ p: [36.2, 32.6], t: 4 }, { p: [36.2, 29.5] }, { p: [34.2, 29.5], t: 0.7, act: m => { m.cargo = 1; } }, { p: [25.0, 29.5], t: 1.3, act: m => { m.cargo = 0; } }, { p: [36.2, 29.5] }], 2.0));
// walkers (patrol guard, supervisors, visitors)
const walk = (wps: Wp[], look: Look, sp = 1.5) => ACT.push(new Mover('walk', wps, sp, look));
walk([{ p: [-12.6, -5.5] }, { p: [-12.6, 35.7], t: 1.5 }, { p: [34.5, 35.7], t: 2 }, { p: [-12.6, 35.7] }], { col: '#1b2a6b', hat: '#1b2a6b', vest: true }, 1.2);
walk([{ p: [2, 9.6] }, { p: [14, 9.6], t: 2.5 }, { p: [36, 9.6], t: 2 }, { p: [14, 9.6] }], { col: '#3d3d4a', vest: true, hat: '#ffffff', tab: true });
walk([{ p: [2, 15.98] }, { p: [12, 15.98], t: 3 }, { p: [24, 15.98], t: 3 }, { p: [34, 15.98], t: 2 }, { p: [12, 15.98] }], { col: '#2e7d5b', hat: '#ffd400', tab: true }, 1.3);
const vis: Wp[] = [{ p: [-13.2, 23.4] }, { p: [-3.3, 23.4], t: 1.6 }, { p: [1, 23.4] }, { p: [1, 22.2] }, { p: [16, 22.2], t: 3 }, { p: [34, 22.2], t: 2.5 }, { p: [1, 22.2] }, { p: [1, 23.4] }, { p: [-13.2, 23.4], t: 6 }];
walk(vis, { col: '#26324d', vest: true, hat: '#ffd400' }, 1.3);
walk(vis.map(p => ({ p: [p.p[0] - 1.3, p.p[1] + (p.p[1] > 21 ? 0.2 : 0)] as [number, number], t: p.t })), { col: '#6b3b6e', hat: '#ffd400', vest: true }, 1.3);
walk([{ p: [1, 30.25] }, { p: [14, 30.25], t: 2 }, { p: [30, 30.25], t: 2.5 }, { p: [14, 30.25], t: 1 }, { p: [1, 30.25], t: 4 }], { col: '#2e7d5b', hat: '#ffd400', vest: true }, 1.35);
walk([{ p: [1, 2] }, { p: [1, 34] }, { p: [1, 2], t: 3 }], { col: '#3d3d4a', hat: '#ffffff', vest: true }, 1.6);
walk([{ p: [36.2, 7.75] }, { p: [36.2, 16.3], t: 2 }, { p: [36.2, 7.75], t: 3 }], { col: '#2f7fd0', hat: '#ffd400' }, 1.4);
walk([{ p: [1, 14.42] }, { p: [24, 14.42], t: 3 }, { p: [36, 14.42], t: 2 }, { p: [24, 14.42] }, { p: [1, 14.42], t: 4 }], { col: '#2f7fd0', hat: '#ffffff' }, 1.2);

ACT.forEach((m, i) => { m.id = i; });

/* ---------------- events, machine states, KPIs ---------------- */
let logFn: (s: string) => void = () => {};
export function onEvent(f: (s: string) => void) { logFn = f; }
const EV = ['AMR-01 delivered raw material to Press 3', 'AMR-02 delivered billets to Die Cast 4', 'AMR-03 delivered bar stock to CNC 5',
  'Finished goods pallet moved to dispatch', 'Forklift loaded 1 pallet onto truck', 'Truck docked at warehouse bay',
  'Operator logged in at CNC 2 via biometric', 'SPC: offset corrected on CNC 4', 'Maintenance: PM completed on Press 2', 'Work order WO-2481 released to Assembly'];
let evT = 3;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function simulate(dt: number) {
  if (dt <= 0) return;
  truckUpdate(clock.T, dt);
  truckCorridor(clock.T);
  for (const m of ACT) m.update(dt);
  FG.n = Math.min(4, FG.n + dt / 3.4);
  let run = 0, oee = 0, n = 0;
  for (const m of MACH) {
    m.nt -= dt;
    if (m.nt <= 0) {
      if (m.st === 0 && Math.random() < 0.16) {
        m.st = Math.random() < 0.7 ? 1 : 2; m.nt = rnd(6, 12);
        if (m.kind !== 'line') logFn((m.st === 2 ? 'ALARM: ' : 'Idle: ') + m.name + (m.st === 2 ? ' needs attention' : ' waiting for material'));
      } else {
        if (m.st !== 0 && m.kind !== 'line') logFn(m.name + ' back to production');
        m.st = 0; m.nt = rnd(25, 60);
      }
    }
    if (m.st === 0) m.oee += (Math.random() - 0.45) * 0.25; else m.oee -= dt * 0.15;
    m.oee = clamp(m.oee, 58, 96);
    if (m.kind !== 'line') { n++; if (m.st === 0) run++; oee += m.oee; }
  }
  SIM.run = run; SIM.tot = n; SIM.alerts = n - run; SIM.oee = oee / n;
  SIM.parts += dt * run * 0.55; SIM.fpy = 98.4 + Math.sin(clock.T * 0.07) * 0.4;
  evT -= dt;
  if (evT <= 0) {
    evT = rnd(4, 7);
    const e = EV[(Math.random() * EV.length) | 0];
    logFn(e);
    if (/AMR/.test(e)) SIM.trips++;
    if (/pallet|truck/i.test(e)) SIM.pallets++;
  }
  if (TR.st === 'parked' && TR.since < 0.05 && !TR.cnt) { TR.cnt = 1; SIM.trucks++; logFn('Truck arrived at dock - unloading'); }
  if (TR.st !== 'parked') TR.cnt = 0;
  if (TR.st === 'in' && !TR.pin) { TR.pin = 1; SIM.tin++; logFn('Truck entered through IN gate'); }
  if (TR.st === 'out' && !TR.pout) { TR.pout = 1; SIM.tout++; logFn('Truck left through OUT gate'); }
  if (TR.st === 'away') { TR.pin = 0; TR.pout = 0; }
}

onReset(() => {
  ACT.forEach(m => m.reset());
  ZONES.forEach(z => { z.holder = null; });
  PILE.n = 0; TR.load = 0; TR.cnt = 0; TR.pin = 0; TR.pout = 0; evT = 3;
  for (const m of MACH) { m.st = 0; m.nt = rnd(15, 50); }
  truckUpdate(0);
});
truckUpdate(0);
