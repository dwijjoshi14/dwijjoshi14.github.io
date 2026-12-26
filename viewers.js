/* ==================================================================
   viewers.js — piece two. One lazy-loaded ES module shared by all
   six interactive viewers. Three.js (loaded through the import map
   in index.html) is imported only when a 3D viewer mounts.
   Data viewers: TANDEM-SIM, BLDC Drive, PLC/CAN Motor Rig, Heat.
   3D viewers: Haptic Joint, IMU Arm.
   Each factory returns { kind, resize, frame, still, destroy }.
   ================================================================== */

const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const C = {
  ink: "#0c0f18", red: "#ff4054", blue: "#8fb0ff", white: "#f5f2ea",
  dim: "rgba(245,242,234,.56)", faint: "rgba(143,176,255,.30)",
  grid: "rgba(143,176,255,.085)", amber: "#ffc65c", green: "#63d59a",
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/* ── 2D canvas helpers ─────────────────────────────────────────── */
function screen(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#111624");
  g.addColorStop(1, "#0a0d15");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const st = Math.max(18, Math.round(w / 16));
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = st + 0.5; x < w; x += st) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = st + 0.5; y < h; y += st) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
}
function txt(ctx, s, x, y, o = {}) {
  const { size = 11, color = C.dim, weight = 500, align = "left", baseline = "alphabetic" } = o;
  ctx.font = weight + " " + size + "px " + MONO;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(s, x, y);
}
function seg(ctx, x1, y1, x2, y2, color = C.faint, width = 1) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function dash(ctx, x1, y1, x2, y2, color, width = 1, d = [4, 4]) {
  ctx.save(); ctx.setLineDash(d); seg(ctx, x1, y1, x2, y2, color, width); ctx.restore();
}
function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y); ctx.lineTo(x + w - q, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + q);
  ctx.lineTo(x + w, y + h - q);
  ctx.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  ctx.lineTo(x + q, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - q);
  ctx.lineTo(x, y + q);
  ctx.quadraticCurveTo(x, y, x + q, y);
  ctx.closePath();
}
function ring(ctx, cx, cy, r, color, width = 1.4, fill) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
function poly(ctx, pts, color, width = 1.8, close) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i) ctx.lineTo(pts[i], pts[i + 1]); else ctx.moveTo(pts[i], pts[i + 1]);
  }
  if (close) ctx.closePath();
  ctx.stroke();
}

/* ── control builders (full mode only; host is null on cards) ──── */
function slider(host, cfg, onChange) {
  if (!host) return { get value() { return cfg.value; }, set() {} };
  const label = document.createElement("label");
  label.className = "ctl";
  label.innerHTML = '<span class="ctl-head">' + cfg.label + ' <b></b></span>' +
    '<input type="range" min="' + cfg.min + '" max="' + cfg.max + '" step="' + cfg.step + '" value="' + cfg.value + '" aria-label="' + cfg.aria + '" />';
  const inp = label.querySelector("input"), out = label.querySelector("b");
  const fmt = cfg.fmt || ((v) => v + (cfg.unit ? " " + cfg.unit : ""));
  out.textContent = fmt(cfg.value);
  inp.addEventListener("input", () => {
    const v = +inp.value;
    out.textContent = fmt(v);
    onChange(v);
  });
  host.appendChild(label);
  return {
    el: inp,
    get value() { return +inp.value; },
    set(v) { inp.value = v; out.textContent = fmt(+v); },
  };
}
function toggle(host, cfg, onChange) {
  if (!host) return null;
  const label = document.createElement("label");
  label.className = "ctl ctl-check";
  label.innerHTML = '<input type="checkbox" ' + (cfg.checked ? "checked" : "") + ' aria-label="' + cfg.aria + '" /><span>' + cfg.label + "</span>";
  const inp = label.querySelector("input");
  inp.addEventListener("change", () => onChange(inp.checked));
  host.appendChild(label);
  return inp;
}
function buttons(host, items) {
  if (!host) return {};
  const wrap = document.createElement("div");
  wrap.className = "ctl-btns";
  const out = {};
  items.forEach((it) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mini-btn" + (it.cls ? " " + it.cls : "");
    b.textContent = it.label;
    if (it.aria) b.setAttribute("aria-label", it.aria);
    b.addEventListener("click", () => it.onClick(b));
    wrap.appendChild(b);
    out[it.key] = b;
  });
  host.appendChild(wrap);
  return out;
}
function select(host, cfg, onChange) {
  if (!host) return null;
  const label = document.createElement("label");
  label.className = "ctl-input";
  label.innerHTML = "<span>" + cfg.label + '</span><select aria-label="' + cfg.aria + '">' +
    cfg.options.map((o) => '<option value="' + o.value + '">' + o.label + "</option>").join("") + "</select>";
  const el = label.querySelector("select");
  el.value = cfg.value;
  el.addEventListener("change", () => onChange(el.value));
  host.appendChild(label);
  return el;
}
function note(host, text) {
  if (!host) return;
  const p = document.createElement("p");
  p.className = "ctl-note";
  p.textContent = text;
  host.appendChild(p);
}
function makeReadout(host) {
  let keys = "";
  let cells = [];
  return {
    set(items) {
      if (!host) return;
      const nk = items.map((i) => i[0]).join("|");
      if (nk !== keys) {
        keys = nk;
        host.innerHTML = items.map(([k]) => '<span class="vr"><span>' + k + "</span><b></b></span>").join("");
        cells = Array.from(host.querySelectorAll(".vr"));
      }
      for (let i = 0; i < items.length; i++) {
        const cell = cells[i];
        if (!cell) continue;
        const cls = "vr" + (items[i][2] ? " " + items[i][2] : "");
        if (cell.className !== cls) cell.className = cls;
        const b = cell.lastElementChild;
        const val = String(items[i][1]);
        if (b && b.textContent !== val) b.textContent = val;
      }
    },
  };
}

