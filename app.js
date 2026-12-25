/* ==================================================================
   Dwij Joshi — portfolio v3
   Hand-written ES module. No frameworks.
   Sections: data → canvas demos → grid/story → motion → console.
   ================================================================== */

const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pad2 = (n) => String(n).padStart(2, "0");
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let storyOpen = false;

/* ── canvas helpers ────────────────────────────────────────────── */
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const C = {
  ink: "#0c0f18",
  red: "#ff4054",
  blue: "#8fb0ff",
  white: "#f5f2ea",
  dim: "rgba(245,242,234,.55)",
  faint: "rgba(143,176,255,.32)",
  grid: "rgba(143,176,255,.085)",
};

function screen(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#111624");
  g.addColorStop(1, "#0a0d15");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const st = Math.max(20, Math.round(w / 16));
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = st + 0.5; x < w; x += st) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = st + 0.5; y < h; y += st) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  const c = Math.max(8, Math.round(w * 0.022));
  ctx.strokeStyle = C.faint;
  ctx.beginPath();
  ctx.moveTo(8, 8 + c); ctx.lineTo(8, 8); ctx.lineTo(8 + c, 8);
  ctx.moveTo(w - 8 - c, 8); ctx.lineTo(w - 8, 8); ctx.lineTo(w - 8, 8 + c);
  ctx.moveTo(8, h - 8 - c); ctx.lineTo(8, h - 8); ctx.lineTo(8 + c, h - 8);
  ctx.moveTo(w - 8 - c, h - 8); ctx.lineTo(w - 8, h - 8); ctx.lineTo(w - 8, h - 8 - c);
  ctx.stroke();
}

function fz(w) { return Math.max(9, Math.min(14, w * 0.022)); }

function txt(ctx, s, x, y, o = {}) {
  const { size = 11, color = C.dim, weight = 500, align = "left", baseline = "alphabetic", font = MONO } = o;
  ctx.font = weight + " " + size + "px " + font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(s, x, y);
}

function seg(ctx, x1, y1, x2, y2, color = C.faint, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + q);
  ctx.lineTo(x + w, y + h - q);
  ctx.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  ctx.lineTo(x + q, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - q);
  ctx.lineTo(x, y + q);
  ctx.quadraticCurveTo(x, y, x + q, y);
  ctx.closePath();
}

