/* Port of model/control.py and model/dq_plant.py from tandem-control-model.
   Fixed step cascade: current loop every 50 us, velocity loop every 500 us,
   position loop every 1000 us, plant step 1 us, transport delay 50 us. */
(function (root) {
  "use strict";

  var PARAMS = {
    pole_pairs: 7,
    resistance_ohm: 0.291,
    inductance_h: 0.000256,
    flux_wb: 0.00439,
    kt_nm_per_a: 0.046095,
    inertia_kg_m2: 2.3e-6,
    viscous_nm_s_per_rad: 1e-5,
    bus_voltage_v: 36,
    voltage_budget_v: 36 / Math.sqrt(3),
    current_limit_a: 6,
    delay_s: 50e-6,
    current_window_s: 50e-6,
    velocity_window_s: 500e-6,
    position_window_s: 1e-3
  };

  var DESIGN_GAINS = {
    name: "design",
    label: "Design gains",
    current_kp: 2.412743157956961,
    current_ki: 2742.610386583889,
    velocity_kp: 0.012540471813873999,
    velocity_ki: 0.05452379049510435,
    position_kp: 98.17477042468101
  };

  var TWIN_GAINS = {
    name: "twin",
    label: "Twin gains",
    current_kp: 1.61,
    current_ki: 1830.0,
    velocity_kp: 0.0313,
    velocity_ki: 2.95,
    position_kp: 157.0
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function limitVector(d, q, mag) {
    var m = Math.hypot(d, q);
    if (m <= mag || m === 0) return [d, q];
    var s = mag / m;
    return [d * s, q * s];
  }

  function piStep(reg, error, dt) {
    var candidate = reg.integral + reg.ki * error * dt;
    var raw = reg.kp * error + candidate;
    var out = clamp(raw, reg.outMin, reg.outMax);
    var saturated = raw !== out && (raw > reg.outMax ? error > 0 : error < 0);
    if (!saturated) reg.integral = candidate;
    return out;
  }

  function runStep(options) {
    var o = options || {};
    var stepRad = o.stepRad === undefined ? 0.2 : Number(o.stepRad);
    var duration = o.duration === undefined ? 0.25 : Number(o.duration);
    var dt = o.dt === undefined ? 1e-6 : Number(o.dt);
    var logEvery = o.logEvery === undefined ? 2e-4 : Number(o.logEvery);
    var gains = {
      name: o.gainSet === "design" ? "design" : (o.gainSet === "custom" ? "custom" : "twin"),
      label: o.gainSet === "design" ? "Design gains" : (o.gainSet === "custom" ? "Edited gains" : "Twin gains"),
      current_kp: o.currentKp === undefined ? TWIN_GAINS.current_kp : Number(o.currentKp),
      current_ki: o.currentKi === undefined ? TWIN_GAINS.current_ki : Number(o.currentKi),
      velocity_kp: o.velocityKp === undefined ? TWIN_GAINS.velocity_kp : Number(o.velocityKp),
      velocity_ki: o.velocityKi === undefined ? TWIN_GAINS.velocity_ki : Number(o.velocityKi),
      position_kp: o.positionKp === undefined ? TWIN_GAINS.position_kp : Number(o.positionKp)
    };
    var feedForward = o.feedForward === undefined ? true : !!o.feedForward;
    var includeTrace = o.includeTrace === undefined ? true : !!o.includeTrace;

    var P = PARAMS;
    var currentWindow = P.current_window_s;
    var velocityWindow = P.velocity_window_s;
    var positionWindow = P.position_window_s;
    var currentDiv = Math.max(1, Math.round(currentWindow / dt));
    var velocityDiv = Math.max(1, Math.round(velocityWindow / dt));
    var positionDiv = Math.max(1, Math.round(positionWindow / dt));
    var delayWindows = Math.max(1, Math.round(P.delay_s / currentWindow));
    var logDiv = Math.max(1, Math.round(logEvery / dt));
    var steps = Math.max(1, Math.round(duration / dt));

    var curD = { kp: gains.current_kp, ki: gains.current_ki, outMin: -P.current_limit_a, outMax: P.current_limit_a, integral: 0 };
    var curQ = { kp: gains.current_kp, ki: gains.current_ki, outMin: -P.current_limit_a, outMax: P.current_limit_a, integral: 0 };
    var vel = { kp: gains.velocity_kp, ki: gains.velocity_ki, outMin: -P.current_limit_a, outMax: P.current_limit_a, integral: 0 };

    var delay = [];
    for (var w = 0; w < delayWindows; w++) delay.push([0, 0]);

    var theta = 0, omega = 0, id = 0, iq = 0;
    var velRef = 0, iqRef = 0;
    var vd = 0, vq = 0;
    var ffVd = 0, ffVq = 0;
    var trace = [];
    var unstable = false;

    var P_PAIRS = P.pole_pairs;
    var L = P.inductance_h;
    var R = P.resistance_ohm;
    var FLUX = P.flux_wb;

    for (var k = 0; k < steps; k++) {
      if (k % positionDiv === 0) {
        velRef = gains.position_kp * (stepRad - theta);
      }
      if (k % velocityDiv === 0) {
        iqRef = piStep(vel, velRef - omega, velocityWindow);
      }
      if (k % currentDiv === 0) {
        if (feedForward) {
          var omegaE = P_PAIRS * omega;
          ffVd = -omegaE * L * iq;
          ffVq = omegaE * (L * id + FLUX);
        } else {
          ffVd = 0;
          ffVq = 0;
        }
        curD.outMin = -Math.max(0, P.voltage_budget_v - Math.abs(ffVd));
        curD.outMax = Math.max(0, P.voltage_budget_v - Math.abs(ffVd));
        curQ.outMin = -Math.max(0, P.voltage_budget_v - Math.abs(ffVq));
        curQ.outMax = Math.max(0, P.voltage_budget_v - Math.abs(ffVq));
        var vdRaw = piStep(curD, 0 - id, currentWindow) + ffVd;
        var vqRaw = piStep(curQ, iqRef - iq, currentWindow) + ffVq;
        var limited = limitVector(vdRaw, vqRaw, P.voltage_budget_v);
        delay.push(limited);
        var applied = delay.shift();
        vd = applied[0];
        vq = applied[1];
      }
      if (includeTrace && k % logDiv === 0) {
        trace.push({ t: k * dt, theta: theta, omega: omega, id: id, iq: iq, vd: vd, vq: vq, velRef: velRef, iqRef: iqRef });
      }
      if (!isFinite(theta) || !isFinite(omega) || Math.abs(theta) > 20 || Math.abs(omega) > 1e5) {
        unstable = true;
        break;
      }
      // Average dq plant, explicit Euler at 1 us, same order as model/dq_plant.py.
      var ek = P_PAIRS * omega;
      var did = (vd - R * id + ek * L * iq) / L;
      var diq = (vq - R * iq - ek * L * id - ek * FLUX) / L;
      id += did * dt;
      iq += diq * dt;
      var torque = P.kt_nm_per_a * iq;
      var domega = (torque - P.viscous_nm_s_per_rad * omega) / P.inertia_kg_m2;
      omega += domega * dt;
      theta += omega * dt;
    }

    // Final state counts as the last sample for final value readout.
    var lastTheta = theta;
    var lastOmega = omega;
    var lastIq = iq;

    var metrics = {
      stepRad: stepRad,
      finalRad: lastTheta,
      errorRad: stepRad - lastTheta,
      peakRad: 0,
      peakIqA: 0,
      peakIdA: 0,
      peakV: 0,
      overshootPct: 0,
      settlingMs: 0,
      stable: !unstable,
      steps: steps,
      samples: trace.length
    };
    if (trace.length) {
      var peak = -Infinity;
      var lastOutside = 0;
      var band = 0.02 * Math.abs(stepRad);
      for (var i = 0; i < trace.length; i++) {
        var s = trace[i];
        if (s.theta > peak) peak = s.theta;
        if (Math.abs(s.iq) > metrics.peakIqA) metrics.peakIqA = Math.abs(s.iq);
        if (Math.abs(s.id) > metrics.peakIdA) metrics.peakIdA = Math.abs(s.id);
        var vm = Math.hypot(s.vd, s.vq);
        if (vm > metrics.peakV) metrics.peakV = vm;
        if (Math.abs(s.theta - stepRad) > band) lastOutside = s.t;
      }
      metrics.peakRad = peak;
      metrics.overshootPct = stepRad !== 0 ? ((peak - stepRad) / Math.abs(stepRad)) * 100 : 0;
      if (metrics.overshootPct < 0) metrics.overshootPct = 0;
      metrics.settlingMs = lastOutside * 1000;
    }
    if (unstable) {
      metrics.finalRad = lastTheta;
      metrics.stable = false;
    }
    return {
      trace: trace,
      metrics: metrics,
      gains: gains,
      params: PARAMS,
      loopWindows: { currentDiv: currentDiv, velocityDiv: velocityDiv, positionDiv: positionDiv, delayWindows: delayWindows, logDiv: logDiv }
    };
  }

  function presetGains(name) {
    if (name === "design") return Object.assign({}, DESIGN_GAINS);
    return Object.assign({}, TWIN_GAINS);
  }

  var api = {
    PARAMS: PARAMS,
    DESIGN_GAINS: DESIGN_GAINS,
    TWIN_GAINS: TWIN_GAINS,
    presetGains: presetGains,
    limitVector: limitVector,
    piStep: piStep,
    runStep: runStep
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TandemControlModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
