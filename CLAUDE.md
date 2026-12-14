# AmiT Product Experience Zone

An interactive 3D smart-factory showcase for IMTEX 2027 that shows the 15 AmiT products working together. It is built with Three.js, TypeScript and Vite, and packaged as an Electron kiosk app for Windows and Mac. README.md has the full details; the SOP (AmiT-Product-Experience-Zone-SOP.html) is the user guide.

## Rules
- **Offline only.** No CDNs, web fonts or external calls. The app must run with no network.
- **Simulated data only.** Never add real customer, production, pricing or traceability data, customer drawings, passwords, keys or tokens.
- Visible text says "AmiT Product Experience Zone". Do not use "Digital Twin" in the UI.
- Builds, videos and `node_modules` are not in Git (see .gitignore). Share packaged files via Teams/SharePoint.

## Commands
- `npm install`: first time after cloning (Node 24).
- `npm run dev`: live preview in the browser at http://localhost:5173.
- `npm run build`: type-check and bundle to `dist/`. This must pass before every commit.
- `npm run kiosk:windowed`: run the Electron app in a window.
- `npm run dist:win`: build the Windows exe and zip; scripts/sort-release.cjs moves them into release\Windows.
- Mac zips: build them on Windows with `scripts/make-mac-zip.cjs` (usage in README).
- Icons: `scripts/make-icon.ps1`. Tour video narration: `scripts/make-narration.ps1` with build/video/narration.txt.

## Where things are
- src/data/modules.ts: the 15 modules (names, text, numbers, camera positions).
- src/data/layout.ts: factory layout and AGV lanes.
- src/scene/: buildings, machines, people, props, the 2D overlay (cloud, dashboard, Wi-Fi).
- src/sim/: vehicle and truck traffic (no overlaps; AGVs stop for each other and the truck).
- src/ui/: header, tour, buttons, staff menu (3 s press on the logo).
- electron/: kiosk shell (offline lock, self-test, --record for the tour video).

## Team workflow (two people share this repo)
- Before starting work: `git pull` to get the latest.
- Work on a branch named after the task (e.g. `square-layout`). Commit small, clear steps.
- Before pushing: `npm run build` must pass, then push and open a pull request into `main`. The other person reviews it before merging.
- Agree who changes which files, to avoid both editing the same file at once.
- Bump `version` in package.json only when making a release build.
