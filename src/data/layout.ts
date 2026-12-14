/**
 * Static plant layout in world units (u, v ground plane; z height), ported from the reference build.
 * Machines are drawn in milestone 3; their positions are needed now for floor pads and operator mats.
 */
export type MachineKind = 'press' | 'dc' | 'vmc' | 'lathe' | 'line';
export interface MachineDef { id: string; name: string; kind: MachineKind; u: number; v: number; zTop: number; col?: string; body?: string }

export const MACHINES: MachineDef[] = [
  ...[4.8, 10.6, 16.4, 22.2, 28, 33.8].map((u, i): MachineDef => ({ id: `PRESS-0${i + 1}`, name: `Press ${i + 1}`, kind: 'press', u, v: 3.2, zTop: 3.9, col: i < 3 ? '#2f9e4a' : '#1b9aa8' })),
  ...[5.5, 12.5, 19.5, 26.5, 33.5].map((u, i): MachineDef => ({ id: `DC-0${i + 1}`, name: `Die Cast ${i + 1}`, kind: 'dc', u, v: 10.6, zTop: 3.1 })),
  { id: 'ASSY-LINE', name: 'Assembly Line', kind: 'line', u: 20, v: 18, zTop: 2.2 },
  ...[5, 11.5, 18, 24.5, 31].map((u, i): MachineDef => ({ id: `CNC-0${i + 1}`, name: `CNC VMC ${i + 1}`, kind: 'vmc', u, v: 24.4, zTop: 3.2, body: i % 3 === 2 ? '#2a2e36' : '#eef1f5' })),
  ...[5, 13, 21, 29].map((u, i): MachineDef => {
    const lathe = i % 2 === 0;
    return { id: `SME-0${i + 1}`, name: (lathe ? 'CNC Lathe ' : 'CNC VMC ') + (i + 1), kind: lathe ? 'lathe' : 'vmc', u, v: 31.4, zTop: 3.2, body: lathe ? '#eef1f5' : '#2a2e36' };
  }),
];

export function padDims(kind: MachineKind): [number, number] {
  return kind === 'press' ? [3.1, 2.9] : kind === 'dc' ? [5.0, 2.9] : [3.6, 3.0];
}

/** Operators standing at machines / benches (static positions; figures added in milestone 4). */
export interface OperatorDef { u: number; v: number; ph: number; col: string; hat: string; tab?: boolean }
export const FLOOR_OPERATORS: OperatorDef[] = [
  ...[4.8, 10.6, 16.4, 22.2, 28, 33.8].map((u, i) => ({ u: u + 0.3, v: 5.1, ph: i * 1.3, col: '#2f7fd0', hat: i % 2 ? '#ffd400' : '#ffffff', tab: i % 3 === 0 })),
  ...[5.5, 12.5, 19.5, 26.5, 33.5].filter((_, i) => i !== 2).map((u, i) => ({ u: u + 0.2, v: 12.55, ph: i * 0.9 + 0.5, col: '#2f7fd0', hat: '#ffffff' })),
  ...[4.5, 9, 19, 24, 29].map((u, i) => ({ u: u + 0.9, v: 20.15, ph: i * 1.1, col: i % 2 ? '#2f7fd0' : '#3a8f9e', hat: '#ffffff', tab: i === 2 })),
  { u: 33.2, v: 19.2, ph: 2, col: '#2f7fd0', hat: '#ffd400' },
  ...[5, 11.5, 18, 24.5, 31].map((u, i) => ({ u: u + 0.9, v: 26.55, ph: i * 0.8, col: '#2f7fd0', hat: i % 2 ? '#ffffff' : '#ffd400', tab: i % 2 === 1 })),
  ...[5, 13, 21, 29].map((u, i) => ({ u: u + 0.9, v: 33.55, ph: i * 1.9, col: '#2f7fd0', hat: '#ffffff' })),
];

/** Production lanes: [v0, v1] bands across the floor (top to bottom on screen). */
export const LANES: [number, number][] = [[0.4, 7.95], [9.75, 14.3], [16.1, 21.3], [23.1, 28.6], [30.4, 35.6]];
export const LANE_CAPTIONS: [string, number][] = [
  ['PRESSES', 3.7], ['DIE CASTING LINE', 11.0], ['ASSEMBLY CONVEYOR', 18.0], ['MACHINING LINE', 25.0], ['STANDALONE MACHINES (SME)', 32.0],
];
/** Aisle centre lines (v), each ±0.85 wide. Vertical aisle at u≈36.2. */
export const AISLES = [8.85, 15.2, 22.2, 29.5];
export const FLOOR = { u0: 0, u1: 38, v0: 0, v1: 36 };

/** AMR lane and routes (blue = raw material inbound, red = finished goods outbound). */
export const AMR_LANE = 40.4;
/** Two one-way AGV lanes either side of AMR_LANE: UP = travelling +v (dock -> floor), DN = travelling -v (floor -> dock).
 *  1.5 apart, so AGVs (1.0 wide) pass each other; both stay west of the truck lane (u = 43). */
export const LANE_UP = AMR_LANE - 0.75, LANE_DN = AMR_LANE + 0.75;
export const AMR_STOPS: [number, number, number[]][] = [[8.4, AISLES[0], [28, 16.4, 10.6]], [9.6, AISLES[1], [33.5, 19.5, 5.5]], [10.8, AISLES[3], [29, 21, 5]]];
export const RAW_FLOWS: [number, number][][] = AMR_STOPS.flatMap(([dock, av, stops]) =>
  stops.map(s => [[44.9, dock], [LANE_UP, dock], [LANE_UP, av], [s, av]] as [number, number][]));
export const AMR_ROUTES: [number, number][][] = AMR_STOPS.map(([dock, av, stops]) =>
  stops.flatMap(s => [[44.9, dock], [LANE_UP, dock], [LANE_UP, av], [s, av], [LANE_DN, av], [LANE_DN, dock]] as [number, number][]));
export const FG_FLOW: [number, number][] = [[35.4, 18], [LANE_DN, 18], [LANE_DN, 7.6], [44.9, 7.6]];
export const FG_ROUTE: [number, number][] = [[35.4, 18], [LANE_DN, 18], [LANE_DN, 7.6], [44.9, 7.6], [LANE_UP, 7.6], [LANE_UP, 18]];

/** Gates and the perimeter road. */
export const ROAD_U = 43;
/** OUT gate: west fence, at the end of the south yard road (arm spans the road along v). */
export const OUT_BARRIER = { u: -14.3, v: 39.4, dir: -1, len: 3.4, gu: -14.1, gv: 37.75 };
export const IN_BARRIER = { u: 39.0, v: 40.1, dir: 1, len: 6.2, gu: 42.3, gv: 40.3 };

/** Screen-space (reference px) anchors for the 2D overlay: cloud, ERP, remote devices. */
export const CLOUD = { x: 2330, y: -850, s: 1.05 };
export const ERP = { x: 2060, y: -690 };
