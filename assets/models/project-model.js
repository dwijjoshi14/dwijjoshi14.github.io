/* ==================================================================
   project-model.js — shared three.js viewer for all 18 builds.
   Every project loads its real CadQuery parametric CAD assembly as a
   web-optimized GLB (named parts preserved; see README.md in this
   folder). Models load lazily, only when a viewer mounts. No CDN.
   ================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const CAD = "CAD · GLB";
export const MODEL_INFO = {
  "bldc-driver-board": { kind: CAD, caption: "CadQuery parametric CAD of the rev B six-layer board: XT60 input, bulk capacitors, six MOSFETs, gate driver, MCU, shunts and motor terminal.", alt: "3D CAD model of the rev B BLDC driver board" },
  "bldc-drive": { kind: CAD, caption: "CadQuery parametric CAD of the cutaway 42 mm BLDC motor beside its FOC inverter board: stator teeth, windings, eight-pole rotor, encoder disc, six MOSFETs and current shunts.", alt: "3D CAD model of a cutaway BLDC motor and FOC inverter board" },
  "tandem-sim": { kind: CAD, caption: "CadQuery parametric CAD of the leader and follower haptic joint units on one bench, with encoder discs, handle arms, controller boxes and the network link between them.", alt: "3D CAD model of two haptic joint units linked across a bench" },
  "plc-can-motor-rig": { kind: CAD, caption: "CadQuery parametric CAD of the three-node CAN bench panel: PLC, drive and I/O nodes, twisted-pair trunk, two 120 ohm terminators, emergency stop and status beacon.", alt: "3D CAD model of a three-node PLC and CAN bench panel" },
  "motor-test-rig": { kind: CAD, caption: "CadQuery parametric CAD of the bench fixture: 42 mm motor in a split clamp sleeve, bearing uprights, 80 mm torque arm, bar load cell, driver mount and optical tach bracket.", alt: "3D CAD model of the motor test rig bench fixture" },
  "fpga-uart-spi": { kind: CAD, caption: "CadQuery parametric CAD of the iCE40 UP5K bridge board with FT2232H USB interface, PMOD headers and breakout, beside a logic analyser pod and SPI host board.", alt: "3D CAD model of the iCE40 FPGA UART and SPI bridge board" },
  "rtos-task-scheduler": { kind: CAD, caption: "CadQuery parametric CAD of the thermal plant: finned heatsink and heater plate, temperature probe, 60 mm cooling fan, controller board, LCD and watchdog beacon.", alt: "3D CAD model of the RTOS thermal plant with heatsink and fan" },
  "joint-cad-fea": { kind: CAD, caption: "CadQuery parametric CAD of the five-part parallel jaw haptic joint: base bracket, jaws A and B, flexure pack, cap and pivot pin.", alt: "3D CAD model of the five-part parallel jaw haptic joint" },
  "tandem-control-model": { kind: CAD, caption: "CadQuery parametric CAD of the joint plant beside its control cabinet: position, velocity and current loop modules, dq plant module and feedback cables.", alt: "3D CAD model of the haptic joint plant and cascade control cabinet" },
  "predictive-maintenance-ml": { kind: CAD, caption: "CadQuery parametric CAD of the instrumented machine-tool spindle head: torque transducer ring, temperature probes, speed pickup, vibration sensor and telemetry gateway.", alt: "3D CAD model of an instrumented machine-tool spindle head" },
  "imu-robotic-arm": { kind: CAD, caption: "CadQuery parametric CAD of the articulated servo arm: slew base, turret with IMU board, pocketed links, joint housings, servo cans, cable looms and two-finger gripper.", alt: "3D CAD model of the articulated IMU robotic arm" },
  "dc-circuit-analyzer": { kind: CAD, caption: "CadQuery parametric CAD of the Wheatstone bridge bench board: five axial resistors, copper node traces, probe posts, bench supply and multimeter probe.", alt: "3D CAD model of the Wheatstone bridge bench board" },
  "parallax-research": { kind: CAD, caption: "CadQuery parametric CAD of the daily brief reading stand: layered front pages, masthead and column bars, chart block, archive stack and brief display.", alt: "3D CAD model of the Parallax daily brief reading stand" },
  "clearshift": { kind: CAD, caption: "CadQuery parametric CAD of the ward handoff station: tablet with handoff form, urgency flag card, stacked handoff cards, clipboard, badge reader and urgency beacon.", alt: "3D CAD model of the ClearShift handoff station" },
  "sentinel": { kind: CAD, caption: "CadQuery parametric CAD of the blast-radius graph appliance: merge request hub, five core node units plus the reviewer lookup node, dependency arcs and the flagged path.", alt: "3D CAD model of the Sentinel dependency graph appliance" },
  "clause-check": { kind: CAD, caption: "CadQuery parametric CAD of the contract scanner desk: scanner bed and open lid, contract page stack with flagged clauses, scanner bar, shield badge and report display.", alt: "3D CAD model of the Clause Check contract scanner desk" },
  "heat-management-system": { kind: CAD, caption: "CadQuery parametric CAD of the thermal rig: heater plate and finned load block, 60 mm fan, PMOS driver board, Arduino Uno, TMP36 probe, LCD and NeoPixel strip.", alt: "3D CAD model of the heat management thermal rig" },
  "smart-parking-assistant": { kind: CAD, caption: "CadQuery parametric CAD of the two-bay parking model: bay markings, two cars, HC-SR04 sensor posts with bay LEDs, servo gate barrier, Arduino Uno and LCD.", alt: "3D CAD model of the two-bay smart parking assistant" },
};

export const MODEL_SLUGS = Object.keys(MODEL_INFO);
export function modelUrl(slug) { return new URL(slug + ".glb?v=3", import.meta.url).href; }
export function stepUrl(slug) { return new URL("step/" + slug + ".step.gz", import.meta.url).href; }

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
      m.metalness = look[0]; m.roughness = look[1];
      m.envMapIntensity = 0.95; m.side = THREE.FrontSide; m.needsUpdate = true;
    });
  });
}

export async function mountProjectModel(canvas, opts = {}) {
  if (!canvas || !MODEL_INFO[opts.slug]) return null;
  const slug = opts.slug, info = MODEL_INFO[slug];
  const compact = !!opts.compact, reduced = !!opts.reduced;
  const mobile = window.innerWidth < 641;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", (opts.label || info.alt) + ". " + info.caption + " Drag, arrow keys, plus and minus, or Home to orbit and zoom.");
  canvas.dataset.modelSlug = slug;
  canvas.dataset.modelState = "loading";
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile && !compact, alpha: true, powerPreference: "low-power" });
  } catch (err) { canvas.dataset.modelState = "failed"; return null; }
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
  } catch (err) { /* studio lights below still carry the model */ }
  scene.add(new THREE.HemisphereLight(0xe8efff, 0x1a0d12, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.8); key.position.set(4, 7, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff4058, 1.6); rim.position.set(-6, 3, -5); scene.add(rim);
  const fill = new THREE.DirectionalLight(0x8fb0ff, 0.9); fill.position.set(-3, 4, 6); scene.add(fill);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
  let group;
  try {
    const gltf = await new GLTFLoader().loadAsync(modelUrl(slug), (ev) => {
      if (ev && ev.total) canvas.dataset.modelProgress = String(Math.round((ev.loaded / ev.total) * 100));
    });
    group = gltf.scene; tuneGltf(group); group.updateMatrixWorld(true);
  } catch (err) { canvas.dataset.modelState = "failed"; renderer.dispose(); return null; }
  const root = new THREE.Group(); scene.add(root); root.add(group); root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) { canvas.dataset.modelState = "failed"; renderer.dispose(); return null; }
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const scale = 2.05 / Math.max(size.x, size.y, size.z, 0.001);
  group.scale.setScalar(scale);
  group.position.sub(center.clone().multiplyScalar(scale));
  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(group);
  const finalCenter = box.getCenter(new THREE.Vector3()), finalSize = box.getSize(new THREE.Vector3());
  const radius = Math.max(finalSize.x, finalSize.y, finalSize.z) * 0.58;
  const floorY = box.min.y - 0.06, floorR = Math.max(finalSize.x, finalSize.z) * 0.66 + 0.16;
  const floor = new THREE.Group(); scene.add(floor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(floorR, compact ? 36 : 56),
    new THREE.MeshStandardMaterial({ color: 0x140a10, roughness: 0.86, metalness: 0.1, transparent: true, opacity: 0.92 }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(finalCenter.x, floorY, finalCenter.z); floor.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(floorR * 0.82, floorR * 0.835, compact ? 36 : 60),
    new THREE.MeshBasicMaterial({ color: 0xff4058, transparent: true, opacity: 0.34 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(finalCenter.x, floorY + 0.002, finalCenter.z); floor.add(ring);

  const target = finalCenter.clone(), baseYaw = 0.55, basePitch = 0.46;
  let yaw = baseYaw, pitch = basePitch, dragging = false, last = null, lastInteract = 0;
  let swayCentre = baseYaw, velYaw = 0, velPitch = 0, zoom = 1;
  const pointers = new Map();
  let pinchDist = 0;
  let raf = 0, running = false, dead = false, inView = true, ro = null, io = null;
  const t0 = performance.now();
  function render() {
    const v = (32 * Math.PI) / 180, h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    const d = (radius / Math.sin(Math.min(v, h) / 2)) * 1.02 * zoom;
    const ce = Math.cos(pitch), se = Math.sin(pitch);
    camera.position.set(target.x + d * Math.sin(yaw) * ce, target.y + d * se, target.z + d * Math.cos(yaw) * ce);
    camera.lookAt(target); renderer.render(scene, camera);
  }
  function resize() {
    if (dead) return;
    const r = canvas.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); render();
  }
  function loop(now) {
    raf = 0;
    if (!running || dead) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden || !inView) return;
    /* A story covers the showcase: do not render underneath it. */
    if (compact && document.documentElement.classList.contains("story-open")) return;
    if (!dragging && (Math.abs(velYaw) > 0.0004 || Math.abs(velPitch) > 0.0004)) {
      /* Inertia: a flick keeps gliding, then settles where it lands.
         The idle sway recentres on the visitor's own angle instead
         of snapping the model back to the opening pose. */
      yaw += velYaw;
      pitch = Math.max(0.08, Math.min(1.2, pitch + velPitch));
      velYaw *= 0.94; velPitch *= 0.94;
      swayCentre = yaw;
    } else if (!dragging && now - lastInteract > 2600) {
      yaw += (swayCentre + Math.sin(((now - t0) / 1000) * 0.22) * 0.3 - yaw) * 0.02;
    }
    render();
  }
  function start() {
    if (reduced || running || dead || !inView || document.hidden) return;
    running = true; raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  function onVisibility() { if (document.hidden) stop(); else start(); }
  canvas.style.touchAction = "pan-y";
  function onDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragging = true; last = { x: e.clientX, y: e.clientY }; lastInteract = performance.now();
    velYaw = 0; velPitch = 0;
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    canvas.classList.add("is-dragging");
  }
  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastInteract = performance.now();
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDist > 0 && d > 0) zoom = Math.max(0.55, Math.min(1.9, zoom * (pinchDist / d)));
      pinchDist = d;
      if (!running) render();
      return;
    }
    if (!dragging || !last) return;
    const dyaw = -(e.clientX - last.x) * 0.008;
    const dpitch = (e.clientY - last.y) * 0.006;
    yaw += dyaw;
    pitch = Math.max(0.08, Math.min(1.2, pitch + dpitch));
    velYaw = dyaw; velPitch = dpitch;
    swayCentre = yaw;
    last = { x: e.clientX, y: e.clientY };
    if (!running) render();
  }
  function onUp(e) {
    if (e && e.pointerId !== undefined) pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      dragging = false; last = null; pinchDist = 0;
      lastInteract = performance.now();
      canvas.classList.remove("is-dragging");
      if (reduced) { velYaw = 0; velPitch = 0; }
      else if (!running && (Math.abs(velYaw) > 0.0004 || Math.abs(velPitch) > 0.0004)) start();
    }
  }
  function onWheel(e) {
    /* Plain wheel keeps scrolling the page; ctrl/cmd wheel zooms,
       matching map and CAD viewer conventions. */
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoom = Math.max(0.55, Math.min(1.9, zoom * (e.deltaY > 0 ? 1.09 : 0.92)));
    lastInteract = performance.now();
    if (!running) render();
  }
  function resetView() {
    yaw = baseYaw; pitch = basePitch; swayCentre = baseYaw;
    velYaw = 0; velPitch = 0; zoom = 1;
    lastInteract = performance.now();
    if (!running) render();
  }
  function onKey(e) {
    const step = 0.14;
    if (e.key === "ArrowLeft") yaw += step;
    else if (e.key === "ArrowRight") yaw -= step;
    else if (e.key === "ArrowUp") pitch = Math.min(1.2, pitch + step * 0.7);
    else if (e.key === "ArrowDown") pitch = Math.max(0.08, pitch - step * 0.7);
    else if (e.key === "+" || e.key === "=") zoom = Math.max(0.55, zoom * 0.88);
    else if (e.key === "-" || e.key === "_") zoom = Math.min(1.9, zoom * 1.14);
    else if (e.key === "Home" || e.key === "0") { resetView(); e.preventDefault(); return; }
    else return;
    e.preventDefault(); lastInteract = performance.now(); swayCentre = yaw;
    if (!running) render();
  }
  canvas.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("dblclick", resetView);
  const onContextLost = (e) => { e.preventDefault(); canvas.dataset.modelState = "failed"; stop(); };
  canvas.addEventListener("webglcontextlost", onContextLost);
  document.addEventListener("visibilitychange", onVisibility);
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
  if (reduced) render(); else start();
  canvas.dataset.modelState = "ready"; canvas.dataset.modelReady = "1"; delete canvas.dataset.modelProgress;
  return {
    slug, render, resize,
    get running() { return running; },
    destroy() {
      if (dead) return;
      dead = true; stop();
      delete canvas.dataset.modelReady; delete canvas.dataset.modelState; delete canvas.dataset.modelSlug; delete canvas.dataset.modelProgress;
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("dblclick", resetView);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("resize", resize);
      if (scene.environment) scene.environment.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.map) m.map.dispose(); if (m && m.dispose) m.dispose(); });
      });
      renderer.dispose();
      if (renderer.forceContextLoss) { try { renderer.forceContextLoss(); } catch (err) {} }
    },
  };
}
