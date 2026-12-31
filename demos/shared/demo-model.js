/* ==================================================================
   demo-model.js — shared 3D model dock for standalone demo pages.
   Loads the local three.js model viewer and puts a visible, orbitable
   3D model above the page's existing live simulation. No CDN.
   Usage: <script defer src="../shared/demo-model.js" data-slug="..."></script>
   ================================================================== */
(function () {
  var script = document.currentScript;
  var slug = script && script.getAttribute("data-slug");
  /* Story pages already show the CAD model in the Project Lab, so an
     embedded demo must not load and render a second copy of it. */
  if (new URLSearchParams(location.search).has("embed")) return;
  if (!slug || window.__demoModelDock) return;
  window.__demoModelDock = true;

  var NOTES = {
    "bldc-driver-board": ["CAD · GLB", "CadQuery parametric CAD of the rev B six-layer board: XT60 input, bulk capacitors, six MOSFETs, gate driver, MCU, shunts and motor terminal."],
    "bldc-drive": ["CAD · GLB", "CadQuery parametric CAD of the cutaway 42 mm BLDC motor beside its FOC inverter board: stator teeth, windings, eight-pole rotor, encoder disc, six MOSFETs and current shunts."],
    "tandem-sim": ["CAD · GLB", "CadQuery parametric CAD of the leader and follower haptic joint units on one bench, with encoder discs, handle arms, controller boxes and the network link between them."],
    "plc-can-motor-rig": ["CAD · GLB", "CadQuery parametric CAD of the three-node CAN bench panel: PLC, drive and I/O nodes, twisted-pair trunk, two 120 ohm terminators, emergency stop and status beacon."],
    "motor-test-rig": ["CAD · GLB", "CadQuery parametric CAD of the bench fixture: 42 mm motor in a split clamp sleeve, bearing uprights, 80 mm torque arm, bar load cell, driver mount and optical tach bracket."],
    "fpga-uart-spi": ["CAD · GLB", "CadQuery parametric CAD of the iCE40 UP5K bridge board with FT2232H USB interface, PMOD headers and breakout, beside a logic analyser pod and SPI host board."],
    "rtos-task-scheduler": ["CAD · GLB", "CadQuery parametric CAD of the thermal plant: finned heatsink and heater plate, temperature probe, 60 mm cooling fan, controller board, LCD and watchdog beacon."],
    "joint-cad-fea": ["CAD · GLB", "CadQuery parametric CAD of the five-part parallel jaw haptic joint: base bracket, jaws A and B, flexure pack, cap and pivot pin."],
    "tandem-control-model": ["CAD · GLB", "CadQuery parametric CAD of the joint plant beside its control cabinet: position, velocity and current loop modules, dq plant module and feedback cables."],
    "predictive-maintenance-ml": ["CAD · GLB", "CadQuery parametric CAD of the instrumented machine-tool spindle head: torque transducer ring, temperature probes, speed pickup, vibration sensor and telemetry gateway."],
    "imu-robotic-arm": ["CAD · GLB", "CadQuery parametric CAD of the articulated servo arm: slew base, turret with IMU board, pocketed links, joint housings, servo cans, cable looms and two-finger gripper."],
    "dc-circuit-analyzer": ["CAD · GLB", "CadQuery parametric CAD of the Wheatstone bridge bench board: five axial resistors, copper node traces, probe posts, bench supply and multimeter probe."],
    "parallax-research": ["CAD · GLB", "CadQuery parametric CAD of the daily brief reading stand: layered front pages, masthead and column bars, chart block, archive stack and brief display."],
    "clearshift": ["CAD · GLB", "CadQuery parametric CAD of the ward handoff station: tablet with handoff form, urgency flag card, stacked handoff cards, clipboard, badge reader and urgency beacon."],
    "sentinel": ["CAD · GLB", "CadQuery parametric CAD of the blast-radius graph appliance: merge request hub, five core node units plus the reviewer lookup node, dependency arcs and the flagged path."],
    "clause-check": ["CAD · GLB", "CadQuery parametric CAD of the contract scanner desk: scanner bed and open lid, contract page stack with flagged clauses, scanner bar, shield badge and report display."],
    "heat-management-system": ["CAD · GLB", "CadQuery parametric CAD of the thermal rig: heater plate and finned load block, 60 mm fan, PMOS driver board, Arduino Uno, TMP36 probe, LCD and NeoPixel strip."],
    "smart-parking-assistant": ["CAD · GLB", "CadQuery parametric CAD of the two-bay parking model: bay markings, two cars, HC-SR04 sensor posts with bay LEDs, servo gate barrier, Arduino Uno and LCD."]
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
    ".demo-3d-loading{position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:18px;text-align:center;color:#ffe7ad;font:600 11px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;background:linear-gradient(100deg,transparent 30%,rgba(255,90,110,.13) 50%,transparent 70%),radial-gradient(60% 60% at 50% 42%,rgba(217,20,44,.16),transparent 72%);background-size:220% 100%,100% 100%;animation:demo3dSkeleton 1.5s linear infinite;pointer-events:none}",
    ".demo-3d-loading[hidden]{display:none}",
    "@keyframes demo3dSkeleton{from{background-position:130% 0,0 0}to{background-position:-90% 0,0 0}}",
    ".demo-3d-canvas{opacity:0;transition:opacity .55s ease}",
    ".demo-3d-canvas[data-model-state=ready]{opacity:1}",
    ".demo-3d-canvas:focus-visible{outline:3px solid #ffe7ad;outline-offset:-3px}",
    ".demo-3d-retry{margin-top:12px;min-height:40px;padding:8px 18px;cursor:pointer;color:#fff;background:#c40f27;border:1px solid #ff2e45;border-radius:999px;font:600 11px ui-monospace,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase}",
    "@media(prefers-reduced-motion:reduce){.demo-3d-loading{animation:none}.demo-3d-canvas{transition:none}}",
    "@media(max-width:640px){.demo-3d-canvas{height:230px}.demo-3d-dock{margin:14px 0 18px}}",
  ].join("");
  document.head.appendChild(style);

  function inject() {
    if (document.querySelector(".demo-3d-dock")) return;
    var main = document.querySelector("main") || document.body;
    var hero = main.querySelector("header.hero");
    var note = NOTES[slug] || ["CAD · GLB", "CadQuery parametric CAD assembly of this build."];
    var dock = document.createElement("section");
    dock.className = "demo-3d-dock";
    dock.setAttribute("aria-label", "3D model of this project");
    var head = document.createElement("div");
    head.className = "demo-3d-head";
    var h1 = document.createElement("span");
    h1.textContent = "3D MODEL · " + note[0];
    var h2 = document.createElement("span");
    h2.textContent = "DRAG · ARROWS · +/−";
    head.appendChild(h1); head.appendChild(h2);
    var body = document.createElement("div");
    body.className = "demo-3d-body";
    var canvas = document.createElement("canvas");
    canvas.className = "demo-3d-canvas";
    canvas.setAttribute("role", "img");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "3D model for this project: " + note[1] + " Drag, arrow keys, plus and minus, or Home to orbit and zoom.");
    var fb = document.createElement("p");
    fb.className = "demo-3d-fallback";
    fb.hidden = true;
    var fbText = document.createElement("span");
    fbText.textContent = "The 3D view could not load here. The live simulation below still runs.";
    var retry = document.createElement("button");
    retry.type = "button";
    retry.className = "demo-3d-retry";
    retry.textContent = "Retry 3D model";
    fb.appendChild(fbText); fb.appendChild(retry);
    var loading = document.createElement("p");
    loading.className = "demo-3d-loading";
    loading.setAttribute("aria-hidden", "true");
    loading.textContent = "Loading CAD model";
    body.appendChild(canvas); body.appendChild(loading); body.appendChild(fb);
    var cap = document.createElement("p");
    cap.className = "demo-3d-cap";
    var b = document.createElement("b");
    b.textContent = "CAD MODEL. ";
    cap.appendChild(b);
    cap.appendChild(document.createTextNode(note[1] + " "));
    var step = document.createElement("a");
    step.href = "../../assets/models/step/" + slug + ".step.gz";
    step.setAttribute("download", "");
    step.textContent = "STEP (.gz) ↓";
    step.style.cssText = "color:#ffe7ad;font:600 10.5px ui-monospace,Consolas,monospace;letter-spacing:.08em;text-decoration:none;border:1px solid rgba(255,90,110,.4);border-radius:999px;padding:3px 10px;white-space:nowrap";
    var glb = document.createElement("a");
    glb.href = "../../assets/models/" + slug + ".glb";
    glb.setAttribute("download", "");
    glb.textContent = "GLB ↓";
    glb.style.cssText = step.style.cssText;
    cap.appendChild(glb);
    cap.appendChild(document.createTextNode(" "));
    cap.appendChild(step);
    dock.appendChild(head); dock.appendChild(body); dock.appendChild(cap);
    if (hero && hero.parentNode === main) hero.insertAdjacentElement("afterend", dock);
    else main.insertBefore(dock, main.firstChild);

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var url = new URL("../../assets/models/project-model.js?v=4", document.baseURI).href;
    var started = false;
    function start() {
      if (started) return;
      started = true;
      fb.hidden = true;
      loading.hidden = false;
      import(url)
        .then(function (lib) { return lib.mountProjectModel(canvas, { slug: slug, compact: false, reduced: reduced }); })
        .then(function (handle) { loading.hidden = true; if (!handle) fb.hidden = false; })
        .catch(function () { loading.hidden = true; fb.hidden = false; });
    }
    retry.addEventListener("click", function () { started = false; start(); });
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