/* ── TANDEM-SIM ─────────────────────────────────────────────────
   Lumped two-joint model. Constants from the repo:
   J = 0.000586 kg m2 (shaft + handle), hand spring 0.45 N m/rad,
   hand damping 0.02 N m s/rad, stall torque 1.03 N m. A rendered
   spring to the peer's delayed angle destabilises the pair; the
   passivity controller bleeds the generated energy off.
   Simplified browser model, not the C11/C++20 twin.
──────────────────────────────────────────────────────────────── */
function makeTandem(api) {
  const ctx = api.canvas.getContext("2d");
  if (!ctx) return null;
  const compact = api.compact;
  const st = { K: 40, delay: 8, load: 0.02, dist: 0.10, pc: true };
  if (compact) st.pc = false;
  const DT = 0.0002, Tmax = 1.03, J = 0.000586, Khand = 0.45, Chand = 0.02, PCK = 0.15;
  let th1 = 0.002, th2 = 0, w1 = 0, w2 = 0, E = 0, peak = 0, simT = 0, acc = 0;
  let buf1 = new Float64Array(1), buf2 = new Float64Array(1), bufN = 1, bi = 0;
  const hist = [];
  const w = { w: 1, h: 1 };

  function resetSim() {
    th1 = 0.002; th2 = 0; w1 = 0; w2 = 0; E = 0; peak = 0; simT = 0; acc = 0;
    hist.length = 0;
    bufN = Math.max(1, Math.round(st.delay / 1000 / DT));
    buf1 = new Float64Array(bufN); buf2 = new Float64Array(bufN); bi = 0;
  }
  resetSim();

  function tick() {
    const i = bi;
    const t2d = bufN === 1 ? th2 : buf2[i], t1d = bufN === 1 ? th1 : buf1[i];
    buf1[i] = th1; buf2[i] = th2; bi = (i + 1) % bufN;
    let a1 = st.K * (t2d - th1) - 0.002 * w1;
    let a2 = st.K * (t1d - th2);
    if (st.pc) {
      const p1 = Math.max(0, -st.K * (t2d - th1) * w1);
      const p2 = Math.max(0, -st.K * (t1d - th2) * w2);
      E += (p1 + p2) * DT;
      E *= Math.exp(-DT / 0.03);
      const d = PCK * (1 - Math.exp(-E * 300));
      a1 -= d * w1; a2 -= d * w2;
    }
    a1 = clamp(a1, -Tmax, Tmax) - Khand * th1 - Chand * w1;
    a2 = clamp(a2, -Tmax, Tmax) - Khand * th2 - Chand * w2 - st.load;
    if (st.dist > 0 && simT % 2.4 < 0.12) a1 += st.dist;
    w1 += (a1 / J) * DT; w2 += (a2 / J) * DT;
    th1 += w1 * DT; th2 += w2 * DT;
    simT += DT; acc += DT;
    const gap = Math.abs(th1 - th2);
    if (gap > peak) peak = gap;
    if (acc >= 0.004) {
      acc = 0;
      hist.push(simT, th1, th2);
      if (hist.length > 2400) hist.splice(0, 3);
    }
  }
  function advance(dt) {
    const steps = Math.min(Math.round(dt / DT), 1200);
    for (let i = 0; i < steps; i++) tick();
    if (simT >= (compact ? 3.4 : 3.2)) {
      if (compact) st.pc = !st.pc;
      resetSim();
    }
  }
  function dial(cx, cy, r, th, color, label) {
    ring(ctx, cx, cy, r, "rgba(245,242,234,.22)", 1.2, "rgba(10,13,21,.5)");
    for (let k = -2; k <= 2; k++) {
      const a = -Math.PI / 2 + k * 0.55;
      seg(ctx, cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82, cx + Math.cos(a) * r, cy + Math.sin(a) * r, "rgba(245,242,234,.22)", 1);
    }
    const a = -Math.PI / 2 + clamp(th, -1.15, 1.15);
    seg(ctx, cx, cy, cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78, color, Math.max(2, r * 0.11));
    ring(ctx, cx, cy, Math.max(2, r * 0.1), color, 1, color);
    const lx = cx + r * 1.18, ly = cy - r * 0.5;
    if (lx < w.w) txt(ctx, label, lx, ly, { size: Math.max(9, (compact ? 9 : 11) * 1), color: color, weight: 600 });
  }
  function draw() {
    const { w: W, h: H } = w;
    if (W < 2 || H < 2) return;
    screen(ctx, W, H);
    const fs = clamp(W * (compact ? 0.031 : 0.021), 9, 12.5);
    const pad = W * 0.055;
    txt(ctx, compact ? "TANDEM-SIM" : "TANDEM-SIM · TWO JOINTS · ONE LINK", pad, 8 + fs * 1.1, { size: fs, color: C.white, weight: 600 });
    txt(ctx, st.pc ? "PASSIVITY ON" : "PASSIVITY OFF", W - pad, 8 + fs * 1.1, { size: fs, color: st.pc ? C.blue : C.red, weight: 600, align: "right" });
    const top = 8 + fs * 1.6;
    const schH = (H - top) * (compact ? 0.3 : 0.27);
    const cy = top + schH * 0.55;
    const R = Math.min(schH * 0.36, W * 0.052);
    const cxA = pad + R + fs * 1.3, cxB = W - pad - R - fs * 1.3;
    dash(ctx, cxA + R + 4, cy, cxB - R - 4, cy, st.pc ? "rgba(143,176,255,.55)" : "rgba(255,64,84,.6)", 1.5, [5, 4]);
    dial(cxA, cy, R, th1, C.blue, "A");
    dial(cxB, cy, R, th2, C.red, "B");
    const mid = (cxA + cxB) / 2;
    txt(ctx, st.delay + " ms LINK", mid, cy - R * 0.55, { size: fs * 0.82, color: C.dim, align: "center" });
    txt(ctx, Math.abs(th1 - th2).toFixed(3) + " rad", mid, cy + R * 0.5, { size: fs * 1.05, color: C.white, weight: 600, align: "center" });
    const py0 = top + schH + fs * 0.4, py1 = H - fs * 1.8;
    const yMid = (py0 + py1) / 2, half = (py1 - py0) / 2, yMax = compact ? 0.45 : 0.85;
    const yOf = (v) => yMid - clamp(v, -yMax, yMax) / yMax * half;
    seg(ctx, pad, yMid, W - pad, yMid, "rgba(245,242,234,.18)", 1);
    dash(ctx, pad, yOf(0.4), W - pad, yOf(0.4), "rgba(245,242,234,.09)", 1);
    dash(ctx, pad, yOf(-0.4), W - pad, yOf(-0.4), "rgba(245,242,234,.09)", 1);
    txt(ctx, "0.4", pad, yOf(0.4) - 3, { size: fs * 0.68, color: "rgba(245,242,234,.35)" });
    txt(ctx, "0", pad, yMid - 3, { size: fs * 0.68, color: "rgba(245,242,234,.35)" });
    txt(ctx, "-0.4", pad, yOf(-0.4) + fs * 0.7, { size: fs * 0.68, color: "rgba(245,242,234,.35)" });
    const span = 3.2, tNow = simT, px0 = pad + fs * 2.2, px1 = W - pad;
    const xOf = (t) => px0 + (1 - (tNow - t) / span) * (px1 - px0);
    const path = (idx, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < hist.length; i += 3) {
        const t = hist[i];
        if (t < tNow - span) continue;
        const x = xOf(t), y = yOf(hist[i + idx]);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    path(2, C.red, compact ? 1.5 : 1.9);
    path(1, C.blue, compact ? 1.5 : 1.9);
    txt(ctx, "JOINT A", pad, H - fs * 0.8, { size: fs * 0.72, color: C.blue, weight: 600 });
    txt(ctx, "JOINT B", pad + fs * 5.2, H - fs * 0.8, { size: fs * 0.72, color: C.red, weight: 600 });
    txt(ctx, "PEAK " + peak.toFixed(3) + " rad", W - pad, H - fs * 0.8, { size: fs * 0.72, color: C.dim, weight: 500, align: "right" });
    if (!compact) {
      api.readout.set([
        ["GAP", Math.abs(th1 - th2).toFixed(3) + " rad"],
        ["PEAK", peak.toFixed(3) + " rad", peak > 0.3 ? "is-red" : ""],
        ["LINK", st.delay + " ms"],
        ["GAIN", st.K + " N m/rad"],
        ["PASSIVITY", st.pc ? "ON" : "OFF", st.pc ? "is-blue" : "is-red"],
      ]);
    }
  }
  if (!compact && api.controls) {
    const restart = () => { resetSim(); api.rerender(); };
    slider(api.controls, { label: "GAIN", min: 10, max: 120, step: 5, value: st.K, unit: "N m/rad", aria: "Coupling gain in newton metres per radian" }, (v) => { st.K = v; restart(); });
    slider(api.controls, { label: "LOAD", min: 0, max: 0.15, step: 0.01, value: st.load, fmt: (v) => v.toFixed(2) + " N m", aria: "Load torque on joint B in newton metres" }, (v) => { st.load = v; api.rerender(); });
    slider(api.controls, { label: "DISTURBANCE", min: 0, max: 0.40, step: 0.02, value: st.dist, fmt: (v) => v.toFixed(2) + " N m", aria: "Disturbance pulse on joint A in newton metres" }, (v) => { st.dist = v; api.rerender(); });
    slider(api.controls, { label: "LINK DELAY", min: 0, max: 14, step: 1, value: st.delay, unit: "ms", aria: "Link delay in milliseconds" }, (v) => { st.delay = v; restart(); });
    toggle(api.controls, { label: "Passivity controller at each end", checked: st.pc, aria: "Passivity controller at each end" }, (on) => { st.pc = on; restart(); });
    note(api.controls, "GAIN, LINK DELAY or PASSIVITY restarts a 2 mrad release. LOAD and DISTURBANCE act live.");
  }
  return {
    kind: "2d",
    resize(nw, nh) { w.w = nw; w.h = nh; },
    frame(t, dt) { advance(dt); draw(); },
    still() {
      if (compact) st.pc = false;
      resetSim();
      for (let i = 0; i < Math.round(2.2 / DT); i++) tick();
      draw();
    },
    destroy() {},
  };
}

/* ── BLDC Drive ─────────────────────────────────────────────────
   dq motor model with the repo's motor.json constants:
   R 0.35 ohm, L 0.35 mH, Kt = Ke 0.043, 4 pole pairs, J 1.2e−5,
   bus 19.5 V, 5 A limit, speed PI 0.1753 / 22.03, current PI
   2.199 / 2199. Dead-time voltage 0.195 V per phase at 19.5 V.
──────────────────────────────────────────────────────────────── */
function makeBldc(api) {
  const ctx = api.canvas.getContext("2d");
  if (!ctx) return null;
  const compact = api.compact;
  const st = { rpm: 1000, load: 0.01, comp: true };
  const P = {
    R: 0.35, L: 0.00035, Kt: 0.043, Ke: 0.043, J: 1.2e-5, B: 1e-5, pp: 4,
    Vbus: 19.5, imax: 5.0, ikp: 2.199, iki: 2199, skp: 0.1753, ski: 22.03, Vdead: 0.195,
  };
  const DT = 1 / 20000;
  let omega = 0, id = 0, iq = 0, thetaE = 0, sInt = 0, dInt = 0, qInt = 0, iqRef = 0, iqLP = 0, rAcc = 0, rN = 0, ripple = 0;
  let simT = 0, ticks = 0;
  const hist = [];
  const w = { w: 1, h: 1 };
  const vmax = Math.max(3200, st.rpm + 200);
  let compCycle = 0;

  function restart() {
    omega = 0; id = 0; iq = 0; thetaE = 0; sInt = 0; dInt = 0; qInt = 0; iqRef = 0; iqLP = 0; rAcc = 0; rN = 0; ripple = 0; simT = 0; ticks = 0;
    hist.length = 0;
  }
  function tick() {
    ticks++;
    const we = omega * P.pp;
    if (ticks % 10 === 0) {
      const e = st.rpm * Math.PI / 30 - omega;
      let sN = sInt + e * DT * 10;
      let r = P.skp * e + P.ski * sN;
      if (r > P.imax) { r = P.imax; sN = sInt; }
      else if (r < -P.imax) { r = -P.imax; sN = sInt; }
      sInt = sN; iqRef = r;
    }
    const ed = -id, eq = iqRef - iq;
    dInt += ed * DT; qInt += eq * DT;
    let vd = P.ikp * ed + P.iki * dInt - we * P.L * iq;
    let vq = P.ikp * eq + P.iki * qInt + we * P.L * id + P.Ke * omega;
    const vlim = P.Vbus / Math.sqrt(3);
    const vm = Math.hypot(vd, vq);
    if (vm > vlim) { vd *= vlim / vm; vq *= vlim / vm; }
    const vqP = vq - (st.comp ? 0 : P.Vdead * Math.sign(Math.sin(6 * thetaE)));
    id += ((vd - P.R * id + we * P.L * iq) / P.L) * DT;
    iq += ((vqP - P.R * iq - we * P.L * id - P.Ke * omega) / P.L) * DT;
    omega += ((P.Kt * iq - P.B * omega - st.load) / P.J) * DT;
    if (omega < 0) omega = 0;
    thetaE += we * DT;
    simT += DT;
    const hp = iq - iqLP;
    iqLP += (iq - iqLP) * (DT / 0.02);
    rAcc += hp * hp;
    rN++;
    if (ticks % 300 === 0) { ripple = Math.sqrt(rAcc / Math.max(1, rN)); rAcc = 0; rN = 0; }
    if (ticks % 30 === 0) {
      hist.push(simT, omega * 30 / Math.PI, iq, id);
      if (hist.length > 4 * 560) hist.splice(0, 4);
    }
  }
  function advance(dt) {
    const n = Math.min(Math.round(dt / DT), 4000);
    for (let i = 0; i < n; i++) tick();
    if (simT >= (compact ? 3.6 : 4.2)) {
      restart();
      if (compact) { compCycle += 1; st.comp = compCycle % 2 === 0; }
    }
  }
  function draw() {
    const { w: W, h: H } = w;
    if (W < 2 || H < 2) return;
    screen(ctx, W, H);
    const fs = clamp(W * (compact ? 0.031 : 0.021), 9, 12.5);
    const pad = W * 0.055;
    const rpmNow = omega * 30 / Math.PI;
    txt(ctx, compact ? "BLDC · FOC" : W < 560 ? "BLDC · FOC · 20 kHz" : "BLDC DRIVE · FIELD-ORIENTED CONTROL · 20 kHz", pad, 8 + fs * 1.1, { size: fs, color: C.white, weight: 600 });
    txt(ctx, st.comp ? "DEAD-TIME COMP ON" : "DEAD-TIME COMP OFF", W - pad, 8 + fs * 1.1, { size: fs * 0.9, color: st.comp ? C.blue : C.red, weight: 600, align: "right" });
    const top = 8 + fs * 1.7;
    const span = 0.6, tNow = simT;
    const xOf = (t, x0, x1) => x0 + (1 - (tNow - t) / span) * (x1 - x0);
    const series = (idx, color, width, yOf, x0, x1, alphaClamp) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
      ctx.beginPath(); let started = false;
      for (let i = 0; i < hist.length; i += 4) {
        if (hist[i] < tNow - span) continue;
        const x = xOf(hist[i], x0, x1), y = yOf(hist[i + idx]);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    if (compact) {
      const lx0 = pad, lx1 = W * 0.46, rx0 = W * 0.54, rx1 = W - pad;
      const sy0 = top + fs, sy1 = H - fs * 1.9;
      const ySpd = (v) => sy1 - clamp(v / vmax, 0, 1) * (sy1 - sy0);
      seg(ctx, lx0, ySpd(0), lx1, ySpd(0), "rgba(245,242,234,.18)", 1);
      dash(ctx, lx0, ySpd(st.rpm), lx1, ySpd(st.rpm), "rgba(143,176,255,.5)", 1, [3, 3]);
      series(1, C.red, 1.7, ySpd, lx0, lx1);
      txt(ctx, "SPEED", lx0, sy0 - 3, { size: fs * 0.68, color: C.dim });
      const py0 = sy0 + fs * 0.5, py1 = sy1;
      const yMid = (py0 + py1) / 2, amp = (py1 - py0) * 0.36, yA = 1.2;
      ring(ctx, (rx0 + rx1) / 2, yMid, Math.min(rx1 - rx0, py1 - py0) * 0.28, "rgba(245,242,234,.12)", 1);
      seg(ctx, rx0, yMid, rx1, yMid, "rgba(245,242,234,.15)", 1);
      for (let ph = 0; ph < 3; ph++) {
        const col = ph === 0 ? C.red : ph === 1 ? C.blue : C.white;
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
        for (let k = 0; k <= 60; k++) {
          const th = thetaE + (k / 60) * TAU * 2 - TAU;
          const val = iq * Math.cos(th - (ph * TAU) / 3) - id * Math.sin(th - (ph * TAU) / 3);
          const x = rx0 + (k / 60) * (rx1 - rx0), y = yMid - clamp(val / yA, -1.2, 1.2) * amp;
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      txt(ctx, "3-PHASE", rx0, sy0 - 3, { size: fs * 0.68, color: C.dim });
      txt(ctx, Math.round(rpmNow) + " rpm · iq " + iq.toFixed(2) + " A", pad, H - fs * 0.85, { size: fs * 0.76, color: C.dim });
      txt(ctx, "24 V · 20 kHz", W - pad, H - fs * 0.85, { size: fs * 0.72, color: C.blue, weight: 600, align: "right" });
      return;
    }
    const lx0 = pad + fs * 2.1, lx1 = W * 0.55;
    const gTop = top + fs * 1.3, gBot = H - fs * 1.7, gH = gBot - gTop;
    const spTop = gTop, spBot = gTop + gH * 0.3;
    const dqtop = gTop + gH * 0.44, dqbot = gTop + gH * 0.8;
    // speed step response
    const ySpd = (v) => spBot - clamp(v / vmax, 0, 1) * (spBot - spTop);
    for (let k = 0; k <= 3; k++) {
      const v = (vmax * k) / 3;
      dash(ctx, lx0, ySpd(v), lx1, ySpd(v), "rgba(245,242,234,.08)", 1);
      txt(ctx, String(Math.round(v)), lx0 - 5, ySpd(v) + 3, { size: fs * 0.66, color: "rgba(245,242,234,.4)", align: "right" });
    }
    dash(ctx, lx0, ySpd(st.rpm), lx1, ySpd(st.rpm), "rgba(143,176,255,.55)", 1, [4, 4]);
    txt(ctx, "SPEED (rpm) · step every 4.2 s", lx0, spTop - fs * 0.5, { size: fs * 0.78, color: C.white, weight: 600 });
    series(1, C.red, 1.9, ySpd, lx0, lx1);
    // dq currents
    const dqMax = 3;
    const yDq = (v) => (dqtop + dqbot) / 2 - clamp(v / dqMax, -1, 1) * ((dqbot - dqtop) / 2);
    seg(ctx, lx0, yDq(0), lx1, yDq(0), "rgba(245,242,234,.2)", 1);
    dash(ctx, lx0, yDq(dqMax), lx1, yDq(dqMax), "rgba(255,64,84,.18)", 1);
    dash(ctx, lx0, yDq(-dqMax), lx1, yDq(-dqMax), "rgba(255,64,84,.18)", 1);
    txt(ctx, "+" + dqMax, lx0 - 5, yDq(dqMax) + 3, { size: fs * 0.66, color: "rgba(245,242,234,.4)", align: "right" });
    txt(ctx, "0", lx0 - 5, yDq(0) + 3, { size: fs * 0.66, color: "rgba(245,242,234,.4)", align: "right" });
    txt(ctx, "-" + dqMax, lx0 - 5, yDq(-dqMax) + 3, { size: fs * 0.66, color: "rgba(245,242,234,.4)", align: "right" });
    txt(ctx, "iq / id (A)", lx0, dqtop - fs * 0.55, { size: fs * 0.78, color: C.white, weight: 600 });
    series(3, C.blue, 1.5, yDq, lx0, lx1);
    series(2, C.red, 1.9, yDq, lx0, lx1);
    txt(ctx, "0.6 s window", lx1, dqbot + fs * 1.2, { size: fs * 0.66, color: "rgba(245,242,234,.4)", align: "right" });
    // three-phase scope
    const rx0 = W * 0.625, rx1 = W - pad, ptop = top + fs * (W < 560 ? 1.6 : 0.4), pbot = top + (H - top) * 0.44;
    const pMid = (ptop + pbot) / 2, pAmp = (pbot - ptop) * 0.42, pLim = 1.2;
    ctx.fillStyle = "rgba(245,242,234,.03)";
    rr(ctx, rx0 - fs * 0.5, ptop - fs * 0.2, rx1 - rx0 + fs, pbot - ptop + fs * 0.4, 3); ctx.fill();
    seg(ctx, rx0, pMid, rx1, pMid, "rgba(245,242,234,.14)", 1);
    txt(ctx, "THREE-PHASE CURRENTS", rx0, ptop - fs * 0.6, { size: fs * 0.76, color: C.white, weight: 600 });
    for (let ph = 0; ph < 3; ph++) {
      const col = ph === 0 ? C.red : ph === 1 ? C.blue : C.white;
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let k = 0; k <= 90; k++) {
        const th = thetaE + (k / 90) * TAU * 2 - TAU;
        const val = iq * Math.cos(th - (ph * TAU) / 3) - id * Math.sin(th - (ph * TAU) / 3);
        const x = rx0 + (k / 90) * (rx1 - rx0);
        const y = pMid - clamp(val / pLim, -1.15, 1.15) * pAmp;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
      txt(ctx, ["A", "B", "C"][ph], rx1 - (2 - ph) * fs * 1.15, pbot + fs * 1.15, { size: fs * 0.7, color: col, weight: 600 });
    }
    txt(ctx, "±1.2 A", rx0, pbot + fs * 1.15, { size: fs * 0.66, color: "rgba(245,242,234,.4)" });
    // right readout block
    const ty = pbot + fs * 3.6;
    txt(ctx, Math.round(rpmNow) + " rpm", rx0, ty + fs * 1.4, { size: fs * 2.1, color: Math.abs(rpmNow - st.rpm) > st.rpm * 0.08 ? C.amber : C.white, weight: 600 });
    txt(ctx, "iq " + iq.toFixed(2) + " A   id " + id.toFixed(2) + " A", rx0, ty + fs * 3.3, { size: fs * 0.95, color: C.red, weight: 600 });
    txt(ctx, "SIM RIPPLE " + ripple.toFixed(3) + " A", rx0, ty + fs * 4.6, { size: fs * 0.85, color: C.dim });
    txt(ctx, "BUS 19.5 V · LIMIT 5 A · 4 POLE PAIRS", rx0, H - fs * 0.85, { size: fs * 0.68, color: "rgba(245,242,234,.42)" });
    if (!compact) {
      api.readout.set([
        ["SPEED", Math.round(rpmNow) + " rpm"],
        ["Iq", iq.toFixed(2) + " A", "is-red"],
        ["Id", id.toFixed(2) + " A", "is-blue"],
        ["SIM RIPPLE", ripple.toFixed(3) + " A"],
        ["DEAD TIME", st.comp ? "COMP ON" : "COMP OFF", st.comp ? "is-blue" : "is-red"],
        ["SETPOINT", st.rpm + " rpm"],
      ]);
    }
  }
  if (!compact && api.controls) {
    slider(api.controls, { label: "SPEED SETPOINT", min: 200, max: 3000, step: 50, value: st.rpm, unit: "rpm", aria: "Speed setpoint in rpm" }, (v) => { st.rpm = v; api.rerender(); });
    slider(api.controls, { label: "LOAD TORQUE", min: 0, max: 0.06, step: 0.005, value: st.load, fmt: (v) => v.toFixed(3) + " N m", aria: "Load torque in newton metres" }, (v) => { st.load = v; api.rerender(); });
    toggle(api.controls, { label: "Dead-time compensation", checked: st.comp, aria: "Dead-time compensation" }, (on) => { st.comp = on; api.rerender(); });
    buttons(api.controls, [{ key: "step", label: "Restart step", aria: "Restart the speed step from rest", onClick: () => { restart(); api.rerender(); } }]);
    note(api.controls, "Restart step drops the shaft to 0 rpm and steps to the setpoint. Ripple is measured in this model's q current.");
  }
  return {
    kind: "2d",
    resize(nw, nh) { w.w = nw; w.h = nh; },
    frame(t, dt) { advance(dt); draw(); },
    still() { restart(); for (let i = 0; i < Math.round(0.12 / DT); i++) tick(); draw(); },
    destroy() {},
  };
}

/* FACTORIES are collected here so the manager below can find them. */
const FACTORY = {};
FACTORY.tandem = makeTandem;
FACTORY.bldc = makeBldc;
/* ── PLC/CAN Motor Rig ──────────────────────────────────────────
   State machine, two ladder rungs and the seven CAN 2.0A messages
   from the repo's DBC (250 kbit/s). Timing rules from the repo:
   1.0 s command timeout, latched emergency stop, 0.5 s reset hold.
   Simulated bus: no frame has run on real hardware yet.
──────────────────────────────────────────────────────────────── */
function makePlc(api) {
  const ctx = api.canvas.getContext("2d");
  if (!ctx) return null;
  const compact = api.compact;
  const st = { demand: 2000, busCut: false };
  const FAULTS = ["none", "overcurrent", "overtemperature", "command_timeout", "estop", "heartbeat_lost"];
  const rig = {
    runCmd: false, estopPressed: false, estopLatched: false, fault: 0, rpm: 0, cmdAge: 0,
    scan: 0, lastFrame: "none",
  };
  const frames = [];
  let simT = 0, tm = { cmd: 0, io: 0, drv: 0, plc: 0, hb: 0, scan: 0, hbi: 0 };
  let compactT = 0, compactState = 0, flash = "";
  const w = { w: 1, h: 1 };
  const msg = (t) => { flash = t; if (msgEl) msgEl.textContent = t; };
  let msgEl = null;

  function plcState() { return rig.fault > 0 || rig.estopLatched ? "safe_stop" : rig.runCmd ? "running" : "idle"; }
  function driveState() { return rig.fault > 0 ? 4 : rig.runCmd ? 1 : 0; }
  function emit(id, name, from, to) {
    frames.push({ id, name, from, to, t: 0, dur: id === 0x020 || id === 0x101 ? 0.55 : 0.34 });
    if (frames.length > 18) frames.shift();
    rig.lastFrame = "0x" + id.toString(16).toUpperCase().padStart(3, "0") + " " + name;
  }
  function doStart() {
    if (rig.estopPressed || rig.estopLatched || rig.fault > 0) { msg("Refused: the drive is latched. Hold Reset first."); return; }
    if (st.busCut) { msg("Refused: no CAN bus. Restore the bus, then reset."); return; }
    if (rig.runCmd) return;
    rig.runCmd = true;
    msg("Start: CMD_SPEED 0x100 carries enable = 1. The drive ramps at 1,200 rpm/s.");
  }
  function doEstop() {
    rig.estopPressed = true; rig.estopLatched = true; rig.runCmd = false; rig.fault = 4;
    emit(0x020, "ESTOP_BROADCAST", 2, 1);
    emit(0x020, "ESTOP_BROADCAST", 2, 0);
    msg("Emergency stop latched: fault_code 4 (estop), drive_state 4 safe stop, enable = 0. Releasing the button does not restart it.");
  }
  function doRelease() {
    rig.estopPressed = false;
    if (rig.estopLatched) msg("Emergency stop released. The drive is STILL latched. Hold Reset for 0.5 s.");
  }
  function doReset() {
    if (rig.estopPressed) { msg("Refused: release the emergency stop button first."); return false; }
    if (st.busCut) { msg("Refused: no bus. The reset frame cannot reach the drive."); return false; }
    rig.fault = 0; rig.estopLatched = false; rig.runCmd = false;
    emit(0x101, "CMD_FAULT_RESET", 0, 1);
    emit(0x020, "ESTOP_BROADCAST", 2, 1);
    msg("Reset sent: 0x101 magic 0x5A and estop reset. Drive is idle. Press Start.");
    return true;
  }
  function resetRig() {
    rig.runCmd = false; rig.estopPressed = false; rig.estopLatched = false; rig.fault = 0; rig.rpm = 0; rig.cmdAge = 0; rig.scan = 0; rig.lastFrame = "none";
    frames.length = 0; simT = 0; compactT = 0; compactState = 0; flash = "";
    tm = { cmd: 0.06, io: 0.03, drv: 0.02, plc: 0.01, hb: 0.1, scan: 0, hbi: 0 };
  }
  function step(dt) {
    simT += dt;
    // periodic frames on the bus
    tm.cmd += dt; tm.io += dt; tm.drv += dt; tm.plc += dt; tm.hb += dt; tm.scan += dt;
    if (tm.scan >= 0.045) { tm.scan = 0; rig.scan += 1; }
    if (st.busCut) {
      rig.cmdAge += dt;
    } else {
      if (tm.cmd >= 0.1) { tm.cmd -= 0.1; emit(0x100, "CMD_SPEED", 0, 1); rig.cmdAge = 0; }
      if (tm.drv >= 0.1) { tm.drv -= 0.1; emit(0x180, "DRIVE_STATUS", 1, 0); }
      if (tm.io >= 0.1) { tm.io -= 0.1; emit(0x200, "IO_STATUS", 2, 0); }
      if (tm.plc >= 0.2) { tm.plc -= 0.2; emit(0x300, "PLC_STATUS", 0, 1); }
      if (tm.hb >= 0.5) {
        tm.hb -= 0.5;
        const pair = [[0, 1], [1, 0], [2, 0]][tm.hbi % 3];
        tm.hbi += 1;
        emit(0x010, "NODE_HEARTBEAT", pair[0], pair[1]);
      }
    }
    // command timeout: CMD_SPEED doubles as the keep alive
    if (rig.cmdAge > 1.0 && rig.fault === 0) {
      rig.fault = 3; rig.runCmd = false;
      msg("Command timeout: 1.0 s without CMD_SPEED. fault_code 3, drive_state 4 safe stop.");
    }
    // motor follows the command; a fault brakes at the quick-stop rate
    const target = rig.runCmd && rig.fault === 0 ? st.demand : 0;
    const rate = rig.fault > 0 ? 6000 : target > rig.rpm ? 1200 : 1800;
    rig.rpm += clamp(target - rig.rpm, -rate * dt, rate * dt);
    for (let i = frames.length - 1; i >= 0; i--) {
      frames[i].t += dt;
      if (frames[i].t > frames[i].dur) frames.splice(i, 1);
    }
    if (compact) {
      compactT += dt;
      if (compactState === 0 && compactT > 2.6) { compactState = 1; doEstop(); compactT = 0; }
      else if (compactState === 1 && compactT > 1.9) { compactState = 2; rig.estopPressed = false; compactT = 0; }
      else if (compactState === 2 && compactT > 1.0) { compactState = 3; rig.fault = 0; rig.estopLatched = false; rig.runCmd = false; emit(0x101, "CMD_FAULT_RESET", 0, 1); compactT = 0; }
      else if (compactState === 3 && compactT > 0.8) { compactState = 0; rig.runCmd = true; compactT = 0; }
    }
  }
  function advance(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.01));
    const h = dt / n;
    for (let i = 0; i < n; i++) step(h);
  }
  const FSTYLE = {
    0x020: { bg: "rgba(255,64,84,.92)", fg: "#fff", short: "ESTOP", full: "ESTOP_BROADCAST" },
    0x101: { bg: "rgba(255,198,92,.92)", fg: "#10131c", short: "RESET", full: "CMD_FAULT_RESET" },
    0x100: { bg: "rgba(27,71,200,.95)", fg: "#fff", short: "CMD", full: "CMD_SPEED" },
    0x180: { bg: "rgba(245,242,234,.92)", fg: "#10131c", short: "DRV", full: "DRIVE_STATUS" },
    0x200: { bg: "rgba(245,242,234,.72)", fg: "#10131c", short: "IO", full: "IO_STATUS" },
    0x300: { bg: "rgba(143,176,255,.85)", fg: "#10131c", short: "PLC", full: "PLC_STATUS" },
    0x010: { bg: "rgba(245,242,234,.22)", fg: "#f5f2ea", short: "HB", full: "NODE_HEARTBEAT" },
  };
  function contact(x, y, bw, on, label, nc, fs) {
    const col = on ? C.blue : "rgba(245,242,234,.32)";
    const g = Math.max(3, fs * 0.38);
    seg(ctx, x, y, x + bw / 2 - g, y, col, 1.6);
    seg(ctx, x + bw / 2 + g, y, x + bw, y, col, 1.6);
    seg(ctx, x + bw / 2 - g, y - fs * 0.9, x + bw / 2 - g, y + fs * 0.9, col, 1.6);
    seg(ctx, x + bw / 2 + g, y - fs * 0.9, x + bw / 2 + g, y + fs * 0.9, col, 1.6);
    if (nc) dash(ctx, x + bw / 2 - g * 1.5, y + fs * 0.7, x + bw / 2 + g * 1.4, y - fs * 0.7, col, 1.2, [2, 2]);
    txt(ctx, label, x + bw / 2, y - fs * 1.25, { size: fs * 0.74, color: on ? C.white : C.dim, align: "center", weight: 600 });
  }
  function coil(x, y, r, on, label, fs) {
    ring(ctx, x + r, y, r, on ? C.red : "rgba(245,242,234,.35)", 1.8, on ? "rgba(255,64,84,.22)" : undefined);
    if (on) ring(ctx, x + r, y, r * 0.45, C.red, 1.4, C.red);
    txt(ctx, label, x + r, y + r + fs * 1.15, { size: fs * 0.74, color: on ? C.red : C.dim, align: "center", weight: 600 });
  }
  function draw() {
    const { w: W, h: H } = w;
    if (W < 2 || H < 2) return;
    screen(ctx, W, H);
    const fs = clamp(W * (compact ? 0.031 : 0.0205), 9, 12.5);
    const pad = W * 0.055;
    const state = plcState(), dState = driveState();
    const safe = rig.fault > 0 || rig.estopLatched;
    txt(ctx, compact ? "PLC/CAN RIG · 250 kbit/s" : W < 560 ? "PLC/CAN RIG · 250 kbit/s · 7 MSG" : "PLC/CAN MOTOR RIG · CAN 2.0A · 250 kbit/s · 7 MESSAGES", pad, 8 + fs * 1.1, { size: fs, color: C.white, weight: 600 });
    txt(ctx, (safe ? "SAFE STOP" : state === "running" ? "RUNNING" : "IDLE") + " · " + Math.round(rig.rpm) + " rpm", W - pad, 8 + fs * 1.1, { size: fs * 0.9, color: safe ? C.red : state === "running" ? C.blue : C.dim, weight: 600, align: "right" });
    const top = 8 + fs * 1.7;
    const nx = compact ? [0.14, 0.5, 0.86] : [0.13, 0.5, 0.87];
    const bx0 = compact ? pad : W * 0.535, bx1 = W - pad;
    const busY = top + (H - top) * (compact ? 0.47 : 0.38);
    const nodeX = [bx0 + (bx1 - bx0) * nx[0], bx0 + (bx1 - bx0) * nx[1], bx0 + (bx1 - bx0) * nx[2]];
    // ladder panel (full only)
    if (!compact) {
      const lx0 = pad, lx1 = W * 0.49, ly0 = top + fs * 0.2, ly1 = H * 0.63;
      ctx.fillStyle = "rgba(245,242,234,.035)";
      rr(ctx, lx0, ly0, lx1 - lx0, ly1 - ly0, 4); ctx.fill();
      txt(ctx, "LADDER · IEC 61131-3 SCAN", lx0 + fs * 0.8, ly0 + fs * 1.25, { size: fs * 0.8, color: C.white, weight: 600 });
      txt(ctx, "SCAN #" + rig.scan, lx1 - fs * 0.8, ly0 + fs * 1.25, { size: fs * 0.74, color: C.dim, align: "right" });
      const railL = lx0 + fs * 1.1, railR = lx1 - fs * 1.1;
      seg(ctx, railL, ly0 + fs * 2.0, railL, ly1 - fs * 0.5, "rgba(245,242,234,.4)", 1.6);
      seg(ctx, railR, ly0 + fs * 2.0, railR, ly1 - fs * 0.5, "rgba(245,242,234,.4)", 1.6);
      const spanX = railR - railL;
      // rung 1
      const y1 = ly0 + (ly1 - ly0) * 0.47;
      const r1 = [
        { label: "START", on: rig.runCmd, nc: false, w: 0.16 },
        { label: "E-STOP", on: !rig.estopLatched && !rig.estopPressed, nc: true, w: 0.16 },
        { label: "BUS OK", on: !st.busCut && rig.fault !== 3, nc: false, w: 0.16 },
        { label: "NO FAULT", on: rig.fault === 0, nc: false, w: 0.18 },
      ];
      const on1 = r1.every((r) => r.on);
      let cx = railL + fs * 0.5;
      seg(ctx, railL, y1, cx, y1, on1 ? C.blue : "rgba(245,242,234,.3)", 1.6);
      r1.forEach((r) => {
        const bw = spanX * r.w;
        contact(cx, y1, bw, r.on, r.label, r.nc, fs);
        cx += bw;
        seg(ctx, cx, y1, cx + spanX * 0.025, y1, on1 ? C.blue : "rgba(245,242,234,.3)", 1.6);
        cx += spanX * 0.025;
      });
      const coilR = fs * 0.78;
      seg(ctx, cx, y1, railR - coilR * 2 - fs * 0.2, y1, on1 ? C.blue : "rgba(245,242,234,.3)", 1.6);
      coil(railR - coilR * 2 - fs * 0.2, y1, coilR, on1, "RUN", fs);
      seg(ctx, railR - coilR * 0.4, y1, railR, y1, on1 ? C.red : "rgba(245,242,234,.3)", 1.6);
      // rung 2
      const y2 = ly0 + (ly1 - ly0) * 0.78;
      const r2 = [
        { label: "RUN", on: rig.runCmd, nc: false, w: 0.2 },
        { label: "DRIVE READY", on: rig.fault === 0 && rig.estopLatched === false, nc: false, w: 0.26 },
      ];
      const on2 = r2.every((r) => r.on);
      let dx = railL + fs * 0.5;
      seg(ctx, railL, y2, dx, y2, on2 ? C.blue : "rgba(245,242,234,.3)", 1.6);
      r2.forEach((r) => {
        const bw = spanX * r.w;
        contact(dx, y2, bw, r.on, r.label, r.nc, fs);
        dx += bw;
        seg(ctx, dx, y2, dx + spanX * 0.04, y2, on2 ? C.blue : "rgba(245,242,234,.3)", 1.6);
        dx += spanX * 0.04;
      });
      seg(ctx, dx, y2, railR - coilR * 2 - fs * 0.2, y2, on2 ? C.blue : "rgba(245,242,234,.3)", 1.6);
      coil(railR - coilR * 2 - fs * 0.2, y2, coilR, on2, "ENABLE", fs);
      seg(ctx, railR - coilR * 0.4, y2, railR, y2, on2 ? C.red : "rgba(245,242,234,.3)", 1.6);
      // scan sweep
      const sp = (tm.scan / 0.045);
      const sx = railL + sp * (railR - railL);
      seg(ctx, sx, ly0 + fs * 1.8, sx, ly1 - fs * 0.4, "rgba(143,176,255,.35)", 1);
      // bus label
      txt(ctx, st.busCut ? "BUS CUT · no frames" : "CAN BUS · 250 kbit/s", bx0, top + fs * 0.9, { size: fs * 0.8, color: st.busCut ? C.red : C.white, weight: 600 });
    }
    // bus + nodes
    const nodeLabels = ["PLC", "DRIVE", "IO"];
    const nodeSub = compact ? ["", "", ""] : [state, FAULTS[rig.fault] === "none" ? "ready" : "fault: " + FAULTS[rig.fault], rig.estopPressed ? "emergency stop pressed" : rig.estopLatched ? "emergency stop latched" : "guard closed"];
    const nbw = compact ? fs * 4.6 : fs * 5.4, nbh = fs * 2.1;
    nodeX.forEach((x, i) => {
      const boxY = busY - nbh - fs * (compact ? 2.4 : 3.4);
      ctx.fillStyle = i === 0 ? "rgba(27,71,200,.35)" : i === 1 ? (safe ? "rgba(255,64,84,.35)" : "rgba(143,176,255,.16)") : "rgba(245,242,234,.1)";
      rr(ctx, x - nbw / 2, boxY, nbw, nbh, 3); ctx.fill();
      ctx.strokeStyle = i === 1 && safe ? C.red : "rgba(245,242,234,.35)"; ctx.lineWidth = 1.1; ctx.stroke();
      txt(ctx, nodeLabels[i], x, boxY + nbh * 0.68, { size: fs * 0.86, color: safe && i === 1 ? C.red : C.white, weight: 600, align: "center" });
      if (!compact && nodeSub[i]) txt(ctx, nodeSub[i], x, boxY + nbh + fs * 1.05, { size: fs * 0.66, color: C.dim, align: "center" });
      seg(ctx, x, boxY + nbh, x, busY, "rgba(245,242,234,.22)", 1.2);
      ring(ctx, x, busY, 3, st.busCut ? C.red : C.blue, 1, st.busCut ? C.red : C.blue);
    });
    dash(ctx, bx0, busY, bx1, busY, st.busCut ? "rgba(255,64,84,.65)" : "rgba(143,176,255,.5)", 1.6, [6, 5]);
    const fw = compact ? fs * 5.2 : fs * 8.8, fh = fs * 1.85, fy = busY - fh - 4;
    frames.forEach((f) => {
      const p = clamp(f.t / f.dur, 0, 1);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const x = nodeX[f.from] + (nodeX[f.to] - nodeX[f.from]) * e;
      const sty = FSTYLE[f.id] || FSTYLE[0x010];
      ctx.globalAlpha = p > 0.88 ? (1 - p) / 0.12 : 1;
      ctx.fillStyle = sty.bg;
      rr(ctx, x - fw / 2, fy, fw, fh, 2); ctx.fill();
      txt(ctx, compact ? sty.short : "0x" + f.id.toString(16).toUpperCase().padStart(3, "0") + " " + sty.short, x, fy + fh * 0.68, { size: fs * 0.72, color: sty.fg, weight: 600, align: "center" });
      ctx.globalAlpha = 1;
    });
    // state chain (full) or status line (compact)
    if (!compact) {
      const states = [["IDLE", state === "idle"], ["RAMP / RUN", state === "running"], ["SAFE STOP", safe]];
      let sx = pad;
      const sy = H * 0.8;
      states.forEach(([label, on], i) => {
        const bw = (W * 0.49 - pad) / 3 - fs * 0.5;
        ctx.fillStyle = on ? (i === 2 ? "rgba(255,64,84,.22)" : "rgba(27,71,200,.35)") : "rgba(245,242,234,.05)";
        rr(ctx, sx, sy, bw, fs * 2.5, 3); ctx.fill();
        ctx.strokeStyle = on ? (i === 2 ? C.red : C.blue) : "rgba(245,242,234,.2)"; ctx.lineWidth = 1; ctx.stroke();
        txt(ctx, label, sx + bw / 2, sy + fs * 1.65, { size: fs * 0.8, color: on ? (i === 2 ? C.red : C.white) : C.dim, weight: 600, align: "center" });
        if (i < 2) txt(ctx, "→", sx + bw + fs * 0.27, sy + fs * 1.6, { size: fs * 0.9, color: C.dim, align: "center" });
        sx += bw + fs * 0.55;
      });
      const line = "drive_state " + dState + " (" + ["stopped", "running", "fault", "coast", "safe_stop"][dState] + ") · fault_code " + rig.fault + " (" + FAULTS[rig.fault] + ") · enable bit " + (rig.runCmd && rig.fault === 0 ? 1 : 0);
      txt(ctx, line, pad, H - fs * 0.85, { size: fs * 0.76, color: safe ? C.red : C.dim, weight: safe ? 600 : 500 });
      api.readout.set([
        ["PLC", state, safe ? "is-red" : ""],
        ["DRIVE", ["stopped", "running", "fault", "coast", "safe_stop"][dState] + " · " + FAULTS[rig.fault], safe ? "is-red" : "is-blue"],
        ["SPEED", Math.round(rig.rpm) + " rpm"],
        ["SCAN", "#" + rig.scan],
        ["LAST FRAME", rig.lastFrame],
      ]);
    } else {
      const line = safe ? "fault " + rig.fault + " " + FAULTS[rig.fault] + " · latched" : state === "running" ? "CAN 0x100 enable = 1 · ramp 1,200 rpm/s" : "idle · waiting for Start";
      txt(ctx, line, pad, H - fs * 0.85, { size: fs * 0.72, color: safe ? C.red : C.dim, weight: safe ? 600 : 500 });
    }
  }
  resetRig();
  if (compact) { st.demand = 1500; rig.runCmd = true; }
  if (!compact && api.controls) {
    buttons(api.controls, [
      { key: "start", label: "Start", aria: "Start the motor", onClick: () => { doStart(); api.rerender(); } },
      { key: "estop", label: "Emergency stop", cls: "is-red", aria: "Inject emergency stop", onClick: () => { if (!rig.estopPressed) doEstop(); api.rerender(); } },
      { key: "release", label: "Release emergency stop", aria: "Release the emergency stop button", onClick: () => { doRelease(); api.rerender(); } },
    ]);
    const holdWrap = document.createElement("div");
    holdWrap.className = "ctl-btns";
    const hb = document.createElement("button");
    hb.type = "button";
    hb.className = "mini-btn hold-btn";
    hb.setAttribute("aria-label", "Hold for 0.5 seconds to reset the latched fault");
    hb.innerHTML = "Hold to reset <span>0.5 s</span>";
    let holdTimer = null, holdT0 = 0, holding = false;
    const stopHold = (cancelled) => {
      if (!holding) return;
      holding = false;
      clearInterval(holdTimer);
      holdTimer = null;
      hb.style.setProperty("--p", "0");
      hb.removeAttribute("data-holding");
      if (cancelled) msg("Reset needs a 0.5 s hold. Not cleared.");
    };
    const startHold = () => {
      if (holding) return;
      holding = true;
      holdT0 = performance.now();
      hb.setAttribute("data-holding", "1");
      holdTimer = setInterval(() => {
        const p = Math.min(1, (performance.now() - holdT0) / 500);
        hb.style.setProperty("--p", p.toFixed(2));
        if (p >= 1) {
          holding = false;
          clearInterval(holdTimer);
          holdTimer = null;
          hb.style.setProperty("--p", "0");
          hb.removeAttribute("data-holding");
          doReset();
          api.rerender();
        }
      }, 30);
    };
    hb.addEventListener("pointerdown", (e) => { e.preventDefault(); startHold(); });
    hb.addEventListener("pointerup", () => stopHold(true));
    hb.addEventListener("pointercancel", () => stopHold(true));
    hb.addEventListener("pointerleave", () => stopHold(true));
    hb.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); startHold(); } });
    hb.addEventListener("keyup", (e) => { if ((e.key === " " || e.key === "Enter") && holding) { e.preventDefault(); stopHold(true); } });
    hb.addEventListener("blur", () => stopHold(true));
    holdWrap.appendChild(hb);
    api.controls.appendChild(holdWrap);
    buttons(api.controls, [{
      key: "bus", label: "Cut CAN bus (fault injection)", aria: "Cut the CAN bus to inject a command timeout fault",
      onClick: (b) => {
        st.busCut = !st.busCut;
        b.setAttribute("aria-pressed", String(st.busCut));
        b.textContent = st.busCut ? "Restore CAN bus" : "Cut CAN bus (fault injection)";
        msg(st.busCut ? "Bus cut. CMD_SPEED stops arriving: the 1.0 s timeout will trip the drive." : "Bus restored. Existing fault stays latched until a 0.5 s reset.");
        api.rerender();
      },
    }]);
    slider(api.controls, { label: "SPEED DEMAND", min: 500, max: 2500, step: 100, value: st.demand, unit: "rpm", aria: "Speed demand in rpm" }, (v) => { st.demand = v; api.rerender(); });
    const p = document.createElement("p");
    p.className = "ctl-note";
    p.setAttribute("role", "status");
    p.textContent = "Latched stop: releasing the emergency stop never restarts. Reset needs a 0.5 s hold, bus up, emergency stop released.";
    api.controls.appendChild(p);
    msgEl = p;
  }
  return {
    kind: "2d",
    resize(nw, nh) { w.w = nw; w.h = nh; },
    frame(t, dt) { advance(dt); draw(); },
    still() {
      resetRig();
      st.busCut = false;
      if (compact) { st.demand = 1500; rig.runCmd = true; for (let i = 0; i < 120; i++) step(0.01); }
      else { for (let i = 0; i < 55; i++) step(0.01); }
      draw();
    },
    redraw() { draw(); },
    destroy() { if (holdTimer) clearInterval(holdTimer); },
  };
}

