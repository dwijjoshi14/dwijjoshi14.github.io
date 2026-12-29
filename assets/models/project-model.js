/* ==================================================================
   project-model.js — shared local three.js 3D model viewer for all 18
   projects. Real CadQuery GLB assemblies load for the four CAD
   projects; the other fourteen build clear procedural three.js
   models of the thing each project is about. No CDN, no decoder.
   ================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const MODEL_INFO = {
  "bldc-driver-board": {
    kind: "CAD · GLB",
    caption: "CadQuery solid CAD of the rev B 6-layer board: XT60 input, six MOSFETs, gate driver, MCU, shunts and motor terminal.",
    alt: "3D CAD model of the rev B BLDC driver board with XT60 input, six MOSFETs, gate driver, MCU and terminal block",
  },
  "bldc-drive": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Three-phase BLDC motor and FOC inverter board with spinning rotor, six MOSFETs and three phase leads.",
    alt: "3D model of a three-phase BLDC motor with its FOC inverter board and spinning rotor",
  },
  "tandem-sim": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Two handled joints on a delayed spring link, the machine side of the TANDEM-SIM pair.",
    alt: "3D model of two haptic joint handles coupled by a spring link",
  },
  "plc-can-motor-rig": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Bench rig with PLC, drive and I/O nodes on a CAN bus, plus the motor under test.",
    alt: "3D model of a PLC, CAN drive node and motor on a bench rig",
  },
  "motor-test-rig": {
    kind: "CAD · GLB",
    caption: "CadQuery solid CAD of the bench fixture: 42 mm motor, bearing uprights, torque arm, load cell and tach bracket.",
    alt: "3D CAD model of the motor test rig with motor, blue bearing uprights, torque arm and load cell",
  },
  "fpga-uart-spi": {
    kind: "ILLUSTRATIVE 3D",
    caption: "iCE40 UP5K FPGA board with the UART and SPI bridge, shared register bank and status LEDs.",
    alt: "3D model of an iCE40 FPGA development board with chip, USB port and pin headers",
  },
  "rtos-task-scheduler": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Thermal plant, heatsink and fan with three RTOS task blocks and a live watchdog LED.",
    alt: "3D model of a thermal plant with heatsink, spinning fan and three RTOS task chips",
  },
  "joint-cad-fea": {
    kind: "CAD · GLB",
    caption: "CadQuery five-part parallel jaw joint: base bracket, jaws A and B, flexure, cap and pivot pin.",
    alt: "3D CAD model of the five-part parallel jaw haptic joint",
  },
  "tandem-control-model": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Cascade control blocks: position, velocity and current loops feeding the dq plant.",
    alt: "3D model of three cascade control blocks connected to a motor plant",
  },
  "predictive-maintenance-ml": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Machine spindle with vibration sensor, warning beacon and a live feature stream.",
    alt: "3D model of a machine spindle with sensor ring and vibration bars",
  },
  "imu-robotic-arm": {
    kind: "CAD · GLB",
    caption: "CadQuery solid CAD of the three-axis SG90 arm: base plate, orange links, joint housings, gripper and IMU board.",
    alt: "3D CAD model of the three-axis IMU robotic arm with orange links and gripper",
  },
  "dc-circuit-analyzer": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Wheatstone resistor bridge on a board with source, five resistors and glowing node probes.",
    alt: "3D model of a Wheatstone bridge resistor circuit with source and node probes",
  },
  "parallax-research": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Layered front pages around the daily brief ring: the same facts from different positions.",
    alt: "3D model of layered news pages floating around a brief ring",
  },
  "clearshift": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Stacked shift handoff cards with the urgency flag and beacon.",
    alt: "3D model of stacked clinical handoff cards with an urgency beacon",
  },
  "sentinel": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Merge request at the centre of a dependency graph, with downstream nodes and flagged paths.",
    alt: "3D model of a merge request node connected to a dependency graph of modules",
  },
  "clause-check": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Contract stack, moving clause scanner and a browser-only shield.",
    alt: "3D model of a contract stack with a scanner beam and shield",
  },
  "heat-management-system": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Thermal rig with heater, fan, TMP36 sensor, LCD and NeoPixel strip.",
    alt: "3D model of a heat management rig with heater, fan, LCD and LED strip",
  },
  "smart-parking-assistant": {
    kind: "ILLUSTRATIVE 3D",
    caption: "Two-bay lot with HC-SR04 sensors, bay LEDs, two cars and a servo gate.",
    alt: "3D model of a two-bay parking lot with cars, sensors and a boom gate",
  },
};

const GLB = {
  "imu-robotic-arm": "imu-arm.glb",
  "joint-cad-fea": "haptic-joint.glb",
  "bldc-driver-board": "bldc-driver-board.glb",
  "motor-test-rig": "motor-test-rig.glb",
};

const C = {
  ink: 0x0a0f1e, slate: 0x1d2638, steel: 0x7e8794, silver: 0xc6ced9, white: 0xf4efe2,
  blue: 0x8fb0ff, blueDeep: 0x2b5fc7, red: 0xff4054, redDeep: 0xc2223a, gold: 0xf0c56a,
  orange: 0xe85d12, green: 0x74e0a0, teal: 0x1f7a8c, purple: 0x6d3fc4, dark: 0x111827,
};

function mat(color, metal = 0.35, rough = 0.45, emissive = 0x000000, ei = 0) {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive, emissiveIntensity: ei });
}
function addBox(g, m, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
}
function addCyl(g, m, rt, rb, h, x = 0, y = 0, z = 0, axis = "y", seg = 24, open = false) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), m);
  if (axis === "x") o.rotation.z = Math.PI / 2;
  else if (axis === "z") o.rotation.x = Math.PI / 2;
  o.position.set(x, y, z); g.add(o); return o;
}
function addRing(g, m, R, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, seg = 32) {
  const o = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 10, seg), m);
  o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o;
}
function addSphere(g, m, r, x = 0, y = 0, z = 0, seg = 18) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), m);
  o.position.set(x, y, z); g.add(o); return o;
}
function addCone(g, m, r, h, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, 20), m);
  o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o;
}

/* small bench/PCB helpers */
function pcb(g, w, d, color = 0x12395a) {
  addBox(g, mat(color, 0.25, 0.65), w, 0.09, d, 0, 0.045, 0);
  addBox(g, mat(C.gold, 0.75, 0.3), w * 0.92, 0.012, d * 0.03, 0, 0.097, -d * 0.42);
  addBox(g, mat(C.gold, 0.75, 0.3), w * 0.92, 0.012, d * 0.03, 0, 0.097, d * 0.42);
}
function chip(g, x, z, w, d, color = 0x14171f, h = 0.14) {
  addBox(g, mat(color, 0.25, 0.5), w, h, d, x, 0.095 + h / 2, z);
  for (let i = 0; i < 4; i++) {
    addBox(g, mat(C.silver, 0.8, 0.25), 0.035, 0.03, 0.05, x - w * 0.3 + i * w * 0.2, 0.11, z - d / 2 - 0.025);
    addBox(g, mat(C.silver, 0.8, 0.25), 0.035, 0.03, 0.05, x - w * 0.3 + i * w * 0.2, 0.11, z + d / 2 + 0.025);
  }
}
function pinHeader(g, x, z, n, alongX = true, color = 0x1c2230) {
  const w = alongX ? 0.08 * n : 0.1, d = alongX ? 0.1 : 0.08 * n;
  addBox(g, mat(color, 0.15, 0.6), w + 0.04, 0.1, d + 0.04, x, 0.14, z);
  for (let i = 0; i < n; i++) {
    const ox = alongX ? x - w / 2 + 0.04 + i * 0.08 : x;
    const oz = alongX ? z : z - d / 2 + 0.04 + i * 0.08;
    addBox(g, mat(C.gold, 0.8, 0.25), 0.025, 0.16, 0.025, ox, 0.22, oz);
  }
}
function addLed(g, color, x, y, z, r = 0.055) {
  const m = mat(color, 0.1, 0.3, color, 1.8);
  const o = addSphere(g, m, r, x, y, z, 12);
  return o;
}
function trafficCone(g, x, z, color = C.orange) {
  addCyl(g, mat(C.ink, 0.2, 0.7), 0.16, 0.16, 0.04, x, 0.09, z);
  addCone(g, mat(color, 0.2, 0.55), 0.12, 0.36, x, 0.29, z);
  addCyl(g, mat(C.white, 0.2, 0.55), 0.075, 0.095, 0.07, x, 0.28, z);
}

