# dwijjoshi14.github.io

Personal portfolio of Dwij Joshi, mechatronics engineering at Toronto Metropolitan University.

Handwritten HTML, CSS and JavaScript. No frameworks. Live at https://dwijjoshi14.github.io

## What is on the page

- **Hero** — a stylized operator avatar, short intro, links to both résumés and a four-number strip.
- **Now strip** — current focus: TANDEM-SIM, MCU webmaster, Parallax Research Group, learning C++ and embedded systems, robotics teaching with Scratch and Dash, Summer 2027 internship search.
- **01 Work** — the Star Stream showcase: eighteen builds arranged as four constellations. Each star opens a scenario window with a live 3D model and a live simulation side by side, plus the story link. Below it an 18-card deck runs a live mini simulation on every card and opens that project's full project lab.
- **02 Operator** — personality, quick honest facts and toolkit.
- **03 Track record** — eleven roles and four awards.
- **04 Contact** — email, GitHub, LinkedIn, tmutron.ca, parallaxresearchgroup.ca, both résumés and a small rules console (not an AI).

## Live panels and honest lines

Every story opens with a **Project Lab** panel directly under the intro: a live orbitable 3D model (real CadQuery GLB for the four CAD builds, a built-in three.js model of the thing for the other fourteen) next to a live browser simulation with controls and real numbers. Below it sit the honest **Real / Model** line, the real Wokwi circuit or embedded full demo, and the written story. No story is text and pictures only.

- **3D models:** 18 total. `assets/models/project-model.js` loads the four CadQuery GLBs (`imu-arm`, `haptic-joint`, `bldc-driver-board`, `motor-test-rig`) and 14 procedural three.js models for the firmware, control, software and document projects. Three.js 0.171.0 and its loaders are hosted under `assets/vendor/three/` with no CDN requests. Models orbit on drag, pause off screen, and draw a still frame under reduced motion.
- **Live simulations:** 18 total. `bldc-driver-board` gained a new browser simulation for IPC-2221 copper width, FET conduction and switching loss, shunt loss and junction temperature from phase current and ambient.

- **Wokwi circuits:** Heat Management System, IMU Robotic Arm and Smart Parking Assistant run public Wokwi projects. Each story opens with the circuit panel, a what you will see line, the run link and the files in the repo. Smart Parking wiring is Dwij's reference layout because the original pin map was not available.
- **Browser builds of repo code:** BLDC Drive, RTOS Task Scheduler and DC Circuit Analyzer run the repo's own C11 or C++17 code compiled to WebAssembly with Zig. FPGA UART/SPI runs a cycle accurate JavaScript simulation of the same Verilog modules, including the async FIFO version, because there is no Verilog to WASM toolchain in the build.
- **Embedded live panels:** Motor Test Rig runs the same step analysis as its Python script on a frozen synthetic capture from the mock backend; the OpenSCAD fixture is a design and is not built or printed yet. Tandem Control Model runs a browser port of the Python cascade and dq plant with gain sliders, computed settling time, overshoot, peak current and peak voltage. Tandem Sim runs a reduced two joint machine model with the linkage moving, both axes tracked, live stiffness and delay controls and a passivity toggle. Both tandem panels load the same shared capture from `demos/shared/tandem-capture.js`. Haptic Joint runs a live single degree of freedom stiffness and damping model with a moving 3D body, torque loop, force at the 60 mm knob and a CalculiX safety factor plot from the repo data with a linear load scale. Sentinel replays the repo's rules on the documented MR !247 sample and a zero blast radius docs case, with an event stream, decision path and outcome; it does not call GitLab or Orbit.
- **Hardware design panel:** BLDC Driver Board shows the real KiCad board render with hover labels for the input, MCU, gate driver, half bridges, current sense and connectors, plus a conduction loss and junction temperature calculation from BOM datasheet values. The demo page and story lab keep the 3D board and live simulation visible. The board is not built or tested.
- **Deployed tools and replays:** PLC/CAN Motor Rig opens the live simulated CAN replay; Predictive Maintenance ML opens the live FastAPI app; ClearShift opens the live Vercel app; Clause Check opens the live static tool; Parallax Research opens the live publication site.
- **Honest labels:** each embedded panel says what is real, what is simulated and how to use it inside the panel itself. The story line repeats the same distinction at the top of the page in the same phrasing style across all eighteen stories.
- Numbers come from the projects and are cited where they appear. No model claims measured hardware results that the repo does not contain.

## Pieces

- **Piece one:** base page, project grid, stories, canvas demos, console.
- **Piece two:** legacy viewers in `viewers.js` stay in the repo, but the showcase and story pages now use `assets/models/project-model.js` for every project. Three.js and its addons load only from the local `assets/vendor/three/` copy. Every model has a text fallback and a reduced motion path.
- **Piece three:** scenario skin in `piece3.css` and behaviour in `piece3.js`: robot guide, backdrop field and system windows. The hero face hologram is the exact image `assets/holo-hero.jpg` with an overlay-only projection layer in `hero-fx.js` and `piece4.css` (scanlines, sweep, aura, motes, tilt); the image file stays unchanged.
- **Piece four:** Star Stream showcase and ORV layer: `piece4.css` restyles the showcase, project lab, 18-card deck, story panels, live demo panels, variable iframe heights and the honest line. The showcase map, star buttons, scenario window, story overlay, robot guide and reduced motion path stay in place.

## Files

- `index.html` — page shell, avatar SVG, hero art, robot guide, sections, story overlay
- `style.css` — base design tokens and styles
- `piece3.css`, `piece4.css` — scenario skin, Star Stream showcase overrides and story honest line
- `piece3.js` — backdrop field, robot guide, story strip, hero parallax
- `hero-fx.js` — hero hologram overlay: pointer tilt on desktop and small rising-mote canvas; reduced motion path
- `app.js` — project data, 18 canvas demos, dual showcase lab, 18-card deck, story project lab, Wokwi panels (`WOKWI`), live demo panels (`LIVEDEMOS`), honesty map (`HONEST`), story router, timeline, console
- `assets/models/project-model.js` — shared local three.js viewer and model definitions for all 18 projects
- `assets/vendor/three/` — local three.js 0.171.0, `GLTFLoader`, `RoomEnvironment`, `BufferGeometryUtils` (no CDN)
- `viewers.js` — one lazy loaded module with the six viewer factories and the mount manager
- `tandem-sim.js`, `scene.js` — showcase support modules
- `demos/` — hosted browser demos: `bldc-drive/`, `rtos-task-scheduler/`, `dc-circuit-analyzer/` with WASM files, `fpga-uart-spi/` with its cycle accurate simulator module and screenshot, `motor-test-rig/` with the step analysis port and a frozen mock capture, `tandem-control-model/` with the cascade port, `tandem-sim/` with the reduced machine model, `haptic-joint/` with the joint model and FEA plot, `sentinel/` with the rule replay, `bldc-driver-board/`, `fault-sm/`, `measurement-budget/`, plus `shared/tandem-capture.js` and `shared/demo-model.js` (shared 3D model dock for demo pages)
- `assets/models/` — GLB/STEP CAD files, `index.json` manifest, `model-viewer.js` and the shared `project-model.js`
- Images — project figures plus live images and screenshots under `demos/`
- Resumes — `Dwij_Joshi_Resume_Technical.pdf`, `Dwij_Joshi_Resume_General.pdf`

Open to a Summer 2027 internship, May to August 2027: embedded systems, controls or test automation.