/* ── Heat Management System ─────────────────────────────────────
   First-order thermal plant with the repo README's threshold fan
   bands (<=30 off, 30-60 47%, 60-85 70%, >85 100%) and the inverted
   PMOS PWM bug. Thermal constants are illustrative example values.
──────────────────────────────────────────────────────────────── */
function makeHeat(api) {
  const ctx = api.canvas.getContext("2d");
  if (!ctx) return null;
  const compact = api.compact;
  const st = { amb: 25, load: 60, fan: 47, inv: false };
  const P = { C: 40, Pmax: 6, Gleak: 0.06, Gfan: 0.28 };
  const SPEED = 24;
  let T = 25, simT = 0, acc = 0, compactT = 0;
  const hist = [];
  const w = { w: 1, h: 1 };
  function band(t) { return t <= 30 ? 0 : t <= 60 ? 47 : t <= 85 ? 70 : 100; }
  function duty() { return st.inv ? 100 - st.fan : st.fan; }
  function cond() { return P.Gleak + P.Gfan * duty() / 100; }
  function teq() { return st.amb + (P.Pmax * st.load / 100) / cond(); }
  function tau() { return P.C / cond(); }
  function resetSim() { T = st.amb; simT = 0; acc = 0; hist.length = 0; }
  resetSim();
  function step(dt) {
    const dsim = dt * SPEED;
    const c = cond();
    T += ((P.Pmax * st.load / 100 - c * (T - st.amb)) / P.C) * dsim;
    simT += dsim; acc += dsim;
    if (acc >= 1) { acc = 0; hist.push(simT, T); if (hist.length > 2 * 620) hist.splice(0, 2); }
  }
  function advance(dt) {
    if (compact) {
      compactT += dt;
      const loadPhase = Math.floor(compactT / 5) % 2;
      const targetLoad = loadPhase === 0 ? 35 : 85;
      st.load += (targetLoad - st.load) * Math.min(1, dt * 2);
      st.fan = 47; st.inv = false; st.amb = 25;
      T = clamp(T, 15, 110);
    }
    step(dt);
  }
  function ledColor(t) { return t <= 30 ? "#5b8def" : t <= 60 ? C.green : t <= 85 ? C.amber : C.red; }
  function draw() {
    const { w: W, h: H } = w;
    if (W < 2 || H < 2) return;
    screen(ctx, W, H);
    const fs = clamp(W * (compact ? 0.031 : 0.021), 9, 12.5);
    const pad = W * 0.055;
    const tNow = simT, eq = teq(), tc = tau(), t95 = 3 * tc;
    txt(ctx, compact ? "HEAT MANAGEMENT" : "HEAT MANAGEMENT · TMP36 · PMOS PWM FAN", pad, 8 + fs * 1.1, { size: fs, color: C.white, weight: 600 });
    txt(ctx, st.inv ? "INVERTED PWM" : "PWM OK", W - pad, 8 + fs * 1.1, { size: fs * 0.88, color: st.inv ? C.red : C.blue, weight: 600, align: "right" });
    const top = 8 + fs * 1.7;
    if (compact) {
      const x0 = pad + fs * 1.9, x1 = W * 0.68, y0 = top + fs * 0.4, y1 = H - fs * 2.0;
      const tMin = 15, tMax = 95;
      const yOf = (v) => y1 - clamp((v - tMin) / (tMax - tMin), 0, 1) * (y1 - y0);
      [30, 60, 85].forEach((b) => dash(ctx, x0, yOf(b), x1, yOf(b), "rgba(245,242,234,.16)", 1, [3, 3]));
      dash(ctx, x0, yOf(Math.min(eq, 110)), x1, yOf(Math.min(eq, 110)), "rgba(143,176,255,.6)", 1, [4, 3]);
      txt(ctx, "95", x0 - 4, yOf(95) + 3, { size: fs * 0.62, color: "rgba(245,242,234,.35)", align: "right" });
      txt(ctx, "60", x0 - 4, yOf(60) + 3, { size: fs * 0.62, color: "rgba(245,242,234,.35)", align: "right" });
      txt(ctx, "30", x0 - 4, yOf(30) + 3, { size: fs * 0.62, color: "rgba(245,242,234,.35)", align: "right" });
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.9; ctx.beginPath();
      let started = false;
      for (let i = 0; i < hist.length; i += 2) {
        const t = hist[i];
        if (t < tNow - 620) continue;
        const x = x0 + (t - (tNow - 620)) / 620 * (x1 - x0);
        const y = yOf(hist[i + 1]);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const rx = W * 0.72;
      txt(ctx, T.toFixed(1) + "°", rx, H * 0.5, { size: fs * 2.0, color: ledColor(T), weight: 600 });
      txt(ctx, "fan " + Math.round(duty()) + "%", rx, H * 0.5 + fs * 1.5, { size: fs * 0.82, color: C.blue, weight: 600 });
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ledColor(T);
        ctx.beginPath(); ctx.arc(rx + i * fs * 1.15, H * 0.5 + fs * 2.6, fs * 0.34, 0, TAU); ctx.fill();
      }
      txt(ctx, "amb " + st.amb + "° · load " + Math.round(st.load) + "% · band " + band(T) + "%", pad, H - fs * 0.8, { size: fs * 0.72, color: C.dim });
      return;
    }
    // chart
    const x0 = pad + fs * 2.2, x1 = W * 0.6, y0 = top + fs * 1.3, y1 = H * 0.8;
    const tMin = 15, tMax = 95;
    const yOf = (v) => y1 - clamp((v - tMin) / (tMax - tMin), 0, 1) * (y1 - y0);
    const bars = [[30, "≤30 OFF"], [60, "30 to 60 · 47%"], [85, "60 to 85 · 70%"]];
    bars.forEach(([b, label], i) => {
      dash(ctx, x0, yOf(b), x1, yOf(b), "rgba(245,242,234,.16)", 1, [4, 4]);
      txt(ctx, label, x0 + 4, yOf(b) - 3, { size: fs * 0.66, color: "rgba(245,242,234,.45)" });
    });
    seg(ctx, x0, y0, x0, y1, "rgba(245,242,234,.25)", 1);
    seg(ctx, x0, y1, x1, y1, "rgba(245,242,234,.25)", 1);
    [15, 30, 45, 60, 75, 90].forEach((t) => {
      txt(ctx, String(t), x0 - 5, yOf(t) + 3, { size: fs * 0.66, color: "rgba(245,242,234,.4)", align: "right" });
    });
    // ambient line + target line + band window
    dash(ctx, x0, yOf(st.amb), x1, yOf(st.amb), "rgba(245,242,234,.3)", 1, [2, 4]);
    txt(ctx, "ambient " + st.amb + " °C", x1, yOf(st.amb) - 4, { size: fs * 0.66, color: "rgba(245,242,234,.45)", align: "right" });
    const eqC = clamp(eq, tMin, tMax);
    dash(ctx, x0, yOf(eqC), x1, yOf(eqC), "rgba(143,176,255,.75)", 1.4, [5, 4]);
    txt(ctx, "steady " + eq.toFixed(1) + " °C", x0 + 4, yOf(eqC) - 4, { size: fs * 0.72, color: C.blue, weight: 600 });
    ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.beginPath();
    let started = false;
    const span = 620;
    const xOf = (t) => x0 + clamp((t - (tNow - span)) / span, 0, 1) * (x1 - x0);
    for (let i = 0; i < hist.length; i += 2) {
      const t = hist[i];
      if (t < tNow - span) continue;
      const x = xOf(t), y = yOf(hist[i + 1]);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    txt(ctx, "TEMP °C · " + span + " s window (time ×" + SPEED + ")", x0, y0 - fs * 0.5, { size: fs * 0.78, color: C.white, weight: 600 });
    // right panel
    const rx = W * 0.64;
    txt(ctx, "PLANT TEMPERATURE", rx, top + fs * 1.0, { size: fs * 0.74, color: C.dim });
    txt(ctx, T.toFixed(1) + " °C", rx, top + fs * 3.4, { size: fs * 2.5, color: ledColor(T), weight: 600 });
    txt(ctx, "FAN " + Math.round(duty()) + "%" + (st.inv ? " (of " + st.fan + "%)" : ""), rx, top + fs * 5.0, { size: fs * 0.95, color: C.blue, weight: 600 });
    txt(ctx, "EQUILIBRIUM " + eq.toFixed(1) + " °C", rx, top + fs * 6.6, { size: fs * 0.82, color: C.dim });
    txt(ctx, "t95 ≈ " + Math.round(t95) + " s  (τ " + Math.round(tc) + " s)", rx, top + fs * 8.1, { size: fs * 0.92, color: C.white, weight: 600 });
    txt(ctx, "REPO BAND AT " + T.toFixed(0) + " °C → " + band(T) + "% FAN", rx, top + fs * 9.6, { size: fs * 0.76, color: C.dim });
    // 8 LED dots
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = ledColor(T);
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(rx + i * fs * 1.6, top + fs * 11.0, fs * 0.42, 0, TAU); ctx.fill();
    }
    txt(ctx, "MTE301 · TMP36 · 16×2 LCD · 80-LED NEOPIXEL", rx, top + fs * 13.0, { size: fs * 0.66, color: "rgba(245,242,234,.4)" });
    if (st.inv) txt(ctx, "PMOS BUG: higher fan % = less cooling", pad, H - fs * 0.8, { size: fs * 0.76, color: C.red, weight: 600 });
    else txt(ctx, "First-order plant · time ×" + SPEED + " · constants illustrative", pad, H - fs * 0.8, { size: fs * 0.72, color: C.dim });
    api.readout.set([
      ["TEMP", T.toFixed(1) + " °C", T > 85 ? "is-red" : T > 60 ? "is-amber" : ""],
      ["EQUILIBRIUM", eq.toFixed(1) + " °C"],
      ["t95", Math.round(t95) + " s"],
      ["FAN", Math.round(duty()) + "%"],
      ["REPO BAND", band(T) + "%"],
      ["PWM", st.inv ? "INVERTED" : "OK", st.inv ? "is-red" : "is-blue"],
    ]);
  }
  if (!compact && api.controls) {
    const softReset = () => { T = st.amb; simT = 0; acc = 0; hist.length = 0; };
    slider(api.controls, { label: "AMBIENT", min: 15, max: 35, step: 1, value: st.amb, unit: "°C", aria: "Ambient temperature in degrees Celsius" }, (v) => { st.amb = v; api.rerender(); });
    slider(api.controls, { label: "HEAT LOAD", min: 10, max: 100, step: 5, value: st.load, unit: "%", aria: "Heat load percent" }, (v) => { st.load = v; api.rerender(); });
    slider(api.controls, { label: "FAN", min: 0, max: 100, step: 1, value: st.fan, unit: "%", aria: "Fan speed percent" }, (v) => { st.fan = v; api.rerender(); });
    toggle(api.controls, { label: "Inverted PWM logic (the PMOS bug)", checked: st.inv, aria: "Inverted PWM logic, the PMOS bug" }, (on) => { st.inv = on; api.rerender(); });
    buttons(api.controls, [{ key: "reset", label: "Reset to ambient", aria: "Reset plant temperature to ambient", onClick: () => { softReset(); api.rerender(); } }]);
    note(api.controls, "Fan % is the duty the plant receives. Repo band shows what the threshold code would command at this temperature.");
  }
  return {
    kind: "2d",
    resize(nw, nh) { w.w = nw; w.h = nh; },
    frame(t, dt) { advance(dt); draw(); },
    still() {
      resetSim();
      if (compact) { st.load = 60; st.fan = 47; st.inv = false; st.amb = 25; }
      for (let i = 0; i < 90; i++) step(0.2);
      draw();
    },
    redraw() { draw(); },
    destroy() {},
  };
}