/* ── procedural models ─────────────────────────────────────────── */
function buildBldcDrive() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.6), 2.6, 0.12, 1.55, 0, 0.06, 0);
  // motor on the left: finned stator, end bell, shaft and spinning rotor
  const mx = -0.55, my = 0.64, mz = 0.05;
  addCyl(g, mat(0x273246, 0.55, 0.42), 0.52, 0.52, 0.78, mx, my, mz, "z", 32);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addBox(g, mat(0x37445c, 0.6, 0.4), 0.07, 0.09, 0.66, mx + Math.cos(a) * 0.55, my + Math.sin(a) * 0.55, mz, 0, 0, a);
  }
  addCyl(g, mat(C.blueDeep, 0.5, 0.38), 0.54, 0.54, 0.09, mx, my, mz - 0.42, "z", 32);
  addCyl(g, mat(C.blue, 0.45, 0.35), 0.32, 0.32, 0.1, mx, my, mz - 0.45, "z", 28);
  addCyl(g, mat(C.silver, 0.85, 0.25), 0.09, 0.09, 0.62, mx, my, mz - 0.75, "z", 18);
  const rotor = new THREE.Group();
  rotor.position.set(mx, my, mz - 0.52);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addBox(rotor, mat(C.gold, 0.7, 0.3, C.gold, 0.15), 0.13, 0.24, 0.12, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0, 0, a);
  }
  addSphere(rotor, mat(C.white, 0.3, 0.3), 0.09, 0, 0, 0, 14);
  g.add(rotor);
  // FOC inverter board on the right
  const bx = 0.72, bz = 0.12;
  addBox(g, mat(0x0f4a38, 0.25, 0.62), 0.98, 0.1, 1.15, bx, 0.42, bz);
  for (let i = 0; i < 6; i++) {
    addBox(g, mat(0x15181f, 0.25, 0.5), 0.14, 0.12, 0.16, bx - 0.28 + (i % 3) * 0.28, 0.54, bz - 0.28 + Math.floor(i / 3) * 0.36);
    addBox(g, mat(C.silver, 0.8, 0.3), 0.1, 0.025, 0.1, bx - 0.28 + (i % 3) * 0.28, 0.61, bz - 0.28 + Math.floor(i / 3) * 0.36);
  }
  addCyl(g, mat(C.blueDeep, 0.4, 0.4), 0.1, 0.1, 0.26, bx + 0.34, 0.6, bz + 0.36, "y", 16);
  addCyl(g, mat(C.blueDeep, 0.4, 0.4), 0.1, 0.1, 0.26, bx + 0.1, 0.6, bz + 0.36, "y", 16);
  addBox(g, mat(0x11151d, 0.2, 0.5), 0.24, 0.1, 0.24, bx - 0.24, 0.52, bz + 0.36);
  const leds = [addLed(g, C.red, bx + 0.36, 0.5, bz - 0.44), addLed(g, C.blue, bx + 0.22, 0.5, bz + 0.44), addLed(g, C.green, bx - 0.36, 0.5, bz + 0.44)];
  // three phase leads from inverter to motor
  [C.gold, C.blue, C.red].forEach((col, i) => {
    addCyl(g, mat(col, 0.35, 0.42), 0.035, 0.035, 0.92, 0.0, 0.4, -0.42 + i * 0.14, "x", 10);
    addBox(g, mat(col, 0.35, 0.42), 0.12, 0.12, 0.12, -0.44, 0.4, -0.42 + i * 0.14);
  });
  // XT60 and terminal blocks
  addBox(g, mat(C.gold, 0.4, 0.45), 0.2, 0.2, 0.24, bx - 0.5, 0.5, bz - 0.5);
  addBox(g, mat(C.orange, 0.3, 0.5), 0.22, 0.16, 0.22, bx + 0.48, 0.48, bz - 0.5);
  addBox(g, mat(0x0f4a38, 0.1, 0.62), 0.7, 0.45, 0.07, bx, 0.24, bz + 0.54, 0.18, 0, 0);
  return {
    group: g, yaw: 0.62, pitch: 0.5,
    tick(t, dt) {
      rotor.rotation.z -= dt * 3.2;
      leds[0].material.emissiveIntensity = 1.2 + Math.sin(t * 4) * 0.7;
      leds[1].material.emissiveIntensity = 1.2 + Math.sin(t * 2.4 + 1) * 0.6;
      leds[2].material.emissiveIntensity = 1.2 + Math.sin(t * 1.6 + 2) * 0.6;
    },
  };
}

function buildTandemSim() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.62), 3.0, 0.12, 1.1, 0, 0.06, 0);
  function handle(x, color, dir) {
    const arm = new THREE.Group();
    arm.position.set(x, 0.44, 0);
    addCyl(arm, mat(0x1d2638, 0.5, 0.45), 0.2, 0.24, 0.62, 0, 0.02, 0, "y", 22);
    addCyl(arm, mat(color, 0.45, 0.38), 0.22, 0.22, 0.1, 0, 0.36, 0, "y", 22);
    addBox(arm, mat(C.silver, 0.7, 0.3), 0.16, 0.5, 0.16, 0, 0.72, 0);
    addSphere(arm, mat(C.white, 0.3, 0.35), 0.2, 0, 1.02, 0, 18);
    addRing(arm, mat(color, 0.4, 0.35, color, 0.6), 0.27, 0.025, 0, 0.36, 0);
    addBox(arm, mat(C.ink, 0.2, 0.6), 0.34, 0.08, 0.34, 0, -0.2, 0);
    g.add(arm);
    return arm;
  }
  const armA = handle(-1.05, C.blue, 1);
  const armB = handle(1.05, C.red, -1);
  // delayed spring link between the two handles
  for (let i = 0; i < 9; i++) {
    const x = -0.78 + i * 0.195;
    const coil = addRing(g, mat(i % 2 ? C.gold : C.silver, 0.65, 0.32), 0.15, 0.03, x, 0.9, 0, 0, 16);
    coil.rotation.set(0, Math.PI / 2, 0);
  }
  addCyl(g, mat(C.slate, 0.4, 0.5), 0.03, 0.03, 1.9, 0, 0.9, 0, "x", 10);
  addBox(g, mat(C.ink, 0.3, 0.6), 0.2, 0.2, 0.32, 0, 0.52, 0);
  const nodes = [addSphere(g, mat(C.blue, 0.2, 0.3, C.blue, 0.9), 0.07, -0.55, 0.9, 0.12, 12), addSphere(g, mat(C.red, 0.2, 0.3, C.red, 0.9), 0.07, 0.55, 0.9, 0.12, 12)];
  addSphere(g, mat(C.gold, 0.2, 0.3, C.gold, 1.2), 0.085, 0, 0.9, 0.14, 14);
  return {
    group: g, yaw: 0.45, pitch: 0.42,
    tick(t) {
      const a = Math.sin(t * 1.1) * 0.16;
      armA.rotation.z = a; armB.rotation.z = -a;
      nodes.forEach((n, i) => { n.material.emissiveIntensity = 0.7 + Math.sin(t * 2.2 + i * 1.4) * 0.5; });
    },
  };
}

