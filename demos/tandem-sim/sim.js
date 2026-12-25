/* Reduced machine model for the Tandem Sim panel.
   Two joints are coupled by one delayed link: each handle has inertia J,
   a hand spring and damping, a stall torque clamp, and a passivity damping
   term. This is the lumped model used by the repo's browser preview, not
   the C11 firmware, switching inverter or UDP pair in Tandem-Sim. */
(function (root) {
  "use strict";

  var DEFAULTS = {
    stiffness_nm_per_rad: 40,
    delay_ms: 8,
    release_rad: 0.002,
    passivity: false,
    duration_ms: 300,
    load_nm: 0.02,
    dt_s: 0.0002,
    sample_every_s: 0.001,
    inertia_kg_m2: 0.000586,
    stall_torque_nm: 1.03,
    hand_spring_nm_per_rad: 0.45,
    hand_damping_nm_s_per_rad: 0.02,
    link_damping: 0.002,
    passivity_gain: 0.15,
    passivity_leak_tau_s: 0.03
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function runSim(options) {
    var o = options || {};
    var stiffness = o.stiffness === undefined ? DEFAULTS.stiffness_nm_per_rad : Number(o.stiffness);
    var delayMs = o.delayMs === undefined ? DEFAULTS.delay_ms : Number(o.delayMs);
    var release = o.releaseRad === undefined ? DEFAULTS.release_rad : Number(o.releaseRad);
    var passivity = o.passivity === undefined ? DEFAULTS.passivity : !!o.passivity;
    var durationMs = o.durationMs === undefined ? DEFAULTS.duration_ms : Number(o.durationMs);
    var loadNm = o.loadNm === undefined ? DEFAULTS.load_nm : Number(o.loadNm);
    var dt = DEFAULTS.dt_s;
    var J = o.inertia === undefined ? DEFAULTS.inertia_kg_m2 : Number(o.inertia);
    var Tmax = DEFAULTS.stall_torque_nm;
    var Khand = DEFAULTS.hand_spring_nm_per_rad;
    var Chand = DEFAULTS.hand_damping_nm_s_per_rad;
    var PCK = DEFAULTS.passivity_gain;
    var tau = DEFAULTS.passivity_leak_tau_s;

    var th1 = release, th2 = 0, w1 = 0, w2 = 0;
    var energy = 0, simT = 0;
    var peakGap = 0, peakAtMs = 0;
    var bufferN = Math.max(1, Math.round((delayMs / 1000) / dt));
    var buf1 = new Float64Array(bufferN);
    var buf2 = new Float64Array(bufferN);
    var bi = 0;
    var steps = Math.max(1, Math.round((durationMs / 1000) / dt));
    var sampleEvery = Math.max(1, Math.round(DEFAULTS.sample_every_s / dt));
    var trace = [];
    var unstable = false;

    for (var k = 0; k < steps; k++) {
      var i = bi;
      var t2d = bufferN === 1 ? th2 : buf2[i];
      var t1d = bufferN === 1 ? th1 : buf1[i];
      buf1[i] = th1;
      buf2[i] = th2;
      bi = (i + 1) % bufferN;

      var a1 = stiffness * (t2d - th1) - DEFAULTS.link_damping * w1;
      var a2 = stiffness * (t1d - th2);
      if (passivity) {
        var p1 = Math.max(0, -stiffness * (t2d - th1) * w1);
        var p2 = Math.max(0, -stiffness * (t1d - th2) * w2);
        energy += (p1 + p2) * dt;
        energy *= Math.exp(-dt / tau);
        var damp = PCK * (1 - Math.exp(-energy * 300));
        a1 -= damp * w1;
        a2 -= damp * w2;
      }
      a1 = clamp(a1, -Tmax, Tmax) - Khand * th1 - Chand * w1;
      a2 = clamp(a2, -Tmax, Tmax) - Khand * th2 - Chand * w2 - loadNm;

      w1 += (a1 / J) * dt;
      w2 += (a2 / J) * dt;
      th1 += w1 * dt;
      th2 += w2 * dt;
      simT += dt;

      if (!isFinite(th1) || !isFinite(th2) || Math.abs(th1) > 20 || Math.abs(th2) > 20) {
        unstable = true;
        break;
      }
      var gap = th1 - th2;
      if (Math.abs(gap) > peakGap) {
        peakGap = Math.abs(gap);
        peakAtMs = simT * 1000;
      }
      if (k % sampleEvery === sampleEvery - 1) {
        trace.push({ t_ms: simT * 1000, thA: th1, thB: th2, gap: gap, energy: energy });
      }
    }
    return {
      trace: trace,
      metrics: {
        peakGapRad: peakGap,
        peakAtMs: peakAtMs,
        finalGapRad: th1 - th2,
        finalA: th1,
        finalB: th2,
        finalEnergy: energy,
        stable: !unstable,
        samples: trace.length,
        durationMs: durationMs
      },
      model: {
        stiffness: stiffness,
        delayMs: delayMs,
        passivity: passivity,
        releaseRad: release,
        stallTorque: Tmax,
        inertia: J,
        handSpring: Khand,
        handDamping: Chand
      }
    };
  }

  function sampleAt(result, tMs) {
    var tr = result.trace;
    if (!tr.length) return null;
    if (tMs <= tr[0].t_ms) return tr[0];
    var stepMs = DEFAULTS.sample_every_s * 1000;
    var i = Math.min(tr.length - 1, Math.max(0, Math.round((tMs - tr[0].t_ms) / stepMs)));
    return tr[i];
  }

  var api = { DEFAULTS: DEFAULTS, runSim: runSim, sampleAt: sampleAt };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TandemSimModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
