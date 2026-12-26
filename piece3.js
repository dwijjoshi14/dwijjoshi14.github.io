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

/* ── 2. holographic operator portrait ─────────────────────────── */
function initHolo() {
  const c = $("#holoCanvas");
  const stage = c && c.closest(".op-stage");
  if (!c || !stage) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  let W = 0;
  let H = 0;
  let visible = true;
  let running = false;
  let raf = 0;
  let tPrev = 0;
  let clock = 0;
  let face = null;

  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* drifting light points around the portrait, never over the face */
  const SPECKS = [
    { x: 0.12, y: 0.2, r: 1.5, ph: 0.4, sp: 0.21, tw: 1.8, amp: 0.018, red: false },
    { x: 0.86, y: 0.17, r: 1.8, ph: 2.1, sp: 0.16, tw: 2.2, amp: 0.016, red: true },
    { x: 0.08, y: 0.5, r: 1.2, ph: 4.0, sp: 0.19, tw: 2.6, amp: 0.014, red: false },
    { x: 0.92, y: 0.44, r: 1.4, ph: 1.2, sp: 0.23, tw: 1.9, amp: 0.012, red: false },
    { x: 0.16, y: 0.78, r: 1.7, ph: 3.1, sp: 0.17, tw: 2.4, amp: 0.02, red: false },
    { x: 0.84, y: 0.76, r: 1.5, ph: 5.2, sp: 0.2, tw: 2.0, amp: 0.018, red: true },
    { x: 0.42, y: 0.08, r: 1.1, ph: 0.9, sp: 0.24, tw: 2.8, amp: 0.015, red: false },
    { x: 0.63, y: 0.07, r: 1.3, ph: 3.8, sp: 0.18, tw: 2.1, amp: 0.016, red: false },
    { x: 0.26, y: 0.9, r: 1.2, ph: 2.7, sp: 0.22, tw: 2.5, amp: 0.014, red: false },
    { x: 0.74, y: 0.9, r: 1.3, ph: 1.6, sp: 0.15, tw: 2.3, amp: 0.015, red: false },
    { x: 0.3, y: 0.34, r: 1.0, ph: 5.9, sp: 0.27, tw: 3.0, amp: 0.01, red: false },
    { x: 0.7, y: 0.57, r: 1.0, ph: 2.3, sp: 0.25, tw: 2.9, amp: 0.012, red: true },
  ];

  function makeLayer(iw, ih) {
    const cv = document.createElement("canvas");
    cv.width = iw;
    cv.height = ih;
    const cx = cv.getContext("2d");
    const img = cx.createImageData(iw, ih);
    return { cv, cx, img, d: img.data };
  }

  function blurLayer(source, px) {
    const cv = document.createElement("canvas");
    cv.width = source.width;
    cv.height = source.height;
    const cx = cv.getContext("2d");
    if (!cx) return source;
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = "high";
    if ("filter" in cx) cx.filter = "blur(" + px + "px)";
    cx.drawImage(source, 0, 0);
    return cv;
  }

  function buildFace(img) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return null;

    const src = document.createElement("canvas");
    src.width = iw;
    src.height = ih;
    const sctx = src.getContext("2d", { willReadFrequently: true });
    if (!sctx) return null;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(img, 0, 0, iw, ih);

    let srcData;
    try {
      srcData = sctx.getImageData(0, 0, iw, ih).data;
    } catch (e) {
      return null;
    }

    const n = iw * ih;
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = i * 4;
      const a = srcData[k + 3] / 255;
      lum[i] = a > 0.01
        ? (0.2126 * srcData[k] + 0.7152 * srcData[k + 1] + 0.0722 * srcData[k + 2]) / 255
        : 0;
    }

    const base = makeLayer(iw, ih);
    const edge = makeLayer(iw, ih);
    const red = makeLayer(iw, ih);

    for (let y = 0; y < ih; y++) {
      for (let x = 0; x < iw; x++) {
        const i = y * iw + x;
        const k = i * 4;
        const srcA = srcData[k + 3] / 255;
        if (srcA <= 0.004) continue;

        /* soft oval edge plus a thin feather hide the rectangular photo edge */
        const nx = (x + 0.5) / iw;
        const ny = (y + 0.5) / ih;
        const dx = (nx - 0.5) / 0.54;
        const dy = (ny - 0.48) / 0.58;
        const oval = 1 - smooth(0.84, 1.02, Math.hypot(dx, dy));
        const bx = smooth(0, 0.018, nx) * smooth(0, 0.018, 1 - nx);
        const by = smooth(0, 0.014, ny) * smooth(0, 0.022, 1 - ny);
        const mask = srcA * oval * bx * by;
        if (mask <= 0.004) continue;

        const note = lum[i];
        const v = Math.pow(clamp((note - 0.06) / 0.78, 0, 1), 1.25);

        /* Sobel edges pick out hair curls, glasses, mustache and chin detail */
        let gx = 0;
        let gy = 0;
        if (x > 0 && x < iw - 1 && y > 0 && y < ih - 1) {
          gx = (
            lum[(y - 1) * iw + x + 1] + 2 * lum[y * iw + x + 1] + lum[(y + 1) * iw + x + 1]
          ) - (
            lum[(y - 1) * iw + x - 1] + 2 * lum[y * iw + x - 1] + lum[(y + 1) * iw + x - 1]
          );
          gy = (
            lum[(y + 1) * iw + x - 1] + 2 * lum[(y + 1) * iw + x] + lum[(y + 1) * iw + x + 1]
          ) - (
            lum[(y - 1) * iw + x - 1] + 2 * lum[(y - 1) * iw + x] + lum[(y - 1) * iw + x + 1]
          );
        }
        const edgeAmt = clamp((Math.sqrt(gx * gx + gy * gy) - 0.095) * 2.45, 0, 1);
        const e = Math.pow(edgeAmt, 1.65);

        /* base light map: deep navy through electric blue to icy cyan */
        const kk = v;
        base.d[k] = 5 + 72 * kk;
        base.d[k + 1] = 20 + 156 * kk;
        base.d[k + 2] = 68 + 186 * kk;
        base.d[k + 3] = 255 * mask * (0.1 + 0.56 * kk);

        /* sparse blue and cyan line map */
        edge.d[k] = 34 + 85 * e;
        edge.d[k + 1] = 140 + 95 * e;
        edge.d[k + 2] = 255;
        edge.d[k + 3] = 255 * mask * (e * 0.88 + 0.012 * kk);

        /* red rim on one side */
        const side = smooth(0.6, 0.98, nx);
        const rim = side * (0.12 + 0.88 * e);
        red.d[k] = 255;
        red.d[k + 1] = 44 + 38 * e;
        red.d[k + 2] = 68 + 20 * e;
        red.d[k + 3] = 255 * mask * clamp(rim * 0.9, 0, 1);
      }
    }

    for (const layer of [base, edge, red]) layer.cx.putImageData(layer.img, 0, 0);

    return {
      base: base.cv,
      edgeGlow: blurLayer(edge.cv, 4.5),
      edgeSoft: blurLayer(edge.cv, 1.1),
      redGlow: blurLayer(red.cv, 4),
      redSoft: blurLayer(red.cv, 1.2),
      iw,
      ih,
    };
  }

  function failFace() {
    face = null;
    stage.classList.remove("is-holo");
    if (W && H) ctx.clearRect(0, 0, W, H);
  }

  function loadPortrait() {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const built = buildFace(img);
      if (!built) {
        failFace();
        return;
      }
      face = built;
      stage.classList.add("is-holo");
      if (!running) draw(0);
    };
    img.onerror = failFace;

    fetch("assets/models/index.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const file = j && typeof j.holo === "string" ? j.holo.trim() : "";
        img.src = "assets/" + (file || "models/holo-face.webp").replace(/^\/+/, "");
      })
      .catch(() => {
        img.src = "assets/models/holo-face.webp";
      });
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (!running) draw(0);
  }

  function draw(ts) {
    if (!W || !H) return;
    const dt = tPrev && ts ? Math.min(50, ts - tPrev) : 16;
    tPrev = ts;
    if (!REDUCED) clock += dt * 0.001;

    ctx.clearRect(0, 0, W, H);
    if (!face) return;

    const t = REDUCED ? 0 : clock;
    const cx = W / 2;
    const bob = REDUCED ? 0 : Math.sin(t * 0.82) * H * 0.008;
    const breathe = REDUCED ? 1 : 0.95 + 0.05 * Math.sin(t * 1.45);
    const flicker = REDUCED
      ? 1
      : 0.955 + 0.03 * Math.sin(t * 19.7) + 0.015 * Math.sin(t * 31.3);

    /* whole photo fits inside the stage: no hair or chin crop, no tilt */
    const scale = Math.min((W * 0.96) / face.iw, (H * 0.94) / face.ih);
    const dw = face.iw * scale;
    const dh = face.ih * scale;
    const left = (W - dw) / 2;
    const top = (H - dh) / 2 + bob;

    /* soft halo behind the portrait */
    const halo = ctx.createRadialGradient(cx, H * 0.43, 0, cx, H * 0.43, Math.max(W, H) * 0.56);
    halo.addColorStop(0, "rgba(88,150,255," + (0.2 * breathe).toFixed(3) + ")");
    halo.addColorStop(0.45, "rgba(42,88,230," + (0.08 * breathe).toFixed(3) + ")");
    halo.addColorStop(0.8, "rgba(20,34,92,0.04)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    const rg = ctx.createRadialGradient(
      cx, top + dh * 0.9, 0,
      cx, top + dh * 0.9, W * 0.32
    );
    rg.addColorStop(0, "rgba(255,45,72," + (0.14 * breathe).toFixed(3) + ")");
    rg.addColorStop(1, "rgba(255,45,72,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = breathe * flicker;
    ctx.drawImage(face.base, left, top, dw, dh);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = 0.28 * breathe * flicker;
    ctx.drawImage(face.edgeGlow, left, top, dw, dh);
    ctx.globalAlpha = 0.6 * flicker;
    ctx.drawImage(face.edgeSoft, left, top, dw, dh);
    ctx.globalAlpha = 0.42 * breathe * flicker;
    ctx.drawImage(face.redGlow, left, top, dw, dh);
    ctx.globalAlpha = 0.58 * flicker;
    ctx.drawImage(face.redSoft, left, top, dw, dh);
    ctx.restore();

    /* drifting light specks */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of SPECKS) {
      const sx = p.x * W + (REDUCED ? 0 : Math.sin(t * p.sp + p.ph) * W * p.amp);
      const sy = p.y * H + (REDUCED ? 0 : Math.cos(t * p.sp * 0.77 + p.ph * 1.7) * H * p.amp * 0.8);
      const tw = REDUCED ? 0.6 : 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * p.tw + p.ph * 3), 2);
      const rad = p.r * (0.85 + 0.3 * tw);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad * 4.5);
      if (p.red) {
        g.addColorStop(0, "rgba(255,110,125," + (0.9 * tw).toFixed(3) + ")");
        g.addColorStop(0.3, "rgba(255,59,82," + (0.4 * tw).toFixed(3) + ")");
        g.addColorStop(1, "rgba(255,59,82,0)");
      } else {
        g.addColorStop(0, "rgba(200,235,255," + (0.85 * tw).toFixed(3) + ")");
        g.addColorStop(0.3, "rgba(120,180,255," + (0.35 * tw).toFixed(3) + ")");
        g.addColorStop(1, "rgba(91,142,255,0)");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, rad * 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.red ? "rgba(255,190,200,0.85)" : "rgba(210,240,255,0.85)";
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, p.r * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    /* pulsing red core point near the chest, below the chin */
    {
      const coreT = REDUCED ? 0.55 : 0.5 + 0.5 * Math.sin(t * 2.5);
      const coreX = cx;
      const coreY = top + dh * 0.92;
      const rad = Math.min(W, H) * (0.014 + 0.012 * coreT);
      const cg = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, rad * 6.5);
      cg.addColorStop(0, "rgba(255,225,228,0.95)");
      cg.addColorStop(0.12, "rgba(255,90,108,0.95)");
      cg.addColorStop(0.35, "rgba(255,59,82,0.45)");
      cg.addColorStop(1, "rgba(255,59,82,0)");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(coreX, coreY, rad * 6.5, 0, Math.PI * 2);
      ctx.fill();
      const fg = ctx.createLinearGradient(coreX - W * 0.18, coreY, coreX + W * 0.18, coreY);
      fg.addColorStop(0, "rgba(255,59,82,0)");
      fg.addColorStop(0.5, "rgba(255,90,108,0.35)");
      fg.addColorStop(1, "rgba(255,59,82,0)");
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(coreX - W * 0.18, coreY);
      ctx.lineTo(coreX + W * 0.18, coreY);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,235,238,0.95)";
      ctx.beginPath();
      ctx.arc(coreX, coreY, Math.max(1.4, rad * 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* scan sweep line, top to bottom */
    {
      const sweep = REDUCED ? 0.42 : (t * 0.16) % 1;
      const sy = H * (0.06 + sweep * 0.88);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const trail = ctx.createLinearGradient(0, sy - H * 0.12, 0, sy);
      trail.addColorStop(0, "rgba(91,142,255,0)");
      trail.addColorStop(1, "rgba(91,142,255," + (0.09 * flicker).toFixed(3) + ")");
      ctx.fillStyle = trail;
      ctx.fillRect(W * 0.08, sy - H * 0.12, W * 0.84, H * 0.12);
      const sg = ctx.createLinearGradient(W * 0.06, 0, W * 0.94, 0);
      sg.addColorStop(0, "rgba(143,176,255,0)");
      sg.addColorStop(0.28, "rgba(120,180,255,0.62)");
      sg.addColorStop(0.5, "rgba(255,59,82,0.95)");
      sg.addColorStop(0.72, "rgba(120,180,255,0.62)");
      sg.addColorStop(1, "rgba(143,176,255,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(W * 0.06, sy, W * 0.88, 1.5);
      ctx.restore();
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
  loadPortrait();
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
