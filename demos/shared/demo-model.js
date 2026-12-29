/* ==================================================================
   demo-model.js — shared 3D model dock for standalone demo pages.
   Loads the local three.js model viewer and puts a visible, orbitable
   3D model above the page's existing live simulation. No CDN.
   Usage: <script defer src="../shared/demo-model.js" data-slug="..."></script>
   ================================================================== */
(function () {
  var script = document.currentScript;
  var slug = script && script.getAttribute("data-slug");
  if (!slug || window.__demoModelDock) return;
  window.__demoModelDock = true;

  var NOTES = {
    "bldc-drive": ["ILLUSTRATIVE 3D", "Three-phase BLDC motor and FOC inverter board with a spinning rotor, six MOSFETs and three phase leads."],
    "bldc-driver-board": ["CAD · GLB", "CadQuery solid CAD of the rev B 6-layer board: XT60 input, six MOSFETs, gate driver, MCU, shunts and motor terminal."],
    "motor-test-rig": ["CAD · GLB", "CadQuery solid CAD of the bench fixture: 42 mm motor, blue bearing uprights, torque arm, load cell and tach bracket."],
    "dc-circuit-analyzer": ["ILLUSTRATIVE 3D", "Wheatstone resistor bridge on a board with source, five resistors and glowing node probes."],
    "fpga-uart-spi": ["ILLUSTRATIVE 3D", "iCE40 UP5K FPGA board with the UART and SPI bridge, shared register bank and status LEDs."],
    "rtos-task-scheduler": ["ILLUSTRATIVE 3D", "Thermal plant, heatsink and fan with three RTOS task blocks and a live watchdog LED."],
    "tandem-sim": ["ILLUSTRATIVE 3D", "Two handled joints on a delayed spring link, the machine side of the TANDEM-SIM pair."],
    "tandem-control-model": ["ILLUSTRATIVE 3D", "Cascade control blocks: position, velocity and current loops feeding the dq plant."],
    "sentinel": ["ILLUSTRATIVE 3D", "Merge request at the centre of a dependency graph, with downstream nodes and flagged paths."],
  };

  var style = document.createElement("style");
  style.textContent = [
    ".demo-3d-dock{margin:20px 0 22px;background:#070b1c;border:1px solid rgba(240,197,106,.34);border-left:3px solid #ff4058;border-radius:2px;overflow:hidden;box-shadow:4px 4px 0 rgba(217,20,44,.8);color:#f4efe2}",
    ".demo-3d-head{display:flex;justify-content:space-between;align-items:center;gap:8px 14px;flex-wrap:wrap;padding:9px 13px;background:rgba(134,170,255,.08);border-bottom:1px solid rgba(134,170,255,.22);font:600 10px/1.4 ui-monospace,Consolas,monospace;letter-spacing:.09em;text-transform:uppercase;color:#ffe7ad}",
    ".demo-3d-head span:last-child{color:#93b4ff;font-weight:500}",
    ".demo-3d-body{position:relative;background:radial-gradient(90% 90% at 50% 20%,rgba(22,38,92,.72),rgba(5,8,23,.98))}",
    ".demo-3d-canvas{display:block;width:100%;height:340px;cursor:grab;touch-action:pan-y}",
    ".demo-3d-canvas.is-dragging{cursor:grabbing}",
    ".demo-3d-fallback{position:absolute;inset:0;margin:0;display:flex;align-items:center;justify-content:center;padding:18px;text-align:center;background:rgba(5,8,23,.88);color:#ffe7ad;font:12px/1.5 ui-monospace,Consolas,monospace}",
    ".demo-3d-fallback[hidden]{display:none}",
    ".demo-3d-cap{margin:0;padding:10px 13px 11px;border-top:1px dashed rgba(134,170,255,.2);font:12px/1.55 system-ui,-apple-system,'Segoe UI',Arial,sans-serif;color:rgba(244,239,226,.76)}",
    ".demo-3d-cap b{color:#ffe7ad;font-weight:600}",
    "@media(max-width:640px){.demo-3d-canvas{height:230px}.demo-3d-dock{margin:14px 0 18px}}",
  ].join("");
  document.head.appendChild(style);

  function inject() {
    if (document.querySelector(".demo-3d-dock")) return;
    var main = document.querySelector("main") || document.body;
    var hero = main.querySelector("header.hero");
    var note = NOTES[slug] || ["ILLUSTRATIVE 3D", "Live 3D model of this build."];
    var dock = document.createElement("section");
    dock.className = "demo-3d-dock";
    dock.setAttribute("aria-label", "3D model of this project");
    var head = document.createElement("div");
    head.className = "demo-3d-head";
    var h1 = document.createElement("span");
    h1.textContent = note[0] === "ILLUSTRATIVE 3D" ? "3D MODEL · LIVE VIEW" : "3D MODEL · " + note[0];
    var h2 = document.createElement("span");
    h2.textContent = "DRAG TO ORBIT";
    head.appendChild(h1); head.appendChild(h2);
    var body = document.createElement("div");
    body.className = "demo-3d-body";
    var canvas = document.createElement("canvas");
    canvas.className = "demo-3d-canvas";
    canvas.setAttribute("role", "img");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "3D model for this project: " + note[1] + " Drag, or use arrow keys, to orbit.");
    var fb = document.createElement("p");
    fb.className = "demo-3d-fallback";
    fb.hidden = true;
    fb.textContent = "The 3D view could not load here. The live simulation below still runs.";
    body.appendChild(canvas); body.appendChild(fb);
    var cap = document.createElement("p");
    cap.className = "demo-3d-cap";
    var b = document.createElement("b");
    b.textContent = "3D MODEL. ";
    cap.appendChild(b);
    cap.appendChild(document.createTextNode(note[1]));
    dock.appendChild(head); dock.appendChild(body); dock.appendChild(cap);
    if (hero && hero.parentNode === main) hero.insertAdjacentElement("afterend", dock);
    else main.insertBefore(dock, main.firstChild);

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var url = new URL("../../assets/models/project-model.js?v=2", document.baseURI).href;
    var started = false;
    function start() {
      if (started) return;
      started = true;
      import(url)
        .then(function (lib) { return lib.mountProjectModel(canvas, { slug: slug, compact: false, reduced: reduced }); })
        .then(function (handle) { if (!handle) fb.hidden = false; })
        .catch(function () { fb.hidden = false; });
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
      }, { rootMargin: "240px 0px" });
      io.observe(dock);
    } else start();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inject);
  else inject();
})();
