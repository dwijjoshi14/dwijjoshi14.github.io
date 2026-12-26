# dwijjoshi14.github.io

Personal portfolio of Dwij Joshi, mechatronics engineering at Toronto Metropolitan University.

Handwritten HTML, CSS and JavaScript. No frameworks. Live at https://dwijjoshi14.github.io

## What is on the page

- **Hero** — a stylized operator avatar, short intro, links to both résumés and a four-number strip.
- **Now strip** — current focus: TANDEM-SIM, MCU webmaster, Parallax Research Group, learning C++ and embedded systems, robotics teaching with Scratch and Dash, Summer 2027 internship search.
- **01 Work** — the Star Stream showcase: eighteen builds arranged as four constellations. Each star opens a scenario window with a compact preview and the story link.
- **02 Operator** — personality, quick honest facts and toolkit.
- **03 Track record** — eleven roles and four awards.
- **04 Contact** — email, GitHub, LinkedIn, tmutron.ca, parallaxresearchgroup.ca, both résumés and a small rules console (not an AI).

## Live panels and honest lines

Every story opens with a short honest line in the same style: a **Real** tag for what exists and a **Simulated** tag for what is modelled. Below it, every story has a working live panel, a real Wokwi circuit, a deployed tool or a repo hardware link. No story is text and pictures only.

- **Wokwi circuits:** Heat Management System, IMU Robotic Arm and Smart Parking Assistant run public Wokwi projects. Each story opens with the circuit panel, a what you will see line, the run link and the files in the repo. Smart Parking wiring is Dwij's reference layout because the original pin map was not available.
- **Browser builds of repo code:** BLDC Drive, RTOS Task Scheduler and DC Circuit Analyzer run the repo's own C11 or C++17 code compiled to WebAssembly with Zig. FPGA UART/SPI runs a cycle accurate JavaScript simulation of the same Verilog modules, including the async FIFO version, because there is no Verilog to WASM toolchain in the build.
- **Embedded live panels:** Motor Test Rig runs the same step analysis as its Python script on a frozen synthetic capture from the mock backend; the OpenSCAD fixture is a design and is not built or printed yet. Tandem Control Model runs a browser port of the Python cascade and dq plant with gain sliders, computed settling time, overshoot, peak current and peak voltage. Tandem Sim runs a reduced two joint machine model with the linkage moving, both axes tracked, live stiffness and delay controls and a passivity toggle. Both tandem panels load the same shared capture from `demos/shared/tandem-capture.js`. Haptic Joint runs a live single degree of freedom stiffness and damping model with a moving 3D body, torque loop, force at the 60 mm knob and a CalculiX safety factor plot from the repo data with a linear load scale. Sentinel replays the repo's rules on the documented MR !247 sample and a zero blast radius docs case, with an event stream, decision path and outcome; it does not call GitLab or Orbit.
- **Hardware design panel:** BLDC Driver Board shows the real KiCad board render with hover labels for the input, MCU, gate driver, half bridges, current sense and connectors, plus a conduction loss and junction temperature calculation from BOM datasheet values. The board is not built or tested.
- **Deployed tools and replays:** PLC/CAN Motor Rig opens the live simulated CAN replay; Predictive Maintenance ML opens the live FastAPI app; ClearShift opens the live Vercel app; Clause Check opens the live static tool; Parallax Research opens the live publication site.
- **Honest labels:** each embedded panel says what is real, what is simulated and how to use it inside the panel itself. The story line repeats the same distinction at the top of the page in the same phrasing style across all eighteen stories.
- Numbers come from the projects and are cited where they appear. No model claims measured hardware results that the repo does not contain.

## Pieces

- **Piece one:** base page, project grid, stories, canvas demos, console.
- **Piece two:** six interactive viewers loaded from `viewers.js`: TANDEM-SIM, BLDC Drive, PLC/CAN Motor Rig, Haptic Joint, IMU Robotic Arm and Heat Management System. Three.js is loaded from jsDelivr only when a 3D viewer mounts. The legacy viewers stay for compact showcase previews and for the two projects without an embedded panel. Every viewer has a text fallback and a reduced motion path.
- **Piece three:** scenario skin in `piece3.css` and behaviour in `piece3.js`: robot guide, backdrop field and system windows. The hero face hologram is the exact image `assets/holo-hero.jpg` with an overlay-only projection layer in `hero-fx.js` and `piece4.css` (scanlines, sweep, aura, motes, tilt); the image file stays unchanged.
- **Piece four:** Star Stream showcase and ORV layer: `piece4.css` restyles the showcase, story panels, live demo panels, variable iframe heights and the honest line. The showcase map, star buttons, scenario window, story overlay, robot guide and reduced motion path stay in place.

## Files

- `index.html` — page shell, avatar SVG, hero art, robot guide, sections, story overlay
- `style.css` — base design tokens and styles
- `piece3.css`, `piece4.css` — scenario skin, Star Stream showcase overrides and story honest line
- `piece3.js` — backdrop field, robot guide, story strip, hero parallax
- `hero-fx.js` — hero hologram overlay: pointer tilt on desktop and small rising-mote canvas; reduced motion path
- `app.js` — project data, canvas demos, viewer wiring (`VIEWERS`), Wokwi panels (`WOKWI`), live demo panels (`LIVEDEMOS`), honesty map (`HONEST`), model notes (`MODELWHY`), story router, timeline, console
- `viewers.js` — one lazy loaded module with the six viewer factories and the mount manager
- `tandem-sim.js`, `scene.js` — showcase support modules
- `demos/` — hosted browser demos: `bldc-drive/`, `rtos-task-scheduler/`, `dc-circuit-analyzer/` with WASM files, `fpga-uart-spi/` with its cycle accurate simulator module and screenshot, `motor-test-rig/` with the step analysis port and a frozen mock capture, `tandem-control-model/` with the cascade port, `tandem-sim/` with the reduced machine model, `haptic-joint/` with the joint model and FEA plot, `sentinel/` with the rule replay, and `shared/tandem-capture.js`
- `assets/models/` — `index.json` manifest (3D viewer GLBs) and swap-in folder
- Images — project figures plus live images and screenshots under `demos/`
- Resumes — `Dwij_Joshi_Resume_Technical.pdf`, `Dwij_Joshi_Resume_General.pdf`

Open to a Summer 2027 internship, May to August 2027: embedded systems, controls or test automation.
