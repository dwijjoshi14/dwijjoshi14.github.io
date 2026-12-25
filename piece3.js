/* ==================================================================
   Piece three behaviour — backdrop field, hologram, robot guide,
   story scenario strip, hero parallax. No dependencies.
   ================================================================== */
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ── 1. pointer-reactive backdrop ─────────────────────────────── */
function initBackdrop() {
  const c = $("#bgField");
  if (!c) return;
  const ctx = c.getContext("2d", { alpha: false });
  if (!ctx) return;

  const base = document.createElement("canvas");
  let W = 0;
  let H = 0;
  let nodes = [];
  let edges = [];
  let px = -1;
  let py = -1;
  let running = false;
  let raf = 0;
  let lastT = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    base.width = c.width;
    base.height = c.height;
    const b = base.getContext("2d");
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = b.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0a1130");
    g.addColorStop(0.48, "#070b1e");
    g.addColorStop(1, "#050817");
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);

    // halftone dot grid
    b.fillStyle = "rgba(245,240,226,0.04)";
    const step = 30;
    let row = 0;
    for (let y = step / 2; y < H + step; y += step, row++) {
      for (let x = row % 2 ? step : step / 2; x < W + step; x += step) {
        b.beginPath();
        b.arc(x, y, 1.1, 0, Math.PI * 2);
        b.fill();
      }
    }
    // Star Stream washes: midnight blue below, a little red above, pale gold at the top
    const warm = b.createRadialGradient(W * 0.84, H * 0.06, 0, W * 0.84, H * 0.06, Math.max(W, H) * 0.58);
    warm.addColorStop(0, "rgba(217,20,44,0.12)");
    warm.addColorStop(1, "rgba(217,20,44,0)");
    b.fillStyle = warm;
    b.fillRect(0, 0, W, H);
    const cool = b.createRadialGradient(W * 0.08, H * 0.9, 0, W * 0.08, H * 0.9, Math.max(W, H) * 0.58);
    cool.addColorStop(0, "rgba(42,84,224,0.2)");
    cool.addColorStop(1, "rgba(42,84,224,0)");
    b.fillStyle = cool;
    b.fillRect(0, 0, W, H);
    const pale = b.createRadialGradient(W * 0.5, -H * 0.08, 0, W * 0.5, -H * 0.08, Math.max(W, H) * 0.62);
    pale.addColorStop(0, "rgba(255,231,173,0.08)");
    pale.addColorStop(1, "rgba(255,231,173,0)");
    b.fillStyle = pale;
    b.fillRect(0, 0, W, H);

    /* three quiet constellations (the watching audience) plus dust */
    nodes = [];
    edges = [];
    const palette = ["#ffe7ad", "#fff3d0", "#93b4ff", "#ffe7ad", "#fff3d0", "#ff5a70"];
    const clusters = [
      [[0, 0], [0.055, -0.055], [0.105, -0.005], [0.085, 0.07], [0.0, 0.085], [-0.055, 0.045]],
      [[0, 0], [-0.06, -0.05], [-0.115, 0.005], [-0.07, 0.07], [0.015, 0.075], [0.075, 0.11]],
      [[0, 0], [0.07, -0.045], [0.125, 0.005], [0.095, 0.075], [0.01, 0.085], [-0.07, 0.055], [-0.11, -0.015]],
    ];
    const centers = [[0.16, 0.28], [0.82, 0.22], [0.62, 0.8]];
    clusters.forEach((pts, gi) => {
      const ids = pts.map((pt, k) => {
        const idx = nodes.length;
        nodes.push({
          x: clamp((centers[gi][0] + pt[0]) * W, 18, W - 18),
          y: clamp((centers[gi][1] + pt[1]) * H, 18, H - 18),
          vx: (Math.random() - 0.5) * 0.04,
          vy: (Math.random() - 0.5) * 0.04,
          r: 1.05 + Math.random() * 0.75,
          c: palette[(idx + gi) % palette.length],
          ph: Math.random() * Math.PI * 2,
        });
        return idx;
      });
      for (let k = 0; k < ids.length; k++) edges.push([ids[k], ids[(k + 1) % ids.length]]);
    });
    const dustCount = Math.round(clamp((W * H) / 42000, 16, 40));
    for (let i = 0; i < dustCount; i++) {
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        r: 0.55 + Math.random() * 0.95,
        c: i % 5 === 0 ? "#93b4ff" : i % 7 === 0 ? "#ff9aa8" : "#ffe7ad",
        ph: Math.random() * Math.PI * 2,
        dust: true,
      });
    }
    draw(performance.now());
  }

  function draw(ts) {
    if (!W || !H) return;
    const dt = lastT ? Math.min(40, ts - lastT) / 16.67 : 1;
    lastT = ts;
    ctx.drawImage(base, 0, 0, W, H);

    if (px >= 0) {
      const aura = ctx.createRadialGradient(px, py, 0, px, py, 230);
      aura.addColorStop(0, "rgba(255,231,173,0.09)");
      aura.addColorStop(0.45, "rgba(147,180,255,0.05)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.fillRect(px - 230, py - 230, 460, 460);
    }

    for (const n of nodes) {
      if (!REDUCED) {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x < 0 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;
        n.x = clamp(n.x, 0, W);
        n.y = clamp(n.y, 0, H);
      }
    }

    // constellation lines: only inside the three watching clusters
    ctx.lineWidth = 1;
    for (const [i, j] of edges) {
      const a = nodes[i];
      const b = nodes[j];
      if (!a || !b) continue;
      const al = 0.1 + 0.05 * Math.sin(ts * 0.0007 + a.ph);
      ctx.strokeStyle = "rgba(255,231,173," + al.toFixed(3) + ")";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // pointer constellation: red threads to the pointer
    if (px >= 0) {
      for (const n of nodes) {
        const dx = n.x - px;
        const dy = n.y - py;
        const d = Math.hypot(dx, dy);
        if (d > 190) continue;
        const al = (1 - d / 190) * 0.32;
        ctx.strokeStyle = "rgba(255,64,88," + al.toFixed(3) + ")";
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();
      }
    }

    for (const n of nodes) {
      const tw = REDUCED ? 1 : 0.62 + 0.38 * Math.sin(ts * 0.0011 + n.ph);
      ctx.globalAlpha = (n.dust ? 0.18 : 0.34) + (n.dust ? 0.3 : 0.58) * tw;
      ctx.fillStyle = n.c;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (ts - (frame.t || 0) < 33) return;
    frame.t = ts;
    draw(ts);
  }

  function start() {
    if (REDUCED || running || document.hidden) return;
    running = true;
    lastT = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener(
    "pointermove",
    (e) => {
      if (REDUCED) return;
      px = e.clientX;
      py = e.clientY;
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => {
    px = -1;
    py = -1;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  resize();
  start();
}

/* ── 2. holographic operator figure ───────────────────────────── */
function initHolo() {
  const c = $("#holoCanvas");
  const stage = c && c.closest(".op-stage");
  if (!c || !stage) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  stage.classList.add("is-holo");

  const FOV = 5.2;
  let W = 0;
  let H = 0;
  let visible = true;
  let running = false;
  let raf = 0;
  let lastT = 0;
  let tPrev = 0;
  let clock = 0;
  let spin = 0.6;
  let yaw = 0;
  let pitch = 0;
  let tyaw = 0;
  let tpitch = 0;
  let swapImg = null;

  /* swap point: set "holo" in assets/models/index.json to a file under assets/ */
  fetch("assets/models/index.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const file = j && typeof j.holo === "string" ? j.holo.trim() : "";
      if (!file) return;
      const img = new Image();
      img.onload = () => {
        swapImg = img;
        if (!running) draw(0);
      };
      img.src = "assets/" + file.replace(/^\/+/, "");
    })
    .catch(() => {});

  /* ---- wireframe model, y up, z toward reader ---- */
  const model = [];
  const add = (pts, kind, w) => model.push({ pts, kind, w: w || 1 });

  function loft(levels, n, kind, w, verts) {
    for (const lv of levels) {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts.push([Math.cos(a) * lv.rx, lv.y, Math.sin(a) * lv.rz + (lv.z || 0)]);
      }
      add(pts, kind, w || 1.2);
    }
    if (verts) {
      for (let k = 0; k < verts; k++) {
        const a = (k / verts) * Math.PI * 2;
        const pts = levels.map((lv) => [
          Math.cos(a) * lv.rx,
          lv.y,
          Math.sin(a) * lv.rz + (lv.z || 0),
        ]);
        add(pts, kind, 0.8);
      }
    }
  }

  function tube(a, b, r0, r1, n, kind, w) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(d[0], d[1], d[2]) || 1e-6;
    d[0] /= len;
    d[1] /= len;
    d[2] /= len;
    const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]];
    const ul = Math.hypot(u[0], u[1], u[2]) || 1;
    u = u.map((v) => v / ul);
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = r0 + (r1 - r0) * t;
      const cx = a[0] + d[0] * len * t;
      const cy = a[1] + d[1] * len * t;
      const cz = a[2] + d[2] * len * t;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const ca = Math.cos(ang) * r;
        const sa = Math.sin(ang) * r;
        pts.push([cx + u[0] * ca + v[0] * sa, cy + u[1] * ca + v[1] * sa, cz + u[2] * ca + v[2] * sa]);
      }
      add(pts, kind, s === 0 || s === steps ? w || 1.5 : 0.75);
    }
    for (let k = 0; k < n; k += Math.max(1, Math.round(n / 4))) {
      const ang = (k / n) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const o = [u[0] * ca + v[0] * sa, u[1] * ca + v[1] * sa, u[2] * ca + v[2] * sa];
      const p0 = [a[0] + o[0] * r0, a[1] + o[1] * r0, a[2] + o[2] * r0];
      const p1 = [b[0] + o[0] * r1, b[1] + o[1] * r1, b[2] + o[2] * r1];
      add([p0, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], p1], kind, 0.75);
    }
  }

  // legs
  for (const s of [-1, 1]) {
    tube([s * 0.15, 0.92, 0], [s * 0.17, 0.52, 0.03], 0.12, 0.085, 10, "body", 1.5);
    tube([s * 0.17, 0.52, 0.03], [s * 0.16, 0.13, 0], 0.085, 0.065, 10, "body", 1.4);
    tube([s * 0.16, 0.13, 0], [s * 0.16, 0.03, 0.1], 0.07, 0.075, 8, "accent", 1.3);
  }
  // pelvis
  loft(
    [
      { y: 0.82, rx: 0.2, rz: 0.13 },
      { y: 0.9, rx: 0.24, rz: 0.15 },
      { y: 0.97, rx: 0.22, rz: 0.14 },
    ],
    18,
    "body",
    1.3,
    8
  );
  // torso
  loft(
    [
      { y: 0.97, rx: 0.22, rz: 0.14 },
      { y: 1.06, rx: 0.23, rz: 0.15 },
      { y: 1.15, rx: 0.28, rz: 0.17 },
      { y: 1.24, rx: 0.34, rz: 0.185 },
      { y: 1.32, rx: 0.39, rz: 0.19 },
      { y: 1.38, rx: 0.3, rz: 0.16 },
    ],
    22,
    "body",
    1.4,
    12
  );
  // chest diamond + core seat
  add(
    [
      [0, 1.28, 0.19],
      [0.12, 1.17, 0.2],
      [0, 1.06, 0.19],
      [-0.12, 1.17, 0.2],
      [0, 1.28, 0.19],
    ],
    "accent",
    1.4
  );
  // shoulders + arms + hands
  for (const s of [-1, 1]) {
    tube([s * 0.36, 1.34, 0], [s * 0.49, 1.28, 0], 0.11, 0.09, 10, "body", 1.5);
    tube([s * 0.49, 1.28, 0], [s * 0.6, 0.99, 0.04], 0.085, 0.07, 10, "body", 1.4);
    tube([s * 0.6, 0.99, 0.04], [s * 0.63, 0.69, 0.14], 0.07, 0.055, 10, "body", 1.3);
    tube([s * 0.63, 0.69, 0.14], [s * 0.63, 0.57, 0.17], 0.055, 0.035, 8, "accent", 1.2);
    for (const f of [-1, 0, 1]) {
      add(
        [
          [s * 0.63 + f * 0.022, 0.57, 0.17],
          [s * 0.63 + f * 0.045, 0.49, 0.2 + Math.abs(f) * 0.01],
        ],
        "inner",
        1
      );
    }
  }
  // neck
  tube([0, 1.37, 0], [0, 1.49, 0], 0.075, 0.07, 8, "body", 1.4);
  // head: stacked latitude rings + longitude arcs
  const HC = [0, 1.66, 0.01];
  const HRX = 0.185;
  const HRY = 0.225;
  const HRZ = 0.2;
  for (const lat of [-58, -30, 0, 30, 58]) {
    const a = (lat * Math.PI) / 180;
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const t = (i / 22) * Math.PI * 2;
      pts.push([HC[0] + Math.cos(t) * HRX * Math.cos(a), HC[1] + Math.sin(a) * HRY, HC[2] + Math.sin(t) * HRZ * Math.cos(a)]);
    }
    add(pts, "body", lat === 0 ? 1.5 : 1.1);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const lat = -Math.PI / 2 + (i / 14) * Math.PI;
      pts.push([HC[0] + Math.cos(a) * HRX * Math.cos(lat), HC[1] + Math.sin(lat) * HRY, HC[2] + Math.sin(a) * HRZ * Math.cos(lat)]);
    }
    add(pts, "inner", 0.85);
  }
  // visor line across the face
  {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = -0.82 + (i / 12) * 1.64;
      const a = Math.asin(t * Math.sin(1.02));
      pts.push([HC[0] + Math.sin(t) * HRX * 0.95, HC[1] + 0.02, HC[2] + Math.cos(a) * HRZ * 0.99]);
    }
    add(pts, "accent", 1.6);
  }
  // orbit rings around the figure
  const ORBITS = [
    { r: 0.84, tx: 0.42, tz: 0.0, kind: "orbit", speed: 0.7, off: 0, sat: "#ffe7ad" },
    { r: 0.74, tx: -0.6, tz: 0.34, kind: "orbit2", speed: 0.55, off: 2.1, sat: "#ff3b52" },
    { r: 0.92, tx: 0.16, tz: -0.42, kind: "orbit", speed: 0.48, off: 4.2, sat: "#f5f0e2" },
  ];
  function orbitPoint(o, a, phase) {
    const x0 = Math.cos(a + phase) * o.r;
    const z0 = Math.sin(a + phase) * o.r;
    const y1 = -z0 * Math.sin(o.tx);
    const z1 = z0 * Math.cos(o.tx);
    const x2 = x0 * Math.cos(o.tz) - y1 * Math.sin(o.tz);
    const y2 = x0 * Math.sin(o.tz) + y1 * Math.cos(o.tz);
    return [x2, y2 + 1.05, z1];
  }
  for (const o of ORBITS) {
    const pts = [];
    for (let i = 0; i <= 72; i++) pts.push(orbitPoint(o, (i / 72) * Math.PI * 2, 0));
    add(pts, o.kind, 1);
  }

  const STYLE = {
    body: { stroke: "rgba(143,176,255,0.95)", glow: "rgba(91,142,255,0.2)", w: 1.25, gw: 4 },
    inner: { stroke: "rgba(143,176,255,0.42)", glow: null, w: 0.8, gw: 0 },
    accent: { stroke: "rgba(255,59,82,0.96)", glow: "rgba(255,59,82,0.24)", w: 1.5, gw: 4.5 },
    orbit: { stroke: "rgba(143,176,255,0.42)", glow: null, w: 1, gw: 0, dash: [3, 5] },
    orbit2: { stroke: "rgba(255,59,82,0.5)", glow: null, w: 1, gw: 0, dash: [2, 4] },
  };

  function resize() {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!running) draw(0);
  }

  function draw(ts) {
    if (!W || !H) return;
    const dt = tPrev && ts ? Math.min(50, ts - tPrev) : 16;
    tPrev = ts;
    if (!REDUCED) {
      clock += dt * 0.001;
      spin += dt * 0.00034;
    }
    yaw += (tyaw - yaw) * (REDUCED ? 1 : 0.08);
    pitch += (tpitch - pitch) * (REDUCED ? 1 : 0.08);

    ctx.clearRect(0, 0, W, H);

    const cx = W / 2;
    const scale = H * 0.4;
    const bob = REDUCED ? 0 : Math.sin(clock * 1.35) * H * 0.012;
    const cy = H * 0.93 + bob;
    const yAngle = (REDUCED ? 0.55 : spin) + yaw;
    const xAngle = pitch;
    const cosY = Math.cos(yAngle);
    const sinY = Math.sin(yAngle);
    const cosX = Math.cos(xAngle);
    const sinX = Math.sin(xAngle);

    // halo behind the figure
    const halo = ctx.createRadialGradient(cx, H * 0.46, 0, cx, H * 0.46, H * 0.46);
    halo.addColorStop(0, "rgba(91,142,255,0.2)");
    halo.addColorStop(0.55, "rgba(39,72,216,0.07)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // pedestal, screen-space ellipses
    const pr = scale;
    ctx.save();
    ctx.translate(cx, H * 0.93);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(143,176,255,0.5)";
    for (const k of [0.72, 0.58, 0.44]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * k, pr * k * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,59,82,0.72)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 0.65, pr * 0.65 * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const project = (p) => {
      const x1 = p[0] * cosY - p[2] * sinY;
      const z1 = p[0] * sinY + p[2] * cosY;
      const y2 = p[1] * cosX - z1 * sinX;
      const z2 = p[1] * sinX + z1 * cosX;
      const d = FOV / (FOV - z2);
      return [cx + x1 * scale * d, cy - y2 * scale * d];
    };

    if (swapImg) {
      // real photo or model swap: fit inside the stage, keep the scan sweep and core
      const ir = swapImg.width / swapImg.height;
      const sr = W / H;
      let dw = W;
      let dh = H;
      if (ir > sr) dh = W / ir;
      else dw = H * ir;
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(swapImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      // wireframe: glow pass then crisp pass
      for (const item of model) {
        const st = STYLE[item.kind] || STYLE.body;
        ctx.beginPath();
        for (let i = 0; i < item.pts.length; i++) {
          const q = project(item.pts[i]);
          if (i === 0) ctx.moveTo(q[0], q[1]);
          else ctx.lineTo(q[0], q[1]);
        }
        if (st.dash) ctx.setLineDash(st.dash);
        if (st.glow) {
          ctx.lineWidth = Math.max(st.gw, item.w * 3);
          ctx.strokeStyle = st.glow;
          ctx.stroke();
        }
        ctx.setLineDash(st.dash || []);
        ctx.lineWidth = item.w * st.w;
        ctx.strokeStyle = st.stroke;
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // orbiting satellites
      for (const o of ORBITS) {
        const p = project(orbitPoint(o, 0, clock * o.speed + o.off));
        ctx.fillStyle = o.sat;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // chest core, pulses red
    {
      const core = project([0, 1.17, 0.2]);
      const pulse = REDUCED ? 0.6 : 0.5 + 0.5 * Math.sin(clock * 2.6);
      const rad = 3 + pulse * 3;
      const cg = ctx.createRadialGradient(core[0], core[1], 0, core[0], core[1], rad * 3.4);
      cg.addColorStop(0, "rgba(255,59,82,0.95)");
      cg.addColorStop(0.35, "rgba(255,59,82,0.4)");
      cg.addColorStop(1, "rgba(255,59,82,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(core[0], core[1], rad * 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd2d7";
      ctx.beginPath();
      ctx.arc(core[0], core[1], 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // scan sweep line, top to bottom
    {
      const t = REDUCED ? 0.42 : (clock * 0.18) % 1;
      const sy = H * (0.08 + t * 0.84);
      const sg = ctx.createLinearGradient(W * 0.08, 0, W * 0.92, 0);
      sg.addColorStop(0, "rgba(143,176,255,0)");
      sg.addColorStop(0.3, "rgba(143,176,255,0.7)");
      sg.addColorStop(0.5, "rgba(255,59,82,0.95)");
      sg.addColorStop(0.7, "rgba(143,176,255,0.7)");
      sg.addColorStop(1, "rgba(143,176,255,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(W * 0.08, sy, W * 0.84, 1.6);
      const trail = ctx.createLinearGradient(0, sy - 34, 0, sy);
      trail.addColorStop(0, "rgba(91,142,255,0)");
      trail.addColorStop(1, "rgba(91,142,255,0.1)");
      ctx.fillStyle = trail;
      ctx.fillRect(W * 0.08, sy - 34, W * 0.84, 34);
    }
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (ts - (frame.t || 0) < 24) return;
    frame.t = ts;
    draw(ts);
  }

  function start() {
    if (REDUCED || running) return;
    if (!visible || document.hidden) return;
    running = true;
    tPrev = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (REDUCED) return;
      const r = stage.getBoundingClientRect();
      const mx = r.left + r.width / 2;
      const my = r.top + r.height / 2;
      tyaw = clamp((e.clientX - mx) / (window.innerWidth * 0.5), -1, 1) * 0.85;
      tpitch = clamp((e.clientY - my) / (window.innerHeight * 0.5), -1, 1) * -0.16;
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => {
    tyaw = 0;
    tpitch = 0;
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
        else stop();
      },
      { rootMargin: "80px 0px" }
    ).observe(stage);
  } else {
    start();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
  window.addEventListener("resize", resize, { passive: true });
  resize();
  start();
}

/* ── 3. scenario strip inside each story ──────────────────────── */
function initStoryStrip() {
  const storyBody = $("#storyBody");
  if (!storyBody) return;

  function decorate() {
    const head = storyBody.querySelector(".story-head");
    if (!head || head.querySelector(".sys-strip")) return;
    const count = ($("#storyCount")?.textContent || "").trim();
    const kickerEl = head.querySelector(".eyebrow");
    let kicker = "";
    if (kickerEl) {
      const num = kickerEl.querySelector(".sec-num");
      kicker = kickerEl.textContent.replace(num ? num.textContent : "", "").replace(/^\s*\d+\s*/, "").split(" · ")[0].trim();
    }
    const strip = document.createElement("div");
    strip.className = "sys-strip";
    const add = (label, value, cls) => {
      const s = document.createElement("span");
      if (cls) s.className = cls;
      if (label) s.append(label + " ");
      const b = document.createElement("b");
      b.textContent = value;
      s.append(b);
      strip.append(s);
    };
    add("RECORD", count || "0");
    if (kicker) add("CLASS", kicker.toUpperCase());
    add("", "SCENARIO FILE · OPEN", "sys-open");
    head.insertBefore(strip, head.firstChild);
  }

  new MutationObserver(decorate).observe(storyBody, { childList: true });
  decorate();
}

/* ── 4. hero parallax with pointer tilt ───────────────────────── */
function initHeroParallax() {
  const hero = $(".hero");
  const art = $(".hero-art");
  if (!hero) return;
  let ticking = false;
  let lastY = -1;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      if (y === lastY) return;
      lastY = y;
      const h = hero.offsetHeight || 1;
      hero.style.setProperty("--hero-p", String(Math.round(clamp(y, 0, h) * 10) / 10));
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (REDUCED || !art) return;

  let tx = 0;
  let ty = 0;
  let cx = 0;
  let cy = 0;
  let raf = 0;
  let inView = true;
  function step() {
    raf = 0;
    cx += (tx - cx) * 0.12;
    cy += (ty - cy) * 0.12;
    art.style.setProperty("--mx", cx.toFixed(3));
    art.style.setProperty("--my", cy.toFixed(3));
    if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) raf = requestAnimationFrame(step);
  }
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!inView) return;
      tx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
      ty = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
      if (!raf) raf = requestAnimationFrame(step);
    },
    { passive: true }
  );
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting;
    }).observe(hero);
  }
}

/* ── 5. robot guide ───────────────────────────────────────────── */
function initGuide() {
  const guide = $("#guide");
  const bot = $("#guideBot");
  const bubble = $("#guideBubble");
  const where = $("#guideWhere");
  const tip = $("#guideTip");
  const dismiss = $("#guideDismiss");
  const toggle = $("#guideToggle");
  const live = $("#guideLive");
  if (!guide || !bot || !bubble) return;

  const TIPS = {
    hero: {
      where: "SC 00 · PROLOGUE",
      tip: "Seventeen builds wait in the Star Stream. Pick a star to open its scenario.",
    },
    work: {
      where: "SC 01 · SELECTED WORK",
      tip: "Pick any star. The window shows the build; open the story for the full build.",
    },
    operator: {
      where: "SC 02 · OPERATOR",
      tip: "Quick facts sit in the panel. The toolkit opens on click.",
    },
    track: {
      where: "SC 03 · TRACK RECORD",
      tip: "Open any row for detail. Eleven roles, four awards.",
    },
    contact: {
      where: "SC 04 · EPILOGUE",
      tip: "Email is fastest. The console answers common questions.",
    },
  };

  const KEY = "dj-guide";
  let off = false;
  try {
    off = sessionStorage.getItem(KEY) === "off";
  } catch (e) {}
  let active = "";
  let bubbleOpen = false;
  let hideTimer = 0;
  let pointTimer = 0;

  // elements the guide must never sit on: headings, buttons, fields, card titles
  const BOT_SEL = "h1,h2,h3,h4,h5,button,input,select,textarea,summary,[role=button],.sw-title,.sw-actions,.role-title,.sys-grid b,.sys-head span,.sys-rows span,.sys-watch span,.star-btn";
  const BUBBLE_SEL = BOT_SEL;
  // fallback for the bubble only: headings, buttons, fields and titles stay protected
  const BUBBLE_MIN = "h1,h2,h3,h4,h5,button,input,select,textarea,summary,[role=button],.sw-title,.role-title";
  const secs = $$("section[data-sec]");
  const isStoryOpen = () => document.documentElement.classList.contains("story-open");

  // the guide glides up from its corner until bot (and open bubble) sit on clear space
  let gy = 0;
  let checkRaf = 0;
  const EDGE_TOP = 72;

  function botBase() {
    const cs = getComputedStyle(guide);
    const right = parseFloat(cs.right) || 14;
    const bottom = parseFloat(cs.bottom) || 14;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const w = bot.offsetWidth || 58;
    const h = bot.offsetHeight || 66;
    return { l: vw - right - w, r: vw - right, b: vh - bottom, t: vh - bottom - h };
  }

  function protectedRects(sel) {
    const out = [];
    const vh = window.innerHeight;
    const list = document.querySelectorAll(sel);
    for (const n of list) {
      if (guide.contains(n)) continue;
      const q = n.getBoundingClientRect();
      if (q.width < 2 || q.height < 2 || q.bottom < 0 || q.top > vh) continue;
      out.push([q.left + 3, q.top + 3, q.right - 3, q.bottom - 3]);
    }
    return out;
  }

  function hits(a, list) {
    for (const q of list) {
      if (q[2] <= a[0] || q[0] >= a[2] || q[3] <= a[1] || q[1] >= a[3]) continue;
      return true;
    }
    return false;
  }

  function place(botRects, bubbleRects, wantBubble) {
    const base = botBase();
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const minTop = EDGE_TOP + (wantBubble ? bh + 8 : 0);
    const PAD = 5;
    for (let off = 0; base.t + off >= minTop; off -= 26) {
      const b = [base.l - PAD, base.t + off - PAD, base.r + PAD, base.b + off + PAD];
      if (hits(b, botRects)) continue;
      if (wantBubble) {
        const br = [base.r - bw - PAD, base.t + off - 8 - bh - PAD, base.r + PAD, base.t + off - 8 + PAD];
        if (hits(br, bubbleRects)) continue;
      }
      return off;
    }
    return null;
  }

  function setGy(v) {
    gy = v;
    guide.style.setProperty("--gy", v + "px");
  }

  function setLabel() {
    if (!toggle) return;
    toggle.textContent = off ? "robot guide · off" : "robot guide · on";
    toggle.setAttribute("aria-pressed", String(!off));
  }

  function closeBubble() {
    bubbleOpen = false;
    bubble.classList.remove("is-on");
    bot.setAttribute("aria-expanded", "false");
    clearTimeout(hideTimer);
    hideTimer = 0;
    scheduleCheck();
  }

  function showTip(id, sticky) {
    if (off || isStoryOpen()) return;
    const t = TIPS[id] || TIPS.hero;
    if (where) where.textContent = t.where;
    if (tip) tip.textContent = t.tip;
    const botRects = protectedRects(BOT_SEL);
    const bubbleRects = protectedRects(BUBBLE_SEL);
    let target = place(botRects, bubbleRects, true);
    if (target === null) target = place(botRects, protectedRects(BUBBLE_MIN), true);
    if (target === null) {
      closeBubble();
      const only = place(botRects, bubbleRects, false);
      if (only !== null) {
        setGy(only);
        guide.classList.remove("is-shy");
      }
      return;
    }
    setGy(target);
    guide.classList.remove("is-shy");
    bubble.classList.add("is-on");
    bubbleOpen = true;
    bot.setAttribute("aria-expanded", "true");
    clearTimeout(hideTimer);
    hideTimer = sticky ? 0 : setTimeout(closeBubble, 8200);
  }

  function check() {
    checkRaf = 0;
    if (off) return;
    if (isStoryOpen()) {
      if (bubbleOpen) closeBubble();
      guide.classList.remove("is-shy");
      return;
    }
    const botRects = protectedRects(BOT_SEL);
    const bubbleRects = protectedRects(BUBBLE_SEL);
    let target = place(botRects, bubbleRects, bubbleOpen);
    if (target === null && bubbleOpen) target = place(botRects, protectedRects(BUBBLE_MIN), true);
    if (target === null && bubbleOpen) {
      closeBubble();
      target = place(botRects, bubbleRects, false);
    }
    if (target === null) {
      guide.classList.add("is-shy");
      return;
    }
    setGy(target);
    guide.classList.remove("is-shy");
  }

  function scheduleCheck() {
    if (checkRaf || off) return;
    checkRaf = requestAnimationFrame(check);
  }

  function activeSection() {
    if (!secs.length) return "hero";
    const mid = window.innerHeight * 0.42;
    let cur = secs[0].dataset.sec;
    for (const s of secs) {
      if (s.getBoundingClientRect().top <= mid) cur = s.dataset.sec;
    }
    return cur;
  }

  function setOff(v, moveFocus) {
    off = v;
    try {
      if (v) sessionStorage.setItem(KEY, "off");
      else sessionStorage.removeItem(KEY);
    } catch (e) {}
    guide.classList.toggle("is-off", v);
    if (v) {
      closeBubble();
      guide.classList.remove("is-shy");
      if (live) live.textContent = "Robot guide hidden. Turn it back on with the Robot guide button in the footer.";
      if (moveFocus) {
        const brand = $(".top .brand");
        if (brand) brand.focus({ preventScroll: true });
      }
    } else {
      if (live) live.textContent = "Robot guide on.";
      scheduleCheck();
      showTip(active || "hero", true);
    }
    setLabel();
  }

  bot.addEventListener("click", () => {
    if (bubbleOpen) closeBubble();
    else showTip(active || "hero", true);
  });

  if (dismiss) dismiss.addEventListener("click", () => setOff(true, true));
  if (toggle) toggle.addEventListener("click", () => setOff(!off, false));

  guide.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && bubbleOpen) {
      closeBubble();
      bot.focus({ preventScroll: true });
    }
  });

  let ticking = false;
  function update() {
    const cur = activeSection();
    if (cur !== active) {
      active = cur;
      if (bubbleOpen) closeBubble();
      if (!off && !isStoryOpen()) {
        guide.classList.add("is-point");
        clearTimeout(pointTimer);
        pointTimer = setTimeout(() => guide.classList.remove("is-point"), 2400);
      }
    }
    scheduleCheck();
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("load", scheduleCheck);
  document.addEventListener("transitionend", scheduleCheck, true);
  new MutationObserver(() => {
    if (isStoryOpen() && bubbleOpen) closeBubble();
    scheduleCheck();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  setLabel();
  guide.classList.toggle("is-off", off);
  active = activeSection();
  scheduleCheck();
}

/* ── boot ─────────────────────────────────────────────────────── */
initBackdrop();
initHolo();
initStoryStrip();
initHeroParallax();
initGuide();
