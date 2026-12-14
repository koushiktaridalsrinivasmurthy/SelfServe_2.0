/*
 * AmiT Product Experience Zone — kiosk shell (Electron).
 *
 *  - Serves the built web app (dist/) from a private app:// protocol: no web server, no internet.
 *  - Offline lock: every http(s)/ws(s) request is cancelled and logged, so nothing can leave the stand PC.
 *  - Kiosk: fullscreen, no menu, no navigation away, no pop-ups, display kept awake.
 *  - Self-healing: reloads the page if the renderer crashes or hangs; relaunches the app on repeated crashes.
 *  - Staff exit: Ctrl+Shift+Q (Cmd+Shift+Q on a Mac). Minimise: Ctrl+Shift+M, or hold the AmiT logo 3 s
 *    for the staff menu (Minimise / Exit). Clicking the taskbar / Dock icon restores the full-screen kiosk.
 *    Testing: `--windowed` runs in a normal window.
 *
 * Log: %APPDATA%/AmiT Product Experience Zone/kiosk.log
 */
const { app, BrowserWindow, protocol, net, session, powerSaveBlocker, screen, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const WINDOWED = process.argv.includes('--windowed');
/*
 * Test options (not used at the stand):
 *   --offline              emulate "network disabled" for the app (Electron network emulation)
 *   --selftest=<seconds>   start the tour, log FPS / tour stop / truck state every 5 s, save screenshots
 *                          every 30 s into --selftest-dir=<folder>, then quit
 */
const argVal = name => { const a = process.argv.find(x => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : null; };
const OFFLINE = process.argv.includes('--offline');
const SELFTEST = Number(argVal('selftest')) || 0;
const SELFTEST_DIR = argVal('selftest-dir');
// --record=<folder> [--record-secs=136] : renders one full tour off-screen at 1920x1080, 30 fps, frame by frame
// (smooth on any GPU), saves frame-00001.jpg … into <folder>, then quits. Encode with ffmpeg afterwards.
const RECORD = argVal('record');
const RECORD_SECS = Number(argVal('record-secs')) || 136;
const DIST = path.join(__dirname, '..', 'dist');
const ORIGIN = 'app://twin';

// GPU: prefer the dedicated GPU, do not fall back to software because of a driver blocklist entry
app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (process.platform === 'win32') app.commandLine.appendSwitch('force_high_performance_gpu');   // macOS picks the GPU itself
// no background throttling: the twin keeps animating even if another window takes focus briefly
app.commandLine.appendSwitch('disable-renderer-backgrounding');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

let logFile = null;
function log(msg) {
  const line = `${new Date().toISOString()}  ${msg}\n`;
  try { if (logFile) fs.appendFileSync(logFile, line); } catch { /* disk full / read-only: keep running */ }
  // only echo to a real console: with no console attached (kiosk / autostart) stdout is a broken pipe
  if (process.stdout.isTTY) { try { process.stdout.write(line); } catch { /* ignore */ } }
}

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
const crashes = [];

function createWindow() {
  win = new BrowserWindow({
    title: 'AmiT Product Experience Zone',
    width: 1920, height: 1080, useContentSize: true, enableLargerThanScreen: !!RECORD,
    kiosk: !WINDOWED && !RECORD, fullscreen: !WINDOWED && !RECORD, autoHideMenuBar: true,
    backgroundColor: '#eef3fa', show: false,
    webPreferences: {
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      devTools: WINDOWED, backgroundThrottling: false, spellcheck: false,
      preload: path.join(__dirname, 'preload.cjs'),
      offscreen: !!RECORD,   // video export renders off-screen: never touches the real display
    },
  });
  win.setMenu(null);
  if (RECORD) win.setContentSize(1920, 1080);   // exact video size, even on a smaller screen
  win.on('page-title-updated', e => e.preventDefault());   // keep the product name in the taskbar / Alt+Tab
  win.once('ready-to-show', () => { if (!RECORD) win.show(); });
  win.loadURL(`${ORIGIN}/index.html`);

  const wc = win.webContents;
  // diagnostics in kiosk.log: page loads and renderer errors
  wc.on('did-finish-load', () => {
    log('page loaded');
    // screen diagnostics: a stretched picture on a TV is almost always a resolution / TV picture-size setting
    try {
      const d = screen.getDisplayMatching(win.getBounds()), b = win.getContentBounds();
      log(`display ${d.size.width}x${d.size.height} @${d.scaleFactor}x (${Math.round(d.size.width * d.scaleFactor)}x${Math.round(d.size.height * d.scaleFactor)} px), window ${b.width}x${b.height}, ${screen.getAllDisplays().length} display(s)`);
    } catch (e) { log(`display info failed: ${e}`); }
    if (SELFTEST) runSelfTest(wc);
    if (RECORD) runRecord(wc);
    // test aid: `--snapshot=<file.png>` saves what the window shows 8 s after load
    const snap = process.argv.find(a => a.startsWith('--snapshot='));
    if (snap) setTimeout(async () => {
      const file = snap.slice('--snapshot='.length);
      try { fs.writeFileSync(file, (await wc.capturePage()).toPNG()); log(`snapshot saved: ${file}`); } catch (e) { log(`snapshot failed: ${e}`); }
    }, 8000);
  });
  wc.on('did-fail-load', (_e, code, desc, url) => log(`page failed to load: ${code} ${desc} ${url}`));
  wc.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') log(`renderer ${e.level}: ${e.message}`); });
  // never leave the app or open new windows
  wc.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); log(`blocked navigation: ${url}`); } });
  wc.setWindowOpenHandler(({ url }) => { log(`blocked window: ${url}`); return { action: 'deny' }; });
  // staff exit shortcut; swallow reload / devtools keys in kiosk mode
  wc.on('before-input-event', (e, input) => {
    const k = input.key.toLowerCase();
    const mod = input.control || input.meta;   // Ctrl on Windows, Cmd on macOS
    if (mod && input.shift && k === 'q') { log('staff exit (Ctrl/Cmd+Shift+Q)'); app.quit(); }
    if (mod && input.shift && k === 'm') { e.preventDefault(); minimizeKiosk('Ctrl/Cmd+Shift+M'); }
    if (!WINDOWED && (k === 'f5' || k === 'f11' || k === 'f12' || (mod && (k === 'r' || k === 'w' || k === 'q' || k === 'h' || k === 'm')))) e.preventDefault();
  });

  // self-healing
  wc.on('render-process-gone', (_e, details) => {
    log(`renderer gone: ${details.reason} (exit ${details.exitCode})`);
    const now = Date.now();
    crashes.push(now);
    while (crashes.length && now - crashes[0] > 10 * 60e3) crashes.shift();
    if (crashes.length >= 5) { log('5 crashes in 10 min: relaunching app'); app.relaunch(); app.exit(0); return; }
    setTimeout(() => { if (win && !win.isDestroyed()) win.loadURL(`${ORIGIN}/index.html`); }, 1500);
  });
  let hangTimer = null;
  win.on('unresponsive', () => {
    log('window unresponsive');
    hangTimer = setTimeout(() => { log('still unresponsive after 15 s: reloading'); wc.forcefullyCrashRenderer(); }, 15e3);
  });
  win.on('responsive', () => { if (hangTimer) { clearTimeout(hangTimer); hangTimer = null; log('window responsive again'); } });
  win.on('closed', () => { win = null; });
  // back from the taskbar / Dock: full-screen kiosk again
  win.on('restore', () => { if (!WINDOWED && !win.isKiosk()) { win.setKiosk(true); log('restored to kiosk'); } });
  if (process.platform === 'darwin') app.on('activate', () => { if (win && win.isMinimized()) win.restore(); });
}

