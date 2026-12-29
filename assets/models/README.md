# assets/models

Real CAD assemblies for the interactive viewers. Every model is built as true solids with CadQuery 2.8 (headless OpenCASCADE kernel) from `cad/build_models.py`, then exported twice:

- a `.glb` (glTF binary, +Y up, metres) for the browser viewers
- a `.step` in `step/` (millimetres) for the repo

No MATLAB, Simulink or SolidWorks is available in this environment, so CadQuery is the free parametric CAD route. The OpenSCAD and FreeCAD sources in the project repos remain the original design files; the CadQuery assemblies here rebuild those machines for the live 3D views with named parts, real dimensions and materials.

## Files

| Key | Viewer / demo | GLB | STEP | What it is |
| --- | --- | --- | --- | --- |
| `imu-robotic-arm` | project lab IMU arm story (`imu-robotic-arm`) | `imu-arm.glb` | `step/imu-arm.step` | Articulated arm: 260 x 220 x 14 mm base plate, orange pedestal and pocketed links, slew ring, dark joint housings, servo cans, brackets, gripper fingers, cable looms, IMU board |
| `joint-cad-fea` | `demos/haptic-joint/` | `haptic-joint.glb` | `step/haptic-joint.step` | Five-part parallel jaw joint: base bracket, jaw A, jaw B, flexure, cap, plus pivot pin |
| `bldc-driver-board` | `demos/bldc-driver-board/` 3D CAD button | `bldc-driver-board.glb` | `step/bldc-driver-board.step` | 110 x 90 x 1.6 mm six-layer board, top and bottom copper, XT60, capacitors, six D2PAK MOSFETs, gate driver, MCU, shunts, terminal block, headers, passives |
| `motor-test-rig` | `demos/motor-test-rig/` Test rig 3D button | `motor-test-rig.glb` | `step/motor-test-rig.step` | Bench fixture: base plate, 42 mm motor in orange split clamp sleeve, blue bearing uprights, steel shaft and collars, 80 mm gold torque arm, bar load cell, driver board mount, purple optical tach bracket |

`index.json` lists the four GLB files by project slug, matching the `GLB` map in `project-model.js`. `project-model.js` is the shared viewer for all 18 site projects: it loads these four GLBs and builds illustrative procedural three.js models for the other fourteen. It imports three.js from the local `assets/vendor/three/` copy (no CDN). `demos/shared/demo-model.js` mounts the same models on the standalone demo pages. Legacy `model-viewer.js` still powers the in-page 3D tabs in `demos/bldc-driver-board/` and `demos/motor-test-rig/`.

## Build

```sh
export LD_LIBRARY_PATH=/tmp/glroot/usr/lib/x86_64-linux-gnu:/tmp/glroot/lib/x86_64-linux-gnu
cd site/assets/models/cad
/tmp/cadenv/bin/python build_models.py arm      # or haptic | board | rig | all
```

`build_models.py` contains the part dimensions in millimetres, the named nodes (`arm_base__*`, `haptic__*`, `board__*`, `rig__*`), the palette and an `optimize_glb()` pass that welds vertices and merges primitives per material per node (the arm drops from about 606k to 45k triangles and 1.78 MB). A full run writes the GLBs here and the STEP files in `step/`.

## Viewer notes

- `project-model.js` fits each model to a 2-unit view radius, adds a display disc, studio environment lighting, pointer drag orbit, gentle auto yaw, IntersectionObserver pause off screen and reduced-motion still rendering.
- Three.js 0.171.0 and its addons live in `site/assets/vendor/three/`. The import maps on the home page and every demo page point there; no request goes to jsDelivr.
- CadQuery glTF export carries the Z-up to Y-up rotation on the scene root. `project-model.js` and `model-viewer.js` keep the exported scene intact, so the arm GLB is a static assembly in the viewer; articulation lives in the 2D kinematics sketch and the Wokwi circuit.
- Haptic jaws pivot at `[0, 0, 0.054]` m in the demo; jaw A turns `-theta`, jaw B turns `+theta`.
- Every viewer caps DPR, turns antialiasing off on mobile, pauses when off screen and on hidden tabs, and uses the GLB directly without a decoder (no Draco or Meshopt).
- If a GLB fails to load, the project lab and demo docks show a fallback message while the simulation and story keep running; no placeholder model is substituted for CAD.
