# SutureHero V4 stereo workstation (hypothetical design notes)

Status (2026-11-30): **hypothetical / not built.** Lance's CAD design for a
3D-printed workstation. The current stereo plan (standard stereo calibration,
ROADMAP work order step 4) stays as it is; this file records the design so the
tracking code can be kept compatible with anchoring the world frame to the
platform ArUco markers later. All numbers are NOMINAL CAD values: priors and
sanity checks, never ground truth. Marker dictionaries/IDs are not decided.

Units: mm and degrees.

## World frame (CAD)

- Origin: front-left corner of the platform base; z = 0 is the table.
- +X left→right (0…450), +Y front→back away from the user (0…350), +Z up.
- Platform top (practice plane): z = 24.0.
- Workspace insert: 200 × 200, x 125…325, y 75…275, centre (225, 175, 24).
- Left/right parts mirror about x = 225.

## Structure

- Platform 450 × 350 × 24 (corner radius 30).
- Towers at x ≈ 10–40 and 410–440; frame centre plane y = 249.
- Crossbar top z = 272, centreline z = 257, section 30 (z) × 46 (y) at y = 249.
- Camera rail: 20 × 12 dovetail under the crossbar at y = 259; carriages slide in x.
- Lighting: 4000 K CRI ≥ 90 COB LED behind diffusers; DC or ≥ 20 kHz PWM
  dimming (low-frequency PWM bands with short global-shutter exposures).

## Platform ArUco markers (world reference)

- 4 recesses 20.4 × 20.4 × 1.6 deep (thumb notch at −Y); 20.0 × 20.0 × 1.6
  blanks sit flush at z = 24.0 (+~0.1 mm paper). Edges parallel to X/Y.

| Marker | x | y | z |
|---|---|---|---|
| M1 front-left | 181.0 | 18.0 | 24.0 |
| M2 front-right | 269.0 | 18.0 | 24.0 |
| M3 rear-left | 162.0 | 59.0 | 24.0 |
| M4 rear-right | 288.0 | 59.0 | 24.0 |

- All in front of the workspace (y < 75), the only area both cameras see.
- To decide/measure: dictionary and IDs, printed black-border size (< 20 mm,
  measure with calipers), tag rotation in the recess (assumed "up" = +Y).
- Expect only ~50–70 px per marker side, near image edges: sub-pixel corners,
  one 16-corner PnP rather than single-marker poses.

## Cameras

- 2 × Arducam B0332 (OV9281 mono global shutter, UVC), 1280 × 800,
  ~70° × 47° nominal FOV, M12 lens refocused to ~200 mm (calibrate intrinsics
  after focusing; full distortion model, wide-angle barrel distortion).
- Mounts: carriage on rail (x), yaw 360° (M10 bolt, thumbwheel), pitch 0–120°
  (hinge). Yaw axis at (x_carriage, 259, 220.4); pitch hinge 6 mm toward
  module −y and 26 mm below. Clamped after calibration; may drift (re-tighten
  after 24 h), so drift detection is useful.

### Nominal poses

| | Left (L) | Right (R) |
|---|---|---|
| Rail x | 105 | 345 |
| Yaw / pitch | 235° / 56° | 125° / 56° |
| Optical centre | (94.7, 266.2, 143.4) | (355.3, 266.2, 143.4) |
| Optical axis | (+0.679, −0.476, −0.559) | (−0.679, −0.476, −0.559) |

- Both aim at (225, 175, 34); ~199 mm to workspace centre; lenses ~120 mm
  above the surface, behind the workspace, looking forward and down.
- **Crossed:** the left camera looks right and sees mainly the right half; the
  right camera the left half.
- Baseline ~261 mm; optical axes converge at ~86°: triangulate with full
  projection matrices, not rectified disparity.

### Nominal extrinsics (OpenCV: X_cam = R · X_world + t; zero roll assumed)

```
R_L = [[-0.5736, -0.8192,  0.0000],
       [-0.4581,  0.3207, -0.8290],
       [ 0.6791, -0.4755, -0.5592]]
t_L = [272.39, 76.88, 142.49]
R_R = [[-0.5736,  0.8192,  0.0000],
       [ 0.4581,  0.3207, -0.8290],
       [-0.6791, -0.4755, -0.5592]]
t_R = [-14.28, -129.25, 448.09]
```

### Expected marker pixels (pinhole, no distortion; sanity check only)

| Marker | Left (u, v) | mm | Right (u, v) | mm |
|---|---|---|---|---|
| M1 | ~1218, ~324 | 289 | ~328, ~218 | 326 |
| M2 | ~952, ~218 | 326 | ~62, ~324 | 289 |
| M3 | ~1208, ~407 | 249 | ~459, ~227 | 308 |
| M4 | ~821, ~227 | 308 | ~72, ~407 | 249 |

Several markers sit within ~60–80 px of the image edge: distortion
calibration must include board views out to the edges.

## Coverage

- ~83 % of the workspace (10 mm above the surface) is seen by both cameras;
  the central pad area (~110 × 80 around (225, 175)) fully.
- Rear corners and rear side edges (y ≳ 220 toward the sides) are seen by one
  camera only: mark as monocular there.

## Instrument trackers

The hex ring with two angled plates is the existing `ring8` tracker
(`src/input/prismPose.ts`: 6 hex faces + 2 angled faces, measured from the
needle-driver STL). CAD values: circumradius 19 (apothem 16.45), height 24
(z −14.5…+9.5), bore Ø 24, faces 19 × 24 with normals every 60°, plates
19 × 19 × 2.4 tilted 30° inward on opposite faces (needle driver and forceps:
plates at 30° and 210°). Electronics: battery and microcontroller inside;
Hall-sensor jaw measurement on the needle driver. Tag size and IDs per
configuration; tip offset from pivot calibration.

## Calibration needed (if built)

1. Intrinsics per camera after refocus (ChArUco, 150–300 mm, image corners, < ~0.3 px).
2. Stereo extrinsics L↔R, then world frame from the 4 platform markers.
3. Platform marker size, dictionary, IDs and rotation.
4. Drift check each session from the platform markers (warn > ~1 mm / 0.3°).
5. Instrument tag sizes/IDs and tip offsets.
6. Short exposure, low gain, LED lighting.
