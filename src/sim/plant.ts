import { MACHINES, type MachineDef } from '../data/layout';
import { onReset } from './state';

/**
 * Live machine state (simulated). Renderer only reads this; the state machine that changes
 * st / oee is ported in milestone 4.  st: 0 running, 1 idle, 2 alarm.
 */
export interface MachineState extends MachineDef { st: 0 | 1 | 2; oee: number; ph: number; nt: number }

export const MACH: MachineState[] = MACHINES.map(m => ({
  ...m, st: 0, oee: 70 + Math.random() * 22, ph: Math.random() * 6, nt: 15 + Math.random() * 35,
}));

/** Finished goods waiting at the conveyor end (0..4), picked up by the FG AMR (milestone 4). */
export const FG = { n: 2 };

onReset(() => { FG.n = 0; });
