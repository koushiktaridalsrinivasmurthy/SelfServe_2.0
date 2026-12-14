# Digital Twin Experience Center — Project Handoff (for Claude Code)

> Draft for team review. All data shown in the demo is **simulated**. Anything that later connects to real production systems (MES, traceability, machine interfaces) needs your normal change-control and review. Do not put passwords, API keys or customer drawings into the repo or prompts.

## 1. What this is
A single-screen, self-running **Digital Twin Experience Center** for the **AceMicromatic Group / AmiT** stand at **IMTEX 2027**. It runs on **65"–110" displays** and demonstrates the Industry 4.0 product suite (AMG-mIoT, eSHOPx, MES & Traceability, ANDON, OEE, Maintenance 4.0, Quality 4.0 SPC, Biometric access, and AI products).
- Audience: visitors/customers at an exhibition (walk-up, touch or mouse, plus unattended auto-tour).
- It is an **original 3D-style scene built in code**, based on the layout of the company catalogue image. Do not animate the catalogue image itself.
- Current deliverable: `Digital Twin Experience Center.html` (single self-contained file, ~107 KB, Canvas 2D). It is the **visual and behavioural reference**. Open it first.
- Why we are rebuilding: Canvas 2D repaints ~350 objects on the CPU per frame and stutters on big/4K displays. Plan = move rendering to the GPU (WebGL, e.g. Three.js with an orthographic isometric camera), package as a kiosk desktop app (Electron or Tauri), keep it runnable in a browser too.