function buildPlcRig() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.62), 3.0, 0.12, 1.35, 0, 0.06, 0);
  // DIN rail
  addBox(g, mat(C.steel, 0.65, 0.35), 2.85, 0.1, 0.12, 0, 0.16, 0.32);
  // PLC module
  const plc = new THREE.Group(); plc.position.set(-0.92, 0.34, 0.2); g.add(plc);
  addBox(plc, mat(0x1a2740, 0.35, 0.45), 0.52, 0.62, 0.4, 0, 0.2, 0);
  addBox(plc, mat(0x10151f, 0.2, 0.5), 0.38, 0.16, 0.02, 0, 0.34, -0.21);
  for (let i = 0; i < 3; i++) addBox(plc, mat(C.red, 0.2, 0.4, C.red, 0.8), 0.035, 0.2, 0.03, -0.32 + i * 0.08, 0.22, 0.2);
  for (let i = 0; i < 4; i++) addBox(plc, mat(C.gold, 0.35, 0.4), 0.035, 0.32, 0.03, -0.32 + i * 0.08, 0.22, -0.2);
  addBox(plc, mat(C.blue, 0.25, 0.4, C.blue, 0.5), 0.4, 0.18, 0.02, 0, 0.44, 0.21);
  const plcLeds = [addLed(plc, C.green, -0.1, 0.2, -0.22), addLed(plc, C.blue, 0.02, 0.2, -0.22), addLed(plc, C.gold, 0.14, 0.2, -0.22), addLed(plc, C.red, 0.24, 0.2, -0.22)];
  // drive node
  const drv = new THREE.Group(); drv.position.set(-0.1, 0.34, 0.2); g.add(drv);
  addBox(drv, mat(0x2a3140, 0.4, 0.42), 0.46, 0.55, 0.42, 0, 0.18, 0);
  addBox(drv, mat(0x10151f, 0.2, 0.5), 0.32, 0.14, 0.02, 0, 0.3, -0.22);
  for (let i = 0; i < 4; i++) addCyl(drv, mat(C.silver, 0.7, 0.32), 0.035, 0.035, 0.28, -0.24 + i * 0.16, 0.16, 0.22, "y", 10);
  const drvLed = addLed(drv, C.red, 0.14, 0.31, 0.219);
  // I/O node
  const io = new THREE.Group(); io.position.set(0.55, 0.34, 0.2); g.add(io);
  addBox(io, mat(0x232b3b, 0.35, 0.45), 0.42, 0.5, 0.4, 0, 0.16, 0);
  for (let i = 0; i < 6; i++) addBox(io, mat(i === 2 ? C.red : C.gold, 0.4, 0.4), 0.03, 0.08, 0.03, -0.25, 0.2, -0.1 + i * 0.08);
  addLed(io, C.gold, 0, 0.38, -0.19);
  // motor and coupling on the right
  const mx = 1.15, my = 0.46, mz = 0.05;
  addBox(g, mat(0x1b2233, 0.35, 0.55), 0.4, 0.2, 0.7, mx, 0.16, mz);
  addCyl(g, mat(0x2e3a52, 0.5, 0.42), 0.28, 0.28, 0.72, mx, my, mz, "z", 26);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBox(g, mat(0x42516f, 0.55, 0.4), 0.045, 0.055, 0.58, mx + Math.cos(a) * 0.3, my + Math.sin(a) * 0.3, mz, 0, 0, a);
  }
  addCyl(g, mat(C.silver, 0.85, 0.25), 0.065, 0.065, 0.5, mx, my, mz - 0.58, "z", 16);
  const pulley = addCyl(g, mat(C.gold, 0.65, 0.32), 0.15, 0.15, 0.14, mx, my, mz + 0.46, "z", 22);
  // CAN bus: two lines with traveling frame pulses
  const busY = 0.44, busZ = -0.34;
  addCyl(g, mat(C.gold, 0.5, 0.4), 0.025, 0.025, 2.35, 0.16, busY, busZ, "x", 10);
  addCyl(g, mat(C.blue, 0.45, 0.4, C.blue, 0.5), 0.02, 0.02, 2.35, 0.16, busY - 0.09, busZ, "x", 10);
  const pulses = [];
  for (let i = 0; i < 5; i++) {
    const col = i % 2 ? C.red : C.gold;
    const p = addBox(g, mat(col, 0.2, 0.3, col, 1.4), 0.14, 0.1, 0.08, 0, busY + 0.02, busZ - 0.02);
    p.userData.phase = i / 5; pulses.push(p);
  }
  // bus stubs to nodes
  [-0.92, -0.1, 0.55, 1.15].forEach((x) => addCyl(g, mat(C.gold, 0.5, 0.4), 0.02, 0.02, 0.3, x, 0.28, -0.2, "z", 8));
  return {
    group: g, yaw: 0.55, pitch: 0.52,
    tick(t, dt) {
      pulley.rotation.z += dt * 2.6;
      pulses.forEach((p, i) => {
        const u = ((t * 0.17 + i / 5) % 1);
        p.position.x = -0.95 + u * 2.2;
        p.material.emissiveIntensity = 1.0 + Math.sin(t * 5 + i) * 0.5;
      });
      plcLeds.forEach((l, i) => { l.material.emissiveIntensity = 1.2 + Math.sin(t * (2.2 + i * 0.6) + i) * 0.8; });
      drvLed.material.emissiveIntensity = 1.4 + Math.sin(t * 3.4) * 0.8;
    },
  };
}

function buildFpga() {
  const g = new THREE.Group();
  pcb(g, 2.2, 1.45, 0x0f3f5c);
  // iCE40 UP5K package in the middle
  addBox(g, mat(0x161a22, 0.3, 0.5), 0.62, 0.14, 0.62, -0.08, 0.22, 0.02);
  for (let i = 0; i < 7; i++) {
    addBox(g, mat(C.silver, 0.85, 0.25), 0.03, 0.03, 0.09, -0.32 + i * 0.085, 0.17, -0.34);
    addBox(g, mat(C.silver, 0.85, 0.25), 0.03, 0.03, 0.09, -0.32 + i * 0.085, 0.17, 0.38);
  }
  addBox(g, mat(0x273246, 0.35, 0.45), 0.32, 0.07, 0.32, -0.08, 0.33, 0.02);
  // USB C connector on the left edge
  addBox(g, mat(C.silver, 0.85, 0.28), 0.32, 0.2, 0.52, -1.0, 0.18, 0);
  addBox(g, mat(0x0d1016, 0.2, 0.6), 0.08, 0.12, 0.4, -1.15, 0.19, 0);
  // pin headers top and bottom
  pinHeader(g, 0.6, -0.56, 9, true, 0x10151f);
  pinHeader(g, 0.6, 0.56, 9, true, 0x10151f);
  pinHeader(g, -0.62, -0.48, 5, true, 0x10151f);
  // SPI flash, oscillator and passives
  chip(g, 0.62, 0.02, 0.28, 0.2);
  addBox(g, mat(C.silver, 0.8, 0.3), 0.16, 0.08, 0.1, 0.15, 0.14, -0.42);
  addBox(g, mat(0x10151f, 0.2, 0.5), 0.12, 0.07, 0.1, 0.15, 0.14, 0.42);
  for (let i = 0; i < 6; i++) addBox(g, mat(C.gold, 0.3, 0.4), 0.09, 0.03, 0.05, -0.78 + i * 0.16, 0.11, -0.5);
  // seven-seg style register bank blocks
  for (let i = 0; i < 4; i++) addBox(g, mat(i === 0 ? C.red : C.blue, 0.3, 0.35, i === 0 ? C.red : C.blue, 0.4), 0.08, 0.04, 0.08, 0.08 + i * 0.13, 0.12, 0.36);
  const leds = [
    addLed(g, C.green, -0.42, 0.15, -0.42), addLed(g, C.blue, -0.42, 0.15, 0.42),
    addLed(g, C.red, 0.9, 0.15, -0.4), addLed(g, C.gold, 0.9, 0.15, 0.4),
  ];
  // two clock domain pillars: UART 12 MHz and core 24 MHz
  addCyl(g, mat(C.blue, 0.4, 0.4, C.blue, 0.35), 0.09, 0.09, 0.26, -0.62, 0.24, 0.16, "y", 16);
  addCyl(g, mat(C.gold, 0.4, 0.4, C.gold, 0.35), 0.09, 0.09, 0.26, 0.64, 0.24, 0.18, "y", 16);
  return {
    group: g, yaw: 0.6, pitch: 0.48,
    tick(t) {
      leds.forEach((l, i) => { l.material.emissiveIntensity = 0.8 + (Math.sin(t * (2 + i) + i * 1.7) > 0.25 ? 1.5 : 0.1); });
    },
  };
}

function buildRtos() {
  const g = new THREE.Group();
  // base
  addBox(g, mat(C.slate, 0.3, 0.6), 2.5, 0.12, 1.5, 0, 0.06, 0);
  // thermal block with heatsink
  const bx = -0.55;
  addBox(g, mat(C.steel, 0.55, 0.42), 0.9, 0.42, 0.95, bx, 0.34, 0);
  for (let i = 0; i < 7; i++) addBox(g, mat(C.silver, 0.7, 0.32), 0.045, 0.36, 0.92, bx - 0.38 + i * 0.125, 0.7, 0);
  const heat = addBox(g, mat(C.orange, 0.35, 0.45, C.orange, 0.55), 0.86, 0.06, 0.86, bx, 0.57, 0);
  // fan on the right of the block
  const fx = 0.38, fy = 0.64, fz = 0.06;
  addBox(g, mat(0x1b2233, 0.35, 0.55), 0.62, 0.62, 0.2, fx, 0.42, fz);
  addRing(g, mat(0x3a465c, 0.55, 0.46), 0.3, 0.055, fx, fy, fz - 0.12, 0);
  addRing(g, mat(C.blue, 0.45, 0.35, C.blue, 0.5), 0.3, 0.02, fx, fy, fz - 0.15, 0);
  const fan = new THREE.Group(); fan.position.set(fx, fy, fz - 0.13); g.add(fan);
  addCyl(fan, mat(C.slate, 0.5, 0.4), 0.075, 0.075, 0.08, 0, 0, 0, "z", 16);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const b = addBox(fan, mat(C.silver, 0.55, 0.35), 0.24, 0.09, 0.025, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0);
    b.rotation.z = a + 0.5;
  }
  // control board with three RTOS task blocks and watchdog LED
  const cx = 0.95, cz = 0.28;
  pcb(g, 0.95, 0.95, 0x102c45);
  addBox(g, mat(C.blueDeep, 0.3, 0.45), 0.88, 0.035, 0.28, cx, 0.115, cz - 0.28);
  const tasks = [
    addBox(g, mat(C.red, 0.35, 0.4, C.red, 0.4), 0.24, 0.11, 0.22, cx - 0.27, 0.18, cz - 0.28),
    addBox(g, mat(C.blue, 0.35, 0.4, C.blue, 0.4), 0.24, 0.11, 0.22, cx, 0.18, cz - 0.28),
    addBox(g, mat(C.gold, 0.35, 0.4, C.gold, 0.4), 0.24, 0.11, 0.22, cx + 0.27, 0.18, cz - 0.28),
  ];
  chip(g, cx, cz + 0.18, 0.42, 0.3);
  const wd = addLed(g, C.green, cx - 0.28, 0.16, cz + 0.42);
  const alert = addLed(g, C.red, cx + 0.28, 0.16, cz + 0.42);
  // TMP36 sensor bead near the heater
  addCyl(g, mat(C.gold, 0.6, 0.32), 0.06, 0.06, 0.1, bx + 0.55, 0.24, 0.45, "y", 16);
  addCyl(g, mat(C.blue, 0.5, 0.35), 0.05, 0.05, 0.32, bx + 0.55, 0.42, 0.45, "y", 12);
  return {
    group: g, yaw: 0.55, pitch: 0.5,
    tick(t, dt) {
      fan.rotation.z -= dt * (3.5 + Math.sin(t * 0.7) * 1.5 + 1.5);
      heat.material.emissiveIntensity = 0.45 + Math.sin(t * 1.3) * 0.22;
      tasks.forEach((tk, i) => { tk.material.emissiveIntensity = 0.3 + (Math.sin(t * 2 + i * 2.1) > 0.2 ? 0.8 : 0.05); });
      wd.material.emissiveIntensity = 0.7 + Math.sin(t * 4) * 0.5;
      alert.material.emissiveIntensity = Math.sin(t * 1.8) > 0.75 ? 1.8 : 0.15;
    },
  };
}

