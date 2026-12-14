/**
 * Simulation data layer (kept separate from rendering so a real data feed could be plugged in
 * later through normal review / change control). IMTEX build: SIMULATED data only.
 *
 * Milestone 1-2: clock (Pause / Replay / Speed) and the KPI state with reference defaults.
 * Movers, machine states, events and truck cycle are ported in milestone 4.
 */
export const SIM = {
  oee: 84.2, parts: 12480, fpy: 98.6, trips: 0, trucks: 0, pallets: 0,
  run: 23, tot: 25, alerts: 2, tin: 0, tout: 0,
};

export const clock = {
  T: 0,          // simulation seconds
  speed: 1,
  paused: false,
  advance(rdt: number) { const dt = this.paused ? 0 : rdt * this.speed; this.T += dt; return dt; },
};

const resetHooks: Array<() => void> = [];
export function onReset(f: () => void) { resetHooks.push(f); }
export function resetSim() {
  clock.T = 0; clock.paused = false;
  Object.assign(SIM, { trips: 0, trucks: 0, pallets: 0, tin: 0, tout: 0 });
  resetHooks.forEach(f => f());
}

export const f0 = (x: number) => Math.round(x).toLocaleString('en-IN');
