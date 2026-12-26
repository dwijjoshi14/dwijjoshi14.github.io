# assets/models

Optional swap-in models for the two 3D viewers. The page fetches `index.json` at runtime. If a key is listed there, the viewer loads that file from this folder and hides its procedural geometry. If the file is missing or fails to load, the procedural model stays and the viewer keeps working.

## How to swap a model in

1. Export a `.glb` (glTF binary), +Y up, units in metres.
2. Copy it into this folder, for example `haptic-joint.glb`.
3. Add its file name to `index.json`:

   ```json
   {
     "models": {
       "haptic-joint": "haptic-joint.glb",
       "imu-arm": "imu-arm.glb"
     }
   }
   ```

4. Commit and push. No build step.

The loader normalises the model so it fits the viewer, and centres it on the origin. Supported keys:

| Key | Story | Slug |
| --- | --- | --- |
| `haptic-joint` | Haptic Joint (five-part assembly) | `joint-cad-fea` |
| `imu-arm` | IMU-Based Robotic Arm | `imu-robotic-arm` |

Keep each file small, aim for under 1.5 MB. Export plain glTF or GLB without Draco or Meshopt compression: the loader does not enable a decoder. The import map in `index.html` maps `three` and `three/addons/` to jsDelivr, so `GLTFLoader` loads from the same CDN as Three.js.

## Hologram face (hero operator card)

The hero hologram draws `assets/models/holo-face.webp`, Dwij's real photo, through a blue and red light map in `piece3.js`. The top-level `holo` key in `index.json` sets the path after `assets/`:

```json
{
  "models": {},
  "holo": "models/holo-face.webp"
}
```

Keep the photo straight on, upright and uncropped. The canvas feathers the photo edge, keeps the face centered, and draws the scan sweep, chest core and halo. The small print under the hologram is in `index.html`.

## Related measurements

The numeric readouts (masses, dimensions, foot gap) are stored in `app.js` under `VIEWERS` and in `viewers.js`. Update them when the CAD or measurement files change.
