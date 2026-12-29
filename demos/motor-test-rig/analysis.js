/* Step test analysis for the browser demo.
   This is a line by line port of motor_test/analysis.py for the frozen synthetic
   capture. Keep both files in step. The Python module is the source of truth. */
(function (root) {
  "use strict";

  const RIG = Object.freeze({
    ARM_LENGTH_M: 0.08,
    TACH_PULSES_PER_REV: 1,
    NO_LOAD_CURRENT_A: 0.55,
    MAX_STEADY_TEMP_C: 75.0,
    MAX_STEADY_CURRENT_A: 8.0,
    MIN_MEAN_KT: 0.03,
    MAX_MEAN_KT: 0.05,
    MIN_PEAK_EFFICIENCY_PCT: 55.0,
    MIN_CAPTURED_STEPS: 5,
  });

  function mean(values) {
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  }

  function torqueFromForce(forceN) {
    return forceN * RIG.ARM_LENGTH_M;
  }

  function speedFromTach(tachHz) {
    return (tachHz * 60.0) / RIG.TACH_PULSES_PER_REV;
  }

  function analyseCapture(rows) {
    if (!rows || !rows.length) throw new Error("Capture has no samples.");

    const steps = new Map();
    for (const row of rows) {
      const key = Number(row.step);
      if (!steps.has(key)) steps.set(key, []);
      steps.get(key).push(row);
    }

    const stepResults = [];
    const keys = Array.from(steps.keys()).sort((a, b) => a - b);
    for (const key of keys) {
      const group = steps.get(key).slice().sort((a, b) => Number(a.t_s) - Number(b.t_s));
      let steady = group.slice(Math.floor(group.length / 2));
      if (!steady.length) steady = group;

      const current = mean(steady.map((r) => Number(r.current_a)));
      const voltage = mean(steady.map((r) => Number(r.bus_voltage_v)));
      const temp = mean(steady.map((r) => Number(r.temp_c)));
      const force = mean(steady.map((r) => Number(r.force_n)));
      const tach = mean(steady.map((r) => Number(r.tach_hz)));

      const torque = torqueFromForce(force);
      const speed = speedFromTach(tach);
      const omega = (speed * 2.0 * Math.PI) / 60.0;
      const pIn = voltage * current;
      const pOut = torque * omega;
      const efficiency = pIn > 0 ? (pOut / pIn) * 100.0 : 0.0;

      const netCurrent = current - RIG.NO_LOAD_CURRENT_A;
      const kt =
        Number(group[0].duty_pct) > 0 && netCurrent > 0.08 ? torque / netCurrent : null;

      stepResults.push({
        step: key,
        duty_pct: Number(group[0].duty_pct),
        samples: group.length,
        speed_rpm: speed,
        torque_nm: torque,
        current_a: current,
        bus_voltage_v: voltage,
        temp_c: temp,
        kt_nm_per_a: kt,
        efficiency_pct: efficiency,
      });
    }

    const loaded = stepResults.filter((s) => s.duty_pct > 0);
    const loadedKt = loaded.map((s) => s.kt_nm_per_a).filter((v) => v !== null);
    const meanKt = loadedKt.length ? mean(loadedKt) : 0;
    const peakEff = stepResults.length
      ? Math.max(...stepResults.map((s) => s.efficiency_pct))
      : 0;
    const maxTemp = stepResults.length ? Math.max(...stepResults.map((s) => s.temp_c)) : 0;
    const maxCurrent = stepResults.length
      ? Math.max(...stepResults.map((s) => s.current_a))
      : 0;

    const checks = [
      {
        name: "step capture",
        ok: loaded.length >= RIG.MIN_CAPTURED_STEPS,
        detail:
          loaded.length +
          " loaded steps captured (need " +
          RIG.MIN_CAPTURED_STEPS +
          ")",
      },
      {
        name: "temperature",
        ok: maxTemp <= RIG.MAX_STEADY_TEMP_C,
        detail:
          "max steady " +
          maxTemp.toFixed(1) +
          " C (limit " +
          RIG.MAX_STEADY_TEMP_C.toFixed(0) +
          " C)",
      },
      {
        name: "current",
        ok: maxCurrent <= RIG.MAX_STEADY_CURRENT_A,
        detail:
          "max steady " +
          maxCurrent.toFixed(2) +
          " A (limit " +
          RIG.MAX_STEADY_CURRENT_A.toFixed(1) +
          " A)",
      },
      {
        name: "torque constant",
        ok:
          loadedKt.length > 0 &&
          loadedKt.every((kt) => kt >= RIG.MIN_MEAN_KT && kt <= RIG.MAX_MEAN_KT),
        detail:
          "mean " +
          meanKt.toFixed(4) +
          " N m/A, all loaded steps inside " +
          RIG.MIN_MEAN_KT.toFixed(3) +
          " to " +
          RIG.MAX_MEAN_KT.toFixed(3),
      },
      {
        name: "efficiency",
        ok: peakEff >= RIG.MIN_PEAK_EFFICIENCY_PCT,
        detail:
          "peak " +
          peakEff.toFixed(1) +
          "% (need " +
          RIG.MIN_PEAK_EFFICIENCY_PCT.toFixed(0) +
          "%)",
      },
    ];

    const verdict = checks.every((c) => c.ok) ? "PASS" : "FAIL";
    return {
      verdict,
      checks,
      steps: stepResults,
      summary: {
        mean_kt_nm_per_a: meanKt,
        peak_efficiency_pct: peakEff,
        max_temp_c: maxTemp,
        max_current_a: maxCurrent,
        loaded_steps: loaded.length,
        arm_length_m: RIG.ARM_LENGTH_M,
        no_load_current_a: RIG.NO_LOAD_CURRENT_A,
      },
    };
  }

  const api = { RIG, analyseCapture, torqueFromForce, speedFromTach };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MotorTestAnalysis = api;
})(typeof window !== "undefined" ? window : globalThis);