FACTORY.plc = makePlc;
FACTORY.heat = makeHeat;
/* ── Three.js helpers (CDN through the import map, lazy) ───────── */
let THREE_LIB = null;
async function getThree() {
  if (!THREE_LIB) THREE_LIB = await import("three");
  return THREE_LIB;
}
let manifestPromise = null;
function getManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch("assets/models/index.json?v=2", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  }
  return manifestPromise;
}
/* Small swap-in loader: if assets/models/index.json lists a GLB for
   this viewer, load it and replace the procedural geometry. */
async function loadReplacementModel(THREE, name) {
  const man = await getManifest();
  const file = man && man.models && man.models[name];
  if (!file) return null;
  try {
    const mod = await import("three/addons/loaders/GLTFLoader.js");
    const gltf = await new mod.GLTFLoader().loadAsync("assets/models/" + file + "?v=2");
    return gltf.scene || null;
  } catch (err) {
    console.warn("Model swap failed for " + name + "; keeping procedural geometry.", err);
    return null;
  }
}
function glSetup(THREE, api) {
  const renderer = new THREE.WebGLRenderer({ canvas: api.canvas, antialias: !api.compact, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xe8efff, 0x151a26, 1.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.7); key.position.set(5, 8, 9); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 1.7); rim.position.set(-7, 3, -5); scene.add(rim);
  const warm = new THREE.DirectionalLight(0xffdcb8, 0.75); warm.position.set(-3, 5, 8); scene.add(warm);
  return { renderer, scene, camera };
}
function glMat(THREE, color, metal, rough) {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
}
function fitCamera(radius, aspect, fovDeg) {
  const v = fovDeg * DEG;
  const h = 2 * Math.atan(Math.tan(v / 2) * aspect);
  return (radius / Math.sin(Math.min(v, h) / 2)) * 1.02;
}
function normalizeInto(THREE, obj, size) {
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return;
  const s = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const k = size / Math.max(s.x, s.y, s.z, 0.0001);
  obj.scale.setScalar(k);
  obj.position.copy(c).multiplyScalar(-k);
}

