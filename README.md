# dwijjoshi14.github.io

Personal portfolio of Dwij Joshi, mechatronics engineering at Toronto Metropolitan University.

Handwritten HTML, CSS and JavaScript. No frameworks. Live at https://dwijjoshi14.github.io

## What is on the page

- **Hero** — hologram operator card (`assets/holo-hero.jpg` with overlay effects), short intro, links to both résumés and a four-number strip.
- **Now strip** — current focus: TANDEM-SIM, Summer 2027 internship search, MCU webmaster.
- **01 Work** — the Star Stream showcase plus a calmer grouped deck: featured builds first, then all 18 builds filterable by Embedded & Control, CAD & Hardware, and Software & AI. Each build opens a story with its CAD model and live simulation side by side.
- **02 Operator** — personality, quick facts and toolkit.
- **03 Track record** — eleven roles and three awards.
- **04 Contact** — email, GitHub, LinkedIn, tmutron.ca, parallaxresearchgroup.ca, both résumés and a small rules console.

## Project Lab, CAD and method lines

Every story opens with a **Project Lab** panel: an orbitable CadQuery parametric CAD assembly next to a live browser simulation with controls and real numbers. Below it sit the **In the repo / live** and **Method** lines, the Wokwi circuit simulation or embedded full demo, and the written story: problem, how I built it, validation, and the next step.

- **CAD models:** all 18 builds load a real CadQuery parametric CAD assembly as a web-optimized GLB (21.66 MB of source models quantized to 9.53 MB, named parts and triangle counts preserved, lazy-loaded per viewer). STEP files ship as gzip-compressed downloads (42.13 MB to 6.66 MB) linked from every story and demo dock. Three.js and its loaders are hosted under `assets/vendor/three/` with no CDN requests. Models orbit on drag or arrow keys, pause off screen, and draw a still frame under reduced motion.
- **Live simulations:** 18 total, including the driver board IPC-2221 copper width, FET loss and junction temperature calculation.
- **Wokwi circuit simulations:** Heat Management System, IMU Robotic Arm and Smart Parking Assistant link public Wokwi projects running the repo sketch.
- **Browser builds of repo code:** BLDC Drive, RTOS Task Scheduler and DC Circuit Analyzer run the repo's own C11 or C++17 code compiled to WebAssembly. FPGA UART/SPI runs a cycle accurate simulation of the same Verilog modules, including the async FIFO version.
- **Embedded live panels:** Motor Test Rig runs the same step analysis as its Python script on a synthetic capture from the repo motor model. Tandem Control Model runs a browser port of the Python cascade and dq plant. Tandem Sim runs a reduced two joint machine model with passivity controls. Haptic Joint runs a stiffness and damping model with the moving CAD assembly and a CalculiX safety factor plot. Sentinel replays the repo rules across five core node types plus reviewer lookup on the documented MR !247 sample.
- **Hardware design panel:** BLDC Driver Board shows the KiCad board render with hover labels, the 3D CAD assembly, and a conduction loss and junction temperature calculation from BOM datasheet values. The rev B package is fabrication-ready.
- **Deployed tools and replays:** PLC/CAN Motor Rig live CAN replay; Predictive Maintenance ML FastAPI app (average precision 0.7733, ROC AUC 0.9518); ClearShift live app with a template shift brief; Clause Check live static tool with 34 rules; Parallax Research live publication.
- **Method labels:** simulation, synthetic data and template methods are stated plainly as method, with validation numbers cited where they appear.

## Pieces

- **Piece one:** base page, project grid, stories, canvas demos, console.
- **Piece two:** showcase and story pages use `assets/models/project-model.js` for every project, loading local three.js from `assets/vendor/three/`.
- **Piece three:** scenario skin in `piece3.css` and behaviour in `piece3.js`: robot guide, backdrop field and system windows.
- **Piece four:** Star Stream showcase in `piece4.css`.
- **Portfolio v3 layer:** `v3.css` adds the calmer grouped filterable deck, featured-first cards, red/black background wash, scroll-reveal polish, modal transition, and mobile and short-viewport layouts, with reduced-motion support throughout.

## Files

- `index.html` — page shell, avatar SVG, hero art, robot guide, sections, story overlay
- `style.css`, `piece3.css`, `piece4.css`, `v3.css` — base, scenario, Star Stream and v3 design layers
- `piece3.js`, `hero-fx.js` — backdrop field, robot guide, hero hologram overlay
- `app.js` — project data, 18 canvas demos, showcase, grouped filterable deck, story project lab, Wokwi and live demo panels, method map, next-step sections, story router, timeline, console
- `assets/models/` — 18 CadQuery CAD GLBs, STEP (.gz) downloads, `index.json`, shared `project-model.js` viewer, `model-viewer.js`
- `assets/vendor/three/` — local three.js, `GLTFLoader`, `RoomEnvironment`, `BufferGeometryUtils` (no CDN)
- `demos/` — hosted browser demos with a shared CAD model dock (`shared/demo-model.js`)
- Images — project figures plus live images and screenshots under `demos/`
- Resumes — `Dwij_Joshi_Resume_Technical.pdf`, `Dwij_Joshi_Resume_General.pdf`

Open to a Summer 2027 internship, May to August 2027: embedded systems, controls or test automation.
