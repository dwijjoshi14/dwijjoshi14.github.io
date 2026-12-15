/* ------------------------------------------------------------------
   dwij joshi — motion layer
   One ticker, react-spring-style solvers, Lenis glide, scroll triggers,
   spring text reveals, a pinned horizontal track and a scrubbed seam.
------------------------------------------------------------------- */

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);

const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const MOBILE_TRACK = window.matchMedia("(max-width: 900px)");

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ── ticker ────────────────────────────────────────────────────── */
const ticker = new Set();
let rafId = 0;

function loop(now) {
  for (const sub of Array.from(ticker)) {
    if (now - sub.last < sub.interval) continue;
    const dt = sub.last ? Math.min(0.064, (now - sub.last) / 1000) : 1 / 60;
    sub.last = now;
    sub.fn(dt, now);
  }
  rafId = ticker.size ? requestAnimationFrame(loop) : 0;
}

function subscribe(fn, interval = 0) {
  const sub = { fn, interval, last: 0 };
  ticker.add(sub);
  if (!rafId) rafId = requestAnimationFrame(loop);
  return () => ticker.delete(sub);
}

/* ── smooth scroll ─────────────────────────────────────────────── */
let lenis = null;
if (!REDUCED) {
  try {
    const mod = await import("lenis");
    const Lenis = mod.default;
    lenis = new Lenis({
      lerp: 0.095,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });
    subscribe((_dt, now) => lenis.raf(now), 0);
  } catch (err) {
    lenis = null;
  }
}

function goTo(target) {
  if (!target) return;
  if (lenis) {
    lenis.scrollTo(target, {
      offset: 0,
      duration: 1.5,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  } else {
    target.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  }
}

/* ── spring solver (react-spring's damped spring, mass 1) ──────── */
class Spring {
  constructor(value, { tension = 170, friction = 26, precision = 0.0008 } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.tension = tension;
    this.friction = friction;
    this.precision = precision;
    this.resting = true;
  }
  to(target) {
    this.target = target;
    this.resting = false;
    return this;
  }
  update(dt) {
    if (this.resting) return true;
    const steps = Math.min(64, Math.max(1, Math.ceil(dt * 1000)));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      this.velocity += (-this.tension * (this.value - this.target) - this.friction * this.velocity) * h;
      this.value += this.velocity * h;
      if (Math.abs(this.velocity) < 0.01 && Math.abs(this.target - this.value) < this.precision) {
        this.value = this.target;
        this.velocity = 0;
        this.resting = true;
        return true;
      }
    }
    return false;
  }
}

const running = new Set();

function animate({
  from = 0,
  to = 1,
  tension = 170,
  friction = 26,
  delay = 0,
  onUpdate,
  onRest,
} = {}) {
  if (REDUCED) {
    onUpdate?.(to);
    onRest?.();
    return;
  }
  const spring = new Spring(from, { tension, friction });
  spring.to(to);
  running.add({ spring, delay, onUpdate, onRest });
}

subscribe((dt) => {
  for (const item of Array.from(running)) {
    if (item.delay > 0) {
      item.delay -= dt * 1000;
      continue;
    }
    const resting = item.spring.update(dt);
    item.onUpdate?.(item.spring.value);
    if (resting) {
      running.delete(item);
      item.onRest?.();
    }
  }
}, 0);

/* ── in-view gate ──────────────────────────────────────────────── */
function inView(el, cb, { margin = "0px 0px -12% 0px", once = true } = {}) {
  if (!el) return;
  if (!("IntersectionObserver" in window)) {
    cb();
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        cb();
        if (once) io.disconnect();
      }
    },
    { rootMargin: margin }
  );
  io.observe(el);
}

/* ── text engine ───────────────────────────────────────────────── */
function revealText(
  el,
  { by = "word", stagger = 55, tension = 170, friction = 26, delay = 0, distance = 0.34, auto = true } = {}
) {
  if (!el) return { start() {} };
  const raw = (el.textContent || "").replace(/\s+/g, " ").trim();

  // Keep the red <em> accent: each part of the line carries its own colour.
  const parts = [];
  el.childNodes.forEach((node) => {
    if (node.nodeType === 3) parts.push({ text: node.nodeValue || "", em: false });
    else if (node.nodeName === "EM") parts.push({ text: node.textContent || "", em: true });
    else parts.push({ text: node.textContent || "", em: false });
  });

  el.textContent = "";
  el.classList.add("reveal-text");
  el.setAttribute("aria-label", raw);

  const units = [];
  const makeUnit = (segments) => {
    const outer = document.createElement("span");
    outer.className = "rt-u";
    outer.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.className = "rt-i";
    segments.forEach((seg) => {
      if (!seg.em) {
        inner.appendChild(document.createTextNode(seg.text));
        return;
      }
      const mark = document.createElement("em");
      mark.className = "is-em";
      mark.textContent = seg.text;
      inner.appendChild(mark);
    });
    inner.style.opacity = "0";
    inner.style.transform = `translate3d(0, ${distance}em, 0)`;
    outer.appendChild(inner);
    units.push(inner);
    return outer;
  };

  // Words are split by whitespace only: a mid-word <em> ("experi<em>ence</em>")
  // stays inside its word instead of becoming a separate, gap-separated unit.
  const words = [];
  let breakBefore = true;
  parts.forEach((part) => {
    const text = part.text;
    const leading = /^\s/.test(text);
    const trailing = /\s$/.test(text);
    const pieces = text.trim().split(/\s+/).filter(Boolean);
    pieces.forEach((word, i) => {
      if (i > 0 || leading || breakBefore || words.length === 0) words.push({ segments: [] });
      words[words.length - 1].segments.push({ text: word, em: part.em });
    });
    if (pieces.length) breakBefore = trailing;
  });

  if (by === "char") {
    words.forEach(({ segments }) => {
      const wrap = document.createElement("span");
      wrap.className = "rt-word";
      segments.forEach((seg) => {
        Array.from(seg.text).forEach((ch) => wrap.appendChild(makeUnit([{ text: ch, em: seg.em }])));
      });
      el.appendChild(wrap);
    });
  } else {
    words.forEach(({ segments }) => el.appendChild(makeUnit(segments)));
  }

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    units.forEach((unit, i) => {
      animate({
        tension,
        friction,
        delay: delay + i * stagger,
        onUpdate: (p) => {
          unit.style.opacity = String(p);
          unit.style.transform = `translate3d(0, ${(1 - p) * distance}em, 0)`;
        },
        onRest: () => {
          unit.style.willChange = "";
        },
      });
    });
  };

  if (auto) inView(el, start, { margin: "0px 0px -8% 0px" });
  return { start };
}

/* ── scroll triggers ───────────────────────────────────────────── */
const triggers = [];

function addTrigger(el, start, end, onProgress) {
  if (!el) return;
  triggers.push({ el, start, end, onProgress, last: -1 });
}

function posesFor(rect, vh) {
  const half = rect.height / 2;
  return {
    top_top: rect.top,
    center_top: rect.top + half,
    bottom_top: rect.bottom,
    top_bottom: rect.top - vh,
    center_bottom: rect.top + half - vh,
    bottom_bottom: rect.bottom - vh,
    top_center: rect.top - vh / 2,
    center_center: rect.top + half - vh / 2,
    bottom_center: rect.bottom - vh / 2,
  };
}

subscribe(() => {
  const vh = window.innerHeight;
  for (const trigger of triggers) {
    const rect = trigger.el.getBoundingClientRect();
    if (rect.bottom < -vh || rect.top > vh * 2) continue;
    const poses = posesFor(rect, vh);
    const start = poses[trigger.start];
    const end = poses[trigger.end];
    const length = Math.abs(start - end) || 1;
    const progress = clamp01(1 - (start + length) / length);
    if (Math.abs(progress - trigger.last) < 0.0005) continue;
    trigger.last = progress;
    trigger.onProgress(progress);
  }
}, 12);

/* ── loading veil + entrance ───────────────────────────────────── */
const veil = $("#veil");
const veilInner = $("#veilInner");
const veilPct = $("#veilPct");
const veilMeter = $("#veilMeter");
const heroReveals = [];