function buildTandemControl() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.62), 3.0, 0.12, 1.3, 0, 0.06, 0);
  // three cascade blocks: position, velocity, current
  const names = [C.blue, C.gold, C.red];
  const blocks = [];
  [-0.95, -0.12, 0.72].forEach((x, i) => {
    const b = new THREE.Group(); b.position.set(x, 0.55, 0.12); g.add(b);
    addBox(b, mat(0x16213a, 0.35, 0.45), 0.48, 0.62, 0.52, 0, 0, 0);
    addBox(b, mat(names[i], 0.35, 0.4, names[i], 0.55), 0.44, 0.07, 0.03, 0, 0.24, -0.27);
    addBox(b, mat(names[i], 0.4, 0.4), 0.2, 0.16, 0.03, 0, 0.02, -0.27);
    addSphere(b, mat(names[i], 0.2, 0.3, names[i], 1.4), 0.075, 0, -0.18, -0.27, 14);
    blocks.push(b);
  });
  // arrows between blocks
  [-0.535, 0.3].forEach((x, i) => {
    addBox(g, mat(C.blue, 0.45, 0.35, C.blue, 0.4), 0.35, 0.05, 0.08, x, 0.6, 0.12);
    addCone(g, mat(C.blue, 0.45, 0.35, C.blue, 0.5), 0.1, 0.18, x + 0.22, 0.6, 0.12, 0, -Math.PI / 2);
  });
  // plant motor on the right
  const px = 1.35;
  addBox(g, mat(0x1a2336, 0.35, 0.55), 0.36, 0.22, 0.66, px, 0.17, 0.04);
  addCyl(g, mat(0x2f3d57, 0.5, 0.42), 0.27, 0.27, 0.62, px, 0.52, 0.04, "z", 26);
  addCyl(g, mat(C.red, 0.45, 0.38), 0.29, 0.29, 0.08, px, 0.52, -0.31, "z", 26);
  addCyl(g, mat(C.silver, 0.85, 0.25), 0.065, 0.065, 0.5, px, 0.52, -0.6, "z", 16);
  // feedback loop line from plant back along the base
  addBox(g, mat(C.gold, 0.55, 0.35, C.gold, 0.4), 1.12, 0.045, 0.09, 0.55, 0.3, -0.42);
  addBox(g, mat(C.gold, 0.55, 0.35, C.gold, 0.4), 0.045, 0.05, 0.6, -0.07, 0.3, -0.15);
  // signal pulses
  const pulses = [];
  for (let i = 0; i < 4; i++) {
    const p = addSphere(g, mat(i === 3 ? C.gold : C.blue, 0.2, 0.3, i === 3 ? C.gold : C.blue, 1.6), 0.06, 0, 0.6, 0.12, 12);
    p.userData.i = i; pulses.push(p);
  }
  return {
    group: g, yaw: 0.52, pitch: 0.44,
    tick(t) {
      pulses.forEach((p, i) => {
        const u = ((t * 0.22 + i * 0.25) % 1);
        if (i < 3) p.position.set(-1.0 + u * 1.75, 0.6, 0.12 + Math.sin(t * 4 + i) * 0.02);
        else p.position.set(-0.9 + u * 2.0, 0.3, -0.42);
        p.material.emissiveIntensity = 1.0 + Math.sin(t * 6 + i) * 0.6;
      });
      blocks.forEach((b, i) => { b.position.y = 0.55 + Math.sin(t * 1.6 + i * 0.7) * 0.025; });
    },
  };
}

function buildPredictiveMl() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.62), 2.6, 0.12, 1.5, 0, 0.06, 0);
  // machine housing
  addBox(g, mat(0x1c263a, 0.4, 0.48), 1.0, 0.9, 1.0, -0.55, 0.62, 0.05);
  addBox(g, mat(0x121a2b, 0.3, 0.55), 0.86, 0.5, 0.03, -0.55, 0.64, -0.47);
  addBox(g, mat(C.blue, 0.35, 0.4, C.blue, 0.35), 0.6, 0.09, 0.03, -0.55, 0.82, -0.49);
  // spindle and tool sticking out to the right
  const spindle = new THREE.Group(); spindle.position.set(0.28, 0.64, 0.05); spindle.rotation.z = Math.PI / 2; g.add(spindle);
  addCyl(spindle, mat(C.silver, 0.82, 0.28), 0.22, 0.22, 0.55, 0, 0, 0, "y", 26);
  addCyl(spindle, mat(C.gold, 0.7, 0.3), 0.15, 0.15, 0.16, 0, 0.34, 0, "y", 22);
  addCone(spindle, mat(C.steel, 0.8, 0.3), 0.08, 0.26, 0, 0.55, 0, 0, 0);
  addRing(spindle, mat(C.red, 0.45, 0.35, C.red, 0.7), 0.26, 0.035, 0, 0.1, 0, Math.PI / 2, 26);
  // sensor ring around spindle
  addRing(g, mat(C.blue, 0.45, 0.35, C.blue, 0.8), 0.34, 0.036, 0.2, 0.64, 0.05, 0, 28);
  addRing(g, mat(C.gold, 0.5, 0.35), 0.38, 0.02, 0.2, 0.64, 0.05, 0, 28);
  // warning beacon
  const beacon = addSphere(g, mat(C.gold, 0.15, 0.3, C.gold, 1.2), 0.1, -0.55, 1.16, 0.05, 14);
  addCyl(g, mat(C.slate, 0.4, 0.45), 0.12, 0.14, 0.12, -0.55, 1.08, 0.05, "y", 16);
  // feature bars floating over a sensor board on the right
  const bars = [];
  const colors = [C.blue, C.blue, C.gold, C.blue, C.red];
  for (let i = 0; i < 5; i++) {
    const h = 0.35 + (i % 3) * 0.22;
    const b = addBox(g, mat(colors[i], 0.35, 0.4, colors[i], 0.45), 0.12, h, 0.12, 0.78 + i * 0.17, 0.1 + h / 2, 0.34);
    b.userData.i = i; bars.push(b);
  }
  const sensorBoard = new THREE.Group();
  sensorBoard.position.set(1.12, 0.02, 0.14);
  g.add(sensorBoard);
  pcb(sensorBoard, 1.05, 0.7, 0x102c45);
  return {
    group: g, yaw: 0.58, pitch: 0.48,
    tick(t, dt) {
      spindle.rotation.y -= dt * 2.2;
      bars.forEach((b, i) => {
        const k = 0.5 + 0.5 * Math.sin(t * (1.6 + i * 0.35) + i * 1.3);
        b.scale.y = 0.75 + k * 0.85;
        b.position.y = 0.1 + 0.18 + (0.35 + (i % 3) * 0.22) * b.scale.y / 2;
      });
      beacon.material.emissiveIntensity = Math.sin(t * 2.4) > 0.55 ? 2.0 : 0.35;
    },
  };
}