## 2. Requirements (everything the user asked for)
**Scene and actors**
1. CNC machines with operators standing in front, working (3D-looking, rendered).
2. AGV/AMR moving raw material to machines; finished goods moving out.
3. Forklifts moving; truck in and out; walking operators; security guards.
4. Factory **premises**: perimeter fence, trees outside, **security at the gates**. **OUT gate on the LEFT (north-west), IN gate on the RIGHT (south-east)**. Barrier arms open for the truck. Pedestrian gate with booth at the west side.
5. Four production lines **widely distributed** (wide length and breadth) with real **aisle gaps** so AGVs/forklifts/walkers can travel between lines. A forklift and an AMR move next to the standalone machines (SME).
6. Lines (top to bottom): **PRESSES, DIE CASTING LINE, ASSEMBLY CONVEYOR (with robots, benches, AI scanning tunnel), MACHINING LINE (VMC), STANDALONE MACHINES (SME)**. Lane names must stay readable (outside the floor's left edge).
7. Realistic shop floor: concrete texture, epoxy lane sheen, yellow safety lines, machine pads, operator mats, zebra crossings at aisles, hazard curb, pallets, fire extinguishers.
8. Office block rebuilt from the catalogue: **Stores** (forklift/racks/work table), **Office: production & maintenance**, **Server room** (yellow duct, SERVER rack, big monitors, ERP/SAP cloud).
9. **Remote offices and factories**: HQ tower, branch office, remote factory, wifi/laptop/phone, dotted links animated to the **AMG-mIoT cloud**; online status tags.
10. **IoT Command Center**: one big room with 6 large TVs (OEE, ANDON, MES, Maintenance health, SPC, Cloud) plus operator consoles.
11. **AI products** (added later): *AI Auto Ballooning* (drawing screen where red numbered balloons appear one by one with a scan line) and *AI Camera Scanning* (overhead cameras over the conveyor; each part gets a green "OK 98.x%" or red "DEFECT" box).

**Manager's concept (adopted)**
12. Perimeter road with IN/OUT gates; flow lines: **blue dashed = raw material inbound, red = finished goods outbound**; legend with AGV/AMR, Forklift, Operator, Truck icons; **Pause/Replay** and **Speed 0.5x/1.0x/1.5x/2.0x**; stat tiles (AGV/AMR active, Forklift active, Operators walking, Trucks In|Out); date/time in the top bar.
13. Flow arrows: **small arrowheads, dotted line kept** (user said big arrow tips look bad).

**UX decisions (from user feedback)**
14. **Showroom (light) theme is the default**; Digital Twin (dark) theme optional. Use full screen (first tap triggers fullscreen; Fullscreen button).
15. **Readability first**: cards over the scene must be near-opaque (translucent cards hurt readability). Event log max 2 entries and hidden when a module panel is open.
16. **Module callouts in overview = small numbered badges only** (no long labels, no long leader lines). Selecting a module (click, or auto-tour) expands the full label and opens the right-side detail panel.
17. **Live tags** (e.g. "Press 4 82%") and remote-site tags appear **only when zoomed in / a module is selected**; in the overview machines show status dots only.
18. Legend lives in the empty top-left corner (compact) and fades out when a module is selected.
19. Bottom-left playback controls and bottom module chips must not overlap or block each other (chips container must not capture clicks).
20. Auto-tour over all modules (overview ~7 s, ~8.5 s per module); user interaction pauses the tour ~25 s. Click/drag/wheel/pinch to look around.
21. Footer states "Simulated demo data for illustration".
22. **Must run fully offline at the stand** (no internet dependency of any kind).
23. Branding: AmiT logo (embedded) top-left. The AceMicromatic Group logo could not be fetched (no website access); ask the user to supply it.

## 3. Modules (15) shown in the tour
Coordinates are world units in the reference build (u,v = ground plane, z = height).
1. **Warehousing & Logistics** (tag: Warehousing & Logistics) — anchor [u,v,z]=[52,2,4.7], camera focus [47,4,0], zoom 2.2
   - Dock-to-line material flow. Trucks, forklifts and AMRs are tracked live from inward gate to the machine.
   - Bullets: Truck in / out and dock status; Pallet and bin tracking; AMR and forklift job status
2. **Visual Factory ANDON** (tag: Visual Factory ANDON) — anchor [u,v,z]=[39.1,7,4.4], camera focus [39,7,2], zoom 2.6
   - Big-screen andon boards that show line status, targets and alerts to every operator and supervisor.
   - Bullets: Colour-coded line status; Target vs actual; Instant call and escalation
3. **MES & Traceability** (tag: MES & Traceability) — anchor [u,v,z]=[48.4,15.6,3.0], camera focus [51,14,1], zoom 2.3
   - Work-order execution with part-level genealogy from raw material to dispatch.
   - Bullets: Barcode / QR scanning; Batch and serial genealogy; Digital work instructions
4. **Enterprise IoT** (tag: Enterprise IoT) — anchor [u,v,z]=[53.5,19.0,1.9], camera focus [54,20,1], zoom 2.3
   - Plant-wide machine connectivity across brands and controllers, feeding one data platform.
   - Bullets: Multi-brand machine connectivity; Edge gateways and secure data; Dashboards for every role
5. **Maintenance 4.0 · Health Monitoring** (tag: Health Monitoring) — anchor [u,v,z]=[18.2,3.2,4.8], camera focus [18,3,1], zoom 2.0
   - Condition monitoring of presses and critical assets: load, vibration, temperature and energy.
   - Bullets: Live health score per asset; Threshold and trend alerts; Predicted maintenance windows
6. **Assembly & Line Monitoring** (tag: Assembly & Line Monitoring) — anchor [u,v,z]=[10,16.6,2.8], camera focus [17,24.8,1], zoom 2.0
   - Cycle-by-cycle view of the assembly line: output, takt, stoppages and bottlenecks.
   - Bullets: Station-wise cycle time; Andon pull and reasons; Hourly output vs plan
7. **Maintenance 4.0 · Machine Maint Pro** (tag: Machine Maint Pro) — anchor [u,v,z]=[25.4,24.4,3.8], camera focus [17,24.8,1], zoom 2.0
   - Preventive and breakdown maintenance with schedules, work orders, spares and history for every machine.
   - Bullets: Auto PM schedules; Breakdown tickets on mobile; MTBF / MTTR analytics
8. **Biometric Access Control** (tag: Biometric Access) — anchor [u,v,z]=[-1.3,23.1,2.5], camera focus [3,22.5,1], zoom 2.4
   - Fingerprint and face-based entry for attendance, restricted areas and secure operator login.
   - Bullets: Contactless entry; Zone-wise access rights; Live headcount and visitors
9. **Quality 4.0 · Smart SPC & Offset Solutions** (tag: Smart SPC & Offset) — anchor [u,v,z]=[35.8,23.2,3.1], camera focus [33,23.3,1], zoom 2.4
   - Gauging data flows straight into SPC charts. Tool offsets can be corrected automatically before parts drift out of tolerance.
   - Bullets: Live X-bar / R and Cpk; Auto offset correction; Digital inspection records
10. **eSHOPx · Digital Factory** (tag: eSHOPx Digital Factory) — anchor [u,v,z]=[16,31.4,3.9], camera focus [16,31.5,1], zoom 2.0
   - Operator screens at the machine: job cards, drawings, OEE capture and downtime reasons.
   - Bullets: Paperless job cards; One-touch downtime reasons; Operator-wise productivity
11. **Real Time OEE & Production Analytics** (tag: Real-Time OEE) — anchor [u,v,z]=[51.3,24,2.9], camera focus [52,23.5,1], zoom 2.2
   - Plant, line and machine OEE with availability, performance and quality losses, updated in real time.
   - Bullets: OEE by machine and shift; Loss tree and Pareto; Shift and daily reports
12. **AMG-mIoT Cloud & ERP/SAP** (tag: AMG-mIoT Cloud) — anchored on the cloud graphic (top-right), camera focus [56,22,5], zoom 1.2
   - Secure cloud dashboards for remote offices and factories, integrated with ERP/SAP.
   - Bullets: Multi-plant view on any device; Two-way ERP/SAP integration; Management KPIs anywhere
13. **IoT Command Center** (tag: IoT Command Center) — anchor [u,v,z]=[58,33,4.5], camera focus [55.5,33,4.6], zoom 2.9
   - One control room with six large screens: OEE, ANDON, MES, machine health, SPC and cloud views side by side for managers and visitors.
   - Bullets: Single wall for all IoT products; Live alerts and drill-down; Ideal for reviews and demos
14. **AI Auto Ballooning** (tag: AI Auto Ballooning) — anchor [u,v,z]=[36.3,26.2,2.95], camera focus [34.5,26.0,2.2], zoom 2.7
   - AI reads the part drawing and numbers every dimension, tolerance and note automatically. The balloon drawing and inspection sheet are ready in minutes, not hours.
   - Bullets: Auto-detects dimensions, tolerances and GD&T; One-click balloon drawing and inspection sheet; Feeds Smart SPC and gauge data
15. **AI Camera Scanning** (tag: AI Camera Scanning) — anchor [u,v,z]=[16,18,3.5], camera focus [16,18,2], zoom 2.5
   - AI cameras scan every part on the line, spot defects and missing components, and log the image and result against the part for full traceability.
   - Bullets: Defect and missing-part detection; Pass / fail on every part; Images linked to traceability

Each module panel also shows 3 small stat tiles driven by the simulation (e.g. OEE, parts, alerts).

## 4. Scene layout (reference build, world units; 1 unit ≈ 1 m-ish)
Projection used in the HTML: `screen = [(u+v)*26, (v-u)*13 - z*24]` (isometric). In 3D, use u→x, v→z (or similar), z→y.
- **Factory floor slab**: u 0–38, v 0–36. West edge is u=0. A cross walkway at u≈0–1.7; entry walkway to the west gate at v≈23.4.
- **Lanes (machine origin v)**: Presses v=3.2 (6 machines at u = 4.8,10.6,16.4,22.2,28,33.8; first 3 green, rest teal); Die casting v=10.6 (5 at u = 5.5,12.5,19.5,26.5,33.5); Assembly conveyor v≈18 (conveyor u 3–35, robots, benches, AI scanning tunnel at u≈14, camera arch); Machining VMC v=24.4 (5 at u = 5,11.5,18,24.5,31); SME v=31.4 (4 at u = 5,13,21,29; alternating lathe/VMC).
- **Aisles (v centres)**: 8.85, 15.2, 22.2, 29.5 (±0.85 wide) used by AMRs, forklifts and walkers; vertical aisle at u≈36.2.
- **Perimeter fence**: north v=-7 (u -14→61.5, gap for OUT gate u 38.4–46.1), east u=61.5, south v=40.5 (gap for IN gate), south-west run v=38.5, west u=-14 with a pedestrian-gate gap at v 22.2–25.2.
- **Road/gates**: vertical road at u≈43 (v -31→46). OUT gate booth ≈(45.9,-8), barrier at v≈-6.6; IN gate booth ≈(36.4,39.2), barrier at v≈40.1. Red arrows on OUT side, green on IN side.
- **Truck**: enters from the south-east (IN) at v=46, parks at the warehouse dock (v≈-1.5) for ~28 s (forklift loads/unloads), exits north-west (OUT). Cycle ≈ 58 s.
- **AMR lane** at u≈40.4 with raw-material dock stops (v 8.4/9.6/10.8); finished-goods AMR picks from the conveyor end (35.4,18) and drops at (44.9,7.6) pallet pile.
- **Buildings**: warehouse (u≈45–60, v≈-6–5), Stores | Office | Server room block (u≈47–58, v≈8–25), IoT Command Center (u≈47–58, v≈28–38), remote offices/HQ/factory in the park (u≈27–37, v≈-22–-10), AMG-mIoT cloud graphic top-right in screen space.
- Machines and exact sizes: see functions `drawPress`, `drawDC`, `drawCNC`, `robot`, `convSlice`, `tower` in the HTML (source parts are readable in the file).

## 5. Simulation behaviour (port as-is)
- Movers follow waypoint lists with wait times, actions (pick/drop cargo) and conditions (hold until truck docked / finished-goods ready). Kinds: AMR (cyan underglow), forklift, walker.
- Machine states: running / idle / alarm with stack light (green/amber/red), OEE per machine drifting 58–96%.
- KPI tiles update ~1 Hz: OEE, parts today, running x/y, AMR trips, yield. Event log lines (e.g. "AMR-02 delivered billets to Die Cast 4").
- Time: sim time scaled by Speed; Pause stops sim; Replay resets all movers/counters; camera/tour use real time.

## 6. Lessons learned (important for the rebuild)
- Canvas 2D painter's algorithm + hundreds of shapes ≈ ~18 fps in software rendering, janky on 4K. Sprite-caching helped but still CPU-bound. **Use WebGL/GPU instancing.**
- Keep the quality high: avoid low-res render scaling (it looked blurry; user noticed immediately). Zoomed-in views must be sharp (module close-ups reach ~2–3x).
- Avoid heavy CSS (backdrop-filter blur over an animating canvas).
- Many tuning passes were needed to stop labels overlapping; badges + on-demand labels solved it.
- Pace the render loop evenly (target 30–60 fps); never let slow frames slow the simulation speed (use real dt, clamp ~0.1 s).
- Test at 1920x1080 and 3840x2160, light and dark, plus several zoomed module views.

## 7. Recommended build plan
**Stack**: Three.js (or PixiJS) + TypeScript + Vite; orthographic isometric camera; instanced meshes for repeated items (conveyor slices, trees, fence panels, pallets, people); simple lighting + baked soft shadows; HTML/CSS overlay for UI (header, tiles, legend, panel, chips) and 3D-projected HTML or sprite badges for callouts. Package with **Electron** or **Tauri** in kiosk/fullscreen mode; also deployable as a static web page.
**Milestones**
1. Project scaffold, camera (fit-to-screen, smooth zoom/pan/pinch, focus-on-module), light/dark themes, UI overlay ported from the HTML (reuse CSS).
2. Static scene: floor, lanes, aisles, fence, trees, gates, warehouse, office block, command center, remote offices, cloud.
3. Machines (press, die cast, CNC lathe/VMC), conveyor, robots, AI tunnel, balloon screen — as low-poly meshes (later swap in glTF if CAD/3D models are available).
4. Actors and simulation: AMR, forklift, truck cycle, walkers, guards, barrier logic, flows, KPIs, event log, Pause/Replay/Speed.
5. Modules, tour, tags, badges, panel; AI product visuals.
6. Performance pass at 4K; kiosk packaging; auto-restart; offline operation.
**Acceptance checks**: 60 fps at 4K on a mid-range dedicated GPU; all requirements in section 2; no overlapping labels in overview or any module view; light and dark OK; **runs fully offline (verified with the network disabled)**.

## 8. Open questions for the user
- ~~Does it need to run fully offline at the stand?~~ **Answered: YES, it must run fully offline.** Bundle all fonts, libraries, textures and models locally (no CDN, no web fonts, no external API calls). Package as a desktop kiosk app (Electron or Tauri) with all assets inside; test with the network disabled.
- ~~Simulated data only, or live data?~~ **Answered: SIMULATED only** for IMTEX. Keep the simulation engine separate from the renderer (a small data layer) so a real data feed could be added later through the normal review/change-control.
- ~~Real CAD/3D models?~~ **Answered: none available.** Build the machines as original low-poly models from the reference build (boxes, cylinders, simple details). Keep model code modular so glTF models can be swapped in later if they are provided. Do not copy customer or supplier drawings.
- Please supply the AceMicromatic Group logo and any brand guidelines.
- Target display resolution/aspect ratio and input (touch vs mouse).

## 9. Files to give Claude Code
- `Digital Twin Experience Center.html` — working reference (open in Chrome; read the source for coordinates, colors, simulation logic).
- This handoff document.
- AmiT logo (embedded as base64 in the HTML) and, when available, the AceMicromatic Group logo.
- The original catalogue image and the manager's two concept images (user has these).