function bootVeil() {
  if (!veil) {
    document.body.classList.add("is-entered");
    heroReveals.forEach((r) => r.start());
    return;
  }

  if (REDUCED) {
    veil.classList.add("is-gone");
    veil.remove();
    document.body.classList.add("is-entered");
    heroReveals.forEach((r) => r.start());
    return;
  }

  const progress = new Spring(0, { tension: 12, friction: 30 });
  progress.to(0.68);

  let removed = false;
  const paint = () => {
    const p = clamp01(progress.value);
    if (veilMeter) veilMeter.style.transform = `scaleX(${p})`;
    if (veilPct) {
      const pct = Math.round(p * 100) >= 99 ? 100 : Math.round(p * 100);
      veilPct.textContent = String(pct).padStart(2, "0");
    }
  };

  const stopPaint = subscribe((dt) => {
    if (removed) return;
    progress.update(dt);
    paint();
  }, 0);

  const exit = () => {
    if (removed) return;
    // beat 1 — the veil's own content clears
    veilInner?.classList.add("is-cleared");
    setTimeout(() => {
      if (removed) return;
      // beat 2 — the veil lifts and the page begins
      veil.classList.add("is-gone");
      document.body.classList.add("is-entered");
      heroReveals.forEach((r, i) => setTimeout(() => r.start(), i * 90));
      setTimeout(() => {
        removed = true;
        stopPaint();
        veil.remove();
      }, 950);
    }, 430);
  };

  const ready = Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 1600)),
  ]);

  ready.then(() => {
    progress.tension = 170;
    progress.friction = 26;
    progress.to(1);
    const watch = subscribe(() => {
      if (removed || progress.resting) {
        watch();
        setTimeout(exit, 140);
      }
    }, 30);
  });
}

/* ── hero contour field ────────────────────────────────────────── */
let fieldPaused = false;

function initField() {
  const canvas = $("#field");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let cx = 0;
  let cy = 0;
  let R = 0;
  let visible = true;
  const pointer = { x: 0, y: 0, active: false };

  /* ── the galaxy: a red spiral of dust with a live core ─────────── */
  const RAYS = 4;
  const stars = [];
  const dust = [];
  for (let i = 0; i < 3000; i += 1) {
    const t = Math.pow(Math.random(), 0.56);
    stars.push({
      t,
      a0:
        ((i % RAYS) / RAYS) * Math.PI * 2 +
        t * 4.4 +
        (Math.random() - 0.5) * (0.1 + t * 0.44),
      spin: 0.05 + 0.45 / (0.55 + t * 4.5),
      wob: Math.random() * Math.PI * 2,
      size: Math.random() < 0.06 ? 2 : 1,
      bright: 0.18 + Math.random() * 0.82,
      spark: Math.random() < 0.5,
      tw: Math.random() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 240; i += 1) {
    dust.push({
      x: Math.random(),
      y: Math.random(),
      size: Math.random() < 0.15 ? 2 : 1,
      bright: 0.1 + Math.random() * 0.4,
      tw: Math.random() * Math.PI * 2,
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = w < 760;
    /* on a phone the galaxy stays high and compact, so the name sits in
       its own dark band instead of on top of the dust */
    cx = w * (narrow ? 0.5 : 0.68);
    cy = h * (narrow ? 0.19 : 0.5);
    R = Math.min(w, h) * (narrow ? 0.76 : 0.84);
  }

  function draw(time) {
    const t = time / 1000;
    ctx.clearRect(0, 0, w, h);

    /* core bloom */
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.42);
    core.addColorStop(0, "rgba(255,120,90,.22)");
    core.addColorStop(0.16, "rgba(255,46,46,.1)");
    core.addColorStop(1, "rgba(255,46,46,0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);

    /* flattened disc haze under the arms */
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.46);
    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.94);
    haze.addColorStop(0, "rgba(255,128,96,.17)");
    haze.addColorStop(0.38, "rgba(255,46,46,.075)");
    haze.addColorStop(1, "rgba(255,46,46,0)");
    ctx.fillStyle = haze;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.94, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.globalCompositeOperation = "lighter";

    /* the bright nucleus */
    const nucleus = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.11);
    nucleus.addColorStop(0, "rgba(255,228,210,.5)");
    nucleus.addColorStop(0.3, "rgba(255,96,74,.3)");
    nucleus.addColorStop(1, "rgba(255,46,46,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = nucleus;
    ctx.fillRect(cx - R * 0.12, cy - R * 0.12, R * 0.24, R * 0.24);

    /* far dust */
    for (let i = 0; i < dust.length; i += 1) {
      const d = dust[i];
      const tw = 0.55 + 0.45 * Math.sin(t * 1.1 + d.tw);
      ctx.globalAlpha = d.bright * tw * 0.75;
      ctx.fillStyle = "#ff2e2e";
      ctx.fillRect((d.x * w + t * 3) % w, d.y * h, d.size, d.size);
    }

    /* spiral arms */
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      const r = (0.05 + s.t * 0.95) * R;
      const a = s.a0 + t * s.spin;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r * 0.46 + Math.sin(a * 1.9 + s.wob) * R * 0.014;
      if (px < -40 || px > w + 40 || py < -40 || py > h + 40) continue;
      const tw = 0.62 + 0.38 * Math.sin(t * 1.5 + s.tw);
      const fade = 1 - s.t * 0.26;
      ctx.globalAlpha = Math.min(1, (0.4 + s.bright * 0.6) * tw * fade);
      ctx.fillStyle = s.spark ? "#ff8f7c" : "#ff2e2e";
      const size = s.t < 0.28 ? s.size + 1 : s.size;
      ctx.fillRect(px, py, size, size);
    }

    /* pointer light */
    if (pointer.active) {
      const rad = Math.min(w, h) * 0.42;
      const halo = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, rad);
      halo.addColorStop(0, "rgba(255,96,78,.20)");
      halo.addColorStop(0.4, "rgba(255,46,46,.07)");
      halo.addColorStop(1, "rgba(255,46,46,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.fillRect(pointer.x - rad, pointer.y - rad, rad * 2, rad * 2);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  window.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = e.pointerType !== "touch";
  }, { passive: true });

  new IntersectionObserver((entries) => {
    for (const entry of entries) visible = entry.isIntersecting;
  }, { rootMargin: "0px" }).observe($("#hero") || canvas);

  resize();
  window.addEventListener("resize", resize);

  subscribe((_dt, now) => {
    if (!visible || fieldPaused || document.hidden) return;
    draw(now);
  }, 0);

  if (REDUCED) {
    draw(0);
    fieldPaused = true;
  }
}

/* ── drifting motes: the museum sections get an atmosphere ─────── */
function initMotes(canvas) {
  if (!canvas || REDUCED) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let visible = false;
  let t = 0;

  const motes = Array.from({ length: 130 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: Math.random() < 0.12 ? 2 : 1,
    rise: 0.012 + Math.random() * 0.055,
    sway: 0.4 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.18 + Math.random() * 0.55,
    spark: Math.random() < 0.3,
  }));

  function size() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(dt) {
    t += dt;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const m of motes) {
      m.y -= m.rise * dt;
      if (m.y < -0.05) {
        m.y = 1.05;
        m.x = Math.random();
      }
      const x = (m.x + Math.sin(t * m.sway + m.phase) * 0.014) * w;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.4 + m.phase);
      ctx.globalAlpha = m.alpha * tw;
      ctx.fillStyle = m.spark ? "#ff8f7c" : "#ff2e2e";
      ctx.fillRect(x, m.y * h, m.size, m.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => entries.forEach((e) => { visible = e.isIntersecting; }),
      { rootMargin: "140px 0px" }
    ).observe(canvas);
  } else {
    visible = true;
  }

  size();
  window.addEventListener("resize", size, { passive: true });

  subscribe((dt) => {
    if (!visible || document.hidden) return;
    draw(Math.min(dt, 0.05));
  }, 0);
}