function buildDcCircuit() {
  const g = new THREE.Group();
  pcb(g, 2.5, 1.6, 0x0d3550);
  // board mounting posts
  [[-1.08, -0.65], [1.08, -0.65], [-1.08, 0.65], [1.08, 0.65]].forEach(([x, z]) => addCyl(g, mat(C.gold, 0.75, 0.3), 0.06, 0.06, 0.08, x, 0.06, z, "y", 12));
  // Wheatstone bridge traces
  const wire = mat(C.gold, 0.75, 0.3, C.gold, 0.25);
  const nodes = [[-0.85, -0.46], [-0.85, 0.46], [0.0, -0.05], [0.85, -0.46], [0.85, 0.46]];
  const trace = (a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const o = addBox(g, wire, len, 0.035, 0.07, (a[0] + b[0]) / 2, 0.12, (a[1] + b[1]) / 2);
    o.rotation.y = -Math.atan2(dz, dx);
  };
  // outer bridge rectangle + cross branch
  trace(nodes[0], nodes[1]); trace(nodes[1], nodes[2]); trace(nodes[2], nodes[0]);
  trace(nodes[1], nodes[4]); trace(nodes[4], nodes[2]); trace(nodes[2], nodes[3]);
  // five resistors: cylinders with colour bands
  function resistor(ax, az, bx, bz, bands) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const r = new THREE.Group();
    r.position.set((ax + bx) / 2, 0.19, (az + bz) / 2);
    r.rotation.y = -Math.atan2(dz, dx);
    addCyl(r, mat(0x2a2f38, 0.2, 0.5), 0.1, 0.1, len * 0.62, 0, 0, 0, "x", 16);
    addCyl(r, mat(0xd8c9a8, 0.15, 0.45), 0.105, 0.105, len * 0.46, 0, 0, 0, "x", 16);
    bands.forEach((c, i) => addCyl(r, mat(c, 0.2, 0.4), 0.11, 0.11, len * 0.045, -len * 0.14 + i * len * 0.11, 0, 0, "x", 16));
    addCyl(r, mat(C.silver, 0.8, 0.28), 0.035, 0.035, len * 0.2, -len * 0.4, 0, 0, "x", 10);
    addCyl(r, mat(C.silver, 0.8, 0.28), 0.035, 0.035, len * 0.2, len * 0.4, 0, 0, "x", 10);
    g.add(r);
  }
  resistor(-0.85, -0.46, -0.85, 0.46, [C.red, C.red, C.gold]);      // R1 left
  resistor(-0.85, 0.46, 0.0, -0.05, [C.gold, C.blue, C.red]);      // R2
  resistor(0.0, -0.05, -0.85, -0.46, [C.blue, C.blue, C.gold]);    // R3
  resistor(0.0, -0.05, 0.85, 0.46, [C.red, C.gold, C.gold]);       // R4
  resistor(0.85, 0.46, 0.85, -0.46, [C.gold, C.red, C.red]);       // R5
  // voltage source at right edge
  addBox(g, mat(0x16213a, 0.4, 0.5, 0.6), 1.1, 0.36, 0.08);
  addBox(g, mat(C.red, 0.3, 0.4, C.red, 0.4), 0.36, 0.08, 0.03, 1.1, 0.46, 0.0);
  addCyl(g, mat(C.red, 0.4, 0.4), 0.05, 0.05, 0.14, 1.1, 0.44, -0.2, "y", 12);
  addCyl(g, mat(0x10151f, 0.4, 0.4), 0.05, 0.05, 0.14, 1.1, 0.44, 0.2, "y", 12);
  // probe beads at nodes
  const probes = nodes.map(([x, z], i) => addSphere(g, mat(i === 2 ? C.gold : C.red, 0.2, 0.3, i === 2 ? C.gold : C.red, 1.4), 0.085, x, 0.22, z, 14));
  // signal pulses along the outer loop
  const pathPts = [[-0.85, -0.46], [-0.85, 0.46], [0.0, -0.05], [0.85, 0.46], [0.85, -0.46], [0.0, -0.05], [-0.85, -0.46]];
  const pulses = [];
  for (let i = 0; i < 4; i++) {
    const p = addSphere(g, mat(C.blue, 0.2, 0.3, C.blue, 1.2), 0.055, 0, 0.16, 0, 10);
    p.userData.phase = i / 4; pulses.push(p);
  }
  return {
    group: g, yaw: 0.56, pitch: 0.52,
    tick(t) {
      probes.forEach((p, i) => { p.material.emissiveIntensity = 0.9 + Math.sin(t * 2.4 + i * 1.2) * 0.5; });
      pulses.forEach((p) => {
        const u = ((t * 0.25 + p.userData.phase) % 1) * (pathPts.length - 1);
        const s = Math.floor(u), f = u - s;
        const a = pathPts[s], b = pathPts[s + 1];
        p.position.set(a[0] + (b[0] - a[0]) * f, 0.18, a[1] + (b[1] - a[1]) * f);
      });
    },
  };
}

function buildParallax() {
  const g = new THREE.Group();
  addCyl(g, mat(C.slate, 0.35, 0.58), 1.25, 1.25, 0.08, 0, 0.04, 0, "y", 40);
  addRing(g, mat(C.blue, 0.5, 0.35, C.blue, 0.6), 0.85, 0.03, 0, 0.12, 0, Math.PI / 2, 40);
  addRing(g, mat(C.gold, 0.55, 0.35), 0.6, 0.022, 0, 0.16, 0, Math.PI / 2, 36);
  addSphere(g, mat(C.red, 0.25, 0.35, C.red, 0.85), 0.28, 0, 0.62, 0, 24);
  addRing(g, mat(C.white, 0.3, 0.4), 0.45, 0.016, 0, 0.62, 0, 0.4, 36);
  // three front page panels in depth
  const panels = [];
  const specs = [
    { x: -1.0, y: 0.85, z: 0.35, ry: 0.42, c: C.red },
    { x: 0.0, y: 1.05, z: 0.85, ry: 0.0, c: C.red },
    { x: 1.0, y: 0.82, z: 0.35, ry: -0.42, c: C.blue },
  ];
  specs.forEach((s, i) => {
    const p = new THREE.Group(); p.position.set(s.x, s.y, s.z); p.rotation.y = s.ry; g.add(p);
    addBox(p, mat(0x16213a, 0.25, 0.5), 0.78, 0.96, 0.05, 0, 0, 0);
    addBox(p, mat(C.red, 0.3, 0.4, C.red, 0.3), 0.68, 0.1, 0.02, 0, 0.36, 0.04);
    addBox(p, mat(C.white, 0.1, 0.5), 0.46, 0.055, 0.02, -0.1, 0.18, 0.04);
    for (let j = 0; j < 5; j++) addBox(p, mat(j === 1 ? C.blue : 0x9aa6ba, 0.1, 0.5), 0.56 - (j % 2) * 0.1, 0.03, 0.02, (j % 2) * 0.05 - 0.02, 0.06 - j * 0.1, 0.04);
    addBox(p, mat(s.c, 0.3, 0.4), 0.2, 0.06, 0.02, 0.2, -0.4, 0.04);
    p.userData.phase = i * 1.2; panels.push(p);
  });
  // scattered small stars
  const stars = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = 1.15 + (i % 3) * 0.18;
    const s = addSphere(g, mat(i % 4 === 0 ? C.red : i % 3 === 0 ? C.gold : C.blue, 0.2, 0.3, i % 4 === 0 ? C.red : C.blue, 1), 0.035, Math.cos(a) * r, 0.55 + (i % 4) * 0.22, Math.sin(a) * r * 0.6, 8);
    s.userData.phase = i * 0.9; stars.push(s);
  }
  return {
    group: g, yaw: 0.35, pitch: 0.3,
    tick(t) {
      panels.forEach((p, i) => { p.position.y = (i === 1 ? 1.05 : 0.85 + (i ? 0 : -0.03)) + Math.sin(t * 1.1 + p.userData.phase) * 0.06; p.rotation.y = specs[i].ry + Math.sin(t * 0.8 + i) * 0.08; });
      stars.forEach((s) => { s.material.emissiveIntensity = 0.6 + Math.sin(t * 2 + s.userData.phase) * 0.5; });
    },
  };
}

