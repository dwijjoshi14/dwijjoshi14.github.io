/* Shared orbit viewer for the small CAD demo models (BLDC board, motor rig).
   Expects an import map for "three" and "three/addons/" in the page. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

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
  if (near(39, 77, 53, 30)) return [0.08, 0.55];
  if (near(52, 57, 65, 24)) return [0.48, 0.46];
  if (lum < 0.13) return [0.14, 0.68];
  if (sat > 0.35) return [0.32, 0.4];
  return [0.5, 0.46];
}

function tune(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      if (!m || !m.isMeshStandardMaterial) return;
      const look = cadLook("#" + m.color.getHexString());
      m.metalness = look[0]; m.roughness = look[1]; m.envMapIntensity = 0.95; m.side = THREE.FrontSide; m.needsUpdate = true;
    });
  });
}

function shadowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.5, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export async function mountModelViewer(opts) {
  const canvas = opts.canvas;
  const mobile = window.innerWidth < 641;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.005, 10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = mobile ? 0.52 : opts.env == null ? 0.72 : opts.env;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xe8efff, 0x151a26, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 3.0); key.position.set(0.8, 1.5, 1.6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 1.9); rim.position.set(-1.3, 0.7, -1.1); scene.add(rim);
  const warm = new THREE.DirectionalLight(0xffdcb8, 1.0); warm.position.set(-0.6, 0.9, 1.5); scene.add(warm);

  const center = new THREE.Vector3(...(opts.center || [0, 0.03, 0]));
  const radius = opts.radius || 0.1;
  const floor = new THREE.Group(); scene.add(floor);
  const discR = radius * 1.28;
  const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(discR, mobile ? 36 : 64), new THREE.MeshStandardMaterial({ color: 0x121824, roughness: 0.86, metalness: 0.12 }));
  floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.y = -0.0012; floor.add(floorDisc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(discR * 0.84, discR * 0.845, mobile ? 40 : 72), new THREE.MeshBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0.28 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -0.0006; floor.add(ring);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.65, radius * 1.45), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.82, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(center.x, -0.0002, center.z); shadow.renderOrder = -1; floor.add(shadow);

  // CadQuery's glTF export already carries the Z-up to Y-up rotation on the
  // scene root, so keep the loaded scene intact and do not rotate it twice.
  const cadRoot = new THREE.Group();
  scene.add(cadRoot);
  const gltf = await new GLTFLoader().loadAsync(opts.src + (opts.src.includes("?") ? "&" : "?") + "v=1");
  tune(gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  cadRoot.add(gltf.scene);
  const bounds = new THREE.Box3().setFromObject(gltf.scene);
  if (bounds.isEmpty()) throw new Error("Empty model");

  let az = opts.yaw == null ? 0.55 : opts.yaw;
  let el = opts.pitch == null ? 0.52 : opts.pitch;
  let targetAz = az, userAz = false, last = null, raf = 0, running = false, dead = false;
  let velAz = 0, velEl = 0, zoom = 1, inView = true;
  const baseAz = az, baseEl = el;
  const pointers = new Map();
  let pinchDist = 0;
  function fitDistance() {
    const v = 32 * Math.PI / 180;
    const h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    return (radius / Math.sin(Math.min(v, h) / 2)) * 1.02 * zoom;
  }
  function placeCamera() {
    const d = fitDistance();
    const ce = Math.cos(el), se = Math.sin(el);
    camera.position.set(center.x + d * Math.sin(az) * ce, center.y + d * se, center.z + d * Math.cos(az) * ce);
    camera.lookAt(center);
  }
  function render() { placeCamera(); renderer.render(scene, camera); }
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    render();
  }
  function onDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    userAz = true; last = { x: e.clientX, y: e.clientY }; velAz = 0; velEl = 0;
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
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDist > 0 && d > 0) zoom = Math.max(0.55, Math.min(1.9, zoom * (pinchDist / d)));
      pinchDist = d; render(); return;
    }
    if (!last) return;
    const daz = -(e.clientX - last.x) * 0.008;
    const del = (e.clientY - last.y) * 0.006;
    az += daz;
    el = Math.max(0.08, Math.min(1.25, el + del));
    velAz = daz; velEl = del;
    last = { x: e.clientX, y: e.clientY };
    render();
  }
  function endDrag(e) {
    if (e && e.pointerId !== undefined) pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      last = null; pinchDist = 0;
      canvas.classList.remove("is-dragging");
      if (opts.reduced) { velAz = 0; velEl = 0; }
      else start();
    }
  }
  function onWheel(e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoom = Math.max(0.55, Math.min(1.9, zoom * (e.deltaY > 0 ? 1.09 : 0.92)));
    render();
  }
  function resetView() { az = baseAz; el = baseEl; zoom = 1; velAz = 0; velEl = 0; userAz = false; render(); }
  function onKey(e) {
    const step = 0.14;
    if (e.key === "ArrowLeft") az += step;
    else if (e.key === "ArrowRight") az -= step;
    else if (e.key === "ArrowUp") el = Math.min(1.25, el + step * 0.7);
    else if (e.key === "ArrowDown") el = Math.max(0.08, el - step * 0.7);
    else if (e.key === "+" || e.key === "=") zoom = Math.max(0.55, zoom * 0.88);
    else if (e.key === "-" || e.key === "_") zoom = Math.min(1.9, zoom * 1.14);
    else if (e.key === "Home" || e.key === "0") { resetView(); e.preventDefault(); return; }
    else return;
    e.preventDefault(); userAz = true; render();
  }
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("dblclick", resetView);
  canvas.tabIndex = 0;
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("keydown", onKey);
  let ro = null, io = null;
  if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(canvas); }
  else window.addEventListener("resize", resize);
  if (window.IntersectionObserver) {
    io = new IntersectionObserver((es) => {
      inView = es.some((e) => e.isIntersecting);
      if (inView) start(); else stop();
    }, { threshold: 0.02 });
    io.observe(canvas);
  }
  function loop() {
    raf = 0;
    if (!running || dead) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden || !inView) return;
    if (!last && !opts.reduced) {
      if (Math.abs(velAz) > 0.0004 || Math.abs(velEl) > 0.0004) {
        az += velAz;
        el = Math.max(0.08, Math.min(1.25, el + velEl));
        velAz *= 0.94; velEl *= 0.94;
      } else if (!userAz) {
        targetAz = baseAz + Math.sin(performance.now() / 1000 * (opts.spin || 0.22)) * (opts.arc == null ? 0.35 : opts.arc);
        az += (targetAz - az) * 0.025;
      }
    }
    render();
  }
  function start() {
    if (opts.reduced || running || dead || !inView || document.hidden) return;
    running = true; raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  const onVisibility = () => { if (document.hidden) stop(); else start(); };
  document.addEventListener("visibilitychange", onVisibility);
  resize();
  if (opts.reduced) render(); else start();
  return {
    render, resize,
    dispose() {
      if (dead) return;
      dead = true; stop();
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("dblclick", resetView);
      canvas.removeEventListener("keydown", onKey);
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
