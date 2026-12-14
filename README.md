# AmiT Product Experience Zone — WebGL rebuild (IMTEX 2027)

Draft for team review. All data is **simulated**. Anything that later connects to real production systems (MES, traceability, machine interfaces) needs normal change control and review.

Reference build and handoff: `reference/`.

## Run
```
npm install          # dev machine only; the built app needs no network
npm run dev          # http://localhost:5173
npm run build        # type-check + bundle to dist/ (no CDN, no web fonts, no external calls)
```
Keys: `T` tour, `D` theme, `Space` pause, `←/→` modules, `Esc` overview, `P` FPS meter, `Q` cycle render quality. Debug handle: `window.__twin`.

## Kiosk app (Windows and macOS): "AmiT Product Experience Zone"
Staff guide: `AmiT-Product-Experience-Zone-SOP.html`. Icon: `scripts\make-icon.ps1` builds `build\icon.ico`, `build\icon.png` and the 1024 px `build\icon-mac.png` from the logo.
```
npm run kiosk            # build + run full-screen kiosk (staff exit: Ctrl+Shift+Q, Cmd+Shift+Q on a Mac)
npm run kiosk:windowed   # same, in a normal window (testing)
npm run dist:win         # Windows PC: release\Windows\AmiT-Product-Experience-Zone-<version>-portable.exe and -win.zip (+ win-unpacked\); scripts\sort-release.cjs sorts release\ into Windows\ and Mac\ (unzipped app: fast start, for the stand PC)
npm run dist:mac         # run ON A MAC: release\Mac\AmiT-Product-Experience-Zone-<version>-mac.dmg and -mac.zip (universal: Intel + Apple silicon)
```
- **macOS zips built on Windows (v0.4.0):** `release\Mac\AmiT-Product-Experience-Zone-<version>-mac-arm64.zip` (Apple silicon) and `-mac-x64.zip` (Intel). Made by `scripts\make-mac-zip.cjs` from the official Electron darwin zips (download from github.com/electron/electron releases, check SHASUMS256): it renames the bundle, sets name/id/version/icon in Info.plist, drops default_app.asar, adds `app.asar` from `release\Windows\win-unpacked`, and copies every other entry raw so symlinks and file modes survive. Usage: `node scripts\make-mac-zip.cjs <electron-darwin.zip> release\Windows\win-unpacked\resources\app.asar build\mac\icon-png build\mac\README-Mac.txt build\mac\First-time-open.command <version> <out.zip>`. On the Mac: unzip, drag to Applications, then run `xattr -cr` and `codesign --force --deep --sign -` on the app once (see build\mac\README-Mac.txt).
- **macOS (alternative):** a .dmg build can only be made on a Mac (copy the project, `npm install`, `npm run dist:mac`). It is not signed or notarised: first start with right-click → Open (or System Settings → Privacy & Security → Open Anyway). Log: `~/Library/Application Support/AmiT Product Experience Zone/kiosk.log`. For a signed build an Apple Developer ID is needed (IT / stand owner decision).
- **Auto tour:** loops forever. The welcome screen starts the tour after 30 s with no touch; after a visitor stops touching for 3 min the tour resumes.
- **Traffic rules (simulation):** AGVs run on two one-way lanes (out / back), stop for anything ahead, take the dock apron and the shared SME aisle one at a time, and never drive into the truck's path; the truck brakes for a vehicle in front of it; people and vehicles give way to each other.
- **Screen check:** `kiosk.log` records the display size, scaling and window size at every start. If the picture looks stretched on a TV, set Windows to the TV's native resolution (3840 × 2160, not 4096 × 2160) and the TV picture size to "Just Scan / Screen Fit / 1:1".
- Serves `dist/` from a private `app://` protocol: no web server, works with no network.
- **Offline lock:** every http/https/ws request is cancelled and logged; strict Content-Security-Policy; no navigation away, no pop-ups, no permission prompts.
- **Auto-restart:** reloads the page if the renderer crashes or hangs (15 s); relaunches the app after 5 crashes in 10 min; the page also reloads itself after 6 h, at the end of a tour loop or on the welcome screen.
- Keeps the display awake; prefers the dedicated GPU.
- Log: `%APPDATA%\AmiT Product Experience Zone\kiosk.log` (start, page loads, renderer errors, anything blocked, restarts).
- Start with Windows (stand PC, by the stand owner): put a shortcut to the portable `.exe` in the user's Startup folder (`Win+R` → `shell:startup`). Set Windows power plan to never sleep and turn off update restarts during show hours.

## Render quality (4K tuning on the stand PC)
`?quality=ultra|high|medium|low` or key `Q` (saved on that PC). Default **high** = pixel ratio up to 1.5, 4096 shadow map refreshed at 30 Hz. `ultra` = ratio 2, shadows every frame. `low` = no shadows. Turn on the meter with `P` (or `?fps=1`): it shows fps, worst frame time, draw calls, triangles and the real render size; it turns red below 50 fps.

## Offline check (done on the dev PC)
- Built bundle scanned: no external URLs (only the XHTML namespace string inside three.js).
- Dev and packaged kiosk app run with **zero** network requests in `kiosk.log`, no CSP violations.
- **Still to do on the stand PC:** disconnect the network (unplug / Wi-Fi off), start the portable `.exe`, run a full tour, check `kiosk.log` shows no blocked requests.

## Structure
- `src/core/` — iso mapping (`iso.ts`, same reference-pixel space as the HTML), camera rig, merged static batches with light/dark vertex colours, labels/screens (canvas textures), ribbons (marching dashed lines), animation registry, theme.
- `src/scene/` — ground & shop floor, perimeter (fence, trees, gates, barriers), buildings (warehouse, office block, IoT Command Center, remote offices/factory, andon), 2D overlay (cloud, ERP, remote links).
- `src/data/` — layout (machines, lanes, routes) and the 15 modules.
- `src/sim/` — simulation data layer (kept separate from rendering).
- `src/ui/` — HTML overlay (header, legend, controls, tiles, KPIs, log, panel, chips, badges, tour).

## Status
- [x] M1 Scaffold, iso ortho camera (fit, smooth zoom/pan/pinch, focus on module), light/dark themes, UI overlay, badges, auto-tour
- [x] M2 Static scene: floor, lanes, aisles, fence, trees, gates, warehouse, office block, command center, remote offices, cloud (plus flows, road arrows, screens)
- [x] M3 Machines (press, die cast, CNC lathe/VMC), conveyor, robots, AI tunnel + cameras, balloon screen, CMM, stack lights, status rings (`src/scene/machines.ts`; state in `src/sim/plant.ts`)
- [x] M4 Actors & simulation: AMR, forklift, truck cycle + barrier opening, walkers, guards, operators, KPIs, event log
- [x] M5 Live tags, remote-site tags, AI product visuals
- [~] M6 Kiosk app (Electron, portable .exe), offline lock, auto-restart, quality presets + FPS meter done. **Open:** measure 60 fps at 4K on the stand GPU server; network-disabled test on the stand PC; code signing; review `npm audit` findings in build tooling (dev-only, not shipped)

Also added: Production ANDON TV stand and glass Shop Floor Office behind the press line; back yard along the north fence (coil & sheet store with gantry crane, RFID die store and die-change cart, compressed-air utilities with energy meters, scrap & recycle bins).

Open: AceMicromatic Group logo / brand guidelines; target display resolution and input (touch vs mouse). App icon: `build/icon.ico` (made from `src/assets/amit-logo.jpg`).