/* Studio environment + CAD material tuning shared by the 3D viewers. */
async function setupStudio(THREE, renderer, scene, opts = {}) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure == null ? 1.08 : opts.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  try {
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = opts.env == null ? 0.72 : opts.env;
    pmrem.dispose();
  } catch (err) {
    // Directional studio lights still carry the scene if the env map cannot load.
  }
}

function cadLook(hex) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const near = (pr, pg, pb, tol) => Math.abs(r - pr) < tol && Math.abs(g - pg) < tol && Math.abs(b - pb) < tol;
  if (near(233, 93, 18, 30) || near(184, 70, 12, 30) || near(201, 22, 45, 30) || near(255, 106, 26, 30)) return [0.34, 0.36];
  if (near(36, 83, 196, 30) || near(23, 60, 149, 30) || near(28, 58, 120, 30)) return [0.32, 0.42];
  if (near(185, 192, 202, 26) || near(215, 221, 231, 26) || near(185, 192, 202, 26)) return [0.85, 0.24];
  if (near(115, 123, 134, 26)) return [0.72, 0.34];
  if (near(16, 18, 22, 16) || near(12, 13, 16, 16)) return [0.02, 0.85];
  if (near(52, 57, 65, 22)) return [0.48, 0.46];
  if (near(27, 30, 35, 18)) return [0.36, 0.52];
  if (near(236, 231, 218, 24) || near(232, 230, 223, 24)) return [0.04, 0.58];
  if (near(31, 91, 61, 30)) return [0.08, 0.55];
  if (near(217, 165, 32, 30)) return [0.75, 0.34];
  if (near(217, 221, 231, 26)) return [0.85, 0.22];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const sat = (mx - mn) / 255, lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (sat > 0.35) return [0.32, 0.4];
  if (lum > 0.62) return [0.78, 0.28];
  if (lum < 0.13) return [0.18, 0.66];
  return [0.5, 0.46];
}

