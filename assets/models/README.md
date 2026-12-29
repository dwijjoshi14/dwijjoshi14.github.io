# assets/models

Real CAD assemblies for all 18 portfolio builds. Every model is built as true solids with CadQuery parametric CAD (OpenCASCADE kernel), exported as:

- `<slug>.glb` — glTF binary (+Y up, metres) for the browser viewers, web-optimized
- `step/<slug>.step.gz` — STEP (millimetres), gzip-compressed for download

## Web optimization

Source GLBs total 21.66 MB. The shipped GLBs total 9.53 MB after quantization: positions as int16 normalized values with per-part node translation and scale, normals as int8 normalized values, and indices as uint16. Named parts, materials and triangle counts are preserved, and each model loads lazily only when its viewer mounts. STEP sources total 42.13 MB and ship as 6.66 MB of `.step.gz` downloads, linked from every story and demo dock.

| Project | Parts | GLB | STEP (.gz) |
| --- | ---: | ---: | ---: |
| `bldc-drive` | 48 | 669 kB | 323 kB |
| `bldc-driver-board` | 64 | 822 kB | 601 kB |
| `clause-check` | 36 | 208 kB | 167 kB |
| `clearshift` | 33 | 255 kB | 141 kB |
| `dc-circuit-analyzer` | 40 | 613 kB | 155 kB |
| `fpga-uart-spi` | 35 | 446 kB | 254 kB |
| `heat-management-system` | 47 | 545 kB | 508 kB |
| `imu-robotic-arm` | 93 | 762 kB | 1393 kB |
| `joint-cad-fea` | 12 | 167 kB | 285 kB |
| `motor-test-rig` | 42 | 404 kB | 395 kB |
| `parallax-research` | 25 | 559 kB | 190 kB |
| `plc-can-motor-rig` | 80 | 911 kB | 529 kB |
| `predictive-maintenance-ml` | 37 | 426 kB | 189 kB |
| `rtos-task-scheduler` | 34 | 475 kB | 302 kB |
| `sentinel` | 45 | 664 kB | 168 kB |
| `smart-parking-assistant` | 58 | 822 kB | 327 kB |
| `tandem-control-model` | 43 | 256 kB | 292 kB |
| `tandem-sim` | 45 | 307 kB | 279 kB |

`project-model.js` is the shared viewer: lazy GLB loading, drag and arrow-key orbit, gentle auto-yaw, IntersectionObserver pause off screen, and a still frame under reduced motion. `demos/shared/demo-model.js` mounts the same CAD model on standalone demo pages. `model-viewer.js` powers the in-page 3D tabs in the driver board and motor rig demos. Three.js and its addons are hosted locally under `assets/vendor/three/`; no CDN requests.

Dimension honesty: where a repo names a real part or parameter, the model uses it. Software projects are modelled as designed physical representations of the system, and their captions say so plainly.