/** Staff minimise: leave kiosk mode first (a kiosk window cannot be minimised), then minimise. */
function minimizeKiosk(how) {
  if (!win || win.isDestroyed()) return;
  log(`staff minimise (${how})`);
  if (WINDOWED || !win.isKiosk()) { win.minimize(); return; }
  if (process.platform === 'darwin') { win.once('leave-full-screen', () => setTimeout(() => win.minimize(), 300)); win.setKiosk(false); }
  else { win.setKiosk(false); win.minimize(); }
}
ipcMain.on('kiosk', (e, cmd) => {
  if (!win || e.sender !== win.webContents) return;   // only our own page
  if (cmd === 'minimize') minimizeKiosk('staff menu');
  else if (cmd === 'quit') { log('staff exit (staff menu)'); app.quit(); }
});

let recordStarted = false;
/** Tour video: start the tour, then step the page 1/30 s at a time and save every painted frame as a JPEG. */
async function runRecord(wc) {
  if (recordStarted) return;
  recordStarted = true;
  fs.mkdirSync(RECORD, { recursive: true });
  const FPS = 30, N = Math.round(RECORD_SECS * FPS);
  const js = code => wc.executeJavaScript(code, true);
  const nextPaint = () => new Promise(res => {
    const t = setTimeout(async () => res(await wc.capturePage()), 3000);   // safety net if no paint arrives
    wc.once('paint', (_e, _dirty, img) => { clearTimeout(t); res(img); });
  });
  log(`RECORD start: ${N} frames (${RECORD_SECS} s @ ${FPS} fps) -> ${RECORD}`);
  await new Promise(r => setTimeout(r, 2500));   // let textures and fonts settle
  await js(`window.__twin.manualStep(true); window.__twin.ui.start(); 'ok'`);
  const t0 = Date.now();
  for (let i = 1; i <= N; i++) {
    await js(`window.__twin.stepFrame(${1 / FPS}); 1`);
    const img = await nextPaint();
    fs.writeFileSync(path.join(RECORD, `frame-${String(i).padStart(5, '0')}.jpg`), img.toJPEG(92));
    if (i % 300 === 0) log(`RECORD ${i}/${N} frames, ${Math.round((Date.now() - t0) / 1000)} s, size ${img.getSize().width}x${img.getSize().height}`);
  }
  log(`RECORD done: ${N} frames in ${Math.round((Date.now() - t0) / 1000)} s`);
  app.quit();
}