function tuneCadMaterials(THREE, root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (!m || !m.isMeshStandardMaterial || m.userData.cadTuned) return;
      m.userData.cadTuned = true;
      const look = cadLook("#" + m.color.getHexString());
      m.metalness = look[0]; m.roughness = look[1]; m.envMapIntensity = 0.95;
      m.side = THREE.FrontSide;
      m.needsUpdate = true;
    });
  });
}

let shadowTexCache = null;
function softShadowTexture(THREE) {
  if (shadowTexCache) return shadowTexCache;
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.45, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  shadowTexCache = new THREE.CanvasTexture(c);
  return shadowTexCache;
}
function addSoftShadow(THREE, parent, w, d, y, opacity, map) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: map || softShadowTexture(THREE), transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -1; parent.add(m); return m;
}
function addShowroomFloor(THREE, parent, radius, compact) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, compact ? 36 : 64), new THREE.MeshStandardMaterial({ color: 0x121824, roughness: 0.86, metalness: 0.12 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = -0.0015; parent.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.82, radius * 0.825, compact ? 40 : 72), new THREE.MeshBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0.28 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -0.0008; parent.add(ring);
}

/* ── Haptic Joint (3D CAD viewer) ───────────────────────────────
   Five parts built in code from the repo's measured interface sizes:
   motor flange z=0 to knob top z=114 mm, 6 mm shaft, 6.4 mm foot
   hole, 40 mm clamp span, Ø30 knob at 60 mm radius. Part names and
   masses follow the repo table. Outer envelopes are simplified.
──────────────────────────────────────────────────────────────── */
async function makeHaptic(api) {
  const THREE = await getThree();
  const compact = api.compact;
  const { renderer, scene, camera } = glSetup(THREE, api);
  const canvas = api.canvas;
  const root = new THREE.Group();
  root.rotation.set(-0.34, 0.62, 0);
  scene.add(root);
  const hold = new THREE.Group();
  hold.position.z = -5.7;
  root.add(hold);
  const proc = new THREE.Group();
  hold.add(proc);

  const M = {
    plate: glMat(THREE, 0xcfd6e6, 0.45, 0.42),
    housing: glMat(THREE, 0x8290b0, 0.45, 0.4),
    bracket: glMat(THREE, 0x2a56d8, 0.3, 0.42),
    shaft: glMat(THREE, 0xeef2fa, 0.55, 0.28),
    handle: glMat(THREE, 0xd0152e, 0.28, 0.42),
    handleDark: glMat(THREE, 0x9c1123, 0.28, 0.45),
    dark: glMat(THREE, 0x232a3c, 0.4, 0.5),
    white: glMat(THREE, 0xf6f3ec, 0.1, 0.55),
    pcb: glMat(THREE, 0x18233d, 0.15, 0.6),
  };
  function mk(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function extrude(shape, depth, bevel) {
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 22 });
  }
  function roundedRect(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  }
  function hole(shape, x, y, r) {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, TAU, true);
    shape.holes.push(p);
  }
  /* mount plate: 64 x 64 x 8 mm envelope, pilot Ø22, 4 x Ø2.5 on Ø32 BCD */
  const plateShape = roundedRect(6.4, 6.4, 0.55);
  hole(plateShape, 0, 0, 1.1);
  for (let i = 0; i < 4; i++) hole(plateShape, Math.cos(i * Math.PI / 2 + Math.PI / 4) * 1.6, Math.sin(i * Math.PI / 2 + Math.PI / 4) * 1.6, 0.125);
  const plate = mk(extrude(plateShape, 0.8, 0.05), M.plate, 0, 0, 0);
  proc.add(plate);
  /* bearing housing: flange Ø46, body Ø38, two 606 bearings (6 x 17 x 6 mm) */
  const housing = new THREE.Group();
  housing.add(mk(new THREE.CylinderGeometry(2.3, 2.3, 0.5, 32).rotateX(Math.PI / 2), M.housing, 0, 0, 1.05));
  housing.add(mk(new THREE.CylinderGeometry(1.9, 1.9, 2.3, 32).rotateX(Math.PI / 2), M.housing, 0, 0, 2.45));
  housing.add(mk(new THREE.CylinderGeometry(0.86, 0.86, 0.06, 28).rotateX(Math.PI / 2), M.dark, 0, 0, 1.32));
  housing.add(mk(new THREE.CylinderGeometry(0.86, 0.86, 0.06, 28).rotateX(Math.PI / 2), M.dark, 0, 0, 3.58));
  housing.add(mk(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 20).rotateX(Math.PI / 2), M.shaft, 0, 0, 3.6));
  proc.add(housing);
  /* encoder bracket: 6.4 mm foot hole, arm, leg and AS5600 board */
  const bracket = new THREE.Group();
  const footShape = new THREE.Shape();
  footShape.absarc(0, 0, 1.15, 0, TAU, false);
  hole(footShape, 0, 0, 0.32);
  bracket.add(mk(extrude(footShape, 0.3, 0.02), M.bracket, 0, 0, 4.45));
  bracket.add(mk(new THREE.BoxGeometry(0.5, 2.1, 0.34), M.bracket, 0, 1.4, 4.6));
  bracket.add(mk(new THREE.BoxGeometry(0.5, 0.42, 3.6), M.bracket, 0, 2.62, 3.0));
  bracket.add(mk(new THREE.BoxGeometry(1.05, 0.72, 0.14), M.pcb, 0, 1.55, 4.86));
  bracket.add(mk(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16).rotateX(Math.PI / 2), M.white, 0, 1.55, 4.95));
  proc.add(bracket);
  /* shaft: Ø6 h6, 40 mm clamp span, 56 mm long, z = 20..76 mm */
  const shaft = mk(new THREE.CylinderGeometry(0.3, 0.3, 5.6, 28).rotateX(Math.PI / 2), M.shaft, 0, 0, 4.8);
  proc.add(shaft);
  /* handle: Ø16 hub, arm, Ø30 knob at 60 mm radius, top at z = 114 mm */
  const handle = new THREE.Group();
  handle.add(mk(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 28).rotateX(Math.PI / 2), M.handleDark, 0, 0, 8.3));
  handle.add(mk(new THREE.BoxGeometry(1.1, 5.2, 0.5), M.handle, 0, 3.5, 8.85));
  handle.add(mk(new THREE.CylinderGeometry(1.5, 1.5, 2.8, 36).rotateX(Math.PI / 2), M.handle, 0, 6.0, 10.0));
  handle.add(mk(new THREE.CylinderGeometry(1.08, 1.08, 0.08, 32).rotateX(Math.PI / 2), M.white, 0, 6.0, 11.42));
  handle.add(mk(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20).rotateX(Math.PI / 2), M.dark, 0, 6.0, 11.47));
  proc.add(handle);

  const PARTS = [
    { key: "plate", name: "Mount plate", mass: "0.204 kg", dim: "pilot Ø22 · 4 × Ø2.5 on Ø32 BCD", objs: [plate], mats: [M.plate], base: plate.position.clone(), off: new THREE.Vector3(0, 0, -3.6) },
    { key: "housing", name: "Bearing housing", mass: "0.109 kg", dim: "2 × 606 bearings · 6 mm bore", objs: [housing], mats: [M.housing, M.dark], base: housing.position.clone(), off: new THREE.Vector3(0, 0, -1.2) },
    { key: "bracket", name: "Encoder bracket", mass: "0.014 kg", dim: "6.4 H8 foot hole · 12.2 shoulder bore", objs: [bracket], mats: [M.bracket, M.pcb], base: bracket.position.clone(), off: new THREE.Vector3(0, 2.7, 0.3) },
    { key: "shaft", name: "Shaft", mass: "0.005 kg", dim: "Ø6 h6 · 40 mm clamp span", objs: [shaft], mats: [M.shaft], base: shaft.position.clone(), off: new THREE.Vector3(0, 0, 1.3) },
    { key: "handle", name: "Handle", mass: "0.189 kg", dim: "Ø30 knob at 60 mm radius · top at 114 mm", objs: [handle], mats: [M.handle, M.handleDark, M.white], base: handle.position.clone(), off: new THREE.Vector3(0, 0, 4.4) },
  ];
  const MOUNTS = [
    { label: "As drawn", gap: 0.2, note: "holds, zero margin" },
    { label: "2× M3 screws", gap: -0.1, note: "fails" },
    { label: "2 dowels + 6.6 mm", gap: 0.266, note: "holds" },
  ];
  const pickMeshes = [];
  PARTS.forEach((p) => {
    proc.updateMatrixWorld(true);
    p.objs.forEach((o) => o.traverse((ch) => { if (ch.isMesh) { ch.userData.part = p.key; pickMeshes.push(ch); } }));
  });

  let explode = 0, target = 0, selected = "shaft", mount = 0;
  let dragging = false, moved = false, pointerId = null, downX = 0, startTarget = 0, lastUser = -9999;
  let sliderEl = null, toggleEl = null;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function applyExplode() {
    PARTS.forEach((p) => {
      p.objs.forEach((o) => {
        if (p.objs.length === 1) o.position.copy(p.base).addScaledVector(p.off, explode);
        else o.position.copy(p.base);
      });
      if (p.objs.length > 1 && p.key === "shaft") p.objs[0].position.copy(p.base).addScaledVector(p.off, explode);
    });
    /* groups' children stay put; only the group origin moves */
  }
  function highlight() {
    PARTS.forEach((p) => {
      p.mats.forEach((m) => m.emissive.setHex(p.key === selected ? 0x1d2c5c : 0x000000));
    });
  }
  function syncControls() {
    if (sliderEl) sliderEl.set(Math.round(target * 100));
    if (toggleEl) toggleEl.setAttribute("aria-pressed", String(target > 0.5));
  }
  function updateReadout() {
    if (compact) return;
    const p = PARTS.find((x) => x.key === selected) || PARTS[0];
    const m = MOUNTS[mount];
    api.readout.set([
      ["PART", p.name],
      ["MASS", p.mass],
      ["KEY SIZE", p.dim],
      ["EXPLODE", Math.round(explode * 100) + "%"],
      ["FOOT GAP", (m.gap > 0 ? "+" : "") + m.gap.toFixed(3) + " mm · " + m.note, m.gap < 0 ? "is-red" : m.gap > 0.2 ? "is-blue" : ""],
    ]);
  }
  function setSelected(key) {
    if (!key) return;
    selected = key;
    highlight();
    updateReadout();
    if (selectEl) selectEl.value = key;
  }
  function pickPart(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickMeshes, false);
    return hits.length ? hits[0].object.userData.part : null;
  }
  canvas.addEventListener("pointerdown", (e) => {
    pointerId = e.pointerId; downX = e.clientX; startTarget = target; dragging = true; moved = false; lastUser = performance.now();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - downX;
    if (!moved && Math.abs(dx) > 4) moved = true;
    if (!moved) return;
    e.preventDefault();
    target = clamp(startTarget + dx / (compact ? 150 : 250), 0, 1);
    explode = target;
    lastUser = performance.now();
    applyExplode();
    syncControls();
    updateReadout();
    if (api.reduced) renderer.render(scene, camera);
  });
  let suppressUntil = 0;
  canvas.addEventListener("click", (ev) => {
    if (compact && performance.now() < suppressUntil) {
      suppressUntil = 0;
      ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    }
  }, { capture: true });
  const endDrag = (e) => {
    if (e.pointerId !== pointerId) return;
    dragging = false; pointerId = null;
    if (moved) {
      if (compact) suppressUntil = performance.now() + 450;
      syncControls();
    } else if (!compact) {
      const key = pickPart(e);
      if (key) setSelected(key);
    }
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  let selectEl = null;
  if (!compact && api.controls) {
    sliderEl = slider(api.controls, { label: "EXPLODE", min: 0, max: 100, step: 1, value: 0, unit: "%", aria: "Exploded view amount in percent" }, (v) => {
      target = v / 100; lastUser = performance.now();
      if (toggleEl) toggleEl.setAttribute("aria-pressed", String(v > 50));
      api.rerender();
    });
    const btns = buttons(api.controls, [{
      key: "toggle", label: "Exploded view", aria: "Toggle exploded view",
      onClick: (b) => {
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on));
        target = on ? 1 : 0; lastUser = performance.now();
        if (sliderEl) sliderEl.set(on ? 100 : 0);
        api.rerender();
      },
    }]);
    toggleEl = btns.toggle;
    toggleEl.setAttribute("aria-pressed", "false");
    selectEl = select(api.controls, { label: "Part", aria: "Highlight a part", options: PARTS.map((p) => ({ value: p.key, label: p.name })), value: selected }, (v) => { setSelected(v); api.rerender(); });
    const set = document.createElement("fieldset");
    set.className = "ctl-fieldset";
    const leg = document.createElement("legend");
    leg.textContent = "Mounting at the bracket foot";
    set.appendChild(leg);
    MOUNTS.forEach((m, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "mini-btn"; b.textContent = m.label;
      b.setAttribute("aria-pressed", String(i === 0));
      b.addEventListener("click", () => {
        mount = i;
        Array.from(set.querySelectorAll("button")).forEach((x, j) => x.setAttribute("aria-pressed", String(j === i)));
        updateReadout();
        api.rerender();
      });
      set.appendChild(b);
    });
    api.controls.appendChild(set);
    note(api.controls, "Drag across the model to separate or assemble the parts. Click a part or use the Part menu. Geometry is procedural; drop a GLB in assets/models/ to swap it in.");
  }
  highlight();
  applyExplode();

  /* optional GLB swap from assets/models/ */
  loadReplacementModel(THREE, "haptic-joint").then((model) => {
    if (!model || api.destroyed) return;
    normalizeInto(THREE, model, 10.5);
    proc.visible = false;
    const wrap = new THREE.Group();
    wrap.add(model);
    hold.add(wrap);
    renderer.render(scene, camera);
  });

  function render() {
    if (!api.compact) updateReadout();
    renderer.render(scene, camera);
  }
  return {
    kind: "gl",
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.position.set(0, 0.8, fitCamera(10.6, camera.aspect, 32));
      camera.lookAt(0, 0.8, 0);
      applyExplode();
      render();
    },
    frame(t, dt) {
      if (compact && !dragging && performance.now() - lastUser > 2600) {
        target = 0.22 + 0.34 * (0.5 + 0.5 * Math.sin(t * 0.75));
      }
      if (!api.reduced) root.rotation.y = 0.62 + Math.sin(t * 0.32) * 0.14;
      if (!dragging) {
        const k = 1 - Math.exp(-dt * 9);
        explode += (target - explode) * k;
        applyExplode();
      }
      render();
    },
    still() {
      root.rotation.y = 0.62;
      explode = target;
      applyExplode();
      render();
    },
    redraw() { applyExplode(); render(); },
    destroy() {
      api.destroyed = true;
      scene.traverse((o) => {
        if (o.isMesh) {
          if (o.geometry) o.geometry.dispose();
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      if (renderer.forceContextLoss) { try { renderer.forceContextLoss(); } catch (_) {} }
    },
  };
}

/* ── IMU-Based Robotic Arm (3D) ─────────────────────────────────
   Simulated MPU-6050 stream at 200 Hz (accel noise, gyro bias)
   through a complementary filter driving a procedural 3D arm with
   SG90-style servo lag. Firmware is in progress; no hardware
   captures exist in the repo.
──────────────────────────────────────────────────────────────── */
async function makeImu(api) {
  const THREE = await getThree();
  const compact = api.compact;
  const { renderer, scene, camera } = glSetup(THREE, api);
  const canvas = api.canvas;
  await setupStudio(THREE, renderer, scene, { compact, env: compact ? 0.5 : 0.72 });
  const world = new THREE.Group();
  scene.add(world);
  const floor = new THREE.Group();
  world.add(floor);
  addShowroomFloor(THREE, floor, compact ? 0.46 : 0.54, compact);
  const shadowTex = softShadowTexture(THREE);
  addSoftShadow(THREE, floor, 0.46, 0.42, 0.001, 0.82, shadowTex);

  /* Pivots in CadQuery coordinates, metres: X right, Y depth, Z up. The GLB
     is built from real solids in build_models.py with these same offsets. */
  const A = { yawZ: 0.162, shZ: 0.310, l1: 0.340, l2: 0.300, a0: -25 * DEG, b0: 110 * DEG };
  const P_YAW = [0, 0, A.yawZ], P_SH = [0, 0, A.shZ];
  const P_EL = [A.l1 * Math.sin(A.a0), 0, A.shZ + A.l1 * Math.cos(A.a0)];
  const P_WR = [P_EL[0] + A.l2 * Math.sin(A.a0 + A.b0), 0, P_EL[2] + A.l2 * Math.cos(A.a0 + A.b0)];
  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  world.add(cadRoot);
  const yawPivot = new THREE.Group();
  yawPivot.position.set(P_YAW[0], P_YAW[1], P_YAW[2]); cadRoot.add(yawPivot);
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(P_SH[0] - P_YAW[0], P_SH[1] - P_YAW[1], P_SH[2] - P_YAW[2]); yawPivot.add(shoulderPivot);
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(P_EL[0] - P_SH[0], P_EL[1] - P_SH[1], P_EL[2] - P_SH[2]); shoulderPivot.add(elbowPivot);
  const gripperPivot = new THREE.Group();
  gripperPivot.position.set(P_WR[0] - P_EL[0], P_WR[1] - P_EL[1], P_WR[2] - P_EL[2]); elbowPivot.add(gripperPivot);
  const pivots = { base: [0, 0, 0], turret: P_YAW, upper: P_SH, forearm: P_EL, gripper: P_WR };
  const groups = { base: cadRoot, turret: yawPivot, upper: shoulderPivot, forearm: elbowPivot, gripper: gripperPivot };
  const tip = new THREE.Object3D(); tip.position.set(0, 0, 0.16); gripperPivot.add(tip);
  const armShadow = addSoftShadow(THREE, floor, 0.3, 0.3, 0.0018, 0.28, shadowTex);
  const tmpV = new THREE.Vector3();
  let attached = 0;
  let modelScene = null;
  try { modelScene = await loadReplacementModel(THREE, "imu-arm"); } catch (err) { modelScene = null; }
  if (modelScene && !api.destroyed) {
    tuneCadMaterials(THREE, modelScene);
    const parts = [];
    modelScene.traverse((o) => {
      if (!o.name || !/^arm_(base|turret|upper|forearm|gripper)__/.test(o.name)) return;
      let p = o.parent, skip = false;
      while (p) { if (p.name && /^arm_(base|turret|upper|forearm|gripper)__/.test(p.name)) { skip = true; break; } p = p.parent; }
      if (!skip) parts.push(o);
    });
    parts.forEach((o) => {
      if (o.parent) o.parent.remove(o);
      const key = o.name.split("__")[0].replace("arm_", "");
      const g = groups[key] || cadRoot;
      const pv = pivots[key] || [0, 0, 0];
      o.position.set(-pv[0], -pv[1], -pv[2]);
      o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      g.add(o);
      attached++;
    });
  }
  if (!attached) {
    // Small fallback assembly if the GLB is missing: the viewer still moves.
    const om = glMat(THREE, 0xe95d12, 0.34, 0.38), gm = glMat(THREE, 0x343941, 0.5, 0.45), sm = glMat(THREE, 0xb9c0ca, 0.85, 0.26);
    const fb = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    fb(cadRoot, new THREE.BoxGeometry(0.26, 0.22, 0.014), gm, 0, 0, 0.007);
    fb(cadRoot, new THREE.CylinderGeometry(0.072, 0.072, 0.14, 24), om, 0, 0, 0.09);
    fb(yawPivot, new THREE.BoxGeometry(0.12, 0.106, 0.12), gm, 0, 0, 0.07);
    fb(shoulderPivot, new THREE.BoxGeometry(0.058, 0.044, 0.30), om, 0, 0, 0.17);
    fb(elbowPivot, new THREE.BoxGeometry(0.046, 0.038, 0.26), om, 0, 0, 0.15);
    fb(gripperPivot, new THREE.BoxGeometry(0.082, 0.060, 0.07), gm, 0, 0, 0.055);
    fb(gripperPivot, new THREE.BoxGeometry(0.016, 0.036, 0.08), sm, -0.03, 0, 0.136);
    fb(gripperPivot, new THREE.BoxGeometry(0.016, 0.036, 0.08), sm, 0.03, 0, 0.136);
  }

  /* simulation state */
  const st = { tau: 80, drift: true, device: false };
  const BIAS = 3.0, NOISE_A = 1.1;
  let trueRoll = 0, truePitch = 0, fusedRoll = 0, fusedPitch = 0;
  let accRoll = 0, accPitch = 0, gyroRate = 0, prevRoll = null, prevPitch = null;
  let targetRoll = 0, targetPitch = 0, pointerOn = false, ptrRoll = 0, ptrPitch = 0;
  let devRoll = 0, devPitch = 0, deviceOn = false;
  const servo = { base: 90, sh: 96, el: 72 };
  let sensorAcc = 0, lastReadout = -9;
  const camTarget = new THREE.Vector3(0.05, 0.35, 0);
  const camDir = new THREE.Vector3(0.55, 0.26, 0.78).normalize();

  function applyPose() {
    yawPivot.rotation.z = (servo.base - 90) * DEG;
    shoulderPivot.rotation.y = (servo.sh - 96) * DEG;
    elbowPivot.rotation.y = -(servo.el - 72) * DEG;
    world.updateMatrixWorld(true);
    tip.getWorldPosition(tmpV);
    const hgt = Math.max(0, tmpV.y);
    const sc = clamp(0.7 + hgt * 0.9, 0.6, 1.8);
    armShadow.position.set(tmpV.x, 0.0018, tmpV.z);
    armShadow.scale.set(sc, sc, sc);
    armShadow.material.opacity = clamp(0.3 - hgt * 0.16, 0.08, 0.3);
  }
  function pulse(ev) {
    if (ev.pointerType === "mouse") return;
    pointerOn = true;
    const r = canvas.getBoundingClientRect();
    ptrRoll = clamp(((ev.clientX - r.left) / r.width * 2 - 1) * 30, -30, 30);
    ptrPitch = clamp((1 - (ev.clientY - r.top) / r.height * 2) * 24, -24, 24);
  }
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointerOn = true;
    ptrRoll = clamp(((e.clientX - r.left) / r.width * 2 - 1) * 30, -30, 30);
    ptrPitch = clamp((1 - (e.clientY - r.top) / r.height * 2) * 24, -24, 24);
    if (api.reduced) { /* still mode: show the pointer pose on the still frame */ simulate(1 / 30, true); stillFrame(); }
  });
  canvas.addEventListener("pointerleave", () => { pointerOn = false; });
  canvas.addEventListener("pointerdown", pulse);

  function noise() { return (Math.random() + Math.random() - 1) * NOISE_A; }
  function simulate(dt, oneStep) {
    if (oneStep) {
      trueRoll += (ptrRoll - trueRoll) * 0.35; truePitch += (ptrPitch - truePitch) * 0.35;
      const alpha = st.tau / (st.tau + 5);
      fusedRoll = alpha * fusedRoll + (1 - alpha) * trueRoll;
      fusedPitch = alpha * fusedPitch + (1 - alpha) * truePitch;
      accRoll = trueRoll + 0.6; accPitch = truePitch - 0.5; gyroRate = st.drift ? BIAS : 0;
    } else {
      if (st.device && deviceOn) { targetRoll = devRoll; targetPitch = devPitch; }
      else if (pointerOn) { targetRoll = ptrRoll; targetPitch = ptrPitch; }
      else if (compact) { targetRoll = 26 * Math.sin(performance.now() / 1000 * 0.85); targetPitch = 20 * Math.sin(performance.now() / 1000 * 0.6 + 0.7); }
      else { targetRoll += (0 - targetRoll) * (1 - Math.exp(-dt * 2)); targetPitch += (0 - targetPitch) * (1 - Math.exp(-dt * 2)); }
      const kHand = 1 - Math.exp(-dt * 8);
      trueRoll += (targetRoll - trueRoll) * kHand;
      truePitch += (targetPitch - truePitch) * kHand;
      const gRoll = prevRoll === null ? 0 : (trueRoll - prevRoll) / Math.max(dt, 0.001);
      const gPitch = prevPitch === null ? 0 : (truePitch - prevPitch) / Math.max(dt, 0.001);
      prevRoll = trueRoll; prevPitch = truePitch;
      sensorAcc += dt;
      const ticks = Math.min(Math.floor(sensorAcc / 0.005), 6);
      sensorAcc -= ticks * 0.005;
      const alpha = st.tau / (st.tau + 5);
      for (let i = 0; i < ticks; i++) {
        accRoll = trueRoll + noise();
        accPitch = truePitch + noise();
        gyroRate = gRoll + (st.drift ? BIAS : 0) + noise() * 0.8;
        const gp = gPitch + noise() * 0.8;
        fusedRoll = alpha * (fusedRoll + gyroRate * 0.005) + (1 - alpha) * accRoll;
        fusedPitch = alpha * (fusedPitch + gp * 0.005) + (1 - alpha) * accPitch;
      }
      if (!ticks) { accRoll += (trueRoll + noise() - accRoll) * 0.05; accPitch += (truePitch + noise() - accPitch) * 0.05; }
      const baseDeg = clamp(90 + fusedRoll * 1.9, 10, 170);
      const shDeg = clamp(96 + fusedPitch * 1.4, 30, 160);
      const elDeg = clamp(72 - fusedPitch * 1.0, 20, 150);
      const kS = 1 - Math.exp(-dt * 18);
      servo.base += (baseDeg - servo.base) * kS;
      servo.sh += (shDeg - servo.sh) * kS;
      servo.el += (elDeg - servo.el) * kS;
    }
    applyPose();
  }
  function updateReadout() {
    if (compact) return;
    api.readout.set([
      ["FUSED TILT", "roll " + fusedRoll.toFixed(1) + "° · pitch " + fusedPitch.toFixed(1) + "°"],
      ["RAW ACCEL", "roll " + accRoll.toFixed(1) + "° · noisy"],
      ["GYRO", "bias +" + (st.drift ? BIAS.toFixed(1) : "0.0") + "°/s"],
      ["SERVOS", "base " + Math.round(servo.base) + "° · sh " + Math.round(servo.sh) + "° · el " + Math.round(servo.el) + "°"],
      ["FILTER", "τ " + st.tau + " ms · 200 Hz"],
    ]);
  }
  function stillFrame() {
    renderer.render(scene, camera);
    updateReadout();
  }
  if (!compact && api.controls) {
    slider(api.controls, { label: "SMOOTHING", min: 10, max: 300, step: 5, value: st.tau, unit: "ms", aria: "Complementary filter smoothing time constant in milliseconds" }, (v) => {
      st.tau = v;
      if (api.reduced) { simulate(1 / 30, true); stillFrame(); } else api.rerender();
    });
    toggle(api.controls, { label: "Add gyro bias drift (3°/s)", checked: st.drift, aria: "Add gyro bias drift" }, (on) => {
      st.drift = on;
      if (api.reduced) stillFrame(); else api.rerender();
    });
    if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      const btns = buttons(api.controls, [{
        key: "tilt", label: "Use device tilt", aria: "Use device tilt to drive the arm",
        onClick: (b) => {
          const turnOn = () => {
            deviceOn = !deviceOn;
            st.device = deviceOn;
            b.setAttribute("aria-pressed", String(deviceOn));
            if (deviceOn && !window.__imuTiltBound) {
              window.__imuTiltBound = true;
              window.addEventListener("deviceorientation", (ev) => {
                devRoll = clamp(ev.gamma || 0, -30, 30);
                devPitch = clamp(((ev.beta || 0) - 45) * 0.6, -24, 24);
              });
            }
          };
          const DOE = window.DeviceOrientationEvent;
          if (!deviceOn && typeof DOE.requestPermission === "function") {
            DOE.requestPermission().then((res) => { if (res === "granted") turnOn(); }).catch(() => {});
          } else turnOn();
        },
      }]);
      btns.tilt.setAttribute("aria-pressed", "false");
    }
    note(api.controls, "Move the pointer over the canvas to tilt your hand. On a phone, press Use device tilt. The stream is simulated; no hardware captures are in the repo.");
  }
  applyPose();

  return {
    kind: "gl",
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const d = fitCamera(0.52, camera.aspect, 32);
      camera.position.copy(camTarget).addScaledVector(camDir, d);
      camera.lookAt(camTarget);
      renderer.render(scene, camera);
    },
    frame(t, dt) {
      simulate(dt, false);
      renderer.render(scene, camera);
      if (t - lastReadout > 0.12) { lastReadout = t; updateReadout(); }
    },
    still() {
      trueRoll = 13; truePitch = 9; fusedRoll = 13; fusedPitch = 9;
      accRoll = 14.1; accPitch = 8.2; gyroRate = st.drift ? BIAS : 0;
      servo.base = clamp(90 + fusedRoll * 1.9, 10, 170);
      servo.sh = clamp(96 + fusedPitch * 1.4, 30, 160);
      servo.el = clamp(72 - fusedPitch * 1.0, 20, 150);
      applyPose();
      stillFrame();
    },
    redraw() { applyPose(); stillFrame(); },
    destroy() {
      api.destroyed = true;
      scene.traverse((o) => {
        if (o.isMesh) {
          if (o.geometry) o.geometry.dispose();
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      if (renderer.forceContextLoss) { try { renderer.forceContextLoss(); } catch (_) {} }
    },
  };
}

FACTORY.haptic = makeHaptic;
FACTORY.imu = makeImu;
/* ── viewer manager ─────────────────────────────────────────────
   app.js calls mountViewer once per element. The manager owns the
   2D backing store, resize and the animation loop; the caller owns
   start/stop from IntersectionObserver, so a canvas only runs while
   it is on screen. Reduced motion never calls start().
──────────────────────────────────────────────────────────────── */
export async function mountViewer(el, opts = {}) {
  const name = el.dataset.viewer;
  const factory = FACTORY[name];
  if (!factory) return null;
  const compact = el.dataset.mode === "compact";
  const canvas = el.querySelector("canvas");
  if (!canvas) return null;
  const controls = compact ? null : el.querySelector("[data-viewer-controls]");
  const readout = makeReadout(compact ? null : el.querySelector("[data-viewer-readout]"));
  if (controls) controls.innerHTML = "";
  let running = false, dead = false, raf = 0, last = 0, w = 1, h = 1, ro = null, inst = null;
  const api = {
    canvas, compact, reduced: !!opts.reduced, controls, readout, destroyed: false,
    rerender() {
      if (dead || !inst || running) return;
      if (inst.redraw) inst.redraw(); else inst.still();
    },
  };
  try {
    inst = await factory(api);
  } catch (err) {
    console.warn("Viewer " + name + " could not start.", err);
    return null;
  }
  if (!inst) return null;
  const resize = (initial) => {
    if (dead) return;
    const r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    w = Math.round(r.width);
    h = Math.round(r.height);
    const dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2);
    if (inst.kind === "2d") {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const c2 = canvas.getContext("2d");
      if (c2) c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    inst.resize(w, h, dpr);
    if (initial) inst.still();
    else if (!running) { if (inst.redraw) inst.redraw(); else inst.still(); }
  };
  ro = new ResizeObserver(() => resize(false));
  ro.observe(canvas);
  resize(true);
  const loop = (now) => {
    if (!running || dead) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (document.hidden) return;
    try {
      inst.frame(now / 1000, dt);
    } catch (err) {
      running = false;
      console.warn("Viewer " + name + " stopped after an error.", err);
    }
  };
  return {
    start() {
      if (dead || running || !inst) return;
      if (api.reduced) { inst.still(); return; }
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    destroy() {
      if (dead) return;
      dead = true;
      running = false;
      api.destroyed = true;
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      try { if (inst.destroy) inst.destroy(); } catch (_) {}
    },
    get running() { return running; },
  };
}
