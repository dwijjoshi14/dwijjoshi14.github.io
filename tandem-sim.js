/* TANDEM-SIM, wired into the deck and the chat.

   Every project story and every chat answer on this site lives inside app.js, so
   the newest project is added here, on the two seams that page exposes: the deck
   card with its overlay, and the chat. Nothing in app.js is changed. */

const CARD_TITLE = "TANDEM-SIM";
const REPO = "https://github.com/dwijjoshi14/Tandem-Sim";
const FIGURE =
  "https://raw.githubusercontent.com/dwijjoshi14/Tandem-Sim/main/docs/figures/day6_pair.png";

const STORY = {
  kicker: "digital twin / c11 firmware / c++20 simulation",
  intro:
    "A switching level digital twin of a haptic robot joint, with the control firmware of the real thing running inside it unmodified.",
  body: [
    "The firmware is not a mock. It is C11 written for a Cortex M4: Clarke and Park transforms, space vector modulation, a 20 kHz current loop with d/q decoupling and back EMF feedforward, dead time compensation, a speed loop, a position cascade, a 20 kHz impedance mode and a passivity observer. It includes only its own headers, hal.h and three standard headers, it links no libm, and it builds to 8271 bytes of .text and .data against a 16384 byte budget. A build step fails if it ever includes a simulator header, and the same sources cross compile for the target.",
    "Two plants sit behind that one interface. An average voltage source, and a switching inverter that resolves a 1 MHz carrier, signs its own dead time error by phase current, counts device transitions and moves a 100 uF bus. The inverter is modelled to the measurement: 500 ns of dead time at 36 V and 20 kHz gives 1.66 percent THD and 29.7 mA of fifth harmonic at 1.96 A, and compensation after the limiter takes that to 0.27 percent.",
    "The pair is real as well. Each joint is its own process with its own plant, encoder noise and bridge, and the two talk over a UDP socket in 40 byte packets, one per control window. A pair does not ring like a single joint, it separates: at 8 ms of delay and 40 N m/rad the two angles end 0.696 rad apart from a 2 mrad release, and a passivity controller at each end holds that to 0.111 rad. The two port observer was within a few percent of the one port controller everywhere and 17 percent worse at the longest delay, and that negative is published beside the numbers that worked. Every constant is cited or marked as assumed, every figure carries the commit that produced it, and every number is simulated.",
  ],
  facts: [
    ["firmware", "C11, no libm"],
    ["flash", "8271 of 16384 B"],
    ["wire", "40 B a window"],
    ["tests", "46 cases"],
    ["pair gap", "0.696 rad"],
  ],
  stack: [
    "C11",
    "field oriented control",
    "space vector modulation",
    "C++20 simulation",
    "1 MHz switching plant",
    "two port passivity",
    "UDP sockets",
    "CMake",
    "sanitizers",
    "GitHub Actions",
  ],
  links: [
    ["view on github", REPO],
    ["results and figures", REPO + "/blob/main/docs/results.md"],
  ],
};

const CHAT = [
  {
    match: /tandem|digital twin|haptic|field oriented|\bfoc\b|passivity/,
    text:
      "TANDEM-SIM is a switching level digital twin of a haptic robot joint, with the control firmware of the real thing running inside it unmodified: C11 field oriented control, a 20 kHz current loop inside a 1 MHz switching plant, space vector modulation, dead time compensation, 20 kHz impedance mode, 8271 bytes of flash against a 16384 byte budget and no libm. A pair of joints is two processes on a real UDP socket, and at 8 ms of delay they end 0.696 rad apart from a 2 mrad release, 0.111 rad with a passivity controller at each end. 46 test cases, sanitizers and static analysis in CI, and every number simulated and stamped with its commit. <a href='" +
      REPO +
      "' target='_blank' rel='noopener'>github →</a>",
  },
  {
    match: /project|built|github|repo/,
    text:
      "Seventeen projects, best first. The lead is TANDEM-SIM, a switching level digital twin of a haptic joint with real field oriented control firmware inside it, two joints over one UDP socket and 46 test cases. Then BLDC Drive (20 kHz FOC in C11), PLC/CAN Motor Rig (CAN, DBC, live replay), Motor Test Rig (OpenSCAD, Python step test, mock bench readout), FPGA UART/SPI Bridge (Verilog, 438 checks), RTOS Task Scheduler (494 checks), Haptic Joint (CAD, FEA, GD&T), Tandem Control Model, Predictive Maintenance ML, IMU Robotic Arm, DC Circuit Analyzer, Parallax Research, ClearShift, Sentinel, Clause Check, Heat Management System and Smart Parking Assistant. <a href='https://github.com/dwijjoshi14' target='_blank' rel='noopener'>github.com/dwijjoshi14</a>",
  },
];