function wrapLines(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/* ── categories ────────────────────────────────────────────────── */
const CATS = {
  firmware: { label: "Firmware" },
  control: { label: "Control" },
  hardware: { label: "Hardware" },
  cad: { label: "CAD" },
  web: { label: "Web" },
  ai: { label: "AI + Research" },
  tools: { label: "Tools" },
  leadership: { label: "Leadership" },
};
const FILTER_ORDER = ["all", "firmware", "control", "hardware", "cad", "web", "ai", "tools", "leadership"];

/* ── projects ──────────────────────────────────────────────────── */
const PROJECTS = [];

PROJECTS.push({
  slug: "bldc-driver-board",
  title: "BLDC Driver Board",
  subtitle: "A 24 V three phase motor driver board in KiCad",
  kicker: "PCB design · KiCad 10 · motor drive · 2026",
  cats: ["hardware", "control"],
  year: "2026",
  short: "A real KiCad design for a 24 V three phase motor driver: rev B 6 layer PCB, 4.6 mm power copper, gerbers, BOM and a loss and copper width calculation. Not built or tested.",
  proves: "Proves schematic and PCB design, IPC 2221 power copper, a bench interlock state machine and a DRC clean KiCad release.",
  summary: "A 24 V three phase BLDC driver board designed in KiCad. Rev B uses 6 layers with two solid GND planes, one solid +24V plane and 4.6 mm power buses sized from IPC 2221. The schematic, board, local libraries, gerbers, drill files, BOM, pick and place file, copper note and build guide are in the repo. The board passes ERC and DRC and is not built or tested. Scripts read the BOM and compute copper width, loss and junction temperature.",
  problem: "A motor drive needs more than firmware. It needs a power stage, gate drive, current sense and protection that a person can open, check and order.",
  build: [
    "The board takes 24 V on an XT60 connector, protects against reverse polarity with a P channel FET, and makes 5 V and 3.3 V rails for logic. An STM32F103C8T6 makes PWM and talks over SWD, UART and hall or encoder inputs.",
    "A DRV8301 gate driver controls three half bridges built from six IPD90N04S4-04 MOSFETs. Two 2 mOhm 2512 shunts on the low side feed the current amplifiers. The motor connects to a three pin terminal block. The board is 110 by 90 mm with four M3 mounting holes, 98 parts and 65 named nets.",
    "The schematic and PCB are generated from one design table with Python scripts, then checked with KiCad 10. ERC reports 0 violations. DRC reports 0 violations and 0 unconnected items. Rev B uses 6 layers: F.Cu, In1 solid GND, In2 signal, In3 solid +24V, In4 solid GND, and B.Cu signal plus wide power buses. The phase, input and shunt feeds are 4.6 mm on 2 oz copper. A script uses IPC 2221 to show the required width at 5, 10, 16, 20 and 30 A for 1 oz and 2 oz.",
    "tools/power_check.py reads the MOSFET and shunt values from docs/bom.csv and estimates conduction and switching loss at 5, 10, 20 and 30 A and five duty cycles at 20 kHz. It estimates junction temperature with RthJC from the datasheet and a stated case to ambient resistance.",
  ],
  works: [
    "98 parts, 65 named nets, 110 by 90 mm outline and 6 copper layers. REV B on the silkscreen.",
    "Schematic ERC 0 violations. PCB DRC 0 violations and 0 unconnected items. All exports regenerated for rev B.",
    "All 63 routable nets routed. Local symbol and footprint libraries, schematic PDF and board renders saved.",
    "Gerber and drill zip, grouped BOM, pick and place file and schematic image committed.",
    "At 16 A, duty 0.50 and 20 kHz the estimate is 0.61 W hottest FET loss and 64.4 C junction temperature.",
    "At 20 A, duty 0.50 and 20 kHz the estimate is 0.93 W hottest FET loss and 77.1 C junction temperature.",
    "At 30 A, duty 0.10 or 0.90 the estimate is 179.5 C, above the 175 C limit. 2 of 20 table rows are over the limit.",
    "Two low side 2 mOhm shunts reach about 1.62 W each at 30 A and low side duty 0.90, within the 3 W part rating in this model.",
    "Bench interlock state machine: 14 host cases and 22 assertions pass in C11. The saved trace latches overcurrent at 110 ms and accepts clear only at 130 ms.",
    "Measurement budget: expanded phase current uncertainty is 15.64 percent at 16 A, led by the 4 mV DRV8301 offset. Gate dead time at 500 ns has 13.11 ns expanded uncertainty on the example scope assumptions.",
  ],
  limits: "The board is designed and not fabricated, assembled or tested. No motor was driven and no measurement exists. The copper width, loss and temperature numbers are calculations from IPC 2221, datasheet values and stated assumptions, not a bench result. Rev B is sized for 16 A continuous. 30 A continuous is outside the 16 A terminal block, the 4.6 mm buses and the Q7 source pin. The shunt amplifier path is not a Kelvin differential pair. The router scripts are custom tools and the board layout needs a person to check it before ordering.",
  facts: [["parts", "98"], ["named nets", "65"], ["board", "110 by 90 mm"], ["stack", "6 layers · 2 oz"], ["design current", "16 A"], ["power bus", "4.6 mm"], ["fet", "6 x 40 V"], ["shunts", "2 x 2 mOhm"], ["ERC / DRC", "0 / 0"], ["worst Tj", "179.5 C at 30 A"]],
  stack: ["KiCad 10", "STM32F103C8T6", "DRV8301", "IPD90N04S4-04", "6 layer PCB", "IPC 2221", "Python", "pcbnew", "matplotlib"],
  links: [
    { label: "run the live panel", href: "https://dwijjoshi14.github.io/demos/bldc-driver-board/", live: true },
    { label: "run the fault state machine", href: "https://dwijjoshi14.github.io/demos/fault-sm/" },
    { label: "measurement budget", href: "https://dwijjoshi14.github.io/demos/measurement-budget/" },
    { label: "view on github", href: "https://github.com/dwijjoshi14/bldc-driver-board" },
    { label: "schematic PDF", href: "https://github.com/dwijjoshi14/bldc-driver-board/blob/main/docs/schematic.pdf" },
    { label: "gerbers zip", href: "https://github.com/dwijjoshi14/bldc-driver-board/blob/main/docs/gerbers.zip" },
  ],
  image: { src: "bldc-driver-board.png", alt: "Top render of the rev B BLDC driver board with XT60 input, six MOSFETs, gate driver, STM32, shunts and headers", cap: "KiCad render of the rev B board file. Design only, not fabricated or tested." },
  demoTag: "design viewer and loss model",
  demoAlt: "Interactive board viewer with hover labels and loss and temperature sliders",
  demoCaption: "<b>Design and calculation.</b> Rev B board render and hover labels from the KiCad files. Copper width from IPC 2221. Loss and temperature from BOM datasheet values and stated assumptions. Not built or tested.",
});

PROJECTS.push({
  slug: "bldc-drive",
  title: "BLDC Drive",
  subtitle: "20 kHz field oriented control",
  kicker: "motor control · c11 · field oriented control · 2026",
  cats: ["firmware", "control"],
  year: "2026",
  short: "A 20 kHz field oriented drive in C11. Dead time compensation holds simulated current error to 0.0049 A rms.",
  proves: "Proves C11 field oriented motor control with dead time compensation and latched fault protection.",
  summary: "A 20 kHz field oriented drive for a small 24 V BLDC motor, written in C11 behind one hardware header. Dead time compensation cuts simulated current error from 0.0271 to 0.0049 A rms. 44 tests, software in the loop.",
  problem: "Dead time is not a rounding error. At 500 ns and 20 kHz it distorts phase current, and a drive that only works with ideal switches is not a drive.",
  build: [
    "The firmware talks to the hardware through one header, hal.h, and a simulator implements that same header over a plant model. The loop the tests exercise on the laptop is the loop that will be flashed.",
    "Dead time costs 0.0271 A rms of simulated current error at 2 A, and compensation takes that to 0.0049 A rms. Protection latches across five conditions, and a clear is refused while the condition is still raised.",
    "The fault stop is a brake in the model: outputs off shorts the phases, a shaft turning at 1000 rpm drives 7.17 A through them, and a second fault latches. Every period leaves a 24 byte record, so a trip can be replayed to say exactly when it came.",
  ],
  works: [
    "24 V drive in 6,732 of 32,768 bytes.",
    "20 kHz current loop with space vector modulation, dead time compensation and d/q decoupling.",
    "Simulated current error at 2 A cut from 0.0271 to 0.0049 A rms.",
    "Latched protection across five faults; a clear is refused while the condition is still raised.",
    "44 test entries, software in the loop.",
  ],
  limits: "Software in the loop. Coast, brake resistor or controlled ramp down is written down for the board, not measured on hardware.",
  facts: [["current loop", "20 kHz"], ["firmware", "6,732 / 32,768 B"], ["error at 2 A", "0.0271 → 0.0049 A rms"], ["protection", "5 latched faults"], ["tests", "44 entries"], ["bus", "24 V"]],
  stack: ["C11", "field oriented control", "space vector modulation", "dead time compensation", "latched protection", "CMake"],
  links: [{ label: "run the live demo", href: "https://dwijjoshi14.github.io/demos/bldc-drive/", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/bldc-drive" }],
  image: { src: "bldc-drive.png", alt: "Simulated speed step to 1000 rpm and load step response through the BLDC drive", cap: "Simulated speed step to 1000 rpm and load step response." },
  demoTag: "three phase currents",
  demoAlt: "Interactive sketch of three phase motor currents with dead time error, comparing compensation on and off",
  demoCaption: "<b>Interactive sketch.</b> Change the speed and toggle dead time compensation. Simulated result at 2 A: current error 0.0271 → 0.0049 A rms.",
  viewer: "3D motor and inverter, 24 V BLDC and drive board",
});

PROJECTS.push({
  slug: "tandem-sim",
  title: "TANDEM-SIM",
  subtitle: "Digital twin of a haptic joint",
  kicker: "digital twin · c11 firmware · c++20 simulation · 2026",
  cats: ["firmware", "control"],
  year: "2026",
  short: "A switching level twin of a haptic joint with real field oriented control firmware running inside it. Two joints, one UDP socket, 46 tests. The story panel models the pair in the browser.",
  proves: "Proves real C11 firmware inside a switching level plant with C++20 tests and a passivity controller.",
  summary: "A switching level twin of a haptic joint with the real field oriented control firmware running inside it, unmodified. Two joints over one UDP socket separate 0.696 rad at 8 ms of delay; a passivity controller holds them to 0.111 rad. The story panel runs a reduced two joint model of the pair and shares a capture with Tandem Control Model.",
  problem: "A haptic joint feels right only if its control loop is honest down to the switching edge. Testing that on hardware is slow, and mocking the firmware hides the bugs that matter.",
  build: [
    "The firmware is not a mock. It is C11 written for a Cortex-M4: Clarke and Park transforms, space vector modulation, a 20 kHz current loop with d/q decoupling and back EMF feedforward, dead time compensation, a speed loop, a position cascade, a 20 kHz impedance mode and a passivity observer. It includes only its own headers, hal.h and three standard headers, links no libm, and builds to 8,271 bytes of .text and .data against a 16,384 byte budget. A build step fails if it ever includes a simulator header, and the same sources build for the target.",
    "Two plants sit behind that one interface: an average voltage source, and a switching inverter that resolves a 1 MHz carrier, signs its own dead time error by phase current, counts device transitions and moves a 100 uF bus. The inverter is modelled to the measurement: 500 ns of dead time at 36 V and 20 kHz gives 1.66 percent THD and 29.7 mA of fifth harmonic at 1.96 A, and compensation after the limiter takes that to 0.27 percent.",
    "The pair is real as well. Each joint is its own process with its own plant, encoder noise and bridge, and the two talk over a UDP socket in 40 byte packets, one per control window. At 8 ms of delay and 40 N m/rad the two angles end 0.696 rad apart from a 2 mrad release, and a passivity controller at each end holds that to 0.111 rad.",
  ],
  works: [
    "20 kHz current loop inside a 1 MHz switching inverter.",
    "C11 firmware builds for a Cortex-M4 in 8,271 of 16,384 bytes; no libm.",
    "Dead time compensation: 1.66% THD down to 0.27% at 1.96 A.",
    "Two joints at 8 ms delay: 0.696 rad apart, 0.111 rad with a passivity controller at each end.",
    "46 test cases, sanitizers, static analysis and CI.",
    "Story panel runs a reduced two joint model with the linkage moving, both axes tracked, live stiffness and delay controls and the shared capture.",
  ],
  limits: "Every number is simulated and stamped with its commit. The two port observer was a few percent off the one port controller everywhere and 17% worse at the longest delay; that negative is published beside the wins. The browser panel is a reduced lumped model, not the C++ twin, and no hardware capture exists.",
  facts: [["firmware", "8,271 / 16,384 B"], ["current loop", "20 kHz"], ["inverter", "1 MHz switching"], ["pair gap", "0.696 → 0.111 rad"], ["tests", "46 cases"], ["wire", "40 B per window"]],
  stack: ["C11", "field oriented control", "space vector modulation", "C++20 simulation", "1 MHz switching plant", "two port passivity", "UDP sockets", "CMake", "sanitizers", "GitHub Actions"],
  links: [
    { label: "view on github", href: "https://github.com/dwijjoshi14/Tandem-Sim" },
    { label: "results and figures", href: "https://github.com/dwijjoshi14/Tandem-Sim/blob/main/docs/results.md" },
  ],
  image: { src: "tandem-sim-pair.png", alt: "Two simulated joint angles over one UDP socket, with and without a two port passivity controller", cap: "Committed figure from the repo: two joint angles over one UDP socket, with and without passivity control." },
  demoTag: "machine pair model",
  demoAlt: "Live reduced machine model with two handled joints on a delayed link, angle traces and passivity toggle",
  demoCaption: "<b>Live panel above.</b> A reduced two joint model, not the C++ twin. The repo twin publishes 0.696 rad apart passivity off and 0.111 rad on at 8 ms; the browser model shows the same split and the same fix with its own numbers.",
  viewer: "3D haptic joint geometry",
});

PROJECTS.push({
  slug: "plc-can-motor-rig",
  title: "PLC/CAN Motor Rig",
  subtitle: "One DBC contract, watchdogs, latching emergency stop",
  kicker: "plc · can bus · test automation · 2026",
  cats: ["firmware", "hardware", "control"],
  year: "2026",
  short: "Seven CAN 2.0A messages, one DBC contract. A structured text PLC, watchdogs and a latching emergency stop.",
  proves: "Proves a CAN contract, watchdogs, a latching emergency stop and bench acceptance tests.",
  summary: "A PLC program, a drive node and an I/O node with a latching emergency stop, talking over seven CAN 2.0A messages at 250 kbit/s. The byte layout lives in one DBC file. 76 tests and 26 acceptance checks.",
  problem: "A motor rig needs one message contract that the PLC, the drive and the tests all agree on. Prose is not a contract.",
  build: [
    "A PLC program, a drive node and an I/O node with a latching emergency stop talk over seven CAN 2.0A messages at 250 kbit/s. The byte layout lives in one DBC file that the code, the tests and any analyser all read.",
    "76 tests and 26 acceptance checks run against the simulator, and the same acceptance procedure is what will run on the bench. The live replay demo replays simulator frames at 2,000 rpm and says so on its face.",
    "The stop button latches: releasing it does not restart the motor.",
  ],
  works: [
    "Seven CAN 2.0A messages at 250 kbit/s in one DBC file.",
    "Drive node, I/O node, watchdogs and an IEC 61131-3 structured text PLC program.",
    "76 tests and 26 acceptance checks against the simulator.",
    "Live replay demo runs simulated frames at 2,000 rpm and says so on its face.",
  ],
  limits: "A CAN frame is not a safety device, so the real build has to break drive enable in hardware. That limit is written in the repo, not discovered later.",
  facts: [["bus", "CAN 2.0A"], ["rate", "250 kbit/s"], ["messages", "7 in one DBC"], ["tests", "76"], ["acceptance", "26 checks"], ["replay", "2,000 rpm"]],
  stack: ["CAN 2.0A", "DBC", "IEC 61131-3 structured text", "watchdogs", "acceptance testing", "Python"],
  links: [
    { label: "open the replay", href: "https://dwijjoshi14.github.io/plc-can-motor-rig/", live: true },
    { label: "view on github", href: "https://github.com/dwijjoshi14/plc-can-motor-rig" },
  ],
  image: { src: "plc-can-motor-rig.png", alt: "PLC/CAN motor rig replay demo at 2,000 rpm, labelled simulated replay", cap: "Live replay at 2,000 rpm, labelled as a simulated replay." },
  demoTag: "latched emergency stop state machine",
  demoAlt: "Interactive sketch of a motor rig state machine with start, latching emergency stop and reset over seven CAN frames",
  demoCaption: "<b>Interactive sketch.</b> Press the emergency stop: the drive trips and latches. Releasing it does not restart the motor; only Reset then Start does. Real rig: 7 CAN 2.0A messages at 250 kbit/s, 76 tests.",
  viewer: "3D bench rig, PLC, drive and I/O nodes",
});

PROJECTS.push({
  slug: "motor-test-rig",
  title: "Motor Test Rig",
  subtitle: "A bench fixture and a step test for a small BLDC motor",
  kicker: "bench test rig · OpenSCAD · Python · 2026",
  cats: ["hardware", "cad", "control"],
  year: "2026",
  short: "An OpenSCAD bench fixture, a Python step test and a mock bench readout. The fixture is not built yet and the mock backend produces synthetic data.",
  proves: "Proves bench fixture CAD, Python test analysis and a synthetic step test with a pass or fail verdict.",
  summary: "A bench test rig for a small 42 mm BLDC motor: an OpenSCAD fixture with a torque arm against a load cell, a Python step test that writes a pass or fail report and CSV, and a browser readout that runs the same analysis on a synthetic capture. The fixture has not been built or printed yet, and the mock backend produces synthetic data.",
  problem: "Tesla internship accounts show a rig, a capture or measured data. A motor project needs a bench fixture and a test script, not only a model.",
  build: [
    "The fixture is real OpenSCAD source with exported STL. A split clamp sleeve holds a 42 mm BLDC motor body between two bearing uprights, so the body pivots on the shaft axis. A torque arm bolted to the sleeve presses on an 80 mm bar load cell. The base also carries a mount for the driver board and a bracket for an optical tach sensor. It is designed to be printed or machined, but it has not been built or printed yet.",
    "run_step_test.py ramps the duty cycle through six steps from 0 to 100 percent. Each step holds for 4 seconds at 10 samples per second. The script samples current, bus voltage, temperature, load cell force and tach pulses, then computes torque, speed, torque constant and efficiency from the last half of each step. It writes report.txt, samples.csv, steps.csv and report.json with a pass or fail verdict.",
    "The mock backend produces synthetic data from a small motor model, so the script runs with no hardware attached. The browser panel runs the same analysis in JavaScript on the frozen mock capture. Press Run step test to sweep the 240 samples and watch current, temperature and torque draw live, then read the constants, checks and verdict. The page labels it as a mock bench run.",
  ],
  works: [
    "OpenSCAD source with an exported STL for the assembly and separate STL files for the seven printed parts.",
    "Python step test with five acceptance checks: step capture, temperature, current, torque constant and efficiency.",
    "Mock backend runs with no hardware and writes report.txt, samples.csv, steps.csv and report.json.",
    "Mock capture passes: mean Kt 0.0403 N m/A, peak efficiency 85.3 percent, max steady temperature 47.1 C and max current 3.84 A.",
    "Browser readout runs the same analysis on the sample capture with a live plot of current, temperature and torque and a pass verdict.",
    "Four unit tests cover the pass path, a hot fail, a lossy fail and the report and CSV output.",
  ],
  limits: "The fixture has not been built or printed. No physical rig exists, no hardware capture exists and no motor was run. The mock backend produces synthetic data and the hardware backend is not implemented.",
  facts: [["rig", "42 mm BLDC"], ["torque arm", "80 mm"], ["steps", "6 duty steps"], ["sample capture", "240 samples"], ["checks", "5"], ["CAD", "OpenSCAD + STL"]],
  stack: ["OpenSCAD", "Python 3", "CSV", "unittest", "JavaScript", "HTML canvas", "BLDC motor", "load cell", "torque arm"],
  links: [
    { label: "run the live demo", href: "https://dwijjoshi14.github.io/demos/motor-test-rig/", live: true },
    { label: "measurement budget", href: "https://dwijjoshi14.github.io/demos/measurement-budget/" },
    { label: "CAD render", href: "https://github.com/dwijjoshi14/motor-test-rig/blob/main/cad/motor_test_rig.png" },
    { label: "view on github", href: "https://github.com/dwijjoshi14/motor-test-rig" },
  ],
  image: { src: "motor-test-rig.png", alt: "Isometric render of the Motor Test Rig: a base plate, blue bearing uprights, orange clamp cradle, gold torque arm on a grey load cell, green driver board mount and purple sensor bracket", cap: "OpenSCAD render of the bench fixture. Design only, not built or printed yet." },
  demoTag: "duty step sweep",
  demoAlt: "Animated sketch of the Motor Test Rig step test readout with current, temperature and torque steps and a pass verdict",
  demoCaption: "<b>Mock bench sketch.</b> A mock sweep of the six duty steps. Real CAD: OpenSCAD source, STL and render. Real test: Python step analysis with a mock backend that produces synthetic data. Not built yet.",
});

PROJECTS.push({
  slug: "fpga-uart-spi",
  title: "FPGA UART/SPI Bridge",
  subtitle: "Two serial buses, one register bank",
  kicker: "fpga · verilog · iCE40 · 2026",
  cats: ["firmware", "hardware"],
  year: "2026",
  short: "UART and SPI sharing one register bank, plus an async FIFO version across two clocks. Live cycle accurate demo; 438 and 32 checks.",
  proves: "Proves RTL design across two clock domains with 470 checks and a cycle accurate bus demo.",
  summary: "A UART and an SPI slave sharing one four register bank, so a host on either bus sees the same state. A second top adds two 16 byte async FIFOs between a 12 MHz UART clock and a 24 MHz core clock. The plain bridge passes 438 checks and the FIFO version passes 32 checks; both run in a cycle accurate browser demo. Plain bridge synthesis uses 300 of 5,280 LUT4 at 59.82 MHz against 12 MHz.",
  problem: "Two serial buses that each keep their own copy of the state will disagree the first time both talk. One shared register bank is the fix.",
  build: [
    "A UART and an SPI slave both read and write the same four registers, so a host on either bus sees the same state. That is the peripheral pattern behind sensor bridges, debug ports and bus converters.",
    "Written in Verilog 2001 and verified with Icarus Verilog: 4 suites, 438 self checking checks, directed and randomized traffic on both buses and across them.",
    "Synthesised and placed and routed with Yosys and nextpnr for iCE40 UP5K: 300 of 5,280 LUT4, 9 of 39 IO pins, 59.82 MHz reported maximum against a 12 MHz constraint.",
    "A second top, bridge_fifo_top, uses the same command set and register bank across two clock domains: 12 MHz UART and 24 MHz core, two 16 byte async FIFOs with Gray code pointers, and a 32 check testbench including a held core clock and a full queue.",
  ],
  works: [
    "438 self checking simulation checks in 4 suites for the plain bridge.",
    "32 checks for the async FIFO bridge, including a held core clock.",
    "300 of 5,280 LUT4 and 9 of 39 IO pins on iCE40 UP5K for the plain bridge.",
    "59.82 MHz reported maximum against a 12 MHz constraint.",
    "Browser demo with a scrubbable logic analyzer for both bridge versions.",
  ],
  limits: "No board programmed. Plain bridge is synthesised; FIFO bridge is simulation only. The browser page is a cycle accurate simulation of the same RTL, not compiled Verilog.",
  facts: [["checks", "438 + 32"], ["logic", "300 / 5,280 LUT4"], ["clock", "59.82 MHz vs 12 MHz"], ["target", "iCE40 UP5K"], ["fifo", "2 x 16 byte async"], ["io", "9 of 39 pins"]],
  stack: ["Verilog 2001", "UART", "SPI", "Async FIFO", "Icarus Verilog", "Yosys", "nextpnr"],
  links: [{ label: "run the browser demo", href: "https://dwijjoshi14.github.io/demos/fpga-uart-spi/", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/fpga-uart-spi" }],
  image: { src: "fpga-uart-spi.svg", alt: "Diagram of UART and SPI sharing one four register bank, with simulation and synthesis numbers", cap: "UART and SPI sharing one register bank, with the simulation and synthesis numbers." },
  demoTag: "shared 4 register bank",
  demoAlt: "Interactive sketch of a UART and an SPI host writing to the same four register bank",
  demoCaption: "<b>Interactive sketch.</b> Write to a register from the UART host, then read it from the SPI host: it is the same bank. Real bridge: 438 checks, 300 of 5,280 LUT4, 59.82 MHz max.",
});

PROJECTS.push({
  slug: "rtos-task-scheduler",
  title: "RTOS Task Scheduler",
  subtitle: "Three tasks on a thermal plant that pushes back",
  kicker: "embedded systems · c11 · freertos · apr to may 2026",
  cats: ["firmware", "control"],
  year: "2026",
  short: "Three FreeRTOS tasks on a thermal plant that pushes back. 494 checks under three sanitizers.",
  proves: "Proves FreeRTOS tasks, queues, a watchdog and 494 checks under three sanitizers.",
  summary: "Three FreeRTOS tasks regulating a thermal model that pushes back: queues, a binary semaphore and a mutex behind a hysteresis fan policy, plus EMA filtering, a watchdog and injected sensor faults. 494 checks pass under sanitizers.",
  problem: "An earlier version of this ran three tasks on a scripted waveform, which meant nothing could really go wrong. A plant that reacts to the fan makes overshoot, saturation and recovery real. A lighting desk runs cues the same way. A cue has a deadline, and late is late.",
  build: [
    "This version samples a first order thermal model that heats up from a workload and cools from the fan the controller commands. SensorTask samples every 200 ms, ControlTask runs the fan policy, DisplayTask renders and exports telemetry.",
    "ControlTask runs a hysteresis state machine with a 2 °C guard band. It escalates the moment a reading crosses a threshold and steps down one state at a time, only after the temperature falls a full band below the line that caused the step.",
    "Health checks read the raw signal before the EMA, so a stuck sensor cannot hide behind a smooth filter. The same sources run on Linux through a POSIX port of the FreeRTOS API; CI runs 77 cases and 494 checks under ASan, UBSan and TSan, plus the GCC static analyzer over the whole program.",
  ],
  works: [
    "Three tasks: sensor, control, display; 200 ms sample period.",
    "Hysteresis fan policy with a 2 °C guard band, stepping down one state at a time.",
    "Health checks read the raw signal before the EMA, so a stuck sensor cannot hide.",
    "Queues, a binary semaphore and a mutex; 1 s watchdog; injected sensor faults.",
    "77 cases and 494 checks under ASan, UBSan and TSan, plus the GCC static analyzer.",
  ],
  limits: "Runs on the host through a POSIX layer. The same sources build for an STM32 later; that port is the next step.",
  facts: [["tasks", "3"], ["sample period", "200 ms"], ["checks", "494"], ["cases", "77"], ["peak", "80.8 °C"], ["sanitizers", "ASan · UBSan · TSan"]],
  stack: ["C11", "FreeRTOS", "POSIX threads", "queues and semaphores", "hysteresis control", "EMA filter", "sanitizers", "GitHub Actions"],
  links: [{ label: "run the live demo", href: "https://dwijjoshi14.github.io/demos/rtos-task-scheduler/", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/rtos-task-scheduler" }],
  image: { src: "rtos-thermal-response.png", alt: "Closed loop thermal response chart: filtered temperature peaks at 80.8 °C while fan duty steps through 40, 70 and 100 percent", cap: "Recorded response from the repo: filtered temperature peaks at 80.8 °C while fan duty steps through 40, 70 and 100 percent." },
  demoTag: "hysteresis fan loop",
  demoAlt: "Interactive sketch of a thermal trace with a hysteresis fan controller stepping through 40, 70 and 100 percent duty",
  demoCaption: "<b>Interactive sketch.</b> Move the workload and watch the fan step through 40, 70 and 100 percent with a 2 °C guard band. Recorded run: peak 80.8 °C, 494 checks.",
});

PROJECTS.push({
  slug: "joint-cad-fea",
  title: "Haptic Joint CAD, FEA and GD&T",
  subtitle: "Five scripted parts, checked and drawn",
  kicker: "mechanical design · freecad · fea · gd&t · 2026",
  cats: ["cad", "hardware"],
  year: "2026",
  short: "Five scripted parts, CalculiX FEA and six A3 GD&T sheets. The 0.200 mm gap holds with zero margin; no part is machined yet.",
  proves: "Proves scripted CAD, CalculiX FEA, GD&T drawings and a tolerance fit check.",
  summary: "Five parts modelled for a one degree of freedom haptic joint, scripted in FreeCAD, checked with CalculiX FEA and drawn on six A3 sheets. The 0.200 mm bracket gap holds with zero margin; the angle budget does not hold as drawn. No part has been machined.",
  problem: "The mechanical half of the haptic joint has to fit together, stay stiff and be manufacturable on paper. The tightest gap is decided by how the bracket foot is fixed.",
  build: [
    "Five parts modelled headless in FreeCAD, exported to STEP and checked against a committed mass table. The assembly checks six mates and fifteen clearances over a full turn of the handle. No part has been machined.",
    "The tightest clearance, shaft in bracket foot hole, is 0.200 mm with zero margin. Fixing the foot with two M3 screws in clearance holes eats the gap entirely at -0.100 mm; two dowels and a 6.6 mm hole hold it at 0.266 mm.",
    "Three static load cases on three meshes each in CalculiX, first mode at 73.37 Hz, clear of the loop and the anti resonance band, and six A3 drawing sheets with 77 dimensions measured on the built solid and twenty ISO 1101 feature control frames.",
    "The story panel runs a live single degree of freedom joint model in the browser with a 3D body built from these dimensions, a torque loop and the force at the 60 mm knob. Its FEA strip plots the CalculiX static safety factors and a load scale what if; no new FEA run is made.",
  ],
  works: [
    "Five parts scripted headless in FreeCAD, exported to STEP. No part is machined yet.",
    "Tightest clearance 0.200 mm with zero margin.",
    "Three static load cases on three meshes; first mode 73.37 Hz; moving mass 0.194 kg.",
    "Six A3 GD&T sheets, 77 dimensions measured on the built solid, twenty ISO 1101 feature control frames.",
    "Live panel: moving 3D joint, stiffness and damping loop, force at the handle and CalculiX safety factor check.",
    "Tolerance fit check in the live panel: as drawn 0.200 mm with zero margin, 2 x M3 clearance holes fail at -0.100 mm, 2 dowels and a 6.6 mm hole hold at 0.266 mm.",
  ],
  limits: "The angle budget does not hold as drawn, and the report says so. No part has been machined. Load scale in the live panel is linear extrapolation, not a new FEA run.",
  facts: [["tightest gap", "0.200 mm"], ["first mode", "73.37 Hz"], ["moving mass", "0.194 kg"], ["sheets", "6 × A3"], ["dimensions", "77"], ["control frames", "20"]],
  stack: ["FreeCAD", "CalculiX FEA", "GD&T", "tolerance stack", "STEP", "Python"],
  links: [
    { label: "run the live panel", href: "https://dwijjoshi14.github.io/demos/haptic-joint/", live: true },
    { label: "view on github", href: "https://github.com/dwijjoshi14/joint-cad-fea" },
  ],
  image: { src: "haptic-joint.png", alt: "Four numbers that decide the haptic joint: gap, first mode, moving mass and angle error", cap: "Four numbers that decide the haptic joint: gap, first mode, moving mass and angle error." },
  demoTag: "joint model and FEA check",
  demoAlt: "Live joint panel with a moving 3D joint, torque loop, force readout and CalculiX safety factor chart",
  demoCaption: "<b>Live panel above.</b> The 3D body is built from the repo dimensions. Stiffness, damping and hand torque are a model; the FEA strip plots the repo's CalculiX data. No part is machined.",
  viewer: "3D haptic joint (STEP / GLB)",
});

PROJECTS.push({
  slug: "tandem-control-model",
  title: "Tandem Control Model",
  subtitle: "The same joint, modelled a second way",
  kicker: "control modelling · xcos · python · 2026",
  cats: ["control"],
  year: "2026",
  short: "A position, velocity and current cascade built in Xcos and Python. The two agree to 1.0e−05 rad. The story panel runs a browser port of the Python.",
  proves: "Proves a position, velocity and current cascade checked against an Xcos diagram to 1.0e−05 rad.",
  summary: "A block diagram control model of the TANDEM-SIM joint, built with free tools and no MATLAB licence. A position, velocity and current cascade agrees with the Python run to 1.0e−05 rad of position. 68 tests. The story panel runs a browser port of the same cascade and dq plant with live gain sliders and a shared capture with Tandem Sim.",
  problem: "The joint's control model should not depend on a MATLAB licence, and a diagram that nobody checks drifts away from the code.",
  build: [
    "A block diagram control model of the TANDEM-SIM haptic joint built with free tools. The reference plant is checked open loop against the twin's own plant, then written a second time in the rotor frame.",
    "A position, velocity and current cascade runs over it with the twin's own sample to actuation delay, back EMF and cross coupling feed forward. The Xcos diagram is built from code on both gain sets and agrees with the matching Python run to 1.0e−05 rad of position.",
    "CI regenerates the figure and fails if the committed file has drifted. 68 tests.",
  ],
  works: [
    "Reference plant checked open loop against the twin's own plant, then written again in the rotor frame.",
    "Position, velocity and current cascade with the twin's sample to actuation delay, back EMF and cross coupling feedforward.",
    "Xcos diagram agrees with the Python run to 1.0e−05 rad of position on both gain sets.",
    "68 tests. CI regenerates the figure and fails if the committed file drifts.",
    "Live panel runs the browser port of the cascade and dq plant with gain sliders, computed settling time and overshoot, and the shared Tandem capture.",
  ],
  limits: "A model of the twin, not a hardware measurement. The live panel is a browser port of the Python, not the Xcos diagram, and no motor was run.",
  facts: [["tests", "68"], ["agreement", "1.0e−05 rad"], ["tools", "Xcos + Python"], ["licence", "none needed"]],
  stack: ["Python", "Xcos", "cascade control", "feedforward", "plant modelling", "CI figure checks"],
  links: [{ label: "view on github", href: "https://github.com/dwijjoshi14/tandem-control-model" }],
  image: { src: "tandem-control-step.svg", alt: "Simulated 0.2 rad position step response on both gain sets", cap: "Committed figure: simulated 0.2 rad position step response on both gain sets." },
  demoTag: "live cascade loop",
  demoAlt: "Live cascade loop panel with step response, current trace, gain sliders and computed settling time and overshoot",
  demoCaption: "<b>Live panel above.</b> Browser port of the cascade and dq plant. Move the gains or load the shared Tandem capture; settling time and overshoot recompute live.",
});

PROJECTS.push({
  slug: "predictive-maintenance-ml",
  title: "Predictive Maintenance ML",
  subtitle: "The threshold is a cost decision",
  kicker: "machine learning · python · fastapi · 2026",
  cats: ["web", "ai"],
  year: "2026",
  short: "Failure prediction with physics features and a cost based alarm threshold. AP 0.773, ROC AUC 0.952.",
  proves: "Proves a Python model with a time ordered split, a cost based alarm threshold and a deployed API.",
  summary: "Machine failure prediction from process telemetry, with physics features, a time ordered split and an alarm threshold chosen from a maintenance cost model. On a synthetic dataset: average precision 0.773, ROC AUC 0.952, 46 tests and a live FastAPI demo.",
  problem: "The classifier was the easy part. The split, the features and the decision the alarm triggers are where the work was.",
  build: [
    "A pipeline that reads process telemetry and raises an alarm before a machine tool fails. The split respects time, the physics features make the model cheap, and the alarm threshold comes from a maintenance cost model rather than a default of 0.5.",
    "On the held out test block of a synthetic dataset, average precision is 0.773 against a 0.020 base rate, with ROC AUC 0.952. The chosen threshold trades precision for recall on purpose, and the cost model says why.",
    "46 tests, CI retrains the model on every push, and the same model is served by a FastAPI endpoint with a page you can use in a browser.",
  ],
  works: [
    "Average precision 0.773 against a 0.020 base rate; ROC AUC 0.952.",
    "A split that respects time, plus physics features, keeps the model small.",
    "Alarm threshold set from a maintenance cost model, not a default 0.5.",
    "46 tests; CI retrains on every push; served by FastAPI with a browser page.",
  ],
  limits: "Held out results are on a synthetic dataset.",
  facts: [["avg precision", "0.773"], ["ROC AUC", "0.952"], ["base rate", "0.020"], ["tests", "46"], ["dataset", "synthetic"]],
  stack: ["Python", "scikit learn", "FastAPI", "physics features", "cost based threshold", "Vercel"],
  links: [
    { label: "open the demo", href: "https://predictive-maintenance-ml-black.vercel.app", live: true },
    { label: "view on github", href: "https://github.com/dwijjoshi14/predictive-maintenance-ml" },
  ],
  image: { src: "predictive-maintenance.png", alt: "Precision recall curve for the predictive maintenance model", cap: "Committed figure: precision recall curve for the predictive maintenance model." },
  demoTag: "cost based threshold",
  demoAlt: "Interactive sketch of a precision recall curve where two cost sliders move the alarm threshold marker",
  demoCaption: "<b>Interactive sketch.</b> Change the cost of a missed failure against a false alarm to move the threshold along a sketch curve. Real model: average precision 0.773, ROC AUC 0.952, base rate 0.020.",
});

PROJECTS.push({
  slug: "imu-robotic-arm",
  title: "IMU Robotic Arm",
  subtitle: "A servo arm that follows your hand",
  kicker: "robotics · stm32 · mpu-6050 · in progress",
  cats: ["firmware", "control", "hardware"],
  year: "2026",
  status: "in progress",
  short: "A gesture controlled three axis servo arm on STM32, with a complementary filter and FreeRTOS. In progress.",
  proves: "Proves STM32 sensor firmware with a complementary filter, FreeRTOS tasks and a Wokwi circuit.",
  summary: "A gesture controlled three axis servo arm on an STM32F103 Blue Pill. A complementary filter fuses MPU-6050 data over I2C for stable angle estimation; three FreeRTOS tasks run on PlatformIO, tested in simulation before hardware.",
  problem: "The MPU-6050 gives you an accelerometer that is noisy and a gyroscope that drifts. The arm needs one stable angle, fast, without dragging a Kalman filter onto the chip.",
  build: [
    "A complementary filter fuses the two over I2C, which is enough for a stable angle at under 10 ms without a heavy estimator on the chip.",
    "Three FreeRTOS tasks split the work: read the sensor, compute the angle, drive the SG90 servos over PWM. The firmware targets an STM32F103 Blue Pill and builds with PlatformIO.",
    "The control logic runs under a POSIX simulation layer first, so the behaviour can be tested without the arm on the bench.",
  ],
  works: [
    "Complementary filter fuses accelerometer and gyroscope over I2C on STM32F103.",
    "Three axes driven by SG90 servos over PWM; under 10 ms latency.",
    "FreeRTOS tasks split sensor read, angle estimation and servo drive; PlatformIO build.",
    "Control logic runs under a POSIX simulation layer first.",
  ],
  limits: "Still in progress. The next step is the hardware build and tuning the filter against real motion instead of simulated data.",
  facts: [["axes", "3"], ["sensor", "MPU-6050"], ["latency", "under 10 ms"], ["board", "STM32F103 Blue Pill"], ["servos", "SG90"], ["rtos", "FreeRTOS"]],
  stack: ["C++", "STM32", "FreeRTOS", "MPU-6050", "I2C", "PWM", "SG90 servos", "complementary filter", "PlatformIO"],
  links: [{ label: "run it in Wokwi", href: "https://wokwi.com/projects/484357180806489089", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/imu-robotic-arm" }, { label: "Wokwi circuit files", href: "https://github.com/dwijjoshi14/imu-robotic-arm/tree/main/wokwi" }],
  demoTag: "3-axis servo arm",
  demoAlt: "Interactive three axis arm sketch driven by base, shoulder and elbow sliders",
  demoCaption: "<b>Interactive kinematics sketch.</b> Move the base, shoulder and elbow sliders. Firmware: STM32F103 Blue Pill, MPU-6050 over I2C, SG90 servos, FreeRTOS and PlatformIO. In progress.",
  viewer: "3D arm, three axis SG90 servo arm",
});

PROJECTS.push({
  slug: "dc-circuit-analyzer",
  title: "DC Circuit Analyzer",
  subtitle: "A solver that checks its own answers",
  kicker: "tools · c++17 · 2025 to 2026",
  cats: ["tools"],
  year: "2026",
  short: "A C++17 netlist solver that checks its own answer against KCL and a power balance. 153 checks.",
  proves: "Proves C++17 parsing, nodal analysis and self checking KCL and power balances.",
  summary: "A C++17 solver for arbitrary resistor networks. It reads netlists, solves by modified nodal analysis, then checks its own answer against KCL and a power balance. 153 checks, warnings as errors.",
  problem: "It started as a way to stop doing voltage dividers by hand in physics lab, and the first version only handled series and parallel strings.",
  build: [
    "This one parses a netlist and solves arbitrary resistor networks with modified nodal analysis and Gaussian elimination, so a bridge or a ladder is a few lines of text.",
    "Every run ends with two checks: the worst KCL residual at each node, and a comparison of what the sources deliver against what the resistors dissipate. Values accept engineering notation, so 4k7 and 220 ohms both parse.",
    "153 checks cover the parsers, both circuit types, the solver on a divider, a parallel pair and an unbalanced bridge, plus the failure modes: a floating section, conflicting sources and a singular matrix. The build treats warnings as errors and CI runs on Ubuntu and macOS.",
  ],
  works: [
    "Parses netlists with engineering notation (4k7, 220 ohms).",
    "Modified nodal analysis and Gaussian elimination; bridge and ladder networks in a few lines.",
    "Each run checks worst KCL residual and source power against resistor dissipation; bad netlists report a line number.",
    "153 checks, warnings as errors, CI on Ubuntu and macOS.",
  ],
  limits: "Built for DC resistor networks with resistors and independent voltage sources only. Capacitors, inductors, current sources and dependent sources are out of scope.",
  facts: [["language", "C++17"], ["solver", "nodal analysis"], ["checks", "153"], ["KCL residual", "3.9e−18 A"]],
  stack: ["C++17", "modified nodal analysis", "Gaussian elimination", "netlist parser", "Make", "GitHub Actions"],
  links: [{ label: "run the live demo", href: "https://dwijjoshi14.github.io/demos/dc-circuit-analyzer/", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/dc-circuit-analyzer" }],
  image: { src: "dc-circuit-analyzer.png", alt: "DC Circuit Analyzer card showing a Wheatstone bridge with node voltages and passing KCL and power checks", cap: "The tool on a Wheatstone bridge: node voltages, KCL and a power balance check." },
  demoTag: "bridge solver sketch",
  demoAlt: "Interactive Wheatstone bridge with editable resistors and source voltage, showing solved node voltages and the KCL residual",
  demoCaption: "<b>Interactive model.</b> Edit R1 to R5 or Vs and it solves the bridge on this page. The real C++17 solver runs in the Live demo panel above with the full netlist parser and report. Real tool: 153 checks, KCL residual 3.9e−18 A.",
});

PROJECTS.push({
  slug: "parallax-research",
  title: "Parallax Research",
  subtitle: "The view depends on where you stand",
  kicker: "founder · research publication · 2026 to present",
  cats: ["leadership", "web"],
  year: "2026",
  short: "Cofounded research group and daily brief. I run the technology desk and built the site.",
  proves: "Proves research writing, a daily brief and a production site built with Next.js.",
  summary: "Cofounder of Parallax Research Group, an independent research publication and daily morning brief. I run the technology desk and built parallaxresearchgroup.ca with Next.js, TypeScript and Supabase.",
  problem: "The same facts look different depending on where you stand. A daily brief should be useful to someone making a decision, not someone scrolling past a headline.",
  build: [
    "I run the technology desk: AI infrastructure, hardware supply chains and the engineering constraints that decide what actually ships, written for people who want the mechanism.",
    "I built parallaxresearchgroup.ca with Next.js, TypeScript and Vercel, with a Supabase subscriber system using double opt in and idempotent unsubscribe, and set up DNS, SPF, DKIM and DMARC so the daily brief reaches real subscribers.",
    "I keep the site and the archive online so a brief stays readable long after the morning it went out.",
  ],
  works: [
    "Cofounded an independent research publication publishing a daily morning brief across markets, technology and company fundamentals.",
    "Technology desk: AI infrastructure, hardware supply chains and the engineering constraints that decide what ships.",
    "Built the site (Next.js, TypeScript, Vercel) with a Supabase subscriber system using double opt in and idempotent unsubscribe.",
    "Set up DNS, SPF, DKIM and DMARC so the daily brief reaches real subscribers.",
  ],
  limits: "An independent publication. The brief is written for readers, not investment advice.",
  facts: [["role", "cofounder"], ["desk", "technology"], ["cadence", "daily brief"], ["since", "2026"], ["stack", "Next.js · Supabase"]],
  stack: ["research", "AI infrastructure", "hardware supply chains", "publishing", "writing", "Next.js", "TypeScript", "Supabase"],
  links: [{ label: "read the brief", href: "https://www.parallaxresearchgroup.ca", live: true }],
  image: { src: "parallax-research.jpg", alt: "Parallax Research Group homepage", cap: "parallaxresearchgroup.ca" },
  demoTag: "parallax field",
  demoAlt: "Interactive parallax sketch where pointer movement shifts two layers of dots in opposite directions",
  demoCaption: "<b>Interactive sketch.</b> Move the pointer (or drag on a touch screen): the two layers shift in opposite directions. The same facts, a different place to stand. Read the real brief at parallaxresearchgroup.ca.",
});

PROJECTS.push({
  slug: "clearshift",
  title: "ClearShift",
  subtitle: "Shift handoff for clinical care teams",
  kicker: "hackathon · mind the product world product day · 2026",
  cats: ["web", "ai"],
  year: "2026",
  short: "A clinical shift handoff tool with structured forms and a plain English summary, shipped in a weekend.",
  proves: "Proves fast product delivery, structured forms and clear handoff writing.",
  summary: "A shift handoff tool for clinical care teams. A structured form captures what happened, flags urgency and writes a plain English summary; it shipped live on Vercel inside the competition window.",
  problem: "Handoff at shift change is where clinical information quietly disappears.",
  build: [
    "ClearShift turns handoff into a structured form: what happened, what is still open, and how urgent it is. The incoming worker gets a plain English summary instead of a wall of notes.",
    "Built with Next.js, TypeScript and Supabase, with the Claude API writing the summary. It went from an empty repo to a live Vercel deployment inside the Mind the Product World Product Day competition window, which was mostly a lesson in deciding what not to build.",
  ],
  works: [
    "Structured handoff form with an urgency flag, open items and a plain English summary.",
    "Plain English summary generated with the Claude API for the incoming worker.",
    "Next.js, TypeScript and Supabase; live on Vercel.",
    "Built solo inside the Mind the Product World Product Day competition window.",
  ],
  limits: "Built in one weekend. The app is live; treat it as a hackathon build.",
  facts: [["event", "World Product Day"], ["ship time", "one weekend"], ["database", "Supabase"], ["status", "live"], ["summary", "Claude API"]],
  stack: ["Next.js", "TypeScript", "Supabase", "Claude API", "Vercel"],
  links: [
    { label: "live demo", href: "https://project-ak4dq.vercel.app/", live: true },
    { label: "view on github", href: "https://github.com/dwijjoshi14/ClearShift" },
  ],
  image: { src: "screenshot.png", alt: "ClearShift app screenshot showing a sample shift handoff card", cap: "The live ClearShift app: a sample handoff card with the urgency flag and open items." },
  demoTag: "handoff card",
  demoAlt: "Interactive sketch of a ClearShift handoff card, with a toggle for the needs attention flag",
  demoCaption: "<b>Interactive sketch of the handoff card</b>, built on the sample shown in the real app screenshot. Toggle the urgency flag. The real ClearShift app is live on Vercel.",
});

PROJECTS.push({
  slug: "sentinel",
  title: "Sentinel",
  subtitle: "Blast radius for a merge request",
  kicker: "gitlab duo agent · orbit · jun 2026",
  cats: ["web", "ai"],
  year: "2026",
  short: "A GitLab Duo custom agent that walks Orbit from a merge request and posts a blast radius brief as an MR note. The story panel replays its rules on sample data.",
  proves: "Proves a GitLab Duo agent that traces merge request blast radius and posts a review brief.",
  summary: "Sentinel is a custom agent for the GitLab Duo Agent Platform, built on GitLab Orbit. Run /sentinel on a merge request and it walks the knowledge graph for changed files, downstream imports, definitions, pipelines, open vulnerabilities and recent contributors, then posts a structured impact brief as an MR note. The repo holds the prompt, skill, flow and query set; the story panel replays the rules on the documented sample.",
  problem: "Every reviewer has the same question: what else does this merge request touch? A clean diff does not show the downstream projects, the failing pipeline or the open finding.",
  build: [
    "The agent files define one job: blast radius analysis. The skill adds /sentinel, the flow wires the agent to get_graph_schema, query_graph and create_note, and docs/ORBIT_QUERIES.md records the Orbit queries for files, imports, definitions, pipelines, vulnerabilities, merge requests, users and projects.",
    "The rules are deliberately narrow. A downstream pipeline is flagged only when its 30 day failure rate is above 15 percent. Security surface keeps only open critical or high findings. Reviewers come from the top contributor history on affected paths. Every section states None found when the graph has no answer.",
    "The repo is a GitLab Duo Agent Platform build and cannot run as a standalone site. The story panel replays eight steps of the documented flow on the MR !247 sample and a zero blast radius docs rule case, with the event stream, decision path and outcome all derived from those rules.",
  ],
  works: [
    "One command in the merge request: /sentinel.",
    "Walks Orbit for changed files, downstream imports, definitions, pipelines, vulnerabilities and contributor history.",
    "Posts a structured four section impact brief as an MR note, with 19 queries across 8 node types in the sample.",
    "Rules: pipeline failure above 15 percent, open critical or high findings only, top three reviewers from merge history.",
    "Story panel replays the rules on sample data; no live GitLab or Orbit connection.",
  ],
  limits: "No standalone public agent run: Sentinel needs GitLab Duo Agent Platform and Orbit on a GitLab Premium or Ultimate group. The panel replays sample data, not a live graph. No hardware involved.",
  facts: [["command", "/sentinel"], ["node types", "8 in query set"], ["example queries", "19"], ["platform", "GitLab Duo + Orbit"], ["event", "GitLab Transcend 2026"]],
  stack: ["GitLab Orbit", "GitLab Duo Agent Platform", "agent prompt", "skill", "flow YAML", "Python", "graph queries"],
  links: [
    { label: "open on gitlab", href: "https://gitlab.com/dwijjoshi14/sentinel-orbit-agent", live: true },
    { label: "view on github", href: "https://github.com/dwijjoshi14/sentinel-orbit-agent" },
  ],
  demoTag: "rule replay",
  demoAlt: "Live rule replay panel with event stream, decision path and outcome for sample MR !247",
  demoCaption: "<b>Rule replay above.</b> Press Run /sentinel to stream the sample events, follow the decision path and read the outcome. Real agent: GitLab Duo Agent Platform and Orbit; not run here.",
});

PROJECTS.push({
  slug: "clause-check",
  title: "Clause Check",
  subtitle: "A contract reader with no server to lose it",
  kicker: "solo project · javascript · security · 2026",
  cats: ["web"],
  year: "2026",
  short: "A contract reader for freelancers that runs entirely in the browser. 31 patterns, 0 network calls.",
  proves: "Proves browser only product work with 31 patterns and zero network calls.",
  summary: "A contract reader for freelancers. Paste a client contract and it quotes the clauses that usually cause trouble, explains each in plain English and gives wording to send back. One static page, no server, no upload, with a CSP that blocks network requests.",
  problem: "Freelancers get sent contracts they have no way to judge. Searching whether net 60 is normal returns law firm marketing and paid review services.",
  build: [
    "The rules came from real complaints in r/freelance and r/Upwork, plus a well known writer's list of clauses he refuses to sign. Thirty one patterns across three severities, each quoting the exact sentence, saying why it matters and offering wording to send back to the client.",
    "Client contracts are confidential, so there is no backend at all: one static page, all logic in the browser, no accounts, no database, no AI API, no analytics, and a Content Security Policy that stops the page making network requests. The privacy claim is enforced by the browser instead of promised in a document, and you can watch it in dev tools.",
    "A lot of the work was the boring trust stuff: a privacy policy, terms with liability capped at zero, a plain security page, security.txt and two Node scripts. One runs 31 rule cases plus nine clean sentences and expects zero false positives. The other audits every shipped file for network calls, storage, dead links and placeholders.",
  ],
  works: [
    "31 patterns across three levels. Each one quotes the exact sentence and offers wording to send back.",
    "Zero dependencies, zero network calls, 40 KB page, no accounts, no database, no analytics.",
    "Content Security Policy blocks the page from making network requests; enforced by the browser, visible in dev tools.",
    "Node harnesses: 31 rule cases plus nine clean sentences, and an audit script over every shipped file.",
    "Privacy policy, terms, plain security page and security.txt.",
  ],
  limits: "Information, not legal advice.",
  facts: [["patterns", "31"], ["dependencies", "0"], ["network calls", "0"], ["page", "40 KB"]],
  stack: ["JavaScript", "HTML + CSS", "Content Security Policy", "regex and pattern matching", "Node test harnesses", "GitHub Pages"],
  links: [
    { label: "open the tool", href: "https://dwijjoshi14.github.io/clause-check/", live: true },
    { label: "view on github", href: "https://github.com/dwijjoshi14/clause-check" },
  ],
  demoTag: "zero upload proof",
  demoAlt: "Interactive sketch of a browser-only contract box with a network request counter that stays at zero",
  demoCaption: "<b>Try it.</b> Type or paste into the box: the outbound counter stays at zero because this page has no backend either. Real Clause Check: 31 patterns, 0 dependencies, 0 network calls, 40 KB, CSP blocks network requests.",
});

PROJECTS.push({
  slug: "heat-management-system",
  title: "Heat Management System",
  subtitle: "Closed loop thermal control for MTE301",
  kicker: "group project · MTE301 · fall 2025",
  cats: ["hardware", "firmware", "control"],
  year: "2025",
  short: "Closed loop thermal control on an Arduino Uno for MTE301, held within ±2 °C.",
  proves: "Proves closed loop thermal control on an Arduino Uno with a Wokwi circuit.",
  summary: "Closed loop thermal control on an Arduino Uno for MTE301: TMP36 sensing, a PID style PWM fan through a PMOS high side driver, a 16×2 LCD and an 80 LED NeoPixel strip. It held within ±2 °C, after catching an inverted PWM fault in Tinkercad.",
  problem: "A fan driven through a PMOS high side driver switches backwards: a higher duty means less cooling. The loop has to be right before it reaches hardware.",
  build: [
    "A TMP36 reads temperature through the ADC, the code decides a fan duty, and a PMOS high side driver switches the fan with PWM. A 16×2 LCD shows the numbers and an 80 LED NeoPixel strip shows the state from across the room.",
    "The bug worth remembering was inverted PWM logic from the PMOS driver, where a higher duty meant less cooling. I caught it in Tinkercad before it ever reached hardware, which is the whole reason the simulation came first. That one still comes up when I explain why I test in layers.",
  ],
  works: [
    "TMP36 through the ADC; PID style fan duty through a PMOS high side driver.",
    "Held within ±2 °C in the group build.",
    "16×2 LCD readout and an 80 LED NeoPixel strip for state at a glance.",
    "Caught inverted PWM logic from the PMOS driver in Tinkercad before powering hardware.",
  ],
  limits: "MTE301 group project, fall 2025. The code is on GitHub.",
  facts: [["course", "MTE301"], ["sensor", "TMP36"], ["output", "PWM fan via PMOS"], ["display", "16×2 LCD + 80 NeoPixel"], ["accuracy", "±2 °C"]],
  stack: ["C++", "Arduino", "TMP36", "PWM", "PMOS", "NeoPixel", "LCD"],
  links: [{ label: "run it in Wokwi", href: "https://wokwi.com/projects/484356379622019073", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/heat-management-system" }, { label: "Wokwi circuit files", href: "https://github.com/dwijjoshi14/heat-management-system/tree/main/wokwi" }],
  demoTag: "thermal loop + PWM bug",
  demoAlt: "Interactive thermal loop sketch with a heat load slider and a toggle for the inverted PWM bug",
  demoCaption: "<b>Interactive sketch.</b> Turn on the inverted PWM fault and watch the fan duty shrink as the temperature rises. Real build: TMP36, PWM fan through a PMOS high side driver, held within ±2 °C, fault caught in Tinkercad first.",
  viewer: "3D rig, fan, PMOS driver and NeoPixel strip",
});

PROJECTS.push({
  slug: "smart-parking-assistant",
  title: "Smart Parking Assistant",
  subtitle: "Proximity feedback that speeds up as you close in",
  kicker: "capstone · jun 2024",
  cats: ["hardware", "firmware"],
  year: "2024",
  short: "A proximity parking aid with 95% accuracy from 5 to 100 cm and a loop under 50 ms, plus a two bay Wokwi circuit.",
  proves: "Proves sensor firmware and a two bay Wokwi circuit with a timed servo gate.",
  summary: "A proximity feedback parking aid with 95% detection accuracy from 5 to 100 cm and a feedback loop under 50 ms. Ten edge cases took reliability from 65 to 88%, which is where I learned what testing is for. A Wokwi circuit rebuilds the idea as a two bay Arduino Uno parking assistant with sensors, LEDs, a gate servo, an LCD and serial output.",
  problem: "The first version was unreliable at the edges of its range.",
  build: [
    "An ultrasonic sensor measures distance and the feedback gets faster as you close in. It held 95% detection accuracy from 5 to 100 cm with a feedback loop under 50 ms.",
    "I ran more than ten edge case scenarios, rewrote the timing, and took reliability from 65 to 88%. That gap is the reason I now write the failure cases before I trust a number.",
    "A Wokwi circuit rebuilds the idea as a two bay Arduino Uno parking assistant: one HC-SR04 sensor per bay, green and red LEDs per bay, a gate servo on D10, an LCD1602 on A0 to A5 and a serial readout every 500 ms. The wiring is my reference layout, since the original pin map was not available.",
  ],
  works: [
    "95% detection accuracy from 5 to 100 cm from the original project notes.",
    "Feedback loop under 50 ms; feedback gets faster as the car closes in.",
    "More than ten edge case scenarios; timing rewritten to take reliability from 65 to 88%.",
    "Two bay Wokwi circuit with per bay sensing, LEDs, gate servo, LCD and serial output.",
  ],
  limits: "First capstone, June 2024. Wokwi circuit is a reference layout; public Wokwi project is live.",
  facts: [["range", "5 to 100 cm"], ["accuracy", "95%"], ["loop", "under 50 ms"], ["reliability", "65 → 88%"]],
  stack: ["C++", "Arduino", "ultrasonic", "PWM", "Wokwi", "HC-SR04", "servo", "LCD"],
  links: [{ label: "run it in Wokwi", href: "https://wokwi.com/projects/484367128289681409", live: true }, { label: "view on github", href: "https://github.com/dwijjoshi14/smart-parking-assistant" }, { label: "Wokwi circuit files", href: "https://github.com/dwijjoshi14/smart-parking-assistant/tree/main/wokwi/smart-parking" }],
  demoTag: "proximity feedback",
  demoAlt: "Interactive parking sensor sketch: a distance slider changes the proximity bar and the feedback pulse rate",
  demoCaption: "<b>Interactive sketch.</b> Move the distance slider from 5 to 100 cm: the bar fills and the feedback pulses faster as the car closes in. Real build: 95% detection accuracy, loop under 50 ms, reliability 65 to 88%.",
});
/* ── interactive demos ─────────────────────────────────────────
   Each demo returns { draw(ctx, w, h, t, dt) }. In a card it runs
   as a small animated sketch. In the story it adds real controls.
   Where a number is measured, it is named as measured. Where the
   drawing is a sketch, the caption says so.
──────────────────────────────────────────────────────────────── */
const DEMOS = {};

DEMOS["tandem-sim"] = {
  create(api) {
    const st = { delay: 8, passivity: false };
    if (api.ctrl) {
      const d = document.createElement("label");
      d.className = "ctl";
      d.innerHTML = '<span class="ctl-head">LINK DELAY <b>8 ms</b></span><input type="range" min="0" max="16" step="1" value="8" aria-label="Link delay in milliseconds" />';
      const inp = d.querySelector("input"), out = d.querySelector("b");
      inp.addEventListener("input", () => { st.delay = +inp.value; out.textContent = inp.value + " ms"; api.redraw(); });
      const p = document.createElement("label");
      p.className = "ctl ctl-check";
      p.innerHTML = '<input type="checkbox" aria-label="Passivity controller at each end" /><span>Passivity controller at each end</span>';
      p.querySelector("input").addEventListener("change", (e) => { st.passivity = e.target.checked; api.redraw(); });
      api.ctrl.append(d, p);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.065;
        const passivity = api.mini ? Math.floor(t / 4.5) % 2 === 1 : st.passivity;
        const delay = api.mini ? 8 : st.delay;
        const amp = 0.696 * Math.pow(Math.max(delay, 0.01) / 8, 1.15);
        const x0 = pad, x1 = w - pad, yMid = h * 0.55;
        const vis = (h * 0.3) / Math.max(0.7, amp);
        txt(ctx, "TANDEM-SIM · LINK " + delay + " MS", x0, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, passivity ? "PASSIVITY ON" : "PASSIVITY OFF", x1, 8 + fs * 1.3, { size: fs, color: passivity ? C.blue : C.red, weight: 600, align: "right" });
        seg(ctx, x0, yMid, x1, yMid, "rgba(245,242,234,.16)", 1);
        for (let k = 0; k <= 6; k++) { const xx = x0 + (k / 6) * (x1 - x0); seg(ctx, xx, yMid - 4, xx, yMid + 4, "rgba(245,242,234,.2)"); }
        const N = 150;
        const f = (tau) => {
          let env = 1 - Math.exp(-tau * 0.9);
          if (passivity) env *= Math.exp(-tau * 0.7);
          return amp * env * 0.5 * Math.cos(tau * 5.6);
        };
        for (let i = 1; i <= N; i++) {
          const ta = ((i - 1) / N) * 6, tb = (i / N) * 6;
          const xa = x0 + (ta / 6) * (x1 - x0), xb = x0 + (tb / 6) * (x1 - x0);
          const a0 = f(ta), a1 = f(tb);
          seg(ctx, xa, yMid - a0 * vis, xb, yMid - a1 * vis, C.blue, 1.6 + u * 0.6);
          seg(ctx, xa, yMid + a0 * vis, xb, yMid + a1 * vis, C.red, 1.6 + u * 0.6);
        }
        txt(ctx, "JOINT A", x0, h - fs * 1.2, { size: fs * 0.92, color: C.blue, weight: 600 });
        txt(ctx, "JOINT B", x0 + fs * 6.4, h - fs * 1.2, { size: fs * 0.92, color: C.red, weight: 600 });
        txt(ctx, "GAP " + amp.toFixed(3) + " RAD", x1, h - fs * 1.2, { size: fs * 0.92, color: C.white, weight: 600, align: "right" });
      },
    };
  },
};

DEMOS["bldc-drive"] = {
  create(api) {
    const st = { rpm: 1000, comp: true };
    if (api.ctrl) {
      const s = document.createElement("label");
      s.className = "ctl";
      s.innerHTML = '<span class="ctl-head">SPEED <b>1000 rpm</b></span><input type="range" min="200" max="1000" step="50" value="1000" aria-label="Motor speed in rpm" />';
      const inp = s.querySelector("input"), out = s.querySelector("b");
      inp.addEventListener("input", () => { st.rpm = +inp.value; out.textContent = inp.value + " rpm"; api.redraw(); });
      const c = document.createElement("label");
      c.className = "ctl ctl-check";
      c.innerHTML = '<input type="checkbox" checked aria-label="Dead time compensation" /><span>Dead time compensation</span>';
      c.querySelector("input").addEventListener("change", (e) => { st.comp = e.target.checked; api.redraw(); });
      api.ctrl.append(s, c);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.065;
        const comp = api.mini ? Math.floor(t / 4) % 2 === 0 : st.comp;
        const rpm = api.mini ? 1000 : st.rpm;
        const x0 = pad, x1 = w - pad, yMid = h * 0.5, A = h * 0.22;
        const f = 0.12 + (rpm / 1000) * 0.5;
        txt(ctx, "BLDC · 24 V · " + rpm + " RPM", x0, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, comp ? "COMP ON" : "COMP OFF", x1, 8 + fs * 1.3, { size: fs, color: comp ? C.blue : C.red, weight: 600, align: "right" });
        seg(ctx, x0, yMid, x1, yMid, "rgba(245,242,234,.14)", 1);
        const phases = [[0, C.red], [(-2 * Math.PI) / 3, C.blue], [(2 * Math.PI) / 3, C.white]];
        for (const [ph, col] of phases) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.6 + u * 0.6;
          ctx.beginPath();
          for (let i = 0; i <= 120; i++) {
            const tau = (i / 120) * 4;
            const y = yMid - Math.sin((t * f + tau) * Math.PI * 2 + ph) * A;
            const x = x0 + (i / 120) * (x1 - x0);
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
        const err = comp ? "0.0049" : "0.0271";
        txt(ctx, "ERR " + err + " A RMS @ 2 A", x0, h - fs * 1.2, { size: fs * 0.9, color: C.dim, weight: 500 });
        txt(ctx, "20 kHz FOC", x1, h - fs * 1.2, { size: fs * 0.9, color: C.blue, weight: 600, align: "right" });
      },
    };
  },
};

DEMOS["plc-can-motor-rig"] = {
  create(api) {
    const st = { state: "run" };
    if (api.ctrl) {
      const wrap = document.createElement("div");
      wrap.className = "ctl-btns";
      const mk = (label, cls, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mini-btn" + (cls ? " " + cls : "");
        b.textContent = label;
        b.addEventListener("click", () => { fn(); api.redraw(); });
        wrap.appendChild(b);
      };
      mk("Start", "", () => { if (st.state === "idle") st.state = "run"; });
      mk("Emergency stop", "is-red", () => { st.state = "estop"; });
      mk("Reset", "", () => { if (st.state === "estop") st.state = "idle"; });
      const note = document.createElement("p");
      note.className = "ctl-note";
      note.textContent = "A latched stop: releasing the emergency stop does not restart the motor. Only Reset, then Start.";
      api.ctrl.append(wrap, note);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), pad = w * 0.06;
        let state = st.state;
        if (api.mini) { const c = t % 7; state = c < 2.6 ? "run" : c < 5.4 ? "estop" : "idle"; }
        const col = state === "run" ? C.blue : state === "estop" ? C.red : C.dim;
        txt(ctx, "CAN 2.0A · 250 KBIT/S · 7 MSG · 1 DBC", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        const label = state === "run" ? "RUNNING" : state === "estop" ? "E-STOP LATCHED" : "IDLE";
        ctx.fillStyle = state === "run" ? "rgba(143,176,255,.14)" : state === "estop" ? "rgba(255,64,84,.16)" : "rgba(245,242,234,.07)";
        rr(ctx, pad, h * 0.23, Math.max(w * 0.42, fs * 13), fs * 2.3, 3);
        ctx.fill();
        txt(ctx, label, pad + fs * 0.9, h * 0.23 + fs * 1.6, { size: fs, color: col, weight: 600 });
        const yBus = h * 0.64;
        seg(ctx, pad, yBus, w - pad, yBus, state === "estop" ? "rgba(255,64,84,.4)" : "rgba(143,176,255,.3)", 2);
        const n = 7, fw = (w - pad * 2) / (n + 0.5), bh = h * 0.13;
        for (let i = 0; i < n; i++) {
          const x = pad + i * fw + fw * 0.15, bw = fw * 0.7;
          const pulse = state === "run" && (t * 2.2 + i / n) % 1 < 0.32;
          ctx.fillStyle = state === "run" ? (pulse ? C.blue : "rgba(143,176,255,.22)") : state === "estop" ? "rgba(255,64,84,.7)" : "rgba(245,242,234,.12)";
          rr(ctx, x, yBus - bh - 6, bw, bh, 2);
          ctx.fill();
          txt(ctx, String(i + 1), x + bw / 2, yBus + fs * 1.5, { size: fs * 0.85, color: C.dim, align: "center", weight: 500 });
        }
        const msg = state === "run" ? "DRIVE 2,000 RPM · SIMULATED REPLAY" : state === "estop" ? "DRIVE ENABLE BROKEN · LATCHED" : "IDLE · WAITING FOR START";
        txt(ctx, msg, pad, h - fs * 1.1, { size: fs * 0.86, color: state === "estop" ? C.red : C.dim, weight: 500 });
      },
    };
  },
};

DEMOS["fpga-uart-spi"] = {
  create(api) {
    const st = { regs: [0x00, 0x3c, 0xa5, 0x0f], last: -1, host: "UART", reg: 0, val: "5A", tWrite: -9 };
    if (api.ctrl) {
      const host = document.createElement("label");
      host.className = "ctl-input";
      host.innerHTML = '<span>Host</span><select aria-label="Bus host"><option>UART</option><option>SPI</option></select>';
      const reg = document.createElement("label");
      reg.className = "ctl-input";
      reg.innerHTML = '<span>Register</span><select aria-label="Register"><option value="0">R0</option><option value="1">R1</option><option value="2">R2</option><option value="3">R3</option></select>';
      const val = document.createElement("label");
      val.className = "ctl-input";
      val.innerHTML = '<span>Value (hex)</span><input type="text" maxlength="2" value="5A" aria-label="Byte value in hex" />';
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-btn is-red";
      btn.textContent = "Write to bank";
      host.querySelector("select").addEventListener("change", (e) => { st.host = e.target.value; api.redraw(); });
      reg.querySelector("select").addEventListener("change", (e) => { st.reg = +e.target.value; api.redraw(); });
      val.querySelector("input").addEventListener("input", (e) => { st.val = e.target.value; });
      btn.addEventListener("click", () => {
        const v = parseInt(st.val, 16);
        const input = val.querySelector("input");
        if (Number.isFinite(v) && v >= 0 && v <= 255) { st.regs[st.reg] = v; st.last = st.reg; st.tWrite = performance.now() / 1000; }
        else { input.value = st.val = "5A"; }
        api.redraw();
      });
      api.ctrl.append(host, reg, val, btn);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.06;
        txt(ctx, "UART ↔ SPI · ONE 4-REGISTER BANK", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        const bw = w * 0.2, bh = h * 0.16, bx1 = pad, bx2 = w - pad - bw, by = h * 0.2;
        const miniHost = Math.floor(t / 2) % 2 === 0 ? "UART" : "SPI";
        const curHost = api.mini ? miniHost : st.host;
        for (const [name, x, col] of [["UART", bx1, C.blue], ["SPI", bx2, C.red]]) {
          const on = curHost === name;
          ctx.fillStyle = on ? "rgba(143,176,255,.16)" : "rgba(245,242,234,.05)";
          rr(ctx, x, by, bw, bh, 3);
          ctx.fill();
          ctx.strokeStyle = on ? col : "rgba(245,242,234,.25)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          txt(ctx, name, x + bw / 2, by + bh / 2 + fs * 0.35, { size: fs, color: on ? C.white : C.dim, weight: 600, align: "center" });
        }
        const cols = 2, cw = w * 0.19, ch = h * 0.17, gap = w * 0.028;
        const gx = w / 2 - (cols * cw + gap) / 2, gy = h * 0.44;
        const activeHost = api.mini ? (miniHost === "UART" ? 0 : 1) : (st.host === "UART" ? 0 : 1);
        const activeIdx = api.mini ? Math.floor(t / 1.1) % 4 : st.last;
        const activeT = api.mini ? t % 1.1 : t - st.tWrite;
        seg(ctx, bx1 + bw / 2, by + bh, gx + cw / 2, gy, activeHost === 0 && activeT < 0.7 ? C.blue : "rgba(143,176,255,.24)", 1.5);
        seg(ctx, bx2 + bw / 2, by + bh, gx + cw + gap + cw / 2, gy, activeHost === 1 && activeT < 0.7 ? C.red : "rgba(255,64,84,.24)", 1.5);
        for (let i = 0; i < 4; i++) {
          const x = gx + (i % 2) * (cw + gap), y = gy + Math.floor(i / 2) * (ch + gap);
          const hot = i === activeIdx && activeT < 0.8;
          ctx.fillStyle = hot ? (activeHost === 0 ? "rgba(143,176,255,.22)" : "rgba(255,64,84,.2)") : "rgba(245,242,234,.06)";
          rr(ctx, x, y, cw, ch, 3);
          ctx.fill();
          ctx.strokeStyle = hot ? (activeHost === 0 ? C.blue : C.red) : "rgba(245,242,234,.24)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          txt(ctx, "R" + i, x + 5 * u, y + fs * 1.15, { size: fs * 0.8, color: C.dim, weight: 500 });
          const value = api.mini ? [0x00, 0x3c, 0xa5, 0x0f][i] : st.regs[i];
          txt(ctx, "0x" + value.toString(16).toUpperCase().padStart(2, "0"), x + cw / 2, y + ch * 0.72, { size: fs * 1.2, color: C.white, weight: 600, align: "center" });
        }
        txt(ctx, "438 CHECKS · 300/5,280 LUT4 · 59.82 MHz MAX vs 12 MHz", pad, h - fs * 1.1, { size: fs * 0.82, color: C.dim, weight: 500 });
      },
    };
  },
};

DEMOS["rtos-task-scheduler"] = {
  create(api) {
    const st = { load: 60, temp: 76.5, fan: 40, hist: [], acc: 0 };
    if (api.ctrl) {
      const s = document.createElement("label");
      s.className = "ctl";
      s.innerHTML = '<span class="ctl-head">WORKLOAD <b>60%</b></span><input type="range" min="20" max="100" step="5" value="60" aria-label="Workload percent" />';
      const inp = s.querySelector("input"), out = s.querySelector("b");
      inp.addEventListener("input", () => { st.load = +inp.value; out.textContent = inp.value + "%"; api.redraw(); });
      api.ctrl.appendChild(s);
    }
    function step(dt) {
      st.acc += dt;
      if (st.acc < 0.04) return;
      const d = st.acc;
      st.acc = 0;
      const load = api.mini ? 60 : st.load;
      const heat = 0.02 + 0.058 * load, cool = 0.07 * st.fan;
      st.temp = clamp(st.temp + d * (heat - cool), 20, 120);
      if (st.temp > 79) st.fan = st.fan === 40 ? 70 : 100;
      else if (st.temp < 75) st.fan = st.fan === 100 ? 70 : 40;
      st.hist.push({ temp: st.temp, fan: st.fan });
      if (st.hist.length > 300) st.hist.shift();
    }
    return {
      draw(ctx, w, h, t, dt) {
        step(dt);
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.065;
        const x0 = pad, x1 = w - pad, top = h * 0.25, bot = h * 0.8;
        const tMin = 70, tMax = 88;
        const yOf = (temp) => bot - ((temp - tMin) / (tMax - tMin)) * (bot - top);
        txt(ctx, "3 TASKS · 200 MS · 2 °C GUARD BAND", x0, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, st.temp.toFixed(1) + " °C", x1, 8 + fs * 1.4, { size: fs * 1.4, color: st.temp > 81 ? C.red : C.white, weight: 600, align: "right" });
        ctx.fillStyle = "rgba(143,176,255,.09)";
        ctx.fillRect(x0, yOf(79), x1 - x0, yOf(77) - yOf(79));
        seg(ctx, x0, yOf(79), x1, yOf(79), "rgba(143,176,255,.5)", 1);
        seg(ctx, x0, yOf(77), x1, yOf(77), "rgba(143,176,255,.25)", 1);
        txt(ctx, "79 °C", x1, yOf(79) - 5, { size: fs * 0.8, color: C.blue, align: "right" });
        txt(ctx, "77 °C", x1, yOf(77) - 5, { size: fs * 0.8, color: C.blue, align: "right" });
        const n = st.hist.length, span = 300;
        ctx.strokeStyle = "rgba(245,242,234,.48)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = x1 - ((n - 1 - i) / (span - 1)) * (x1 - x0);
          const y = bot - (st.hist[i].fan / 100) * (bot - top) * 0.42 - 2;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 2 + u * 0.6;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = x1 - ((n - 1 - i) / (span - 1)) * (x1 - x0);
          const y = yOf(clamp(st.hist[i].temp, tMin, tMax));
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
        txt(ctx, "FAN " + st.fan + "%", x0, h - fs * 1.1, { size: fs * 0.9, color: C.white, weight: 600 });
        txt(ctx, "PEAK 80.8 °C · 494 CHECKS · 3 SANITIZERS", x1, h - fs * 1.1, { size: fs * 0.8, color: C.dim, align: "right" });
      },
    };
  },
};

DEMOS["joint-cad-fea"] = {
  create(api) {
    const modes = [
      { label: "As drawn", gap: 0.2, note: "zero margin" },
      { label: "2× M3 clearance screws", gap: -0.1, note: "fails" },
      { label: "2 dowels + 6.6 mm hole", gap: 0.266, note: "holds" },
    ];
    const st = { mode: 0 };
    const tone = (g) => (g < 0 ? C.red : g === 0.2 ? C.white : C.blue);
    if (api.ctrl) {
      const set = document.createElement("fieldset");
      set.className = "ctl-fieldset";
      const leg = document.createElement("legend");
      leg.textContent = "Mounting at the bracket foot";
      set.appendChild(leg);
      modes.forEach((m, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mini-btn";
        b.textContent = m.label;
        b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
        b.addEventListener("click", () => {
          st.mode = i;
          Array.from(set.querySelectorAll("button")).forEach((x, j) => x.setAttribute("aria-pressed", String(j === i)));
          api.redraw();
        });
        set.appendChild(b);
      });
      api.ctrl.appendChild(set);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.06;
        const idx = api.mini ? Math.floor(t / 2.8) % 3 : st.mode;
        const m = modes[idx];
        const col = tone(m.gap);
        txt(ctx, "BRACKET FOOT CLEARANCE", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, m.label, pad, h * 0.25, { size: fs, color: col, weight: 600 });
        const cy = h * 0.58, cx = w * 0.26, rb = Math.min(w, h) * 0.1;
        ctx.strokeStyle = "rgba(245,242,234,.35)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - w * 0.12, cy - h * 0.17, w * 0.24, h * 0.34);
        ctx.beginPath();
        ctx.arc(cx, cy, rb, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, rb * 0.82, 0, Math.PI * 2);
        ctx.strokeStyle = C.blue;
        ctx.stroke();
        const bx = w * 0.5, bwMax = w * 0.4, y = cy;
        seg(ctx, bx, y - 18 * u, bx + bwMax, y - 18 * u, "rgba(245,242,234,.25)", 1);
        seg(ctx, bx, y, bx, y - 30 * u, "rgba(245,242,234,.4)", 1);
        const len = Math.min(1, Math.abs(m.gap) / 0.3) * bwMax;
        ctx.fillStyle = col;
        rr(ctx, m.gap < 0 ? bx - len : bx, y - 9 * u, len, 18 * u, 2);
        ctx.fill();
        seg(ctx, bx, y - 26 * u, bx, y + 14 * u, C.red, 1.5);
        txt(ctx, "0", bx, y + fs * 2.9, { size: fs * 0.8, color: C.dim, align: "center" });
        txt(ctx, (m.gap > 0 ? "+" : "") + m.gap.toFixed(3) + " mm", bx + bwMax, y - 26 * u, { size: fs * 1.3, color: col, weight: 600, align: "right" });
        txt(ctx, m.note.toUpperCase(), bx + bwMax, y + fs * 2.9, { size: fs * 0.9, color: col, weight: 600, align: "right" });
        txt(ctx, "FIRST MODE 73.37 Hz · MASS 0.194 kg · 6 × A3", pad, h - fs * 1.1, { size: fs * 0.82, color: C.dim });
      },
    };
  },
};

DEMOS["tandem-control-model"] = {
  create(api) {
    const blocks = [
      { name: "POSITION", desc: "Outer position cascade around the joint model." },
      { name: "VELOCITY", desc: "Velocity loop with back EMF and cross coupling feedforward." },
      { name: "CURRENT", desc: "Current loop with the twin's sample to actuation delay modelled." },
      { name: "PLANT", desc: "Rotor-frame plant, checked open loop against the twin's own plant." },
    ];
    const st = { active: 0 };
    if (api.ctrl) {
      const wrap = document.createElement("div");
      wrap.className = "ctl-btns";
      blocks.forEach((b, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mini-btn";
        btn.textContent = b.name;
        btn.setAttribute("aria-pressed", i === 0 ? "true" : "false");
        btn.addEventListener("click", () => {
          st.active = i;
          wrap.querySelectorAll("button").forEach((x, j) => x.setAttribute("aria-pressed", String(j === i)));
          api.redraw();
        });
        wrap.appendChild(btn);
      });
      const note = document.createElement("p");
      note.className = "ctl-note";
      note.textContent = "Xcos diagram = Python run to 1.0e−05 rad of position, on both gain sets. 68 tests.";
      api.ctrl.append(wrap, note);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.06;
        const active = api.mini ? Math.floor(t / 1.6) % 4 : st.active;
        txt(ctx, "POSITION → VELOCITY → CURRENT → PLANT", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        const n = 4, gap = w * 0.04, bw = (w - pad * 2 - gap * (n - 1)) / n, bh = h * 0.23, y = h * 0.3;
        for (let i = 0; i < n; i++) {
          const x = pad + i * (bw + gap);
          const on = i === active;
          ctx.fillStyle = on ? "rgba(143,176,255,.18)" : "rgba(245,242,234,.055)";
          rr(ctx, x, y, bw, bh, 3);
          ctx.fill();
          ctx.strokeStyle = on ? C.blue : "rgba(245,242,234,.26)";
          ctx.lineWidth = on ? 2 : 1.2;
          ctx.stroke();
          txt(ctx, blocks[i].name, x + bw / 2, y + bh / 2 + fs * 0.35, { size: Math.max(8, fs * 0.8), color: on ? C.white : C.dim, weight: 600, align: "center" });
          if (i < n - 1) {
            const ax = x + bw + 2, bx = x + bw + gap - 2, my = y + bh / 2;
            seg(ctx, ax, my, bx, my, on ? C.red : C.faint, 1.5);
            ctx.fillStyle = on ? C.red : C.faint;
            ctx.beginPath();
            ctx.moveTo(bx, my);
            ctx.lineTo(bx - 5 * u, my - 4 * u);
            ctx.lineTo(bx - 5 * u, my + 4 * u);
            ctx.closePath();
            ctx.fill();
          }
        }
        const p = (t * 0.45) % 1, px = pad + p * (w - pad * 2);
        ctx.fillStyle = C.red;
        ctx.beginPath();
        ctx.arc(px, y - 10 * u, 3.5 * u + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,64,84,.5)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(pad + bw * 0.5, y + bh);
        ctx.lineTo(pad + bw * 0.5, y + bh + h * 0.1);
        ctx.lineTo(pad + 3 * (bw + gap) + bw * 0.5, y + bh + h * 0.1);
        ctx.lineTo(pad + 3 * (bw + gap) + bw * 0.5, y + bh);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "500 " + (fs * 0.9) + "px " + MONO;
        const lines = wrapLines(ctx, blocks[active].desc, w - pad * 2);
        lines.slice(0, 2).forEach((ln, i) => txt(ctx, ln, pad, h * 0.72 + i * fs * 1.35, { size: fs * 0.9, color: C.dim }));
        txt(ctx, "DELAY · BACK EMF · CROSS COUPLING", pad, h - fs * 1.1, { size: fs * 0.82, color: C.blue, weight: 500 });
      },
    };
  },
};

DEMOS["predictive-maintenance-ml"] = {
  create(api) {
    const st = { miss: 60, fal: 10 };
    if (api.ctrl) {
      const mk = (key, label, def) => {
        const d = document.createElement("label");
        d.className = "ctl";
        d.innerHTML = '<span class="ctl-head">' + label + ' <b>' + def + '</b></span><input type="range" min="1" max="100" step="1" value="' + def + '" aria-label="' + label + '" />';
        const inp = d.querySelector("input"), out = d.querySelector("b");
        inp.addEventListener("input", () => { st[key] = +inp.value; out.textContent = inp.value; api.redraw(); });
        api.ctrl.appendChild(d);
      };
      mk("miss", "COST OF A MISSED FAILURE", 60);
      mk("fal", "COST OF A FALSE ALARM", 10);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.085;
        const miss = api.mini ? 60 + 40 * Math.sin(t * 0.7) : st.miss;
        const fal = api.mini ? 10 + 8 * (1 + Math.sin(t * 0.5 + 1)) : st.fal;
        const th = clamp(miss / (miss + Math.max(fal, 0.001)), 0, 1);
        const x0 = pad, x1 = w - pad, y0 = h * 0.22, y1 = h * 0.78;
        txt(ctx, "PRECISION-RECALL · SKETCH", x0, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, "THRESHOLD " + th.toFixed(2), x1, 8 + fs * 1.3, { size: fs, color: C.red, weight: 600, align: "right" });
        seg(ctx, x0, y1, x1, y1, "rgba(143,176,255,.3)", 1.5);
        seg(ctx, x0, y1, x0, y0, "rgba(143,176,255,.3)", 1.5);
        for (let k = 1; k <= 4; k++) seg(ctx, x0, y1 - (k / 4) * (y1 - y0), x1, y1 - (k / 4) * (y1 - y0), "rgba(143,176,255,.09)");
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 2 + u * 0.5;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const r = i / 60;
          const p = 0.97 - 0.55 * Math.pow(r, 1.9);
          const x = x0 + r * (x1 - x0), y = y1 - p * (y1 - y0);
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
        const recall = clamp(1 - th * 0.92, 0.02, 0.98);
        const prec = 0.97 - 0.55 * Math.pow(recall, 1.9);
        const mx = x0 + recall * (x1 - x0), my = y1 - prec * (y1 - y0);
        ctx.strokeStyle = "rgba(255,64,84,.45)";
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mx, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x0, my);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.red;
        ctx.beginPath();
        ctx.arc(mx, my, 5 * u + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = C.white;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        txt(ctx, "RECALL (SKETCH)", (x0 + x1) / 2, y1 + fs * 1.6, { size: fs * 0.82, color: C.dim, align: "center" });
        txt(ctx, "PRECISION", x0, y0 - 7, { size: fs * 0.8, color: C.dim });
        txt(ctx, "REAL: AP 0.773 · ROC AUC 0.952 · BASE RATE 0.020", x0, h - fs * 1.1, { size: fs * 0.82, color: C.white, weight: 500 });
      },
    };
  },
};
DEMOS["imu-robotic-arm"] = {
  create(api) {
    const st = { base: 90, shoulder: 105, elbow: 60, cur: { b: 90, s: 105, e: 60 } };
    if (api.ctrl) {
      const mk = (key, label, min, max, def) => {
        const d = document.createElement("label");
        d.className = "ctl";
        d.innerHTML = '<span class="ctl-head">' + label + ' <b>' + def + '°</b></span><input type="range" min="' + min + '" max="' + max + '" step="1" value="' + def + '" aria-label="' + label + ' angle in degrees" />';
        const inp = d.querySelector("input"), out = d.querySelector("b");
        inp.addEventListener("input", () => { st[key] = +inp.value; out.textContent = inp.value + "°"; api.redraw(); });
        api.ctrl.appendChild(d);
      };
      mk("base", "BASE YAW", 0, 180, 90);
      mk("shoulder", "SHOULDER", 20, 160, 105);
      mk("elbow", "ELBOW", 15, 140, 60);
    }
    return {
      draw(ctx, w, h, t, dt) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480;
        const target = api.mini
          ? { b: 90 + 50 * Math.sin(t * 0.6), s: 105 + 32 * Math.sin(t * 0.8 + 0.5), e: 70 + 38 * Math.sin(t * 0.9 + 1.4) }
          : { b: st.base, s: st.shoulder, e: st.elbow };
        const k = clamp(dt * 9, 0.02, 1);
        st.cur.b += (target.b - st.cur.b) * k;
        st.cur.s += (target.s - st.cur.s) * k;
        st.cur.e += (target.e - st.cur.e) * k;
        txt(ctx, "3-AXIS ARM · KINEMATICS SKETCH", w * 0.06, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        const ox = w * 0.38, oy = h * 0.82;
        const L1 = Math.min(h * 0.36, w * 0.21), L2 = Math.min(h * 0.3, w * 0.17), L3 = Math.min(h * 0.12, w * 0.07);
        const yaw = ((st.cur.b - 90) * Math.PI) / 180;
        ctx.strokeStyle = "rgba(143,176,255,.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(ox, oy, L1 * 0.34, L1 * 0.11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(143,176,255,.18)";
        rr(ctx, ox - 12 * u, oy - 16 * u, 24 * u, 20 * u, 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(143,176,255,.7)";
        ctx.stroke();
        const a1 = (st.cur.s * Math.PI) / 180;
        const reach = 0.9 + 0.1 * Math.cos(yaw);
        const x1 = ox + Math.cos(a1) * L1 * reach, y1 = oy - 16 * u - Math.sin(a1) * L1;
        const a2 = ((st.cur.s - st.cur.e) * Math.PI) / 180;
        const x2 = x1 + Math.cos(a2) * L2, y2 = y1 - Math.sin(a2) * L2;
        const a3 = a2 - 0.3;
        const x3 = x2 + Math.cos(a3) * L3, y3 = y2 - Math.sin(a3) * L3;
        const limb = (xa, ya, xb, yb, col) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(7, 10 * u);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(xa, ya);
          ctx.lineTo(xb, yb);
          ctx.stroke();
        };
        limb(ox, oy - 16 * u, x1, y1, C.red);
        limb(x1, y1, x2, y2, C.blue);
        limb(x2, y2, x3, y3, C.white);
        for (const [jx, jy] of [[x1, y1], [x2, y2]]) {
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.arc(jx, jy, 6 * u + 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = C.white;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        // gripper fingers
        const fa = 0.4;
        limb(x3, y3, x3 + Math.cos(a3 + fa) * L3 * 0.7, y3 - Math.sin(a3 + fa) * L3 * 0.7, C.white);
        limb(x3, y3, x3 + Math.cos(a3 - fa) * L3 * 0.7, y3 - Math.sin(a3 - fa) * L3 * 0.7, C.white);
        // HUD readout panel
        ctx.fillStyle = "rgba(10,13,21,.9)";
        rr(ctx, w * 0.68, h * 0.2, w * 0.3, h * 0.62, 4);
        ctx.fill();
        ctx.strokeStyle = "rgba(143,176,255,.28)";
        ctx.lineWidth = 1;
        ctx.stroke();
        const rx = w * 0.72;
        txt(ctx, "BASE", rx, h * 0.3, { size: fs * 0.78, color: C.dim });
        txt(ctx, Math.round(st.cur.b) + "°", rx, h * 0.3 + fs * 1.5, { size: fs * 1.2, color: C.blue, weight: 600 });
        txt(ctx, "SHOULDER", rx, h * 0.5, { size: fs * 0.78, color: C.dim });
        txt(ctx, Math.round(st.cur.s) + "°", rx, h * 0.5 + fs * 1.5, { size: fs * 1.2, color: C.red, weight: 600 });
        txt(ctx, "ELBOW", rx, h * 0.7, { size: fs * 0.78, color: C.dim });
        txt(ctx, Math.round(st.cur.e) + "°", rx, h * 0.7 + fs * 1.5, { size: fs * 1.2, color: C.white, weight: 600 });
        txt(ctx, "STM32F103 · MPU-6050 · SG90 · FREERTOS", w * 0.06, h - fs * 1.1, { size: fs * 0.8, color: C.dim });
      },
    };
  },
};

DEMOS["dc-circuit-analyzer"] = {
  create(api) {
    const st = { R1: 1000, R2: 2000, R3: 1000, R4: 1000, R5: 1000, Vs: 5 };
    const solve = () => {
      const { R1, R2, R3, R4, R5, Vs } = st;
      const a = 1 / R1 + 1 / R3 + 1 / R5, b = -1 / R5, c = -1 / R5, d = 1 / R2 + 1 / R4 + 1 / R5;
      const e = Vs / R1, f = Vs / R2;
      const det = a * d - b * c;
      if (!Number.isFinite(det) || Math.abs(det) < 1e-18) return null;
      const VA = (e * d - b * f) / det, VB = (a * f - e * c) / det;
      return { VA, VB, Vab: VA - VB, I5: (VA - VB) / R5, res: (VA - Vs) / R1 + VA / R3 + (VA - VB) / R5 };
    };
    if (api.ctrl) {
      const wrap = document.createElement("div");
      wrap.className = "ctl-btns";
      wrap.style.flexWrap = "wrap";
      const mk = (key, label, unit, min, max, step) => {
        const d = document.createElement("label");
        d.className = "ctl-input";
        d.style.flex = "1 1 72px";
        d.innerHTML = '<span>' + label + ' (' + unit + ')</span><input type="number" inputmode="decimal" min="' + min + '" max="' + max + '" step="' + step + '" value="' + st[key] + '" aria-label="' + label + ' in ' + unit + '" />';
        const inp = d.querySelector("input");
        inp.addEventListener("input", () => {
          const v = parseFloat(inp.value);
          if (Number.isFinite(v) && v > 0) { st[key] = v; api.redraw(); }
        });
        wrap.appendChild(d);
      };
      mk("R1", "R1", "Ω", 100, 100000, 100);
      mk("R2", "R2", "Ω", 100, 100000, 100);
      mk("R3", "R3", "Ω", 100, 100000, 100);
      mk("R4", "R4", "Ω", 100, 100000, 100);
      mk("R5", "R5", "Ω", 100, 100000, 100);
      mk("Vs", "Vs", "V", 0.5, 24, 0.5);
      const note = document.createElement("p");
      note.className = "ctl-note";
      note.textContent = "Real modified nodal analysis in the browser. Default bridge: 1k, 2k, 1k, 1k, 1k with a 5 V source. Same method as the C++17 tool.";
      api.ctrl.append(wrap, note);
    }
    const fmtR = (v) => (v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + "k" : String(Math.round(v)));
    const fmtV = (v) => (Math.abs(v) < 0.0005 ? "0.00" : v.toFixed(3));
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.06;
        const s = solve() || st;
        const sx = pad + w * 0.06, tx = w * 0.5, ax = w * 0.3, bx = w * 0.7;
        const ty = h * 0.25, gy = h * 0.79, my = h * 0.52;
        txt(ctx, "DC BRIDGE · MODIFIED NODAL ANALYSIS", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, "R1 " + fmtR(st.R1), ax - w * 0.02, ty + h * 0.1, { size: fs * 0.76, color: C.dim, align: "right" });
        txt(ctx, "R2 " + fmtR(st.R2), bx + w * 0.03, ty + h * 0.1, { size: fs * 0.76, color: C.dim });
        txt(ctx, "R3 " + fmtR(st.R3), ax - w * 0.02, gy - h * 0.08, { size: fs * 0.76, color: C.dim, align: "right" });
        txt(ctx, "R4 " + fmtR(st.R4), bx + w * 0.03, gy - h * 0.08, { size: fs * 0.76, color: C.dim });
        txt(ctx, "R5 " + fmtR(st.R5), tx, my + fs * 1.7, { size: fs * 0.76, color: C.dim, align: "center" });
        // source
        seg(ctx, sx, ty, tx, ty, "rgba(143,176,255,.5)", 2);
        seg(ctx, sx, gy, tx, gy, "rgba(143,176,255,.5)", 2);
        seg(ctx, sx, ty, sx, my - h * 0.05, "rgba(143,176,255,.5)", 2);
        seg(ctx, sx, my + h * 0.05, sx, gy, "rgba(143,176,255,.5)", 2);
        seg(ctx, sx - w * 0.035, my - h * 0.025, sx + w * 0.035, my - h * 0.025, C.white, 2);
        seg(ctx, sx - w * 0.02, my + h * 0.025, sx + w * 0.02, my + h * 0.025, C.white, 2);
        txt(ctx, "Vs " + st.Vs + " V", sx, my - h * 0.085, { size: fs * 0.78, color: C.white, align: "center", weight: 600 });
        // diamond edges
        const edges = [[tx, ty, ax, my], [tx, ty, bx, my], [ax, my, tx, gy], [bx, my, tx, gy], [ax, my, bx, my]];
        for (const [x1, y1, x2, y2] of edges) seg(ctx, x1, y1, x2, y2, "rgba(143,176,255,.55)", 2);
        // nodes
        for (const [nx, ny, name, val, col, al] of [[ax, my, "A", s.VA, C.blue, "right"], [bx, my, "B", s.VB, C.blue, "left"]]) {
          ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(nx, ny, 5.5 * u + 2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = C.white; ctx.lineWidth = 1.6; ctx.stroke();
          txt(ctx, name + " " + fmtV(val) + " V", nx + (al === "right" ? -14 * u : 14 * u), ny - 12 * u, { size: fs * 0.8, color: C.blue, weight: 600, align: al });
        }
        // bridge current glow
        const glow = 0.5 + 0.5 * Math.sin(t * 3);
        ctx.fillStyle = "rgba(255,64,84," + (0.25 + 0.4 * glow).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(tx, my, 4 * u + 2, 0, Math.PI * 2); ctx.fill();
        txt(ctx, "VAB " + (s.Vab >= 0 ? "+" : "") + s.Vab.toFixed(3) + " V", tx, my - 12 * u, { size: fs * 0.8, color: C.red, weight: 600, align: "center" });
        txt(ctx, "I(R5) " + (s.I5 * 1000).toFixed(3) + " mA", tx, my + fs * 3.1, { size: fs * 0.76, color: C.dim, align: "center" });
        txt(ctx, "KCL " + Math.abs(s.res || 0).toExponential(1) + " A · 153 CHECKS", pad, h - fs * 1.1, { size: fs * 0.8, color: C.white, weight: 500 });
      },
    };
  },
};

DEMOS["parallax-research"] = {
  create(api) {
    const st = { tx: 0.5, ty: 0.5, x: 0.5, y: 0.5 };
    if (!api.mini) {
      api.el.addEventListener("pointermove", (e) => {
        const r = api.el.getBoundingClientRect();
        st.tx = clamp((e.clientX - r.left) / r.width, 0, 1);
        st.ty = clamp((e.clientY - r.top) / r.height, 0, 1);
      });
      api.el.addEventListener("pointerleave", () => { st.tx = 0.5; st.ty = 0.5; });
    }
    return {
      draw(ctx, w, h, t, dt) {
        screen(ctx, w, h);
        const fs = fz(w);
        const tx = api.mini ? 0.5 + 0.3 * Math.sin(t * 0.5) : st.tx;
        const ty = api.mini ? 0.5 + 0.18 * Math.cos(t * 0.4) : st.ty;
        const k = clamp(dt * 6, 0.02, 1);
        st.x += (tx - st.x) * k;
        st.y += (ty - st.y) * k;
        const dx = st.x - 0.5, dy = st.y - 0.5;
        for (let j = 0; j < 5; j++) {
          for (let i = 0; i < 9; i++) {
            const bx = ((i + 0.5) / 9) * w + dx * w * 0.16 * (1 + j * 0.08);
            const by = ((j + 0.5) / 5) * h + dy * h * 0.12;
            ctx.fillStyle = "rgba(143,176,255,.55)";
            ctx.beginPath();
            ctx.arc(((bx % w) + w) % w, clamp(by, 0, h), 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        for (let j = 0; j < 3; j++) {
          for (let i = 0; i < 6; i++) {
            const bx = ((i + 0.5) / 6) * w - dx * w * 0.3;
            const by = ((j + 0.5) / 3) * h - dy * h * 0.18;
            ctx.strokeStyle = "rgba(255,64,84,.65)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(((bx % w) + w) % w, clamp(by, 0, h), 5 + j * 2.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        const ox = st.x * w, oy = st.y * h;
        seg(ctx, ox, oy - 12, ox, oy + 12, C.white, 1.4);
        seg(ctx, ox - 12, oy, ox + 12, oy, C.white, 1.4);
        ctx.strokeStyle = C.white;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.stroke();
        txt(ctx, "PARALLAX RESEARCH GROUP", w * 0.06, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, "TECHNOLOGY DESK · DAILY BRIEF", w * 0.06, h - fs * 1.1, { size: fs * 0.84, color: C.blue, weight: 600 });
        txt(ctx, api.mini ? "WHERE YOU STAND CHANGES THE VIEW" : "MOVE YOUR POINTER", w - w * 0.06, h - fs * 1.1, { size: fs * 0.8, color: C.dim, align: "right" });
      },
    };
  },
};

DEMOS["clearshift"] = {
  create(api) {
    const st = { urgent: true };
    if (api.ctrl) {
      const c = document.createElement("label");
      c.className = "ctl ctl-check";
      c.innerHTML = '<input type="checkbox" checked aria-label="Flag handoff as needs attention" /><span>Flag as needs attention</span>';
      c.querySelector("input").addEventListener("change", (e) => { st.urgent = e.target.checked; api.redraw(); });
      const note = document.createElement("p");
      note.className = "ctl-note";
      note.textContent = "Sample content from the real app screenshot. In the live app, the Claude API writes the plain English summary.";
      api.ctrl.append(c, note);
    }
    return {
      draw(ctx, w, h) {
        screen(ctx, w, h);
        const fs = Math.max(8, Math.min(12, w * 0.022));
        const urgent = api.mini ? true : st.urgent;
        const cx = w * 0.04, cy = h * 0.11, cw = w * 0.92, ch = h * 0.8;
        ctx.fillStyle = "#f4f1e9";
        rr(ctx, cx, cy, cw, ch, 6);
        ctx.fill();
        ctx.strokeStyle = "#c9142b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy + 2);
        ctx.lineTo(cx + cw - 8, cy + 2);
        ctx.stroke();
        const pad = cx + cw * 0.05;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#10131c";
        ctx.font = "600 " + (fs * 0.92) + "px " + MONO;
        ctx.fillText("CLEARSHIFT · SHIFT HANDOFF", pad, cy + ch * 0.15);
        ctx.fillStyle = "#5b6070";
        ctx.font = "500 " + (fs * 0.8) + "px " + MONO;
        ctx.fillText("SARAH K. · SAT, JUN 14", pad, cy + ch * 0.27);
        const badge = urgent ? "NEEDS ATTENTION" : "ROUTINE";
        ctx.font = "600 " + (fs * 0.78) + "px " + MONO;
        const bw = ctx.measureText(badge).width + 14;
        ctx.fillStyle = urgent ? "#f9dfe1" : "#e6ecfb";
        rr(ctx, cx + cw - cw * 0.05 - bw, cy + ch * 0.11, bw, fs * 1.9, 8);
        ctx.fill();
        ctx.fillStyle = urgent ? "#a81024" : "#1b47c8";
        ctx.fillText(badge, cx + cw - cw * 0.05 - bw + 7, cy + ch * 0.11 + fs * 1.3);
        const colGap = cw * 0.06, innerW = cw - cw * 0.1;
        const twoCols = w >= 430;
        const colW = twoCols ? (innerW - colGap) / 2 : innerW;
        const blocks = [
          { head: "WHAT HAPPENED", body: "Client in room 4 had a difficult episode around 2pm. De-escalated with support. Family was called and updated." },
          { head: "OPEN ITEMS", body: "Follow-up call with family tomorrow. Incident form still needs to be completed." },
        ];
        let y = cy + ch * 0.42;
        if (twoCols) {
          blocks.forEach((b, i) => {
            const bx = pad + i * (colW + colGap);
            ctx.fillStyle = "#c9142b";
            ctx.font = "600 " + (fs * 0.72) + "px " + MONO;
            ctx.fillText(b.head, bx, y);
            ctx.fillStyle = "#1c2130";
            ctx.font = "400 " + fs + "px \"IBM Plex Sans\", sans-serif";
            let yy = y + fs * 1.35;
            for (const ln of wrapLines(ctx, b.body, colW).slice(0, 4)) { ctx.fillText(ln, bx, yy); yy += fs * 1.25; }
          });
        } else {
          blocks.forEach((b) => {
            if (y > cy + ch * 0.9) return;
            ctx.fillStyle = "#c9142b";
            ctx.font = "600 " + (fs * 0.72) + "px " + MONO;
            ctx.fillText(b.head, pad, y);
            y += fs * 1.25;
            ctx.fillStyle = "#1c2130";
            ctx.font = "400 " + fs + "px \"IBM Plex Sans\", sans-serif";
            for (const ln of wrapLines(ctx, b.body, colW)) { if (y > cy + ch * 0.94) break; ctx.fillText(ln, pad, y); y += fs * 1.2; }
            y += fs * 0.4;
          });
        }
      },
    };
  },
};

DEMOS["sentinel"] = {
  create(api) {
    const st = { start: null };
    if (api.ctrl) {
      const wrap = document.createElement("div");
      wrap.className = "ctl-btns";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-btn is-red";
      btn.textContent = "Run /sentinel";
      btn.addEventListener("click", () => { st.start = performance.now() / 1000; api.redraw(); });
      wrap.appendChild(btn);
      const note = document.createElement("p");
      note.className = "ctl-note";
      note.textContent = "Sketch of the knowledge graph walk. Real agent: GitLab Orbit and the Duo Agent Platform; posts an impact brief in under a minute.";
      api.ctrl.append(wrap, note);
    }
    const nodes = [
      { name: "FILES", fx: 0.34, fy: 0.25 },
      { name: "IMPORTS", fx: 0.66, fy: 0.27 },
      { name: "DEFS", fx: 0.75, fy: 0.58 },
      { name: "PIPELINES", fx: 0.5, fy: 0.73 },
      { name: "VULNS", fx: 0.22, fy: 0.58 },
    ];
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480;
        let elapsed;
        if (api.mini) elapsed = t % 5;
        else if (st.start == null) elapsed = 99;
        else elapsed = ((t - st.start) % 100 + 100) % 100;
        const walk = 2.4;
        const p = elapsed < walk ? elapsed / walk : 1;
        txt(ctx, "/SENTINEL · RULE REPLAY", w * 0.06, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        const cx = w * 0.5, cy = h * 0.5;
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i], b = nodes[(i + 1) % nodes.length];
          seg(ctx, a.fx * w, a.fy * h, b.fx * w, b.fy * h, "rgba(143,176,255,.22)", 1.2);
        }
        ctx.fillStyle = "rgba(245,242,234,.08)";
        rr(ctx, cx - w * 0.09, cy - h * 0.085, w * 0.18, h * 0.17, 4);
        ctx.fill();
        ctx.strokeStyle = "rgba(245,242,234,.35)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        txt(ctx, "MR", cx, cy + fs * 0.35, { size: fs, color: C.white, weight: 600, align: "center" });
        nodes.forEach((n, i) => {
          const nx = n.fx * w, ny = n.fy * h;
          const visited = p * nodes.length > i;
          const activeNode = visited && p * nodes.length < i + 1.15;
          seg(ctx, cx, cy, nx, ny, visited ? "rgba(143,176,255,.5)" : "rgba(143,176,255,.16)", visited ? 1.6 : 1);
          ctx.fillStyle = visited ? (activeNode ? C.blue : "rgba(143,176,255,.28)") : "rgba(245,242,234,.08)";
          ctx.beginPath();
          ctx.arc(nx, ny, (activeNode ? 9 : 6.5) * u + 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = visited ? C.blue : "rgba(245,242,234,.35)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          txt(ctx, n.name, nx, ny + fs * 1.95, { size: fs * 0.76, color: visited ? C.white : C.dim, weight: 600, align: "center" });
        });
        if (p >= 1) {
          ctx.fillStyle = "rgba(255,64,84,.14)";
          rr(ctx, w * 0.26, h * 0.86, w * 0.48, fs * 2.2, 3);
          ctx.fill();
          txt(ctx, "IMPACT BRIEF POSTED · < 60 S", cx, h * 0.86 + fs * 1.5, { size: fs * 0.8, color: C.red, weight: 600, align: "center" });
        } else {
          txt(ctx, "STREAMING " + Math.round(p * 100) + "% · SAMPLE DATA", cx, h * 0.9, { size: fs * 0.8, color: C.dim, align: "center" });
        }
      },
    };
  },
};

DEMOS["clause-check"] = {
  create(api) {
    const st = { chars: 0, flash: -9 };
    if (api.ctrl) {
      const ta = document.createElement("textarea");
      ta.className = "ctl-textarea";
      ta.maxLength = 2000;
      ta.placeholder = "Type or paste anything here. Nothing leaves this page.";
      ta.setAttribute("aria-label", "Local text box: text stays in your browser");
      ta.addEventListener("input", () => { st.chars = ta.value.length; api.redraw(); });
      const wrap = document.createElement("div");
      wrap.className = "ctl-btns";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-btn is-red";
      btn.textContent = "Simulate upload attempt";
      btn.addEventListener("click", () => { st.flash = performance.now() / 1000; api.redraw(); });
      wrap.appendChild(btn);
      const note = document.createElement("p");
      note.className = "ctl-note";
      note.textContent = "This page has no backend. The real Clause Check uses a Content Security Policy that blocks network requests in the browser.";
      api.ctrl.append(ta, wrap, note);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), pad = w * 0.06;
        const flash = !api.mini && performance.now() / 1000 - st.flash < 2;
        txt(ctx, "BROWSER ONLY · NETWORK OUT", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, "0", w - pad, 8 + fs * 1.9, { size: fs * 1.8, color: C.blue, weight: 600, align: "right" });
        txt(ctx, "REQUESTS", w - pad, 8 + fs * 2.8, { size: fs * 0.76, color: C.dim, align: "right" });
        const bx = pad, by = h * 0.3, bw = w * 0.42, bh = h * 0.4;
        ctx.fillStyle = "rgba(245,242,234,.06)";
        rr(ctx, bx, by, bw, bh, 4);
        ctx.fill();
        ctx.strokeStyle = "rgba(245,242,234,.3)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        txt(ctx, "BROWSER", bx + bw / 2, by + bh / 2 + fs * 0.35, { size: fs, color: C.white, weight: 600, align: "center" });
        const chars = api.mini ? 120 + 90 * (1 + Math.sin(t * 1.6)) : st.chars;
        const barW = bw * 0.8, fill = clamp(chars / 1000, 0, 1) * barW;
        ctx.fillStyle = "rgba(245,242,234,.12)";
        rr(ctx, bx + bw * 0.1, by + bh + fs * 1.2, barW, fs * 0.6, 2);
        ctx.fill();
        ctx.fillStyle = C.blue;
        rr(ctx, bx + bw * 0.1, by + bh + fs * 1.2, Math.max(2, fill), fs * 0.6, 2);
        ctx.fill();
        txt(ctx, "LOCAL BUFFER " + Math.round(chars) + " CH", bx + bw * 0.1, by + bh + fs * 2.7, { size: fs * 0.74, color: C.dim });
        const wx = w * 0.64, wy = h * 0.58, ww = w * 0.055, wh = h * 0.34;
        ctx.fillStyle = flash ? C.red : "rgba(245,242,234,.25)";
        rr(ctx, wx, wy - wh / 2, ww, wh, 2);
        ctx.fill();
        seg(ctx, bx + bw, h * 0.52, wx, h * 0.52, flash ? C.red : "rgba(143,176,255,.3)", 2);
        if (flash) {
          txt(ctx, "BLOCKED · CSP", w - pad, h * 0.52 + fs * 0.35, { size: fs, color: C.red, weight: 600, align: "right" });
        } else {
          const px = bx + bw + ((t * 0.22) % 1) * (wx - bx - bw);
          ctx.fillStyle = C.red;
          ctx.beginPath();
          ctx.arc(px, h * 0.52, 3.5, 0, Math.PI * 2);
          ctx.fill();
          txt(ctx, "NO SERVER", w - pad, h * 0.52 + fs * 0.35, { size: fs * 0.84, color: C.dim, align: "right" });
        }
        txt(ctx, "31 PATTERNS · 0 DEPENDENCIES · 40 KB · CSP", pad, h - fs * 1.1, { size: fs * 0.8, color: C.white, weight: 500 });
      },
    };
  },
};

DEMOS["heat-management-system"] = {
  create(api) {
    const st = { load: 60, inverted: false, temp: 35, fan: 54, hist: [], acc: 0 };
    if (api.ctrl) {
      const s = document.createElement("label");
      s.className = "ctl";
      s.innerHTML = '<span class="ctl-head">HEAT LOAD <b>60%</b></span><input type="range" min="20" max="100" step="5" value="60" aria-label="Heat load percent" />';
      const inp = s.querySelector("input"), out = s.querySelector("b");
      inp.addEventListener("input", () => { st.load = +inp.value; out.textContent = inp.value + "%"; api.redraw(); });
      const c = document.createElement("label");
      c.className = "ctl ctl-check";
      c.innerHTML = '<input type="checkbox" aria-label="Inverted PWM logic, the bug" /><span>Inverted PWM logic (the bug)</span>';
      c.querySelector("input").addEventListener("change", (e) => { st.inverted = e.target.checked; api.redraw(); });
      api.ctrl.append(s, c);
    }
    const reset = () => { st.temp = 35; st.fan = 54; st.hist = []; st.acc = 0; };
    const step = (dt, t) => {
      if (api.mini && t % 12 < 0.06) reset();
      st.acc += dt;
      if (st.acc < 0.04) return;
      const d = st.acc;
      st.acc = 0;
      const inv = api.mini ? Math.floor((t % 12) / 6) === 1 : st.inverted;
      const load = api.mini ? 60 : st.load;
      const heat = 1.0 + 0.035 * load;
      const wanted = clamp((st.temp - 32) * 18, 0, 100);
      const duty = inv ? 100 - wanted : wanted;
      st.fan = duty;
      st.temp = clamp(st.temp + d * (heat - 0.055 * duty), 20, 70);
      st.hist.push(st.temp);
      if (st.hist.length > 300) st.hist.shift();
    };
    return {
      draw(ctx, w, h, t, dt) {
        step(dt, t);
        screen(ctx, w, h);
        const fs = fz(w), u = w / 480, pad = w * 0.06;
        const inv = api.mini ? Math.floor((t % 12) / 6) === 1 : st.inverted;
        const x0 = pad, x1 = w * 0.6, top = h * 0.26, bot = h * 0.78;
        const tMin = 30, tMax = 45;
        const yOf = (v) => bot - ((v - tMin) / (tMax - tMin)) * (bot - top);
        txt(ctx, "ARDUINO UNO · TMP36 · PMOS FAN DRIVER", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        ctx.fillStyle = "rgba(143,176,255,.12)";
        ctx.fillRect(x0, yOf(37), x1 - x0, yOf(33) - yOf(37));
        seg(ctx, x0, yOf(35), x1, yOf(35), "rgba(143,176,255,.55)", 1);
        txt(ctx, "TARGET 35 °C ± 2", x0, yOf(37) - 5, { size: fs * 0.76, color: C.blue });
        const n = st.hist.length, span = 300;
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 2 + u * 0.5;
        ctx.beginPath();
        let broke = false;
        for (let i = 0; i < n; i++) {
          const x = x1 - ((n - 1 - i) / (span - 1)) * (x1 - x0);
          const v = st.hist[i];
          if (v > tMax) { broke = true; break; }
          const y = yOf(v);
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
        if (broke) txt(ctx, "OUT OF BAND", x1, yOf(tMax) - 5, { size: fs * 0.8, color: C.red, weight: 600, align: "right" });
        // right panel
        const rx = w * 0.68;
        txt(ctx, st.temp.toFixed(1) + " °C", rx, h * 0.36, { size: fs * 1.9, color: Math.abs(st.temp - 35) > 2 ? C.red : C.white, weight: 600 });
        txt(ctx, "FAN " + Math.round(st.fan) + "%", rx, h * 0.47, { size: fs, color: C.blue, weight: 600 });
        const fx = rx + fs * 2.2, fy = h * 0.64, fr = Math.min(w, h) * 0.09;
        ctx.strokeStyle = "rgba(245,242,234,.35)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.stroke();
        const rot = t * (0.4 + (st.fan / 100) * 14);
        for (let b = 0; b < 4; b++) {
          const a = rot + (b * Math.PI) / 2;
          ctx.strokeStyle = st.fan > 5 ? C.white : "rgba(245,242,234,.25)";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + Math.cos(a) * fr * 0.82, fy + Math.sin(a) * fr * 0.82);
          ctx.stroke();
        }
        // LED strip
        for (let i = 0; i < 8; i++) {
          const ok = Math.abs(st.temp - 35) <= 2;
          ctx.fillStyle = ok ? (i % 2 ? C.blue : "#5f80d8") : C.red;
          ctx.beginPath();
          ctx.arc(rx + i * (fs * 1.9), h * 0.8, fs * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        txt(ctx, "MTE301 · BUG: INVERTED PWM LOGIC FROM PMOS DRIVER", pad, h - fs * 1.1, { size: fs * 0.74, color: C.dim });
        txt(ctx, inv ? "INVERTED" : "PWM OK", w - pad, h - fs * 1.1, { size: fs * 0.8, color: inv ? C.red : C.blue, weight: 600, align: "right" });
      },
    };
  },
};

DEMOS["smart-parking-assistant"] = {
  create(api) {
    const st = { dist: 60 };
    if (api.ctrl) {
      const d = document.createElement("label");
      d.className = "ctl";
      d.innerHTML = '<span class="ctl-head">DISTANCE <b>60 cm</b></span><input type="range" min="5" max="100" step="1" value="60" aria-label="Distance to obstacle in centimetres" />';
      const inp = d.querySelector("input"), out = d.querySelector("b");
      inp.addEventListener("input", () => { st.dist = +inp.value; out.textContent = inp.value + " cm"; api.redraw(); });
      api.ctrl.appendChild(d);
    }
    return {
      draw(ctx, w, h, t) {
        screen(ctx, w, h);
        const fs = fz(w), pad = w * 0.06;
        const dist = api.mini ? clamp(52 + 44 * Math.sin(t * 0.8), 5, 100) : st.dist;
        txt(ctx, "ULTRASONIC · 5 TO 100 CM", pad, 8 + fs * 1.3, { size: fs, color: C.white, weight: 600 });
        txt(ctx, Math.round(dist) + " cm", w - pad, 8 + fs * 1.4, { size: fs * 1.3, color: dist < 25 ? C.red : C.white, weight: 600, align: "right" });
        const period = 0.12 + (dist / 100) * 0.9;
        const ph = (t % period) / period;
        if (ph < 0.35) txt(ctx, "● BEEP", w - pad, 8 + fs * 2.7, { size: fs * 0.8, color: C.red, weight: 600, align: "right" });
        const yCar = h * 0.53;
        const wallX = w - pad - w * 0.07;
        ctx.fillStyle = "rgba(245,242,234,.1)";
        rr(ctx, pad, yCar - h * 0.15, w * 0.2, h * 0.3, 6);
        ctx.fill();
        ctx.strokeStyle = "rgba(245,242,234,.4)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        txt(ctx, "CAR", pad + w * 0.1, yCar + fs * 0.35, { size: fs * 0.78, color: C.dim, align: "center" });
        ctx.fillStyle = "rgba(255,64,84,.38)";
        rr(ctx, wallX, h * 0.25, w * 0.035, h * 0.55, 2);
        ctx.fill();
        const sensorX = pad + w * 0.2;
        const reach = (dist / 100) * (wallX - sensorX - 10);
        for (let i = 1; i <= 4; i++) {
          const r = (i / 4) * reach;
          ctx.strokeStyle = "rgba(143,176,255," + (0.55 - i * 0.1).toFixed(2) + ")";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sensorX, yCar, r, -0.5, 0.5);
          ctx.stroke();
        }
        const segs = 6, bw = (w - pad * 2 - (segs - 1) * 8) / segs, by = h * 0.8, bh = h * 0.055;
        const level = dist <= 12 ? 6 : dist < 25 ? 5 : dist < 40 ? 4 : dist < 55 ? 3 : dist < 75 ? 2 : 1;
        for (let i = 0; i < segs; i++) {
          const on = i < level;
          ctx.fillStyle = on ? (i >= 4 ? C.red : i >= 2 ? C.blue : C.white) : "rgba(245,242,234,.1)";
          rr(ctx, pad + i * (bw + 8), by, bw, bh, 2);
          ctx.fill();
        }
        txt(ctx, "95% ACCURACY · LOOP < 50 MS · 65 → 88% RELIABILITY", pad, h - fs * 1.1, { size: fs * 0.76, color: C.dim });
      },
    };
  },
};
DEMOS["motor-test-rig"] = {
  create(api) {
    const series = {
      current: [0.006, 0.679, 1.074, 1.743, 2.649, 3.838],
      temp: [25.0, 27.1, 29.3, 32.3, 37.5, 47.1],
      torque: [0.0005, 0.0053, 0.0215, 0.0474, 0.0837, 0.1313],
    };
    let cycle = 0;
    return {
      draw(ctx, w, h, t, dt) {
        cycle = (cycle + dt) % 9.6;
        const p = Math.min(1, cycle / 7.2);
        const step = Math.min(5, Math.floor(p * 6));
        screen(ctx, w, h);
        const pad = Math.max(16, w * 0.05);
        const fs = clamp(w * 0.025, 9, 13);
        txt(ctx, api.mini ? "MOTOR TEST RIG" : "MOTOR TEST RIG · STEP TEST · MOCK CAPTURE", pad, pad + fs, { size: fs, color: C.white, weight: 600 });
        const top = pad + fs * 2.1, bottom = h - pad - fs * 1.7;
        const lanes = [
          { name: "CURRENT", key: "current", color: C.red, min: 0, max: 4.2 },
          { name: "TEMP", key: "temp", color: C.blue, min: 20, max: 55 },
          { name: "TORQUE", key: "torque", color: "#f0c56a", min: 0, max: 0.16 },
        ];
        const gap = Math.max(5, h * 0.018);
        const laneH = (bottom - top - gap * 2) / 3;
        const chartX = pad + fs * 4.6, chartW = w - chartX - pad;
        for (let i = 0; i < lanes.length; i++) {
          const ln = lanes[i];
          const y0 = top + i * (laneH + gap);
          ctx.fillStyle = "rgba(6,10,26,.72)";
          ctx.fillRect(chartX, y0, chartW, laneH);
          ctx.strokeStyle = "rgba(134,170,255,.18)";
          ctx.lineWidth = 1;
          ctx.strokeRect(chartX + 0.5, y0 + 0.5, chartW - 1, laneH - 1);
          txt(ctx, ln.name, pad, y0 + laneH * 0.45, { size: fs * 0.68, color: ln.color, weight: 600 });
          ctx.strokeStyle = ln.color;
          ctx.lineWidth = Math.max(1.4, fs * 0.15);
          ctx.beginPath();
          const vals = series[ln.key];
          const segW = chartW / 6;
          for (let s = 0; s < 6; s++) {
            if (p * 6 <= s) break;
            const frac = (vals[s] - ln.min) / (ln.max - ln.min);
            const y = y0 + laneH - 5 - clamp(frac, 0, 1) * (laneH - 10);
            const xa = chartX + s * segW + 2;
            const xb = chartX + (s + 1) * segW - 2;
            if (s === 0) ctx.moveTo(xa, y);
            else ctx.lineTo(xa, y);
            if (p * 6 < s + 1) { ctx.lineTo(xa + (xb - xa) * (p * 6 - s), y); break; }
            ctx.lineTo(xb, y);
          }
          ctx.stroke();
        }
        const footY = h - pad * 0.62;
        txt(ctx, "MOCK RUN · " + (p >= 1 ? "PASS · 5 / 5 CHECKS" : "SWEEP · STEP " + (step + 1) + " / 6"), pad, footY, { size: fs * 0.7, color: p >= 1 ? C.white : C.dim, weight: 600 });
        txt(ctx, "DUTY " + [0, 20, 40, 60, 80, 100][step] + "%", w - pad, footY, { size: fs * 0.7, color: C.dim, align: "right" });
      },
    };
  },
};
/* ── demo mount ────────────────────────────────────────────────── */
function mountDemo(slug, canvas, ctrlHost, mini) {
  const def = DEMOS[slug];
  if (!def || !canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let w = 1, h = 1, inst = null;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, mini ? 1.5 : 2);
    w = Math.round(r.width);
    h = Math.round(r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (REDUCED && inst) inst.draw(ctx, w, h, performance.now() / 1000, 0.04);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  const api = {
    mini,
    el: canvas,
    ctrl: mini ? null : ctrlHost,
    redraw() { if (inst) inst.draw(ctx, w, h, performance.now() / 1000, 0.04); },
  };
  inst = def.create(api);
  let raf = 0, io = null, visible = true, last = performance.now();
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { rootMargin: "100px 0px" });
    io.observe(canvas);
  }
  if (REDUCED) {
    for (let i = 0; i < 420; i++) inst.draw(ctx, w, h, i * 0.05, 0.05);
    inst.draw(ctx, w, h, 21, 0.016);
  } else {
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!visible || document.hidden) return;
      if (mini && storyOpen) return;
      inst.draw(ctx, w, h, now / 1000, dt);
    };
    raf = requestAnimationFrame(frame);
  }
  return {
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      if (io) io.disconnect();
    },
  };
}

/* ── project grid + filters ────────────────────────────────────── */
/* ── piece-two viewers ─────────────────────────────────────────
   Six stories swap their old 2D sketch for an interactive viewer
   from viewers.js (one lazy-loaded module). Each of the six also
   runs a compact version on its work card. Every entry carries a
   text fallback and an honest note on what it runs on.
──────────────────────────────────────────────────────────────── */
/* ── real Wokwi circuits ─────────────────────────────────────────
   Two stories run a real circuit and firmware in Wokwi. The image
   is an actual Wokwi run stored in each repo's wokwi/ folder, and
   the buttons open the public Wokwi project plus the files in the repo.
──────────────────────────────────────────────────────────────── */
const WOKWI = {
  "heat-management-system": {
    tag: "ARDUINO UNO · TMP36 · LCD · NEOPIXEL",
    title: "Run the heat rig in Wokwi",
    img: "https://raw.githubusercontent.com/dwijjoshi14/heat-management-system/main/wokwi/simulation.png",
    imgW: 519, imgH: 693,
    alt: "Wokwi run of the heat management system at 70 C with the LCD showing Temp 69.7C and Fan 70 percent and the NeoPixel strip yellow",
    figcap: "Actual Wokwi run: TMP36 slider at 70 C. LCD reads Temp: 69.7C and Fan: 70%.",
    lede: "This is a real Wokwi circuit you can press play on. It runs the same sketch as arduino/heat_management_system.ino on an Arduino Uno with a TMP36 on A0, the 16x2 LCD, the 80 pixel NeoPixel strip and the fan PWM on D6.",
    points: [
      "Press Start, click the TMP36 breakout and move the temperature slider.",
      "At the default 25 C the LCD reads Temp: 24.8C and Fan: 0% and the strip is blue. At 70 C the LCD reads Temp: 69.7C and Fan: 70% and the strip turns yellow.",
      "Open the Logic Analyzer to see the PWM duty on D6. Wokwi has no DC fan part, so the fan is measured there instead of spinning.",
    ],
    honest: "Wokwi has no built in TMP36, so wokwi/tmp36.chip.c adds one with the real transfer function (0.5 V at 0 C, 10 mV per C). Wokwi has no DC fan part either. The sketch is unchanged from the repo.",
    steps: "Open the public Wokwi project and press Start. Click the TMP36 breakout and move the temperature slider. The files are also in wokwi/ if you want to copy them into your own Wokwi editor.",
    runLabel: "Run it in Wokwi",
    runHref: "https://wokwi.com/projects/484356379622019073",
    filesHref: "https://github.com/dwijjoshi14/heat-management-system/tree/main/wokwi",
    publicNote: "The public Wokwi project is saved and ready to run. Press Start, then click the TMP36 breakout and move the temperature slider.",
  },
  "imu-robotic-arm": {
    tag: "STM32 BLUE PILL · MPU6050 · 3 SERVOS",
    title: "Run the IMU arm in Wokwi",
    img: "https://raw.githubusercontent.com/dwijjoshi14/imu-robotic-arm/main/wokwi/simulation.png",
    imgW: 884, imgH: 693,
    alt: "Wokwi run of the IMU robotic arm with the Blue Pill, MPU6050 and three servos, and the serial monitor showing roll 56.3, pitch 0.0, base 146, shoulder 90, elbow 118",
    figcap: "Actual Wokwi run: accelY 1.5 g. Serial monitor reads roll 56.3, pitch 0.0, base 146, shoulder 90, elbow 118.",
    lede: "This is a real Wokwi circuit you can press play on. It runs on an STM32F103 Blue Pill with an MPU6050 on PB6 and PB7 and three SG90 servos on PA6, PA7 and PB0. The reference firmware reads the sensor at 200 Hz, runs the complementary filter and updates the servos at 50 Hz.",
    points: [
      "Press Start, click the MPU6050 and change accelX, accelY, rotationX or rotationY. The servos move and the serial monitor prints roll, pitch and the three servo angles.",
      "accelX 2 g gives pitch -63.4 and servos at base 90, shoulder 30, elbow 60. accelY 1.5 g gives roll 56.3 and servos at base 146, shoulder 90, elbow 118.",
      "The repo source was a blink sketch and had no pin map, so wokwi/sketch.ino is the first working reference firmware with the pins chosen for this build. The servo angle map is a demo choice until the arm geometry is built.",
      "Wokwi's STM32F103 model does not run the standard STM32duino FreeRTOS task switch. This Wokwi build runs the same three steps from loop() with a millisecond timer. The hardware target stays FreeRTOS.",
    ],
    honest: "This is a Wokwi reference build, not a physical arm test. The repo still has no FreeRTOS firmware in src/, no servo calibration and no end stops. The real circuit is the Wokwi panel above.",
    steps: "Open the public Wokwi project and press Start. Click the MPU6050 and change accelX, accelY, rotationX or rotationY. The files are also in wokwi/ if you want to copy them into your own Wokwi editor.",
    runLabel: "Run it in Wokwi",
    runHref: "https://wokwi.com/projects/484357180806489089",
    filesHref: "https://github.com/dwijjoshi14/imu-robotic-arm/tree/main/wokwi",
    publicNote: "The public Wokwi project is saved and ready to run. Press Start, click the MPU6050 and change accelX, accelY, rotationX or rotationY.",
  },
  "smart-parking-assistant": {
    tag: "ARDUINO UNO · 2x HC-SR04 · LCD · SERVO GATE",
    title: "Run the parking circuit in Wokwi",
    img: "https://raw.githubusercontent.com/dwijjoshi14/smart-parking-assistant/main/wokwi/smart-parking/screenshot.png",
    imgW: 1400, imgH: 900,
    alt: "Real Wokwi run of the two bay parking circuit: Arduino Uno, LCD reading FREE 2 / 2 and B1 FREE B2 FREE, two HC-SR04 sensors at 60 cm, four bay LEDs with green lit, a servo gate and serial monitor lines showing free=2/2 gate=OPEN",
    figcap: "Actual Wokwi run: both sensors at 60 cm. LCD reads FREE 2 / 2 and B1 FREE B2 FREE, serial prints free=2/2 gate=OPEN.",
    lede: "This is a real Wokwi circuit you can press play on. It is a two bay Arduino Uno parking assistant with one HC-SR04 per bay, green and red LEDs, a gate servo on D10, a 16x2 LCD on A0 to A5 and a serial readout every 500 ms. The wiring is my reference layout, since the original pin map was not available.",
    what: "At the default 60 cm both bays are free: the LCD reads FREE 2 / 2 and B1 FREE B2 FREE, both green LEDs are on, the gate servo sits at 90 degrees, and the serial monitor prints bay1=60cm bay2=60cm free=2/2 gate=OPEN. Drop a bay below 30 cm and its red LED turns on, the free count falls by one and the gate stays open. Drop both and the LCD reads FREE 0 / 2 and the gate closes to 0 degrees.",
    points: [
      "Press Start, click a bay HC-SR04 and move its distance slider. Below 30 cm that bay is occupied: red LED on, green LED off, free count down by one.",
      "With both bays set to 20 cm the sketch printed bay1=20cm bay2=20cm free=0/2 gate=CLOSED, the LCD read FREE 0 / 2 and the gate servo moved to 0 degrees.",
      "The repo holds sketch.ino, diagram.json, libraries.txt and wokwi.toml under wokwi/smart-parking/, plus screenshots of the free and full runs.",
    ],
    honest: "The wiring is my reference layout, since the original pin map was not available. This is a Wokwi rebuild of the capstone idea, not the original 2024 hardware, so the 95 percent accuracy and under 50 ms figures are from the original project notes, not from this circuit.",
    steps: "Open the public Wokwi project and press Start. Click a bay HC-SR04 and move its distance slider. The files are also in wokwi/ if you want to copy them into your own Wokwi editor.",
    runLabel: "Run it in Wokwi",
    runHref: "https://wokwi.com/projects/484367128289681409",
    filesHref: "https://github.com/dwijjoshi14/smart-parking-assistant/tree/main/wokwi/smart-parking",
    publicNote: "The public Wokwi project is saved and ready to run. Press Start, then click a bay HC-SR04 and move its distance slider.",
  },
};

/* ── live demos and real tools ───────────────────────────────────
   Stories with a real runnable demo get a live panel above the
   hand drawn model. Browser builds run the repo's own code; the
   other entries open the real deployed tool or replay. Each entry
   states what is real and what is simulated.
──────────────────────────────────────────────────────────────── */
const LIVEDEMOS = {
  "bldc-driver-board": {
    head: "LIVE PANEL · DESIGN VIEWER AND LOSS CALCULATION",
    tag: "KICAD BOARD · LOSS MODEL · NOT TESTED",
    title: "Explore the driver board",
    embed: "demos/bldc-driver-board/index.html?embed=1&v=4",
    embedTitle: "BLDC Driver Board design viewer and loss calculation",
    embedHeight: 1520,
    embedHeightMobile: 2280,
    img: "demos/bldc-driver-board/board_top.png",
    alt: "Rev B BLDC Driver Board render with hover markers for the input, MCU, gate driver, half bridges, current sense and connectors, plus copper width, loss and temperature sliders",
    figcap: "Hosted panel with the real rev B board render, the IPC 2221 copper width table and a loss and temperature calculation from BOM datasheet values.",
    lede: "Hover or tap a marker on the real rev B board render to read the input, MCU, gate driver, half bridges, current sense and connectors. Move the current, PWM frequency and duty sliders to see the copper width need, conduction loss, switching loss, shunt loss and junction temperature estimate change.",
    points: [
      "Hover or tap the nine markers on the board render. Switch to the bottom render to see the copper and planes.",
      "The copper table shows the IPC 2221 width for 5, 10, 16, 20 and 30 A at 1 oz and 2 oz. Rev B sets the power buses to 4.6 mm on 2 oz. At 16 A the outer need is 4.52 mm and fits. At 20 A the need is 6.14 mm and at 30 A it is 10.75 mm.",
      "Set 16 A, 20 kHz and duty 0.50: the estimate is 0.61 W hottest FET loss and 64.4 C junction temperature.",
      "Set 20 A, 20 kHz and duty 0.50: the estimate is 0.93 W hottest FET loss and 77.1 C junction temperature.",
      "Set 30 A and duty 0.10: the estimate rises to 179.5 C and the card warns that it is over the 175 C limit.",
      "The sliders run the same equations as tools/power_check.py from the BOM datasheet values; the saved plot in the panel uses the same values.",
    ],
    real: "The rev B KiCad schematic, 6 layer PCB with two solid GND planes and one solid +24V plane, local libraries, board renders, gerbers, drill files, BOM, pick and place file, trace width script and table, copper note, build guide, bench interlock C11 state machine and measurement plan in the repo. ERC 0 and DRC 0 violations with 0 unconnected items. The labels and board images come from those files.",
    honest: "The board is not fabricated, assembled or tested. The copper width table uses IPC 2221. The loss and temperature readout is a calculation from BOM datasheet values and stated assumptions, not a measurement. It leaves out gate drive loss, dead time, diode recovery, copper heating and airflow.",
    steps: "Open the hosted panel, hover or tap a marker, then move the three sliders and read the copper width fit. The KiCad files, scripts, reports and build guide are in the repo.",
    runLabel: "Open the live panel",
    runHref: "https://dwijjoshi14.github.io/demos/bldc-driver-board/",
    filesHref: "https://github.com/dwijjoshi14/bldc-driver-board",
    filesLabel: "Repo on GitHub",
  },
  "bldc-drive": {
    head: "LIVE DEMO · REAL FIRMWARE IN YOUR BROWSER",
    tag: "C11 FIRMWARE · WEBASSEMBLY · REAL BUILD",
    title: "Run the real BLDC firmware",
    img: "demos/bldc-drive/screenshot.png",
    alt: "BLDC Drive browser demo with speed and phase current charts, sliders and a trip button",
    figcap: "Hosted demo running the repo's C11 firmware in the browser at 1000 rpm and 0.02 N m.",
    lede: "This page runs the repo's real C11 firmware, compiled to WebAssembly with Zig over the simulator hardware layer. Set the target speed and load, watch the speed and phase current charts, switch dead time compensation, and press the overvoltage trip to see the latch stop the outputs.",
    points: [
      "Set 1000 rpm and 0.02 N m: the drive reaches the target and holds it.",
      "Turn dead time compensation off and restart to compare the phase current ripple.",
      "Press Trip overvoltage: the bus rises to 25 V, the latch trips, and the outputs stay off until you clear and restart.",
    ],
    real: "The C11 firmware source, current loop, space vector modulation, dead time compensation, protection and telemetry, compiled unchanged for the browser. Every readout comes from that build.",
    honest: "The motor and power stage are the repo's simulator plant using average voltage over each period. This is a software model, not a bench measurement. The switching plant is left out of the browser build.",
    steps: "Open the hosted demo; it starts running at 1000 rpm. The source, harness, build script and WASM file are in the repo demo folder.",
    runLabel: "Run it in your browser",
    runHref: "https://dwijjoshi14.github.io/demos/bldc-drive/",
    filesHref: "https://github.com/dwijjoshi14/bldc-drive/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "rtos-task-scheduler": {
    head: "LIVE DEMO · REAL CONTROL CODE IN YOUR BROWSER",
    tag: "C11 CONTROL · WEBASSEMBLY · REAL BUILD",
    title: "Run the real control loop",
    img: "demos/rtos-task-scheduler/screenshot.png",
    alt: "RTOS Task Scheduler browser demo with temperature trace, fan duty chart, readouts and state transitions",
    figcap: "Hosted demo running the repo's control logic and thermal plant: peak 80.8 C and all five fan transitions.",
    lede: "This page runs the repo's real control policy, EMA filter and thermal plant in the browser. Watch the temperature trace and fan duty step through OFF, LOW, HIGH and MAX, then tick the stuck sensor box to see the health check hold the last good fan state.",
    points: [
      "Press Run all 16 s: the peak reaches 80.8 C and the fan steps LOW, HIGH, MAX, HIGH, LOW at the same times as the committed run.",
      "Tick Stuck sensor from sample 12 and reset: the health check flags STUCK and the fan holds at LOW, 40 percent.",
      "Press Run or +200 ms to step through the samples by hand.",
    ],
    real: "The hysteresis state machine, sensor plausibility and stuck checks, EMA filter, thermal model and seeded noise generator from the repo, compiled to WebAssembly with Zig.",
    honest: "The browser harness steps one 200 ms sample at a time. The FreeRTOS tasks, queues, semaphore, mutex and POSIX port are not part of the browser build; the same control logic runs as one 200 ms loop here.",
    steps: "Open the hosted demo and press Run all 16 s, or step one sample at a time with +200 ms. The source, harness, build script and WASM file are in the repo demo folder.",
    runLabel: "Run it in your browser",
    runHref: "https://dwijjoshi14.github.io/demos/rtos-task-scheduler/",
    filesHref: "https://github.com/dwijjoshi14/rtos-task-scheduler/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "dc-circuit-analyzer": {
    head: "LIVE DEMO · REAL SOLVER IN YOUR BROWSER",
    tag: "C++17 SOLVER · WEBASSEMBLY · REAL BUILD",
    title: "Solve a netlist with the real solver",
    img: "demos/dc-circuit-analyzer/screenshot.png",
    alt: "DC Circuit Analyzer browser demo with a netlist editor and a solver report showing node voltages and passing KCL and power checks",
    figcap: "Hosted demo running the repo's C++17 solver on the Wheatstone bridge: KCL residual 3.90e−18 A.",
    lede: "Type or paste a resistor netlist and press Solve netlist. The page runs the repo's real C++17 solver, compiled to WebAssembly with Zig, and prints the report from the same code the command line tool calls.",
    points: [
      "The Wheatstone bridge preset gives node voltages 5 V, 3.999 V and 3.817 V and a KCL residual of 3.90e−18 A.",
      "The Voltage divider preset gives 8 V at node 2; Bad netlist and No ground path show the solver's errors with the line or node named.",
      "Change R5 from 330 to 220 and press Solve: the report and both checks update from the real solver.",
    ],
    real: "The MNA matrix build, Gaussian elimination with partial pivoting, netlist parser, engineering value parser and report writer from src/. The KCL and power checks come from that same code.",
    honest: "Nothing is simulated in the solver. The page has no circuit model of its own. The command line shell and the legacy interactive series and parallel mode in main.cpp are left out of the browser build.",
    steps: "Open the hosted demo, pick a preset or type a netlist, and press Solve netlist. The source, harness, build script and WASM file are in the repo demo folder.",
    runLabel: "Run it in your browser",
    runHref: "https://dwijjoshi14.github.io/demos/dc-circuit-analyzer/",
    filesHref: "https://github.com/dwijjoshi14/dc-circuit-analyzer/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "fpga-uart-spi": {
    head: "LIVE DEMO · CYCLE ACCURATE SIMULATION OF THE RTL",
    tag: "VERILOG · UART · SPI · ASYNC FIFO",
    title: "Run the UART SPI bridge",
    img: "demos/fpga-uart-spi/screenshot.png",
    alt: "UART SPI Bridge browser demo in async FIFO mode with logic analyzer traces, a held core clock, command FIFO at 10 of 16 and the shared register bank",
    figcap: "Hosted demo in async FIFO mode: core clock held after a burst of five UART reads, command FIFO at 10 of 16 bytes, waveform ready to scrub.",
    lede: "This page runs a cycle accurate simulation of the same Verilog modules in rtl/: uart_rx, uart_tx, uart_cmd, spi_slave, regfile and bridge_top, plus bridge_fifo_top with two 16 byte async FIFOs between a 12 MHz UART clock and a 24 MHz core clock. It shows UART frames in and out, SPI mode 0 transactions, a scrubbable logic analyzer and the shared register bank.",
    points: [
      "Press UART read WHO: the host sends 0x02 0x00 and the bridge replies 0x5A over UART TX. Write DATA over UART and read it back over SPI.",
      "In async FIFO mode press Hold core clock, then Burst 5 UART reads: the command FIFO fills while the UART side keeps receiving. Release the core clock and all five replies drain back.",
      "Scrub the waveform: registers, flags, FIFO levels and frames update at the time cursor.",
    ],
    real: "The Verilog source in rtl/ is the source of truth, and the browser simulator follows the same state machines, pointers, resets and clock edges. The plain bridge passes 438 checks in 4 suites in Icarus Verilog; the async FIFO bridge passes 32 checks in tb/tb_fifo.v.",
    honest: "The page is a cycle accurate simulation of the same Verilog modules, not compiled Verilog in WASM. The FIFO version is simulated only and has not been synthesised or placed and routed, and no board has been programmed. The repo holds the testbenches and the plain bridge synthesis report.",
    steps: "Open the hosted demo. Press a command, scrub the logic analyzer, then switch between Plain bridge and Async FIFO. The source, testbenches and this page live in the repo demo folder.",
    runLabel: "Run it in your browser",
    runHref: "https://dwijjoshi14.github.io/demos/fpga-uart-spi/",
    filesHref: "https://github.com/dwijjoshi14/fpga-uart-spi/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "motor-test-rig": {
    head: "LIVE DEMO · MOCK BENCH RUN OF THE SAME ANALYSIS",
    tag: "PYTHON ANALYSIS · SYNTHETIC CAPTURE",
    title: "Run the step test readout",
    embed: "demos/motor-test-rig/index.html?embed=1&v=2",
    embedTitle: "Motor Test Rig mock bench step test readout",
    img: "demos/motor-test-rig/screenshot.png",
    alt: "Motor Test Rig mock bench readout with current, temperature and torque plots, mean Kt, peak efficiency, checks and a pass verdict",
    figcap: "Mock bench run: 240 synthetic samples across six duty steps, mean Kt 0.0403 N m/A, peak efficiency 85.3 percent, verdict PASS.",
    lede: "Press Run step test in the panel above and the sweep fills the current, temperature and torque plots across six duty steps. The page then shows the computed torque constant, peak efficiency, per step table, checks and a pass or fail verdict. This is a mock bench run of the same analysis the Python script uses, on a synthetic capture from the mock backend.",
    points: [
      "Press Run step test: the 240 samples sweep through duty steps 0, 20, 40, 60, 80 and 100 percent.",
      "The analysis takes the last half of each step hold, computes torque from load cell force and the 80 mm arm, then works out speed, Kt and efficiency per step.",
      "The sample mock capture passes: mean Kt 0.0403 N m/A, peak efficiency 85.3 percent, max steady temperature 47.1 C and max current 3.84 A. The Python script prints the same table, checks and verdict.",
    ],
    real: "The step analysis, checks and report format match motor_test/analysis.py and run_step_test.py. The browser runs the same formulas on the frozen sample capture in demo/sample-data.js.",
    honest: "This is a mock bench run on synthetic data from the mock backend. No motor was run and no physical rig exists yet. The CAD fixture is a design only and has not been built or printed. The Python script writes the same analysis to report.txt, samples.csv, steps.csv and report.json.",
    steps: "Press Run step test above, or open the hosted demo in a new tab. To run the Python side, run python3 run_step_test.py --backend mock --out reports.",
    runLabel: "Open the demo in a new tab",
    runHref: "https://dwijjoshi14.github.io/demos/motor-test-rig/",
    filesHref: "https://github.com/dwijjoshi14/motor-test-rig/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "plc-can-motor-rig": {
    head: "LIVE DEMO · CAN REPLAY",
    tag: "SIMULATED REPLAY · CAN 2.0A",
    title: "Open the live replay",
    img: "plc-can-motor-rig-demo.png",
    alt: "PLC/CAN motor rig replay page with a motor speed gauge at 1,200 rpm and the PLC program pane",
    figcap: "Live replay: PLC program driving a drive node over CAN 2.0A, marked SIMULATED REPLAY on its face.",
    lede: "A browser replay of a simulated bench session: a PLC program drives a drive node over CAN 2.0A at 250 kbit/s. The page is marked SIMULATED REPLAY on its face.",
    points: [
      "Watch the speed ramp to 2,000 rpm, then follow the command timeout and heartbeat watchdog bars.",
      "The PLC program pane shows the latched fault and reset path.",
    ],
    real: "The replay runs the repo's PLC state machine, command timeout, heartbeat watchdog and control law over recorded simulator frames in the browser.",
    honest: "The frames come from the repo simulator, not a physical rig. The repo holds 76 tests and 26 acceptance checks; no hardware capture exists.",
    steps: "Open the replay; it plays on load. The replay source and session data are in the repo demo folder.",
    runLabel: "Open the live replay",
    runHref: "https://dwijjoshi14.github.io/plc-can-motor-rig/",
    filesHref: "https://github.com/dwijjoshi14/plc-can-motor-rig/tree/main/demo",
    filesLabel: "Replay source on GitHub",
  },
  "predictive-maintenance-ml": {
    head: "LIVE DEMO · DEPLOYED FASTAPI APP",
    tag: "FASTAPI · LIVE MODEL · VERCEL",
    title: "Score an observation live",
    img: "predictive-maintenance-demo.png",
    alt: "Predictive maintenance live app with process observation inputs and a decision panel showing failure probability",
    figcap: "Live app: process observation inputs on the left, model decision on the right.",
    lede: "The real FastAPI app: enter operating values and the deployed model returns a failure probability, the cost based alarm threshold and whether the observation raises an alarm.",
    points: [
      "Press Score this observation with the defaults: probability 0.005 percent, no alarm.",
      "Try a worn tool under load: tool wear 220 and torque 60. The overstrain feature is what those two numbers feed.",
      "The footer names the model, threshold 0.03, test average precision 0.773 and ROC AUC 0.952.",
    ],
    real: "The deployed FastAPI app and model. It returns a failure probability, the cost based alarm threshold and the run or alarm decision from the same model the repo serves.",
    honest: "The dataset is synthetic, as the page itself says. This is a demonstration of the pipeline, not a validated plant predictor.",
    steps: "Open the live app and press Score this observation, then change the inputs and score again.",
    runLabel: "Open the live demo",
    runHref: "https://predictive-maintenance-ml-black.vercel.app",
    filesHref: "https://github.com/dwijjoshi14/predictive-maintenance-ml",
    filesLabel: "Repo on GitHub",
  },
  "clearshift": {
    head: "LIVE DEMO · DEPLOYED APP",
    tag: "NEXT.JS · SUPABASE · VERCEL",
    title: "Open the live ClearShift app",
    img: "screenshot.png",
    alt: "ClearShift landing page with a sample shift handoff card for the incoming worker",
    figcap: "The live ClearShift app on Vercel: a sample handoff card with the Needs attention flag.",
    lede: "The real ClearShift app deployed on Vercel: the landing page, the structured shift handoff form and the sample handoff card for the incoming worker.",
    points: [
      "The landing page shows a sample handoff card with the Needs attention flag, what happened and the open items.",
      "Open End my shift to try the structured handoff flow, or View handoffs to see the saved list.",
    ],
    real: "The real ClearShift app deployed on Vercel: the landing page, the structured shift handoff form and the sample handoff card.",
    honest: "This is the real hackathon build, live on Vercel. It was built in one weekend; treat it as a hackathon build, not a clinical records system.",
    steps: "Open the live app and try End my shift or View handoffs. Use sample entries only.",
    runLabel: "Open the live app",
    runHref: "https://project-ak4dq.vercel.app/",
    filesHref: "https://github.com/dwijjoshi14/ClearShift",
    filesLabel: "Repo on GitHub",
  },
  "clause-check": {
    head: "LIVE DEMO · REAL TOOL",
    tag: "STATIC PAGE · 0 NETWORK CALLS",
    title: "Open Clause Check live",
    img: "clause-check-demo.png",
    alt: "Clause Check live page with the contract box and the before you use it notice",
    figcap: "The live Clause Check page: paste a contract and it flags wording that commonly causes trouble.",
    lede: "The real Clause Check page, live on GitHub Pages. Load a sample contract and press Check the contract: it quotes risky clauses, explains why each matters and offers wording to send back.",
    points: [
      "Press Load a sample, then Check the contract to see findings across three severities.",
      "Watch dev tools while you type: the Content Security Policy blocks network requests, so nothing leaves the page.",
      "The page is free, needs no account and has no backend.",
    ],
    real: "The real Clause Check page, live on GitHub Pages: 31 patterns, three severities and the same report and suggested wording the live tool gives.",
    honest: "Nothing is simulated. The live page has no backend and a Content Security Policy that blocks network requests, so nothing leaves the browser. It is an automated wording check, not legal advice.",
    steps: "Open the live page, press I understand and want to continue, then Load a sample and Check the contract.",
    runLabel: "Open Clause Check",
    runHref: "https://dwijjoshi14.github.io/clause-check/",
    filesHref: "https://github.com/dwijjoshi14/clause-check",
    filesLabel: "Repo on GitHub",
  },
  "parallax-research": {
    head: "LIVE SITE · REAL PUBLICATION",
    tag: "NEXT.JS · SUPABASE · VERCEL",
    title: "Read the live Parallax site",
    img: "parallax-research-demo.png",
    alt: "Parallax Research Group live homepage with the daily morning brief headline and email signup",
    figcap: "Live site: the Parallax Morning Brief home page with the daily signup.",
    lede: "The real Parallax Research Group site: the daily morning brief, archive and subscriber signup, built with Next.js, TypeScript and Supabase.",
    points: [
      "The home page carries the current brief and the daily signup.",
      "Use Archive to read past editions; the brief stays readable after the morning it went out.",
    ],
    real: "The live Parallax Research Group site: the daily morning brief, archive, about page and subscriber signup.",
    honest: "Nothing is simulated. This is the production publication; no simulator is involved or needed for a research site.",
    steps: "Open parallaxresearchgroup.ca.",
    runLabel: "Open the live site",
    runHref: "https://www.parallaxresearchgroup.ca",
    filesHref: "https://github.com/dwijjoshi14/parallax-research",
    filesLabel: "Repo on GitHub",
  },
  "tandem-control-model": {
    head: "LIVE DEMO · BROWSER PORT OF THE CASCADE MODEL",
    tag: "CASCADE LOOP · PYTHON PORT · MODEL",
    title: "Run the design side loop",
    embed: "demos/tandem-control-model/index.html?embed=1&v=2",
    embedTitle: "Tandem Control Model live cascade loop",
    embedHeight: 850,
    embedHeightMobile: 1505,
    img: "demos/tandem-control-model/screenshot.png",
    alt: "Tandem Control Model live panel with a step response plot, angle and q axis current traces, gain sliders and settling time and overshoot readouts",
    figcap: "Browser port of the cascade: design gains settle in 22.2 ms with 1.82 percent overshoot; twin gains settle in 25.2 ms with no overshoot.",
    lede: "The design side, live in the panel above. Move a gain or switch between design and twin gains: the 0.2 rad step response redraws and settling time, overshoot, peak current and peak voltage are computed from the trace. Press Load shared capture to run the same 2 mrad release, 8 ms link and 40 N m/rad scenario as Tandem Sim.",
    points: [
      "Twin gains: settled in 25.2 ms, 0 percent overshoot, peak Iq 1.025 A, peak voltage 0.925 V.",
      "Design gains: settled in 22.2 ms, 1.82 percent overshoot, peak Iq 0.298 A, peak voltage 0.437 V.",
      "Turn Feed forward off and the twin set settles at 29.6 ms instead of 25.2 ms. The shared capture loads the twin gains and the 0.2 rad control step.",
    ],
    real: "A browser port of model/control.py and the dq average plant from tandem-control-model: the same cascade, loop rates, 50 us transport delay, back EMF and cross coupling feed forward and limits. The Python model, Xcos diagram and 68 tests are in the repo.",
    honest: "This is a simulation of the twin's joint, not hardware. No motor was run. Settling time, overshoot and peaks are computed live from the trace. The machine side, TANDEM-SIM, is a separate panel and shares the same capture file.",
    steps: "Change gains with the sliders or presets, tick feed forward off, or press Load shared capture. The standalone page and analysis.js are in the repo demo folder.",
    runLabel: "Open the demo in a new tab",
    runHref: "https://dwijjoshi14.github.io/demos/tandem-control-model/",
    filesHref: "https://github.com/dwijjoshi14/tandem-control-model/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "tandem-sim": {
    head: "LIVE DEMO · REDUCED MACHINE MODEL IN YOUR BROWSER",
    tag: "TWO JOINTS · DELAYED LINK · MODEL",
    title: "Run the tandem pair",
    embed: "demos/tandem-sim/index.html?embed=1&v=2",
    embedTitle: "Tandem Sim live two joint machine model",
    embedHeight: 810,
    embedHeightMobile: 1430,
    img: "demos/tandem-sim/screenshot.png",
    alt: "Tandem Sim live panel with two handled joints on a spring link, angle traces for joint A and joint B, stiffness and delay sliders and passivity toggle",
    figcap: "Reduced browser model at 40 N m/rad and 8 ms: 0.504 rad peak gap passivity off, 0.075 rad with passivity on. Repo twin published gaps: 0.696 and 0.111 rad.",
    lede: "The whole machine side: two handles on a delayed link, both axes tracked on the linkage and on the angle plot. Replay the 2 mrad release, move the link stiffness and delay, and toggle passivity. Press Load shared capture to run the same scenario as the control model.",
    points: [
      "Passivity off at 40 N m/rad and 8 ms: this reduced model peaks at 0.504 rad apart. The repo twin's published gap is 0.696 rad.",
      "Passivity on: the reduced model peak drops to 0.075 rad. The repo twin's published gap is 0.111 rad.",
      "Load shared capture resets the pair to the 2 mrad release, 8 ms link and 40 N m/rad scenario, with passivity off.",
    ],
    real: "A live reduced two joint model using the repo's inertia, hand spring, hand damping, stall torque, link stiffness and delay. The C11 firmware, 1 MHz switching inverter, UDP pair and 46 tests are in the repo.",
    honest: "This is a browser model, not the C++ switching twin and not hardware. Its numbers differ from the repo twin's 0.696 and 0.111 rad, but it shows the same split and the same fix. No capture from hardware exists.",
    steps: "Press Replay release, move the stiffness and delay sliders, toggle Passivity controller, or press Load shared capture. The page and sim.js are in the repo demo folder.",
    runLabel: "Open the demo in a new tab",
    runHref: "https://dwijjoshi14.github.io/demos/tandem-sim/",
    filesHref: "https://github.com/dwijjoshi14/Tandem-Sim/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "joint-cad-fea": {
    head: "LIVE DEMO · JOINT MODEL AND REPO FEA DATA",
    tag: "STIFFNESS · DAMPING · CALCULIX",
    title: "Feel the joint at the handle",
    embed: "demos/haptic-joint/index.html?embed=1&v=3",
    embedTitle: "Haptic Joint live stiffness, damping, FEA and tolerance fit check",
    embedHeight: 1540,
    embedHeightMobile: 2880,
    img: "demos/haptic-joint/screenshot.png",
    alt: "Haptic Joint live panel with a moving 3D joint, torque loop, force readout at the handle and a CalculiX safety factor chart",
    figcap: "Live model at k 0.80 N m/rad, c 0.020 N m s/rad and a 0.30 N m hand push, with the CalculiX static safety factors at load scale 1.0.",
    lede: "The joint turns under a sweeping hand torque. The 3D body moves, the torque loop shows stiffness and damping, and the force readout is torque divided by the 60 mm knob radius. The FEA strip plots the repo's CalculiX static safety factors and lets you scale the load until a case drops below 2.",
    points: [
      "At k 0.80 N m/rad, c 0.020 N m s/rad and a 0.30 N m hand push, the handle swings about ±22° and the peak force is about 5 N.",
      "Raise stiffness to 3.0 N m/rad: the swing shrinks, the loop steepens and the force stays set by the hand torque.",
      "Move Load scale to 15×: shaft push and shaft clamp drop below safety factor 2. At 1× all three CalculiX cases hold, as they do in the repo.",
      "In the tolerance fit check, switch the foot fastening case: as drawn 0.200 mm with zero margin, 2 x M3 clearance holes fail at -0.100 mm, 2 dowels and a 6.6 mm hole hold at 0.266 mm.",
    ],
    real: "The 3D body is built in code from the repo's dimensions and moving inertia. The FEA strip uses the repo's CalculiX static results: yield 276 MPa, finest mesh, safety factor above 2. The tolerance panel recomputes the repo stack_up.csv contributors for worst case and RSS. Shaft mesh convergence pass is in the repo.",
    honest: "The stiffness, damping, hand torque and handle motion are a single degree of freedom model, not measured values. Load scale is linear extrapolation, not a new FEA run. The tolerance gap is a CAD stack, not a measurement on a machined part. No part has been machined; the FreeCAD and CalculiX files are a design.",
    steps: "Move the three sliders, drag the 3D view to orbit, and move Load scale in the FEA panel. The page and its copy of the FEA values are in the repo demo folder.",
    runLabel: "Open the demo in a new tab",
    runHref: "https://dwijjoshi14.github.io/demos/haptic-joint/",
    filesHref: "https://github.com/dwijjoshi14/joint-cad-fea/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
  "sentinel": {
    head: "LIVE DEMO · RULE REPLAY ON SAMPLE DATA",
    tag: "EVENT STREAM · DECISION PATH · OUTCOME",
    title: "Run the rule replay",
    embed: "demos/sentinel/index.html?embed=1&v=2",
    embedTitle: "Sentinel rule replay on sample MR data",
    embedHeight: 750,
    embedHeightMobile: 1530,
    img: "demos/sentinel/screenshot.png",
    alt: "Sentinel rule replay panel with an event stream, an eight step decision path and an outcome card for MR !247",
    figcap: "Rule replay on the documented MR !247 sample: 3 downstream projects, 1 elevated pipeline and 2 open findings. Sample data only, no live Orbit call.",
    lede: "Press Run /sentinel and the panel streams query results for the documented MR !247 sample, applies the repo's thresholds, lights the decision path and builds the outcome. Switch to the docs case to see the zero blast radius branch. This is a replay, not a live Orbit run.",
    points: [
      "MR !247: 3 downstream projects, 17 imports, 1 elevated pipeline (checkout-api at 23 percent) and 2 open findings. The outcome tells the reviewer to check checkout-api before merge.",
      "Docs case: zero downstream projects, zero elevated pipelines, zero open findings. The outcome says zero blast radius.",
      "The pipeline rule flags only rates above 15 percent; the security rule keeps only open critical or high findings.",
    ],
    real: "The system prompt, skill, flow configuration, Orbit query set and the documented MR !247 sample brief in sentinel-orbit-agent. The panel's rules come from those files.",
    honest: "The panel replays 8 steps on sample data and does not call GitLab or Orbit. The docs case is a rule test from the skill, not a second captured run. The real agent runs inside GitLab Duo Agent Platform on a Premium or Ultimate group with Orbit; the repo has no standalone run.",
    steps: "Pick a sample, press Run /sentinel, and watch the event stream, decision path and outcome fill in. The agent files, sample brief and this page are in the repo.",
    runLabel: "Open the demo in a new tab",
    runHref: "https://dwijjoshi14.github.io/demos/sentinel/",
    filesHref: "https://github.com/dwijjoshi14/sentinel-orbit-agent/tree/main/demo",
    filesLabel: "Demo files on GitHub",
  },
};

const HONEST = {
  "bldc-driver-board": {
    real: "The rev B KiCad schematic, 6 layer PCB, local libraries, schematic PDF, board renders, gerbers, drill files, BOM, pick and place file, trace width script and table, copper note, build guide, and the loss script and report in the repo. ERC 0 violations, DRC 0 violations and 0 unconnected items.",
    sim: "The board is designed and not fabricated, assembled or tested, so nothing was measured. The viewer is a render and a calculation from BOM datasheet values and stated assumptions. The loss and temperature numbers are an estimate, not a bench result."
  },
  "tandem-sim": {
    real: "The C11 firmware, the 1 MHz switching plant and the two process UDP pair in the Tandem-Sim repo, with 46 tests. Published gap numbers: 0.696 rad passivity off and 0.111 rad on.",
    sim: "Everything here. The live panel below runs a reduced two joint lumped model in your browser, not the C++ twin. Every repo number is also simulated; no hardware capture exists."
  },
  "bldc-drive": {
    real: "The repo's C11 firmware compiled to WebAssembly, running unchanged in the live panel.",
    sim: "The motor and power stage are the repo's average voltage simulator plant. This is not a bench measurement; the switching plant is left out of the browser build."
  },
  "plc-can-motor-rig": {
    real: "The PLC state machine, command timeout, heartbeat watchdog and control law from the repo replay in the live panel.",
    sim: "The CAN frames come from the repo simulator, not a physical rig. No hardware capture exists; the bench is still to be built."
  },
  "motor-test-rig": {
    real: "The OpenSCAD fixture design, the Python step test and the same analysis ported to the live panel, on a frozen synthetic capture.",
    sim: "The capture and bench readout are synthetic, from the mock backend. No motor was run; the fixture has not been built or printed."
  },
  "fpga-uart-spi": {
    real: "The Verilog modules in rtl/, the testbenches and the 438 bridge checks plus 32 FIFO checks in the repo.",
    sim: "The live panel is a cycle accurate JavaScript simulation of those modules, not compiled Verilog. The FIFO version has not been synthesised or placed and routed, and no board was programmed."
  },
  "rtos-task-scheduler": {
    real: "The control policy, envelope checks, EMA filter, thermal model and seeded noise from the repo, compiled to WebAssembly and live in the panel.",
    sim: "One 200 ms loop steps the samples in the browser. The FreeRTOS tasks, queues, semaphore and mutex are not in the browser build, and no hardware capture exists."
  },
  "joint-cad-fea": {
    real: "Five FreeCAD scripted parts, six A3 GD&T sheets and the CalculiX static and modal results in the repo. The live panel below plots the repo's static safety factors in its FEA strip.",
    sim: "The 3D body and the handle torque are a live model built from repo dimensions and stiffness. Load scale is a linear what if, not a new FEA run. The tolerance panel recomputes the repo stack; no part has been machined or measured."
  },
  "tandem-control-model": {
    real: "The Python cascade model, dq plant, Xcos diagram and 68 tests in the repo. The live panel is a browser port of that same model and plant.",
    sim: "Everything is a simulation of the twin's joint. No motor was run; gains and step response are predictions about a model, not measurements."
  },
  "predictive-maintenance-ml": {
    real: "The deployed FastAPI app and model, live on Vercel, returning a failure probability and threshold decision.",
    sim: "The training dataset is synthetic, as the app and repo say. The pipeline is real; the plant failure behaviour is not validated."
  },
  "imu-robotic-arm": {
    real: "The public Wokwi circuit and the repo firmware source. The Wokwi panel below is the real circuit simulation.",
    sim: "The 3D arm viewer below runs a simulated MPU-6050 stream with seeded noise and a gyro bias, not captured sensor data. No hardware capture exists; the firmware is in progress."
  },
  "dc-circuit-analyzer": {
    real: "The repo's C++17 MNA solver, parser and report writer, compiled to WebAssembly and live in the panel.",
    sim: "Nothing. The solver runs the real code on the netlist you give it; no circuit model is faked."
  },
  "parallax-research": {
    real: "The live Parallax Research Group site: the daily brief, archive, about page and subscriber signup.",
    sim: "Nothing. This is the production publication, not a model or a replay."
  },
  "clearshift": {
    real: "The real ClearShift hackathon app on Vercel: landing page, structured handoff form and saved handoffs.",
    sim: "Nothing in the live app is a replay. Treat it as a weekend hackathon build, not a clinical records system."
  },
  "sentinel": {
    real: "The system prompt, skill, flow configuration, Orbit query set and the documented MR !247 sample brief in the repo.",
    sim: "The live panel below replays the repo's rules on that sample and on a docs rule case. It does not call GitLab or Orbit. The agent runs only inside GitLab Duo Agent Platform; nothing in the repo is a live run capture."
  },
  "clause-check": {
    real: "The live static tool on GitHub Pages: 31 patterns, three severities and suggested wording. Its Content Security Policy blocks network requests.",
    sim: "Nothing. There is no backend and no model; it is an automated wording check, not legal advice."
  },
  "heat-management-system": {
    real: "The public Wokwi circuit and the repo fan threshold bands and inverted PMOS PWM bug.",
    sim: "The Wokwi parts are simulated microcontrollers, not a physical build. The thermal viewer below is a first order model with illustrative constants; the ±2 °C result belongs to the MTE301 group build and is not measured here."
  },
  "smart-parking-assistant": {
    real: "The public Wokwi circuit and the repo sketch. The wiring is Dwij's reference layout because the original pin map was lost.",
    sim: "The Wokwi parts are simulated microcontrollers, not a physical build. The viewer below is a model of the capstone proximity loop; the reported 95 percent accuracy and under 50 ms loop are from the original build, not measured here."
  }
};

const MODELWHY = {
  "rtos-task-scheduler": "The compiled control code runs in the Live demo panel above. This sketch stays because it shows the fan steps and the hysteresis band at a glance.",
  "dc-circuit-analyzer": "The compiled C++17 solver runs in the Live demo panel above. This sketch stays as a quick visual of the bridge; the real answer is in the report above.",
  "predictive-maintenance-ml": "The deployed model runs in the Live demo panel above. This sketch stays because it shows how the two costs move the alarm threshold.",
  "parallax-research": "The live publication is linked in the Live demo panel above. This field sketch stays because it is a playful picture of the name, not the site.",
  "clearshift": "The live app is linked in the Live demo panel above. This card sketch stays because it isolates the urgency flag from the full app.",
  "clause-check": "The live tool is linked in the Live demo panel above. This sketch stays as a small illustration of the zero upload promise, enforced by the live page's Content Security Policy.",
  "fpga-uart-spi": "The cycle accurate browser demo of both bridge versions sits in the Live demo panel above. This hand drawn sketch stays as a quick picture of the one shared register bank; the 438 and 32 checks and the synthesis numbers come from the repo.",
  "smart-parking-assistant": "The Wokwi circuit in the panel above is the runnable build; the wiring is my reference layout because the original pin map was not available. This sketch stays because it shows the 5 to 100 cm proximity feedback loop from the original capstone, with the reported 95 percent accuracy and under 50 ms loop.",
};

const VIEWERS = {
  "tandem-sim": {
    key: "tandem", tag: "TANDEM-SIM", title: "TANDEM-SIM",
    alt: "Live coupled joint pair with sliders for coupling gain, load, disturbance and link delay. Joint A and joint B angles are plotted over time with the gap in radians.",
    fallback: "Two joints are coupled over a delayed link, each with a passivity controller. Sliders set gain, load, disturbance and link delay; the pair resets every 3.2 s. At 40 N m/rad and 8 ms the repo's twin ends 0.696 rad apart without passivity and 0.111 rad with it; this viewer runs a simplified lumped model of the same pair.",
    fallbackShort: "Coupled joints, delayed link: 0.696 rad apart without passivity, 0.111 rad with it.",
    noteTag: "Documented model",
    note: "Runs on a documented lumped model using the repo's constants (J 0.000586 kg m², hand spring 0.45 N m/rad, hand damping 0.02, stall torque 1.03 N m, 0.34 N m joint), not the C11/C++20 switching twin. Repo twin result at 8 ms, 40 N m/rad: 0.696 rad apart, 0.111 rad with passivity.",
  },
  "bldc-drive": {
    key: "bldc", tag: "BLDC FOC", title: "BLDC Drive",
    alt: "Field oriented control viewer: speed step response, d and q currents and three phase current waveforms for a 20 kHz drive, with sliders for speed setpoint and load torque.",
    fallback: "A 20 kHz dq field oriented drive runs on the repo's motor constants: R 0.35 Ω, L 0.35 mH, Kt = Ke 0.043, J 1.2e−5 kg m², 4 pole pairs, 19.5 V bus, 5 A limit. Sliders set speed setpoint and load torque. Dead time compensation cuts the ripple in this model.",
    fallbackShort: "20 kHz FOC on repo motor constants: R 0.35 Ω, L 0.35 mH, 4 pole pairs, 19.5 V bus.",
    noteTag: "Documented model",
    note: "The compiled firmware runs in the Live demo panel above. This viewer stays because it shows the dq currents and the dead time effect as a clean teaching picture. It runs on a documented dq motor model with the repo's motor.json constants. The repo has software in the loop results only (dead time error at 2 A: 0.0271 to 0.0049 A rms, 1000 rpm step, 0.02 N m load step, 44 tests). No bench data.",
  },
  "plc-can-motor-rig": {
    key: "plc", tag: "PLC · CAN", title: "PLC/CAN Motor Rig",
    alt: "PLC scan cycle with two ladder rungs and three CAN nodes: PLC, drive and I/O. CAN frames travel on a 250 kbit/s bus, and a fault injection button cuts the bus to show the safe state.",
    fallback: "A PLC drives a motor over CAN at 250 kbit/s with the seven DBC messages: speed command 0x100 every 100 ms, drive status 0x180, emergency stop 0x020, fault reset 0x101, heartbeat 0x010. Cut the bus and the drive latches fault 3 after a 1.0 s command timeout. The emergency stop latches fault 4, and releasing it does not restart the motor: hold Reset for 0.5 s, then Start.",
    fallbackShort: "Seven CAN frames at 250 kbit/s, emergency stop latch, 1.0 s timeout, 0.5 s reset hold.",
    noteTag: "Documented model",
    note: "The live replay sits in the Live demo panel above. This viewer stays because it slows the CAN frame flow down enough to read each message, and it runs on a documented model built from the repo's DBC and timing table (250 kbit/s, 1.0 s command timeout, 1.5 s heartbeat watchdog, 0.5 s reset hold, 1200 rpm/s ramp). No real CAN frames from hardware are in the repo.",
  },
  "joint-cad-fea": {
    key: "haptic", tag: "3D · CAD", title: "Haptic Joint, 3D",
    alt: "Interactive 3D model of a five-part haptic joint: mount plate, bearing housing, shaft, handle with a round knob and an encoder bracket. Drag across the model to separate or assemble the parts.",
    fallback: "Five parts: mount plate 0.204 kg, bearing housing 0.109 kg, shaft 0.005 kg, handle 0.189 kg, encoder bracket 0.014 kg; 0.194 kg moves with the handle. Ø6 h6 shaft, 40 mm clamp span, 6.4 mm foot hole, Ø30 knob at 60 mm radius, top at 114 mm from the motor flange. Foot gap: as drawn 0.200 mm, 2× M3 screws −0.100 mm (fails), 2 dowels + 6.6 mm hole 0.266 mm (holds). First mode 73.37 Hz.",
    fallbackShort: "Five-part joint: Ø6 shaft, 6.4 mm foot hole, Ø30 knob at 60 mm. Drag to explode.",
    noteTag: "Code geometry + measured dims",
    note: "Geometry is built in code from the repo's measured interface dimensions and masses; outer envelopes are simplified. The repo has no STEP or GLB file, so these are not the machined CAD faces. A GLB file can replace the geometry if one is added later.",
  },
  "imu-robotic-arm": {
    key: "imu", tag: "3D · IMU", title: "IMU Arm, 3D",
    alt: "Interactive 3D arm with base, shoulder and elbow joints driven by a simulated MPU-6050 stream through a complementary filter. Move the pointer over the canvas to tilt it.",
    panelLabel: "INTERACTIVE MODEL",
    fallback: "A simulated MPU-6050 stream at 200 Hz with accelerometer noise and a 3 °/s gyro bias feeds a complementary filter that drives three servos: base, shoulder and elbow. Smoothing is the filter time constant, 10 to 300 ms. Firmware: STM32F103 Blue Pill, MPU-6050 over I2C, SG90 servos, 200 Hz IMU task, 50 Hz servo PWM.",
    fallbackShort: "Simulated MPU-6050 at 200 Hz, complementary filter, three-servo arm.",
    noteTag: "Documented model",
    note: "Runs on a documented model: a simulated MPU-6050 stream, not captured sensor data. The arm is procedural. The repo firmware is in progress with no hardware captures, so servo calibration and end stops are not shown. The real Wokwi circuit sits in the panel above; this viewer is only the angle model.",
  },
  "heat-management-system": {
    key: "heat", tag: "THERMAL", title: "Heat Management System",
    alt: "Thermal model with sliders for ambient temperature, heat load and fan speed, a live temperature curve with the repo's fan threshold bands and a time to steady state readout.",
    panelLabel: "INTERACTIVE MODEL",
    fallback: "A first order thermal plant with sliders for ambient, load and fan. Fan thresholds from the repo: at or below 30 °C off, 30 to 60 °C 47%, 60 to 85 °C 70%, above 85 °C 100%. Turn on the inverted PMOS bug and the duty falls as temperature rises. Time to steady state is the 95% settling time of the curve.",
    fallbackShort: "Thermal model with repo fan bands at 30, 60 and 85 °C, and the inverted PMOS bug.",
    noteTag: "Documented model + repo thresholds",
    note: "Runs on a first order thermal model with the repo's fan threshold bands and the inverted PMOS PWM bug (255 − duty). The thermal constants are illustrative: the repo gives no plant constants, and the ±2 °C result belongs to the MTE301 group build and is not measured again here. The real Wokwi circuit sits in the panel above.",
  },
};

let viewerModPromise = null;
const viewerState = new WeakMap();
function loadViewerModule() {
  if (!viewerModPromise) {
    viewerModPromise = import("./viewers.js?v=2").catch((err) => {
      viewerModPromise = null;
      throw err;
    });
  }
  return viewerModPromise;
}
function wokwiPanelHTML(slug) {
  const w = WOKWI[slug];
  if (!w) return "";
  return (
    '<section class="demo-panel wokwi-panel" aria-label="Real Wokwi circuit">' +
      '<div class="demo-head mono"><span>REAL CIRCUIT · WOKWI</span><span>' + esc(w.tag) + "</span></div>" +
      '<figure class="wokwi-figure">' +
        '<img src="' + esc(w.img) + '" alt="' + esc(w.alt) + '" loading="lazy" decoding="async" width="' + w.imgW + '" height="' + w.imgH + '" />' +
        '<figcaption>' + esc(w.figcap) + "</figcaption>" +
      "</figure>" +
      '<div class="wokwi-copy">' +
        '<h3 class="wokwi-title">' + esc(w.title) + "</h3>" +
        "<p>" + esc(w.lede) + "</p>" +
        (w.what ? '<p class="wokwi-what"><span class="vn-tag">What you will see</span>' + esc(w.what) + "</p>" : "") +
        '<ul class="wokwi-points">' + w.points.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>" +
        '<div class="wokwi-actions">' +
          '<a class="story-link is-live" href="' + esc(w.runHref) + '" target="_blank" rel="noopener">' + esc(w.runLabel) + ' <span aria-hidden="true">↗</span></a>' +
          '<a class="story-link" href="' + esc(w.filesHref) + '" target="_blank" rel="noopener">Wokwi files on GitHub <span aria-hidden="true">↗</span></a>' +
        "</div>" +
      "</div>" +
      '<div class="wokwi-notes">' +
        '<p><span class="vn-tag">How to run</span>' + esc(w.steps) + "</p>" +
        '<p><span class="vn-tag">Honest note</span>' + esc(w.honest) + "</p>" +
        (w.publicNote ? '<p><span class="vn-tag">Public circuit</span>' + esc(w.publicNote) + "</p>" : "") +
      "</div>" +
    "</section>"
  );
}
function liveDemoPanelHTML(slug) {
  const d = LIVEDEMOS[slug];
  if (!d) return "";
  const embedStyle = d.embed && (d.embedHeight || d.embedHeightMobile)
    ? ' style="--embed-h:' + Number(d.embedHeight || 760) + 'px;--embed-h-mobile:' + Number(d.embedHeightMobile || 1180) + 'px"'
    : "";
  const media = d.embed
    ? '<div class="live-embed"' + embedStyle + '><iframe src="' + esc(d.embed) + '" title="' + esc(d.embedTitle || d.title) + '" loading="lazy"></iframe></div>'
    : '<figure class="wokwi-figure">' +
        '<img src="' + esc(d.img) + '" alt="' + esc(d.alt) + '" loading="lazy" decoding="async" />' +
        '<figcaption>' + esc(d.figcap) + "</figcaption>" +
      "</figure>";
  return (
    '<section class="demo-panel wokwi-panel live-panel" aria-label="Live demo">' +
      '<div class="demo-head mono"><span>' + esc(d.head || "LIVE DEMO") + "</span><span>" + esc(d.tag) + "</span></div>" +
      media +
      '<div class="wokwi-copy">' +
        '<h3 class="wokwi-title">' + esc(d.title) + "</h3>" +
        "<p>" + esc(d.lede) + "</p>" +
        '<ul class="wokwi-points">' + d.points.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>" +
        '<div class="wokwi-actions">' +
          '<a class="story-link is-live" href="' + esc(d.runHref) + '" target="_blank" rel="noopener">' + esc(d.runLabel) + ' <span aria-hidden="true">↗</span></a>' +
          '<a class="story-link" href="' + esc(d.filesHref) + '" target="_blank" rel="noopener">' + esc(d.filesLabel || "Repo on GitHub") + ' <span aria-hidden="true">↗</span></a>' +
        "</div>" +
      "</div>" +
      '<div class="wokwi-notes">' +
        '<p><span class="vn-tag">What is real</span>' + esc(d.real) + "</p>" +
        '<p><span class="vn-tag">What is simulated</span>' + esc(d.honest) + "</p>" +
        '<p><span class="vn-tag">How to run</span>' + esc(d.steps) + "</p>" +
      "</div>" +
    "</section>"
  );
}
function viewerPanelHTML(p, v, catLabel) {
  return (
    '<section class="demo-panel viewer-panel" data-viewer="' + v.key + '" data-mode="full" aria-label="Interactive viewer">' +
      '<div class="demo-head mono"><span>' + (v.panelLabel || "INTERACTIVE MODEL") + " · " + esc(v.tag) + '</span><span>' + esc(catLabel) + " · " + esc(p.year) + "</span></div>" +
      '<div class="demo-canvas viewer-stage">' +
        '<canvas role="img" aria-label="' + esc(v.alt) + '"></canvas>' +
        '<p class="viewer-fallback"><b>' + esc(v.title) + "</b> " + esc(v.fallback) + ' <span class="vf-status">Loading the interactive viewer…</span></p>' +
      "</div>" +
      '<div class="viewer-readout" data-viewer-readout></div>' +
      '<div class="demo-controls viewer-controls" data-viewer-controls></div>' +
      '<p class="viewer-note"><span class="vn-tag">' + esc(v.noteTag) + "</span>" + esc(v.note) + "</p>" +
      (MODELWHY[p.slug] ? '<p class="viewer-note demo-why"><span class="vn-tag">Why this model</span>' + esc(MODELWHY[p.slug]) + "</p>" : "") +
    "</section>"
  );
}
function failViewer(el, msg) {
  el.classList.add("is-failed");
  const s = el.querySelector(".vf-status");
  if (s) s.textContent = msg;
}
async function mountViewerEl(el) {
  const st = viewerState.get(el);
  if (!st || st.loading || st.api) return;
  st.loading = true;
  let mod = null;
  try { mod = await loadViewerModule(); } catch (err) { console.warn("Viewer module failed to load.", err); }
  if (!mod) { st.loading = false; failViewer(el, "The interactive viewer could not load. The text above still describes it."); return; }
  if (!document.contains(el) || viewerState.get(el) !== st) { st.loading = false; return; }
  const api = await mod.mountViewer(el, { reduced: REDUCED });
  st.loading = false;
  if (!api) { failViewer(el, "The interactive viewer is not available in this browser. The text above still describes it."); return; }
  if (!document.contains(el) || viewerState.get(el) !== st) { api.destroy(); return; }
  st.api = api;
  el.classList.add("is-live");
  if (st.visible && !st.paused && !(storyOpen && el.dataset.mode === "compact")) api.start();
}
function initViewers(root) {
  if (!root || !("IntersectionObserver" in window)) return;
  const els = $$("[data-viewer]", root).filter((el) => !viewerState.has(el));
  els.forEach((el) => {
    const st = { api: null, loading: false, visible: false, paused: false, io: null };
    viewerState.set(el, st);
    st.io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.target !== el) return;
        st.visible = en.isIntersecting;
        if (en.isIntersecting) {
          if (!st.api && !st.loading) mountViewerEl(el);
          else if (st.api && !st.paused && !(storyOpen && el.dataset.mode === "compact")) st.api.start();
        } else if (st.api) st.api.stop();
      });
    }, { rootMargin: "120px 0px" });
    st.io.observe(el);
  });
}
function destroyViewers(root) {
  if (!root) return;
  $$("[data-viewer]", root).forEach((el) => {
    const st = viewerState.get(el);
    if (!st) return;
    if (st.io) st.io.disconnect();
    if (st.api) st.api.destroy();
    viewerState.delete(el);
  });
}
function pauseCompacts(pause) {
  $$("[data-viewer][data-mode='compact']").forEach((el) => {
    const st = viewerState.get(el);
    if (!st || !st.api) return;
    if (pause) {
      if (!st.paused) { st.paused = true; st.api.stop(); }
    } else if (st.paused) {
      st.paused = false;
      if (st.visible) st.api.start();
    }
  });
}

let activeFilter = "all";

/* ── project showcase: the Star Stream map ───────────────────────
   Eighteen projects are grouped into four constellations. The map
   picks one star; one blue scenario window shows its live look,
   short line, tech and a door into the story. On narrow screens the
   map folds into a compact grouped list.
──────────────────────────────────────────────────────────────── */
const SHOWCASE_GROUPS = [
  {
    key: "motion", tag: "Main Scenario", label: "Motion & Control",
    slugs: ["tandem-sim", "bldc-drive", "bldc-driver-board", "motor-test-rig", "plc-can-motor-rig", "rtos-task-scheduler", "tandem-control-model", "imu-robotic-arm"],
    line: ["tandem-sim", "bldc-drive", "bldc-driver-board", "motor-test-rig", "rtos-task-scheduler", "imu-robotic-arm", "tandem-control-model"],
  },
  {
    key: "form", tag: "Main Scenario", label: "Hardware & Form",
    slugs: ["fpga-uart-spi", "joint-cad-fea", "heat-management-system", "smart-parking-assistant"],
    line: ["joint-cad-fea", "fpga-uart-spi", "heat-management-system", "smart-parking-assistant"],
  },
  {
    key: "code", tag: "Main Scenario", label: "Software & Research",
    slugs: ["predictive-maintenance-ml", "clearshift", "sentinel", "parallax-research"],
    line: ["clearshift", "predictive-maintenance-ml", "sentinel", "parallax-research"],
  },
  {
    key: "tools", tag: "Sub Scenario", label: "Tools & Craft",
    slugs: ["dc-circuit-analyzer", "clause-check"],
    line: ["dc-circuit-analyzer", "clause-check"],
  },
];

const SHOWCASE_STARS = {
  "fpga-uart-spi": { x: 13, y: 23, short: "FPGA Bridge" },
  "joint-cad-fea": { x: 32, y: 15, short: "Haptic Joint" },
  "heat-management-system": { x: 19, y: 40, short: "Heat System" },
  "smart-parking-assistant": { x: 41, y: 33, short: "Smart Parking" },
  "predictive-maintenance-ml": { x: 60, y: 24, short: "Predictive ML" },
  "clearshift": { x: 78, y: 14, short: "ClearShift" },
  "sentinel": { x: 69, y: 39, short: "Sentinel" },
  "parallax-research": { x: 89, y: 31, short: "Parallax" },
  "tandem-sim": { x: 10, y: 67, short: "TANDEM-SIM" },
  "bldc-drive": { x: 24, y: 78, short: "BLDC Drive" },
  "bldc-driver-board": { x: 30, y: 69, short: "Driver Board" },
  "motor-test-rig": { x: 37, y: 58, short: "Motor Rig" },
  "plc-can-motor-rig": { x: 8, y: 89, short: "PLC/CAN Rig" },
  "rtos-task-scheduler": { x: 27, y: 90, short: "RTOS Tasks" },
  "tandem-control-model": { x: 40, y: 70, short: "Tandem Model" },
  "imu-robotic-arm": { x: 44, y: 86, short: "IMU Arm" },
  "dc-circuit-analyzer": { x: 66, y: 63, short: "DC Solver" },
  "clause-check": { x: 85, y: 76, short: "Clause Check" },
};

const SHOWCASE_GROUP_LABELS = {
  form: { x: 6.5, y: 6, text: "Main Scenario · Hardware & Form" },
  code: { x: 55.5, y: 6, text: "Main Scenario · Software & Research" },
  motion: { x: 5, y: 55.5, text: "Main Scenario · Motion & Control" },
  tools: { x: 62, y: 54.5, text: "Sub Scenario · Tools & Craft" },
};

let showcaseActive = "bldc-driver-board";
let showcaseDemo = null;

function groupForSlug(slug) {
  return SHOWCASE_GROUPS.find((g) => g.slugs.includes(slug)) || SHOWCASE_GROUPS[0];
}

function showcaseStar(p, active) {
  const m = SHOWCASE_STARS[p.slug];
  if (!m) return "";
  return (
    '<button type="button" class="star-btn" data-pick="' + p.slug + '" style="left:' + m.x + '%;top:' + m.y + '%" aria-pressed="' + (active ? "true" : "false") + '" aria-label="' + esc(p.title + ", " + p.subtitle) + '">' +
      '<span class="star-glyph" aria-hidden="true"></span>' +
      '<span class="star-name">' + esc(m.short) + "</span>" +
    "</button>"
  );
}

function showcaseWindowHTML(p) {
  const g = groupForSlug(p.slug);
  const i = PROJECTS.findIndex((x) => x.slug === p.slug);
  const v = VIEWERS[p.slug];
  const w = WOKWI[p.slug];
  const ext = p.links.find((l) => l.live);
  const kind = LIVEDEMOS[p.slug] ? "LIVE DEMO IN STORY" : "INTERACTIVE MODEL";
  const tech = p.stack.slice(0, 5).map((s) => "<li>" + esc(s) + "</li>").join("");
  const fact = p.facts[0] ? p.facts[0][0].toUpperCase() + " · " + p.facts[0][1] : "";
  return (
    '<article class="scenario-window" aria-labelledby="showcaseTitle">' +
      '<div class="sw-head mono"><span>[ ' + esc(g.tag) + " · " + esc(g.label) + ' ]</span><span class="sw-ctrl" aria-hidden="true">❐ ✖</span></div>' +
      '<div class="sw-meta mono"><span>' + esc(kind) + "</span>" + (w ? '<span class="sw-wokwi">REAL WOKWI CIRCUIT IN STORY</span>' : "<span>" + esc(p.year) + "</span>") + "</div>" +
      '<div class="sw-stage" id="showcaseStage"></div>' +
      '<div class="sw-body">' +
        '<p class="sw-overline mono">RECORD ' + pad2(i + 1) + " / " + pad2(PROJECTS.length) + " · " + esc(p.kicker) + "</p>" +
        '<h3 class="sw-title" id="showcaseTitle">' + esc(p.title) + "</h3>" +
        '<p class="sw-sub">' + esc(p.subtitle) + "</p>" +
        '<p class="sw-short">' + esc(p.short) + "</p>" +
        '<p class="sw-proof"><span class="sw-proof-tag mono">PROVES</span> ' + esc(p.proves) + "</p>" +
        '<ul class="sw-tech" aria-label="Tech">' + tech + "</ul>" +
        '<div class="sw-actions">' +
          '<a class="story-link is-live" href="#/work/' + p.slug + '">Open the story <span aria-hidden="true">→</span></a>' +
          (ext ? '<a class="story-link" href="' + esc(ext.href) + '" target="_blank" rel="noopener">' + esc(ext.label) + ' <span aria-hidden="true">↗</span></a>' : "") +
        "</div>" +
      "</div>" +
      '<div class="sw-foot mono"><span>' + esc(fact) + "</span><span>Constellations are watching</span></div>" +
    "</article>"
  );
}

function showcaseHTML(activeSlug) {
  const active = PROJECTS.find((p) => p.slug === activeSlug) || PROJECTS[0];
  const lines = SHOWCASE_GROUPS.map((g) =>
    '<polyline data-line="' + g.key + '" points="' + g.line.map((s) => { const m = SHOWCASE_STARS[s]; return m.x + "," + m.y; }).join(" ") + '" />'
  ).join("");
  const groupLabels = SHOWCASE_GROUPS.map((g) => {
    const l = SHOWCASE_GROUP_LABELS[g.key];
    return '<span class="map-group" style="left:' + l.x + '%;top:' + l.y + '%">' + esc(l.text) + "</span>";
  }).join("");
  const stars = SHOWCASE_GROUPS.reduce((html, g) => {
    return html + g.slugs.map((slug) => {
      const p = PROJECTS.find((x) => x.slug === slug);
      return p ? showcaseStar(p, p.slug === active.slug) : "";
    }).join("");
  }, "");
  const featured = ["bldc-driver-board", "bldc-drive", "tandem-sim", "plc-can-motor-rig"];
  const indexGroups = [
    { key: "featured", tag: "Top four", label: "For hardware roles", slugs: featured, featured: true },
  ].concat(SHOWCASE_GROUPS.map((g) => ({
    ...g,
    slugs: g.slugs.filter((slug) => !featured.includes(slug)),
  })).filter((g) => g.slugs.length));
  const index = indexGroups.map((g) => {
    const btns = g.slugs.map((slug) => {
      const p = PROJECTS.find((x) => x.slug === slug);
      if (!p) return "";
      const n = PROJECTS.findIndex((x) => x.slug === slug);
      return '<button type="button" class="index-star" data-pick="' + p.slug + '" aria-pressed="' + (p.slug === active.slug) + '"><span class="index-num mono">' + pad2(n + 1) + '</span><span class="index-main"><span class="index-title">' + esc(p.title) + '</span><span class="index-proof">' + esc(p.proves) + "</span></span></button>";
    }).join("");
    return '<div class="index-group"><p class="index-group-head mono">[ ' + esc(g.tag) + " · " + esc(g.label) + ' ]</p><div class="index-grid' + (g.featured ? " is-featured" : "") + '">' + btns + "</div></div>";
  }).join("");
  return (
    '<div class="showcase-grid">' +
      '<section class="constellation-map" aria-label="Star Stream project map">' +
        '<div class="map-head mono"><span>[ STAR STREAM · CHANNEL #BI-7623 ]</span><span>18 STARS · 4 CONSTELLATIONS</span></div>' +
        '<div class="map-sky">' +
          '<span class="map-watermark" aria-hidden="true">STAR<br />STREAM</span>' +
          '<svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + lines + "</svg>" +
          groupLabels + stars +
        "</div>" +
        '<p class="map-foot mono"><span>[ A handful of constellations admire this scenario. ]</span><span>[ \'Secretive Plotter\' is watching. ]</span></p>' +
      "</section>" +
      '<div class="showcase-picker">' +
        '<nav class="star-index" aria-label="Pick a project">' + index + "</nav>" +
        '<div id="scenarioWindow">' + showcaseWindowHTML(active) + "</div>" +
      "</div>" +
    "</div>" +
    '<p class="sr-only" id="showcaseLive" role="status" aria-live="polite"></p>'
  );
}

function mountShowcaseLive(p) {
  const root = $("#projectShowcase");
  const stage = root ? $("#showcaseStage", root) : null;
  if (!stage) return;
  if (showcaseDemo) { showcaseDemo.destroy(); showcaseDemo = null; }
  const v = VIEWERS[p.slug];
  if (v) {
    stage.innerHTML = '<div class="showcase-live" data-viewer="' + v.key + '" data-mode="compact"><canvas role="img" aria-label="' + esc(v.alt) + '"></canvas><p class="viewer-fallback viewer-fallback-sm"><b>' + esc(v.title) + "</b> " + esc(v.fallbackShort) + ' <span class="vf-status">Loading the interactive model…</span></p></div>';
    initViewers(stage);
  } else {
    stage.innerHTML = '<div class="showcase-live showcase-sketch"><canvas data-showcase-canvas aria-hidden="true"></canvas></div>';
    showcaseDemo = mountDemo(p.slug, $("canvas", stage), null, true);
  }
}

function selectShowcase(slug) {
  const root = $("#projectShowcase");
  const p = PROJECTS.find((x) => x.slug === slug);
  if (!root || !p || slug === showcaseActive) return;
  showcaseActive = slug;
  $$("[data-pick]", root).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pick === slug)));
  const g = groupForSlug(slug);
  $$(".map-lines polyline", root).forEach((line) => line.classList.toggle("is-on", line.dataset.line === g.key));
  const win = $("#scenarioWindow", root);
  if (win) {
    destroyViewers(win);
    if (showcaseDemo) { showcaseDemo.destroy(); showcaseDemo = null; }
    win.innerHTML = showcaseWindowHTML(p);
  }
  mountShowcaseLive(p);
  if (win && window.matchMedia("(max-width: 920px)").matches) {
    win.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  }
  const live = $("#showcaseLive", root);
  if (live) live.textContent = "Scenario window: " + p.title + ", " + p.subtitle + ".";
}

function renderProjects() {
  const root = $("#projectShowcase");
  if (!root) return;
  const active = PROJECTS.find((p) => p.slug === showcaseActive) || PROJECTS[0];
  showcaseActive = active.slug;
  root.innerHTML = showcaseHTML(showcaseActive);
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick]");
    if (!btn || !root.contains(btn)) return;
    selectShowcase(btn.dataset.pick);
  });
  const g = groupForSlug(active.slug);
  $$(".map-lines polyline", root).forEach((line) => line.classList.toggle("is-on", line.dataset.line === g.key));
  mountShowcaseLive(active);
}