function buildClearShift() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.35, 0.6), 1.9, 0.1, 1.4, 0, 0.05, 0);
  addCyl(g, mat(C.steel, 0.6, 0.38), 0.2, 0.25, 0.16, 0, 0.14, 0, "y", 22);
  // stacked handoff cards
  const cards = [];
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group(); c.position.set(0, 0.36 + i * 0.19, 0.1 - i * 0.14); c.rotation.y = (i - 1) * 0.1; g.add(c);
    addBox(c, mat(0x17223a, 0.25, 0.5), 1.15, 0.82, 0.05, 0, 0, 0);
    addBox(c, mat(C.white, 0.1, 0.5), 1.05, 0.68, 0.02, 0, 0, 0.036);
    addBox(c, mat(i === 2 ? C.red : C.blueDeep, 0.3, 0.4), 0.9, 0.1, 0.025, 0, 0.24, 0.055);
    for (let j = 0; j < 3; j++) addBox(c, mat(0x273246, 0.1, 0.5), 0.72 - j * 0.12, 0.045, 0.02, -0.08 + (j % 2) * 0.02, 0.08 - j * 0.12, 0.055);
    addBox(c, mat(j_color(i), 0.3, 0.4, j_color(i), 0.3), 0.26, 0.075, 0.03, 0.32, -0.18, 0.06);
    c.userData.phase = i * 0.8; cards.push(c);
  }
  function j_color(i) { return i === 2 ? C.red : i === 1 ? C.gold : C.green; }
  // urgency beacon tower on the left
  addCyl(g, mat(C.slate, 0.45, 0.45), 0.32, 0.38, 0.16, -0.85, 0.2, 0.35, "y", 20);
  addCyl(g, mat(C.steel, 0.6, 0.35), 0.06, 0.08, 0.72, -0.85, 0.64, 0.35, "y", 14);
  const beacon = addSphere(g, mat(C.red, 0.2, 0.3, C.red, 1.4), 0.17, -0.85, 1.1, 0.35, 18);
  addRing(g, mat(C.gold, 0.5, 0.35), 0.24, 0.025, -0.85, 1.1, 0.35, Math.PI / 2, 24);
  // clock disc on right
  addCyl(g, mat(0x1a2740, 0.35, 0.45), 0.32, 0.32, 0.07, 0.85, 0.65, 0.36, "z", 26);
  addRing(g, mat(C.blue, 0.45, 0.35, C.blue, 0.7), 0.32, 0.035, 0.85, 0.65, 0.4, 0, 26);
  const handA = addBox(g, mat(C.white, 0.2, 0.4), 0.05, 0.22, 0.025, 0.85, 0.72, 0.42);
  const handB = addBox(g, mat(C.red, 0.2, 0.4), 0.16, 0.05, 0.025, 0.92, 0.65, 0.42);
  // pulse rings from beacon
  const rings = [];
  for (let i = 0; i < 2; i++) { const r = addRing(g, mat(C.red, 0.2, 0.35, C.red, 1.1), 0.24, 0.015, -0.85, 1.1, 0.35, Math.PI / 2, 24); r.userData.phase = i * 0.5; rings.push(r); }
  return {
    group: g, yaw: 0.52, pitch: 0.42,
    tick(t) {
      cards.forEach((c, i) => { c.position.y = 0.36 + i * 0.19 + Math.sin(t * 1.3 + c.userData.phase) * 0.02; });
      beacon.material.emissiveIntensity = Math.sin(t * 3.2) > 0.2 ? 2.0 : 0.4;
      rings.forEach((r) => { const u = (t * 0.5 + r.userData.phase) % 1; r.scale.setScalar(1 + u * 1.6); r.material.opacity = 1 - u; r.material.transparent = true; r.position.y = 1.1 + u * 0.12; });
      handB.rotation.z = t * 0.5; handA.rotation.z = t * 0.08;
    },
  };
}

function buildSentinel() {
  const g = new THREE.Group();
  addCyl(g, mat(C.slate, 0.35, 0.58), 1.3, 1.3, 0.08, 0, 0.03, 0, "y", 40);
  addRing(g, mat(C.blue, 0.45, 0.35, C.blue, 0.4), 1.05, 0.022, 0, 0.1, 0, Math.PI / 2, 40);
  // central merge request node
  addBox(g, mat(C.red, 0.35, 0.35, C.red, 0.9), 0.42, 0.42, 0.42, 0, 0.72, 0, 0.78, 0.78, 0);
  addSphere(g, mat(C.white, 0.2, 0.3, C.white, 0.7), 0.14, 0, 0.72, 0, 16);
  const nodes = [];
  const nodeDefs = [
    [-1.0, 0.55, 0.25, C.blue], [-0.6, 0.48, -0.65, C.blue], [0.0, 0.42, -0.85, C.gold],
    [0.72, 0.52, -0.55, C.blue], [1.05, 0.62, 0.2, C.red], [0.62, 0.48, 0.72, C.red],
    [-0.18, 0.44, 0.8, C.blue], [-0.92, 0.42, 0.78, C.gold], [0.15, 1.15, 0.3, C.blue], [-0.35, 1.02, -0.38, C.red],
  ];
  nodeDefs.forEach(([x, y, z, col], i) => {
    const n = addBox(g, mat(col, 0.35, 0.38, col, 0.45), 0.24, 0.24, 0.24, x, y, z, i * 0.3, i * 0.45, 0);
    n.userData.phase = i * 0.7; nodes.push({ mesh: n, col, pos: new THREE.Vector3(x, y, z) });
    // edge from centre to node
    const a = new THREE.Vector3(0, 0.72, 0), b = new THREE.Vector3(x, y, z);
    const mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b);
    const bar = addCyl(g, mat(col, 0.4, 0.42, col, 0.25), 0.018, 0.018, len, mid.x, mid.y, mid.z, "y", 8);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  });
  // pulses along edges
  const pulses = nodes.slice(0, 6).map((n, i) => {
    const p = addSphere(g, mat(n.col, 0.2, 0.3, n.col, 1.8), 0.06, 0, 0.72, 0, 10);
    p.userData.target = n.pos; p.userData.phase = i / 6; return p;
  });
  return {
    group: g, yaw: 0.55, pitch: 0.46,
    tick(t) {
      nodes.forEach((n) => { n.mesh.rotation.y += 0.01; n.mesh.material.emissiveIntensity = 0.45 + Math.sin(t * 2 + n.mesh.userData.phase) * 0.45; });
      pulses.forEach((p) => {
        const u = (t * 0.35 + p.userData.phase) % 1;
        p.position.set(p.userData.target.x * u, 0.72 + (p.userData.target.y - 0.72) * u, p.userData.target.z * u);
        p.material.emissiveIntensity = 1.2 + Math.sin(t * 8 + p.userData.phase * 6) * 0.6;
      });
    },
  };
}

function buildClauseCheck() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.6), 2.3, 0.1, 1.5, 0, 0.05, 0);
  // contract pages stack
  const pages = [];
  for (let i = 0; i < 4; i++) {
    const pg = new THREE.Group(); pg.position.set(-0.3, 0.17 + i * 0.075, 0.05); pg.rotation.y = (i - 1.5) * 0.045; g.add(pg);
    addBox(pg, mat(0xf0eadc, 0.05, 0.62), 0.92, 0.03, 1.18, 0, 0, 0);
    addBox(pg, mat(0x16213a, 0.2, 0.5), 0.62, 0.02, 0.06, 0, 0.02, -0.42);
    for (let j = 0; j < 7; j++) addBox(pg, mat(j === 2 || j === 5 ? C.red : 0x8b93a3, 0.1, 0.5), j === 2 || j === 5 ? 0.74 : 0.58 - (j % 2) * 0.12, 0.012, 0.04, (j % 2 ? -0.05 : 0.02), 0.023, -0.24 + j * 0.115);
    pages.push(pg);
  }
  // highlighted clause block and scan bar
  addBox(g, mat(C.gold, 0.3, 0.4, C.gold, 0.35), 0.76, 0.04, 0.14, -0.3, 0.5, -0.01);
  const scan = addBox(g, mat(C.red, 0.2, 0.35, C.red, 1.6), 0.94, 0.03, 0.035, -0.3, 0.55, -0.46);
  // magnifier ring and handle
  const mg = new THREE.Group(); mg.position.set(0.65, 0.68, 0); mg.rotation.set(0.45, -0.3, 0.3); g.add(mg);
  addRing(mg, mat(C.blue, 0.55, 0.35, C.blue, 0.7), 0.26, 0.045, 0, 0, 0, 0, 30);
  addCyl(mg, mat(C.steel, 0.65, 0.35), 0.045, 0.05, 0.36, 0.32, -0.32, 0, "y", 14).rotation.z = -0.75;
  // shield / lock: browser-only privacy
  addBox(g, mat(0x12395a, 0.35, 0.42), 0.08, 0.62, 0.52, 0.95, 0.58, 0.42);
  addBox(g, mat(C.green, 0.45, 0.35, C.green, 0.55), 0.1, 0.36, 0.32, 0.95, 0.58, 0.42);
  addBox(g, mat(C.green, 0.45, 0.35, C.green, 0.45), 0.1, 0.26, 0.12, 0.95, 0.58, 0.42);
  addRing(g, mat(C.gold, 0.6, 0.35), 0.16, 0.035, 0.95, 0.92, 0.42, Math.PI / 2, 20);
  // client-side "zero network" node lamp
  const shieldLed = addLed(g, C.green, 0.95, 0.58, 0.52, 0.05);
  return {
    group: g, yaw: 0.5, pitch: 0.42,
    tick(t) {
      const u = (Math.sin(t * 0.9) + 1) / 2;
      scan.position.z = -0.46 + u * 0.9;
      scan.material.emissiveIntensity = 1.1 + Math.sin(t * 5) * 0.5;
      pages.forEach((pg, i) => { pg.rotation.y = (i - 1.5) * 0.045 + Math.sin(t * 0.8 + i) * 0.015; });
      shieldLed.material.emissiveIntensity = 0.9 + Math.sin(t * 2) * 0.4;
    },
  };
}