function card() {
  return Array.from(document.querySelectorAll(".deck-card")).find(
    (item) => item.querySelector(".card-name")?.textContent.trim() === CARD_TITLE
  );
}

function fillStory() {
  const modal = document.querySelector("#projModal");
  if (!modal) return null;

  const set = (selector, text) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = text;
  };

  set("#projKicker", STORY.kicker);
  set("#projTitle", CARD_TITLE);

  const shot = document.querySelector("#projShot");
  if (shot) {
    shot.innerHTML = "";
    const img = new Image();
    img.src = FIGURE;
    img.alt =
      "Two simulated joint angles over one UDP socket, with and without a two port passivity controller";
    img.decoding = "async";
    shot.appendChild(img);
    shot.hidden = false;
  }

  set("#projIntro", STORY.intro);

  const copy = document.querySelector("#projCopy");
  if (copy) {
    copy.innerHTML = "";
    STORY.body.forEach((paragraph) => {
      const p = document.createElement("p");
      p.textContent = paragraph;
      copy.appendChild(p);
    });
  }

  const facts = document.querySelector("#projFacts");
  if (facts) {
    facts.innerHTML = "";
    STORY.facts.forEach(([label, value]) => {
      const cell = document.createElement("div");
      cell.className = "proj-fact";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      cell.append(dt, dd);
      facts.appendChild(cell);
    });
  }

  const stack = document.querySelector("#projStack");
  if (stack) {
    stack.innerHTML = "";
    STORY.stack.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      stack.appendChild(li);
    });
  }

  const links = document.querySelector("#projLinks");
  if (links) {
    links.innerHTML = "";
    STORY.links.forEach(([label, href]) => {
      const a = document.createElement("a");
      a.className = "proj-link";
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = label + " \u2197";
      links.appendChild(a);
    });
  }

  const scroll = document.querySelector("#projScroll");
  if (scroll) scroll.scrollTop = 0;
  return modal;
}

function openStory() {
  const modal = fillStory();
  if (!modal) return;
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.documentElement.classList.add("proj-open");
  document.querySelector("#projClose")?.focus({ preventScroll: true });
}

function wireCard() {
  const item = card();
  if (!item) return;
  item.setAttribute("aria-haspopup", "dialog");

  const links = item.querySelector(".card-links");
  if (links && !links.querySelector(".card-open")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "card-link card-open";
    button.textContent = "the full story";
    links.prepend(button);
  }

  item.addEventListener("click", (event) => {
    if (event.target.closest("a")) return;
    if (!event.target.closest("button") && !item.classList.contains("is-front")) return;
    event.preventDefault();
    openStory();
  });

  item.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.target.closest("a, button")) return;
    event.preventDefault();
    openStory();
  });
}

function bubble(role, text) {
  const log = document.querySelector("#chatMessages");
  if (!log) return;
  const message = document.createElement("div");
  message.className = "msg " + role;
  const body = document.createElement("div");
  body.className = "msg-bubble";
  body.innerHTML = text;
  const stamp = document.createElement("div");
  stamp.className = "msg-time";
  stamp.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  message.append(body, stamp);
  log.appendChild(message);
  log.scrollTop = log.scrollHeight;
}

function answerChat(text) {
  const query = (text || "").toLowerCase();
  const hit = CHAT.find((entry) => entry.match.test(query));
  if (!hit) return false;

  const suggestions = document.querySelector("#chatSuggs");
  if (suggestions) suggestions.style.display = "none";

  bubble("user", text);
  const log = document.querySelector("#chatMessages");
  const dots = document.createElement("div");
  dots.className = "typing";
  dots.innerHTML = "<i></i><i></i><i></i>";
  log?.appendChild(dots);
  if (log) log.scrollTop = log.scrollHeight;

  setTimeout(() => {
    dots.remove();
    bubble("bot", hit.text);
  }, 520 + Math.random() * 260);
  return true;
}

document.addEventListener(
  "click",
  (event) => {
    if (!(event.target instanceof Element)) return;
    const chip = event.target.closest(".chat-suggs button");
    if (!chip) return;
    if (!answerChat((chip.textContent || "").trim())) return;
    event.preventDefault();
    event.stopPropagation();
  },
  true
);

document.addEventListener(
  "submit",
  (event) => {
    if (!event.target || event.target.id !== "chatForm") return;
    const input = document.querySelector("#chatInput");
    if (!answerChat((input?.value || "").trim())) return;
    event.preventDefault();
    event.stopPropagation();
    if (input) input.value = "";
  },
  true
);

wireCard();
