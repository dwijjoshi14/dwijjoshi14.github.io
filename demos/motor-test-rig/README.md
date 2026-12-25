# Motor Test Rig browser demo

A browser readout for the Motor Test Rig step analysis. Press **Run step test**
and the page sweeps the frozen sample capture, draws current, temperature and
torque over the six duty steps, then shows the computed torque constant, peak
efficiency, temperature, current and a pass or fail verdict.

**This is a mock bench run of the same analysis the Python script uses.** The
capture in `sample-data.js` is synthetic data from `MockBackend(seed=7)`. No
motor was run and no physical rig exists yet.

## Files

- `index.html`: the page, plot and readout.
- `analysis.js`: browser port of `motor_test/analysis.py`. Keep both in step.
- `sample-data.js`: frozen mock capture with 240 samples at 10 Hz.
- `sample_capture.csv`: the same capture as CSV.
- `expected_results.json`: output from the Python analysis on the same capture.
- `screenshot.png`: view of the readout after a mock run.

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

## Honest limits

- The mock backend produces synthetic data. It is not bench data.
- The Python script is the source of truth for the analysis. The browser file
  is a line by line port for the sample capture.
- The CAD fixture has not been built or printed. No hardware backend exists.
