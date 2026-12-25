# dwijjoshi14.github.io

Personal portfolio of Dwij Joshi — mechatronics engineering at Toronto Metropolitan University.

Hand-written HTML, CSS and JavaScript. No frameworks. Live at https://dwijjoshi14.github.io

## What is on the page

- **Hero** — a stylized operator avatar, short intro, links to both résumés and a four-number strip.
- **Now strip** — current focus: TANDEM-SIM, MCU webmaster, Parallax Research Group, learning C++ and embedded systems, robotics teaching with Scratch and Dash, Summer 2027 internship search.
- **01 Work** — sixteen builds in a filterable grid (all, hardware, firmware, control, CAD, web, leadership, tools, AI). Every card opens a full story: problem, what I built, numbered results, stack, links and its own live interactive demo.
- **02 Operator** — personality, quick honest facts and toolkit.
- **03 Track record** — eleven roles and four awards.
- **04 Contact** — email, GitHub, LinkedIn, tmutron.ca, parallaxresearchgroup.ca, both résumés and a small rule-based answers console (not an AI).

## The sixteen builds

TANDEM-SIM, BLDC Drive, PLC/CAN Motor Rig, FPGA UART/SPI Bridge, RTOS Task Scheduler, Haptic Joint (CAD/FEA/GD&T), Tandem Control Model, Predictive Maintenance ML, IMU-Based Robotic Arm, DC Circuit Analyzer, Parallax Research, ClearShift, Sentinel, Clause Check, Heat Management System and Smart Parking Assistant.

Each story has a live demo drawn in canvas 2D or SVG. Demos are labelled as sketches; numbers come from the projects and are cited where they appear. The DC Circuit Analyzer demo solves the bridge with modified nodal analysis in the browser.

## Piece two: six interactive viewers

TANDEM-SIM, BLDC Drive, PLC/CAN Motor Rig, Haptic Joint, IMU-Based Robotic Arm and Heat Management System each open with an interactive viewer in place of the old 2D sketch, plus a compact version of the same viewer on the work card.

- `viewers.js` is one lazy-loaded ES module shared by all six viewers. `app.js` imports it through `import("./viewers.js")` when a viewer first scrolls into view.
- Three.js is loaded from jsDelivr through the import map in `index.html` (`three` and `three/addons/`), and is imported only when a 3D viewer mounts. The 2D viewers still work if the CDN is blocked.
- Each canvas starts only while it is on screen (IntersectionObserver) and stops when it leaves. Compact card viewers pause while a story is open.
- Every viewer has a text fallback that shows before the module loads and if it fails, and a reduced-motion path that shows a still frame with the readout values written out.
- Every viewer carries an honest note on what it runs on: a documented model built from repo constants, or, for the Haptic Joint, code geometry built from the repo's measured part dimensions. No viewer claims measured hardware results that the repo does not contain.
- 3D viewers read `assets/models/index.json` and load a GLB from `assets/models/` when one is listed there. See `assets/models/README.md`.

## Piece three: scenario skin

Look and feel only. All content, the sixteen builds, six viewers and the structure stay the same.

- `piece3.css` loads after `style.css` and overrides it. Dark instrument panel base (`--night`), warm paper kept for reading panels (cards, story sheet, caption blocks), deeper red plus cool blue, halftone dots, ink outlines, hard print shadows and panel wipes.
- Blue system windows (`.sys-win`) sit in each section with real facts only: SC 00 Prologue (hero strip), SC 01 Work, SC 02 Operator, SC 03 Track Record, SC 04 Contact. Each has a brief, status rows and the "Constellations are watching" watch line. Scenario badges (`.sec-num`, "SC 00" to "SC 04") number the sections. A `sys-strip` in every story shows its record number, kicker and `SCENARIO FILE · OPEN`.
- `piece3.js` holds the behaviour: pointer-reactive constellation backdrop (`#bgField`), the holographic wireframe figure in the hero operator card (`#holoCanvas`), the robot guide, the story strip and hero scroll/pointer parallax. Everything stops or draws a still frame under `prefers-reduced-motion`.
- Hologram: an abstract wireframe figure built from code geometry, turning slowly and tilting toward the pointer. Small print under it says so. Swap point: set the top-level `holo` key in `assets/models/index.json` to a file under `assets/`; see `assets/models/README.md`.
- Robot guide: small companion at the bottom right, points at the active scenario and shows short tips in a speech bubble. It hides when it would cover a heading, button or card title, skips the story overlay, can be dismissed (remembered for the session) and is switched back on with the footer button. Under reduced motion the bubble opens only on click.

## Files

- `index.html` — page shell, avatar SVG, hero art, robot guide, sections, story overlay
- `style.css` — base design tokens and styles
- `piece3.css` — piece-three skin: dark panel, paper cards, system windows, hologram frame, guide, responsive and reduced-motion rules
- `piece3.js` — backdrop field, hologram, robot guide, story strip, hero parallax
- `app.js` — project data, canvas demos, viewer wiring (`VIEWERS`), story router, timeline, console
- `viewers.js` — one lazy-loaded module with the six viewer factories and the mount manager
- `assets/models/` — `index.json` manifest (3D viewer GLBs plus the `holo` swap key) and swap-in folder
- Images — `tandem-sim-pair.png`, `tandem-control-step.svg`, `predictive-maintenance.png`, `screenshot.png`, `bldc-drive.png`, `plc-can-motor-rig.png`, `dc-circuit-analyzer.png`, `haptic-joint.png`, `parallax-research.jpg`, `fpga-uart-spi.svg`, `rtos-thermal-response.png`
- Resumes — `Dwij_Joshi_Resume_Technical.pdf`, `Dwij_Joshi_Resume_General.pdf`

Open to a Summer 2027 internship, May to August 2027 — embedded systems, controls or test automation.
