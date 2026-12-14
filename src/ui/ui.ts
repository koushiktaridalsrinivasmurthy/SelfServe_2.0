import logoUrl from '../assets/amit-logo.jpg';
import { MODULES } from '../data/modules';
import { SIM, clock, f0, resetSim } from '../sim/state';
import { theme } from '../core/theme';
import type { CameraRig } from '../core/camera';
import { ACT, cueTruck } from '../sim/sim';
import { LiveTags } from './tags';

/**
 * HTML overlay UI (ported from the reference): header, legend, playback controls, stat tiles,
 * KPIs, event log, module panel, chips, numbered module badges, auto-tour.
 */
const $ = (id: string) => document.getElementById(id)!;
/** Staff actions exposed by the app's preload (absent in a plain browser). */
const kiosk = (window as unknown as { kiosk?: { minimize(): void; quit(): void } }).kiosk;

export function buildUI(app: HTMLElement) {
  app.innerHTML = `
<canvas id="gl"></canvas>
<div id="badges"></div>
<header class="hdr">
  <div class="brand"><img class="logo" src="${logoUrl}" alt="AmiT"><div><div class="eyebrow">AceMicromatic Group &nbsp;·&nbsp; Industry 4.0 &nbsp;·&nbsp; IMTEX 2027</div><h1>AmiT Product Experience Zone</h1></div></div>
  <div class="ctl">
    <button class="btn on" id="bTour">Auto Tour: ON</button>
    <button class="btn" id="bTheme">Dark Mode</button>
    <button class="btn on" id="bTags">Live Tags</button>
    <button class="btn" id="bHome">Home</button>
    <div id="clock"></div>
  </div>
</header>
<aside id="legend"><b>Live Material Flow</b>
<div class="lg"><span class="ar"></span>Raw Material Flow (Inbound)</div>
<div class="lg"><span class="ar r"></span>Finished Goods Flow (Outbound)</div>
<div class="ic"><span><i style="background:#ffb400;box-shadow:0 0 .5rem #35e0ff"></i>AGV / AMR</span><span><i style="background:#f2a900"></i>Forklift</span><span><i style="background:#2f7fd0;width:.9rem;border-radius:50%"></i>Operator</span><span><i style="background:linear-gradient(90deg,#f3f5f8 70%,#8a1f2e 70%)"></i>Truck</span></div></aside>
<div id="ctrl"><button id="bPause">Pause</button><button id="bReplay">Replay</button><span>Speed</span><button data-s="0.5">0.5×</button><button data-s="1" class="on">1.0×</button><button data-s="1.5">1.5×</button><button data-s="2">2.0×</button></div>
<aside id="tiles"><div class="tile"><span>AGV / AMR</span><b id="t0">-</b></div><div class="tile"><span>Forklift</span><b id="t1">-</b></div><div class="tile"><span>Operators</span><b id="t2">-</b></div><div class="tile"><span>Trucks</span><b id="t3">-</b></div></aside>
<aside id="kpis"></aside>
<section id="log"></section>
<aside id="panel"></aside>
<nav id="chips"></nav>
<section id="welcome" class="show">
  <div class="wcard">
    <img class="wlogo" src="${logoUrl}" alt="AmiT">
    <div class="weye">AceMicromatic Group &nbsp;·&nbsp; IMTEX 2027</div>
    <h1>Welcome to the<br><span>AmiT Experience Zone</span></h1>
    <p>Experience the AmiT range of products working together in a live 3D model of a connected smart factory.</p>
    <div class="wtags"><span>Smart Manufacturing</span><span>IoT &amp; MES</span><span>AI Quality</span><span>Cloud &amp; ERP</span></div>
    <button id="bStart"><b>Start the Tour</b><i>&#9654;</i></button>
    <div class="whint">Touch anywhere to begin</div>
  </div>
  <div class="wfoot">Simulated demo data for illustration</div>
</section>
<section id="staff"><div class="scard"><b>Staff menu</b><span>AmiT Product Experience Zone</span>
  <button id="sMin">Minimise</button><button id="sExit">Exit app</button><button id="sCancel" class="ghost">Cancel</button></div></section>
<div id="foot">Simulated demo data for illustration &nbsp;·&nbsp; Click or touch any numbered module, or drag to look around &nbsp;·&nbsp; T tour · D theme</div>`;
  return $('gl') as HTMLCanvasElement;
}

