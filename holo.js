/* ==================================================================
   Hero hologram — a parametric wireframe portrait of Dwij Joshi.
   Canvas 2D only: sculpted head lattice, flowing hair strands, wire
   glasses, shoulders and a projector disc. No image is drawn.
   ================================================================== */

export function initHolo() {
  const c = document.querySelector("#holoCanvas");
  const stage = c && c.closest(".op-stage");
  if (!c || !stage) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LOW = window.matchMedia("(max-width: 720px)").matches;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const gauss = (v, center, width) => Math.exp(-Math.pow((v - center) / width, 2));
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* ── stage fit ───────────────────────────────────────────────── */
  const YTOP = 1.235;
  const YBOT = -1.7;
  const MODEL_H = YTOP - YBOT;
  const MODEL_W = 2.16;
  const YDISC = -1.38;
  const RDISC = 0.98;
  const TDISC = 0.2;
  const THICK = 0.06;

  let W = 0;
  let H = 0;
  let dpr = 1;
  let scale = 1;
  let topPx = 0;
  let cx = 0;
  let visible = true;
  let running = false;
  let raf = 0;
  let tPrev = 0;
  let clock = 0;
  let cosY = 1;
  let sinY = 0;
  let bobPx = 0;

  const layerCv = document.createElement("canvas");
  const lctx = layerCv.getContext("2d");

  /* ── head shape from Dwij's reference proportions ─────────────── */
  /* Each row: y, half-width, front depth, back depth, z centre. */
  const HEAD_PROFILE = [
    [1.0, 0.055, 0.07, 0.07, -0.01],
    [0.95, 0.26, 0.29, 0.31, -0.02],
    [0.86, 0.44, 0.49, 0.52, -0.025],
    [0.74, 0.57, 0.62, 0.64, -0.02],
    [0.58, 0.635, 0.705, 0.7, -0.01],
    [0.4, 0.66, 0.745, 0.72, 0.0],
    [0.25, 0.662, 0.755, 0.73, 0.0],
    [0.15, 0.642, 0.735, 0.735, 0.0],
    [0.02, 0.622, 0.71, 0.74, 0.006],
    [-0.14, 0.585, 0.66, 0.735, 0.016],
    [-0.3, 0.55, 0.6, 0.7, 0.03],
    [-0.45, 0.5, 0.53, 0.65, 0.042],
    [-0.58, 0.44, 0.47, 0.57, 0.055],
    [-0.68, 0.37, 0.405, 0.48, 0.065],
    [-0.75, 0.3, 0.32, 0.38, 0.07],
    [-0.79, 0.215, 0.23, 0.26, 0.072],
    [-0.805, 0.115, 0.12, 0.14, 0.072],
  ];

  /* Hair shell sits well outside the skull for volume. */
  const HAIR_PROFILE = [
    [1.19, 0.2, 0.2, 0.22, -0.04],
    [1.15, 0.42, 0.42, 0.44, -0.04],
    [1.09, 0.56, 0.57, 0.59, -0.035],
    [1.0, 0.64, 0.65, 0.67, -0.03],
    [0.86, 0.69, 0.71, 0.73, -0.02],
    [0.68, 0.71, 0.74, 0.75, -0.01],
    [0.46, 0.71, 0.75, 0.75, 0.0],
    [0.24, 0.69, 0.74, 0.75, 0.0],
    [0.04, 0.65, 0.72, 0.75, 0.008],
    [-0.12, 0.59, 0.67, 0.73, 0.018],
    [-0.24, 0.53, 0.61, 0.7, 0.03],
  ];

  const BUST_PROFILE = [
    [-0.66, 0.235, 0.21, 0.22, -0.07],
    [-0.78, 0.228, 0.215, 0.225, -0.07],
    [-0.9, 0.238, 0.215, 0.225, -0.06],
    [-0.98, 0.27, 0.22, 0.23, -0.055],
    [-1.02, 0.48, 0.24, 0.25, -0.05],
    [-1.06, 0.75, 0.27, 0.27, -0.045],
    [-1.1, 0.9, 0.29, 0.29, -0.035],
    [-1.15, 0.95, 0.29, 0.285, -0.03],
    [-1.2, 0.9, 0.265, 0.255, -0.025],
  ];

  function sampleProfile(tbl, y) {
    if (y >= tbl[0][0]) return { w: tbl[0][1], df: tbl[0][2], db: tbl[0][3], zc: tbl[0][4] };
    const last = tbl[tbl.length - 1];
    if (y <= last[0]) return { w: last[1], df: last[2], db: last[3], zc: last[4] };
    for (let i = 0; i < tbl.length - 1; i++) {
      const a = tbl[i];
      const b = tbl[i + 1];
      if (y <= a[0] && y >= b[0]) {
        const t = (a[0] - y) / (a[0] - b[0]);
        return {
          w: a[1] + (b[1] - a[1]) * t,
          df: a[2] + (b[2] - a[2]) * t,
          db: a[3] + (b[3] - a[3]) * t,
          zc: a[4] + (b[4] - a[4]) * t,
        };
      }
    }
    return { w: last[1], df: last[2], db: last[3], zc: last[4] };
  }

  /* Facial planes: brow ridge, sockets, nose, lips, cheeks, chin. */
  function sculpt(x, y) {
    const ax = Math.abs(x);
    let dz = 0;
    dz += 0.028 * gauss(y, 0.3, 0.052) * gauss(ax, 0.24, 0.25);
    dz -= 0.044 * gauss(ax, 0.245, 0.135) * gauss(y, 0.16, 0.072);
    dz += 0.036 * gauss(x, 0, 0.055) * smooth(-0.14, 0.25, y);
    dz += 0.038 * gauss(x, 0, 0.06) * gauss(y, 0.03, 0.14);
    dz += 0.14 * gauss(x, 0, 0.098) * gauss(y, -0.07, 0.07);
    dz += 0.045 * gauss(ax, 0.082, 0.06) * gauss(y, -0.098, 0.048);
    dz += 0.02 * gauss(ax, 0.34, 0.18) * gauss(y, -0.02, 0.16);
    dz += 0.046 * gauss(x, 0, 0.19) * gauss(y, -0.33, 0.09);
    dz += 0.018 * gauss(x, 0, 0.14) * gauss(y, -0.3, 0.03);
    dz += 0.056 * gauss(x, 0, 0.16) * gauss(y, -0.62, 0.085);
    dz -= 0.012 * gauss(x, 0, 0.03) * gauss(y, -0.22, 0.06);
    dz += 0.012 * gauss(ax, 0.4, 0.12) * gauss(y, -0.42, 0.14);
    return dz;
  }

  function faceSurfaceZ(x, y) {
    const m = sampleProfile(HEAD_PROFILE, y);
    const w = Math.max(m.w, 0.1);
    const k = clamp(1 - (x * x) / (w * w), 0, 1);
    const root = Math.sqrt(k);
    return m.zc + m.df * root + sculpt(x, y) * smooth(0, 0.4, root);
  }

  const HALF_W = 0.66;

  /* ── mesh grid builders ──────────────────────────────────────── */
  function buildGrid(rows, cols, pointFn) {
    const verts = [];
    const edges = [];
    for (let r = 0; r < rows.length; r++) {
      for (let i = 0; i < cols; i++) {
        const th = (i / cols) * Math.PI * 2;
        const v = pointFn(rows[r], th);
        v.nx = Math.sin(th);
        v.nz = Math.cos(th);
        verts.push(v);
      }
    }
    for (let r = 0; r < rows.length; r++) {
      for (let i = 0; i < cols; i++) {
        const a = r * cols + i;
        edges.push([a, r * cols + ((i + 1) % cols), 0]);
        if (r < rows.length - 1) edges.push([a, (r + 1) * cols + i, 1]);
      }
    }
    return { verts, edges };
  }

  const HEAD_ROWS = LOW
    ? [0.998, 0.94, 0.84, 0.7, 0.56, 0.42, 0.32, 0.26, 0.2, 0.14, 0.07, 0, -0.08, -0.17, -0.27, -0.34, -0.42, -0.5, -0.6, -0.68, -0.75, -0.805]
    : [0.998, 0.96, 0.9, 0.82, 0.72, 0.61, 0.5, 0.41, 0.34, 0.295, 0.255, 0.22, 0.185, 0.15, 0.11, 0.065, 0.02, -0.03, -0.085, -0.15, -0.22, -0.29, -0.34, -0.39, -0.45, -0.52, -0.6, -0.68, -0.75, -0.805];
  const HEAD_COLS = LOW ? 24 : 32;
  const HEAD = buildGrid(HEAD_ROWS, HEAD_COLS, (y, th) => {
    const m = sampleProfile(HEAD_PROFILE, y);
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const x = m.w * st;
    const z = m.zc + (ct >= 0 ? m.df : m.db) * ct + (ct > 0 ? sculpt(x, y) * smooth(0, 0.45, ct) : 0);
    return { x, y, z };
  });

  const BUST_ROWS = LOW ? [-0.66, -0.8, -0.94, -1.0, -1.05, -1.1, -1.16, -1.2] : [-0.66, -0.73, -0.8, -0.87, -0.94, -0.99, -1.03, -1.07, -1.11, -1.16, -1.2];
  const BUST_COLS = LOW ? 20 : 26;
  const BUST = buildGrid(BUST_ROWS, BUST_COLS, (y, th) => {
    const m = sampleProfile(BUST_PROFILE, y);
    const ct = Math.cos(th);
    const st = Math.sin(th);
    return { x: m.w * st, y, z: m.zc + (ct >= 0 ? m.df : m.db) * ct };
  });

  /* ── face detail curves ──────────────────────────────────────── */
  const FEATURES = [];
  const GLINTS = [];
  function fp(x, y, off) {
    const m = sampleProfile(HEAD_PROFILE, y);
    const lim = Math.max(0.04, m.w * 0.985);
    const xx = clamp(x, -lim, lim);
    return { x: xx, y, z: faceSurfaceZ(xx, y) + (off || 0.014) };
  }
  function addPoly(pts, opts) {
    FEATURES.push({
      pts,
      group: opts.group || "feat",
      pal: opts.pal || null,
      alpha: opts.alpha == null ? 0.65 : opts.alpha,
    });
  }
  function ellipseFace(ecx, ecy, rx, ry, a0, a1, n, off) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push(fp(ecx + Math.cos(a) * rx, ecy + Math.sin(a) * ry, off));
    }
    return pts;
  }
  function curveFace(x0, y0, x1, y1, n, off, fn) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + (fn ? fn(t, x) : 0);
      pts.push(fp(x, y, off));
    }
    return pts;
  }

  function buildFeatures() {
    const TAU = Math.PI * 2;

    for (const side of [-1, 1]) {
      /* brows: firm, slightly arched, two strands */
      for (let line = 0; line < 2; line++) {
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const x = side * (0.065 + 0.375 * t);
          const y = 0.286 + 0.024 * Math.sin(Math.PI * Math.pow(t, 0.82)) - 0.02 * t - line * 0.022;
          pts.push(fp(x, y, 0.018));
        }
        addPoly(pts, { group: line ? "feat" : "bold", alpha: line ? 0.52 : 0.88 });
      }

      /* eye sockets: two rings each, then the lid line and iris */
      const ex = side * 0.245;
      const ey = 0.165;
      addPoly(ellipseFace(ex, ey, 0.158, 0.096, 0, TAU, 26, 0.012), { alpha: 0.16 });
      addPoly(ellipseFace(ex, ey, 0.126, 0.075, 0, TAU, 22, 0.013), { alpha: 0.24 });
      const up = [];
      const lo = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const x = ex - 0.106 + 0.212 * t;
        const arch = Math.sin(Math.PI * t);
        const tilt = -0.007 * (t - 0.5) * side;
        up.push(fp(x, ey + 0.027 * arch + tilt, 0.016));
        lo.push(fp(x, ey - 0.021 * arch + tilt, 0.016));
      }
      addPoly(up, { group: "bold", alpha: 0.82 });
      addPoly(lo, { group: "feat", alpha: 0.7 });
      addPoly(ellipseFace(ex, ey - 0.002, 0.034, 0.036, 0, TAU, 16, 0.017), { alpha: 0.56 });
      addPoly(ellipseFace(ex, ey - 0.002, 0.012, 0.013, 0, TAU, 12, 0.018), { alpha: 0.64 });

      /* nose side walls and wings */
      const bridge = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        bridge.push(fp(side * (0.036 + 0.006 * (1 - t)), 0.255 - 0.285 * t, 0.017));
      }
      addPoly(bridge, { alpha: 0.52 });
      const wing = [
        fp(side * 0.132, -0.108, 0.016),
        fp(side * 0.122, -0.065, 0.018),
        fp(side * 0.092, -0.025, 0.018),
        fp(side * 0.072, 0.045, 0.016),
      ];
      addPoly(wing, { group: "bold", alpha: 0.68 });
      const nostril = [];
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * (0.1 + 0.8 * (i / 8));
        nostril.push(fp(side * 0.066 + Math.cos(a) * 0.03, -0.112 + Math.sin(a) * 0.017, 0.017));
      }
      addPoly(nostril, { alpha: 0.46 });

      /* jaw, cheekbone and under-eye contours */
      const jaw = [
        [0.6, 0.06],
        [0.61, -0.05],
        [0.565, -0.22],
        [0.5, -0.38],
        [0.4, -0.54],
        [0.27, -0.67],
        [0.12, -0.76],
      ].map(([x, y]) => fp(side * x, y, 0.013));
      addPoly(jaw, { alpha: 0.42 });
      const cheek = [
        [0.2, -0.06],
        [0.34, -0.015],
        [0.48, 0.015],
        [0.58, 0.065],
      ].map(([x, y]) => fp(side * x, y, 0.014));
      addPoly(cheek, { alpha: 0.28 });
      const under = [
        [0.14, 0.078],
        [0.24, 0.06],
        [0.35, 0.074],
        [0.43, 0.1],
      ].map(([x, y]) => fp(side * x, y, 0.014));
      addPoly(under, { alpha: 0.24 });

      /* philtrum */
      addPoly(curveFace(side * 0.022, -0.15, side * 0.022, -0.272, 5, 0.015), { alpha: 0.28 });

      /* ears, built on the side of the head in 3D */
      const outer = [];
      const middle = [];
      const inner = [];
      for (let i = 0; i <= 20; i++) {
        const a = (TAU * i) / 20;
        outer.push({
          x: side * (0.662 + 0.035 * Math.sin(a)),
          y: 0.145 + 0.118 * Math.sin(a),
          z: -0.015 + 0.078 * Math.cos(a),
        });
        middle.push({
          x: side * (0.676 + 0.024 * Math.sin(a)),
          y: 0.145 + 0.086 * Math.sin(a),
          z: -0.008 + 0.052 * Math.cos(a),
        });
        inner.push({
          x: side * (0.69 + 0.012 * Math.sin(a)),
          y: 0.14 + 0.048 * Math.sin(a),
          z: 0.0 + 0.03 * Math.cos(a),
        });
      }
      addPoly(outer, { alpha: 0.5 });
      addPoly(middle, { alpha: 0.3 });
      addPoly(inner, { alpha: 0.4 });
    }

    /* nose tip: one clear wing-to-wing contour and a centre bridge line */
    addPoly(
      (() => {
        const pts = [];
        for (let i = 0; i <= 20; i++) {
          const a = Math.PI * (1.04 + 0.92 * (i / 20));
          pts.push(fp(Math.cos(a) * 0.098, -0.08 + Math.sin(a) * 0.048, 0.02));
        }
        return pts;
      })(),
      { group: "feat", alpha: 0.68 }
    );
    addPoly(
      (() => {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          pts.push(fp(0, 0.24 - 0.18 * t, 0.022));
        }
        return pts;
      })(),
      { group: "feat", alpha: 0.36 }
    );

    /* mouth: upper lip, centre line, lower lip and chin crease */
    const upper = [];
    const mid = [];
    const lower = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = -0.178 + 0.356 * t;
      const s = Math.sin(Math.PI * t);
      const bow = 0.009 * Math.exp(-Math.pow(x / 0.044, 2));
      upper.push(fp(x, -0.322 + 0.032 * s - bow, 0.019));
      mid.push(fp(x, -0.34 + 0.01 * s, 0.02));
      lower.push(fp(x, -0.362 - 0.03 * s, 0.019));
    }
    addPoly(upper, { group: "feat", pal: "lips", alpha: 0.8 });
    addPoly(mid, { group: "bold", pal: "lips", alpha: 0.84 });
    addPoly(lower, { group: "feat", pal: "lips", alpha: 0.78 });
    const lipTop = [];
    const lipInner = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const x = -0.15 + 0.3 * t;
      const s = Math.sin(Math.PI * t);
      lipTop.push(fp(x, -0.309 + 0.02 * s, 0.017));
      lipInner.push(fp(x, -0.378 - 0.006 * s, 0.017));
    }
    addPoly(lipTop, { group: "feat", alpha: 0.24 });
    addPoly(lipInner, { group: "feat", alpha: 0.36 });
    addPoly(curveFace(-0.09, -0.46, 0.09, -0.46, 10, 0.013, (t) => -0.015 * Math.sin(Math.PI * t)), { alpha: 0.36 });

    /* glasses: two thin rounded rectangles, bridge, temples, glints */
    const lens = (lcx, lcy, hw, hh, r) => {
      const pts = [];
      const corners = [
        [lcx + hw - r, lcy + hh - r, 0, Math.PI / 2],
        [lcx - hw + r, lcy + hh - r, Math.PI / 2, Math.PI],
        [lcx - hw + r, lcy - hh + r, Math.PI, Math.PI * 1.5],
        [lcx + hw - r, lcy - hh + r, Math.PI * 1.5, Math.PI * 2],
      ];
      for (const [ox, oy, a0, a1] of corners) {
        for (let k = 0; k <= 4; k++) {
          const a = a0 + ((a1 - a0) * k) / 4;
          pts.push(fp(ox + r * Math.cos(a), oy + r * Math.sin(a), 0.105));
        }
      }
      return pts;
    };
    for (const side of [-1, 1]) {
      const lcx = side * 0.252;
      const lcy = 0.17;
      addPoly(lens(lcx, lcy, 0.174, 0.088, 0.026), { group: "glass", pal: "warm", alpha: 0.95 });
      /* subtle lens glint */
      addPoly(
        [
          fp(lcx - 0.105, lcy + 0.05, 0.11),
          fp(lcx - 0.045, lcy + 0.018, 0.11),
        ],
        { group: "glass", pal: "warm", alpha: 0.3 }
      );
      GLINTS.push(fp(lcx + side * 0.174, lcy + 0.088, 0.112));
      GLINTS.push(fp(lcx + side * 0.174, lcy - 0.088, 0.112));
      GLINTS.push(fp(lcx - side * 0.174, lcy + 0.088, 0.112));
      GLINTS.push(fp(lcx - side * 0.174, lcy - 0.088, 0.112));

      /* temple arm */
      const temple = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const x = side * (0.426 + 0.19 * t);
        const y = 0.235 - 0.05 * t;
        const z = (i === 0 ? fp(x, y, 0.095).z : 0.66 - 0.72 * t);
        temple.push({ x, y, z });
      }
      addPoly(temple, { group: "glass", pal: "warm", alpha: 0.66 });
    }
    addPoly(
      (() => {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const x = -0.078 + 0.156 * t;
          const y = 0.226 + 0.018 * Math.sin(Math.PI * t);
          pts.push(fp(x, y, 0.112));
        }
        return pts;
      })(),
      { group: "glass", pal: "warm", alpha: 0.95 }
    );
    /* nose pads */
    for (const side of [-1, 1]) {
      addPoly(
        curveFace(side * 0.088, 0.2, side * 0.078, 0.15, 4, 0.07, (t) => -0.004 * Math.sin(Math.PI * t)),
        { group: "feat", pal: "warm", alpha: 0.3 }
      );
    }
  }
  buildFeatures();

  /* ── hair: flowing strands with wave and curl ────────────────── */
  const HAIR = [];
  function hairShell(az, y, lift) {
    const m = sampleProfile(HAIR_PROFILE, clamp(y, -0.24, 1.19));
    const ct = Math.cos(az);
    const st = Math.sin(az);
    return { x: m.w * st * lift, y, z: m.zc + (ct >= 0 ? m.df : m.db) * ct * lift };
  }
  function buildHair() {
    const rnd = rng(23);
    const TAU = Math.PI * 2;

    /* Locks fan out from a soft part near the crown. Each lock has
       parallel strands so it reads as a thick wavy ribbon of light. */
    const perSide = LOW ? 6 : 10;
    const strands = LOW ? 2 : 3;
    for (const side of [-1, 1]) {
      for (let k = 0; k < perSide; k++) {
        const u = (k + rnd() * 0.35) / perSide;
        const aEnd = side * (0.22 + u * 2.6);
        const absE = Math.abs(aEnd);
        const minY = 0.46 - 0.36 * smooth(0.35, 1.3, absE) - 0.06 * smooth(1.3, 2.5, absE) + (rnd() - 0.5) * 0.06;
        const azStart = side * (0.22 + absE * 0.1) + (rnd() - 0.5) * 0.35;
        const yStart = 1.155 - 0.06 * Math.min(1, absE / 2.6) - rnd() * 0.03;
        const ph = rnd() * TAU;
        const ph2 = rnd() * TAU;
        const swell = 0.06 + rnd() * 0.07;
        const n = LOW ? 9 : 15;
        for (let c = 0; c < strands; c++) {
          const off = c - (strands - 1) / 2;
          const pts = [];
          for (let j = 0; j <= n; j++) {
            const s = j / n;
            const waveAz = 0.3 * Math.sin(s * 5.8 + ph + c * 0.5) + 0.13 * Math.sin(s * 10.4 + ph2 + c * 0.3);
            const az = azStart + (aEnd - azStart) * Math.pow(s, 0.9) + waveAz * s + off * 0.07 * (0.35 + 0.65 * s);
            const y = Math.min(1.18, yStart - (yStart - minY) * Math.pow(s, 0.98) + 0.065 * Math.sin(s * 6.8 + ph2 + c * 0.55) * s);
            const lift = 1.04 + swell * Math.sin(Math.PI * s) + 0.06 * Math.sin(s * 5.2 + ph + c * 0.4) + 0.035 * Math.cos(s * 9.1 + ph2) + off * 0.014;
            const p = hairShell(az, y, lift);
            p.s = s;
            pts.push(p);
          }
          HAIR.push({ pts, ph, hi: c === Math.floor(strands / 2) && k % 2 === 0 });
        }
      }
    }

    /* crown waves that arc across the top instead of meeting at one point */
    const crownCount = LOW ? 5 : 10;
    for (let k = 0; k < crownCount; k++) {
      const side = k % 2 ? 1 : -1;
      const idx = Math.floor(k / 2);
      const az0 = side * (0.1 + idx * 0.35 + rnd() * 0.15);
      const y0 = 1.145 + rnd() * 0.04;
      const ph = rnd() * TAU;
      const ph2 = rnd() * TAU;
      const n = LOW ? 8 : 12;
      for (let c = 0; c < 2; c++) {
        const pts = [];
        for (let j = 0; j <= n; j++) {
          const s = j / n;
          const az = az0 + side * 1.45 * s + 0.24 * Math.sin(s * 4.8 + ph + c * 0.4) * s;
          const y = Math.min(1.185, y0 - 0.16 * Math.pow(s, 2.2) + 0.06 * Math.sin(s * 5.6 + ph2 + c * 0.4) * s);
          const lift = 1.05 + 0.09 * Math.sin(Math.PI * s) + 0.05 * Math.sin(s * 6.2 + ph) + c * 0.018;
          const p = hairShell(az, y, lift);
          p.s = s;
          pts.push(p);
        }
        HAIR.push({ pts, ph: ph + c * 0.5, hi: c === 1 && k % 2 === 0 });
      }
    }

    /* fringe locks that arc from the part to the temples */
    const fringeCount = LOW ? 4 : 8;
    for (let k = 0; k < fringeCount; k++) {
      const side = k % 2 ? 1 : -1;
      const idx = Math.floor(k / 2);
      const ph = rnd() * TAU;
      const ph2 = rnd() * TAU;
      const n = LOW ? 9 : 14;
      const pts = [];
      const pts2 = [];
      for (let j = 0; j <= n; j++) {
        const s = j / n;
        const x = side * (0.07 + (0.56 + 0.05 * idx) * s + 0.07 * Math.sin(s * 7 + ph) * s);
        const y = 1.1 - (0.42 + 0.075 * idx) * s + 0.05 * Math.sin(s * 8 + ph2) * s;
        const z = 0.22 + 0.42 * Math.sin(s * Math.PI * 0.82) + 0.045 * Math.cos(s * 6 + ph) * s;
        pts.push({ x, y, z, s });
        pts2.push({ x: x - side * 0.045 * s, y: y - 0.035 * s, z: z - 0.03 * s, s });
      }
      HAIR.push({ pts, ph, hi: k % 2 === 0 });
      HAIR.push({ pts: pts2, ph: ph + 0.7, hi: false });
    }

    /* loose curls at the temples */
    const curlCount = LOW ? 2 : 4;
    for (const side of [-1, 1]) {
      for (let k = 0; k < curlCount; k++) {
        const ph = rnd() * TAU;
        const ccx = side * (0.68 + 0.045 * k);
        const ccy = -0.02 + 0.115 * k;
        const ccz = 0.03 + 0.07 * k;
        const n = 11;
        for (let c = 0; c < (LOW ? 1 : 2); c++) {
          const pts = [];
          for (let j = 0; j <= n; j++) {
            const s = j / n;
            const a = ph + j * 0.95;
            const rad = (0.11 - 0.065 * s) * (c ? 0.8 : 1);
            pts.push({
              x: ccx + side * (0.025 * Math.sin(a) + 0.035 * s) + c * 0.018,
              y: ccy - 0.11 * s + Math.sin(a) * rad,
              z: ccz + Math.cos(a) * rad + c * 0.02,
              s,
            });
          }
          HAIR.push({ pts, ph: ph + c * 0.5, hi: c === 0 && k % 2 === 0 });
        }
      }
    }
  }
  buildHair();

  /* ── particles and drifting light points ─────────────────────── */
  const RND = rng(91);
  const SPECKS = [];
  for (let i = 0; i < 13; i++) {
    SPECKS.push({
      x: 0.08 + RND() * 0.84,
      y: 0.14 + RND() * 0.76,
      ph: RND() * Math.PI * 2,
      sp: 0.15 + RND() * 0.2,
      tw: 0.8 + RND() * 1.1,
      r: 1.2 + RND() * 1.4,
      red: i % 4 === 0,
    });
  }
  const RISERS = [];
  for (let i = 0; i < (LOW ? 12 : 22); i++) {
    RISERS.push({
      a: RND() * Math.PI * 2,
      rad: 0.1 + RND() * 0.48,
      phase: RND(),
      speed: 0.055 + RND() * 0.065,
      endY: -0.9 + RND() * 0.25,
      size: 0.6 + RND() * 0.9,
      red: i % 4 === 0,
      wob: RND() * Math.PI * 2,
    });
  }

  /* ── palettes and line buckets ───────────────────────────────── */
  const PALS = {
    blue: "92,166,255",
    cyan: "156,226,255",
    red: "255,76,102",
    coral: "255,142,154",
    lips: "255,118,136",
    warm: "255,232,198",
    pale: "225,247,255",
  };
  const GROUPS = {
    mesh: { w: 0.74, a: [0.15, 0.34, 0.58] },
    bust: { w: 0.72, a: [0.12, 0.28, 0.48] },
    hair: { w: 1.12, a: [0.22, 0.45, 0.7] },
    hairHi: { w: 1.48, a: [0.38, 0.64, 0.9] },
    feat: { w: 1.0, a: [0.2, 0.44, 0.7] },
    bold: { w: 1.36, a: [0.36, 0.64, 0.92] },
    glass: { w: 1.46, a: [0.6, 0.84, 0.98] },
    disc: { w: 0.88, a: [0.2, 0.42, 0.68] },
    discHi: { w: 1.32, a: [0.4, 0.7, 0.94] },
  };
  function palFor(xrNorm) {
    const s = smooth(-0.35, 0.85, xrNorm);
    if (s < 0.42) return "blue";
    if (s < 0.64) return "cyan";
    if (s < 0.86) return "coral";
    return "red";
  }
  const buckets = new Map();
  let lwK = 1;
  function seg(x1, y1, x2, y2, pal, alpha, group) {
    const lvl = alpha > 0.6 ? 2 : alpha > 0.32 ? 1 : 0;
    const key = pal + "|" + group + "|" + lvl;
    let arr = buckets.get(key);
    if (!arr) {
      arr = [];
      buckets.set(key, arr);
    }
    arr.push(x1, y1, x2, y2);
  }
  function flush(target) {
    for (const [key, arr] of buckets) {
      const parts = key.split("|");
      const col = PALS[parts[0]] || PALS.cyan;
      const grp = GROUPS[parts[1]] || GROUPS.mesh;
      target.strokeStyle = "rgba(" + col + "," + grp.a[Number(parts[2])] + ")";
      target.lineWidth = Math.max(0.62, grp.w * lwK);
      target.beginPath();
      for (let i = 0; i < arr.length; i += 4) {
        target.moveTo(arr[i], arr[i + 1]);
        target.lineTo(arr[i + 2], arr[i + 3]);
      }
      target.stroke();
      arr.length = 0;
    }
  }

  /* ── projection ──────────────────────────────────────────────── */
  function proj(x, y, z, tilt, bobK) {
    const xr = x * cosY + z * sinY;
    const zr = -x * sinY + z * cosY;
    const zz = clamp(zr, -1.2, 1.2);
    const persp = 1 / (1 - zz * 0.055);
    return {
      x: cx + xr * scale * persp,
      y: topPx + (YTOP - (y - (tilt || 0.032) * zz)) * scale + bobPx * (bobK == null ? 1 : bobK),
      xr,
      zr,
      persp,
    };
  }

  function renderGrid(grid, opts) {
    const out = new Array(grid.verts.length);
    for (let i = 0; i < grid.verts.length; i++) {
      const v = grid.verts[i];
      const p = proj(v.x, v.y, v.z, opts.tilt);
      const nxr = v.nx * cosY + v.nz * sinY;
      const nzr = -v.nx * sinY + v.nz * cosY;
      p.f = clamp(0.1 + 0.86 * Math.pow(Math.max(0, nzr), 1.12) + 0.12 * Math.abs(nxr), 0, 1);
      out[i] = p;
    }
    for (const [ia, ib, vert] of grid.edges) {
      const A = out[ia];
      const B = out[ib];
      const xrN = ((A.xr + B.xr) * 0.5) / opts.halfW;
      const alpha = clamp(((A.f + B.f) * 0.5) * opts.strength * (vert ? 0.86 : 1.08), 0, 1);
      seg(A.x, A.y, B.x, B.y, palFor(xrN), alpha, opts.group);
    }
  }

  function renderHair(t) {
    const sway = REDUCED ? 0 : 1;
    for (const st of HAIR) {
      let prev = null;
      for (let i = 0; i < st.pts.length; i++) {
        const pt = st.pts[i];
        const s = pt.s || 0;
        const x = pt.x + sway * Math.sin(t * 0.9 + st.ph + s * 2.1) * 0.012 * s;
        const z = pt.z + sway * Math.cos(t * 0.72 + st.ph + s * 1.7) * 0.016 * s;
        const y = pt.y + sway * Math.sin(t * 0.8 + st.ph + s * 2.6) * 0.008 * s;
        const p = proj(x, y, z, 0.03);
        if (prev) {
          const xrN = ((p.xr + prev.xr) * 0.5) / 0.72;
          const zr = (p.zr + prev.zr) * 0.5;
          const facing = clamp(0.54 + (0.48 * zr) / 0.8, 0.12, 0.96);
          seg(prev.x, prev.y, p.x, p.y, palFor(xrN), facing * (st.hi ? 1.08 : 0.82), st.hi ? "hairHi" : "hair");
        }
        prev = p;
      }
    }
  }

  function renderFeatures() {
    for (const f of FEATURES) {
      let prev = null;
      for (let i = 0; i < f.pts.length; i++) {
        const pt = f.pts[i];
        const p = proj(pt.x, pt.y, pt.z, 0.03);
        if (prev) {
          const xrN = ((p.xr + prev.xr) * 0.5) / 0.6;
          const pal = f.pal || palFor(xrN);
          const alpha = clamp(f.alpha * (f.pal ? 1 : 0.9), 0.08, 1);
          seg(prev.x, prev.y, p.x, p.y, pal, alpha, f.group);
        }
        prev = p;
      }
    }
  }

  function renderDisc(t) {
    const spin = REDUCED ? 0.4 : t * 0.14;
    const circle = (r, pal, alpha, group, dash) => {
      const n = 52;
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        if (dash && i > 0 && Math.floor((a + spin) / 0.62) % 2 === 1) {
          prev = null;
          continue;
        }
        const p = proj(Math.cos(a) * r, YDISC, Math.sin(a) * r, TDISC, 0);
        if (prev) seg(prev.x, prev.y, p.x, p.y, pal || palFor(p.xr / 1.08), alpha, group);
        prev = p;
      }
    };
    circle(RDISC, null, 0.82, "discHi");
    circle(0.98, null, 0.5, "disc");
    circle(0.83, null, 0.55, "disc", true);
    circle(0.63, null, 0.42, "disc");
    circle(0.42, null, 0.66, "discHi");
    circle(0.27, null, 0.7, "discHi");
    /* spokes rotate slowly with the head */
    const spokes = LOW ? 10 : 14;
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2 + spin;
      const p1 = proj(Math.cos(a) * 0.43, YDISC, Math.sin(a) * 0.43, TDISC, 0);
      const p2 = proj(Math.cos(a) * 0.98, YDISC, Math.sin(a) * 0.98, TDISC, 0);
      seg(p1.x, p1.y, p2.x, p2.y, palFor(p2.xr / 1.08), 0.44, "disc");
    }
    /* bright rim chunks */
    const arcs = 10;
    for (let k = 0; k < arcs; k++) {
      const a0 = (k / arcs) * Math.PI * 2 + spin * 0.4;
      const a1 = a0 + 0.32;
      let prev = null;
      for (let j = 0; j <= 4; j++) {
        const a = a0 + ((a1 - a0) * j) / 4;
        const p = proj(Math.cos(a) * 1.045, YDISC, Math.sin(a) * 1.045, TDISC, 0);
        if (prev) seg(prev.x, prev.y, p.x, p.y, palFor(p.xr / 1.08), 0.78, "discHi");
        prev = p;
      }
    }
  }

  function renderDiscBase() {
    const c0 = proj(0, YDISC, 0, TDISC, 0);
    const rx = RDISC * scale;
    const ry = rx * TDISC;
    const th = THICK * scale;
    lctx.save();
    /* side wall */
    const wall = lctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    wall.addColorStop(0, "#050b18");
    wall.addColorStop(0.45, "#0d1b34");
    wall.addColorStop(0.75, "#162542");
    wall.addColorStop(1, "#060b17");
    lctx.fillStyle = wall;
    lctx.beginPath();
    lctx.ellipse(cx, c0.y + th, rx, ry, 0, 0, Math.PI * 2);
    lctx.fill();
    lctx.strokeStyle = "rgba(96,158,255,0.4)";
    lctx.lineWidth = 1;
    lctx.stroke();
    /* top plate */
    const top = lctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    top.addColorStop(0, "#081328");
    top.addColorStop(0.5, "#0c1b36");
    top.addColorStop(1, "#150d1b");
    lctx.fillStyle = top;
    lctx.beginPath();
    lctx.ellipse(cx, c0.y, rx, ry, 0, 0, Math.PI * 2);
    lctx.fill();
    lctx.strokeStyle = "rgba(120,186,255,0.55)";
    lctx.stroke();
    /* front rim ticks */
    lctx.strokeStyle = "rgba(140,200,255,0.34)";
    lctx.lineWidth = 1;
    for (let i = 0; i < 15; i++) {
      const a = Math.PI * (0.08 + (0.84 * i) / 14);
      const x1 = cx + Math.cos(a) * rx;
      const y1 = c0.y + Math.sin(a) * ry;
      const x2 = cx + Math.cos(a) * rx;
      const y2 = c0.y + th + Math.sin(a) * ry;
      lctx.beginPath();
      lctx.moveTo(x1, y1);
      lctx.lineTo(x2, y2);
      lctx.stroke();
    }
    lctx.restore();
  }

  function renderLayer(t) {
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layerCv.width, layerCv.height);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.lineCap = "round";
    lctx.lineJoin = "round";
    lctx.globalCompositeOperation = "source-over";
    lwK = clamp(scale / 112, 0.78, 1.16);

    const flicker = REDUCED ? 1 : 0.965 + 0.024 * Math.sin(t * 3.7) + 0.012 * Math.sin(t * 9.3 + 1.2);

    renderDiscBase();
    renderGrid(BUST, { tilt: 0.032, halfW: 0.98, strength: 1.05, group: "bust" });
    renderGrid(HEAD, { tilt: 0.032, halfW: HALF_W, strength: 0.86, group: "mesh" });
    renderHair(t);
    renderFeatures();
    renderDisc(t);
    flush(lctx);

    const c0 = proj(0, YDISC, 0, TDISC, 0);
    const rx = RDISC * scale;
    const ry = rx * TDISC;

    /* light beam from the disc into the chin */
    lctx.save();
    lctx.globalCompositeOperation = "lighter";
    const chin = proj(0, -0.63, 0.04, 0.032);
    const beam = lctx.createLinearGradient(0, c0.y, 0, chin.y - 0.09 * scale);
    beam.addColorStop(0, "rgba(130,215,255," + (0.17 * flicker).toFixed(3) + ")");
    beam.addColorStop(0.55, "rgba(88,156,255," + (0.07 * flicker).toFixed(3) + ")");
    beam.addColorStop(1, "rgba(80,140,255,0)");
    lctx.fillStyle = beam;
    lctx.beginPath();
    lctx.moveTo(cx - 0.42 * scale, c0.y + 0.02 * scale);
    lctx.lineTo(cx + 0.42 * scale, c0.y + 0.02 * scale);
    lctx.lineTo(cx + 0.27 * scale, chin.y - 0.09 * scale);
    lctx.lineTo(cx - 0.27 * scale, chin.y - 0.09 * scale);
    lctx.closePath();
    lctx.fill();
    const beamCore = lctx.createLinearGradient(0, c0.y, 0, chin.y - 0.04 * scale);
    beamCore.addColorStop(0, "rgba(200,245,255," + (0.22 * flicker).toFixed(3) + ")");
    beamCore.addColorStop(1, "rgba(160,225,255,0)");
    lctx.fillStyle = beamCore;
    lctx.beginPath();
    lctx.moveTo(cx - 0.12 * scale, c0.y);
    lctx.lineTo(cx + 0.12 * scale, c0.y);
    lctx.lineTo(cx + 0.19 * scale, chin.y - 0.04 * scale);
    lctx.lineTo(cx - 0.19 * scale, chin.y - 0.04 * scale);
    lctx.closePath();
    lctx.fill();
    lctx.restore();

    /* projector hub glow */
    lctx.save();
    lctx.globalCompositeOperation = "lighter";
    lctx.translate(cx, c0.y);
    lctx.scale(1, TDISC);
    const hub = lctx.createRadialGradient(0, 0, 0, 0, 0, 0.5 * scale);
    hub.addColorStop(0, "rgba(225,250,255," + (0.9 * flicker).toFixed(3) + ")");
    hub.addColorStop(0.22, "rgba(130,220,255," + (0.55 * flicker).toFixed(3) + ")");
    hub.addColorStop(0.55, "rgba(70,130,255," + (0.2 * flicker).toFixed(3) + ")");
    hub.addColorStop(1, "rgba(50,100,255,0)");
    lctx.fillStyle = hub;
    lctx.beginPath();
    lctx.arc(0, 0, 0.5 * scale, 0, Math.PI * 2);
    lctx.fill();
    lctx.restore();

    /* rising light points from the disc toward the chin */
    lctx.save();
    lctx.globalCompositeOperation = "lighter";
    for (const p of RISERS) {
      const frac = REDUCED ? clamp(p.phase, 0.08, 0.94) : (p.phase + t * p.speed) % 1;
      const r = p.rad * (1 - 0.18 * frac);
      const ang = p.a + (REDUCED ? 0 : Math.sin(t * 0.35 + p.wob) * 0.07);
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const y = YDISC + 0.03 + frac * (p.endY - YDISC);
      const q = proj(x, y, z, 0.08, 0.35);
      const fade = Math.pow(Math.max(0, Math.sin(Math.PI * frac)), 0.8);
      const alpha = (REDUCED ? 0.4 : 0.82) * fade * flicker;
      if (alpha < 0.03) continue;
      const rad = Math.max(1.4, (0.9 + p.size * 0.55) * lwK);
      const col = p.red ? "255,104,124" : "140,222,255";
      const gr = lctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad * 4.2);
      gr.addColorStop(0, "rgba(" + col + "," + alpha.toFixed(3) + ")");
      gr.addColorStop(0.35, "rgba(" + col + "," + (alpha * 0.36).toFixed(3) + ")");
      gr.addColorStop(1, "rgba(" + col + ",0)");
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.arc(q.x, q.y, rad * 4.2, 0, Math.PI * 2);
      lctx.fill();
      lctx.fillStyle = "rgba(235,250,255," + (alpha * 0.9).toFixed(3) + ")";
      lctx.beginPath();
      lctx.arc(q.x, q.y, Math.max(0.8, rad * 0.34), 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.restore();

    /* drifting light points in the dark field */
    lctx.save();
    lctx.globalCompositeOperation = "lighter";
    for (const s of SPECKS) {
      const sx = s.x * W + (REDUCED ? 0 : Math.sin(t * s.sp + s.ph) * W * 0.014);
      const sy = s.y * H + (REDUCED ? 0 : Math.cos(t * s.sp * 0.77 + s.ph * 1.6) * H * 0.012);
      const tw = REDUCED ? 0.42 : 0.34 + 0.3 * Math.pow(0.5 + 0.5 * Math.sin(t * s.tw + s.ph * 3), 2);
      const rad = s.r * lwK;
      const col = s.red ? "255,130,148" : "180,230,255";
      const gr = lctx.createRadialGradient(sx, sy, 0, sx, sy, rad * 4);
      gr.addColorStop(0, "rgba(" + col + "," + (tw * flicker).toFixed(3) + ")");
      gr.addColorStop(0.35, "rgba(" + col + "," + (tw * 0.35 * flicker).toFixed(3) + ")");
      gr.addColorStop(1, "rgba(" + col + ",0)");
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.arc(sx, sy, rad * 4, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.restore();

    /* pulsing red core in the chest / base of neck */
    lctx.save();
    lctx.globalCompositeOperation = "lighter";
    const coreP = proj(0, -0.88, 0.32, 0.032);
    const pulse = REDUCED ? 0.55 : 0.5 + 0.5 * Math.sin(t * 1.6);
    const cr = Math.max(2.8, 0.052 * scale);
    const cg = lctx.createRadialGradient(coreP.x, coreP.y, 0, coreP.x, coreP.y, cr * (3.4 + pulse * 1.1));
    cg.addColorStop(0, "rgba(255,235,238," + ((0.85 + 0.1 * pulse) * flicker).toFixed(3) + ")");
    cg.addColorStop(0.12, "rgba(255,88,110," + ((0.78 + 0.12 * pulse) * flicker).toFixed(3) + ")");
    cg.addColorStop(0.4, "rgba(255,62,88," + ((0.3 + 0.13 * pulse) * flicker).toFixed(3) + ")");
    cg.addColorStop(1, "rgba(255,62,88,0)");
    lctx.fillStyle = cg;
    lctx.beginPath();
    lctx.arc(coreP.x, coreP.y, cr * (3.4 + pulse * 1.1), 0, Math.PI * 2);
    lctx.fill();
    lctx.strokeStyle = "rgba(255,120,136," + ((0.26 + 0.26 * pulse) * flicker).toFixed(3) + ")";
    lctx.lineWidth = Math.max(0.8, 0.95 * lwK);
    lctx.beginPath();
    lctx.ellipse(coreP.x, coreP.y, cr * (1.7 + pulse * 0.5), cr * (1.45 + pulse * 0.45), 0, 0, Math.PI * 2);
    lctx.stroke();
    lctx.fillStyle = "rgba(255,240,242," + (0.9 * flicker).toFixed(3) + ")";
    lctx.beginPath();
    lctx.arc(coreP.x, coreP.y, Math.max(1.5, cr * 0.32), 0, Math.PI * 2);
    lctx.fill();
    lctx.restore();

    /* glasses corner glints */
    lctx.save();
    lctx.globalCompositeOperation = "lighter";
    for (const g of GLINTS) {
      const q = proj(g.x, g.y, g.z, 0.03);
      const rad = Math.max(2.8, 0.055 * scale);
      const gr = lctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad);
      gr.addColorStop(0, "rgba(255,246,224," + (0.92 * flicker).toFixed(3) + ")");
      gr.addColorStop(0.35, "rgba(255,214,170," + (0.38 * flicker).toFixed(3) + ")");
      gr.addColorStop(1, "rgba(255,190,150,0)");
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.arc(q.x, q.y, rad, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.restore();

    /* scan sweep up the face */
    if (!REDUCED) {
      const sweep = (t * 0.17 + 0.1) % 1;
      const localY = -0.86 + sweep * 1.82;
      const sy = proj(0, localY, 0, 0.032).y;
      const faceMid = proj(0, 0.05, 0, 0.032).y;
      lctx.save();
      lctx.globalCompositeOperation = "lighter";
      lctx.beginPath();
      lctx.ellipse(cx, faceMid, 0.58 * scale, 0.98 * scale, 0, 0, Math.PI * 2);
      lctx.clip();
      const trail = lctx.createLinearGradient(0, sy, 0, sy + H * 0.13);
      trail.addColorStop(0, "rgba(130,215,255," + (0.14 * flicker).toFixed(3) + ")");
      trail.addColorStop(1, "rgba(100,170,255,0)");
      lctx.fillStyle = trail;
      lctx.fillRect(cx - 0.7 * scale, sy, 1.4 * scale, H * 0.13);
      const line = lctx.createLinearGradient(cx - 0.58 * scale, 0, cx + 0.58 * scale, 0);
      line.addColorStop(0, "rgba(120,190,255,0)");
      line.addColorStop(0.25, "rgba(150,225,255," + (0.55 * flicker).toFixed(3) + ")");
      line.addColorStop(0.5, "rgba(255,235,220," + (0.72 * flicker).toFixed(3) + ")");
      line.addColorStop(0.76, "rgba(255,120,140," + (0.56 * flicker).toFixed(3) + ")");
      line.addColorStop(1, "rgba(255,100,120,0)");
      lctx.fillStyle = line;
      lctx.fillRect(cx - 0.58 * scale, sy - 0.7, 1.16 * scale, 1.5);
      lctx.restore();
    }
  }

  function drawBackground() {
    ctx.clearRect(0, 0, W, H);
    const hy = topPx + (YTOP - 0.1) * scale;
    const halo = ctx.createRadialGradient(cx, hy, 0, cx, hy, Math.max(W, H) * 0.58);
    halo.addColorStop(0, "rgba(42,94,196,0.18)");
    halo.addColorStop(0.48, "rgba(24,54,130,0.08)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    const warm = ctx.createRadialGradient(cx + W * 0.3, hy + H * 0.04, 0, cx + W * 0.3, hy + H * 0.04, W * 0.44);
    warm.addColorStop(0, "rgba(255,72,98,0.09)");
    warm.addColorStop(1, "rgba(255,72,98,0)");
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, W, H);
  }

  function draw(ts) {
    if (!W || !H) return;
    const dt = tPrev && ts ? Math.min(50, ts - tPrev) : 16.7;
    tPrev = ts;
    if (!REDUCED) clock += dt * 0.001;
    const t = REDUCED ? 0 : clock;

    const yaw = REDUCED ? 0.22 : Math.sin(t * 0.26) * 0.38 + Math.sin(t * 0.11 + 0.6) * 0.06;
    cosY = Math.cos(yaw);
    sinY = Math.sin(yaw);
    bobPx = REDUCED ? 0 : Math.sin(t * 0.85) * H * 0.006;
    const flicker = REDUCED ? 1 : 0.965 + 0.024 * Math.sin(t * 3.7) + 0.012 * Math.sin(t * 9.3 + 1.2);

    drawBackground();
    renderLayer(t);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    if (!LOW && !REDUCED && "filter" in ctx) {
      ctx.filter = "blur(4.5px)";
      ctx.globalAlpha = 0.58 * flicker;
      ctx.drawImage(layerCv, 0, 0, W, H);
      ctx.filter = "none";
    }
    ctx.globalAlpha = flicker;
    ctx.drawImage(layerCv, 0, 0, W, H);
    ctx.restore();
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, LOW ? 1.25 : 1.5);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layerCv.width = c.width;
    layerCv.height = c.height;
    scale = Math.min((W * 0.92) / MODEL_W, (H * 0.94) / MODEL_H);
    topPx = (H - MODEL_H * scale) / 2;
    cx = W / 2;
    if (!running) draw(REDUCED ? 0 : performance.now());
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (ts - (frame.t || 0) < (LOW ? 40 : 32)) return;
    frame.t = ts;
    draw(ts);
  }

  function start() {
    if (REDUCED || running || !visible || document.hidden) return;
    running = true;
    tPrev = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  stage.classList.add("is-holo");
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