/* ── chequered seam dissolve ───────────────────────────────────── */
function initSeam(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const label = getComputedStyle(document.documentElement).getPropertyValue("--red").trim() || "#ff2e2e";
  const CELL = 10;
  const KERB_ROWS = 1;
  const LIFT = 0.22;

  const noise = (x, y) => {
    let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
  };

  let w = 0;
  let h = 0;

  function size() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let lastProgress = -1;
  let current = 0;
  function render(progress) {
    current = progress;
    if (Math.abs(progress - lastProgress) < 0.001) return;
    lastProgress = progress;
    ctx.clearRect(0, 0, w, h);
    const columns = Math.ceil(w / CELL);
    const rows = Math.ceil(h / CELL);
    // one chequered kerb row, then a dissolve measured in pixels so the
    // fade looks the same at every viewport height
    const lift = (1 - clamp01(progress)) * LIFT;
    const SPAN = 62;

    for (let y = 0; y < rows; y += 1) {
      const py = y * CELL + lift * CELL;
      const solid = y < KERB_ROWS;
      const fade = solid ? 1 : Math.max(0, 1 - py / SPAN);
      if (!solid && fade <= 0) break;

      for (let x = 0; x < columns; x += 1) {
        if ((x + y) % 2 !== 0) continue;
        if (!solid && noise(x, y) > fade) continue;
        ctx.fillStyle = noise(x + 101, y + 57) < 0.1 ? "#ff7a6b" : label;
        ctx.globalAlpha = solid ? 1 : 0.2 + fade * 0.8;
        ctx.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  size();
  render(0);
  window.addEventListener("resize", () => {
    size();
    lastProgress = -1;
    render(current);
  });
  return render;
}

/* ── orchestrate ───────────────────────────────────────────────── */
function init() {
  /* rail + nav active state */
  const sections = $$("[data-section]");
  const railLinks = $$(".rail a");
  const navLinks = $$(".nav a");

  const setActive = (id) => {
    railLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.rail === id));
    navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${id}`));
  };

  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sections.forEach((section) => spy.observe(section));
  }

  /* anchors */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const href = a.getAttribute("href");
      if (!href || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      closeSheet();
      goTo(target);
    });
  });

  /* progress bar + masthead auto-hide */
  const masthead = $("#masthead");
  const progressFill = $("#progressFill");
  let lastY = window.scrollY;

  subscribe(() => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progressFill) progressFill.style.transform = `scaleX(${max > 0 ? clamp01(y / max) : 0})`;
    if (Math.abs(y - lastY) > 3) {
      masthead?.classList.toggle("is-hidden", y > lastY && y > 220);
      lastY = y;
    }
  }, 24);

  /* mobile sheet */
  const sheet = $("#sheet");
  const burger = $("#burger");
  function closeSheet() {
    if (!sheet) return;
    sheet.classList.remove("is-open");
    sheet.setAttribute("aria-hidden", "true");
    burger?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
    lenis?.start();
  }
  burger?.addEventListener("click", () => {
    const open = !sheet?.classList.contains("is-open");
    sheet?.classList.toggle("is-open", open);
    sheet?.setAttribute("aria-hidden", String(!open));
    burger.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("menu-open", open);
    if (open) lenis?.stop();
    else lenis?.start();
  });
  $("#sheetClose")?.addEventListener("click", closeSheet);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet();
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => {
    if (e.matches) closeSheet();
  });

  /* hero entrance reveals */
  const heroTitle = revealText($("#heroName"), {
    by: "char",
    stagger: 42,
    tension: 190,
    friction: 24,
    delay: 220,
    distance: 0.3,
    auto: false,
  });
  heroReveals.push(heroTitle);

  // three blocks are welded in, one letter went in cracked, one is missing
  const heroGlyphs = $$("#heroName .rt-i");
  heroGlyphs.forEach((glyph, i) => {
    if (i === 0 || i === 4 || i === 8) glyph.classList.add("is-block");
  });
  const heroUnits = $$("#heroName .rt-u");
  const markLetter = (ch, cls) => {
    for (const unit of heroUnits) {
      if (unit.textContent.trim() === ch) { unit.classList.add(cls); return; }
    }
  };
  markLetter("w", "is-broken");
  markLetter("h", "is-gap");

  // The veil may already be gone (reduced motion, or the fallback timer).
  if (document.body.classList.contains("is-entered")) {
    heroReveals.forEach((r) => r.start());
  }

  /* hero recede under the work block */
  const heroInner = $("#heroInner");
  const heroShade = $("#heroShade");
  const hero = $("#hero");
  const fieldCanvas = $("#field");

  addTrigger($("#work"), "top_bottom", "top_top", (p) => {
    if (heroInner) {
      heroInner.style.transform = `translate3d(0, ${-p * 5}vh, 0) scale(${1 - 0.07 * p})`;
      heroInner.style.visibility = p > 0.995 ? "hidden" : "visible";
    }
    if (heroShade) heroShade.style.opacity = (0.62 * p).toFixed(3);
    if (fieldCanvas) {
      fieldCanvas.style.transform = `translate3d(0, ${p * 8}vh, 0)`;
      fieldCanvas.style.opacity = (1 - p).toFixed(3);
    }
    fieldPaused = p > 0.985;
  });

  /* the work deck — pinned, scroll-dealt, draggable */
  const pin = $(".work-pin");
  const deck = $("#deck");
  const cards = $$(".deck-card");
  const deckIndexEl = $("#deckIndex");
  const deckDots = $$(".deck-dots button");
  const LAST = Math.max(1, cards.length - 1);
  let deckStep = 420;
  let deckW = 460;
  let deckTarget = 0;
  let deckPos = 0;
  let frontIndex = -1;
  let tracking = false;
  let tiltX = 0;
  let tiltY = 0;
  let tiltTX = 0;
  let tiltTY = 0;
  let sheenX = 50;
  let sheenY = 0;
  let suppressClick = false;
  const cardState = new Array(cards.length).fill("");
  const dims = cards.map((card) => {
    const dim = document.createElement("span");
    dim.className = "card-dim";
    dim.setAttribute("aria-hidden", "true");
    card.appendChild(dim);
    // Cards with no screenshot get a schematic band so the deck stays even.
    if (!card.querySelector(".card-shot")) {
      const art = document.createElement("div");
      art.className = "card-art";
      art.setAttribute("aria-hidden", "true");
      card.querySelector(".card-name")?.insertAdjacentElement("afterend", art);
    }
    return dim;
  });

  // card numbers follow the deck order, so a new lead card renumbers the rest
  cards.forEach((card, i) => {
    const label = String(i + 1).padStart(2, "0");
    $$(".card-corner b", card).forEach((b) => { b.textContent = label; });
    const ghost = $(".card-ghost", card);
    if (ghost) ghost.textContent = label;
    card.tabIndex = 0;
  });

  function measureDeck() {
    if (!pin) return;
    deckW = deck ? deck.offsetWidth : 460;
    if (MOBILE_TRACK.matches) {
      pin.style.height = "";
      return;
    }
    deckStep = Math.max(300, Math.min(640, window.innerHeight * 0.58));
    pin.style.height = `${Math.round(window.innerHeight + LAST * deckStep)}px`;
  }

  measureDeck();
  window.addEventListener("resize", measureDeck);
  if (document.fonts) document.fonts.ready.then(measureDeck);

  addTrigger(pin, "top_top", "bottom_bottom", (p) => {
    if (!MOBILE_TRACK.matches) deckTarget = clamp01(p) * LAST;
  });

  if (deck && FINE) {
    deck.addEventListener("pointermove", (e) => {
      const r = deck.getBoundingClientRect();
      tiltTX = (e.clientX - r.left) / r.width - 0.5;
      tiltTY = (e.clientY - r.top) / r.height - 0.5;
      sheenX = (tiltTX + 0.5) * 100;
      sheenY = (tiltTY + 0.5) * 100;
    }, { passive: true });
    deck.addEventListener("pointerleave", () => {
      tiltTX = 0;
      tiltTY = 0;
    });

    /* drag the top card sideways: the deck deals and the pin follows */
    let drag = null;

    // Drag tracking stays on window instead of using pointer capture, because
    // capture retargets the click to the deck and the cards never open.
    function onDragMove(e) {
      if (!drag) return;
      drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x));
      const travel = Math.max(1, pin.offsetHeight - window.innerHeight);
      const base = pin.getBoundingClientRect().top + window.scrollY;
      const y = drag.y - ((e.clientX - drag.x) / Math.max(260, deckW)) * travel;
      const clamped = Math.min(base + travel, Math.max(base, y));
      if (lenis) lenis.scrollTo(clamped, { immediate: true });
      else window.scrollTo(0, clamped);
    }

    function endDrag() {
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      // A drag that deals the deck should not also open the card it ended on.
      suppressClick = !!drag && drag.moved > 8;
      drag = null;
      deck.classList.remove("is-dragging");
    }

    deck.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || MOBILE_TRACK.matches) return;
      drag = { x: e.clientX, y: window.scrollY, moved: 0 };
      deck.classList.add("is-dragging");
      window.addEventListener("pointermove", onDragMove, { passive: true });
      window.addEventListener("pointerup", endDrag, { once: true });
      window.addEventListener("pointercancel", endDrag, { once: true });
    });
  }

  function scrollToCard(i) {
    if (!pin) return;
    const idx = Math.max(0, Math.min(LAST, i));
    const travel = Math.max(1, pin.offsetHeight - window.innerHeight);
    const base = pin.getBoundingClientRect().top + window.scrollY;
    const top = base + (idx / LAST) * travel;
    if (lenis) lenis.scrollTo(top, { duration: 1.05, easing: (t) => 1 - Math.pow(1 - t, 3) });
    else window.scrollTo({ top, behavior: REDUCED ? "auto" : "smooth" });
  }

  $("#deckNext")?.addEventListener("click", () => scrollToCard(Math.round(deckPos) + 1));
  $("#deckPrev")?.addEventListener("click", () => scrollToCard(Math.round(deckPos) - 1));
  deckDots.forEach((dot, i) => dot.addEventListener("click", () => scrollToCard(i)));

  // The glide lives here, not in the trigger: a trigger only fires when the
  // scroll progress moves, so easing inside it would stop short of the target.
  subscribe(() => {
    if (!pin || !cards.length || MOBILE_TRACK.matches) return;
    deckPos = REDUCED ? deckTarget : lerp(deckPos, deckTarget, 0.15);
    if (Math.abs(deckTarget - deckPos) < 0.0015) deckPos = deckTarget;
    tiltX = lerp(tiltX, tiltTX, 0.09);
    tiltY = lerp(tiltY, tiltTY, 0.09);

    // The top card is always the one at floor(deckPos): it slides away as the
    // fraction grows, so the deck rests perfectly square between cards.
    const idx = Math.min(LAST, Math.floor(deckPos + 0.0001));
    const frac = Math.max(0, Math.min(1, deckPos - idx));
    const near = 1 - Math.min(1, Math.abs(frac - 0.5) * 1.4);

    for (let i = 0; i < cards.length; i += 1) {
      const card = cards[i];
      const rel = i - idx;
      let x = 0;
      let y = 0;
      let rot = 0;
      let scale = 1;
      let op = 1;
      let z = 100;
      let dim = 0;
      let hidden = rel < 0;

      if (rel === 0) {
        // picked up and carried off the top of the deck
        x = frac * deckW * 1.55;
        y = -frac * 34;
        rot = frac * 10;
        scale = 1 + frac * 0.035;
        op = frac < 0.38 ? 1 : Math.max(0, 1 - (frac - 0.38) / 0.46);
        z = 120 + Math.round(frac * 10);
      } else if (rel > 0) {
        const b = rel - 1;
        x = b * 3;
        y = b * 18;
        rot = (i % 2 ? 1 : -1) * b * 1.4;
        scale = 1 - b * 0.034;
        z = 100 - rel * 8;
        dim = Math.min(0.8, b * 0.28);
        hidden = rel > 5;
      }

      let transform =
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ` +
        `rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      if (rel === 0 && near > 0.02) {
        transform += ` rotateX(${(-tiltY * 7 * near).toFixed(2)}deg) rotateY(${(tiltX * 9 * near).toFixed(2)}deg)`;
      }

      const state = `${transform}|${op.toFixed(3)}|${z}|${hidden ? 1 : 0}|${dim.toFixed(2)}`;
      if (cardState[i] !== state) {
        cardState[i] = state;
        card.style.transform = transform;
        card.style.opacity = op.toFixed(3);
        card.style.zIndex = String(z);
        card.style.visibility = hidden ? "hidden" : "visible";
        if (dims[i]) dims[i].style.opacity = dim.toFixed(2);
      }
      if (rel === 0 && near > 0.2) {
        card.style.setProperty("--mx", `${sheenX.toFixed(1)}%`);
        card.style.setProperty("--my", `${sheenY.toFixed(1)}%`);
      }
    }

    // The counter follows the card that is centred, which flips halfway
    // through a deal rather than at its end.
    const shown = Math.min(LAST, Math.round(deckPos));
    if (shown !== frontIndex) {
      frontIndex = shown;
      cards.forEach((card, i) => card.classList.toggle("is-front", i === shown));
      const label = String(shown + 1).padStart(2, "0");
      if (deckIndexEl && deckIndexEl.textContent !== label) deckIndexEl.textContent = label;
      deckDots.forEach((dot, i) => dot.classList.toggle("is-on", i === shown));
    }

    // The cards run full-bleed past the fixed furniture while the deck is pinned.
    const box = pin.getBoundingClientRect();
    const nowTracking = box.top < window.innerHeight * 0.52 && box.bottom > window.innerHeight * 0.12;
    if (nowTracking !== tracking) {
      tracking = nowTracking;
      document.body.classList.toggle("is-tracking", nowTracking);
    }
  }, 0);

  /* ── project detail overlay: a card opens into its own page ───── */
  const PROJECTS = {
    "BLDC Drive": {
      kicker: "motor control / c11 / field oriented control",
      intro: "A 20 kHz field oriented drive that stops itself so hard that stopping is a second fault.",
      body: [
        "The firmware talks to the hardware through one header, hal.h, and a simulator implements that same header over a plant model. The loop the tests exercise on the laptop is the loop that will be flashed.",
        "Dead time is not a rounding error: at 500 ns and 20 kHz it costs 0.0271 A rms of simulated current error at 2 A, and compensation takes that to 0.0049 A rms. Protection latches across five conditions, and a clear is refused while the condition is still raised.",
        "The fault stop is a brake in the model: outputs off shorts the phases, a shaft turning at 1000 rpm drives 7.17 A through them, and a second fault latches. Coast, a brake resistor or a controlled ramp down is a decision written down for the board. Every period leaves a 24 byte record, so a trip can be replayed to say exactly when it came.",
      ],
      facts: [["current loop", "20 kHz"], ["tests", "44 entries"], ["firmware", "6,732 B"], ["release", "v1.0.0-software"]],
      stack: ["C11", "field oriented control", "space vector modulation", "dead-time compensation", "latched protection", "CMake"],
      links: [["view on github", "https://github.com/dwijjoshi14/bldc-drive"]],
    },
    "PLC/CAN Motor Rig": {
      kicker: "plc / can bus / test automation",
      intro: "A motor rig whose message contract is a DBC file, not a paragraph of prose.",
      body: [
        "A PLC program, a drive node and an I/O node with a latching emergency stop talk over seven CAN 2.0A messages at 250 kbit/s. The byte layout lives in one DBC file that the code, the tests and any analyser all read.",
        "76 tests and 26 acceptance checks run against the simulator, and the same acceptance procedure is what will run on the bench. The live demo replays simulator frames at 2,000 rpm and says so on its face.",
        "The stop button latches: releasing it does not restart the motor. A CAN frame is not a safety device, so the real build has to break drive enable in hardware — that limit is written in the repo, not discovered later.",
      ],
      facts: [["bus", "CAN 2.0A"], ["rate", "250 kbit/s"], ["tests", "76"], ["acceptance", "26 checks"]],
      stack: ["CAN 2.0A", "DBC", "IEC 61131-3 structured text", "watchdogs", "acceptance testing", "Python"],
      links: [["open the replay", "https://dwijjoshi14.github.io/plc-can-motor-rig/", true], ["view on github", "https://github.com/dwijjoshi14/plc-can-motor-rig"]],
    },
    "FPGA UART/SPI Bridge": {
      kicker: "fpga / verilog / ice40",
      intro: "Two serial buses, one register bank, one source of truth.",
      body: [
        "A UART and an SPI slave both read and write the same four registers, so a host on either bus sees the same state. That is the peripheral pattern behind sensor bridges, debug ports and bus converters.",
        "Written in Verilog-2001 and verified with Icarus Verilog: 4 suites, 438 self-checking checks, directed and randomized traffic on both buses and across them.",
        "Synthesised and placed and routed with Yosys and nextpnr for iCE40 UP5K: 300 of 5,280 LUT4, 9 of 39 IO pins, 59.82 MHz reported maximum against a 12 MHz constraint.",
      ],
      facts: [["checks", "438"], ["logic", "300 LUT4"], ["clock", "59.82 MHz max"], ["target", "iCE40 UP5K"]],
      stack: ["Verilog-2001", "UART", "SPI", "Icarus Verilog", "Yosys", "nextpnr"],
      links: [["view on github", "https://github.com/dwijjoshi14/fpga-uart-spi"]],
    },
    "Haptic Joint — CAD, FEA and GD&T": {
      kicker: "mechanical design / freecad / fea / gd&t",
      intro: "My joint holds its tightest gap by exactly nothing.",
      body: [
        "Five machined parts for a one degree of freedom haptic joint, built by script headless in FreeCAD, exported to STEP and checked against a committed mass table. The assembly checks six mates and fifteen clearances over a full turn of the handle.",
        "The tightest clearance, shaft in bracket foot hole, is 0.200 mm with zero margin. Fixing the foot with two M3 screws in clearance holes eats the gap entirely at -0.100 mm; two dowels and a 6.6 mm hole hold it at 0.266 mm. The angle budget does not hold as drawn, and the report says so.",
        "Three static load cases on three meshes each in CalculiX, first mode at 73.37 Hz clear of the loop and the anti-resonance keep-out, and six A3 drawing sheets with 77 dimensions measured on the built solid and twenty ISO 1101 feature control frames.",
      ],
      facts: [["gap", "0.200 mm"], ["first mode", "73.37 Hz"], ["moving mass", "0.194 kg"], ["sheets", "6 x A3"]],
      stack: ["FreeCAD", "CalculiX FEA", "GD&T", "tolerance stack-up", "STEP", "Python"],
      links: [["view on github", "https://github.com/dwijjoshi14/joint-cad-fea"]],
    },
    "Tandem Control Model": {
      kicker: "control modelling / xcos / python",
      intro: "The same joint, modelled a second way, with no MATLAB licence.",
      body: [
        "A block diagram control model of the TANDEM-SIM haptic joint built with free tools. The reference plant is checked open loop against the twin's own plant, then written a second time in the rotor frame.",
        "A position, velocity and current cascade runs over it with the twin's own sample to actuation delay, back EMF and cross coupling feed forward. The Xcos diagram is built from code on both gain sets and agrees with the matching Python run to 1.0e-05 rad of position.",
        "CI regenerates the figure and fails if the committed file has drifted. 68 tests.",
      ],
      facts: [["tests", "68"], ["agreement", "1.0e-05 rad"], ["tools", "Xcos + Python"], ["licence", "none needed"]],
      stack: ["Python", "Xcos", "cascade control", "feedforward", "plant modelling"],
      links: [["view on github", "https://github.com/dwijjoshi14/tandem-control-model"]],
    },
    "Predictive Maintenance ML": {
      kicker: "machine learning / python / fastapi",
      intro: "The interesting part is not the classifier. It is everything around it.",
      body: [
        "A pipeline that reads process telemetry and raises an alarm before a machine tool fails. The split respects time, the physics features make the model cheap, and the alarm threshold comes from a maintenance cost model rather than a default of 0.5.",
        "On the held-out test block of a synthetic dataset, average precision is 0.773 against a 0.020 base rate, with ROC AUC 0.952. The chosen threshold trades precision for recall on purpose, and the cost model says why.",
        "46 tests, CI retrains the model on every push, and the same model is served by a FastAPI endpoint with a page you can use in a browser.",
      ],
      facts: [["avg precision", "0.773"], ["ROC AUC", "0.952"], ["tests", "46"], ["dataset", "synthetic"]],
      stack: ["Python", "scikit-learn", "FastAPI", "physics features", "cost-based threshold", "Vercel"],
      links: [["open the demo", "https://predictive-maintenance-ml-black.vercel.app", true], ["view on github", "https://github.com/dwijjoshi14/predictive-maintenance-ml"]],
    },
    "RTOS Task Scheduler": {
      kicker: "embedded systems / c11 / freertos",
      intro: "A temperature controller on three FreeRTOS tasks, built so it cannot quietly trust a sensor that has failed.",
      body: [
        "The earlier version of this ran three tasks on a scripted waveform, which meant nothing could really go wrong. This one samples a first order thermal model that heats up from a workload and cools from the fan the controller commands, so overshoot, saturation and recovery all happen for real.",
        "ControlTask runs a hysteresis state machine with a 2 C guard band. It escalates the moment a reading crosses a threshold and steps down one state at a time, only after the temperature falls a full band below the line that caused the step. Health checks read the raw signal before the EMA, because a stuck sensor looks perfectly smooth once you filter it.",
        "The same sources build for an STM32 later. For now they run on Linux through a POSIX port of the FreeRTOS API. CI runs 77 cases and 494 checks under ASan, UBSan and TSan, plus the GCC static analyzer over the whole program.",
      ],
      facts: [["tasks", "3"], ["sample period", "200 ms"], ["checks", "494"], ["peak", "80.8 C"]],
      stack: ["C11", "FreeRTOS", "POSIX threads", "queues and semaphores", "hysteresis control", "EMA filter", "sanitizers", "GitHub Actions"],
      links: [["view on github", "https://github.com/dwijjoshi14/rtos-task-scheduler"]],
    },
    "DC Circuit Analyzer": {
      kicker: "tools / c++17",
      intro: "A solver for DC networks that checks its own answers instead of printing confident nonsense.",
      body: [
        "It started as a way to stop doing voltage dividers by hand in physics lab, and the first version only handled series and parallel strings. This one parses a netlist and solves arbitrary resistor networks with modified nodal analysis and Gaussian elimination, so a bridge or a ladder is a few lines of text.",
        "Every run ends with two checks: the worst KCL residual at each node, and a comparison of what the sources deliver against what the resistors dissipate. If the answer is wrong, the tool says so, and a bad netlist comes back with a line number. Values accept engineering notation, so 4k7 and 220 ohms both parse.",
        "153 checks cover the parsers, both circuit types, the solver on a divider, a parallel pair and an unbalanced bridge, plus the failure modes: a floating section, conflicting sources and a singular matrix. The build treats warnings as errors and CI runs on Ubuntu and macOS.",
      ],
      facts: [["language", "C++17"], ["solver", "nodal analysis"], ["checks", "153"], ["KCL residual", "3.9e-18 A"]],
      stack: ["C++17", "modified nodal analysis", "Gaussian elimination", "netlist parser", "Make", "GitHub Actions"],
      links: [["view on github", "https://github.com/dwijjoshi14/dc-circuit-analyzer"]],
    },
    "Parallax Research": {
      kicker: "founder / research publication",
      intro: "A research group I co founded, publishing a morning brief across markets, technology and company fundamentals.",
      body: [
        "Parallax is built on a simple idea: the same facts look different depending on where you stand. We publish a daily brief that tries to be useful to someone making a decision, not someone scrolling past a headline.",
        "I run the technology desk. That means AI infrastructure, hardware supply chains and the engineering constraints that decide what actually ships, written for people who want the mechanism. I also keep the site and the archive addressable, so a brief stays readable months after the morning it went out.",
      ],
      facts: [["role", "co founder"], ["desk", "technology"], ["cadence", "daily brief"], ["since", "2026"]],
      stack: ["research", "AI infrastructure", "hardware supply chains", "publishing", "writing"],
      links: [["read the brief", "https://www.parallaxresearchgroup.ca", true]],
    },
    "IMU-Based Robotic Arm": {
      kicker: "robotics / stm32 / in progress",
      intro: "A servo arm that follows your hand, built on an STM32 with a filter that keeps the angle honest.",
      body: [
        "The MPU-6050 gives you an accelerometer that is noisy and a gyroscope that drifts. A complementary filter fuses the two over I2C, which is enough for a stable angle at under 10 ms without dragging a Kalman filter onto the chip.",
        "Three FreeRTOS tasks split the work: read the sensor, compute the angle, drive the servos over PWM. The control logic runs under a POSIX simulation layer first, so I can test the behaviour without the arm sitting on the bench.",
        "Still in progress. The next step is the hardware build and tuning the filter against real motion instead of simulated data.",
      ],
      facts: [["axes", "3"], ["sensor", "MPU-6050"], ["latency", "under 10 ms"], ["board", "STM32F103"]],
      stack: ["C++", "STM32", "FreeRTOS", "MPU-6050", "I2C", "PWM", "complementary filter"],
      links: [["view on github", "https://github.com/dwijjoshi14/imu-robotic-arm"]],
    },
    "ClearShift": {
      kicker: "hackathon / full stack / shipped",
      intro: "A shift handoff tool for clinical care teams, built and shipped live inside a hackathon window.",
      body: [
        "Handoff at shift change is where clinical information quietly disappears. ClearShift turns it into a structured form: what happened, what is still open, and how urgent it is. The incoming worker gets a plain English summary instead of a wall of notes.",
        "Built with Next.js, TypeScript and Supabase, with the Claude API writing the summary. It went from an empty repo to a live Vercel deployment inside the Mind the Product World Product Day competition window, which was mostly a lesson in deciding what not to build.",
      ],
      facts: [["event", "World Product Day"], ["ship time", "one weekend"], ["database", "Supabase"], ["status", "live"], ["summary", "Claude API"]],
      stack: ["Next.js", "TypeScript", "Supabase", "Claude API", "Vercel"],
      links: [["live demo", "https://project-ak4dq-pu47a3emu-dwij-joshi-s-projects.vercel.app/", true], ["view on github", "https://github.com/dwijjoshi14/ClearShift"]],
    },
    "Sentinel": {
      kicker: "hackathon / gitlab / agents",
      intro: "A GitLab agent that answers the question every reviewer actually has: what else does this merge request touch?",
      body: [
        "Type /sentinel in the merge request sidebar and it walks GitLab Orbit's knowledge graph across five node types, including files, imports, definitions, pipelines, vulnerabilities and contributors. Then it posts a structured impact brief back to the request in under a minute.",
        "Built on the Duo Agent Platform for the GitLab Transcend hackathon, with YAML for the agent and Python for the graph traversal. The interesting part was deciding what a blast radius even means for a repository, and which edges are worth following before the brief stops being useful.",
      ],
      facts: [["command", "/sentinel"], ["node types", "5"], ["response", "under 60 s"], ["event", "GitLab Transcend"]],
      stack: ["GitLab Orbit", "Duo Agent Platform", "YAML", "Python", "GitLab CI/CD"],
      links: [["open on gitlab", "https://gitlab.com/dwijjoshi14/sentinel-orbit-agent", true], ["view on github", "https://github.com/dwijjoshi14/sentinel-orbit-agent"]],
    },
    "Clause Check": {
      kicker: "solo project / javascript / security",
      intro: "A contract reader for freelancers that has no server to lose the contract in.",
      body: [
        "Freelancers get sent contracts they have no way to judge. Searching whether net 60 is normal returns law firm marketing and paid review services, nothing that tells you if the clause in front of you is ordinary or the kind that ends badly.",
        "The rules came from real complaints in r/freelance and r/Upwork, plus a well known writer's list of clauses he refuses to sign. Thirty one patterns across three severities, each quoting the exact sentence, saying why it matters and offering wording to send back to the client.",
        "Client contracts are confidential, so there is no backend at all: one static page, all logic in the browser, no accounts, no database, no AI API, no analytics, and a Content Security Policy that stops the page making network requests. The privacy claim is enforced by the browser instead of promised in a document, and you can watch it in dev tools.",
        "Half the work was the trust layer: privacy policy, terms with liability capped at zero, a plain security page, security.txt, and two Node scripts. One runs 31 rule cases plus nine clean sentences at zero false positives; the other audits every shipped file for network calls, storage, dead links and placeholders.",
      ],
      facts: [["patterns", "31"], ["dependencies", "0"], ["network calls", "0"], ["page", "40 KB"]],
      stack: ["JavaScript", "HTML + CSS", "Content Security Policy", "regex and pattern matching", "Node test harnesses", "GitHub Pages"],
      links: [["open the tool", "https://dwijjoshi14.github.io/clause-check/", true], ["view on github", "https://github.com/dwijjoshi14/clause-check"]],
    },
    "Heat Management System": {
      kicker: "coursework / mte301 / arduino",
      intro: "A closed loop thermal controller on an Arduino Uno, built for MTE301.",
      body: [
        "A TMP36 reads temperature through the ADC, the code decides a fan duty, and a PMOS high side driver switches the fan with PWM. A 16x2 LCD shows the numbers and an 80 LED NeoPixel strip shows the state from across the room.",
        "The bug worth remembering was inverted PWM logic from the PMOS driver, where a higher duty meant less cooling. I caught it in Tinkercad before it ever reached hardware, which is the whole reason the simulation came first. That one still comes up when I explain why I test in layers.",
      ],
      facts: [["course", "MTE301"], ["sensor", "TMP36"], ["output", "PWM fan"], ["display", "LCD + NeoPixel"]],
      stack: ["C++", "Arduino", "TMP36", "PWM", "PMOS", "NeoPixel", "LCD"],
      links: [["view on github", "https://github.com/dwijjoshi14/heat-management-system"]],
    },
    "Smart Parking Assistant": {
      kicker: "capstone / 2024 / arduino",
      intro: "My first capstone, and the project where testing stopped being a checkbox for me.",
      body: [
        "An ultrasonic sensor measures distance and the feedback gets faster as you close in. It held 95% detection accuracy from 5 to 100 cm with a feedback loop under 50 ms.",
        "The first version was unreliable at the edges of its range. I ran more than ten edge case scenarios, rewrote the timing, and took reliability from 65 to 88%. That gap is the reason I now write the failure cases before I trust a number.",
      ],
      facts: [["range", "5 to 100 cm"], ["accuracy", "95%"], ["loop", "under 50 ms"], ["reliability", "65 to 88%"]],
      stack: ["C++", "Arduino", "ultrasonic", "PWM", "testing"],
      links: [],
      note: "documented on request",
    },
  };

  const projModal = $("#projModal");
  const projPanel = projModal ? $(".proj-panel", projModal) : null;
  const projScroll = $("#projScroll");
  let projReturnFocus = null;

  // Every card gets a real way in, so the deck is not just a display.
  cards.forEach((card) => {
    const name = $(".card-name", card)?.textContent.trim();
    const links = $(".card-links", card);
    if (!name || !PROJECTS[name] || !links) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card-link card-open";
    btn.dataset.open = name;
    btn.textContent = "the full story";
    links.prepend(btn);
    card.setAttribute("aria-haspopup", "dialog");
  });

  function fillProject(name) {
    const data = PROJECTS[name];
    if (!data || !projModal) return false;
    const card = cards.find((c) => $(".card-name", c)?.textContent.trim() === name);

    $("#projKicker").textContent = data.kicker;
    $("#projTitle").textContent = name;

    const shot = $("#projShot");
    const source = card?.querySelector(".card-shot img");
    if (shot) {
      shot.innerHTML = "";
      if (source) {
        const img = new Image();
        img.src = source.currentSrc || source.src;
        img.alt = source.alt || name;
        img.decoding = "async";
        shot.appendChild(img);
        shot.hidden = false;
      } else {
        shot.hidden = true;
      }
    }

    $("#projIntro").textContent = data.intro;

    const copy = $("#projCopy");
    copy.innerHTML = "";
    data.body.forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      copy.appendChild(p);
    });

    const facts = $("#projFacts");
    facts.innerHTML = "";
    data.facts.forEach(([label, value]) => {
      const cell = document.createElement("div");
      cell.className = "proj-fact";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      cell.append(dt, dd);
      facts.appendChild(cell);
    });

    const stack = $("#projStack");
    stack.innerHTML = "";
    data.stack.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      stack.appendChild(li);
    });

    const links = $("#projLinks");
    links.innerHTML = "";
    data.links.forEach(([label, href, live]) => {
      const a = document.createElement("a");
      a.className = live ? "proj-link is-live" : "proj-link";
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = label + " \u2197";
      links.appendChild(a);
    });
    if (data.note) {
      const note = document.createElement("span");
      note.className = "proj-note";
      note.textContent = data.note;
      links.appendChild(note);
    }

    if (projScroll) projScroll.scrollTop = 0;
    return true;
  }

  function openProject(name) {
    if (!projModal || !fillProject(name)) return;
    projReturnFocus = document.activeElement;
    projModal.classList.add("is-open");
    projModal.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("proj-open");
    lenis?.stop();
    $("#projClose")?.focus({ preventScroll: true });
  }

  function closeProject() {
    if (!projModal?.classList.contains("is-open")) return;
    projModal.classList.remove("is-open");
    projModal.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("proj-open");
    lenis?.start();
    if (projReturnFocus?.focus) projReturnFocus.focus({ preventScroll: true });
  }

  if (deck) {
    deck.addEventListener("click", (e) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      const opener = e.target.closest("[data-open]");
      if (opener) {
        e.preventDefault();
        openProject(opener.dataset.open);
        return;
      }
      if (e.target.closest("a")) return;
      const card = e.target.closest(".deck-card");
      if (!card) return;
      if (!MOBILE_TRACK.matches && !card.classList.contains("is-front")) return;
      openProject($(".card-name", card).textContent.trim());
    });

    deck.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target.closest("a, button")) return;
      const card = e.target.closest(".deck-card");
      if (!card) return;
      e.preventDefault();
      openProject($(".card-name", card).textContent.trim());
    });
  }

  projModal?.querySelector("[data-proj-close]")?.addEventListener("click", closeProject);
  $("#projClose")?.addEventListener("click", closeProject);

  document.addEventListener("keydown", (e) => {
    if (!projModal?.classList.contains("is-open")) return;
    if (e.key === "Escape") {
      closeProject();
      return;
    }
    if (e.key !== "Tab" || !projPanel) return;
    const focusable = Array.from(
      projPanel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  /* stat counters */
  $$(".stat").forEach((stat) => {
    const target = Number(stat.dataset.count);
    const suffix = stat.dataset.suffix || "";
    const number = $(".stat-n", stat);
    if (!target || !number) return;
    inView(stat, () => {
      animate({
        tension: 118,
        friction: 26,
        onUpdate: (p) => {
          number.textContent = Math.round(target * clamp01(p)) + suffix;
        },
        onRest: () => {
          number.textContent = target + suffix;
        },
      });
    }, { margin: "0px 0px -18% 0px" });
  });

  /* section headings */
  $$(".work-title, .section-title, .contact-title, .exp-head .section-title").forEach((el) => {
    revealText(el, { by: "word", stagger: 80, tension: 160, friction: 26, distance: 0.3 });
  });

  /* generic in-view rows */
  $$(".work-head, .exp-head, .cap-copy, .sk-group, .tl-entry, .contact-sub, .contact-links").forEach((el) => {
    inView(el, () => {
      el.classList.add("is-in");
    }, { margin: "0px 0px -10% 0px" });
  });

  /* vitrine motion: the plinths glide, the catalogue numeral drifts,
     and a spotlight follows the pointer over each plate */
  const skGroups = $$(".cap-right .sk-group");
  const ghostNums = [
    ["#capability", $(".cap .sec-ghost")],
    ["#experience", $(".exp .sec-ghost")],
  ];

  subscribe(() => {
    const vh = window.innerHeight;
    for (const group of skGroups) {
      const r = group.getBoundingClientRect();
      if (r.bottom < -60 || r.top > vh + 60) continue;
      const d = (r.top + r.height / 2 - vh / 2) / vh;
      group.style.translate = `0 ${(-d * 26).toFixed(1)}px`;
    }
    for (const [sel, el] of ghostNums) {
      if (!el) continue;
      const section = $(sel);
      if (!section) continue;
      const r = section.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const d = (r.top + r.height / 2 - vh / 2) / vh;
      el.style.translate = `0 ${(d * 110).toFixed(1)}px`;
    }
  }, 16);

  $(".cap-right")?.addEventListener("pointermove", (e) => {
    const group = e.target.closest(".sk-group");
    if (!group) return;
    const r = group.getBoundingClientRect();
    group.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    group.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  }, { passive: true });

  /* timeline: thread draw + expanders */
  const expSection = $("#experience");
  const thread = $("#tlThread");
  const rail = $(".tl-rail");
  const tlNode = $("#tlNode");
  const tlEntries = $$(".tl-entry");
  let nodeY = 0;
  let nodeReady = false;
  let nodeOn = false;

  subscribe(() => {
    if (!expSection || !thread) return;
    const rect = expSection.getBoundingClientRect();
    const p = clamp01((window.innerHeight - rect.top) / (window.innerHeight + rect.height));
    thread.style.transform = `scaleY(${p.toFixed(4)})`;

    // a read head that rides the rail to whichever role owns the middle of the screen
    if (tlNode && rail && tlEntries.length) {
      const mid = window.innerHeight * 0.48;
      let best = tlEntries[0];
      let bestD = Infinity;
      for (const el of tlEntries) {
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - mid);
        if (d < bestD) { bestD = d; best = el; }
      }
      const rr = rail.getBoundingClientRect();
      const y = best.getBoundingClientRect().top + 13 - rr.top;
      nodeY = nodeReady ? nodeY + (y - nodeY) * 0.16 : y;
      nodeReady = true;
      tlNode.style.transform = `translateY(${nodeY.toFixed(1)}px) rotate(45deg)`;
      const on = rr.top < window.innerHeight - 40 && rr.bottom > 40;
      if (on !== nodeOn) {
        nodeOn = on;
        tlNode.classList.toggle("is-on", on);
      }
    }
  }, 16);

  $$(".tl-entry").forEach((entry) => {
    const toggle = $(".tl-toggle", entry);
    const head = $(".tl-head", entry);
    const onActivate = () => {
      const isOpen = entry.classList.contains("is-open");
      $$(".tl-entry").forEach((other) => {
        other.classList.remove("is-open");
        const t = $(".tl-toggle", other);
        if (t) t.textContent = "expand";
      });
      if (!isOpen) {
        entry.classList.add("is-open");
        if (toggle) toggle.textContent = "close";
      }
    };
    head?.addEventListener("click", onActivate);
    entry.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onActivate();
      }
    });
    head?.setAttribute("tabindex", "0");
    head?.setAttribute("role", "button");
  });

  /* cursor */
  if (FINE) {
    document.body.classList.add("cursor-on");
    const dot = $("#cDot");
    const ring = $("#cRing");
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let rx = x;
    let ry = y;
    let seen = false;

    window.addEventListener("pointermove", (e) => {
      x = e.clientX;
      y = e.clientY;
      if (!seen) {
        seen = true;
        rx = x;
        ry = y;
        document.body.classList.add("cursor-live");
      }
      if (dot) dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    }, { passive: true });

    subscribe(() => {
      rx = lerp(rx, x, 0.16);
      ry = lerp(ry, y, 0.16);
      if (ring) ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
    }, 0);

    document.addEventListener("pointerover", (e) => {
      const hot = e.target.closest("a, button, .deck-card, .sk-group, .tl-entry, .stat");
      ring?.classList.toggle("is-hot", Boolean(hot));
    });
  }

  /* magnetic buttons */
  $$(".magnetic").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      if (!FINE) return;
      const rect = el.getBoundingClientRect();
      const dx = (e.clientX - rect.left - rect.width / 2) * 0.16;
      const dy = (e.clientY - rect.top - rect.height / 2) * 0.2;
      el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transform = "";
    });
  });

  /* chat */
  const chatPanel = $("#chatPanel");
  const chatHint = $("#chatHint");
  const chatLog = $("#chatMessages");
  const chatSuggs = $("#chatSuggs");
  const chatForm = $("#chatForm");
  const chatInput = $("#chatInput");
  let chatOpen = false;

  const time = () =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  function addMessage(role, text) {
    if (!chatLog) return;
    const msg = document.createElement("div");
    msg.className = `msg ${role}`;
    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.innerHTML = text;
    const stamp = document.createElement("div");
    stamp.className = "msg-time";
    stamp.textContent = time();
    msg.append(bubble, stamp);
    chatLog.appendChild(msg);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function typing() {
    const el = document.createElement("div");
    el.className = "typing";
    el.innerHTML = "<i></i><i></i><i></i>";
    chatLog?.appendChild(el);
    if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
    return el;
  }

  function respond(text) {
    const q = text.toLowerCase();
    if (/sentinel|orbit|blast.radius|knowledge graph/.test(q))
      return "Sentinel — an Orbit-powered MR blast-radius agent built for the GitLab Transcend Hackathon. One /sentinel command in the MR sidebar triggers it to traverse GitLab Orbit's knowledge graph across five node types and post a structured impact brief to the MR in under a minute. <a href='https://gitlab.com/dwijjoshi14/sentinel-orbit-agent' target='_blank' rel='noopener'>gitlab ↗</a>";
    if (/clearshift|clinical|handoff|health/.test(q))
      return "ClearShift — full-stack shift handoff tool for clinical care teams. Structured form captures what happened, open tasks and urgency flags; one tap generates an AI summary for tired incoming staff. Next.js, Supabase, Claude API, shipped live on Vercel during Mind the Product World Product Day. <a href='https://github.com/dwijjoshi14/ClearShift' target='_blank' rel='noopener'>github →</a>";
    if (/clause|contract|freelance|legal/.test(q))
      return "Clause Check — a free contract reader for freelancers. Paste a client contract and it quotes the clauses that usually cause trouble, explains why, and gives wording to send back. One static page, no server, no account, no upload, with a Content Security Policy that blocks network requests entirely. <a href='https://dwijjoshi14.github.io/clause-check/' target='_blank' rel='noopener'>open the tool ↗</a>";
    if (/rtos|freertos|semaphore|queue|mutex/.test(q))
      return "RTOS Task Scheduler — three FreeRTOS tasks in C11 regulating a first-order thermal plant: SensorTask samples every 200 ms, ControlTask runs a hysteresis fan policy with a 1 s watchdog, DisplayTask renders and exports telemetry. Typed queues, a binary semaphore and a mutex; 77 cases / 494 checks, clean under ASan, UBSan and TSan. <a href='https://github.com/dwijjoshi14/rtos-task-scheduler' target='_blank' rel='noopener'>github →</a>";
    if (/imu|robotic arm|mpu|gyro|servo/.test(q))
      return "IMU robotic arm — a complementary filter fusing MPU-6050 accelerometer and gyroscope data over I2C for drift-free angle estimation on STM32F103, driving a gesture-controlled 3-DOF servo arm at sub-10 ms latency, tested in POSIX sim before hardware flash. <a href='https://github.com/dwijjoshi14/imu-robotic-arm' target='_blank' rel='noopener'>github →</a>";
    if (/heat|fan|tmp36|neopixel|thermal/.test(q))
      return "Heat Management System — Arduino Uno, TMP36 ADC sense, PMOS-driven PWM fan, 16×2 LCD and an 80-LED NeoPixel strip, for MTE301. The interesting bug was inverted PWM logic from the PMOS high-side driver, caught in Tinkercad before hardware.";
    if (/circuit|ohm|kirchhoff|kvl|kcl/.test(q))
      return "DC Circuit Analyzer — C++17 tool that solves arbitrary resistor networks by modified nodal analysis with Gaussian elimination, reads netlists in engineering notation, and checks every answer against KCL and a source-versus-dissipation power balance. 153 tests, warnings as errors, CI on Ubuntu and macOS. <a href='https://github.com/dwijjoshi14/dc-circuit-analyzer' target='_blank' rel='noopener'>github →</a>";
    if (/mcu|webmaster|course union/.test(q))
      return "Dwij is sole webmaster for the Mechatronics Course Union at TMU — built tmutron.ca from scratch in vanilla HTML/CSS/JS with a custom HUD aesthetic, cut hosting from $240/yr to $20/yr on GitHub Pages.";
    if (/project|built|github|repo/.test(q))
      return "Sixteen projects, best first: TANDEM-SIM (switching-level twin with unmodified FOC firmware), BLDC Drive (20 kHz field oriented control in C11, 44 test entries), PLC/CAN Motor Rig (CAN 2.0A, DBC contract, 76 tests, live replay), FPGA UART/SPI Bridge (Verilog, 438 checks, iCE40), RTOS Task Scheduler (closed-loop FreeRTOS control, 494 checks), Haptic Joint (FreeCAD, FEA, GD&T), Tandem Control Model (Xcos + Python, 68 tests), Predictive Maintenance ML (average precision 0.773, live demo), IMU Robotic Arm, DC Circuit Analyzer, Parallax Research, ClearShift, Sentinel, Clause Check, Heat Management System, Smart Parking Assistant. <a href='https://github.com/dwijjoshi14' target='_blank' rel='noopener'>github.com/dwijjoshi14</a>";
    if (/skill|language|tech|cpp|embedded/.test(q))
      return "C and C++ mainly. Embedded: STM32, Arduino, FreeRTOS, PWM, ADC, UART, I2C, SPI, GPIO, PlatformIO. Control: hysteresis loops, EMA filtering, watchdogs, queues/semaphores/mutexes. Numerical: modified nodal analysis, Gaussian elimination, KVL/KCL. AI: GitLab Orbit, Duo Agent Platform, prompt engineering, Claude API. Web: Next.js, Supabase, TypeScript, Vercel. Tools: Git, GitHub Actions, GitLab CI/CD, Make, sanitizers, GCC static analyzer, Linux, KiCad, MATLAB.";
    if (/experience|work|job|safss|rosalie|leacock|can crops/.test(q))
      return "Webmaster at MCU/TMU (Apr 2025–present); web designer at Can Crops (May–Jul 2026); intake worker at SAFSS (May–Jul 2026); administrative assistant at Rosalie Hall — rebuilt data systems, cut report time from 3hr to 45min; senior program assistant at Leacock Foundation; league ambassador at JAM Sports.";
    if (/coop|intern|hire|available|recruit/.test(q))
      return "Looking for co-op or internship in embedded systems / mechatronics for Summer 2027 (May to August), based in Toronto. dwijjoshi14@gmail.com · <a href='https://linkedin.com/in/dwij-joshi-14-tron' target='_blank' rel='noopener'>linkedin ↗</a>";
    if (/education|school|tmu|degree/.test(q))
      return "BEng Mechatronics Engineering at Toronto Metropolitan University, graduating April 2029, transferred from Computer Engineering. Ontario Scholar.";
    if (/contact|email|reach|linkedin|resume/.test(q))
      return "dwijjoshi14@gmail.com · <a href='https://linkedin.com/in/dwij-joshi-14-tron' target='_blank' rel='noopener'>linkedin ↗</a> · <a href='https://github.com/dwijjoshi14' target='_blank' rel='noopener'>github ↗</a> · resume in the header.";
    if (/who|about|introduce|background/.test(q))
      return "Dwij is a mechatronics engineering student at TMU, graduating 2029, transferred from computer engineering. Builds embedded firmware in C++, works with FreeRTOS, sensor integration and real-time control — and also does web and AI agents. 4+ years of work experience, Ontario Scholar.";
    if (/hello|hi|hey/.test(q)) return "hey — what do you want to know about dwij?";
    return "not sure i have that. try projects, skills, experience or co-op availability — or email him at dwijjoshi14@gmail.com.";
  }

  function send(text) {
    const value = (text || chatInput?.value || "").trim();
    if (!value) return;
    if (chatInput) chatInput.value = "";
    if (chatSuggs) chatSuggs.style.display = "none";
    addMessage("user", value);
    const dots = typing();
    setTimeout(() => {
      dots.remove();
      addMessage("bot", respond(value));
    }, 620 + Math.random() * 420);
  }

  function toggleChat() {
    chatOpen = !chatOpen;
    chatPanel?.classList.toggle("is-open", chatOpen);
    chatPanel?.setAttribute("aria-hidden", String(!chatOpen));
    chatHint?.classList.remove("is-visible");
    if (chatOpen && chatLog && !chatLog.children.length) {
      setTimeout(
        () =>
          addMessage(
            "bot",
            "hey — I'm an AI that knows dwij's background pretty well. what do you want to know?"
          ),
        380
      );
    }
  }

  $("#chatBubble")?.addEventListener("click", toggleChat);
  $("#chatClose")?.addEventListener("click", toggleChat);
  chatHint?.addEventListener("click", toggleChat);
  chatForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    send();
  });
  $$(".chat-suggs button").forEach((b) =>
    b.addEventListener("click", () => send(b.textContent || ""))
  );
  setTimeout(() => chatHint?.classList.add("is-visible"), 5200);
  // the nudge is a one-off: it must not sit on the timeline or the plates forever
  setTimeout(() => chatHint?.classList.remove("is-visible"), 14200);

  /* lightning reflex */
  const gameModal = $("#gameModal");
  const arena = $("#gameArena");
  const arenaMsg = $("#arenaMsg");
  const scoreEl = $("#gameScore");
  const timerEl = $("#gameTimer");
  const highEl = $("#gameHigh");
  const startBtn = $("#gameStart");
  let score = 0;
  let high = 0;
  let gameRunning = false;
  let countdown = null;
  let targetTimeout = null;

  function spawnTarget() {
    if (!arena) return;
    arena.querySelector(".game-target")?.remove();
    const pad = 34;
    const x = pad + Math.random() * Math.max(1, arena.offsetWidth - pad * 2);
    const y = pad + Math.random() * Math.max(1, arena.offsetHeight - pad * 2);
    const target = document.createElement("button");
    target.type = "button";
    target.className = "game-target";
    target.style.left = `${x}px`;
    target.style.top = `${y}px`;
    target.textContent = "⚡";
    target.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!gameRunning) return;
      score += 1;
      if (scoreEl) scoreEl.textContent = String(score);
      target.remove();
      clearTimeout(targetTimeout);
      targetTimeout = setTimeout(spawnTarget, 80 + Math.random() * 150);
    });
    arena.appendChild(target);
    targetTimeout = setTimeout(() => {
      target.remove();
      if (gameRunning) setTimeout(spawnTarget, 150 + Math.random() * 250);
    }, 1400);
  }

  function stopGame() {
    gameRunning = false;
    clearInterval(countdown);
    clearTimeout(targetTimeout);
    arena?.querySelector(".game-target")?.remove();
  }

  function startGame() {
    if (!arena) return;
    score = 0;
    if (scoreEl) scoreEl.textContent = "0";
    gameRunning = true;
    if (arenaMsg) arenaMsg.style.display = "none";
    if (startBtn) startBtn.textContent = "restart";
    let left = 10;
    if (timerEl) timerEl.textContent = String(left);
    clearInterval(countdown);
    clearTimeout(targetTimeout);
    arena.querySelector(".game-target")?.remove();
    spawnTarget();
    countdown = setInterval(() => {
      left -= 1;
      if (timerEl) timerEl.textContent = String(left);
      if (left > 0) return;
      clearInterval(countdown);
      stopGame();
      if (score > high) {
        high = score;
        if (highEl) highEl.textContent = String(high);
      }
      if (arenaMsg) {
        arenaMsg.style.display = "flex";
        arenaMsg.innerHTML = `<div class="big">${score}</div><div class="small">${
          score > 0 && score >= high ? "new best" : "bolts caught"
        }</div><div class="small dim">best: ${high}</div>`;
      }
    }, 1000);
  }

  function openGame() {
    gameModal?.classList.add("is-open");
    gameModal?.setAttribute("aria-hidden", "false");
    lenis?.stop();
  }
  function closeGame() {
    gameModal?.classList.remove("is-open");
    gameModal?.setAttribute("aria-hidden", "true");
    stopGame();
    lenis?.start();
  }

  $("#playBtn")?.addEventListener("click", openGame);
  $("#gameClose")?.addEventListener("click", closeGame);
  $("#gameCloseBtn")?.addEventListener("click", closeGame);
  startBtn?.addEventListener("click", startGame);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && gameModal?.classList.contains("is-open")) closeGame();
  });

  /* field last, so the hero has its layout */
  initField();
  initMotes($("#capMotes"));
  initMotes($("#expMotes"));

  /* keep measurement honest after images settle */
  window.addEventListener("load", measureDeck);
}

/* ── boot ──────────────────────────────────────────────────────── */
init();
bootVeil();