export class UI {
  sel = -1;
  tourOn = true;
  tagsOn = true;
  private tourI = -1;
  private tourT = 0;
  userHold = 0;
  private idleT = 0;
  private kT = 0;
  private badges: HTMLDivElement[] = [];
  /** Welcome screen showing; the tour waits until the visitor presses Start. */
  welcomeOn = true;
  private quietT = 0;
  private welcomeT = 0;
  /** Auto Tour off and nobody touching for this long (s): switch Auto Tour back on. */
  static RESUME_IDLE = 180;
  /** Welcome screen showing with nobody touching for this long (s): start the tour by itself. */
  static WELCOME_AUTOSTART = 30;

  private tags: LiveTags;

  constructor(private rig: CameraRig) {
    this.tags = new LiveTags(rig);
    const chips = $('chips');
    MODULES.forEach((m, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (m.ai ? ' ai' : '');
      b.innerHTML = `<i>${i + 1}</i><span>${m.short}</span>`;
      b.title = m.short;
      b.onclick = () => { this.userHold = 25; this.select(this.sel === i ? -1 : i); };
      chips.appendChild(b);

      const bd = document.createElement('div');
      bd.className = 'badge' + (m.ai ? ' ai' : '');
      bd.innerHTML = `<div class="lead"></div><div class="dot">${i + 1}</div><div class="pill"><i>${i + 1}</i>${m.short}</div>`;
      const click = () => { this.userHold = 25; this.select(this.sel === i ? -1 : i); };
      (bd.querySelector('.dot') as HTMLElement).onclick = click;
      (bd.querySelector('.pill') as HTMLElement).onclick = click;
      $('badges').appendChild(bd);
      this.badges.push(bd);
    });
    $('kpis').innerHTML = [['OEE', 'k0'], ['Parts today', 'k1'], ['Running', 'k2'], ['AMR trips', 'k3'], ['Yield', 'k4']]
      .map(k => `<div class="kpi"><span>${k[0]}</span><b id="${k[1]}">-</b></div>`).join('');

    $('bTour').onclick = () => this.setTour(!this.tourOn);
    $('bTheme').onclick = () => theme.toggle();
    theme.on(t => { $('bTheme').textContent = t === 'dark' ? 'Light Mode' : 'Dark Mode'; });
    $('bTags').onclick = () => { this.tagsOn = !this.tagsOn; $('bTags').classList.toggle('on', this.tagsOn); };
    $('bHome').onclick = () => this.showWelcome();
    $('welcome').onclick = () => this.start();
    $('bPause').onclick = () => { clock.paused = !clock.paused; $('bPause').textContent = clock.paused ? 'Resume' : 'Pause'; };
    $('bReplay').onclick = () => { resetSim(); $('log').innerHTML = ''; $('bPause').textContent = 'Pause'; };
    document.querySelectorAll<HTMLButtonElement>('#ctrl [data-s]').forEach(b => b.onclick = () => {
      clock.speed = +b.dataset.s!;
      document.querySelectorAll('#ctrl [data-s]').forEach(x => x.classList.toggle('on', x === b));
    });
    addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      this.quietT = 0; this.welcomeT = 0;
      if (this.welcomeOn) { if (k === 'enter' || k === ' ') { e.preventDefault(); this.start(); } return; }
      if (k === 't') this.setTour(!this.tourOn);
      else if (k === 'd') theme.toggle();
      else if (k === 'escape') this.select(-1);
      else if (k === ' ') { e.preventDefault(); $('bPause').click(); }
      else if (k === 'arrowright') { this.userHold = 25; this.select((this.sel + 1) % MODULES.length); }
      else if (k === 'arrowleft') { this.userHold = 25; this.select((this.sel + MODULES.length - 1) % MODULES.length); }
    });
    // hidden staff menu: hold the AmiT logo (header or welcome screen) for 3 s
    document.querySelectorAll<HTMLElement>('.logo, .wlogo').forEach(el => {
      let timer = 0, opened = false;
      const stop = () => { clearTimeout(timer); el.classList.remove('holding'); };
      el.addEventListener('pointerdown', () => { opened = false; el.classList.add('holding'); timer = window.setTimeout(() => { opened = true; stop(); this.staffMenu(true); }, 3000); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, stop);
      el.addEventListener('click', e => { if (opened) e.stopPropagation(); });   // don't also start the tour
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.draggable = false;
    });
    $('staff').onclick = e => { e.stopPropagation(); if (e.target === $('staff')) this.staffMenu(false); };
    $('sCancel').onclick = () => this.staffMenu(false);
    $('sMin').onclick = () => { this.staffMenu(false); kiosk?.minimize(); };
    $('sExit').onclick = () => { this.staffMenu(false); kiosk?.quit(); };
    if (!kiosk) { $('sMin').hidden = true; $('sExit').hidden = true; }
    addEventListener('pointermove', () => this.wake());
    addEventListener('pointerdown', () => { this.wake(); this.quietT = 0; this.welcomeT = 0; });
  }

  /** Visitor pressed Start (or the welcome screen timed out): hide it and run the tour from the overview. */
  start() {
    if (!this.welcomeOn) return;
    this.welcomeOn = false; this.quietT = 0;
    $('welcome').classList.remove('show');
    document.body.classList.remove('welcome');
    this.userHold = 0; this.tourI = -1;
    this.setTour(true);
    // overview runs 7 s, then Warehousing: the truck reaches the IN gate near the end of the overview
    // and drives up to the dock while the Warehousing stop is on screen
    cueTruck(4);
  }

  /** Back to the welcome screen (Home button). It starts the tour again by itself after WELCOME_AUTOSTART s. */
  showWelcome() {
    this.welcomeOn = true; this.welcomeT = 0;
    this.select(-1);
    $('welcome').classList.add('show');
    document.body.classList.add('welcome');
  }

  private staffT = 0;
  /** Staff menu (Minimise / Exit); closes itself after 10 s. */
  staffMenu(on: boolean) {
    $('staff').classList.toggle('show', on);
    clearTimeout(this.staffT);
    if (on) this.staffT = window.setTimeout(() => this.staffMenu(false), 10e3);
  }

  private wake() { this.idleT = 0; document.body.classList.remove('idle'); }

  setTour(on: boolean) {
    this.tourOn = on; this.tourT = 0;
    $('bTour').classList.toggle('on', on);
    $('bTour').textContent = 'Auto Tour: ' + (on ? 'ON' : 'OFF');
  }

  /** User touched the scene (drag / zoom): pause the tour for ~25 s. */
  interacted() { this.userHold = 25; }

  /** Tap on empty scene: close the open module. (The Windows / Mac app is already fullscreen.) */
  tap() {
    this.userHold = 25;
    if (this.sel >= 0) this.select(-1);
  }

  select(i: number) {
    this.sel = i;
    this.rig.panelOpen = i >= 0;
    document.body.classList.toggle('sel', i >= 0);
    [...$('chips').children].forEach((c, j) => c.classList.toggle('on', j === i));
    const panel = $('panel');
    if (i < 0) { panel.classList.remove('show'); this.rig.overview(); return; }
    const m = MODULES[i];
    panel.innerHTML = `<span class="n${m.ai ? ' ai' : ''}">${m.ai ? 'AI product · ' : ''}Module ${i + 1} of ${MODULES.length}</span><h2>${m.name}</h2><p>${m.d}</p><ul>${m.b.map(x => `<li>${x}</li>`).join('')}</ul><div class="st" id="pst"></div>`;
    panel.classList.add('show');
    this.panelStats();
    // tell the camera how much of the screen the panel covers (panel width + right margin + a gap)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    this.rig.panelPx = panel.offsetWidth + rem * 2.2 + rem * 1.5;
    if (m.cloud) this.rig.focusCloud(); else this.rig.focusOn(m.f[0], m.f[1], m.f[2], m.z);
  }

  private panelStats() {
    if (this.sel < 0) return;
    $('pst').innerHTML = MODULES[this.sel].s().map(x => `<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('');
  }

  logEvent(txt: string) {
    const log = $('log'), d = document.createElement('div');
    d.textContent = txt; log.appendChild(d);
    while (log.children.length > 2) log.removeChild(log.firstChild!);
  }

  /** Per frame (real time). */
  update(rdt: number, dragging: boolean) {
    if (this.userHold > 0) this.userHold -= rdt;
    if (this.welcomeOn) {
      this.welcomeT += rdt;
      if (this.welcomeT > UI.WELCOME_AUTOSTART) this.start();
    } else if (!this.tourOn) {
      // staff or a visitor switched Auto Tour off and walked away: resume the tour (never park on the welcome screen)
      this.quietT += rdt;
      if (this.quietT > UI.RESUME_IDLE) { this.quietT = 0; this.userHold = 0; this.setTour(true); }
    } else this.quietT = 0;
    if (this.tourOn && !this.welcomeOn && this.userHold <= 0 && !dragging) {
      this.tourT -= rdt;
      if (this.tourT <= 0) {
        this.tourI++;
        if (this.tourI > MODULES.length) {
          this.tourI = 0;   // loop: back to the overview and round again, forever
          // kiosk hygiene: after 6 h, reload at the start of a loop (quietly, during the overview)
          if (performance.now() > 6 * 3600e3) { location.reload(); return; }
        }
        if (this.tourI === 0) { this.select(-1); this.tourT = 7; } else { this.select(this.tourI - 1); this.tourT = 8.5; }
      }
    }
    this.idleT += rdt;
    if (this.idleT > 4) document.body.classList.add('idle');
    this.kT -= rdt;
    if (this.kT <= 0) { this.kT = 1; this.kpis(); }
    this.placeBadges();
    if (!this.welcomeOn) this.tags.update(rdt, this.sel, this.tagsOn);
  }

  private kpis() {
    $('k0').textContent = SIM.oee.toFixed(1) + '%';
    $('k1').textContent = f0(SIM.parts);
    $('k2').textContent = SIM.run + ' / ' + SIM.tot;
    $('k3').textContent = f0(SIM.trips + 118);
    $('k4').textContent = SIM.fpy.toFixed(1) + '%';
    $('t0').textContent = ACT.filter(m => m.kind === 'amr').length + ' Active';
    $('t1').textContent = ACT.filter(m => m.kind === 'fork').length + ' Active';
    $('t2').textContent = ACT.filter(m => m.kind === 'walk' && m.moving).length + ' Walking';
    $('t3').textContent = `In: ${SIM.tin} | Out: ${SIM.tout}`;
    this.panelStats();
    const d = new Date();
    $('clock').textContent = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + '\n' + d.toLocaleTimeString('en-GB');
  }

  /** Project module anchors to the screen; overview = numbered dots, selected = label pill + leader. */
  private placeBadges() {
    const s = this.rig.H * 0.01;
    $('badges').style.setProperty('--s', s.toFixed(2) + 'px');
    MODULES.forEach((m, i) => {
      const [x, y] = m.px ? this.rig.refToScr(m.px[0], m.px[1]) : this.rig.toScr(m.a![0], m.a![1], m.a![2]);
      const el = this.badges[i], on = this.sel === i;
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      el.classList.toggle('on', on);
      el.classList.toggle('dim', this.sel >= 0 && !on);
      if (on) {
        const bx = m.off[0] * s, by = m.off[1] * s;
        const lead = el.querySelector('.lead') as HTMLElement, pill = el.querySelector('.pill') as HTMLElement;
        lead.style.width = Math.hypot(bx, by) + 'px';
        lead.style.transform = `rotate(${Math.atan2(by, bx)}rad)`;
        pill.style.left = bx + 'px'; pill.style.top = by + 'px';
      }
    });
  }
}
