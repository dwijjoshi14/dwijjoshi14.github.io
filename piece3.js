/* ==================================================================
   Piece three behaviour — backdrop field, robot guide,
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1);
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
    b.fillStyle = "rgba(245,240,226,0.03)";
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
    warm.addColorStop(0, "rgba(217,20,44,0.08)");
    warm.addColorStop(1, "rgba(217,20,44,0)");
    b.fillStyle = warm;
    b.fillRect(0, 0, W, H);
    const cool = b.createRadialGradient(W * 0.08, H * 0.9, 0, W * 0.08, H * 0.9, Math.max(W, H) * 0.58);
    cool.addColorStop(0, "rgba(42,84,224,0.14)");
    cool.addColorStop(1, "rgba(42,84,224,0)");
    b.fillStyle = cool;
    b.fillRect(0, 0, W, H);
    const pale = b.createRadialGradient(W * 0.5, -H * 0.08, 0, W * 0.5, -H * 0.08, Math.max(W, H) * 0.62);
    pale.addColorStop(0, "rgba(255,231,173,0.05)");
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
    const dustCount = Math.round(clamp((W * H) / 52000, 12, 30));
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
      const al = 0.075 + 0.035 * Math.sin(ts * 0.0007 + a.ph);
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
        if (d > 145) continue;
        const al = (1 - d / 145) * 0.2;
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
    if (ts - (frame.t || 0) < 66) return;
    frame.t = ts;
    /* A story or menu covers the backdrop: spend nothing under it. */
    if (document.documentElement.classList.contains("story-open")) return;
    if (document.documentElement.style.overflow === "hidden") return;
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

/* ── 2. scenario strip inside each story ──────────────────────── */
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
      tip: "Eighteen projects are in the Star Stream. Pick a star to open it.",
    },
    work: {
      where: "SC 01 · SELECTED WORK",
      tip: "Pick a star to see the build. Open the story for the full detail.",
    },
    operator: {
      where: "SC 02 · OPERATOR",
      tip: "Quick facts sit in the panel. The toolkit opens on click.",
    },
    track: {
      where: "SC 03 · TRACK RECORD",
      tip: "Open any row for detail. Eleven roles and three awards.",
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
    bubble.setAttribute("aria-hidden", "true");
    bubble.inert = true;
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
    bubble.removeAttribute("aria-hidden");
    bubble.inert = false;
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

  let lastCheck = 0, checkTimer = 0;
  function scheduleCheck() {
    if (checkRaf || checkTimer || off) return;
    /* Placement scans hundreds of rects; 140 ms is plenty for a
       guide that glides, and keeps scrolling free of layout work. */
    const wait = Math.max(0, 140 - (performance.now() - lastCheck));
    checkTimer = setTimeout(() => {
      checkTimer = 0;
      checkRaf = requestAnimationFrame(() => { lastCheck = performance.now(); check(); });
    }, wait);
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

/* ── boot: isolated, one failing layer never stops the rest ───── */
[initBackdrop, initStoryStrip, initHeroParallax, initGuide].forEach((step) => {
  try { step(); } catch (err) { console.error(err); }
});