function buildHeatRig() {
  const g = new THREE.Group();
  addBox(g, mat(C.slate, 0.3, 0.6), 2.6, 0.12, 1.5, 0, 0.06, 0);
  // Arduino board on left
  const arduino = new THREE.Group();
  arduino.position.set(-0.7, 0.04, -0.12);
  g.add(arduino);
  pcb(arduino, 1.05, 0.78, 0x0d4660);
  addBox(g, mat(0x16213a, 0.35, 0.45), 0.72, 0.1, 0.34, -0.9, 0.16, -0.12);
  for (let i = 0; i < 8; i++) addBox(g, mat(C.ink, 0.15, 0.6), 0.05, 0.1, 0.06, -1.12 + i * 0.075, 0.13, 0.16);
  for (let i = 0; i < 8; i++) addBox(g, mat(C.ink, 0.15, 0.6), 0.05, 0.1, 0.06, -1.12 + i * 0.075, 0.13, -0.4);
  addBox(g, mat(C.silver, 0.85, 0.28), 0.34, 0.14, 0.24, -1.22, 0.19, -0.12);
  // heater block with fins
  const hx = -0.55, hz = 0.42;
  addBox(g, mat(C.steel, 0.55, 0.42), 0.6, 0.34, 0.52, hx, 0.3, hz);
  for (let i = 0; i < 5; i++) addBox(g, mat(C.silver, 0.7, 0.32), 0.04, 0.3, 0.5, hx - 0.23 + i * 0.115, 0.62, hz);
  const heat = addBox(g, mat(C.orange, 0.35, 0.45, C.orange, 0.6), 0.56, 0.05, 0.48, hx, 0.49, hz);
  // fan on the right
  const fx = 0.45, fy = 0.72;
  addCyl(g, mat(0x1c263a, 0.4, 0.5), 0.36, 0.4, 0.24, fx, 0.26, 0.2, "y", 26);
  addRing(g, mat(0x3a465c, 0.55, 0.42), 0.3, 0.06, fx, 0.42, 0.2, Math.PI / 2, 28);
  const fan = new THREE.Group(); fan.position.set(fx, 0.43, 0.2); g.add(fan);
  addCyl(fan, mat(C.slate, 0.5, 0.4), 0.08, 0.08, 0.08, 0, 0, 0, "y", 16);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const b = addBox(fan, mat(C.silver, 0.55, 0.35), 0.25, 0.03, 0.1, Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.17);
    b.rotation.y = -a;
  }
  // LCD screen
  addBox(g, mat(0x0d2a45, 0.25, 0.45), 0.72, 0.42, 0.06, 0.98, 0.34, 0.36, -0.25, 0, 0);
  addBox(g, mat(0x1d5a60, 0.2, 0.4, 0x1d5a60, 0.25), 0.62, 0.28, 0.02, 0.98, 0.37, 0.32, -0.25, 0, 0);
  for (let i = 0; i < 2; i++) addBox(g, mat(0x9ff0c0, 0.1, 0.4, 0x9ff0c0, 0.45), 0.46, 0.035, 0.01, 0.98, 0.42 - i * 0.1, 0.305, -0.25, 0, 0);
  // NeoPixel strip: 8 LEDs changing colour
  const pixels = [];
  for (let i = 0; i < 8; i++) {
    const p = addBox(g, mat(C.blue, 0.2, 0.35, C.blue, 1.4), 0.13, 0.13, 0.13, -1.05 + i * 0.19, 0.16, 0.68);
    p.userData.phase = i * 0.5; pixels.push(p);
  }
  // TMP36 sensor on a short lead
  addCyl(g, mat(C.gold, 0.6, 0.32), 0.055, 0.055, 0.1, -0.13, 0.22, 0.42, "y", 14);
  addCyl(g, mat(C.blue, 0.5, 0.35), 0.04, 0.04, 0.28, -0.13, 0.4, 0.42, "y", 10);
  return {
    group: g, yaw: 0.5, pitch: 0.5,
    tick(t, dt) {
      fan.rotation.y += dt * 6.5;
      heat.material.emissiveIntensity = 0.5 + Math.sin(t * 1.6) * 0.3;
      pixels.forEach((p, i) => {
        const hue = (0.56 + Math.sin(t * 1.4 + p.userData.phase) * 0.08 + (i / 8) * 0.08) % 1;
        p.material.color.setHSL(hue, 0.78, 0.58);
        p.material.emissive.setHSL(hue, 0.78, 0.5);
        p.material.emissiveIntensity = 1.2 + Math.sin(t * 3 + p.userData.phase) * 0.4;
      });
    },
  };
}

function buildParking() {
  const g = new THREE.Group();
  // asphalt pad
  addBox(g, mat(0x1c2436, 0.15, 0.82), 2.8, 0.1, 1.8, 0, 0.05, 0);
  // bay lines (white) and kerbs
  const lineMat = mat(C.white, 0.1, 0.55);
  addBox(g, lineMat, 0.035, 0.02, 1.35, -0.05, 0.115, 0.1);
  addBox(g, lineMat, 0.035, 0.02, 1.35, 0.62, 0.115, 0.1);
  addBox(g, lineMat, 0.035, 0.02, 1.35, 1.3, 0.115, 0.1);
  addBox(g, lineMat, 2.4, 0.02, 0.06, 0.62, 0.115, -0.58);
  addBox(g, lineMat, 2.4, 0.02, 0.06, 0.62, 0.115, 0.78);
  // kerb at back
  addBox(g, mat(0x2b3550, 0.25, 0.65), 2.85, 0.22, 0.18, 0, 0.16, -0.86);
  // two HC-SR04 sensors on the rear wall with silver eyes
  [-0.36, 0.96].forEach((x) => {
    addBox(g, mat(C.blueDeep, 0.3, 0.5), 0.42, 0.22, 0.06, x, 0.42, -0.74);
    addCyl(g, mat(C.silver, 0.8, 0.28), 0.08, 0.08, 0.1, x - 0.1, 0.42, -0.69, "z", 16);
    addCyl(g, mat(C.silver, 0.8, 0.28), 0.08, 0.08, 0.1, x + 0.1, 0.42, -0.69, "z", 16);
    addCyl(g, mat(0x2a3140, 0.3, 0.4), 0.045, 0.045, 0.11, x - 0.1, 0.42, -0.68, "z", 12);
    addCyl(g, mat(0x2a3140, 0.3, 0.4), 0.045, 0.045, 0.11, x + 0.1, 0.42, -0.68, "z", 12);
  });
  // two simple cars in the bays
  function car(x, color) {
    const c = new THREE.Group(); c.position.set(x, 0.12, 0.1); g.add(c);
    addBox(c, mat(color, 0.45, 0.32), 0.46, 0.16, 0.9, 0, 0.12, 0);
    addBox(c, mat(color, 0.4, 0.35), 0.4, 0.14, 0.42, 0, 0.26, 0.03);
    addBox(c, mat(0x0d1626, 0.2, 0.3), 0.34, 0.09, 0.03, 0, 0.27, -0.19, 0.35, 0, 0);
    addBox(c, mat(0x0d1626, 0.2, 0.3), 0.34, 0.09, 0.03, 0, 0.27, 0.25, -0.35, 0, 0);
    [[-0.24, -0.26], [0.24, -0.26], [-0.24, 0.28], [0.24, 0.28]].forEach(([wx, wz]) => addCyl(c, mat(0x0b0e16, 0.15, 0.7), 0.095, 0.095, 0.07, wx, 0.05, wz, "x", 16));
    addBox(c, mat(0xffe9b0, 0.2, 0.35, 0xffe9b0, 0.7), 0.36, 0.035, 0.02, 0, 0.12, 0.455);
    return c;
  }
  const car1 = car(-0.36, C.blueDeep);
  car(0.96, 0xc22a3a).position.z = 0.32;
  // bay LEDs: green free, red full
  const led1 = addLed(g, C.red, 0.32, 0.56, -0.74, 0.06);
  const led2 = addLed(g, C.green, 0.64, 0.56, -0.74, 0.06);
  // boom gate on the right edge
  const gate = new THREE.Group(); gate.position.set(-1.22, 0.14, 0.63); g.add(gate);
  addCyl(gate, mat(C.slate, 0.4, 0.5), 0.13, 0.16, 0.42, 0, 0.2, 0, "y", 18);
  addRing(gate, mat(C.gold, 0.55, 0.35), 0.13, 0.025, 0, 0.42, 0, Math.PI / 2, 18);
  const arm = new THREE.Group(); arm.position.set(0, 0.42, 0); gate.add(arm);
  for (let i = 0; i < 5; i++) addBox(arm, mat(i % 2 ? C.white : C.red, 0.3, 0.4), 0.05, 0.07, 0.26, 0, 0, 0.13 + i * 0.26);
  const armLed = addLed(g, C.gold, -1.22, 0.62, 0.63, 0.05);
  return {
    group: g, yaw: 0.5, pitch: 0.55,
    tick(t) {
      // car 1 slides in and out, gate follows the free bay
      const cycle = (t % 10) / 10;
      const dist = 0.55 + 0.5 * Math.sin(cycle * Math.PI * 2);
      const parked = dist < 0.3;
      car1.position.z = 0.1 + (1 - parked) * 0.5 * Math.max(0, Math.sin(cycle * Math.PI * 2));
      car1.position.x = -0.36 + (1 - parked) * 0.3 * Math.max(0, Math.cos(cycle * Math.PI * 2));
      led1.material.color.set(parked ? C.red : C.green);
      led1.material.emissive.set(parked ? C.red : C.green);
      led1.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.4;
      const open = Math.sin(t * 0.6) > 0.2 ? 1 : 0.12;
      arm.rotation.x = -(1 - open) * 1.05;
      armLed.material.emissiveIntensity = open > 0.5 ? 1.8 : 0.4;
    },
  };
}

