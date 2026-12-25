/* Shared capture for the Tandem Control Model and Tandem Sim panels.
   Values come from Tandem-Sim day 6 results at 40 N m/rad and 8 ms of link
   delay, and from the twin gain set in tandem-control-model. One file loads
   into both panels so the two pages run the same scenario. The capture is
   the open loop case: passivity is off. Toggle passivity on in Tandem Sim to
   see the held gap. */
window.TANDEM_CAPTURE = {
  id: "capture-2mrad-8ms-40",
  label: "2 mrad release, 8 ms link, 40 N m/rad",
  short: "2 mrad release, 8 ms link, 40 N m/rad",
  source: "Tandem-Sim docs/results.md, day 6; twin gains from model/control.py",
  release_rad: 0.002,
  coupling_nm_per_rad: 40,
  link_delay_ms: 8,
  passivity: false,
  duration_ms: 300,
  control: {
    step_rad: 0.2,
    gain_set: "twin",
    delay_us: 50,
    feed_forward: true,
    duration_ms: 600
  },
  published: {
    gap_without_passivity_rad: 0.696,
    gap_one_port_passivity_rad: 0.1109
  }
};
