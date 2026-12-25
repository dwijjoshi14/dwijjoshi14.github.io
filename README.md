# dwijjoshi14.github.io

Personal portfolio of Dwij Joshi, mechatronics engineering at Toronto Metropolitan University.

Handwritten HTML, CSS and JavaScript. No frameworks. Live at https://dwijjoshi14.github.io

## What is on the page

- **Hero** — a stylized operator avatar, short intro, links to both résumés and a four-number strip.
- **Now strip** — current focus: TANDEM-SIM, MCU webmaster, Parallax Research Group, learning C++ and embedded systems, robotics teaching with Scratch and Dash, Summer 2027 internship search.
- **01 Work** — the Star Stream showcase: seventeen builds arranged as four constellations. Each star opens a scenario window with a compact interactive model and the story link.
- **02 Operator** — personality, quick honest facts and toolkit.
- **03 Track record** — eleven roles and four awards.
- **04 Contact** — email, GitHub, LinkedIn, tmutron.ca, parallaxresearchgroup.ca, both résumés and a small rules console (not an AI).

## Live demos

Every story opens with what is real for that project, then the interactive model below it:

- **Wokwi circuits:** Heat Management System, IMU Robotic Arm and Smart Parking Assistant run public Wokwi projects. Each story opens with the circuit panel, a what you will see line, the run link and the files in the repo. Smart Parking wiring is Dwij's reference layout because the original pin map was not available.
- **Browser builds of repo code:** BLDC Drive, RTOS Task Scheduler and DC Circuit Analyzer run the repo's own C11 or C++17 code compiled to WebAssembly with Zig. FPGA UART/SPI runs a cycle accurate JavaScript simulation of the same Verilog modules, including the async FIFO version, because there is no Verilog to WASM toolchain in the build. Motor Test Rig runs the same step analysis as its Python script on a frozen synthetic capture from the mock backend, embedded in the story panel; the OpenSCAD fixture is a design and is not built or printed yet. The pages, simulator, analysis port or WASM files, harness source, build scripts and screenshots live under `demos/<slug>/` and in each repo's `demo/` folder. Each page states what is real, what is simulated and what the browser build leaves out.
- **Deployed tools and replays:** PLC/CAN Motor Rig opens the live simulated CAN replay; Predictive Maintenance ML opens the live FastAPI app; ClearShift opens the live Vercel app; Clause Check opens the live static tool; Parallax Research opens the live publication site.
- **Interactive models only:** TANDEM-SIM, Haptic Joint CAD/FEA, Tandem Control Model and Sentinel keep a hand drawn or code built model labelled INTERACTIVE MODEL. Each story says why, for example desktop toolchains or a platform hosted agent. FPGA UART/SPI and Smart Parking Assistant keep their small sketches below their live demo or Wokwi panels. Motor Test Rig uses the embedded live panel and keeps the OpenSCAD render lower on the story page.
- Numbers come from the projects and are cited where they appear. No model claims measured hardware results that the repo does not contain.

## Pieces

- **Piece one:** base page, project grid, stories, canvas demos, console.
- **Piece two:** six interactive viewers loaded from `viewers.js`: TANDEM-SIM, BLDC Drive, PLC/CAN Motor Rig, Haptic Joint, IMU Robotic Arm and Heat Management System. Three.js is loaded from jsDelivr only when a 3D viewer mounts. Every viewer has a text fallback and a reduced motion path.
- **Piece three:** scenario skin in `piece3.css` and behaviour in `piece3.js`: hologram, robot guide, backdrop field and system windows.
- **Piece four:** Star Stream showcase and ORV layer: `piece4.css` restyles the showcase, story panels and live demo panels. The showcase map, star buttons, scenario window, story overlay, robot guide and reduced motion path stay in place.

## Files

- `index.html` — page shell, avatar SVG, hero art, robot guide, sections, story overlay
- `style.css` — base design tokens and styles
- `piece3.css`, `piece4.css` — scenario skin and Star Stream showcase overrides
- `piece3.js` — backdrop field, hologram, robot guide, story strip, hero parallax
- `app.js` — project data, canvas demos, viewer wiring (`VIEWERS`), Wokwi panels (`WOKWI`), live demo panels (`LIVEDEMOS`), model notes (`MODELWHY`), story router, timeline, console
- `viewers.js` — one lazy loaded module with the six viewer factories and the mount manager
- `tandem-sim.js`, `scene.js` — showcase support modules
- `demos/` — hosted browser demos: `bldc-drive/`, `rtos-task-scheduler/`, `dc-circuit-analyzer/` with WASM files, `fpga-uart-spi/` with its cycle accurate simulator module and screenshot, and `motor-test-rig/` with the step analysis port and a frozen mock capture
- `assets/models/` — `index.json` manifest (3D viewer GLBs plus the `holo` swap key) and swap-in folder
- Images — project figures plus live images `clause-check-demo.png`, `parallax-research-demo.png`, `plc-can-motor-rig-demo.png`, `predictive-maintenance-demo.png`
- Resumes — `Dwij_Joshi_Resume_Technical.pdf`, `Dwij_Joshi_Resume_General.pdf`

Open to a Summer 2027 internship, May to August 2027: embedded systems, controls or test automation.
