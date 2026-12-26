/* ==================================================================
   Hero hologram — a front-facing sculpted bust of Dwij Joshi.
   Canvas 2D only: dense shaded triangle mesh, flowing wavy hair
   strands, rimless gold-bridge glasses, neck, shoulders, projector
   disc, particles and bloom. The pose is locked front. No image is
   drawn. All geometry is built from model-space coordinates below.
   ================================================================== */

export function initHolo() {
  const c = document.querySelector("#holoCanvas");
  const stage = c && c.closest(".op-stage");
  if (!c || !stage) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LOW = window.matchMedia("(max-width: 720px)").matches;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const gauss = (v, center, width) => Math.exp(-Math.pow((v - center) / width, 2));
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hash3(a, b, k) {
    let n = (a * 374761393 + b * 668265263 + k * 2147483647) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);
    return ((n >>> 0) % 100000) / 100000;
  }
  function mix(a, b, t) { return { r: lerp(a.r, b.r, t), g: lerp(a.g, b.g, t), b: lerp(a.b, b.b, t) }; }
  function rgba(col, a) { return "rgba(" + Math.round(col.r) + "," + Math.round(col.g) + "," + Math.round(col.b) + "," + clamp(a, 0, 1).toFixed(3) + ")"; }

  /* ── palette ─────────────────────────────────────────────────── */
  const CY = { r: 72, g: 198, b: 250 };
  const CY2 = { r: 38, g: 124, b: 248 };
  const CR = { r: 255, g: 98, b: 116 };
  const CR2 = { r: 252, g: 54, b: 82 };
  const WH = { r: 226, g: 248, b: 255 };
  const GOLD = { r: 255, g: 209, b: 128 };
  const PAL = {
    cool: [{ r: 126, g: 232, b: 255 }, { r: 70, g: 188, b: 255 }, { r: 48, g: 124, b: 255 }, { r: 198, g: 245, b: 255 }],
    warm: [{ r: 255, g: 138, b: 148 }, { r: 255, g: 86, b: 104 }, { r: 255, g: 64, b: 88 }, { r: 255, g: 188, b: 188 }],
  };
  /* Face palette shifts from cyan on the viewer's left to coral on the right. */
  function skinColor(x) {
    const t = smooth(0.02, 0.6, x);
    return mix(CY, CR, t);
  }
  function skinDeep(x) {
    const t = smooth(0.02, 0.6, x);
    return mix(CY2, CR2, t);
  }

  /* ── model-space bounds and projector disc ───────────────────── */
  const BOUNDS = { x0: -1.07, x1: 1.07, y0: -1.78, y1: 1.31 };
  const YDISC = -1.435;
  const RDISC = 0.94;
  const DISC_RY = 0.27;
  const DISC_T = 0.08;

  /* ── head surface ────────────────────────────────────────────── */
  /* Half-width of the face at height y (model units, y up). */
  const HW_TABLE = [
    [0.90, 0.32], [0.84, 0.412], [0.78, 0.48], [0.68, 0.532], [0.55, 0.566],
    [0.42, 0.598], [0.30, 0.626], [0.20, 0.644], [0.08, 0.652], [-0.04, 0.64],
    [-0.14, 0.618], [-0.25, 0.58], [-0.36, 0.525], [-0.47, 0.455], [-0.57, 0.37],
    [-0.65, 0.288], [-0.71, 0.2], [-0.745, 0.115], [-0.765, 0.045],
  ];
  function halfWidth(y) {
    if (y >= HW_TABLE[0][0]) return HW_TABLE[0][1];
    const last = HW_TABLE[HW_TABLE.length - 1];
    if (y <= last[0]) return last[1];
    for (let i = 0; i < HW_TABLE.length - 1; i++) {
      const a = HW_TABLE[i], b = HW_TABLE[i + 1];
      if (y <= a[0] && y >= b[0]) {
        const t = smooth(a[0], b[0], y);
        return lerp(a[1], b[1], t);
      }
    }
    return last[1];
  }
  /* Height field toward the viewer: base skull dome plus facial planes. */
  function faceZ(x, y) {
    const hw = halfWidth(y);
    const u = clamp(x / hw, -1, 1);
    let z = 0.47 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3)), 0.56);
    z *= 0.93 + 0.07 * gauss(y, 0.18, 0.55);
    // forehead and temples
    z += 0.032 * gauss(y, 0.62, 0.22) * gauss(x, 0, 0.46);
    // brow ridge
    const brow = gauss(x, -0.24, 0.17) + gauss(x, 0.24, 0.17);
    z += 0.072 * gauss(y, 0.358, 0.052) * brow + 0.026 * gauss(y, 0.358, 0.058) * gauss(x, 0, 0.11);
    // eye sockets and eyeballs
    z -= 0.09 * (gauss(x, -0.238, 0.12) + gauss(x, 0.238, 0.12)) * gauss(y, 0.236, 0.060);
    z += 0.048 * (gauss(x, -0.236, 0.085) + gauss(x, 0.236, 0.085)) * gauss(y, 0.223, 0.042);
    // nose: bridge, tip, base, wings, nostrils
    const bridgeSpan = smooth(-0.20, 0.32, y);
    z += 0.098 * bridgeSpan * gauss(x, 0, 0.058 + 0.026 * bridgeSpan) * (0.62 + 0.38 * gauss(y, 0.24, 0.17));
    z += 0.162 * gauss(x, 0, 0.102) * gauss(y, -0.11, 0.095);
    z += 0.060 * gauss(x, 0, 0.068) * gauss(y, -0.182, 0.040);
    z += 0.074 * (gauss(x, -0.108, 0.046) + gauss(x, 0.108, 0.046)) * gauss(y, -0.134, 0.055);
    z -= 0.032 * (gauss(x, -0.076, 0.030) + gauss(x, 0.076, 0.030)) * gauss(y, -0.184, 0.022);
    // philtrum, cheeks, submalar hollow
    z -= 0.016 * gauss(x, 0, 0.028) * gauss(y, -0.262, 0.052);
    z += 0.08 * (gauss(x, -0.355, 0.15) + gauss(x, 0.355, 0.15)) * gauss(y, 0.03, 0.15);
    z -= 0.036 * (gauss(x, -0.44, 0.12) + gauss(x, 0.44, 0.12)) * gauss(y, -0.22, 0.12);
    // mouth mound, lips, corners
    z += 0.042 * gauss(x, 0, 0.20) * gauss(y, -0.33, 0.10);
    z += 0.046 * gauss(y, -0.313, 0.03) * gauss(x, 0, 0.15);
    z += 0.06 * gauss(y, -0.394, 0.036) * gauss(x, 0, 0.14);
    z -= 0.034 * gauss(y, -0.352, 0.011) * gauss(x, 0, 0.19);
    z -= 0.026 * (gauss(x, -0.21, 0.035) + gauss(x, 0.21, 0.035)) * gauss(y, -0.364, 0.035);
    // chin, jaw corners, chin crease
    z += 0.074 * gauss(x, 0, 0.145) * gauss(y, -0.625, 0.08);
    z -= 0.028 * gauss(x, 0, 0.14) * gauss(y, -0.49, 0.034);
    z += 0.036 * (gauss(x, -0.53, 0.095) + gauss(x, 0.53, 0.095)) * gauss(y, -0.4, 0.12);
    return z;
  }

  /* ── face mesh data (built once) ─────────────────────────────── */
  const ROWS = [];
  (function buildRows() {
    const bands = LOW
      ? [[0.90, 0.55, 4], [0.55, 0.34, 5], [0.34, 0.12, 6], [0.12, -0.22, 6], [-0.22, -0.48, 5], [-0.48, -0.765, 5]]
      : [[0.90, 0.55, 5], [0.55, 0.34, 6], [0.34, 0.12, 8], [0.12, -0.22, 9], [-0.22, -0.48, 7], [-0.48, -0.765, 8]];
    for (const [a, b, n] of bands) for (let i = 0; i < n; i++) ROWS.push(lerp(a, b, i / (n - 1)));
    ROWS.sort((p, q) => q - p);
  })();
  const COLS = LOW ? 21 : 27;
  const FV = [];
  for (let r = 0; r < ROWS.length; r++) {
    const yBase = ROWS[r];
    const row = [];
    const hwBase = halfWidth(yBase);
    for (let cc = 0; cc < COLS; cc++) {
      const u = -1 + (2 * cc) / (COLS - 1);
      let x = u * hwBase, y = yBase;
      const edge = cc === 0 || cc === COLS - 1 || r === 0 || r === ROWS.length - 1;
      if (!edge) {
        x += (hash3(r, cc, 1) - 0.5) * 0.009;
        y += (hash3(r, cc, 2) - 0.5) * 0.007;
        const lim = halfWidth(y) * 0.965;
        x = clamp(x, -lim, lim);
      }
      row.push({ x, y, z: faceZ(x, y), u });
    }
    FV.push(row);
  }

  /* ── bust data (neck, shoulders, shirt) ──────────────────────── */
  const BUST_ROWS = LOW
    ? [[-0.66, 0.27], [-0.78, 0.34], [-0.88, 0.48], [-0.95, 0.76], [-1.04, 0.95], [-1.15, 1.0], [-1.28, 0.98], [-1.4, 0.9]]
    : [[-0.66, 0.27], [-0.73, 0.30], [-0.80, 0.35], [-0.86, 0.42], [-0.91, 0.58], [-0.96, 0.78], [-1.01, 0.9], [-1.07, 0.965], [-1.14, 0.995], [-1.22, 1.0], [-1.31, 0.985], [-1.4, 0.92]];
  const BUST_COLS = LOW ? 25 : 33;
  function bustZ(x, y) {
    const hw = Math.max(0.2, 0.34 + 0.68 * smooth(-0.86, -0.96, y));
    const u = clamp(x / hw, -1, 1);
    return 0.14 * Math.pow(Math.max(0, 1 - Math.abs(u) * Math.abs(u)), 0.62)
      + 0.075 * gauss(x, 0, 0.24) * gauss(y, -1.17, 0.17)
      + 0.035 * (gauss(x, -0.62, 0.2) + gauss(x, 0.62, 0.2)) * gauss(y, -1.04, 0.12);
  }
  const BUST_V = [];
  for (let r = 0; r < BUST_ROWS.length; r++) {
    const [y, hw] = BUST_ROWS[r];
    const row = [];
    for (let cc = 0; cc < BUST_COLS; cc++) {
      const u = -1 + (2 * cc) / (BUST_COLS - 1);
      const x = u * hw;
      row.push({ x, y, u, z: bustZ(x, y) });
    }
    BUST_V.push(row);
  }

  /* ── hair lock definitions (model space) ─────────────────────── */
  /* pts: control points from root to tip; width: lock spread at its widest;
     cool: probability a strand uses the cyan palette; tip/wave: curl shape. */
  const BACK_LOCKS = [
    // tousled crown and long waves, left: asymmetric, higher and wider
    { id: "L1", pts: [[0.06, 1.01], [-0.1, 1.13], [-0.34, 1.21], [-0.58, 1.15], [-0.79, 1.0], [-0.93, 0.78]], width: 0.135, count: 15, wave: 0.03, freq: 1.9, tip: 0.05, cool: 0.9, weight: 0.95 },
    { id: "L2", pts: [[-0.12, 1.0], [-0.36, 1.06], [-0.62, 0.99], [-0.84, 0.82], [-0.99, 0.59], [-1.03, 0.4], [-0.98, 0.25]], width: 0.115, count: 14, wave: 0.035, freq: 2.35, tip: 0.06, cool: 0.8, weight: 0.95 },
    { id: "L3", pts: [[-0.1, 0.95], [-0.32, 0.95], [-0.56, 0.84], [-0.75, 0.64], [-0.81, 0.42], [-0.78, 0.24], [-0.84, 0.07]], width: 0.1, count: 12, wave: 0.034, freq: 2.5, tip: 0.05, cool: 0.91, weight: 0.92 },
    { id: "L4", pts: [[-0.17, 0.83], [-0.4, 0.72], [-0.62, 0.54], [-0.73, 0.32], [-0.63, 0.12], [-0.58, -0.04], [-0.64, -0.16]], width: 0.085, count: 11, wave: 0.028, freq: 2.65, tip: 0.045, cool: 0.94, weight: 0.88 },
    { id: "L5", pts: [[0.0, 0.93], [-0.2, 0.86], [-0.43, 0.7], [-0.57, 0.48], [-0.48, 0.28], [-0.42, 0.14]], width: 0.075, count: 9, wave: 0.026, freq: 2.4, tip: 0.04, cool: 0.9, weight: 0.88 },
    { id: "L6", pts: [[0.02, 1.06], [-0.18, 1.18], [-0.4, 1.18], [-0.58, 1.0], [-0.66, 0.9]], width: 0.068, count: 8, wave: 0.024, freq: 2.2, tip: 0.045, cool: 0.86, weight: 0.86 },
    { id: "L7", pts: [[-0.3, 1.1], [-0.6, 1.16], [-0.86, 1.03], [-1.02, 0.82], [-1.04, 0.68]], width: 0.07, count: 8, wave: 0.03, freq: 2.4, tip: 0.055, cool: 0.8, weight: 0.85 },
    // tousled crown and waves, right: slightly lower, warm outer rim
    { id: "R1", pts: [[0.08, 1.02], [0.24, 1.15], [0.47, 1.19], [0.7, 1.08], [0.9, 0.87], [0.97, 0.66]], width: 0.135, count: 15, wave: 0.03, freq: 1.8, tip: 0.05, cool: 0.18, weight: 0.95 },
    { id: "R2", pts: [[0.14, 0.99], [0.4, 1.02], [0.66, 0.93], [0.86, 0.74], [0.93, 0.52], [0.96, 0.34], [0.9, 0.2]], width: 0.11, count: 13, wave: 0.035, freq: 2.3, tip: 0.06, cool: 0.2, weight: 0.95 },
    { id: "R3", pts: [[0.1, 0.92], [0.34, 0.9], [0.58, 0.77], [0.76, 0.55], [0.77, 0.33], [0.68, 0.16], [0.74, 0.0]], width: 0.095, count: 12, wave: 0.032, freq: 2.55, tip: 0.048, cool: 0.38, weight: 0.92 },
    { id: "R4", pts: [[0.18, 0.8], [0.42, 0.67], [0.64, 0.48], [0.72, 0.26], [0.6, 0.08], [0.52, -0.08], [0.58, -0.17]], width: 0.08, count: 10, wave: 0.028, freq: 2.7, tip: 0.042, cool: 0.48, weight: 0.88 },
    { id: "R5", pts: [[0.04, 0.9], [0.24, 0.82], [0.45, 0.66], [0.56, 0.45], [0.48, 0.29], [0.43, 0.14]], width: 0.07, count: 8, wave: 0.024, freq: 2.4, tip: 0.035, cool: 0.55, weight: 0.88 },
    { id: "R6", pts: [[0.1, 1.06], [0.3, 1.17], [0.5, 1.12], [0.64, 0.94], [0.72, 0.82]], width: 0.062, count: 7, wave: 0.022, freq: 2.2, tip: 0.04, cool: 0.25, weight: 0.86 },
    // crown locks that cross the part so the top reads as one tousled mass, not two lobes
    { id: "C1", pts: [[-0.24, 1.1], [-0.04, 1.21], [0.18, 1.22], [0.4, 1.1], [0.58, 0.85], [0.64, 0.72]], width: 0.095, count: 11, wave: 0.028, freq: 2.25, tip: 0.045, cool: 0.56, weight: 0.95 },
    { id: "C2", pts: [[0.26, 1.08], [0.04, 1.19], [-0.2, 1.18], [-0.44, 1.06], [-0.59, 0.9], [-0.68, 0.77]], width: 0.085, count: 10, wave: 0.028, freq: 2.3, tip: 0.045, cool: 0.68, weight: 0.95 },
    { id: "C3", pts: [[-0.12, 1.09], [-0.34, 1.2], [-0.6, 1.13], [-0.82, 0.97], [-0.88, 0.84]], width: 0.075, count: 9, wave: 0.028, freq: 2.15, tip: 0.05, cool: 0.84, weight: 0.92 },
    { id: "C4", pts: [[0.14, 1.08], [0.36, 1.18], [0.62, 1.09], [0.84, 0.92], [0.88, 0.79]], width: 0.075, count: 9, wave: 0.028, freq: 2.15, tip: 0.05, cool: 0.26, weight: 0.92 },
    { id: "C5", pts: [[0.14, 1.0], [0.0, 1.09], [-0.2, 1.07], [-0.42, 0.97], [-0.58, 0.82], [-0.64, 0.7]], width: 0.064, count: 8, wave: 0.026, freq: 2.4, tip: 0.04, cool: 0.8, weight: 0.88 },
    // flyaway curls around the silhouette (left cooler, right warmer)
    { id: "LF1", pts: [[-0.72, 0.86], [-0.95, 0.92], [-1.07, 0.78], [-0.98, 0.66], [-1.0, 0.56]], width: 0.034, count: 5, wave: 0.022, freq: 2.4, tip: 0.04, cool: 0.8, weight: 0.8 },
    { id: "LF2", pts: [[-0.86, 0.4], [-1.05, 0.32], [-1.03, 0.16], [-0.9, 0.1]], width: 0.028, count: 4, wave: 0.02, freq: 2.5, tip: 0.035, cool: 0.8, weight: 0.8 },
    { id: "LF3", pts: [[-0.5, 1.14], [-0.72, 1.24], [-0.9, 1.18], [-0.94, 1.04]], width: 0.035, count: 4, wave: 0.022, freq: 2.3, tip: 0.04, cool: 0.78, weight: 0.8 },
    { id: "RF1", pts: [[0.76, 0.8], [0.98, 0.8], [1.06, 0.64], [0.95, 0.52]], width: 0.032, count: 5, wave: 0.02, freq: 2.4, tip: 0.04, cool: 0.2, weight: 0.8 },
    { id: "RF2", pts: [[0.9, 0.4], [1.06, 0.28], [1.0, 0.12], [0.88, 0.14]], width: 0.028, count: 4, wave: 0.02, freq: 2.5, tip: 0.035, cool: 0.22, weight: 0.8 },
    { id: "RF3", pts: [[0.56, 1.08], [0.78, 1.18], [0.96, 1.08], [0.98, 0.94]], width: 0.035, count: 4, wave: 0.022, freq: 2.3, tip: 0.04, cool: 0.2, weight: 0.8 },
  ];
  const FRONT_LOCKS = [
    // face-framing curtain fringe, parted slightly to the viewer's left
    { id: "F1", pts: [[0.04, 0.99], [-0.08, 0.86], [-0.28, 0.78], [-0.46, 0.64], [-0.57, 0.45], [-0.5, 0.27], [-0.58, 0.16]], width: 0.066, count: 11, wave: 0.026, freq: 2.2, tip: 0.05, cool: 0.9, weight: 0.9 },
    { id: "F2", pts: [[0.02, 0.98], [-0.06, 0.83], [-0.19, 0.7], [-0.34, 0.58], [-0.38, 0.43], [-0.3, 0.34]], width: 0.052, count: 9, wave: 0.024, freq: 2.5, tip: 0.04, cool: 0.9, weight: 0.88 },
    { id: "F3", pts: [[-0.49, 0.55], [-0.62, 0.5], [-0.59, 0.38], [-0.66, 0.28], [-0.57, 0.2]], width: 0.036, count: 6, wave: 0.022, freq: 2.6, tip: 0.04, cool: 0.87, weight: 0.82 },
    { id: "F4", pts: [[0.11, 0.98], [0.25, 0.86], [0.45, 0.77], [0.61, 0.6], [0.64, 0.42], [0.56, 0.28], [0.62, 0.18]], width: 0.06, count: 10, wave: 0.026, freq: 2.2, tip: 0.045, cool: 0.42, weight: 0.9 },
    { id: "F5", pts: [[0.1, 0.96], [0.2, 0.82], [0.34, 0.68], [0.43, 0.54], [0.42, 0.4], [0.35, 0.33]], width: 0.046, count: 8, wave: 0.024, freq: 2.5, tip: 0.038, cool: 0.5, weight: 0.88 },
    { id: "F6", pts: [[-0.29, 0.62], [-0.43, 0.5], [-0.41, 0.37], [-0.3, 0.29], [-0.24, 0.2]], width: 0.025, count: 4, wave: 0.024, freq: 2.7, tip: 0.032, cool: 0.85, weight: 0.8 },
    { id: "F7", pts: [[0.28, 0.6], [0.41, 0.48], [0.4, 0.36], [0.32, 0.31]], width: 0.022, count: 3, wave: 0.02, freq: 2.6, tip: 0.028, cool: 0.5, weight: 0.78 },
    { id: "F8", pts: [[0.07, 1.0], [-0.02, 0.9], [-0.06, 0.78], [-0.02, 0.68], [-0.08, 0.6]], width: 0.032, count: 5, wave: 0.018, freq: 2.6, tip: 0.028, cool: 0.82, weight: 0.82 },
    { id: "F9", pts: [[0.62, 0.46], [0.72, 0.38], [0.68, 0.28], [0.74, 0.22]], width: 0.026, count: 3, wave: 0.018, freq: 2.5, tip: 0.03, cool: 0.35, weight: 0.78 },
    // fuller curtain sweeps across both temples of the forehead
    { id: "F10", pts: [[0.06, 0.99], [-0.12, 0.92], [-0.34, 0.84], [-0.52, 0.7], [-0.64, 0.52], [-0.6, 0.36]], width: 0.06, count: 9, wave: 0.028, freq: 2.5, tip: 0.045, cool: 0.9, weight: 0.9 },
    { id: "F11", pts: [[0.12, 0.99], [0.3, 0.9], [0.5, 0.78], [0.64, 0.6], [0.68, 0.44], [0.62, 0.32]], width: 0.058, count: 9, wave: 0.028, freq: 2.5, tip: 0.045, cool: 0.42, weight: 0.9 },
    // loose wisps falling across the forehead, like the selfie fringe
    { id: "W1", pts: [[0.08, 0.98], [-0.02, 0.88], [-0.14, 0.8], [-0.28, 0.72], [-0.38, 0.62], [-0.32, 0.54]], width: 0.036, count: 5, wave: 0.024, freq: 2.6, tip: 0.03, cool: 0.9, weight: 0.85 },
    { id: "W2", pts: [[0.1, 0.98], [0.18, 0.88], [0.3, 0.79], [0.38, 0.68], [0.32, 0.6], [0.38, 0.52]], width: 0.032, count: 5, wave: 0.022, freq: 2.6, tip: 0.028, cool: 0.5, weight: 0.85 },
    { id: "W3", pts: [[-0.12, 0.93], [-0.24, 0.82], [-0.4, 0.72], [-0.5, 0.6], [-0.44, 0.5]], width: 0.03, count: 4, wave: 0.022, freq: 2.7, tip: 0.026, cool: 0.9, weight: 0.82 },
  ];

  /* ── particles (drawn live) ──────────────────────────────────── */
  const PRND = rng(417);
  const PARTICLES = [];
  for (let i = 0; i < (LOW ? 26 : 46); i++) {
    const kind = i < 16 ? "rise" : "float";
    const x = (PRND() * 2 - 1) * 0.98;
    PARTICLES.push({
      kind, x, y: kind === "rise" ? -1.34 + PRND() * 0.2 : -1.05 + PRND() * 2.05,
      speed: 0.035 + PRND() * 0.075, drift: 0.5 + PRND() * 1.4, phase: PRND() * TAU,
      r: 0.8 + PRND() * 1.7, a: 0.25 + PRND() * 0.5, warm: PRND() < smooth(-0.2, 0.4, x),
      span: 0.8 + PRND() * 1.1,
    });
  }

  /* ── state and offscreen layers ──────────────────────────────── */
  let W = 0, H = 0, dpr = 1, scale = 1, cx = 0, cy = 0;
  let visible = true, running = false, raf = 0, lastPaint = 0, t0 = 0;
  let figCv, baseCv, glowCv, smallCv;
  const X = (x) => cx + x * scale;
  const Y = (y) => cy - y * scale;

  function roundRectPath(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function sampleSpline(pts, steps) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
      for (let sIdx = 0; sIdx < steps; sIdx++) {
        const t = sIdx / steps, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        });
      }
    }
    out.push({ x: pts[n - 1][0], y: pts[n - 1][1] });
    return out;
  }
  const HAIR_SAMPLES = BACK_LOCKS.concat(FRONT_LOCKS).map((lock) => {
    const base = sampleSpline(lock.pts, LOW ? 8 : 11);
    const norm = [];
    for (let i = 0; i < base.length; i++) {
      const a = base[Math.max(0, i - 1)], b = base[Math.min(base.length - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      norm.push({ x: -dy / len, y: dx / len });
    }
    return { lock, base, norm };
  });
  function lockFor(id) { return HAIR_SAMPLES.find((it) => it.lock.id === id); }

  /* soft glowing dot sprites for particles */
  function makeDot(col) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 48;
    const g = cv.getContext("2d");
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, rgba(WH, 0.95));
    gr.addColorStop(0.18, rgba(col, 0.9));
    gr.addColorStop(0.48, rgba(col, 0.34));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 48, 48);
    return cv;
  }
  const DOT_COOL = makeDot({ r: 120, g: 216, b: 255 });
  const DOT_WARM = makeDot({ r: 255, g: 128, b: 140 });

  /* ── static layer 1: backdrop and projector disc ─────────────── */
  function ellipseGlow(g, x, y, rx, ry, stops) {
    g.save();
    g.translate(x, y);
    g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    for (const [p, col] of stops) gr.addColorStop(p, col);
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
    g.restore();
  }

  function drawBaseLayer(g) {
    const hy = Y(0.34);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#070b18");
    bg.addColorStop(0.55, "#050813");
    bg.addColorStop(1, "#03050c");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // cool light behind the left side and warm light behind the right
    ellipseGlow(g, cx - W * 0.1, hy, Math.max(W, H) * 0.62, Math.max(W, H) * 0.62, [[0, "rgba(30,84,190,0.30)"], [0.5, "rgba(18,48,128,0.13)"], [1, "rgba(0,0,0,0)"]]);
    ellipseGlow(g, cx + W * 0.28, hy + H * 0.02, Math.max(W, H) * 0.55, Math.max(W, H) * 0.55, [[0, "rgba(170,36,66,0.20)"], [0.5, "rgba(96,20,44,0.08)"], [1, "rgba(0,0,0,0)"]]);
    // halo close behind hair
    ellipseGlow(g, X(-0.05), Y(0.28), scale * 1.16, scale * 1.08, [[0, "rgba(84,166,255,0.16)"], [0.6, "rgba(38,86,190,0.07)"], [1, "rgba(0,0,0,0)"]]);
    ellipseGlow(g, X(0.45), Y(0.25), scale * 0.82, scale * 0.8, [[0, "rgba(255,88,108,0.13)"], [1, "rgba(0,0,0,0)"]]);

    // faint static dust in the backdrop
    const srnd = rng(77);
    g.save();
    for (let i = 0; i < (LOW ? 26 : 46); i++) {
      const x = srnd() * W, y = srnd() * H, a = 0.05 + srnd() * 0.16;
      g.fillStyle = "rgba(170,214,255," + a.toFixed(3) + ")";
      g.beginPath(); g.arc(x, y, 0.4 + srnd() * 0.7, 0, TAU); g.fill();
    }
    g.restore();

    drawDiscLayer(g);
  }

  function drawDiscLayer(g) {
    const dx = X(0), dy = Y(YDISC), R = RDISC * scale, ry = R * DISC_RY, T = DISC_T * scale;
    const ringGrad = g.createLinearGradient(dx - R, 0, dx + R, 0);
    ringGrad.addColorStop(0, "#4dc4ff");
    ringGrad.addColorStop(0.38, "#8fe4ff");
    ringGrad.addColorStop(0.5, "#d9f7ff");
    ringGrad.addColorStop(0.64, "#ffa3aa");
    ringGrad.addColorStop(1, "#ff4e60");

    // pool of light under the disc
    ellipseGlow(g, dx, dy + T + ry * 0.55, R * 1.75, R * 0.62, [[0, "rgba(78,170,255,0.26)"], [0.45, "rgba(44,96,200,0.10)"], [1, "rgba(0,0,0,0)"]]);
    ellipseGlow(g, dx + R * 0.4, dy + T + ry * 0.5, R * 0.9, R * 0.34, [[0, "rgba(255,84,104,0.14)"], [1, "rgba(0,0,0,0)"]]);

    // side skirt of the plinth
    g.save();
    g.fillStyle = "rgba(2,4,10,0.92)";
    g.beginPath();
    g.ellipse(dx, dy + T, R, ry, 0, 0, TAU);
    g.fill();
    g.restore();
    const sideGrad = g.createLinearGradient(dx - R, 0, dx + R, 0);
    sideGrad.addColorStop(0, "rgba(22,62,128,0.9)");
    sideGrad.addColorStop(0.35, "rgba(10,22,44,0.95)");
    sideGrad.addColorStop(0.65, "rgba(14,22,38,0.95)");
    sideGrad.addColorStop(1, "rgba(96,22,40,0.9)");
    g.fillStyle = sideGrad;
    g.beginPath();
    g.ellipse(dx, dy + T, R, ry, 0, 0, Math.PI);
    g.lineTo(dx - R, dy);
    g.lineTo(dx - R, dy + T);
    g.closePath(); g.fill();
    g.beginPath();
    g.ellipse(dx, dy + T, R, ry, 0, Math.PI, TAU);
    g.lineTo(dx + R, dy);
    g.lineTo(dx + R, dy + T);
    g.closePath(); g.fill();
    // lower rim light
    g.strokeStyle = ringGrad;
    g.globalAlpha = 0.5;
    g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(dx, dy + T, R, ry, 0, 0.08, Math.PI - 0.08); g.stroke();
    g.globalAlpha = 1;

    // top face
    g.save();
    const topGrad = g.createLinearGradient(dx - R, 0, dx + R, 0);
    topGrad.addColorStop(0, "#0a162c");
    topGrad.addColorStop(0.45, "#060b18");
    topGrad.addColorStop(0.58, "#090a14");
    topGrad.addColorStop(1, "#150a12");
    g.fillStyle = topGrad;
    g.beginPath(); g.ellipse(dx, dy, R, ry, 0, 0, TAU); g.fill();
    g.restore();

    // concentric luminous rings
    const rings = [[0.995, 0.95, 2.4], [0.91, 0.72, 1.1], [0.76, 0.55, 0.9], [0.46, 0.72, 1.3]];
    g.strokeStyle = ringGrad;
    for (const [rad, alpha, lw] of rings) {
      g.globalAlpha = alpha;
      g.lineWidth = lw;
      g.beginPath(); g.ellipse(dx, dy, R * rad, ry * rad, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
    // chunky armor plates around the rim
    const plates = 12;
    const pstep = TAU / plates;
    for (let k = 0; k < plates; k++) {
      const mid = (k + 0.5) * pstep;
      const col = mix(CY, CR, smooth(-0.5, 0.5, Math.cos(mid)));
      g.strokeStyle = "rgba(4,8,18,0.85)";
      g.lineWidth = 6.4;
      g.beginPath(); g.ellipse(dx, dy, R * 0.952, ry * 0.952, 0, k * pstep + 0.075, (k + 1) * pstep - 0.075); g.stroke();
      g.strokeStyle = rgba(col, 0.58);
      g.lineWidth = 3.4;
      g.beginPath(); g.ellipse(dx, dy, R * 0.952, ry * 0.952, 0, k * pstep + 0.1, (k + 1) * pstep - 0.1); g.stroke();
    }

    // segmented outer bands
    const segs = LOW ? 24 : 32;
    for (let pass = 0; pass < 2; pass++) {
      const rad = pass === 0 ? 0.855 : 0.7;
      const lw = pass === 0 ? 3.8 : 2.1;
      const step = TAU / segs;
      for (let k = 0; k < segs; k++) {
        const mid = (k + 0.5) * step;
        const xc = Math.cos(mid);
        const col = mix(CY, CR, smooth(-0.5, 0.5, xc));
        g.strokeStyle = rgba(col, pass === 0 ? 0.8 : 0.62);
        g.lineWidth = lw;
        g.beginPath();
        g.ellipse(dx, dy, R * rad, ry * rad, 0, k * step + 0.032, (k + 1) * step - 0.032);
        g.stroke();
      }
    }

    // radial ticks around the outer band
    for (let k = 0; k < (LOW ? 28 : 40); k++) {
      const a = (k / (LOW ? 28 : 40)) * TAU;
      const xc = Math.cos(a);
      const col = mix(CY, CR, smooth(-0.5, 0.5, xc));
      g.strokeStyle = rgba(col, k % 5 === 0 ? 0.72 : 0.3);
      g.lineWidth = k % 5 === 0 ? 1.4 : 0.8;
      g.beginPath();
      g.moveTo(dx + Math.cos(a) * R * 0.905, dy + Math.sin(a) * ry * 0.905);
      g.lineTo(dx + Math.cos(a) * R * 0.95, dy + Math.sin(a) * ry * 0.95);
      g.stroke();
    }

    // core lens and inner rings
    ellipseGlow(g, dx, dy, R * 0.44, R * 0.19, [[0, "rgba(236,252,255,0.96)"], [0.22, "rgba(144,226,255,0.8)"], [0.55, "rgba(48,130,255,0.32)"], [1, "rgba(0,0,0,0)"]]);
    ellipseGlow(g, dx + R * 0.1, dy, R * 0.2, R * 0.1, [[0, "rgba(255,150,160,0.42)"], [1, "rgba(0,0,0,0)"]]);
    g.strokeStyle = rgba(WH, 0.52);
    g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(dx, dy, R * 0.24, ry * 0.24, 0, 0, TAU); g.stroke();
    g.strokeStyle = ringGrad;
    g.globalAlpha = 0.85; g.lineWidth = 2.0;
    g.beginPath(); g.ellipse(dx, dy, R * 0.16, ry * 0.16, 0, 0, TAU); g.stroke();
    g.globalAlpha = 1;

    // notches on the front lip of the plinth
    g.strokeStyle = ringGrad;
    g.globalAlpha = 0.7; g.lineWidth = 1.3;
    for (const xx of [-0.112, -0.058, 0.058, 0.112]) {
      g.beginPath();
      g.moveTo(dx + R * xx, dy + ry * Math.sqrt(Math.max(0, 1 - xx * xx)) - 1);
      g.lineTo(dx + R * xx, dy + ry * Math.sqrt(Math.max(0, 1 - xx * xx)) + T * 0.7);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  /* ── figure layer: neck, shoulders and shirt ─────────────────── */
  function drawBust(g) {
    const left = X(-1.0), right = X(1.0);
    const base = g.createLinearGradient(left, 0, right, 0);
    base.addColorStop(0, "rgba(26,84,176,0.30)");
    base.addColorStop(0.45, "rgba(14,32,72,0.26)");
    base.addColorStop(0.62, "rgba(44,18,38,0.24)");
    base.addColorStop(1, "rgba(148,34,58,0.28)");
    g.fillStyle = base;
    g.beginPath();
    g.moveTo(X(BUST_V[0][0].x), Y(BUST_V[0][0].y));
    for (let r = 0; r < BUST_V.length; r++) g.lineTo(X(-BUST_ROWS[r][1]), Y(BUST_ROWS[r][0]));
    for (let r = BUST_V.length - 1; r >= 0; r--) g.lineTo(X(BUST_ROWS[r][1]), Y(BUST_ROWS[r][0]));
    g.closePath(); g.fill();

    const light = (() => { const l = [-0.34, 0.42, 0.84]; const n = Math.hypot(l[0], l[1], l[2]); return [l[0] / n, l[1] / n, l[2] / n]; })();
    const tri = (a, b, cc) => {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = cc.x - a.x, vy = cc.y - a.y, vz = cc.z - a.z;
      let nx = -(uy * vz - uz * vy), ny = -(uz * vx - ux * vz), nz = -(ux * vy - uy * vx);
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const diff = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
      const mx = (a.x + b.x + cc.x) / 3, my = (a.y + b.y + cc.y) / 3;
      const col = skinDeep(mx);
      const lum = 0.68 + 0.55 * diff;
      g.fillStyle = rgba({ r: col.r * lum, g: col.g * lum, b: col.b * lum }, 0.08 + 0.14 * diff);
      g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.lineTo(X(cc.x), Y(cc.y)); g.closePath(); g.fill();
      return diff;
    };
    const edge = (a, b, alpha) => {
      const mx = (a.x + b.x) / 2;
      g.strokeStyle = rgba(skinColor(mx), alpha);
      g.lineWidth = clamp(scale * 0.0058, 0.45, 0.8);
      g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.stroke();
    };
    g.lineJoin = "round";
    for (let r = 0; r < BUST_V.length - 1; r++) {
      for (let cc = 0; cc < BUST_COLS - 1; cc++) {
        const a = BUST_V[r][cc], b = BUST_V[r][cc + 1], d = BUST_V[r + 1][cc], e = BUST_V[r + 1][cc + 1];
        tri(a, b, d); tri(b, e, d);
        const fadeY = 1 - 0.55 * smooth(-1.02, -1.4, a.y);
        edge(a, b, 0.30 * fadeY); edge(a, d, 0.26 * fadeY);
        if ((r + cc) & 1) edge(b, d, 0.22 * fadeY); else edge(a, e, 0.22 * fadeY);
      }
    }
    // collar and seams
    g.lineCap = "round";
    const collar = (off, alpha, lw) => {
      const pts = [[-0.3, -0.895], [-0.259, -0.985 - off], [-0.14, -1.06 - off], [0, -1.085 - off], [0.14, -1.06 - off], [0.259, -0.985 - off], [0.3, -0.895]];
      const s = sampleSpline(pts, 12);
      g.strokeStyle = rgba(WH, alpha);
      g.lineWidth = lw;
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
    };
    collar(0.0, 0.62, clamp(scale * 0.013, 1.0, 1.7));
    collar(0.032, 0.34, clamp(scale * 0.007, 0.7, 1.0));
    const seam = (pts, alpha, lw) => {
      const s = sampleSpline(pts, 8);
      g.strokeStyle = rgba(WH, alpha); g.lineWidth = lw;
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
    };
    const lw1 = clamp(scale * 0.008, 0.7, 1.1);
    seam([[-0.32, -0.94], [-0.55, -1.0], [-0.82, -1.09], [-0.99, -1.16]], 0.38, lw1);
    seam([[0.32, -0.94], [0.55, -1.0], [0.82, -1.09], [0.99, -1.16]], 0.38, lw1);
    seam([[-0.18, -0.78], [-0.11, -0.9], [-0.08, -0.98]], 0.28, lw1 * 0.85);
    seam([[0.18, -0.78], [0.11, -0.9], [0.08, -0.98]], 0.28, lw1 * 0.85);
    seam([[-0.55, -1.07], [-0.48, -1.2], [-0.42, -1.33]], 0.22, lw1);
    seam([[0.6, -1.08], [0.52, -1.21], [0.48, -1.33]], 0.22, lw1);
    seam([[-0.6, -1.21], [-0.36, -1.26], [-0.14, -1.25]], 0.18, lw1);
    seam([[0.58, -1.24], [0.34, -1.28], [0.12, -1.27]], 0.18, lw1);

    // dissolve the lower bust into the projector beam
    g.save();
    g.globalCompositeOperation = "destination-out";
    const fade = g.createLinearGradient(0, Y(-1.03), 0, Y(-1.36));
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = fade;
    g.fillRect(0, Y(-1.03), W, Math.max(0, Y(-1.4) - Y(-1.03)) + 2);
    g.restore();
  }

  /* ── hair: dark mass, then hundreds of fine curved strands ───── */
  function drawHairMass(g) {
    const pts = [[0.02, 1.18], [-0.22, 1.25], [-0.5, 1.22], [-0.76, 1.09], [-0.97, 0.89], [-1.05, 0.63], [-0.98, 0.39], [-1.02, 0.21], [-0.87, 0.05], [-0.7, -0.12], [-0.57, 0.0], [-0.52, 0.2], [-0.4, 0.45], [-0.2, 0.68], [0.02, 0.8], [0.24, 0.68], [0.44, 0.4], [0.58, 0.1], [0.72, -0.08], [0.86, -0.05], [0.99, 0.16], [0.96, 0.4], [1.02, 0.6], [0.92, 0.82], [0.68, 1.04], [0.4, 1.16], [0.18, 1.18], [0.02, 1.18]];
    const s = sampleSpline(pts, 10);
    const gr = g.createLinearGradient(X(-0.95), 0, X(0.95), 0);
    gr.addColorStop(0, "rgba(22,86,186,0.42)");
    gr.addColorStop(0.38, "rgba(12,32,74,0.5)");
    gr.addColorStop(0.56, "rgba(10,16,36,0.52)");
    gr.addColorStop(0.74, "rgba(58,16,32,0.46)");
    gr.addColorStop(1, "rgba(150,28,52,0.42)");
    g.fillStyle = gr;
    g.beginPath();
    s.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))));
    g.closePath(); g.fill();
  }

  const LW_BASE = () => clamp(scale * 0.0062, 0.48, 0.9);

  function drawLock(g, entry, seed) {
    const lock = entry.lock, base = entry.base, norm = entry.norm, n = base.length;
    const rnd = rng(seed);
    const cool = lock.cool > 0.5;
    g.save();
    g.lineCap = "round"; g.lineJoin = "round";
    // soft body of light behind the bundle gives the mane volume
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = rgba(cool ? CY2 : CR2, 0.022 * (lock.alpha || 1));
    g.lineWidth = Math.max(3, lock.width * scale * 1.22);
    g.beginPath();
    for (let i = 0; i < n; i++) { const px = X(base[i].x), py = Y(base[i].y); if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
    g.strokeStyle = rgba(cool ? CY2 : CR2, 0.05 * (lock.alpha || 1));
    g.lineWidth = Math.max(2, lock.width * scale * 0.84);
    g.stroke();
    g.globalCompositeOperation = "source-over";

    const lwBase = LW_BASE();
    const count = Math.max(4, Math.round(lock.count * (LOW ? 1.15 : 1.6)));
    for (let j = 0; j < count; j++) {
      const f = count > 1 ? (j / (count - 1)) * 2 - 1 : 0;
      const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd(), r6 = rnd();
      const offset = f * lock.width * (0.58 + 0.42 * r1);
      const amp = (lock.wave || 0.02) * (0.55 + 0.9 * r2);
      const freq = (lock.freq || 1.5) * (0.8 + 0.5 * r3);
      const ph = r5 * TAU;
      const tStart = 0.0 + 0.28 * r6;
      const tEnd = 0.72 + 0.28 * r4;
      const envPow = 0.4 + 0.36 * r3;
      const isWarm = r2 > lock.cool;
      const pal = isWarm ? PAL.warm : PAL.cool;
      const col = r5 < 0.14 ? WH : pal[Math.floor(r3 * pal.length) % pal.length];
      const alpha = (0.26 + 0.46 * r4) * (lock.alpha || 1);
      const lw = lwBase * (0.44 + 0.62 * r6) * (lock.weight || 1);
      g.strokeStyle = rgba(col, alpha);
      g.lineWidth = lw;
      g.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        const s = i / (n - 1);
        if (s < tStart || s > tEnd) continue;
        const u = (s - tStart) / (tEnd - tStart);
        const env = 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), envPow);
        const wave = amp * (Math.sin(s * freq * TAU + ph) * 0.72 + Math.sin(s * freq * TAU * 0.52 + ph * 1.6) * 0.34) * Math.pow(s, 1.05) * env;
        const tipEnv = Math.pow(Math.max(0, (s - 0.66) / 0.34), 2);
        const tip = (lock.tip || 0.03) * tipEnv * Math.sin(s * freq * TAU * 2.3 + ph * 1.4) * (0.4 + 0.6 * Math.abs(f));
        const off = offset * env + wave + tip;
        const px = X(base[i].x + norm[i].x * off), py = Y(base[i].y + norm[i].y * off);
        if (!started) { g.moveTo(px, py); started = true; } else g.lineTo(px, py);
      }
      if (started) g.stroke();
    }
    g.restore();
  }

  function drawHairSet(g, list, seedBase) {
    list.forEach((entry, i) => drawLock(g, entry, seedBase + i * 53));
  }

  /* ── dense shaded triangle mesh for the face ─────────────────── */
  function meshColor(x) {
    return mix({ r: 110, g: 216, b: 255 }, { r: 255, g: 126, b: 138 }, smooth(0.02, 0.6, x));
  }

  function drawFaceMesh(g) {
    const rows = FV.length, cols = COLS;
    // translucent volume behind the triangles
    const under = g.createLinearGradient(X(-0.68), 0, X(0.68), 0);
    under.addColorStop(0, "rgba(18,66,138,0.3)");
    under.addColorStop(0.42, "rgba(10,30,68,0.3)");
    under.addColorStop(0.62, "rgba(26,16,36,0.28)");
    under.addColorStop(1, "rgba(104,24,40,0.3)");
    g.fillStyle = under;
    g.beginPath();
    g.moveTo(X(FV[0][0].x), Y(FV[0][0].y));
    for (let r = 0; r < rows; r++) g.lineTo(X(FV[r][0].x), Y(FV[r][0].y));
    for (let r = rows - 1; r >= 0; r--) g.lineTo(X(FV[r][cols - 1].x), Y(FV[r][cols - 1].y));
    g.closePath(); g.fill();

    const L = (() => { const l = [-0.68, 0.42, 0.6]; const n = Math.hypot(l[0], l[1], l[2]); return [l[0] / n, l[1] / n, l[2] / n]; })();
    const H = (() => { const h = [L[0], L[1], L[2] + 1]; const n = Math.hypot(h[0], h[1], h[2]); return [h[0] / n, h[1] / n, h[2] / n]; })();
    function triFill(a, b, cc) {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = cc.x - a.x, vy = cc.y - a.y, vz = cc.z - a.z;
      let nx = -(uy * vz - uz * vy), ny = -(uz * vx - ux * vz), nz = -(ux * vy - uy * vx);
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const spec = Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), 18);
      const mx = (a.x + b.x + cc.x) / 3;
      const base = skinColor(mx);
      const rim = Math.max(0, nx * 0.72 + ny * 0.06 + nz * 0.32);
      const nd = Math.pow(diff, 1.2);
      const my = (a.y + b.y + cc.y) / 3, mz = (a.z + b.z + cc.z) / 3;
      const facet = ((Math.sin(mx * 12.9898 + my * 78.233 + mz * 37.719) * 43758.5453) % 1 + 1) % 1 - 0.5;
      // ambient occlusion in sockets, nose creases, under the lip and along the sides
      let ao = 1;
      ao -= 0.4 * (gauss(mx, -0.236, 0.115) + gauss(mx, 0.236, 0.115)) * gauss(my, 0.238, 0.062);
      ao -= 0.3 * (gauss(mx, -0.1, 0.042) + gauss(mx, 0.1, 0.042)) * gauss(my, -0.145, 0.06);
      ao -= 0.3 * gauss(mx, 0, 0.04) * gauss(my, -0.205, 0.035);
      ao -= 0.28 * gauss(mx, 0, 0.14) * gauss(my, -0.445, 0.032);
      ao -= 0.26 * (gauss(mx, -0.56, 0.1) + gauss(mx, 0.56, 0.1)) * gauss(my, -0.03, 0.36);
      ao = clamp(ao, 0.36, 1);
      // a narrow cast shadow from the nose onto the right cheek
      ao -= 0.14 * gauss(mx - 0.13, 0, 0.055) * gauss(my, -0.03, 0.2);
      const key = 1.06 - 0.3 * smooth(-0.05, 0.62, mx);
      const lum = (0.22 + 1.12 * nd + 0.66 * spec + (mx > 0.05 ? 0.34 * rim * rim : 0) + facet * 0.14) * ao * key;
      g.fillStyle = rgba({ r: base.r * lum + 255 * 0.34 * spec, g: base.g * lum + 255 * 0.34 * spec, b: base.b * lum + 255 * 0.34 * spec }, clamp((0.2 + 0.42 * nd + 0.16 * spec) * ao, 0.14, 0.76));
      g.beginPath();
      g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.lineTo(X(cc.x), Y(cc.y));
      g.closePath(); g.fill();
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let cc = 0; cc < cols - 1; cc++) {
        const a = FV[r][cc], b = FV[r][cc + 1], d = FV[r + 1][cc], e = FV[r + 1][cc + 1];
        triFill(a, b, d); triFill(b, e, d);
      }
    }

    // wire edges grouped into palette and brightness buckets
    const buckets = new Map();
    const addEdge = (a, b, boost) => {
      const ax = (a.x + b.x) / 2, az = (a.z + b.z) / 2;
      let alpha = 0.5 + 0.17 * Math.exp(-Math.pow(ax / 0.34, 2)) + 0.13 * Math.max(0, az - 0.35) + boost;
      // lines dim on the shadow side so the mesh follows the sculpted light
      alpha *= 0.62 + 0.4 * (1 - smooth(-0.1, 0.62, ax));
      if (Math.abs(ax) > 0.54) alpha += 0.14;
      alpha = clamp(alpha, 0.2, 1);
      const tier = Math.round((alpha - 0.38) / 0.18);
      const bin = Math.round(clamp(ax, -0.7, 0.7) / 0.7 * 8);
      const key = bin + "_" + tier;
      let path = buckets.get(key);
      if (!path) { path = new Path2D(); buckets.set(key, path); }
      path.moveTo(X(a.x), Y(a.y)); path.lineTo(X(b.x), Y(b.y));
    };
    for (let r = 0; r < rows; r++) {
      for (let cc = 0; cc < cols; cc++) {
        if (cc < cols - 1) addEdge(FV[r][cc], FV[r][cc + 1], 0);
        if (r < rows - 1) addEdge(FV[r][cc], FV[r + 1][cc], 0);
        if (r < rows - 1 && cc < cols - 1) {
          if ((r + cc) & 1) addEdge(FV[r][cc + 1], FV[r + 1][cc], -0.03);
          else addEdge(FV[r][cc], FV[r + 1][cc + 1], -0.03);
        }
      }
    }
    g.save();
    g.lineCap = "round";
    g.lineWidth = clamp(scale * 0.0105, 0.78, 1.28);
    for (const [key, path] of buckets) {
      const parts = key.split("_");
      const bin = +parts[0], tier = +parts[1];
      const mx = (bin / 8) * 0.7;
      g.strokeStyle = rgba(meshColor(mx), clamp(0.48 + tier * 0.17, 0, 1));
      g.stroke(path);
    }
    g.restore();

    // outline of the face (left temple, jaw and chin)
    const hotGrad = g.createLinearGradient(X(-0.72), 0, X(0.72), 0);
    hotGrad.addColorStop(0, "#8fe9ff");
    hotGrad.addColorStop(0.36, "#54c8ff");
    hotGrad.addColorStop(0.5, "#e2faff");
    hotGrad.addColorStop(0.68, "#ff96a0");
    hotGrad.addColorStop(1, "#ff4d5f");
    g.save();
    g.strokeStyle = hotGrad;
    g.shadowColor = "rgba(140,220,255,0.6)";
    g.shadowBlur = scale * 0.035;
    g.lineWidth = clamp(scale * 0.0095, 0.95, 1.5);
    g.globalAlpha = 0.62;
    g.beginPath();
    for (let r = 0; r < rows; r++) { const p = FV[r][0]; if (r) g.lineTo(X(p.x), Y(p.y)); else g.moveTo(X(p.x), Y(p.y)); }
    for (let cc = 1; cc < cols; cc++) { const p = FV[rows - 1][cc]; g.lineTo(X(p.x), Y(p.y)); }
    for (let r = rows - 2; r >= 0; r--) { const p = FV[r][cols - 1]; g.lineTo(X(p.x), Y(p.y)); }
    g.stroke();
    g.restore();
    return hotGrad;
  }

  /* ── facial features drawn over the mesh ─────────────────────── */
  function drawFaceFeatures(g, hotGrad) {
    const lw = clamp(scale * 0.0082, 0.7, 1.15);
    const hot = (pts, alpha, width, steps) => {
      const s = sampleSpline(pts, steps || 9);
      g.save();
      g.strokeStyle = hotGrad; g.lineWidth = width; g.globalAlpha = alpha; g.lineCap = "round";
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
      g.restore();
    };
    const arc = (x0, y0, x1, y1, cx2, cy2, alpha, width, steps) => {
      const pts = []; for (let i = 0; i <= (steps || 14); i++) { const t = i / (steps || 14); const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t; pts.push([a * x0 + b * cx2 + d * x1, a * y0 + b * cy2 + d * y1]); }
      const s = pts;
      g.save(); g.strokeStyle = hotGrad; g.lineWidth = width; g.globalAlpha = alpha; g.lineCap = "round";
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke(); g.restore();
    };
    const hotArc = arc;

    // soft painted shadows and highlights that make the planes read at small size
    const soft = (x, y, rx, ry, rot, color) => {
      g.save(); g.translate(X(x), Y(y)); g.rotate(rot || 0);
      g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, scale * rx, scale * ry, 0, 0, TAU); g.fill(); g.restore();
    };
    for (const sgn of [-1, 1]) soft(sgn * 0.24, 0.275, 0.085, 0.026, sgn * 0.1, "rgba(4,8,22,0.36)");
    soft(0.108, -0.055, 0.045, 0.115, 0.08, "rgba(4,8,22,0.34)");
    soft(-0.105, -0.045, 0.034, 0.1, -0.06, "rgba(4,8,22,0.2)");
    soft(0, -0.216, 0.075, 0.022, 0, "rgba(3,6,18,0.48)");
    soft(0, -0.443, 0.085, 0.018, 0, "rgba(3,6,18,0.36)");
    soft(-0.34, 0.01, 0.11, 0.07, -0.2, "rgba(214,244,255,0.12)");
    soft(0.36, 0.0, 0.1, 0.065, 0.25, "rgba(255,214,218,0.1)");
    soft(-0.006, -0.105, 0.03, 0.036, 0, "rgba(226,248,255,0.18)");

    // cheekbone, jaw and nasolabial accents
    hot([[-0.61, 0.10], [-0.5, 0.01], [-0.34, -0.055], [-0.2, -0.1]], 0.34, lw * 0.9);
    hot([[0.61, 0.10], [0.5, 0.01], [0.34, -0.055], [0.2, -0.1]], 0.34, lw * 0.9);
    hot([[-0.5, -0.2], [-0.45, -0.4], [-0.34, -0.575], [-0.18, -0.71], [0, -0.75]], 0.42, lw);
    hot([[0.5, -0.2], [0.45, -0.4], [0.34, -0.575], [0.18, -0.71], [0, -0.75]], 0.42, lw);
    hot([[-0.16, -0.19], [-0.19, -0.27], [-0.225, -0.35]], 0.24, lw * 0.85);
    hot([[0.16, -0.19], [0.19, -0.27], [0.225, -0.35]], 0.24, lw * 0.85);

    // eyes
    for (const sgn of [-1, 1]) {
      const ex = sgn * 0.238, ey = 0.222;
      const upper = [[ex - 0.099, ey - 0.004], [ex - 0.054, ey + 0.031], [ex, ey + 0.041], [ex + 0.054, ey + 0.031], [ex + 0.099, ey - 0.004]];
      const lower = [[ex - 0.099, ey - 0.004], [ex - 0.054, ey - 0.029], [ex, ey - 0.035], [ex + 0.054, ey - 0.029], [ex + 0.099, ey - 0.004]];
      const up = sampleSpline(upper, 8), lo = sampleSpline(lower, 8);
      const eyePath = new Path2D();
      up.forEach((p, i) => (i ? eyePath.lineTo(X(p.x), Y(p.y)) : eyePath.moveTo(X(p.x), Y(p.y))));
      for (let i = lo.length - 1; i >= 0; i--) eyePath.lineTo(X(lo[i].x), Y(lo[i].y));
      eyePath.closePath();
      g.save();
      g.fillStyle = "rgba(190,226,255,0.09)";
      g.fill(eyePath);
      g.fillStyle = "rgba(3,7,18,0.84)";
      g.fill(eyePath);
      g.clip(eyePath);
      // iris
      const ix = ex, iy = ey + 0.001;
      const irisCol = sgn < 0 ? { r: 128, g: 220, b: 255 } : { r: 255, g: 164, b: 170 };
      const ig = g.createRadialGradient(X(ix), Y(iy), 0, X(ix), Y(iy), scale * 0.05);
      ig.addColorStop(0, "rgba(4,9,22,0.96)");
      ig.addColorStop(0.34, "rgba(4,9,22,0.94)");
      ig.addColorStop(0.42, rgba({ r: irisCol.r * 0.55, g: irisCol.g * 0.55, b: irisCol.b * 0.55 }, 0.94));
      ig.addColorStop(0.78, rgba(irisCol, 0.94));
      ig.addColorStop(1, "rgba(6,14,30,0.88)");
      g.fillStyle = ig;
      g.beginPath(); g.arc(X(ix), Y(iy), scale * 0.05, 0, TAU); g.fill();
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * TAU + 0.12;
        g.strokeStyle = rgba(WH, 0.28 + 0.16 * (k % 2));
        g.lineWidth = Math.max(0.5, lw * 0.55);
        g.beginPath();
        g.moveTo(X(ix + Math.cos(a) * 0.019), Y(iy + Math.sin(a) * 0.019));
        g.lineTo(X(ix + Math.cos(a) * 0.042), Y(iy + Math.sin(a) * 0.042));
        g.stroke();
      }
      g.strokeStyle = rgba(WH, 0.75); g.lineWidth = lw * 0.9;
      g.beginPath(); g.arc(X(ix), Y(iy), scale * 0.045, 0, TAU); g.stroke();
      g.fillStyle = "rgba(2,4,10,0.96)";
      g.beginPath(); g.arc(X(ix), Y(iy), scale * 0.019, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,0.95)";
      g.beginPath(); g.arc(X(ix - 0.013), Y(iy + 0.012), scale * 0.0075, 0, TAU); g.fill();
      g.fillStyle = rgba(irisCol, 0.7);
      g.beginPath(); g.arc(X(ix + 0.015), Y(iy - 0.015), scale * 0.004, 0, TAU); g.fill();
      g.restore();
      // lids
      g.save();
      g.strokeStyle = hotGrad; g.lineCap = "round";
      g.lineWidth = lw * 1.35; g.globalAlpha = 0.88;
      g.beginPath(); up.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
      g.strokeStyle = rgba(sgn < 0 ? CY : CR, 0.55); g.lineWidth = lw * 0.8; g.globalAlpha = 0.75;
      g.beginPath(); lo.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
      g.restore();
      hot([[ex - 0.094, ey + 0.062], [ex - 0.032, ey + 0.092], [ex + 0.048, ey + 0.084], [ex + 0.098, ey + 0.05]], 0.42, lw * 0.9);
      // outer lashes
      for (let k = 0; k < 5; k++) {
        const ox = sgn < 0 ? ex - 0.094 - k * 0.008 : ex + 0.094 + k * 0.008;
        const oy = ey + 0.006 + k * 0.008;
        g.strokeStyle = rgba(WH, 0.48); g.lineWidth = lw * 0.65;
        g.beginPath(); g.moveTo(X(ox), Y(oy)); g.lineTo(X(ox + sgn * 0.024), Y(oy + 0.024)); g.stroke();
      }
    }

    // thick straight eyebrows built from many short hairs
    const browRnd = rng(1207);
    for (const pts of [[[-0.445, 0.322], [-0.33, 0.35], [-0.2, 0.366], [-0.09, 0.348]], [[0.445, 0.322], [0.33, 0.35], [0.2, 0.366], [0.09, 0.348]]]) {
      const s = sampleSpline(pts, 14);
      const n = s.length;
      // dark body under the glowing hairs so the brows read thick
      g.save();
      g.globalAlpha = 0.42; g.strokeStyle = "rgba(5,9,22,0.9)";
      g.lineWidth = clamp(scale * 0.021, 2.0, 3.4); g.lineCap = "round";
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
      g.globalAlpha = 0.28;
      g.strokeStyle = pts[0][0] < 0 ? CY2 : CR2;
      g.lineWidth = clamp(scale * 0.044, 3.8, 7.2);
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
      g.restore();
      const colBase = pts[0][0] < 0 ? CY : CR;
      for (let k = 0; k < 88; k++) {
        const fi = 0.04 + browRnd() * 0.9;
        const i = Math.min(n - 2, Math.floor(fi * (n - 1)));
        const fr = fi * (n - 1) - i;
        const bx = lerp(s[i].x, s[i + 1].x, fr), by = lerp(s[i].y, s[i + 1].y, fr);
        const tx = s[i + 1].x - s[i].x, ty = s[i + 1].y - s[i].y;
        const tl = Math.hypot(tx, ty) || 1;
        const side = browRnd() < 0.5 ? -1 : 1;
        const off = side * browRnd() * 0.027;
        const len = 0.036 + browRnd() * 0.032;
        const ang = Math.atan2(ty / tl, tx / tl) + side * 0.35 + (browRnd() - 0.5) * 0.3;
        g.strokeStyle = rgba(browRnd() < 0.26 ? WH : colBase, 0.5 + browRnd() * 0.4);
        g.lineWidth = lw * (0.65 + browRnd() * 0.5);
        g.beginPath();
        g.moveTo(X(bx - tx / tl * len * 0.5), Y(by - ty / tl * len * 0.5 + off));
        g.lineTo(X(bx + Math.cos(ang) * len), Y(by + Math.sin(ang) * len + off));
        g.stroke();
      }
    }

    // nose: soft shadow on the flanks, then bridge, wings, nostrils and tip highlight
    for (const sgn of [-1, 1]) {
      g.save();
      g.strokeStyle = "rgba(4,8,22,0.34)"; g.lineCap = "round"; g.lineWidth = lw * 2.3;
      g.beginPath();
      g.moveTo(X(sgn * 0.092), Y(0.31)); g.quadraticCurveTo(X(sgn * 0.105), Y(0.1), X(sgn * 0.14), Y(-0.08));
      g.stroke();
      g.strokeStyle = "rgba(4,8,22,0.32)"; g.lineWidth = lw * 1.9;
      g.beginPath(); g.moveTo(X(sgn * 0.12), Y(-0.155)); g.quadraticCurveTo(X(sgn * 0.175), Y(-0.19), X(sgn * 0.135), Y(-0.222)); g.stroke();
      g.restore();
    }
    hot([[-0.06, 0.3], [-0.062, 0.18], [-0.074, 0.06], [-0.094, -0.03], [-0.118, -0.1], [-0.128, -0.152]], 0.42, lw * 0.86);
    hot([[0.06, 0.3], [0.062, 0.18], [0.074, 0.06], [0.094, -0.03], [0.118, -0.1], [0.128, -0.152]], 0.42, lw * 0.86);
    hot([[-0.13, -0.108], [-0.158, -0.135], [-0.152, -0.17], [-0.11, -0.19]], 0.62, lw * 1.05, 8);
    hot([[0.13, -0.108], [0.158, -0.135], [0.152, -0.17], [0.11, -0.19]], 0.62, lw * 1.05, 8);
    hot([[-0.105, -0.19], [-0.055, -0.196], [0, -0.201], [0.055, -0.196], [0.105, -0.19]], 0.68, lw * 1.1);
    for (const sgn of [-1, 1]) {
      g.save();
      g.translate(X(sgn * 0.078), Y(-0.184));
      g.rotate(sgn * 0.28);
      g.fillStyle = "rgba(2,5,14,0.8)";
      g.beginPath(); g.ellipse(0, 0, scale * 0.028, scale * 0.01, 0, 0, TAU); g.fill();
      g.strokeStyle = hotGrad; g.globalAlpha = 0.58; g.lineWidth = lw * 0.75;
      g.beginPath(); g.ellipse(0, 0, scale * 0.03, scale * 0.0115, 0, 0.15, Math.PI - 0.15); g.stroke();
      g.restore();
    }
    hot([[-0.028, -0.088], [0, -0.073], [0.03, -0.088]], 0.6, lw * 0.9, 8);
    hot([[0, 0.26], [0, 0.08], [0.004, -0.03]], 0.36, lw * 0.95, 8);

    // full lips with a defined cupid's bow
    const upTop = [[-0.218, -0.354], [-0.15, -0.336], [-0.066, -0.313], [0, -0.329], [0.066, -0.313], [0.15, -0.336], [0.218, -0.354]];
    const lowBot = [[-0.218, -0.354], [-0.155, -0.376], [-0.078, -0.405], [0, -0.416], [0.078, -0.405], [0.155, -0.376], [0.218, -0.354]];
    const mouthMid = [[-0.218, -0.354], [-0.13, -0.346], [-0.05, -0.349], [0, -0.351], [0.05, -0.349], [0.13, -0.346], [0.218, -0.354]];
    const sTop = sampleSpline(upTop, 10), sBot = sampleSpline(lowBot, 10), sMid = sampleSpline(mouthMid, 10);
    const lipPath = new Path2D();
    sTop.forEach((p, i) => (i ? lipPath.lineTo(X(p.x), Y(p.y)) : lipPath.moveTo(X(p.x), Y(p.y))));
    for (let i = sBot.length - 1; i >= 0; i--) lipPath.lineTo(X(sBot[i].x), Y(sBot[i].y));
    lipPath.closePath();
    g.save();
    const lg = g.createLinearGradient(X(-0.21), 0, X(0.21), 0);
    lg.addColorStop(0, "rgba(140,180,255,0.22)");
    lg.addColorStop(0.42, "rgba(255,126,168,0.28)");
    lg.addColorStop(1, "rgba(255,88,108,0.31)");
    g.fillStyle = lg; g.fill(lipPath);
    g.clip(lipPath);
    // lower lip volume highlight
    const lh = g.createRadialGradient(X(-0.02), Y(-0.388), 0, X(-0.02), Y(-0.388), scale * 0.13);
    lh.addColorStop(0, "rgba(255,230,238,0.2)"); lh.addColorStop(0.5, "rgba(255,190,212,0.07)"); lh.addColorStop(1, "rgba(255,200,220,0)");
    g.fillStyle = lh; g.fillRect(X(-0.22), Y(-0.34), scale * 0.44, scale * 0.1);
    for (let k = 0; k < 21; k++) {
      const px = -0.17 + k * 0.017 + (browRnd() - 0.5) * 0.005;
      const topY = -0.332 - 0.022 * (1 - Math.pow(px / 0.21, 2)) - (Math.abs(px) < 0.02 ? 0.012 : 0);
      g.strokeStyle = rgba(k % 3 === 0 ? WH : CR, 0.32 + browRnd() * 0.18);
      g.lineWidth = lw * 0.6;
      g.beginPath(); g.moveTo(X(px), Y(topY)); g.lineTo(X(px * 1.04), Y(-0.412 + Math.pow(Math.abs(px) / 0.21, 2) * 0.05)); g.stroke();
    }
    g.restore();
    g.save();
    g.strokeStyle = "rgba(4,6,16,0.72)"; g.lineWidth = lw * 1.2; g.globalAlpha = 0.8;
    g.fillStyle = "rgba(4,6,16,0.5)";
    g.beginPath(); sMid.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))));
    for (let i = sMid.length - 1; i >= 0; i--) g.lineTo(X(sMid[i].x), Y(sMid[i].y - 0.007)); g.closePath(); g.fill();
    g.restore();
    hot(upTop, 0.86, lw * 1.22);
    hot(lowBot, 0.82, lw * 1.22);
    hot([[-0.085, -0.392], [-0.03, -0.401], [0.035, -0.4], [0.095, -0.385]], 0.6, lw * 0.9, 8);
    g.fillStyle = "rgba(4,8,18,0.55)";
    for (const sgn of [-1, 1]) {       g.beginPath(); g.arc(X(sgn * 0.212), Y(-0.354), scale * 0.014, 0, TAU); g.fill(); }

    // light stubble: moustache, chin and jaw line
    const srnd = rng(882);
    const dot = (x, y, len, ang, alpha, warm) => {
      g.strokeStyle = rgba(warm ? CR : CY, alpha);
      g.lineWidth = lw * 0.55;
      g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + Math.cos(ang) * len), Y(y - Math.sin(ang) * len)); g.stroke();
    };
    // moustache: a darker underlayer plus fine glowing hairs, like the selfie
    for (let k = 0; k < 70; k++) {
      const x = (srnd() * 2 - 1) * 0.175;
      if (Math.abs(x) < 0.02) continue;
      const y = -0.306 + srnd() * 0.036;
      const len = 0.02 + srnd() * 0.016;
      const ang = -1.15 + (srnd() - 0.5) * 0.5 + (x > 0 ? 0.25 : -0.25);
      if (k < 38) {
        g.strokeStyle = "rgba(6,10,24,0.42)"; g.lineWidth = lw * 0.8;
        g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + Math.cos(ang) * len), Y(y - Math.sin(ang) * len)); g.stroke();
      } else {
        dot(x, y, len, ang, 0.26 + srnd() * 0.26, x > 0);
      }
    }
    for (let k = 0; k < 190; k++) {
      const x = (srnd() * 2 - 1) * 0.155;
      const y = -0.672 + srnd() * 0.105;
      if (y > -0.575 && Math.abs(x) < 0.07) continue;
      dot(x, y, 0.011 + srnd() * 0.014, Math.PI * 0.5 + (srnd() - 0.5) * 0.8, 0.16 + srnd() * 0.26, x > 0);
    }
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < 160; k++) {
        const y = -0.58 + srnd() * 0.32;
        const hw = halfWidth(y);
        const x = sgn * lerp(hw * 0.7, hw * 0.94, srnd());
        dot(x, y, 0.012 + srnd() * 0.015, Math.PI * 0.5 + sgn * 0.25 + (srnd() - 0.5) * 0.6, 0.14 + srnd() * 0.24, x > 0);
      }
    }
  }

  /* ── rimless glasses with gold bridge and hinges ─────────────── */
  function drawGlasses(g) {
    const eyeY = 0.222, halfW = 0.194, halfH = 0.111, rad = 0.058;
    for (const sgn of [-1, 1]) {
      const ex = sgn * 0.252;
      const x0 = X(ex - halfW), y0 = Y(eyeY + halfH), w = 2 * halfW * scale, h = 2 * halfH * scale;
      g.save();
      roundRectPath(g, x0, y0, w, h, rad * scale);
      const lg = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
      if (sgn < 0) {
        lg.addColorStop(0, "rgba(168,238,255,0.12)");
        lg.addColorStop(0.55, "rgba(84,160,255,0.045)");
        lg.addColorStop(1, "rgba(20,40,90,0.03)");
      } else {
        lg.addColorStop(0, "rgba(255,188,194,0.11)");
        lg.addColorStop(0.55, "rgba(255,104,120,0.05)");
        lg.addColorStop(1, "rgba(90,24,36,0.03)");
      }
      g.fillStyle = lg; g.fill();
      g.clip();
      g.fillStyle = "rgba(230,250,255,0.11)";
      g.save(); g.translate(x0 + w * 0.32, y0); g.rotate(-0.46); g.fillRect(-w * 0.1, -h, w * 0.17, h * 3.2); g.restore();
      g.fillStyle = "rgba(230,250,255,0.06)";
      g.save(); g.translate(x0 + w * 0.5, y0); g.rotate(-0.46); g.fillRect(-w * 0.1, -h, w * 0.055, h * 3.2); g.restore();
      g.fillStyle = sgn < 0 ? "rgba(120,212,255,0.08)" : "rgba(255,130,140,0.08)";
      g.fillRect(x0, y0 + h * 0.72, w, h * 0.28);
      g.restore();

      // lens rim
      const rimGrad = g.createLinearGradient(x0, 0, x0 + w, 0);
      if (sgn < 0) { rimGrad.addColorStop(0, "#e8fcff"); rimGrad.addColorStop(0.55, "#7bdcff"); rimGrad.addColorStop(1, "#c6f3ff"); }
      else { rimGrad.addColorStop(0, "#ffe4e5"); rimGrad.addColorStop(0.45, "#ff7f8b"); rimGrad.addColorStop(1, "#ffb0b4"); }
      g.save();
      g.strokeStyle = rimGrad; g.lineWidth = clamp(scale * 0.0105, 1.0, 1.5); g.globalAlpha = 0.82;
      roundRectPath(g, x0, y0, w, h, rad * scale); g.stroke();
      g.lineWidth = clamp(scale * 0.0055, 0.6, 0.9); g.globalAlpha = 0.55;
      roundRectPath(g, x0 + 1.2, y0 + 1.5, w - 2.4, h - 3, rad * scale - 1); g.stroke();
      // brighter top bar so the frame reads at small size
      g.strokeStyle = sgn < 0 ? "rgba(240,253,255,0.95)" : "rgba(255,236,238,0.95)";
      g.lineWidth = clamp(scale * 0.008, 0.75, 1.1); g.globalAlpha = 0.92;
      g.beginPath(); g.moveTo(x0 + rad * scale * 0.75, y0 + 0.7); g.lineTo(x0 + w - rad * scale * 0.75, y0 + 0.7); g.stroke();
      g.restore();
    }

    // gold bridge, nose pads and hinges
    const gRnd = rng(51);
    g.save();
    g.strokeStyle = "#ffd58a"; g.fillStyle = "#ffd58a";
    g.shadowColor = "rgba(255,196,112,0.95)"; g.shadowBlur = scale * 0.06;
    g.lineCap = "round";
    g.lineWidth = clamp(scale * 0.017, 1.7, 2.7);
    g.beginPath(); g.moveTo(X(-0.058), Y(0.272)); g.quadraticCurveTo(X(0), Y(0.301), X(0.058), Y(0.272)); g.stroke();
    g.lineWidth = clamp(scale * 0.011, 1.1, 1.7);
    g.beginPath(); g.moveTo(X(-0.058), Y(0.248)); g.quadraticCurveTo(X(0), Y(0.267), X(0.058), Y(0.248)); g.stroke();
    // nose pad arms and pads
    g.lineWidth = clamp(scale * 0.008, 0.8, 1.2);
    for (const sgn of [-1, 1]) {
      g.beginPath(); g.moveTo(X(sgn * 0.066), Y(0.246)); g.quadraticCurveTo(X(sgn * 0.05), Y(0.228), X(sgn * 0.062), Y(0.198)); g.stroke();
      g.save(); g.translate(X(sgn * 0.066), Y(0.19)); g.rotate(sgn * 0.32);
      g.fillStyle = "rgba(255,226,190,0.62)";
      g.beginPath(); g.ellipse(0, 0, scale * 0.017, scale * 0.027, 0, 0, TAU); g.fill();
      g.restore();
      g.fillStyle = "#ffd58a";
    }
    // hinges
    for (const sgn of [-1, 1]) {
      const hx = X(sgn * 0.446), hy = Y(0.265);
      g.save();
      g.shadowColor = "rgba(255,196,112,0.9)"; g.shadowBlur = scale * 0.045;
      g.fillStyle = "#f7c977";
      roundRectPath(g, hx - scale * 0.02, hy - scale * 0.016, scale * 0.04, scale * 0.032, scale * 0.007); g.fill();
      g.shadowBlur = 4;
      g.fillStyle = "rgba(255,248,224,0.9)";
      g.beginPath(); g.arc(hx, hy, scale * 0.0045, 0, TAU); g.fill();
      g.restore();
      // temple arm running back toward the ear
      g.strokeStyle = "rgba(255,209,128,0.62)";
      g.lineWidth = clamp(scale * 0.011, 1.1, 1.6);
      g.beginPath(); g.moveTo(hx + sgn * scale * 0.018, hy + scale * 0.002); g.quadraticCurveTo(X(sgn * 0.5), Y(0.258), X(sgn * 0.548), Y(0.225)); g.stroke();
    }
    g.restore();
  }

  function drawFigLayer(g) {
    drawBust(g);
    drawHairMass(g);
    drawHairSet(g, BACK_LOCKS.map((l) => lockFor(l.id)), 2000);
    const hotGrad = drawFaceMesh(g);
    drawGlasses(g);
    drawFaceFeatures(g, hotGrad);
    drawHairSet(g, FRONT_LOCKS.map((l) => lockFor(l.id)), 5000);
  }

  function buildLayers() {
    scale = Math.min((W * 0.99) / (BOUNDS.x1 - BOUNDS.x0), (H * 0.985) / (BOUNDS.y1 - BOUNDS.y0));
    cx = W / 2;
    cy = H / 2 + ((BOUNDS.y0 + BOUNDS.y1) / 2) * scale;

    const pw = c.width, ph = c.height;
    baseCv = document.createElement("canvas"); baseCv.width = pw; baseCv.height = ph;
    figCv = document.createElement("canvas"); figCv.width = pw; figCv.height = ph;
    glowCv = document.createElement("canvas"); glowCv.width = pw; glowCv.height = ph;
    smallCv = document.createElement("canvas");
    smallCv.width = Math.max(24, Math.round(pw / 8)); smallCv.height = Math.max(24, Math.round(ph / 8));

    const bg = baseCv.getContext("2d");
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBaseLayer(bg);

    const fg = figCv.getContext("2d");
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFigLayer(fg);

    // two-step bloom: blur the finished figure by downscale and upscale
    const sc = smallCv.getContext("2d");
    sc.clearRect(0, 0, smallCv.width, smallCv.height);
    sc.imageSmoothingEnabled = true;
    sc.drawImage(figCv, 0, 0, smallCv.width, smallCv.height);
    const gg = glowCv.getContext("2d");
    gg.setTransform(1, 0, 0, 1, 0, 0);
    gg.clearRect(0, 0, pw, ph);
    gg.imageSmoothingEnabled = true;
    gg.drawImage(smallCv, 0, 0, pw, ph);
    gg.globalCompositeOperation = "lighter";
    gg.globalAlpha = 0.42;
    const small2 = document.createElement("canvas");
    small2.width = smallCv.width; small2.height = smallCv.height;
    small2.getContext("2d").drawImage(smallCv, 0, 0);
    gg.drawImage(small2, 0, 0, pw, ph);
    gg.globalAlpha = 1;
    gg.globalCompositeOperation = "source-over";
  }

  function draw(ts) {
    if (!W || !H || !baseCv) return;
    const t = REDUCED ? 0 : ts * 0.001;
    const flick = REDUCED ? 1 : 0.985 + 0.015 * Math.sin(t * 5.2) + 0.007 * Math.sin(t * 14.3 + 1.1);
    const bob = REDUCED ? 0 : (Math.sin(t * 0.85) * 0.005 + Math.sin(t * 0.47 + 0.7) * 0.002) * H;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(baseCv, 0, 0, W, H);

    const dx = X(0), dy = Y(YDISC), R = RDISC * scale, ry = R * DISC_RY;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // pulsing projector core
    const pulse = REDUCED ? 0.8 : 0.74 + 0.2 * Math.sin(t * 1.7) + 0.06 * Math.sin(t * 5.3);
    ellipseGlow(ctx, dx, dy, R * 0.44, R * 0.17, [[0, "rgba(226,252,255," + (0.36 * pulse).toFixed(3) + ")"], [0.4, "rgba(90,184,255," + (0.2 * pulse).toFixed(3) + ")"], [1, "rgba(0,0,0,0)"]]);

    // slow sweep arcs on the disc (the head itself does not turn)
    if (!REDUCED) {
      const a0 = (t * 0.28) % TAU;
      ctx.strokeStyle = "rgba(170,238,255,0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(dx, dy, R * 0.78, ry * 0.78, 0, a0, a0 + 0.6); ctx.stroke();
      ctx.strokeStyle = "rgba(255,142,150,0.5)";
      ctx.beginPath(); ctx.ellipse(dx, dy, R * 0.7, ry * 0.7, 0, a0 + Math.PI, a0 + Math.PI + 0.42); ctx.stroke();
    }

    // light column rising from the disc into the shoulders
    const topY = Y(-0.8) + bob;
    const beam = ctx.createLinearGradient(0, dy, 0, topY);
    beam.addColorStop(0, "rgba(176,238,255," + (0.24 * flick).toFixed(3) + ")");
    beam.addColorStop(0.45, "rgba(76,160,255," + (0.085 * flick).toFixed(3) + ")");
    beam.addColorStop(1, "rgba(60,124,255,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(dx - R * 0.3, dy); ctx.lineTo(dx + R * 0.3, dy);
    ctx.lineTo(dx + 0.58 * scale, topY); ctx.lineTo(dx - 0.58 * scale, topY);
    ctx.closePath(); ctx.fill();

    // figure: soft bloom then crisp layer, with a small vertical float
    ctx.globalAlpha = (LOW ? 0.34 : 0.44) * flick;
    ctx.drawImage(glowCv, 0, bob, W, H);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = flick;
    ctx.drawImage(figCv, 0, bob, W, H);
    ctx.globalCompositeOperation = "lighter";

    // rising and drifting light points
    for (const p of PARTICLES) {
      let u = 0, py, alpha = p.a;
      const px = p.x + 0.035 * Math.sin(t * p.drift + p.phase);
      if (p.kind === "rise") {
        u = REDUCED ? 0.45 : (((t * p.speed + p.phase / TAU * 0.25) % 1) + 1) % 1;
        py = -1.35 + u * p.span;
        alpha *= 0.25 + 0.75 * Math.sin(Math.PI * u);
      } else {
        py = p.y + 0.04 * Math.sin(t * 0.45 * p.drift + p.phase) + 0.02 * Math.sin(t * 0.31 + p.phase * 2);
        alpha *= REDUCED ? 0.7 : 0.68 + 0.32 * Math.sin(t * 1.1 * p.drift + p.phase * 3);
      }
      alpha *= flick;
      if (!REDUCED) alpha *= 0.86 + 0.14 * Math.sin(t * 7.3 + p.phase * 5);
      const size = p.r * scale * 0.06;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(p.warm ? DOT_WARM : DOT_COOL, X(px) - size, Y(py) + bob - size, size * 2, size * 2);
    }

    // faint scan sweep over the bust
    if (!REDUCED) {
      const u = ((t % 9.5) + 9.5) % 9.5 / 9.5;
      const sy = lerp(-0.12, 1.12, u) * H + bob;
      const band = H * 0.06;
      const sg = ctx.createLinearGradient(0, sy - band, 0, sy + band);
      sg.addColorStop(0, "rgba(120,220,255,0)");
      sg.addColorStop(0.5, "rgba(150,230,255,0.07)");
      sg.addColorStop(1, "rgba(120,220,255,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = sg;
      ctx.fillRect(X(-0.95), sy - band, 1.9 * scale, band * 2);
    }
    ctx.restore();
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nextW = Math.round(r.width), nextH = Math.round(r.height);
    const nextDpr = Math.min(window.devicePixelRatio || 1, LOW ? 1.25 : 1.5);
    if (baseCv && nextW === W && nextH === H && nextDpr === dpr) return;
    W = nextW; H = nextH; dpr = nextDpr;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    buildLayers();
    draw(REDUCED ? 0 : performance.now());
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (ts - lastPaint < (LOW ? 42 : 33)) return;
    lastPaint = ts;
    draw(ts);
  }
  function start() {
    if (REDUCED || running || !visible || document.hidden) return;
    running = true;
    lastPaint = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  stage.classList.add("is-holo");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    }, { rootMargin: "80px 0px" }).observe(stage);
  } else {
    start();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop(); else start();
  });
  if ("ResizeObserver" in window) {
    let rt = 0;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(resize, 60); }).observe(stage);
  }
  window.addEventListener("resize", resize, { passive: true });
  resize();
  start();
}