const BUILDERS = {
  "bldc-drive": buildBldcDrive,
  "tandem-sim": buildTandemSim,
  "plc-can-motor-rig": buildPlcRig,
  "fpga-uart-spi": buildFpga,
  "rtos-task-scheduler": buildRtos,
  "tandem-control-model": buildTandemControl,
  "predictive-maintenance-ml": buildPredictiveMl,
  "dc-circuit-analyzer": buildDcCircuit,
  "parallax-research": buildParallax,
  "clearshift": buildClearShift,
  "sentinel": buildSentinel,
  "clause-check": buildClauseCheck,
  "heat-management-system": buildHeatRig,
  "smart-parking-assistant": buildParking,
};

/* CAD GLB material tuning: tonal parts read as anodized metal or matte plastic. */
function cadLook(hex) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const near = (pr, pg, pb, t) => Math.abs(r - pr) < t && Math.abs(g - pg) < t && Math.abs(b - pb) < t;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  if (near(233, 93, 18, 30) || near(184, 70, 12, 30) || near(201, 22, 45, 30)) return [0.34, 0.36];
  if (near(36, 83, 196, 30) || near(23, 60, 149, 30) || near(28, 58, 120, 30) || near(109, 63, 196, 30)) return [0.34, 0.42];
  if (near(185, 192, 202, 28) || near(215, 221, 231, 28)) return [0.82, 0.24];
  if (near(115, 123, 134, 26)) return [0.68, 0.34];
  if (near(217, 165, 32, 32)) return [0.78, 0.32];
  if (near(47, 122, 69, 30)) return [0.18, 0.5];
  if (near(52, 57, 65, 24)) return [0.48, 0.46];
  if (lum < 0.13) return [0.14, 0.68];
  if (sat > 0.35) return [0.32, 0.4];
  return [0.5, 0.46];
}
function tuneGltf(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      if (!m || !m.isMeshStandardMaterial) return;
      const look = cadLook("#" + m.color.getHexString());
      m.metalness = look[0]; m.roughness = look[1]; m.envMapIntensity = 0.95; m.side = THREE.FrontSide; m.needsUpdate = true;
    });
  });
}

async function buildScene(slug) {
  if (GLB[slug]) {
    const gltf = await new GLTFLoader().loadAsync(new URL(GLB[slug], import.meta.url).href);
    tuneGltf(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    return { group: gltf.scene, yaw: 0.55, pitch: 0.46, tick: null, isGlb: true };
  }
  const fn = BUILDERS[slug];
  if (!fn) throw new Error("No 3D model for " + slug);
  const built = fn();
  built.isGlb = false;
  return built;
}

export async function mountProjectModel(canvas, opts = {}) {
  if (!canvas) return null;
  const slug = opts.slug;
  const info = MODEL_INFO[slug] || { alt: "3D model of " + slug };
  if (opts.alt !== false) canvas.setAttribute("role", "img");
  const label = opts.label || info.alt;
  if (label) canvas.setAttribute("aria-label", label);
  const compact = !!opts.compact;
  const reduced = !!opts.reduced;
  const mobile = window.innerWidth < 641;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile && !compact, alpha: true, powerPreference: "low-power" });
  } catch (err) {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = compact || mobile ? 0.55 : 0.72;
    pmrem.dispose();
  } catch (err) {}
  scene.add(new THREE.HemisphereLight(0xe8efff, 0x151a26, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.8); key.position.set(4, 7, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 1.9); rim.position.set(-6, 3, -5); scene.add(rim);
  const warm = new THREE.DirectionalLight(0xffdcb8, 0.9); warm.position.set(-3, 4, 6); scene.add(warm);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
  let built;
  try {
    built = await buildScene(slug);
  } catch (err) {
    renderer.dispose();
    return null;
  }
  const root = new THREE.Group();
  scene.add(root);
  root.add(built.group);
  root.updateMatrixWorld(true);

  // fit model into a 2-unit view radius, centred, with a quiet display disc under it
  let box = new THREE.Box3().setFromObject(built.group);
  if (box.isEmpty()) { renderer.dispose(); return null; }
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 2.05 / maxDim;
  built.group.scale.setScalar(scale);
  built.group.position.sub(center.clone().multiplyScalar(scale));
  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(built.group);
  const finalCenter = box.getCenter(new THREE.Vector3());
  const finalSize = box.getSize(new THREE.Vector3());
  const radius = Math.max(finalSize.x, finalSize.y, finalSize.z) * 0.58;
  const floorY = box.min.y - 0.06;
  const floorR = Math.max(finalSize.x, finalSize.z) * 0.66 + 0.16;

  const floor = new THREE.Group();
  scene.add(floor);
  const discMat = new THREE.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.86, metalness: 0.1, transparent: true, opacity: 0.92 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(floorR, compact ? 36 : 56), discMat);
  disc.rotation.x = -Math.PI / 2; disc.position.set(finalCenter.x, floorY, finalCenter.z); floor.add(disc);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0.32 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(floorR * 0.82, floorR * 0.835, compact ? 36 : 60), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(finalCenter.x, floorY + 0.002, finalCenter.z); floor.add(ring);

  const target = finalCenter.clone();
  const baseYaw = built.yaw == null ? 0.55 : built.yaw;
  const basePitch = built.pitch == null ? 0.46 : built.pitch;
  let yaw = baseYaw, pitch = basePitch, dragging = false, last = null, lastInteract = 0;
  let raf = 0, running = false, dead = false, inView = true, t0 = performance.now(), lastT = t0, ro = null, io = null;

  function fitDistance() {
    const v = (32 * Math.PI) / 180;
    const h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    return (radius / Math.sin(Math.min(v, h) / 2)) * 1.02;
  }
  function placeCamera() {
    const d = fitDistance();
    const ce = Math.cos(pitch), se = Math.sin(pitch);
    camera.position.set(target.x + d * Math.sin(yaw) * ce, target.y + d * se, target.z + d * Math.cos(yaw) * ce);
    camera.lookAt(target);
  }
  function render() {
    placeCamera();
    renderer.render(scene, camera);
  }
  function resize() {
    if (dead) return;
    const r = canvas.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    const dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    render();
  }

  function loop(now) {
    raf = 0;
    if (!running || dead) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden || !inView) { lastT = now; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const t = (now - t0) / 1000;
    if (built.tick) { try { built.tick(t, dt); } catch (err) {} }
    if (!dragging && now - lastInteract > 2200) {
      const ty = baseYaw + Math.sin(t * 0.22) * 0.32;
      yaw += (ty - yaw) * 0.025;
    }
    render();
  }
  function start() {
    if (reduced || running || dead) return;
    if (!inView || document.hidden) return;
    running = true; lastT = performance.now(); raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  canvas.style.touchAction = "pan-y";
  function onDown(e) {
    dragging = true; last = { x: e.clientX, y: e.clientY }; lastInteract = performance.now();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    canvas.classList.add("is-dragging");
  }
  function onMove(e) {
    if (!dragging || !last) return;
    yaw -= (e.clientX - last.x) * 0.008;
    pitch = Math.max(0.08, Math.min(1.2, pitch + (e.clientY - last.y) * 0.006));
    last = { x: e.clientX, y: e.clientY }; lastInteract = performance.now();
    if (!running) render();
  }
  function onUp() { dragging = false; last = null; lastInteract = performance.now(); canvas.classList.remove("is-dragging"); }
  function onKey(e) {
    const step = 0.14;
    if (e.key === "ArrowLeft") yaw += step;
    else if (e.key === "ArrowRight") yaw -= step;
    else if (e.key === "ArrowUp") pitch = Math.min(1.2, pitch + step * 0.7);
    else if (e.key === "ArrowDown") pitch = Math.max(0.08, pitch - step * 0.7);
    else if (e.key === "Home") { yaw = baseYaw; pitch = basePitch; }
    else return;
    e.preventDefault();
    lastInteract = performance.now();
    if (!running) render();
  }
  canvas.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  if ("ResizeObserver" in window) { ro = new ResizeObserver(resize); ro.observe(canvas); }
  else window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver((es) => {
      inView = es.some((e) => e.isIntersecting);
      if (inView && !reduced) start(); else stop();
    }, { rootMargin: "80px 0px", threshold: 0.02 });
    io.observe(canvas);
  }
  resize();
  if (reduced) { render(); }
  else { start(); }
  canvas.dataset.modelSlug = slug;
  canvas.dataset.modelReady = "1";

  return {
    slug,
    render,
    resize,
    get running() { return running; },
    destroy() {
      if (dead) return;
      dead = true; stop();
      delete canvas.dataset.modelReady; delete canvas.dataset.modelSlug;
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      canvas.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", resize);
      if (scene.environment) scene.environment.dispose();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.map) m.map.dispose(); if (m && m.dispose) m.dispose(); });
      });
      renderer.dispose();
      if (renderer.forceContextLoss) { try { renderer.forceContextLoss(); } catch (err) {} }
    },
  };
}
