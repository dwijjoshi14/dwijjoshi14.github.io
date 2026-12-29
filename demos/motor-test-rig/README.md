# Motor Test Rig browser demo

A browser readout for the Motor Test Rig step analysis. Press **Run step test**
and the page sweeps the frozen sample capture, draws current, temperature and
torque over the six duty steps, then shows the computed torque constant, peak
efficiency, temperature, current and a pass or fail verdict.

**This runs the same analysis the Python script uses.** The capture in
`sample-data.js` is synthetic data from the repo motor model (seed 7), so the
readout, checks and verdict are validated end to end ahead of the bench run.

## Files

- `index.html`: the page, plot and readout.
- `analysis.js`: browser port of `motor_test/analysis.py`. Keep both in step.
- `sample-data.js`: frozen synthetic capture with 240 samples at 10 Hz.
- `sample_capture.csv`: the same capture as CSV.
- `expected_results.json`: output from the Python analysis on the same capture.
- `screenshot.png`: view of the readout after a model run.

## Run locally

From the repo root:

```bash
python3 -m http.server 8000 --directory demo
```

Open http://localhost:8000 in a browser. Press **Run step test**.

## Check the browser analysis against Python

```bash
python3 tools/export_demo_capture.py
node tools/check_demo_analysis.js
```

The Node check loads `sample-data.js`, runs `analysis.js` and compares every
step value, check and the verdict with `demo/expected_results.json`.

## Method

- The capture is synthetic data from the repo motor model, stated plainly so
  the analysis validation is easy to audit.
- The Python script is the source of truth for the analysis. The browser file
  is a line by line port for the sample capture.
- The fixture is designed in OpenSCAD with a CadQuery CAD assembly, ready to
  print and machine for the bench run.
