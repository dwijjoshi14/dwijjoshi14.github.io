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

## Piece two slots

Six stories carry a `[data-viewer-slot]` block reserved for 3D CAD viewers and browser simulations: TANDEM-SIM, BLDC Drive, PLC/CAN Motor Rig, Haptic Joint, IMU-Based Robotic Arm and Heat Management System. The overlays `#story` and `#storyBody` are the mount points.

## Files

- `index.html` — page shell, avatar SVG, sections, story overlay
- `style.css` — design tokens and all styles, including reduced-motion and print rules
- `app.js` — project data, canvas demos, story router, timeline, console
- Images — `tandem-sim-pair.png`, `tandem-control-step.svg`, `predictive-maintenance.png`, `screenshot.png`, `bldc-drive.png`, `plc-can-motor-rig.png`, `dc-circuit-analyzer.png`, `haptic-joint.png`, `parallax-research.jpg`, `fpga-uart-spi.svg`, `rtos-thermal-response.png`
- Resumes — `Dwij_Joshi_Resume_Technical.pdf`, `Dwij_Joshi_Resume_General.pdf`

Open to a Summer 2027 internship, May to August 2027 — embedded systems, controls or test automation.