let selfTestStarted = false;
function runSelfTest(wc) {
  if (selfTestStarted) return;   // a reload after a crash keeps the original test running
  selfTestStarted = true;
  log(`SELFTEST start: ${SELFTEST} s, offline=${OFFLINE}, screen ${win.getBounds().width}x${win.getBounds().height}`);
  const js = code => wc.executeJavaScript(code, true).catch(e => `ERR ${e.message}`);
  const t0 = Date.now();
  setTimeout(() => js(`window.__twin.ui.start(); dispatchEvent(new KeyboardEvent('keydown', { key: 'p' })); 'started, staff menu ' + (window.kiosk ? 'ready' : 'MISSING')`).then(r => log(`SELFTEST tour: ${r}`)), 2500);
  const sample = setInterval(async () => {
    const s = await js(`(() => { const w = window.__twin, u = w.ui; return JSON.stringify({ stop: u.welcomeOn ? 'welcome' : u.sel < 0 ? 'overview' : 'module ' + (u.sel + 1), truck: w.TR.st, fps: (document.getElementById('fps') || {}).textContent || '' }); })()`);
    log(`SELFTEST t=${Math.round((Date.now() - t0) / 1000)}s ${s}`);
  }, 5000);
  let shot = 0;
  const shots = SELFTEST_DIR ? setInterval(async () => {
    try { fs.writeFileSync(path.join(SELFTEST_DIR, `selftest-${String(++shot).padStart(2, '0')}.png`), (await wc.capturePage()).toPNG()); } catch (e) { log(`SELFTEST snapshot failed: ${e}`); }
  }, 30000) : null;
  setTimeout(() => { clearInterval(sample); if (shots) clearInterval(shots); log('SELFTEST done'); app.quit(); }, SELFTEST * 1000);
}

app.whenReady().then(() => {
  if (OFFLINE) { session.defaultSession.enableNetworkEmulation({ offline: true }); }
  logFile = path.join(app.getPath('userData'), 'kiosk.log');
  log(`start ${app.getName()} ${app.getVersion()}  windowed=${WINDOWED}  offline=${OFFLINE}  dist=${DIST}`);

  // app://twin/<path>  ->  dist/<path>   (path traversal outside dist is refused)
  protocol.handle('app', async req => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(DIST, rel));
    if (!file.startsWith(DIST)) return new Response('Forbidden', { status: 403 });
    const res = await net.fetch(pathToFileURL(file).toString());
    if (!file.endsWith('.html')) return res;
    // strict Content-Security-Policy: only the app's own bundled files, nothing external, no eval
    const headers = new Headers(res.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Content-Security-Policy', [
      "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
      "font-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'",
    ].join('; '));
    return new Response(res.body, { status: res.status, headers });
  });

  // offline lock: cancel anything that would go over the network
  let blocked = 0;
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (details, cb) => {
    blocked++;
    log(`blocked network request #${blocked}: ${details.url}`);
    cb({ cancel: true });
  });
  // no permission prompts (camera, mic, geolocation, notifications ...)
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => {
    if (perm === 'fullscreen') return cb(true);   // the app's own Fullscreen button / Start
    log(`denied permission: ${perm}`); cb(false);
  });

  powerSaveBlocker.start('prevent-display-sleep');
  createWindow();
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
process.on('uncaughtException', err => {
  log(`main process error: ${err && err.stack || err}`);
  // relaunch only if the app had been running a while; an error during start-up would just loop
  if (process.uptime() > 30) { app.relaunch(); app.exit(1); } else { log('error during start-up: not relaunching'); app.exit(1); }
});
