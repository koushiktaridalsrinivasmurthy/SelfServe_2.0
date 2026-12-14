import type { CameraRig } from '../core/camera';
import { PX } from '../core/iso';
import { MACH } from '../sim/plant';
import { clock } from '../sim/state';
import { BELT_N, CONV_V, beltU } from '../scene/machines';

/**
 * Live tags (DOM layer under the module badges; never captures clicks).
 *  - Overview: machines show small status dots only.
 *  - Zoomed in, or a module selected: "Press 4  82%" pills with a leader to the machine,
 *    plus online-status tags on the remote offices / factory.
 *  - AI Camera Scanning: green "OK 98.x%" / red "DEFECT" boxes on parts inside the tunnel
 *    (u 14.3–17.9), shown when close enough to read.
 * All values are simulated.
 */
const STC = ['#2ecc71', '#ffb300', '#ff4b4b'];
const ST_TXT = ['Running', 'Idle', 'Alarm'];

const REMOTE: { name: string; u: number; v: number; z: number }[] = [
  { name: 'Corporate HQ', u: 34.5, v: -15, z: 11.3 },
  { name: 'Branch Office', u: 29, v: -20.2, z: 6.3 },
  { name: 'Sales Office', u: 33, v: -20, z: 4.9 },
  { name: 'Remote Factory', u: 29, v: -10.8, z: 3.0 },
];
const AI_CAM_MODULE = 14, CLOUD_MODULE = 11;

export class LiveTags {
  private root = document.createElement('div');
  private mach: { el: HTMLDivElement; txt: HTMLSpanElement; dot: HTMLElement; lead: HTMLElement; key: string }[] = [];
  private remote: { el: HTMLDivElement; txt: HTMLSpanElement }[] = [];
  private vis: { el: HTMLDivElement; lbl: HTMLSpanElement; key: string }[] = [];
  private textT = 0;

  constructor(private rig: CameraRig) {
    this.root.id = 'tags';
    document.getElementById('badges')!.before(this.root);
    for (let i = 0; i < MACH.length; i++) {
      const el = document.createElement('div');
      el.className = 'mtag';
      el.innerHTML = '<div class="lead"></div><div class="pill"><i></i><span></span></div>';
      this.root.appendChild(el);
      this.mach.push({ el, txt: el.querySelector('span')!, dot: el.querySelector('i')!, lead: el.querySelector('.lead')!, key: '' });
    }
    for (const r of REMOTE) {
      const el = document.createElement('div');
      el.className = 'rtag';
      el.innerHTML = `<div class="pill"><i></i><b>${r.name}</b><span></span></div>`;
      this.root.appendChild(el);
      this.remote.push({ el, txt: el.querySelector('span')! });
    }
    for (let i = 0; i < BELT_N; i++) {
      const el = document.createElement('div');
      el.className = 'vbox';
      el.innerHTML = '<span></span>';
      this.root.appendChild(el);
      this.vis.push({ el, lbl: el.querySelector('span')!, key: '' });
    }
  }

  update(rdt: number, sel: number, tagsOn: boolean) {
    const { rig } = this, k = rig.cam.k, H = rig.H;
    const big = (sel >= 0 && k > rig.fitK * 1.3) || k > rig.fitK * 2.2;
    this.root.classList.toggle('big', big);
    this.root.classList.toggle('off', !tagsOn);
    this.textT -= rdt;
    const refresh = this.textT <= 0;
    if (refresh) this.textT = 1;
    const fs = Math.max(12, H * (big ? 0.013 : 0.0095));
    this.root.style.setProperty('--fs', fs.toFixed(1) + 'px');

    if (tagsOn) {
      // machines: dots in overview, pills when zoomed / selected
      MACH.forEach((m, i) => {
        const t = this.mach[i];
        const [fx, fy] = rig.toScr(m.u, m.v, m.zTop);
        const lift = big ? fs * 2.6 : fs * 0.9;
        const x = fx, y = fy - lift;
        const out = x < -150 || x > rig.W + 150 || y < -60 || y > H + 60;
        t.el.style.display = out ? 'none' : '';
        if (out) return;
        t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        t.lead.style.height = lift + 'px';
        const key = m.st + (big ? 'b' : 's');     // status or mode changed → update now; OEE text once a second
        if (key !== t.key || refresh) {
          t.key = key;
          t.el.style.setProperty('--c', STC[m.st]);
          t.txt.textContent = big ? (m.kind === 'line' ? m.name + ' · LINE ' : m.name + '  ') + Math.round(m.oee) + '%' : '';
          t.el.title = ST_TXT[m.st];
        }
      });
      // remote sites (online status), when zoomed in or the cloud module is open
      const showRemote = big || sel === CLOUD_MODULE;
      REMOTE.forEach((r, i) => {
        const t = this.remote[i];
        t.el.style.display = showRemote ? '' : 'none';
        if (!showRemote) return;
        const [x, y] = rig.toScr(r.u, r.v, r.z);
        t.el.style.transform = `translate(${x.toFixed(1)}px,${(y - fs * 1.2).toFixed(1)}px)`;
        if (refresh) {
          const ms = 18 + Math.round(8 * Math.sin(clock.T * 0.3 + i * 2) + 4 * Math.sin(clock.T * 1.7 + i));
          t.txt.textContent = i === 3 ? `Online · OEE ${Math.round(80 + 5 * Math.sin(clock.T * 0.05))}%` : `Online · ${ms} ms`;
        }
      });
    }

    // AI vision boxes on parts inside the scanning tunnel
    const unit = PX * k;                       // screen px per metre (horizontal)
    const showVis = unit > 30 || sel === AI_CAM_MODULE;
    const T = clock.T;
    for (let i = 0; i < BELT_N; i++) {
      const v = this.vis[i], u = beltU(i, T);
      const inside = showVis && u > 14.3 && u < 17.9;
      v.el.style.display = inside ? '' : 'none';
      if (!inside) continue;
      const lap = Math.floor((T * 1.1 + i * 3.2) / 33), bad = ((lap * 7 + i * 3) % 6) === 0;
      const [x, y] = rig.toScr(u + 0.35, CONV_V + 0.5, 1.3);
      const r = Math.max(22, unit * 0.6);
      v.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      v.el.style.setProperty('--r', r.toFixed(1) + 'px');
      const key = bad ? 'D' : 'O' + i;
      if (key !== v.key) {
        v.key = key;
        v.el.classList.toggle('bad', bad);
        v.lbl.textContent = bad ? 'DEFECT' : 'OK 98.' + (5 + i % 4) + '%';
      }
    }
  }
}
