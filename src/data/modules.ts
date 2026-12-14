import { SIM, clock, f0 } from '../sim/state';

/**
 * The 15 Industry 4.0 modules shown in the tour (text from the handoff / reference build).
 * a = badge anchor [u,v,z]; f = camera focus [u,v,z]; z = zoom; off = expanded-label offset (×1% of screen height).
 */
export interface ModuleDef {
  short: string; name: string; ai?: boolean; cloud?: boolean;
  a?: [number, number, number]; px?: [number, number];
  off: [number, number]; f: [number, number, number]; z: number;
  d: string; b: string[]; s: () => [string, string | number][];
}

const T = () => clock.T;

export const MODULES: ModuleDef[] = [
  { short: 'Warehousing & Logistics', name: 'Warehousing & Logistics', a: [52, 2, 4.7], off: [-3, -9], f: [47, 4, 0], z: 2.2,
    d: 'Dock-to-line material flow. Trucks, forklifts and AMRs are tracked live from inward gate to the machine.',
    b: ['Truck in / out and dock status', 'Pallet and bin tracking', 'AMR and forklift job status'],
    s: () => [['Trucks today', SIM.trucks], ['Pallets moved', f0(SIM.pallets)], ['AMR trips', f0(SIM.trips)]] },
  { short: 'Visual Factory ANDON', name: 'Visual Factory ANDON', a: [39.1, 7, 4.4], off: [-14, -8], f: [39, 7, 2], z: 2.6,
    d: 'Big-screen andon boards that show line status, targets and alerts to every operator and supervisor.',
    b: ['Colour-coded line status', 'Target vs actual', 'Instant call and escalation'],
    s: () => [['Lines running', SIM.run + '/' + SIM.tot], ['Open alerts', SIM.alerts], ['Avg response', '1.8 min']] },
  { short: 'MES & Traceability', name: 'MES & Traceability', a: [48.4, 15.6, 3.0], off: [30, -2], f: [51, 14, 1], z: 2.3,
    d: 'Work-order execution with part-level genealogy from raw material to dispatch.',
    b: ['Barcode / QR scanning', 'Batch and serial genealogy', 'Digital work instructions'],
    s: () => [['Work orders', '42'], ['Parts traced', f0(SIM.parts)], ['Genealogy', '100%']] },
  { short: 'Enterprise IoT', name: 'Enterprise IoT', a: [53.5, 19.0, 1.9], off: [-6, 22], f: [54, 20, 1], z: 2.3,
    d: 'Plant-wide machine connectivity across brands and controllers, feeding one data platform.',
    b: ['Multi-brand machine connectivity', 'Edge gateways and secure data', 'Dashboards for every role'],
    s: () => [['Machines online', SIM.tot], ['Signals / sec', f0(2400 + Math.sin(T()) * 120)], ['Uptime', '99.9%']] },
  { short: 'Health Monitoring', name: 'Maintenance 4.0 · Health Monitoring', a: [18.2, 3.2, 4.8], off: [-15, -3], f: [18, 3, 1], z: 2.0,
    d: 'Condition monitoring of presses and critical assets: load, vibration, temperature and energy.',
    b: ['Live health score per asset', 'Threshold and trend alerts', 'Predicted maintenance windows'],
    s: () => [['Healthy assets', (SIM.tot - SIM.alerts) + '/' + SIM.tot], ['Active alerts', SIM.alerts], ['Energy today', f0(3200 + SIM.parts * 0.02) + ' kWh']] },
  { short: 'Assembly & Line Monitoring', name: 'Assembly & Line Monitoring', a: [10, 16.6, 2.8], off: [7, 9], f: [17, 24.8, 1], z: 2.0,
    d: 'Cycle-by-cycle view of the assembly line: output, takt, stoppages and bottlenecks.',
    b: ['Station-wise cycle time', 'Andon pull and reasons', 'Hourly output vs plan'],
    s: () => [['Line output', f0(SIM.parts * 0.12)], ['Takt', '38 s'], ['Stoppages', SIM.alerts]] },
  { short: 'Machine Maint Pro', name: 'Maintenance 4.0 · Machine Maint Pro', a: [25.4, 24.4, 3.8], off: [14, -1], f: [17, 24.8, 1], z: 2.0,
    d: 'Preventive and breakdown maintenance with schedules, work orders, spares and history for every machine.',
    b: ['Auto PM schedules', 'Breakdown tickets on mobile', 'MTBF / MTTR analytics'],
    s: () => [['PM compliance', '96%'], ['MTBF', '312 h'], ['MTTR', '1.4 h']] },
  { short: 'Biometric Access', name: 'Biometric Access Control', a: [-1.3, 23.1, 2.5], off: [11, -1], f: [3, 22.5, 1], z: 2.4,
    d: 'Fingerprint and face-based entry for attendance, restricted areas and secure operator login.',
    b: ['Contactless entry', 'Zone-wise access rights', 'Live headcount and visitors'],
    s: () => [['Entries today', '184'], ['Authenticated', '100%'], ['Visitors', '6']] },
  { short: 'Smart SPC & Offset', name: 'Quality 4.0 · Smart SPC & Offset Solutions', a: [35.8, 23.2, 3.1], off: [10, 14], f: [33, 23.3, 1], z: 2.4,
    d: 'Gauging data flows straight into SPC charts. Tool offsets can be corrected automatically before parts drift out of tolerance.',
    b: ['Live X-bar / R and Cpk', 'Auto offset correction', 'Digital inspection records'],
    s: () => [['Cpk', '1.67'], ['In-spec', SIM.fpy.toFixed(1) + '%'], ['Offsets applied', '23']] },
  { short: 'eSHOPx Digital Factory', name: 'eSHOPx · Digital Factory', a: [16, 31.4, 3.9], off: [2, 11], f: [16, 31.5, 1], z: 2.0,
    d: 'Operator screens at the machine: job cards, drawings, OEE capture and downtime reasons.',
    b: ['Paperless job cards', 'One-touch downtime reasons', 'Operator-wise productivity'],
    s: () => [['Operators logged', '38'], ['Jobs running', SIM.run], ['Reasons captured', '212']] },
  { short: 'Real-Time OEE', name: 'Real Time OEE & Production Analytics', a: [51.3, 24, 2.9], off: [-16, 24], f: [52, 23.5, 1], z: 2.2,
    d: 'Plant, line and machine OEE with availability, performance and quality losses, updated in real time.',
    b: ['OEE by machine and shift', 'Loss tree and Pareto', 'Shift and daily reports'],
    s: () => [['OEE', SIM.oee.toFixed(1) + '%'], ['Availability', '91.2%'], ['Quality', SIM.fpy.toFixed(1) + '%']] },
  { short: 'AMG-mIoT Cloud', name: 'AMG-mIoT Cloud & ERP/SAP', px: [2330, -970], off: [-6, 17], f: [56, 22, 5], z: 1.2, cloud: true,
    d: 'Secure cloud dashboards for remote offices and factories, integrated with ERP/SAP.',
    b: ['Multi-plant view on any device', 'Two-way ERP/SAP integration', 'Management KPIs anywhere'],
    s: () => [['Plants linked', '3'], ['Sync', 'Live'], ['Users online', f0(24 + Math.sin(T() * 0.3) * 4)]] },
  { short: 'IoT Command Center', name: 'IoT Command Center', a: [58, 33, 4.5], off: [-2, -9], f: [55.5, 33, 4.6], z: 2.9,
    d: 'One control room with six large screens: OEE, ANDON, MES, machine health, SPC and cloud views side by side for managers and visitors.',
    b: ['Single wall for all IoT products', 'Live alerts and drill-down', 'Ideal for reviews and demos'],
    s: () => [['Screens live', '6'], ['Open alerts', SIM.alerts], ['Data refresh', '1 s']] },
  { short: 'AI Auto Ballooning', name: 'AI Auto Ballooning', ai: true, a: [36.3, 26.2, 2.95], off: [8, -13], f: [34.5, 26.0, 2.2], z: 2.7,
    d: 'AI reads the part drawing and numbers every dimension, tolerance and note automatically. The balloon drawing and inspection sheet are ready in minutes, not hours.',
    b: ['Auto-detects dimensions, tolerances and GD&T', 'One-click balloon drawing and inspection sheet', 'Feeds Smart SPC and gauge data'],
    s: () => [['Drawings today', '18'], ['Dimensions read', '412'], ['Need review', '3']] },
  { short: 'AI Camera Scanning', name: 'AI Camera Scanning', ai: true, a: [16, 18, 3.5], off: [-6, -11], f: [16, 18, 2], z: 3.6,
    d: 'AI cameras scan every part on the line, spot defects and missing components, and log the image and result against the part for full traceability.',
    b: ['Defect and missing-part detection', 'Pass / fail on every part', 'Images linked to traceability'],
    s: () => [['Parts scanned', f0(SIM.parts * 0.12)], ['Pass rate', (SIM.fpy - 0.2).toFixed(1) + '%'], ['Rejects', f0(SIM.parts * 0.002)]] },
];
