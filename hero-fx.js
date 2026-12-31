/* ==================================================================
   Hero hologram overlay — pointer tilt and small mote canvas.
   The hero image stays unchanged; effects are overlay-only.
   ================================================================== */
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const TILT_QUERY = "(hover: hover) and (pointer: fine) and (min-width: 901px)";

/* ── 1. gentle pointer tilt on desktop (off for touch, narrow screens, reduced motion) ── */
function initTilt() {
  const stage = document.querySelector(".op-stage");
  const rig = stage && stage.querySelector(".holo-rig");
  if (!stage || !rig) return;

  const reduced = window.matchMedia(MOTION_QUERY);
  const fine = window.matchMedia(TILT_QUERY);
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  const reset = () => {
    rig.style.removeProperty("--holo-rx");
    rig.style.removeProperty("--holo-ry");
  };
  const onMove = (e) => {
    if (reduced.matches || !fine.matches) return;
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp((e.clientX - r.left) / r.width - 0.5) * 2;
    const ny = clamp((e.clientY - r.top) / r.height - 0.5) * 2;
    rig.style.setProperty("--holo-ry", (nx * 3.2).toFixed(2) + "deg");
    rig.style.setProperty("--holo-rx", (-ny * 2.6).toFixed(2) + "deg");
  };

  let bound = false;
  const sync = () => {
    const on = fine.matches && !reduced.matches;
    if (on && !bound) {
      stage.addEventListener("pointermove", onMove, { passive: true });
      stage.addEventListener("pointerleave", reset, { passive: true });
      bound = true;
    } else if (!on && bound) {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", reset);
      bound = false;
      reset();
    }
    if (!on) reset();
  };
  if (fine.addEventListener) fine.addEventListener("change", sync);
  if (reduced.addEventListener) reduced.addEventListener("change", sync);
  sync();
}

/* ── 2. small rising dust canvas, limited to the hero stage ────── */
function initMotes() {
  const canvas = document.querySelector(".holo-motes");
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const stage = canvas.closest(".op-stage") || canvas.parentElement;
  const reduced = window.matchMedia(MOTION_QUERY);
  const rand = (a, b) => a + Math.random() * (b - a);
  let w = 0;
  let h = 0;
  let particles = [];
  let raf = 0;
  let last = 0;
  let visible = true;
  let running = false;

  const count = () => (w < 340 ? 18 : 26);

  function seed(p, seeded) {
    p.x = rand(0.34, 0.68);
    p.y = seeded ? rand(0.22, 0.96) : rand(0.9, 0.97);
    p.vy = rand(0.025, 0.075);
    p.vx = rand(-0.012, 0.012);
    p.phase = rand(0, Math.PI * 2);
    p.wobble = rand(0.008, 0.03);
    p.wobbleSpeed = rand(0.8, 2.2);
    p.size = rand(0.55, 1.35) * Math.max(0.8, w / 443);
    p.life = rand(4.5, 8.5);
    p.age = seeded ? rand(0, p.life * 0.7) : 0;
    const mix = Math.random();
    const warm = mix < 0.2 ? "255,236,190" : null;
    p.color = p.x < 0.5 ? warm || "130,214,255" : warm || "255,128,150";
    p.alpha = rand(0.35, 0.8);
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width;
    h = r.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!particles.length) {
      particles = Array.from({ length: count() }, () => {
        const p = {};
        seed(p, true);
        return p;
      });
    }
  }

  function draw(now) {
    raf = 0;
    if (!running) return;
    if (document.documentElement.classList.contains("story-open")) { raf = requestAnimationFrame(draw); return; }
    if (!last) last = now;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      p.age += dt;
      if (p.age >= p.life || p.y < -0.03) seed(p, false);
      p.y -= p.vy * dt;
      p.x += p.vx * dt + Math.sin(now * 0.001 * p.wobbleSpeed + p.phase) * p.wobble * dt;
      const t = p.age / p.life;
      const fade = Math.max(0, Math.min(1, t / 0.16) * Math.min(1, (1 - t) / 0.38));
      const a = fade * p.alpha;
      const px = p.x * w;
      const py = p.y * h;
      ctx.fillStyle = "rgba(" + p.color + "," + (a * 0.22).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(px, py, p.size * 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(" + p.color + "," + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(draw);
  }

  function start() {
    if (running || reduced.matches || !visible || document.hidden) return;
    if (!w || !h) resize();
    if (!w || !h) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(draw);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    if (w && h) ctx.clearRect(0, 0, w, h);
  }

  resize();
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(stage);
  } else {
    window.addEventListener("resize", resize, { passive: true });
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible) start();
        else stop();
      },
      { threshold: 0.05 }
    ).observe(stage);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
  if (reduced.addEventListener) {
    reduced.addEventListener("change", () => {
      if (reduced.matches) stop();
      else start();
    });
  }
  if (!reduced.matches) start();
}

initTilt();
initMotes();