/* ── project story ─────────────────────────────────────────────── */
let currentSlug = null;
let currentDemo = null;
let lastFocus = null;
let fromSite = false;

function storyHTML(p, i) {
  const n = PROJECTS.length;
  const prevIdx = (i - 1 + n) % n;
  const nextIdx = (i + 1) % n;
  const prev = PROJECTS[prevIdx];
  const next = PROJECTS[nextIdx];
  const catLabel = p.cats.map((c) => CATS[c].label).join(" · ");
  const v = VIEWERS[p.slug];
  const wokwiPanel = wokwiPanelHTML(p.slug);
  const livePanel = liveDemoPanelHTML(p.slug);
  const why = MODELWHY[p.slug];
  const embeddedLive = LIVEDEMOS[p.slug] && LIVEDEMOS[p.slug].embed;
  const honesty = HONEST[p.slug];
  const demoPanel = embeddedLive
    ? ""
    : v
      ? viewerPanelHTML(p, v, catLabel)
      : '<section class="demo-panel" aria-label="Interactive model">' +
        '<div class="demo-head mono"><span>INTERACTIVE MODEL · ' + esc(p.demoTag) + '</span><span>' + esc(catLabel) + " · " + esc(p.year) + "</span></div>" +
        '<div class="demo-canvas"><canvas id="storyCanvas" role="img" aria-label="' + esc(p.demoAlt) + '"></canvas></div>' +
        '<div class="demo-controls" id="storyControls"></div>' +
        '<p class="demo-caption">' + p.demoCaption + "</p>" +
        (why ? '<p class="viewer-note demo-why"><span class="vn-tag">Why this model</span>' + esc(why) + "</p>" : "") +
      "</section>";
  return (
    '<header class="story-head">' +
      '<p class="eyebrow"><span class="sec-num mono">' + pad2(i + 1) + "</span>" + esc(p.kicker) + "</p>" +
      '<div class="story-title-row"><h2 class="story-title" id="storyTitle" tabindex="-1">' + esc(p.title) + '</h2><span class="story-sub">' + esc(p.subtitle) + "</span></div>" +
      '<p class="story-intro">' + esc(p.summary) + "</p>" +
    "</header>" +
    '<div class="story-layout">' +
      '<div class="story-main">' +
        (honesty ? '<p class="story-honesty" role="note" aria-label="What is real and what is simulated"><span class="hon-tag">Real</span><span class="hon-real">' + esc(honesty.real) + '</span><span class="hon-tag">Simulated</span><span class="hon-sim">' + esc(honesty.sim) + '</span></p>' : '') +
        wokwiPanel +
        livePanel +
        demoPanel +
        (p.image ? '<figure class="story-figure"><img src="' + esc(p.image.src) + '" alt="' + esc(p.image.alt) + '" loading="lazy" decoding="async" /><figcaption>' + esc(p.image.cap) + "</figcaption></figure>" : "") +
        '<section class="story-sec"><h3>Problem</h3><p>' + esc(p.problem) + "</p></section>" +
        '<section class="story-sec"><h3>What I built</h3>' + p.build.map((x) => "<p>" + esc(x) + "</p>").join("") + "</section>" +
        '<section class="story-sec"><h3>What works</h3><ul class="checks">' + p.works.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul></section>" +
        (p.limits ? '<section class="story-sec"><h3>What it does not claim</h3><p class="limits">' + esc(p.limits) + "</p></section>" : "") +
      "</div>" +
      '<aside class="story-side">' +
        '<div class="side-card"><h3>Numbers</h3><dl class="facts">' + p.facts.map(([k, v]) => '<div class="fact"><dt>' + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl></div>" +
        '<div class="side-card"><h3>Stack</h3><ul class="chips">' + p.stack.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ul></div>" +
        '<div class="side-card"><h3>Links</h3><div class="story-link-list">' + p.links.map((l) => '<a class="story-link' + (l.live ? " is-live" : "") + '" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + ' <span aria-hidden="true">↗</span></a>').join("") + (p.note ? '<span class="story-note">' + esc(p.note) + "</span>" : "") + "</div></div>" +
      "</aside>" +
    "</div>" +
    '<nav class="story-pager" aria-label="More projects">' +
      '<button type="button" class="pager-btn pager-prev" data-go="' + prev.slug + '"><span class="mono">← previous · ' + pad2(prevIdx + 1) + "</span>" + esc(prev.title) + "</button>" +
      '<button type="button" class="pager-btn pager-next" data-go="' + next.slug + '"><span class="mono">next · ' + pad2(nextIdx + 1) + " →</span>" + esc(next.title) + "</button>" +
    "</nav>"
  );
}

function openStory(slug, push) {
  const story = $("#story");
  const storyBody = $("#storyBody");
  const storyScroll = $("#storyScroll");
  const storyCount = $("#storyCount");
  const i = PROJECTS.findIndex((p) => p.slug === slug);
  if (i < 0 || !story || !storyBody) return;
  const p = PROJECTS[i];
  if (currentDemo) currentDemo.destroy();
  destroyViewers(storyBody);
  storyBody.innerHTML = storyHTML(p, i);
  story.hidden = false;
  story.setAttribute("aria-hidden", "false");
  document.documentElement.classList.add("story-open");
  storyOpen = true;
  currentSlug = slug;
  pauseCompacts(true);
  if (storyCount) storyCount.textContent = pad2(i + 1) + " / " + PROJECTS.length;
  if (storyScroll) storyScroll.scrollTop = 0;
  currentDemo = mountDemo(slug, $("#storyCanvas", storyBody), $("#storyControls", storyBody), false);
  initViewers(storyBody);
  if (push && location.hash !== "#/work/" + slug) history.replaceState(null, "", "#/work/" + slug);
  const title = $("#storyTitle", storyBody);
  if (title) title.focus({ preventScroll: true });
  $$("[data-go]", storyBody).forEach((b) => {
    b.addEventListener("click", () => openStory(b.dataset.go, true));
  });
}

function closeStoryNow() {
  const story = $("#story");
  const storyBody = $("#storyBody");
  if (!story || story.hidden) return;
  story.hidden = true;
  story.setAttribute("aria-hidden", "true");
  document.documentElement.classList.remove("story-open");
  storyOpen = false;
  pauseCompacts(false);
  if (currentDemo) currentDemo.destroy();
  currentDemo = null;
  currentSlug = null;
  destroyViewers(storyBody);
  if (storyBody) storyBody.innerHTML = "";
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  else document.getElementById("work")?.scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
  lastFocus = null;
}

function requestClose() {
  const story = $("#story");
  if (!story || story.hidden) return;
  if (fromSite) {
    fromSite = false;
    history.back();
  } else {
    closeStoryNow();
    history.replaceState(null, "", "#work");
    document.getElementById("work")?.scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
  }
}

function route(source) {
  const story = $("#story");
  if (!story) return;
  const m = location.hash.match(/^#\/work\/([a-z0-9-]+)$/);
  if (m) {
    if (story.hidden) {
      lastFocus = document.querySelector('.card[data-slug="' + m[1] + '"]') || document.activeElement;
    }
    if (source === "hash") fromSite = true;
    if (currentSlug !== m[1] || story.hidden) openStory(m[1], false);
    return;
  }
  if (!story.hidden) closeStoryNow();
}

function initStory() {
  $("#storyClose")?.addEventListener("click", requestClose);
  $("#storyBack")?.addEventListener("click", requestClose);
  window.addEventListener("hashchange", () => route("hash"));
  window.addEventListener("popstate", () => route("pop"));
  document.addEventListener("keydown", (e) => {
    const story = $("#story");
    if (!story || story.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); requestClose(); return; }
    if (e.key !== "Tab") return;
    const focusables = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', story)
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || !story.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}
/* ── track record ──────────────────────────────────────────────── */
const ROLES = [
  {
    role: "Webmaster and Full Stack Developer",
    org: "Mechatronics Course Union (MCU), Toronto Metropolitan University",
    date: "Jun 2026 to Present",
    link: { label: "tmutron.ca", href: "https://tmutron.ca" },
    bullets: [
      "Sole developer of tmutron.ca: six hand coded pages on GitHub Pages, cutting hosting from $240 to $20 a year (92%) against the agency quote.",
      "Built a WebGL home page with four inverse kinematics robot arms and a frame rate monitor, plus an Academics section with 37 courses and search.",
      "Hand coded the visual system: canvas particle and circuit backgrounds, a 3D coverflow carousel, RGB split glitch on load, a custom HUD cursor, scroll progress and per section effects.",
      "Integrated a live Square shop, Discord and social links, a light/dark toggle, page transitions and a fully responsive layout.",
    ],
  },
  {
    role: "Cofounder, Technology",
    org: "Parallax Research Group · Toronto",
    date: "2026 to Present",
    link: { label: "parallaxresearchgroup.ca", href: "https://www.parallaxresearchgroup.ca" },
    bullets: [
      "Cofounded an independent research group publishing data driven analysis across markets, technology and company fundamentals.",
      "Run the technology desk: AI infrastructure, hardware supply chains and the engineering constraints that shape what actually gets built.",
      "Built parallaxresearchgroup.ca (Next.js, TypeScript, Vercel) with a Supabase subscriber system using double opt in and idempotent unsubscribe.",
      "Set up DNS, SPF, DKIM and DMARC so the daily brief reaches real subscribers; ship the daily morning brief and keep the archive addressable.",
    ],
  },
  {
    role: "Director of Communications, Operations and Media",
    org: "Metropolitan Undergraduate Engineering Society (MUES), TMU",
    date: "Leadership",
    bullets: [
      "Responsible for communications, operations and media for the undergraduate engineering society.",
    ],
  },
  {
    role: "Membership Lead",
    org: "ASHRAE TMU",
    date: "Leadership",
    bullets: ["Membership lead at ASHRAE TMU."],
  },
  {
    role: "Creator, Internship OS Lite",
    org: "Gumroad · free digital product",
    date: "Dec 2026",
    bullets: ["Built and published a free internship application tracker and template kit for GTA students."],
  },
  {
    role: "Program Leader (Take the LEAD) and Senior Assistant",
    org: "LiftED Literacy and Leadership · Toronto",
    date: "Jul 2023 to Present",
    bullets: [
      "Teach about 15 students in grades 6 to 8 alone for the full year; they build a Community Action Plan and present it at City Hall.",
      "Flagged a 15% attendance drop in a 100+ student program; a schedule change recovered it in 6 weeks.",
      "Cut report time by about 30%.",
    ],
  },
  {
    role: "Web Designer",
    org: "Can Crops Inc. · North York",
    date: "May to Jul 2026",
    bullets: [
      "Designed and launched a responsive six-page website and 30+ branded assets for an early-stage startup.",
      "A reusable component library cut production time on later assets by roughly 40%.",
      "Trimmed front-end weight with image compression, lazy loading and CSS/JS cleanup: about 30% faster pages on desktop and mobile.",
    ],
  },
  {
    role: "Intake Worker",
    org: "Settlement Assistance & Family Support Services (SAFSS) · Toronto",
    date: "May to Jul 2026",
    bullets: [
      "Processed intake and registration for 30+ walk-in cases per week, with zero data integrity errors across the term.",
      "Designed an intake checklist that cut onboarding time by about 20% and made documentation consistent across staff.",
      "Maintained 150+ confidential client files and produced weekly participation reports across 4 service streams.",
    ],
  },
  {
    role: "Administrative Assistant",
    org: "Rosalie Hall Mental Health Institution · Toronto",
    date: "Jul 2024 to Aug 2025",
    bullets: [
      "Rebuilt the Excel tracking system for 50+ users, cutting reports from about 3 hours to under 45 minutes.",
      "The updated data-entry protocol was adopted across 3 program teams and improved audit readiness.",
      "Supported clinical and daycare programming and food bank and clothing drive operations, with full confidentiality.",
      "Monthly dashboards for clinical leadership that fed into staffing and resource decisions.",
    ],
  },
  {
    role: "Senior Program Assistant",
    org: "Leacock Foundation · Toronto",
    date: "Feb 2023 to Oct 2025",
    bullets: [
      "Tracked 100+ students across 4 streams; spotted a 15% attendance drop and led a schedule change that recovered it within 6 weeks.",
      "Redesigned evaluation documentation, cutting report time by 30% and enabling same-week funder submissions.",
      "Certificate of Recognition, Leacock Foundation.",
    ],
  },
  {
    role: "League Ambassador",
    org: "JAM Sports · Toronto",
    date: "Sep to Dec 2022",
    bullets: ["Coordinated logistics for 30+ participants per session with zero incidents."],
  },
];

function renderTimeline() {
  const tl = $("#timeline");
  if (!tl) return;
  tl.innerHTML = ROLES.map((r, i) => {
    const open = i === 0;
    return (
      '<article class="role' + (open ? " is-open" : "") + '">' +
        '<h3><button class="role-btn" type="button" aria-expanded="' + open + '" aria-controls="role-panel-' + i + '">' +
          '<span class="role-date mono">' + esc(r.date) + "</span>" +
          '<span class="role-main"><span class="role-title">' + esc(r.role) + '</span><span class="role-org">' + esc(r.org) + "</span></span>" +
          '<span class="role-plus" aria-hidden="true"></span>' +
        "</button></h3>" +
        '<div class="role-panel" id="role-panel-' + i + '"' + (open ? "" : " hidden") + ">" +
          "<ul>" + r.bullets.map((b) => "<li>" + esc(b) + "</li>").join("") + "</ul>" +
          (r.link ? '<a class="role-link" href="' + esc(r.link.href) + '" target="_blank" rel="noopener">' + esc(r.link.label) + ' <span aria-hidden="true">↗</span></a>' : "") +
        "</div>" +
      "</article>"
    );
  }).join("");
  tl.addEventListener("click", (e) => {
    const btn = e.target.closest(".role-btn");
    if (!btn || !tl) return;
    const article = btn.closest(".role");
    const willOpen = !article.classList.contains("is-open");
    $$(".role", tl).forEach((r) => {
      r.classList.remove("is-open");
      const b = $(".role-btn", r);
      if (b) b.setAttribute("aria-expanded", "false");
      const panel = $(".role-panel", r);
      if (panel) panel.hidden = true;
    });
    if (willOpen) {
      article.classList.add("is-open");
      btn.setAttribute("aria-expanded", "true");
      const panel = $(".role-panel", article);
      if (panel) panel.hidden = false;
    }
  });
}

/* ── quick answers console (rules, not AI) ─────────────────────── */
const CONSOLE_RULES = [
  [/tandem|digital twin|haptic joint|passivity/, "TANDEM-SIM: a switching level twin of a haptic joint with unmodified C11 field oriented control firmware inside it. 8,271 of 16,384 bytes, a 20 kHz current loop inside a 1 MHz inverter, 46 test cases. Two joints over one UDP socket end 0.696 rad apart at 8 ms of delay; a passivity controller holds them to 0.111 rad. <a href='https://github.com/dwijjoshi14/Tandem-Sim' target='_blank' rel='noopener'>github ↗</a>"],
  [/motor.test|test rig|step.test|torque.constant|load.cell/, "Motor Test Rig: an OpenSCAD bench fixture for a 42 mm BLDC motor with a torque arm against an 80 mm load cell, plus a Python step test. The mock backend produces synthetic data and the fixture has not been built or printed yet. The live demo runs the same analysis on a sample mock capture. <a href='https://dwijjoshi14.github.io/demos/motor-test-rig/' target='_blank' rel='noopener'>open the demo ↗</a>"],
  [/bldc|dead.time|field.oriented|space vector|\bfoc\b/, "BLDC Drive: a 20 kHz field oriented drive in C11 for a 24 V motor. Dead time compensation cuts simulated current error at 2 A from 0.0271 to 0.0049 A rms. Latched protection covers five faults; 44 tests, software in the loop. <a href='https://github.com/dwijjoshi14/bldc-drive' target='_blank' rel='noopener'>github ↗</a>"],
  [/\bplc\b|\bcan\b|motor rig|\bdbc\b|e-?stop/, "PLC/CAN Motor Rig: seven CAN 2.0A messages at 250 kbit/s in one DBC file, with a drive node, an I/O node, watchdogs and a latching emergency stop. 76 tests and 26 acceptance checks. <a href='https://dwijjoshi14.github.io/plc-can-motor-rig/' target='_blank' rel='noopener'>open the replay ↗</a>"],
  [/fpga|uart|spi|verilog|ice40/, "FPGA UART/SPI Bridge: a UART and an SPI slave sharing one four register bank. 438 self checking checks pass; iCE40 UP5K synthesis uses 300 of 5,280 LUT4 at 59.82 MHz reported maximum against 12 MHz. An async FIFO version adds two 16 byte queues between 12 MHz and 24 MHz clocks and passes 32 checks. Both run in a cycle accurate browser demo. Not yet on hardware. <a href='https://dwijjoshi14.github.io/demos/fpga-uart-spi/' target='_blank' rel='noopener'>open the demo ↗</a>"],
  [/rtos|freertos|semaphore|queue|mutex|hysteresis/, "RTOS Task Scheduler: three FreeRTOS tasks on a first order thermal plant, a hysteresis fan policy with a 2 °C guard band, queues, a semaphore, a mutex, a watchdog and injected sensor faults. 77 cases and 494 checks under ASan, UBSan and TSan. <a href='https://github.com/dwijjoshi14/rtos-task-scheduler' target='_blank' rel='noopener'>github ↗</a>"],
  [/joint|haptic|\bfea\b|cad|freecad|calculix|gd&t|gd and t/, "Haptic Joint: five parts scripted in FreeCAD, CalculiX FEA with a first mode at 73.37 Hz, and six A3 GD&T sheets. The 0.200 mm gap holds with zero margin; two M3 clearance screws would eat it to minus 0.100 mm. <a href='https://github.com/dwijjoshi14/joint-cad-fea' target='_blank' rel='noopener'>github ↗</a>"],
  [/xcos|control model|cascade|feedforward/, "Tandem Control Model: a position, velocity and current cascade modelled in Xcos and Python, no MATLAB licence. Xcos agrees with the Python run to 1.0e−05 rad of position; 68 tests. <a href='https://github.com/dwijjoshi14/tandem-control-model' target='_blank' rel='noopener'>github ↗</a>"],
  [/predict|maintenance|machine learning|sklearn|fastapi|precision/, "Predictive Maintenance ML: failure prediction with physics features, a time ordered split and an alarm threshold chosen from a cost model. On a synthetic dataset: average precision 0.773, ROC AUC 0.952, 46 tests, live FastAPI demo. <a href='https://predictive-maintenance-ml-black.vercel.app' target='_blank' rel='noopener'>open the demo ↗</a>"],
  [/imu|robotic arm|mpu|gyro|servo|complementary/, "IMU Robotic Arm: an STM32F103 Blue Pill with an MPU-6050 over I2C, a complementary filter, SG90 servos and three FreeRTOS tasks, built with PlatformIO. Under 10 ms latency, tested in simulation first. In progress. <a href='https://github.com/dwijjoshi14/imu-robotic-arm' target='_blank' rel='noopener'>github ↗</a>"],
  [/circuit|netlist|nodal|kirchhoff|\bkcl\b|\bkvl\b|ohm|bridge/, "DC Circuit Analyzer: a C++17 solver that parses netlists and solves arbitrary resistor networks by modified nodal analysis, then checks KCL and a power balance. 153 checks. The demo on this page really solves a bridge in your browser. <a href='https://github.com/dwijjoshi14/dc-circuit-analyzer' target='_blank' rel='noopener'>github ↗</a>"],
  [/parallax|research group|brief/, "Parallax Research Group: co-founded in 2026. Dwij runs the technology desk (AI infrastructure, hardware supply chains) and built parallaxresearchgroup.ca with Next.js, TypeScript and Supabase. <a href='https://www.parallaxresearchgroup.ca' target='_blank' rel='noopener'>read the brief ↗</a>"],
  [/clearshift|clinical|handoff|shift/, "ClearShift: a clinical shift handoff tool. A structured form captures what happened, flags urgency and writes a plain English summary with the Claude API. Next.js, Supabase, live on Vercel, built in one weekend at Mind the Product World Product Day. <a href='https://project-ak4dq.vercel.app/' target='_blank' rel='noopener'>live demo ↗</a>"],
  [/sentinel|orbit|blast.radius|knowledge graph|gitlab/, "Sentinel: a custom agent for the GitLab Duo Agent Platform, built on Orbit. Run /sentinel and it walks the graph for downstream imports, definitions, pipelines, open vulnerabilities and contributors, then posts an impact brief as an MR note. The story panel replays the rules on the documented sample. <a href='https://gitlab.com/dwijjoshi14/sentinel-orbit-agent' target='_blank' rel='noopener'>gitlab ↗</a>"],
  [/clause|contract|freelance|legal/, "Clause Check: a contract reader for freelancers. 31 patterns, three severities, plain English explanations and wording to send back. Zero dependencies, zero network calls, 40 KB, and a Content Security Policy that blocks network requests. <a href='https://dwijjoshi14.github.io/clause-check/' target='_blank' rel='noopener'>open the tool ↗</a>"],
  [/heat|fan|tmp36|neopixel|thermal|mte301/, "Heat Management System (MTE301): an Arduino Uno with TMP36 sensing, a PID style PWM fan through a PMOS high side driver, a 16×2 LCD and an 80 LED NeoPixel strip, held within ±2 °C. The inverted PWM fault was caught in Tinkercad first. <a href='https://github.com/dwijjoshi14/heat-management-system' target='_blank' rel='noopener'>github ↗</a>"],
  [/parking|ultrasonic|capstone/, "Smart Parking Assistant: a proximity feedback parking aid with 95% detection accuracy from 5 to 100 cm and a loop under 50 ms. Ten edge cases took reliability from 65 to 88%."],
  [/kicad|pcb|bldc driver board|gate driver|mosfet|gerber|schematic/, "BLDC Driver Board: a real KiCad design for a 24 V three phase motor driver with an STM32F103C8T6, a DRV8301 gate driver, six IPD90N04S4-04 MOSFETs and two 2 mOhm shunts. ERC 0, DRC 0 violations and 0 unconnected items. The board is not built or tested. <a href='https://github.com/dwijjoshi14/bldc-driver-board' target='_blank' rel='noopener'>view on github ↗</a>"],
  [/project|built|build|github|repo/, "Eighteen projects, best first: TANDEM-SIM, BLDC Drive, BLDC Driver Board, PLC/CAN Motor Rig, Motor Test Rig, FPGA UART/SPI Bridge, RTOS Task Scheduler, Haptic Joint, Tandem Control Model, Predictive Maintenance ML, IMU Robotic Arm, DC Circuit Analyzer, Parallax Research, ClearShift, Sentinel, Clause Check, Heat Management System and Smart Parking Assistant. Every one has a live panel, a browser demo, a Wokwi circuit or a live repo link on its story page. <a href='https://github.com/dwijjoshi14' target='_blank' rel='noopener'>github.com/dwijjoshi14</a>"],
  [/skill|language|tech|cpp|c\+\+|tool|stack/, "Languages: C, C++, Python, Verilog, JavaScript, TypeScript, SQL. Embedded: STM32, Arduino, FreeRTOS, PWM, ADC, UART, I2C, SPI, CAN 2.0A, DBC, IEC 61131-3 PLC, PlatformIO. Control and FPGA: FOC, space vector modulation, passivity control, Xcos, MATLAB, iCE40, Yosys. Design and tools: FreeCAD, CalculiX, GD&T, KiCad, CMake, GitHub Actions, sanitizers, Git, Linux. Web: Next.js, Supabase, Vercel."],
  [/mcu|webmaster|tmutron|course union/, "Dwij is the sole webmaster and developer for the Mechatronics Course Union at TMU. He built tmutron.ca (six hand coded pages on GitHub Pages) including a WebGL home page with four inverse kinematics robot arms and an Academics section with 37 courses. Hosting went from $240 to $20 a year. <a href='https://tmutron.ca' target='_blank' rel='noopener'>tmutron.ca ↗</a>"],
  [/experience|work|job|role|mues|ashrae|lifted|safss|rosalie|leacock|can crops|jam sports|internship os/, "Roles: Webmaster at MCU (Jun 2026 to present); Cofounder, Technology, Parallax Research Group (2026 to present); Director of Communications, Operations and Media at MUES; Membership Lead at ASHRAE TMU; Program Leader (Take the LEAD) and Senior Assistant at LiftED (Jul 2023 to present); Web Designer at Can Crops; Intake Worker at SAFSS; Administrative Assistant at Rosalie Hall; Senior Program Assistant at Leacock Foundation; League Ambassador at JAM Sports; Creator of Internship OS Lite. Open the track record for the detail."],
  [/coop|intern|hire|available|recruit|summer/, "Looking for a Summer 2027 internship, May to August 2027: embedded systems, controls or test automation. Based in Scarborough, Ontario. dwijjoshi14@gmail.com · <a href='https://linkedin.com/in/dwij-joshi-14-tron' target='_blank' rel='noopener'>linkedin ↗</a>"],
  [/education|school|tmu|degree|study|graduate/, "BEng Mechatronics (Cooperative) at Toronto Metropolitan University, Sep 2024 to Apr 2029. Ontario Scholar. Courses include Embedded Systems, Digital Logic and Circuit Analysis. Dwij transferred from Computer Engineering."],
  [/contact|email|reach|resume|cv/, "dwijjoshi14@gmail.com · <a href='https://linkedin.com/in/dwij-joshi-14-tron' target='_blank' rel='noopener'>linkedin ↗</a> · <a href='https://github.com/dwijjoshi14' target='_blank' rel='noopener'>github ↗</a> · technical and general résumés are linked on this page."],
  [/who|about|introduce|background|you/, "Dwij is a third year Mechatronics Engineering student at TMU, graduating April 2029, who transferred from Computer Engineering. He builds embedded firmware, motor drives and simulations in C and C++, and also builds web tools and AI agents. He is an Ontario Scholar and teaches robotics with Scratch and Dash."],
  [/hello|hi|hey|yo\b/, "Hey. Ask about a project, a skill, a role or summer availability."],
];

function initConsole() {
  const log = $("#consoleLog");
  const form = $("#consoleForm");
  const input = $("#consoleInput");
  const chips = $("#consoleChips");
  if (!log || !form || !input) return;
  const add = (role, text) => {
    const d = document.createElement("div");
    d.className = "msg " + role;
    if (role === "user") d.textContent = text;
    else d.innerHTML = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  };
  const answer = (q) => {
    const hit = CONSOLE_RULES.find(([re]) => re.test(q.toLowerCase()));
    return hit ? hit[1] : "Not sure I have that one. Try projects, skills, roles or summer availability, or email dwijjoshi14@gmail.com.";
  };
  const ask = (text) => {
    const q = String(text || "").trim();
    if (!q) return;
    add("user", q);
    if (chips) chips.style.display = "none";
    const dots = document.createElement("div");
    dots.className = "typing";
    dots.innerHTML = "<i></i><i></i><i></i>";
    dots.setAttribute("aria-hidden", "true");
    log.appendChild(dots);
    log.scrollTop = log.scrollHeight;
    setTimeout(() => {
      dots.remove();
      add("bot", answer(q));
    }, REDUCED ? 80 : 420 + Math.random() * 240);
  };
  add("bot", "Hi. I'm a small rules console, not an AI. Ask about Dwij's projects, skills, roles or availability.");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    ask(input.value);
    input.value = "";
  });
  chips?.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) ask(b.textContent || "");
  });
}

/* ── chrome: menu, reveals, rail, scroll progress ──────────────── */
function initChrome() {
  const menuBtn = $("#menuBtn");
  const sheet = $("#sheet");
  const sheetClose = $("#sheetClose");
  const setSheet = (open) => {
    if (!sheet) return;
    sheet.classList.toggle("is-open", open);
    sheet.setAttribute("aria-hidden", String(!open));
    menuBtn?.setAttribute("aria-expanded", String(open));
    menuBtn?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (open) setTimeout(() => $("a", sheet)?.focus({ preventScroll: true }), 40);
  };
  menuBtn?.addEventListener("click", () => setSheet(!sheet?.classList.contains("is-open")));
  sheetClose?.addEventListener("click", () => { setSheet(false); menuBtn?.focus({ preventScroll: true }); });
  sheet?.addEventListener("click", (e) => { if (e.target.closest("a")) setSheet(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet?.classList.contains("is-open")) { setSheet(false); menuBtn?.focus({ preventScroll: true }); }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 900 && sheet?.classList.contains("is-open")) setSheet(false);
  });

  const els = $$(".reveal");
  if (REDUCED || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.06 });
    els.forEach((el) => io.observe(el));
  }

  const secIds = ["hero", "work", "operator", "track", "contact"];
  const secs = secIds.map((id) => document.getElementById(id)).filter(Boolean);
  const railLinks = $$(".rail a[data-rail]");
  const navLinks = $$(".top-nav a");
  const fill = $("#scrollFill");
  const rail = $("#rail");
  let ticking = false;
  const update = () => {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
    if (fill) fill.style.transform = "scaleX(" + p.toFixed(4) + ")";
    rail?.style.setProperty("--p", p.toFixed(4));
    const mid = window.innerHeight * 0.38;
    let active = secs[0]?.id || "hero";
    for (const s of secs) {
      if (s.getBoundingClientRect().top <= mid) active = s.id;
    }
    railLinks.forEach((a) => a.classList.toggle("is-on", a.dataset.rail === active));
    navLinks.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + active));
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();
}

/* ── boot ──────────────────────────────────────────────────────── */
renderProjects();
renderTimeline();
initConsole();
initChrome();
initStory();
route("init");
