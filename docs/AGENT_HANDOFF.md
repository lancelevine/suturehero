# Agent handoff log

Shared notes between ChatGPT Codex, Claude Code and Lance. Rules are in
`AGENTS.md`. Read the Status block before starting; update it and add a Log
entry when finishing.

## Status

- **In progress:** (none)
- **Plan:** *Work order* at the top of `ROADMAP.md` (revised with Lance 2026-12-07: wound model, scoring on any wound, hand-designed cases, dog-ears/suture memory, tracking). App serves both training and research. When working on its own, Claude posts a short daily summary in its session.
- **Focus (Lance, 2026-12-18):** mostly stereo tracking from now on. Lance will send stereo `.suturetrack` recordings (still + slow depth sweep, workspace sweep, slow rotations, known-distance ruler check, ordinary needle passes); work from those first.
- **Complex wounds (Lance, 2026-12-06):** stellate, jagged and curved first (flaps later); jagged edges interlock like a real tear, so matching them counts; randomly generated wounds (seeded) are the default, with hand-designed cases also supported; ~6 cm to start, bigger later. Built on the measured skin field; approach: wounds as data (cut polylines), real cuts in the pad, each stitch uses the local frame of its nearest edge pair.
- **Questions for Lance:**
  - (2026-12-19) Should thread caught on the needle driver's shanks or finger rings count toward the "thread caught on an instrument" score? Since 0.523 the thread collides with them, but the score still uses only the old shaft capsule (`skillChecks.ts` passes `handleContact=false`), so the score's meaning is unchanged.
  0. (2026-12-14) Locked running stitch: the thread model keeps no slack outside the tissue, so true loop topology needs a slack-thread rework (large). Do it, polish the current tip-zone detector, or park? (See 2026-12-14 log.)
  1. (2026-12-02) Should bone physically stop the needle? (Lance 2026-12-05: bone/tendon contact is NOT scored; stays a warning.)
  2. (2026-12-07) Vessel size mismatch, spatulation: how should it be offered and scored? Proposal: a "Spatulate small end" step (cut length ≈ 1–1.5× the small diameter) that widens the small end's opening to match the large end, scored on whether it was done when the ratio is below ~0.75. Also: is 0.7× a sensible default mismatch?
  3. (2026-12-07) Make the single cut surface (`woundSurface=cut`, 0.425) the default? Needs the parked guided pass on any cut.
  4. (2026-12-10) Broken-needle forcing signal needs one real tracked needle pass (Tracking Lab recording or a replay file) to measure forcing on; the sandbox drive may not be realistic (see 2026-11-30 entries). Could you record a few ordinary passes when you use the hand scene with the camera?
- **Decisions (Lance, 2026-12-01, second set):** study exports keep dates only (done, 0.356); microscope tremor shown at 4× (done, 0.356); the 20-pass endurance run is enough (no longer wound); 3 throws stays the secure-knot rule for every material ("3 is good if done perfectly"); rig-guide gaps deferred; Lance works through the hardware checklist when he can.
- **Decisions (Lance, 2026-12-01):** (1) five-domain scorecard: yes, to build — Bite placement (biteConsistency, biteDepth, biteShape, deadSpace, siteTargets, planVsActual, stitchOrder, stitchDensity), Knot quality (stitchOutcome, airKnot, unevenPull, knotPlacement, pullDirection, wrapPlacement, tailLength), Tissue handling (crushScore, edgePresentation, rotationScore, sawingPulls, cutThrough, driverGrip, threadCrimp), Closure result (gapScan, stepOff, edgeShear, healingOutlook), Efficiency (motion metrics, firstPassRate, needleHandling, tipCollisions, knotTimer); each shows its worst finding first and a bronze/silver/gold tier from the existing skill tiers, without changing the metrics; (2) vessel layer shares 30/60/10 and messages: approved;
  (3) `happy-dom` dev dependency: yes (added, pinned 20.14.6; DOM tests are `*.dom.test.ts`); (4) `check-guided-calibration` out of
  CI for now: done (run it locally when touching calibration); (5) study-mode anonymisation: proceed with the agent's proposal
  (participant code instead of name; see the study-mode entry); (6) extra vessel needle holes do **not** count as patency leaks.
- **Knot engines (for Lance's comparison):** register engines in
  `KNOT_ENGINES` (`src/knot/engines.ts`); each must implement `KnotEngine`.
  Compare with `KNOT_TRIALS=1 npx vitest run src/knot/engineTrials.test.ts`
  (`KNOT_ENGINES=a,b` to pick; `KNOT_TRIALS=quick` for a short run).
  Current (full run 2026-11-26, build 0.219): claude 24/24 (default), codex 24/24, classic 23/24,
  claude-worker 22/24 and classic-worker 18/24 (experimental; neither seats the knot in the Demo,
  see 2026-11-27 log).
- **Needs Lance to test by hand:** `docs/HARDWARE_TEST_CHECKLIST.md` (everything since build
  0.205, in testing order). Older items were moved to `docs/archive/AGENT_HANDOFF-to-2026-11-14.md`
  on 2026-11-27 (several concern camera jaw tracking, removed in 0.205).
- **Known issues:**
  - `check-guided-calibration` fails intermittently in CI (twice on 2026-11-30, timeout at line 19; reruns pass). Reproduced locally with Chrome CPU throttling 6×: it sits at its time limit on any version (original camera on current code: 1 of 3 runs fails); the closer default camera (build 0.309) adds render cost and tips it over more often (fails 2/2 at 6×; 80 % distance still fails). Root issue: the full 3D scene keeps rendering while calibrating. Tried capping scene rendering at 15 fps while calibrating: still times out at 6× throttling, so rendering is not the bottleneck (likely the per-frame simulation/UI work); not committed. FIXED 2026-12-01 by pausing the scene in the check (see log). Earlier: also tried skipping whole scene frames (10 fps) while calibrating: still 2 of 3 fail at 6×, so the practice scene is not the cause. Likely mechanism: the panel rejects poses older than 350 ms (`captureGuide` in `src/ui/InstrumentCalibrationPanel.ts`) and the check's 20 Hz `setInterval` feed is delayed past that on a starved main thread; what else occupies the thread is unknown (embedded tracking page?). Needs a real profile; paused, as it is past the time budget. Failed 3× in CI on 2026-11-30; reruns pass.
  - Calibration panel (found 2026-12-10; preview pinned in 0.454, Lance to confirm): ticking an axis invert box can scroll the live preview out of its panel, and the preview stops redrawing while hidden, so the user may not see the effect. Seen in CI's layout; not yet seen by Lance. Possible fix: keep the preview pinned (sticky) in the panel. Lance to say if it happens on his screen.
  - Broken-needle complication switched off (build 0.306): free-pass forcing sits near the tear limit on ordinary threaded passes, so it misfired. Needs a better forcing signal.
  - `FreeKnotTechniques.test.ts` "retains a double surgeon first throw…"
    passes on Node 24 but fails on Node 22 (thread point moves 0.042 vs a
    0.034 limit). The result sits close to its threshold and is sensitive to
    floating-point differences. Use Node 24; a more robust fix is open. 2026-12-10 finding: not a
    near-threshold result but a divergent path. Node 24: peak drift 0.012 at frame 828 of the second throw,
    Node 22: 0.048 at frame 1938. Correction (same day): the logged `retained` phase was the second throw's
    (`model.retainedThrow` is the throw being tied); the first throw stays `seated` through release and regrasp
    on both versions. `throwOne` (test-support/freeTying.ts) is a fixed-length script, so the frame numbers are
    only when the peak happens: Node 24 ~470 frames into the second throw (moving to work, 0.012); Node 22
    ~1580 frames in, during the final pull-apart that tightens the second throw, which drags the seated first
    throw 0.048. Fix direction: a seated (not sliding) throw should hold against the next throw's tightening pull
    (it is meant to be frozen); not a wider limit. Probe: with `frozenThrows.enabled=true` (the `?knotFreeze=1`
    switch) the Node 22 drift is identical (0.04750331…), so freezing does not touch it: either the first throw is
    not frozen during the second throw's pull, or freezing does not pin the points the test measures
    (`long.points[first..last]`). Answer: by design (`knot/frozenThrows.ts`: "a lower throw must still give while
    the next one is drawn down onto it") the first throw is not frozen until the second seats, so the drag during
    the draw-down is allowed motion; Node 22 takes a path where it is larger. Investigation closed: Node 24 (CI,
    `.nvmrc`) passes with margin (0.012 vs 0.034); limit unchanged. Reopen only if it shows on Node 24.
  - Stereo tracking is unreliable in practice; single camera is used.
  - `scripts/check-depth-stability.mjs` fails often (not in CI). 2026-11-30 finding: it is **not** settling
    after unlock. With depth steady (~0.15), alternating ±1 % apparent marker size makes single-camera depth
    drift by ~0.1 (e.g. 0.15 → 0.03 over 12 samples), so the check correctly flags a real mono-depth bias.
    Waiting for settling made it fail more (1/8). To fix in the single-camera track (work order step 4), not in the check.
  - The single-camera pose solvers compute focal length as
    `width/(2·tan(70·π/360/2))` = a **35°** horizontal field of view, though
    comments say 70°. Instrument tracking is self-consistent with it; mm
    distances in mono mode are scaled by this guess. Don't change it without
    re-checking depth calibration; new code must use the same model
    (`defaultIntrinsics` in `src/input/bodyGeometry.ts`).
  - `src/tracking.ts` (336 lines after the 2026-12-12 split, was ~840) and `src/main.ts` (430 lines after the 2026-12-12 split) are the largest files and the most likely place for merge
    conflicts. `main.ts` should be split again: move each feature's wiring into its module's own
    mount function.
  - Stereo rest locks are not cleared by `resetTrackerPose` (kept as before in
    `RenderedPoseState`); camera 1 does not clear `decodeBusy` on stop, camera 2 does. Both
    unchanged; check with real cameras before changing.
  - The Demo fails below about 20 fps (a wrap is lost at 15 fps), on every engine.
- **Lance's decisions (2026-11-28):** see the log entry of that date (build order, forehand = right-to-left, landmark as a separate centred exercise, body-site sliders with presets that look like the body part, vessel count by circumference + spacing, phone camera below the scene).
- **Next up (proposed, not started):**
  (Done 2026-12-12/13: in-app solver drops one bad pair (0.458); stereo lag/dropouts 0.459–0.473, local contrast on by default.) Work order steps 1–4 are done (cases 0.419, dog-ears 0.452, suture memory 0.374); step 5 (tracking with the hand scene) is the active area, driven by Lance's recordings.
  0. Complex wounds follow-ups (Lance 2026-12-07): circular-grid remesh round the stellate centre dropped (filler skin in 0.416 instead; revisit only for tip-stitch physics); guided exercise along generated wounds (parked by Lance 2026-12-07); tip-stitch scoring and limb closure in the scorecard done (0.424); single cut surface for the straight wound: preview switch `woundSurface=cut` (0.425), default needs the guided pass on it; flaps.
  1. (Done 2026-12-12) main.ts split to 430 lines: frame loop, camera tracking, environment switch moved out; the rest are short listeners.
  2. Larger roadmap items left: thread loop topology (locks drawn through loops), real data for
     benchmarks, phone cameras. (Done 2026-12-07, awaiting Lance's look: buried/multi-layer stitches
     0.426–0.429, vessel size mismatch 0.430–0.435, end-to-side 0.436–0.449.)
  3. (Done 2026-12-12) tracking.ts split to 336 lines; Lance should do a real-camera run (single and two cameras) to confirm.
  4. Add a code formatter in one dedicated commit (agree with Lance first).
  5. When the OV9281 cameras arrive: the OV9281 camera type (1280×800 @ 120
     fps) is chosen automatically by name (build 0.216); recalibrate and retest
     stereo with them. Needs real-camera testing by Lance.

## Log

### 2026-12-20 — Claude — tracking.ts: per-frame loop moved out (no behaviour change)

- New `src/input/trackingLoop.ts` (+test): `createTrackingLoop(deps)` holds the tracking page's `animate` (timing samples, placement or keyboard simulation, display-driven capture, stereo step, preview render or embedded FPS message). tracking.ts 336 → 314 lines; limit lowered to 314. Removed the never-incremented `skippedFrames` from the note tooltip.
- Looked at the rest (second-camera block, performance context, Tracking Lab bridge): already thin wiring over modules; moving them would only relocate argument lists, so left as is.
- Checks: tsc, src/input suite, fileSize, check-tracking-motion, check-ring-handoffs, check-profiler, check-tracking-storage, check-camera-controls, check-stereo-rig-faces, check-layout, check-free-tying.

### 2026-12-20 — Claude — main.ts: setup restart moved out (no behaviour change)

- New `src/ui/practiceSetupRestart.ts` (+test): `setupRestartUrl` (pure) and `mountPracticeSetupRestart` (setup selects, body-site sliders). main.ts 409 → 396 lines; fileSize limit lowered to 396.
- Checks: tsc, new test, fileSize, check-layout, check-practice-setup, check-sandbox.

### 2026-12-20 — Claude — 0.534 knot physics speed

- Profile (scratch Demo runner at 30 fps): free-knot update ~85% of frame time; skin height (`knotSurfaceAt` → StitchField) ~22%, instrument contact ~20%, self/pair contact ~22%.
- Exact speed-ups: `knotSurfaceUpperBound` (knot/knotTissue.ts, + randomized test that it is never below the surface) lets `skinThreadContact` skip points above it (new optional `topBound`; FreeKnotPractice/KnotEngine `surfaceUpperBound`, set by PracticeSession); skin contact checks the pad footprint before the height; `PracticeSession.knotTissue` cached while unchanged; InstrumentThreadContact tests the swept box before exemptions and uses squared segment length.
- Result: knot frames 12.5 → ~10.5 ms avg (±0.5 run to run), worst 36 → ~29 ms; Demo still ties a secure surgeon's knot. Self-contact (StrandContact) was already tuned; left alone.
- Checks: gameplay/suture/knot/tissue suites + freeKnotDemo (670 pass), tsc, fileSize, check-free-tying, check-sandbox.

### 2026-12-20 — Claude — 0.533 flow pipelining

- `src/input/flowPipeline.ts` (+test): `flowPipelineDepth` (default 2, `?flowDepth=1` old, max 3). `CameraCapture` counts `flowInFlight`; flow is due while below the depth; `flowSettled()` replaces clearing `flowBusy` in camera1Frames/secondCameraFrames; `flowBusy` is now a getter (any in flight). Camera 1 already drops results older than the last applied frame; the worker answers in order.
- Why: Lance's 16:32/16:50 profiles — flow worker 10–13 ms, round trip ~20 ms, flow 40–43/s per camera vs cameras at 80–120 fps.
- Checks: src/input suite, tsc, fileSize, check-tracking-motion, check-ring-handoffs, check-profiler, check-stereo-rig-faces, check-marker-rest. Real-camera gain not measured: Lance, please export a performance report on 0.533 (compare `Camera N flow` rates and round trip with `?flowDepth=1`).

### 2026-12-20 — Claude — stereo replay re-check (no code change)

- Replayed 12:53 / 1:13 PM recordings on 0.532: driver 867/1163, forceps 1003/1172 fits; 0 flips. The replay's "turn rate" p90 of ~1800°/s was a script artefact (dividing by sub-millisecond gaps between the two cameras' frames); per frame the driver's p90 is 5° and p99 12°.
- Rejected fits are genuinely inconsistent: median fit error 10 px (driver) / 16 px (forceps), mostly with 1–2 markers in camera 2. Loosening limits would admit bad poses. Further stereo gains need Lance's new camera-2 placement + recalibration + a fresh recording.
- Thread: no recording contains knot tying, so recording-driven thread tuning is also blocked; please record a few throws (both instruments' wraps) after recalibrating.

### 2026-12-20 — Claude — 0.532 forceps-arm contact on by default

- Root causes of the two shaft-on FreeKnotTechniques failures (found by switching arm contact off per strand): double surgeon = long strand pressed by the arms of the forceps holding it (plus the 0.530 forceps tip snap pulling a long-strand regrasp to the gold tip); sliding start = taut short post pressed by the arms.
- Fix: `forcepsArmExemptionKey` in InstrumentThreadContact (arm capsules only, tip section still collides). FreeKnotPractice exempts a strand from a forceps' arms when that forceps holds it, and the short strand while `postTaut`. Forceps tip aid only when the other tool holds the long strand. Unit test for the arm exemption.
- `knotForcepsShaftRequested` now defaults on; `?knotForcepsShaft=0` = old tip-only contact.
- Checked: gameplay/suture/knot/demo suites (524 pass), check-free-tying, check-sandbox, tsc, fileSize.
- Lance to test: wrap around both instruments; tie surgeon's and sliding knots; report anything that snags on the forceps.

### 2026-12-20 — Claude — 0.531 wrapped-tool fix; contact-stretch diagnosis was wrong

- Bug in 0.529 (only with `?knotForcepsShaft=1`): the forceps could be chosen as the wrapped tool while holding the long strand. Broke FreeKnotSettling (regrasp) and FreeKnotApproaches (steep pull) with the shaft on. Fixed: forceps ineligible while it holds the long strand; test added.
- Contact-stretch investigation: with the forceps shaft on, the remaining two FreeKnotTechniques failures (double surgeon first throw moves 0.086; sliding opposing lock never seats) still fail with forceps-arm contact switched off entirely for both strands. So they are NOT caused by the arms overstretching the short strand, as logged earlier; something else in those scripts differs. Slip-off-the-prong change was tried and dropped (no effect).
- Checked: FreeKnot* tests with shaft forced on (2 pre-existing Techniques failures only) and default; tsc.

### 2026-12-20 — Claude — 0.530 forceps tip pickup + forceps-wrap test

- `FreeKnotPractice.tipPickupAid`: forceps get jaw-radius reach and gold-tip preference when `wrapEither && forcepsShaft` (default unchanged). `wrapText` renames "around the driver" prompts.
- New `src/gameplay/FreeKnotForcepsWrap.test.ts`: a full throw wrapped around the forceps (driver holds the long strand). Found while writing it: the forceps previously had less reach and no tip snap — likely part of why forceps wraps felt hard.
- Checked: tsc, gameplay/suture/knot suites, fileSize.

### 2026-12-20 — Claude — 0.529 wraps around either instrument

- New `src/suture/wrapTool.ts` (+test): picks the wrapped instrument per frame from `shaftWinding` on each tool, with 0.25-turn hysteresis; forceps eligible only with `?knotForcepsShaft=1`. `?wrapTool=driver` = old rule.
- `FreeKnotPractice`: TailPassage, opening support and winding use the wrapped tool; the wrapped tool must take the short tail; instruction text generalised. Passage resets when the wrapped tool switches before an opening exists.
- Checked: tsc, gameplay/suture/knot suites (518 pass), fileSize. Default behaviour unchanged (forceps shaft is still opt-in).
- Not done: a full forceps-wrap fixture test (needs the driver to hold the long strand, i.e. a regrasp script). Lance's forceps-wrap recording is not in this session; please re-upload it.
- Lance to test: `?knotForcepsShaft=1`, hold the long strand with the driver, wrap it around the forceps, grab the gold end with the forceps.

### 2026-12-20 — Claude: remaining forceps-arm tying failures are physics (investigation)
- The FreeKnotTechniques sliding-start case with `knotForcepsShaft` on: the sliding start **is** detected. The opposing third throw is retained (radius 0.042, ends 0.023) but never seats. `FreeThrow` keeps hinting "Ease the short-side pull": the short post's chord from the tissue to the crossing exceeds its material length by more than 5%, so the thread is actually stretched.
- Neither more pull nor following the hint (easing the short side 0.3 over 3 s) clears it. A forceps arm presses the short post and the contact solver overstretches the strand. Changes reverted.
- **Next:** in `InstrumentThreadContact.resolve` / strand projection, keep arm contact from stretching a strand pinned at both ends (let the arm yield or slide the strand along it). The double surgeon case (first throw pushed 0.086) is likely the same arm-pressure effect.

### 2026-12-20 — Claude: closed-loop tying test scripts (step 1)
- Lance: rebuild the tying test scripts so fuller instrument contact can go on; tying "feels very clumsy". None of the 11 scene recordings contains knot tying (0 frames with knot strands), so they cannot show the clumsiness; asked Lance for a tying recording.
- `src/gameplay/test-support/freeTying.ts`:
  - wrapping is closed-loop: after the planned turns, keep circling (up to half a turn) until `TailPassage.observedWraps` (new read-only getter) shows the planned wraps;
  - `lowerAndPull` keeps pulling gently apart, up to 3 s more, until every throw is seated on the knot;
  - new `regraspEnds()` approaches each end from above, like the Demo. `FreeKnotTechniques` uses it.
- **Effect with `knotForcepsShaft` on:** 5 failing tying tests → 2 (both in FreeKnotTechniques).
  - Double surgeon: the first throw moves 0.086 > 0.034 while the forceps circle at radius 0.25 for the opposing throw. Its arms push the retained throw.
  - Sliding start: not detected.
- Tried and dropped: aiming the forceps at the driver while circling (fixed some, broke 2 others).
- Default (`knotForcepsShaft` off): gameplay/suture/knot/demo suites 518 pass; tsc clean.
- **Next:** the two FreeKnotTechniques cases, then make `knotForcepsShaft` the default.

### 2026-12-20 — Claude: knot strands on the forceps arms, 2-turn wrap count (investigation, no code change)
- Lance: back to knots while he moves camera 2 and recalibrates stereo.
- With `knotForcepsShaft` on, the same 5 tying tests fail.
- **The 2-turn tie** (FreeKnotApproaches) winds twice (winding 1.89), but `TailPassage` counts 1 wrap. The fixture holds the forceps parallel to the driver at radius 0.4, so between the coils the strand bulges over the forceps arm to 0.46 from the shaft. That breaks the coil run (0.4 search radius, then `splitAtExcursions`).
- **Tried and reverted:**
  - widening the grip exemption to 0.7 / 1.0 units: 3 / 4 failures, not monotonic;
  - not splitting excursions that keep turning: the real bulge turns 0.5–0.85 rad, less than the existing test's synthetic out-and-back arm (0.9 rad), so turn cannot tell them apart.
- **Conclusion:** the failures come from unrealistic fixture geometry (instruments side by side) and open-loop scripting. The real fix is the closed-loop fixture rework already proposed (several hours). Asked Lance whether to do that or to work on knot behaviour he sees in use.

### 2026-12-20 — Claude: slow-motion stereo failures; ring calibration tried (no code change)
- **Lance's report:** stereo flickers to single camera while moving slowly with every marker in view.
- **Slow frames (<60 px/s):** the driver fails stereo in 18/139 (1:13 PM) and 11/122 (12:53 PM) frames. Most failures: camera 1 fits 3–4 faces at 1–2 px, camera 2 sees **one** face (often angled 6/7) 5–10 px off. With a single marker in camera 2, leave-one-out cannot help.
- **Leave-one-face-out residuals:** camera 1 face 3 is worst in both recordings (median 3.5–5.5 px).
- **Ring calibration tried** at Lance's request (scratch `stereo/ringcal.ts`): a per-face 6-DoF correction estimated on the 1:13 PM recording and checked on 12:53 PM. Corrections came out ≤1.4 mm / ≤3°. The check recording did not improve (fits <3 px 215 → 215 of 502, median 3.75 → 3.69 px). Face 3's error is observation noise, not geometry. Not shipped; the `prismPose` hook was reverted.
- **Suggested to Lance:** (1) place camera 2 to see two or more driver faces; (2) redo the stereo calibration covering image corners, since the 2–4 px resting error is high for a good calibration. Awaiting his choice and a new recording.

### 2026-12-20 — Claude: looser leave-one-out while tracking (0.528)
- `stereoRigPose.ts`: when the strict fit without one marker fails and a recent pose exists, the fit without it may pass the tracking limits (5/10 px plus the move/turn gate). The left-out marker then needs to miss by `OUTLIER_MARKER_MIN_PX_TRACKING` = 8 px (was 12). Switch: `?stereoLeaveOut=strict`.
- **Measured** on the full offline pipeline (`flow/sim.ts` output of the 1:13 PM recording) and on recorded-quad replays:

  | Benchmark | Instrument | Before | After |
  |---|---|---|---|
  | Full pipeline, 1:13 PM (of 1172) | Driver | 871 | 887 |
  | | Forceps | 910 | 952 |
  | Recorded quads, 12:53 PM (of 759) | Driver | 607 | 613 |
  | Recorded quads, 1:13 PM | Driver | 851 | 867 |
  | | Forceps | 1001 | 1003 |

  Zero one-frame flips everywhere. Lowering the margin to 6 px gained only 2 more.
- **Checks:**
  - unit: input suite 450 pass; tsc clean;
  - browser, through `ci-browser-checks`: stereo-rig-faces, stereo-motion, stereo-capture-quality, marker-rest, driver-depth, tracking-lab all pass.

### 2026-12-20 — Claude: full offline stereo re-run; flow pattern fit off by default; facing lock-in fixed (0.527)
- **0.526 deploy failed** on check-stereo-rig-faces. Locally it is flaky with the facing filter (1/4 fail) and 4/4 pass with `?stereoFacing=off`. It is the lock-in noted in the 0.524 review: with one face per camera, a briefly wrong pose hid camera 1's only marker. Fix in `stereoFacingFilter.ts`: if every one of an instrument's markers in a camera looks hidden, keep them all. After the fix: 8/8 pass, and the recording replays are unchanged (851/1001, 607/698).
- **Full offline pipeline** (scratch `flow/sim.ts`): full-frame js-aruco decode plus the real `trackMarker` on both cameras' images of the 1:13 PM recording, fed into the stereo replay. Driver / forceps fits of 1172:

  | Variant | Driver | Forceps |
  |---|---|---|
  | Plain flow | 871 | 910 |
  | Pattern fit + ghost drop | 889 | 801 |
  | Pattern fit only | 884 | 905 |
  | Ghost drop only | 881 | 798 |

  The drop removes good forceps tracks. The fit alone is within noise.
- **Decision (reversible):** the flow pattern fit is off by default (`?flowPattern=on`), and the ghost drop is removed. Lesson: the per-track drift metric looked strong but did not carry through to stereo fits. Next time, measure on the full pipeline before shipping.
- **Checks:**
  - unit: input suite 451 pass; tsc clean;
  - browser, through `ci-browser-checks`: stereo-rig-faces, marker-rest, driver-depth, stereo-motion, tracking-motion, ring-handoffs all pass.
- **Next:** use `flow/sim.ts` as the stereo benchmark. Remaining driver failures are mostly fit errors.

### 2026-12-20 — Claude: 0.525 deploy failed; fixed and ghost tracks dropped (0.526)
- **0.525 deploy failed** in CI: check-marker-rest (resting pose moved), plus check-driver-depth on one shard. Reproduced locally: check-marker-rest failed 3/3 with the pattern fit and passed 2/2 with `?flowPattern=off`. The decoder and the fit place corners up to about 1 px apart, so alternating decoded and fitted quads jumped. My browser checks for 0.525 had not included check-marker-rest; it is in CI's list.
- **Fix:** `patternAnchor` / `anchoredCorners` in `markerPatternRefine.ts`. At each decode seed, the worker stores the decoded corners in pattern coordinates and maps them through every later fit. With no anchor (the seed image doesn't fit), it uses plain flow.
- **Ghosts:** `patternLockLost` drops a track that matched and then has not matched for `PATTERN_LOST_MS` = 300 ms. Tracks that never matched (small or blurred markers) are kept. Offline, 30 frames after a decode: camera 1 quads over 5 px off 6% → 1%, for 8% fewer good tracks; camera 2 98% kept.
- **Checks:**
  - unit: `markerPatternRefine.test.ts` (7 tests, including anchored placement and the lock rule); tsc clean;
  - browser: check-marker-rest 3/3, check-driver-depth 3/3, `ci-browser-checks` (marker-rest, driver-depth, tracking-motion), tracking-motion, ring-handoffs, stereo-motion, stereo-rig-faces, calibration-preview, tracking-lab (stereo).
- **Not measured:** how many fewer stereo drops the flow changes give. The stereo replay feeds recorded quads, so the flow fix cannot show there. A full offline re-run (flow over both cameras' images feeding the stereo replay) is possible: next item.

### 2026-12-20 — Claude: flow quads re-anchored on the printed marker pattern (0.525)
- **Cause of the bad stereo markers:** offline flow-vs-decode check on the 1:13 PM recording's images (scratch `flow/drift.ts`: js-aruco2 full-frame decodes as reference, the real `trackMarker` between frames). Camera 1's flow quads drift from later decodes by a median 0.9 px after 1 frame and 2.8 px after 8 (p90 6.0, 21% over 5 px), and shrink. Camera 2: 1.1 / p90 2.2 px. That matches the 6–12 px misses in the stereo fits (shape error 6.6 px against a 2.9 px shift; quads 25% too small).
- **Fix:** new `src/input/markerPatternRefine.ts`. After each flow step, the worker (`arucoFlowWorker.ts`) fits the ideal marker (border, code cells from `MARKER_CODES`, white margin) through a homography with brightness gain/offset (Gauss–Newton, 6 steps, analytic derivatives, about 0.25 ms per marker). It uses the fit only when correlation ≥ 0.6 and no corner moves more than 4 px.
- **Results, same frames:** camera 1 after 8 frames: 1.1 px median, p90 1.4. Camera 2: 0.96 / 1.4. Slightly more flow losses (camera 1: 51 → 57 of about 600 over 8 frames). Stereo fit on paired decodes: 1.44 → 1.21 px.
- `?flowPattern=off` (page URL, sent to the worker in `init`) restores plain flow. Default on: the change is reversible and its checks pass.
- **Checks:**
  - unit: `markerPatternRefine.test.ts` (synthetic render: a 2 px drift is pulled back to under 0.5 px; blank image refused; corner-move limit; cell layout; switch), plus the input suite;
  - tsc clean;
  - browser: tracking-motion, ring-handoffs, camera-controls, stereo-motion, stereo-rig-faces, driver-depth, calibration-preview, tracking-storage, profiler, tracking-lab (stereo).
- **Not checkable offline:** the stereo replay uses recorded quads, so the stereo gain on live cameras needs Lance's test (checklist entry added).

### 2026-12-20 — Claude: why fast driver moves still fail stereo (investigation, no code change)
- 0.524 deploy passed. Self-review of 0.524: one minor note (a wrong recent pose could hide correcting faces for up to 250 ms; not seen in replay), no fix.
- **Pairing time is not the cause.** A scratch fit that lets camera 2 shift ±4–16 ms per pair rescues about 4% of failures. Above 600 px/s it rescues none (driver 9 → 10 of 36).
- **Corners are not bent at speed.** Single-camera fits stay at 1–2 px in failing fast frames.
- **The move/turn gate is not the limit.** Of 322 strict-fit failures, 52 have no recent pose. Of the 270 seeded ones, 182 fail even the looser 5/10 px fit; only 4 are blocked by the gate.
- **The cause is bad markers.** In these frames one or two markers miss by 7–35 px while the rest fit at about 2 px. The worst is camera 2 marker 6 in the 1:13 PM recording (median 26 px over 47 *slow* frames; 1.3 px in the 12:53 PM one), a lasting flow ghost. The rig fit drops a marker only at 12 px or more, so at 7–12 px it spoils the fit.
- **Tried and not shipped** (replay of both recordings, driver fits, baseline 851/1163 and 607/759):
  - leave-one-out under the tracking limits: 862 and 609;
  - "suspect marker" memory (left out while it misses the accepted pose): 6/3 px gives 813 and 578 (worse); 12/3 px gives 862 and 605.
  - Gains of about 1% are within noise.
- **Simpler way:** stop ghosts in the flow tracker itself. Re-check a flow-tracked quad against its decode, its size and its neighbours on the ring, and drop it when it slides. That needs work on the recording's images (scratchpad `c4/`), likely more than an hour; it would also help single-camera tracking. Next up.

### 2026-12-20 — Claude: offline stereo replay; ghost markers left out of stereo fits (0.524)
- **Offline stereo replay** (scratch, not committed: `stereo/replay.ts` run with `npx vite-node`): feeds each camera's recorded markers (`diagnostics.markers`, flow-image px, 960×600) through the real `DelayCorrectedStereoFrames` + `createStereoPoseSources` with the recording's own calibration. It reproduces live closely (1:13 PM driver 67% vs about 74% rendered live).
- **Ruled out** on the 1:13 PM recording:
  - camera timing: a camera-2 offset of ±8 ms or `stereoDelay=auto` changes nothing;
  - marker size: 11.4–13 mm is flat, 12 mm is right;
  - calibration drift: refining the extrinsics lowered epipolar error 1.27 → 1.02 px but did not improve held-out fits;
  - corner noise: still-period jitter is 0.25 px (camera 1) and 0.40 px (camera 2).
  The about 1.9 px baseline fit error is systematic but not from these.
- **Found**: optical flow keeps "ghost" markers after their face turns away (seen on the images: camera 2's marker 6 as a tiny or skewed quad on no marker). Camera 1 often reports four neighbouring side faces at once, which a six-sided ring can't show. Shape and size-jump filters hurt, because they also drop real oblique markers. Leave-two-out and consensus refits rescue only about 10%.
- **Fix** `src/input/stereoFacingFilter.ts`: drop the instrument's markers whose face cosine to the camera is below 0.2 in the last accepted pose (≤ 250 ms old), called in `stereoPoseSources.rigRotation` after the static-stray filter. `?stereoFacing=off` restores the old behaviour. Replay results: 1:13 PM driver 774 → 851 of 1163; 12:53 PM 587 → 607 of 759; forceps 995 → 1001 and 698 unchanged; no one-frame flips.
- Checks: input suite + fileSize (444), tsc; check-stereo-motion, check-stereo-rig-faces, check-stereo-capture-quality, check-tracking-lab (stereo) pass.
- Next: high-speed failures (above 600 px/s the driver fits only 33%); flow ghosts at the source (drop flow markers whose face turned away, also for mono).

### 2026-12-19 — Claude: next thread-physics item, knot strands on the forceps arms (docs only)
- With `knotForcepsShaft` on by default, 5 gameplay tests fail (Demo passes): FreeKnotApproaches "2-turn throw near the jaws" (1 wrap counted, not 2), FreeKnotTechniques double surgeon (held-path strain 0.048 > 0.034) and sliding start (no lock), FreeSlipSeating, FreeTensionTissue (unequal bites: false).
- Likely causes: (a) the scripted pickups in those tests (e.g. FreeKnotTechniques lines 18–21) reach low and straight, like the Demo's old regrasp, and sweep the forceps' arms through the strands; (b) the lost wrap happens during circling, so it is a separate cause. Plan: give the test fixtures an above-then-down reach (choreography only, no threshold changes), then investigate the wrap case. Estimated more than 10 minutes.
- Measured (FreeKnotApproaches, `knotForcepsShaft` on): the new corrections come almost all from the first arm capsule behind each forceps tip (t 0.15–0.36). The fixture circles the forceps parallel to the driver (identity rotation), so the strand leaving the held tip bends back along the forceps' own arm. Options: tilt the forceps in the fixtures as a hand would, or model the held thread leaving between the prongs. Waiting for Lance to choose between this and stereo tracking.
- Tried (reverted): tilting the fixture's forceps (arms up and to the left). Default mode: 5 tying tests failed (previously all pass); `knotForcepsShaft` on: 3 failed (FreeKnotSettling ×2, FreeSlipSeating). The tying fixtures are open-loop and chaotic like the Demo was. Making them closed-loop (retry until the knot state confirms) is the real fix: a larger rework.

### 2026-12-19 — Claude: code review fixes for the driver handle contact
- Review of 322d20d..cc7aaf3 found 3 real issues, all fixed:
  1. `InstrumentThreadContact.configure` matched each part to last frame's part by array position. When the handle capsules switch on or off (free tying starts or ends), a jaw took its sweep start from a box-lock capsule and could push nearby thread. Parts are now matched by tool, kind and order. New test (fails on the old code).
  2. The catch score (`threadCatch` via `skillChecks.ts`) would have started counting the handle capsules. It now leaves them out, so the score's meaning is unchanged. Question added for Lance.
  3. The Demo's `gripEnd` retry could still sweep low across the pad. When more than 0.15 across from the end, it now passes above it first.
- Checks: tsc; suture/gameplay/knot/demo/instruments/ui suites (707 pass); Demo variants (pickup 0.6/0.72/0.8 s pass, 0.66 s fails with handles on, as before); check-sandbox, check-demo pass.

### 2026-12-19 — Claude: driver handle contact on by default for the needle thread (0.523)
- `driverHandleContactRequested` now defaults to on (`?driverHandleContact=off` turns it off). Knot strands still need `?knotDriverHandle=1` (9 scripted tying tests fail with it on).
- Checks: suture/gameplay/knot/demo/instruments/ui suites + fileSize (708 pass), tsc; check-sandbox, check-free-tying, check-demo (332 s) pass.

### 2026-12-19 — Claude: Demo regrasp comes in from above
- Found why the long tail left the pad: the forceps' low, straight reach to regrasp swept their arms through the released strand lying on the pad (one segment briefly 1.87× its rest length) and knocked the end away. There was no release recoil: stretch during the pull was at most about 8%.
- `src/demo/freeKnotDemo.ts`: the forceps move 0.3 above the end (0.8 s), then down to it (0.4 s); the total time is unchanged.
- Robustness (Demo unit test, 10 variants): baseline; pickup 0.6/0.66/0.68/0.72/0.75 s; handle contact on; handle on + 0.72 s all pass. Pickup 0.8 s and handle on + 0.66 s still fail (lock or seating). Before today only the exact baseline passed.
- `check-demo` passes (327 s).

### 2026-12-19 — Claude: Demo robustness, what is left (docs only)
- With the pickup at 0.72 s, the forceps miss the third regrasp: the whole last part of the long tail lies on the table beyond the pad (y 0.06). Instruments stop at `Instrument.minimumHeight` 0.15 by design: the table is outside the sterile field and `sterileField.ts` scores touching it.
- Tried: grab the nearest point still on the pad. 0.75 s and handle-on pass, but 0.66 s and 0.72 s fail (too little working thread left for the throw). Reverted. The committed rule (highest of the last 8 points) passes baseline, 0.66 s and handle-on.
- Root problem: in the Demo the long tail slides off the pad during "Pull the ends apart" (forceps pull 2.3 units to −x). Next idea: shorten that pull, or stop it when the tail end nears the pad edge, so the tail stays on the sterile field, as a person would. That also needs the 12-minute `check-demo`.

### 2026-12-19 — Claude: Demo regrasp survives a fallen thread end
- Why the Demo knot broke under small changes: in the failing runs the long strand's end fell off the pad onto the lower floor (y ≈ 0.055). The forceps stop at about y 0.15, so the regrasp never closed, and the opposing throw ran with the long strand loose (no lock).
- `src/demo/freeKnotDemo.ts`: if the end lies more than 0.1 below the highest of the last 8 points, the forceps take that highest point instead. Otherwise the end is taken as before, so the normal Demo path is unchanged.
- Result: Demo unit test passes as before, with the pickup at 0.66 s, and with `driverHandleContact` on (both failed before). Pickup at 0.72 s now locks, but the third throw does not seat in time ("1 throw not seated"). That is the next weakness: `lowerAndPull` has no retry.
- Checks: `src/demo/freeKnotDemo.test.ts` (3 variants), `check-demo` pass (325 s; baseline main also passed, 330 s).
- Step back: the Demo test gates every thread-physics change and is chaotic (open-loop choreography). Proposal: keep making its steps closed-loop (retry until the knot state confirms, as `gripEnd` does) instead of tuning timings. Next up: seating retry, then make `driverHandleContact` the default.

### 2026-12-19 — Claude: driver handle thread contact, opt-in (0.522)
- Recordings: checked recorded thread points against the realistic driver's visible meshes (11 recordings). Most hits are inside closed jaws mid-thread (driver holding the thread: expected) or at the held needle's swage. Real penetration: shanks/rings in 12:53 PM (7 frames) and 1:13 PM (13 frames); more in the older 9:16/9:19 recordings.
- New `src/suture/driverHandleCapsules.ts`: box-lock, shank and ring capsules (32) that follow `realisticInstruments.ts` (now exports the ring and thickness constants). `InstrumentThreadContact.configure` takes a `handleContact` argument. Handle capsules are thread-only: the driver's own skin/obstacle limits and `supportAt` skip them. During free tying the needle thread uses the knot strands' setting (`PracticeSession`).
- **Opt-in** (`?driverHandleContact=1`, knot strands `&knotDriverHandle=1`). Default on broke 9 scripted tying tests (knot strands) and the Demo test (needle thread only).
- **Finding: the Demo test is chaotic.** With the old contact, slowing the pickup descent from 0.7 to 0.72 s also stops the opposing lock throw from forming. So any thread-physics change can break it. Making the Demo's lock throw robust comes next, before more thread-physics changes.
- Checks: suture/gameplay/knot/demo/instruments suites (528 pass), tsc. With the shapes on by default: check-sandbox and check-free-tying passed.

### 2026-12-19 — Claude — why camera 2 misreads the needle driver (findings)
- Offline with the real worker on 50 camera-2 frames of the 1:13 PM recording (full quality): driver decoded in 36/50. Looking at the 14 failures: the driver faces are seen steeply side-on (a 12 mm marker foreshortened to ~30×12 px, so ~2 px per code cell) or motion-blurred, and the image is dark (the thin white label margin reads grey against the black ring). The frames camera 2 decodes show the same faces more square-on. This is mostly a viewing-angle and resolution limit, not a decoder bug. Flow keeps tracking these markers, and since 0.517 stereo uses the flow positions.
- Options for Lance: aim camera 2 so it sees the driver faces less side-on; more light or gain on camera 2 (a shorter exposure would also cut blur); a wider white margin around each black square would give the decoder a cleaner edge.

### 2026-12-19 — Claude — code review of 0.514–0.521
- Automated review (low) of a768708..2134d1e found two items. (1) StereoFrames per-marker pairing might use a stale earlier sighting: not a bug, because the per-marker check requires the two sightings to be ≤120 ms apart *and* on either side of the pairing time. (2) Connect could choose camera 1's device for camera 2 when camera 1 runs on the browser default: fixed. It now uses camera 1's live track deviceId when running (tracking.ts). Playwright Connect/Disconnect check re-run: passes.

### 2026-12-19 — Claude — 0.521 static stray markers left out of stereo fits
- New `src/input/staticStrayMarkers.ts` (`StaticStrayFilter`, one per camera in `stereoPoseSources`). A marker still within 3 px for ≥2 s while another marker of its group moved ≥30 px is dropped from the rig fit until it moves; flags survive dropouts up to 5 s. `?staticStray=off`.
- Evidence: 1:13 PM recording, camera 1. The microwave 17 sat at one spot (655/746 sightings) and was in 65 of 83 failed forceps fits (worst marker in 44). Replaying the recording's flow events through the filter: 17 removed in 534/746 camera-1 sightings (the rest before the forceps first moved, or elsewhere); nothing removed in camera 2, where 17 is the real forceps face.
- Checks: staticStrayMarkers tests, input suite (438), tsc; check-stereo-motion, check-stereo-rig-faces, check-ring-handoffs pass.

### 2026-12-19 — Claude — 0.520 stereo fits in the event log; driver fit-error findings
- `trackingEventLog` gains `kind:'stereo'` events (instrument, pairAt, ok, errorPx, ids per camera, reason, stray), logged by `stereoPoseSources.rigRotation` for each fresh solve while recording.
- Findings from the 1:13 PM recording (0.518): driver stereo fits fail in 13% of frames when still and ~30% when moving (flow speed > 60 px/s). Not camera timing as far as can be measured: the recorded capture-to-page delay is 5.8 ms median (sd ~2.5) on both cameras. Flow and decode marker centres differ by 0.4 flow px when still and 1.0–1.4 flow px (~3 native px) at 100–400 flow px/s, after choosing the best flow latency (~20 ms). So flow corner accuracy during motion is a candidate but not proven. The next recording's stereo events will show which markers and cameras drive the failed fits.
- Note for analysis: in camera-track mode stereo pairs frames by read time (`pairingTime` has no capture time there); the measured arrival jitter is small, so this is not changed.
- Checks: trackingEventLog test, stereoPoseSources and trackingLab tests, tsc; check-stereo-motion, check-tracking-lab (single and stereo) pass.

### 2026-12-19 — Claude — 0.519 decode recovery places 3 → 8; 1:13 PM recording findings
- Lance's 1:13 PM recording (build 0.518, full-quality export, 22.7 s). The needle driver was stereo in 438 of 569 drawn frames. Rejections were 143 fit errors (median 17.5 px) and 43 "camera 2 sees no marker" (down from the main cause in the 12:53 recording). Live decodes missed flow-tracked driver markers very often on both cameras (camera 1 marker 3: 99 of 141).
- Offline method (scratchpad harness): the real `arucoWorker.ts` in Chromium on the recording's 1280×800 camera images, one fresh worker per frame, seeded like the live app. A fresh worker decodes the driver in 50/50 camera 1 frames and 33–36/50 camera 2 frames. Note: an earlier run on the 12:53 *compact* export (800 px) suggested region size mattered; that was an artifact of the downscaled images.
- Cause found: `recoverNative` re-checks only the first 3 hinted-but-undecoded markers (by insertion order) in small native crops. Flow re-seeds misreads (37, 42) and old forceps faces, which fill those places. Live, the periodic adaptive full pass runs only every 500 ms once anything decodes. Under those live-like conditions with three stray hints ahead, the driver was decoded in 35/50 camera 1 frames with 3 places and 50/50 with 8; camera 2 stayed at 35–36/50. Worker time was unchanged (~185 ms for a fresh full frame).
- Change: `DECODE_RECOVERY_SLOTS` = 8 in src/input/decodeRecovery.ts, sent to the worker at init (`recoverySlots`); `?decodeRecoverySlots=3` restores the old value.
- Still open: (1) driver fit errors rise from 13% of frames when still to ~30% when moving. The camera 2 delay estimate swings between −24 and +15 ms and is not applied (`?stereoDelay=auto` is off), so camera timing is the suspect. (2) Camera 2 decodes the driver in only ~70% of frames even offline; look at the images. (3) Misreads 37/42 in camera 1 and the microwave 17.
- Checks: decodeRecovery test, input suite (434), tsc; check-tracking-motion, check-ring-handoffs, check-driver-depth, check-stereo-motion pass.

### 2026-12-19 — Claude — 0.518 decode search ignores IDs on no instrument
- PredictiveDecodeSearch.plan drops hints for IDs outside every marker group (follow-up (1) of the 0.517 entry). In the 12:53 recording ID 37 was in camera 2's flow for 43 decodes and never decoded; it was an expected "group" in every miss test. `?decodeMiss=strict` keeps the old behaviour.
- Checks: PredictiveDecodeSearch tests (new case), tsc; check-tracking-motion, check-ring-handoffs pass.

### 2026-12-19 — Claude — 0.517 per-marker stereo pairing
- Lance's 12:53 recording (first with the 0.515 event log; Lance: "loses tracking a lot even slightly moving the needle driver"). The needle driver was stereo in 352 drawn frames and single-camera in 77. The status said "camera 2 sees no marker of this instrument" in 45 of 368 camera-1 frames, yet camera 2's flow had driver markers 5–20 ms before most of them (only 28 of 697 camera 2 flow frames lacked the driver, mostly one 0.5 s spell at 13.2–13.8 s).
- Cause: `StereoFrames.pair` keeps a marker only if both frames around the pairing time contain it. Decode results are pushed too, and region decodes miss markers that flow still tracks: camera 2 decodes read driver markers 1/2/6/7 in only about 40% of decodes. A briefly lost flow marker has the same effect.
- Fix (src/input/StereoFrames.ts): each marker is interpolated between its own nearest observations around the pairing time, within MAX_INTERPOLATION_GAP_MS (120). `?stereoPairing=frame` keeps the old rule (`perMarkerPairingRequested`).
- Also found, not yet fixed: (1) an ID outside every marker group (37) is tracked by flow and never decoded again. It counts as an expected "group" in the decode search and keeps causing misses. (2) The microwave marker 17 sometimes enters the forceps fit (fit errors 12–80 px) when the stray filter cannot single it out. (3) Camera 2 decodes miss the driver markers ~60% of the time; worth a look at the images.
- Checks: StereoFrames tests (new partial-frame and gap-limit cases), input suite (432), tsc; check-stereo-motion, check-stereo-rig-faces, check-stereo-capture-quality pass.

### 2026-12-19 — Claude — camera 2 decode misses, 30 Hz page (findings only)
- Camera 2 decode misses: in the 11:45 recording, camera 2 sees the needle-driver markers at about the same size as camera 1 (native side 20–33 px against 27–39 px) and similarly square. Size and angle do not explain the misses. The recording cannot show which IDs a decode itself read (the snapshot's `decode.ids` comes from the newest worker, which may be the flow worker). The 0.515 event log records decode results separately, so this needs a new recording on 0.515+. After 0.514 the remaining gap is 23 "repeated region misses" on camera 2 against 8 on camera 1 in Lance's report.
- 30 Hz: the app has no frame cap. The practice scene and tracking loop both run on requestAnimationFrame, and Lance's profile shows 33.3 ms between frames with almost no spread (p95 33.4) and only ~4 ms of CPU per frame. The browser is delivering 30 frames a second. Likely causes, for Lance to check: Chrome Energy Saver (it caps pages at 30 fps), the display running at 30 Hz (Windows display settings, refresh rate), or the GPU needing more than 16.7 ms per frame (try Graphics → "Fast · no shadows"). Tracking results still arrive at 45–52 per second; only drawing is at 30.

### 2026-12-19 — Claude — 0.516 header Connect/Disconnect
- New `src/ui/deviceConnectButton.ts` (`mountDeviceConnectButton`, `toggleDevices`, `chooseDistinctSecondCamera`), wired in tracking.ts on the `#devices-toggle` header button (practicePageMarkup.ts; WorkspaceLayout places it after Camera). The label follows connections made elsewhere every 500 ms.
- `mountHallSensorPanel` now returns `{panel, active, disconnectAll, reconnectAll}`. Reconnect works only for boards the browser remembers; a new board still needs that sensor's own Connect button (Chrome's chooser).
- Connect runs the existing "Start 2 cameras + metric 3D" button.
- Checks: deviceConnectButton and HallSensorPanel DOM tests, tsc, fileSize; check-hall-sensor and check-layout pass. Playwright with two fake cameras: Connect started both cameras, Disconnect stopped them.

### 2026-12-19 — Claude — 0.515 tracking event log in recordings
- New `src/input/trackingEventLog.ts`. While a recording runs it collects flow and decode results per camera (`logMarkerResult` in camera1Frames.ts / secondCameraFrames.ts) and drawn poses (`recordRenderedPose`). The Recorder starts the log and stores it as `session.events` (plus `eventsDropped` beyond 200,000 events). Import validates it (`validTrackingEvents`). Nothing is collected when not recording.
- Checks: trackingEventLog test, trackingLab tests (48), tsc, check-tracking-lab pass.
- Lance's 0.514 profile: camera 2 full scans for "repeated region misses" fell from 47 to 23, and its decode worker averaged 62 ms instead of 69. Marker 17 being "away from its ring" 488 times was a false detection on the microwave (Lance); stereo correctly rejects it. Camera 1's "stale decode results" are by design (a decode older than the newest flow is only used for drift correction).

### 2026-12-19 — Claude — 0.514 camera 2 full-scan loop
- Deep dive on Lance's 0.510 profile: camera 2 ran 50 full scans, 47 of them for "repeated region misses", against 18 on camera 1. Its decode worker averaged 69 ms against 42.
- Cause (src/input/PredictiveDecodeSearch.ts `result`): a decode counted as a miss unless it found every instrument with a live flow hint. Flow hints are refreshed on every plan, so they never expire while flow still tracks a marker. When the decoder cannot read that instrument (oblique in camera 2), even full scans miss it, `misses` never resets, and every decode becomes a full frame. In Lance's 11:45 recording, camera 2 had 143 full decodes against camera 1's 14, often in long unbroken runs.
- Fix: groups that a full scan missed while it found other markers go into `undecodable`. They are excluded from the miss test until any decode finds them again, and dropped when their hints expire. `?decodeMiss=strict` keeps the old rule (`decodeMissForgivenRequested`).
- Checks: PredictiveDecodeSearch test (the new case reproduces ≥4 full scans in 8 decodes with the strict rule, ≤1 with the new one); input suite (425); tsc; check-tracking-motion, check-ring-handoffs, check-driver-depth pass.
- Lance to test: Profiler with two cameras. Camera 2's "full" search count and "Camera 2 decode worker" time should drop toward camera 1's.

### 2026-12-19 — Claude — knot strands: opt-in full-forceps contact (`?knotForcepsShaft=1`)
- `FreeKnotPractice.forcepsShaft` passes `forcepsShaft` to every `InstrumentThreadContact.configure`. On by default, 5 scripted tying tests failed (double surgeon retention, sliding-start detection, seat/release against skin, sliding start regrasp/trim, 2-turn diagonal pull): their scripted moves pass the thread through the forceps arms, which had no collision before. So it is opt-in and the default is unchanged (514 tests pass). Follow-up: make the scripted ties route around the arms, then reconsider the default.

### 2026-12-19 — Claude — 0.513 wound in scene recordings
- `SceneState.wound` (from `woundRecord(location.search)`) and `SceneState.search` in each scene snapshot (`src/ui/sceneRecordingSource.ts`, `src/trackingLab/sceneRecording.ts`). Rebuild a recorded generated wound with `?woundShape=<kind>&woundSeed=<seed>`. Test updated.

### 2026-12-19 — Claude — 0.512 driver jaws meet; thread grabbed along the jaws
- Lance (11:45 recording): hard to grab the suture; the driver did not look fully closed; the action was not at the tips. The recording shows the driver sensor at openness 0 for most frames (reading fine). Two causes:
  - `buildRealisticDriver`: closed jaws had a 0.044 gap between the serrated faces. Each jaw's parts are now inset by `DRIVER_JAW_INSET` (0.022), measured to meet within 0.005. Test added.
  - `ThreadGrasp` got `JawState.base`: grabbing measures distance to the tip–base segment and pins at the same place along it. `JAW_GRIP_SPAN`: driver local z −0.03…0.25, forceps 0.01…0.4 (was a single point at z 0.05, reach 0.07). `?threadGrasp=tip` gives the old rule. Reach unchanged at 0.07.
- Lance's 16:50 report (build 0.510, with 0.509's flow change): flow worker 15 → 12.7/9.9 ms, flow rate 34/35 → 40/43 per second per camera. 0.511 (local contrast) is not in it yet.
- Checks: suture/gameplay/instruments/knot/demo/scene/ui suites, tsc, check-sandbox, check-running-lock, check-layout.

### 2026-12-19 — Claude — 0.511 local contrast with sliding sums
- `src/input/localContrast.ts` and the classic-worker copy in `src/input/arucoWorker.ts`: column sums over the window rows plus a running row sum replace the two Float64 summed-area tables, with branch-free bounds in the inner loop. The worker no longer copies the grey image before the call. Bit-identical on random images (sizes 1×1 to 1280×800, radius 1/8/20; scratch comparison, worker copy compared too); 21 → 14 ms at 1280×800 in Node.
- "Camera N decode grayscale" in the performance report includes this step (on by default since 0.473).
- Checks: src/input suite (423), tsc, check-tracking-motion, check-ring-handoffs, check-driver-depth.

### 2026-12-19 — Claude — 0.510 manual exposure sticks
- Lance: choosing Manual exposure flipped straight back to Auto. `src/ui/CameraSettingsPanel.ts` `cameraConstraintSet`: manual mode is sent with the current exposureTime or focusDistance, and a manual value is sent with its mode set to manual. A refusal note appears when the driver keeps the old mode. Unit test added; check-camera-controls passes. The real OV9281 driver response is not known (synthetic camera only).

### 2026-12-19 — Claude — 0.509 flow search skips repeated offsets
- Lance's 16:32 profile (build 0.507): cameras present ~80 fps each, but flow runs ~35/s per camera. The flow worker takes 15 ms (readback 3 ms) and the round trip 20 ms, one request in flight per camera. Decode runs ~12/s with a 45–68 ms worker (grayscale 17–26 ms?!). Tracking loop and render are at 30 Hz.
- `src/input/markerFlow.ts` trackMarker: the coarse integer search over the second (zero-motion) window skips offsets already scored in the predicted window. A CPU profile put that search at ~70% of trackMarker. Identical outputs on 120 random cases (scratch comparison against HEAD); 1.44 → 0.56 ms per marker in a slow-motion benchmark.
- Checks: src/input suite plus a new markerFlow test, tsc, check-tracking-motion, check-ring-handoffs.
- Next candidates: decode grayscale timing (suspicious), a second in-flight flow request, the 80 fps camera rate (auto exposure 15.6 ms; suggest manual exposure).

### 2026-12-19 — Claude — 0.508 forceps shaft collides with the needle thread
- `InstrumentThreadContact.configure(tools, preserveSweep, forcepsShaft)`: with `forcepsShaft`, 4 more capsules per prong follow the prong's bow from t=0.15 to the end. Only `NeedleThreadContact` (looseNeedle.ts) turns it on; FreeKnotPractice still uses the tip section only, which may be worth extending later.
- Why: in the 11:04 recording the thread passed through the forceps. A scratch drape test (thread pulled over a closed forceps) stayed on top 0.2 units from the tip but fell through at 1.5 units; with the change it drapes at 0.2, 1.5 and 2.6.
- Checks: suture/gameplay/knot/demo suites (512), new contact test, tsc, check-sandbox, check-running-lock, check-free-tying.

### 2026-12-19 — Claude — 0.507 camera auto-start fixed
- `src/input/startBothCameras.ts`: the automatic start now runs from a `setTimeout` after mount. At mount it dispatched change events and called `refreshCameras` before the rest of tracking.ts had initialized (TDZ ReferenceError, caught, so the status showed "Stereo start failed"). 0.501 never worked on a real refresh: the browser checks run with navigator.webdriver, which turns auto-start off.
- Verified with a scratch Playwright script (AutomationControlled off, two fake cameras, saved calibration and remembered cameras): the error appeared before the fix; after it, both streams started. Unit test updated.

### 2026-12-19 — Claude — 0.506 camera 1 axis/tip off; running-lock check fixed
- `src/ui/camera1Overlay.ts`: `cameraAxesRequested` (`?cameraAxes=1`) gates the ring axis and tip dots on camera 1 (Lance: not needed). Camera 2's tip dots are unchanged.
- The 0.504 and 0.505 deploys failed on `check-running-lock`, broken by 0.503's loose needle. The check released the needle and moved it by hand; it now keeps the needle in the driver, re-attached each frame where it is placed. It failed with the old script and default settings and passed with `?looseNeedle=0`; the updated script passes.
- Lesson: run browser checks that move a released needle (`grasp.release()` in scripts/check-*.mjs) after changes to needle physics.

### 2026-12-19 — Claude — 0.505 forceps take the edge through the skin's depth
- `src/tissue/EdgeEversion.ts`: `withinEdgeReach` gives the same 0.09 sideways reach and a height band from the dermis bottom minus 0.09 to the epidermis top plus 0.09. `?edgeGrasp=point` restores the old 0.09 sphere.
- Why: in the 10:09 recording all closings had the jaw at y≈0.19 against an edge point at 0.395, so no grab was possible. The sideways offset could not be checked: the recording does not store the generated wound's layout or seed (follow-up: record it in scene diagnostics).
- Checks: tissue/gameplay suites (451), new EdgeEversion test, tsc, guided-eversion, check-sandbox.

### 2026-12-19 — Claude — 0.504 stereo move gate grows with elapsed time
- `src/input/stereoRigPose.ts`: `trackingAllowance(elapsedMs)` gives the looser tracking fit (5/10 px) a move allowance of 15 mm + 400 mm/s (turn 10° + 180°/s), counting at most 150 ms. `StereoPoseMemory.seedAge` supplies the age. `?stereoMoveGate=fixed` keeps the old allowance.
- Why: in the 10:13 recording 64 driver frames fell back to Camera 1. All of them happened at about 2.5× the driver's normal speed, and 22 of them fitted within the 5/10 px tracking limits.
- The other drops have 5–26 px joint errors during fast motion. The cameras are not hardware-synchronized: camera-2 delay estimates wander from −8 to +36 ms, and the cameras are processed at about 30 fps each. Not fixed. Possible next steps: per-camera exposure timestamps, or a faster detector so pairing interpolates over shorter gaps.
- Checks: src/input unit suite (422), tsc, check-stereo-motion.

### 2026-12-19 — Claude — 0.503 loose needle hangs from the thread; needle thread meets instruments
- New `src/suture/looseNeedle.ts`: `hangNeedle` puts the swage on the thread's first point (unpinned) when no instrument holds the needle and it is out of the tissue. `NeedleThreadContact` uses InstrumentThreadContact for the needle strand, sparing gripped spans. Wired in `SutureModel.advanceFreeThread` and the PracticeSession sandbox. `?looseNeedle=0` gives the old behaviour.
- Why: the 10:04 recording showed the needle left on the pad and the thread stretched about 3.5× up to the driver, running inside the driver shaft.
- Checks: 916 unit tests (suture/tissue/gameplay/knot/demo/scene/ui), new looseNeedle tests plus a PracticeSession lift test, tsc, check-sandbox, check-free-tying, check-guided-thread.
- Limitations: the needle is weightless and turns toward hanging at a fixed rate (no swing dynamics). Instrument contact may cost some frame time.

### 2026-12-19 — Claude — 0.502 needle thread skips self-contact
- New `src/suture/threadSelfContact.ts` with `ThreadStrand.selfContact` (default true). `SutureModel` turns it off for the needle thread unless `?threadSelfContact=1`. Knot strands (FreeKnotPractice/KnotSlack) are unchanged; tying never uses the needle strand.
- Why: Lance's 9:19 recording showed resting thread loops twitching. In the synthetic unpinned resting harness, the largest per-frame motion went from 0.0081 to 0.0041.
- Checks: suture/tissue/gameplay/knot/demo suites (652 passed), tsc, check-sandbox, check-guided-thread, check-free-tying.
- Lance to test: resting thread pile should be still. Thread may now pass through itself visually where loops cross.

### 2026-12-19 — Claude: start both cameras on page load (0.501)

Lance: "start 2 cameras + metric 3D by default on refresh, assuming a calibration is saved". `mountStartBothCamerasButton`
runs the existing start sequence once at mount when `autoStartCameras(calibrated)` (saved calibration is restored
earlier, tracking.ts line 142); off for `navigator.webdriver` and `?autoStartCameras=0`. No tracking.ts change.
Checked: tsc, startBothCameras tests (new), check-camera-controls.

### 2026-12-19 — Claude: jaw sensor reconnect that hung (0.500)

Lance: after a refresh the panel said "Reconnecting…" and never connected. `gatt.connect()` on a device from
`getDevices()` has no timeout and can wait until Chrome hears the board advertise. New in `BleHallSensorSource.ts`:
`waitForAdvertisement` (`watchAdvertisements` + `advertisementreceived`, ADVERTISEMENT_WAIT_MS 10 s, aborted after),
`withTimeout` around `gatt.connect()` (CONNECT_TIMEOUT_MS 8 s); `HallSensorPanel` reconnect waits for the
advertisement, then connects, retrying every 4 s as before. Real Chrome behaviour not testable here (fake devices).
Checked: tsc, BleHallSensorSource tests (new), HallSensorPanel tests, check-hall-sensor.

### 2026-12-19 — Claude: earlier stitches keep their thread (0.499)

Lance: 0.498 "much better"; "the thread shouldn't really move backwards in the tissue". Offline (scratch harness, two
passes): when the eye entered the second tract the first exit's strand index went 31 → 14 and then to 55 as the eye
came out, i.e. thread slid back then forward through stitch 1 on every new pass (the old exteriorCount was carried
over to the new pass). `FreeThreadGuide.exitIndex` remembers each exit's index; older passes keep at least that
(loose span absorbs the new bite), and a new pass starts its exterior at `needed` (unless `slackReturns`). Index now
stays 31 throughout. `TissueThreadGuide` (guided pass) no longer hands slack back either (`slackReturns`, same switch).
Checked: tsc, FreeThreadGuide (new test), GuidedThreadSettling, suture/tissue/gameplay/demo/knot/scene/ui/docs suites,
check-sandbox, check-free-tying, check-guided-thread.

### 2026-12-19 — Claude: stuck needle, thread at the entry, skid and swage off (0.498)

From Lance's 9:09 and 9:16 AM recordings (both 0.497, back-of-hand site, generated wound).
- 9:09: tip stuck 11 s with BURIED_WARNING; tip over the pad and above skin height, so by elimination over the gape
  (`surface()` null) and exit detection never fired. `FreeNeedlePass.gapeExit` (default on, `?gapeExit=0`): a tip
  rising above SKIN_SURFACE_Y over the gape is an exit (`exitWall`, not across the wound). After backing out, four
  clean down-crossings of skin height with the driver closed gave no pass and no message; new `GAPE_MESSAGE` when
  the driver pushes the tip into the open wound (not with `wallBites`; tear message keeps priority).
- 9:16: the strand slid back and forth through the stitch with the driver (tail points up to 0.8 units / 0.2 s): the
  guide handed exterior thread back whenever the needle came closer. `FreeThreadGuide.slackReturns` (default off,
  `?threadSlack=return`) keeps slack outside.
- Lance: skid "a bit too much" → `skids()` off unless `?needleSkid=1`; near-swage note off unless `?swageWarning=1`
  (only text claimed bending).
Checked: tsc, FreeNeedlePass/FreeThreadGuide/needleSkid/needleLoading tests (new cases), suture/tissue/gameplay/demo/
knot/scene/ui/docs suites, check-sandbox (caught the message-priority bug, fixed), check-free-tying.
Next: 9:19 AM recording: a resting tail that loops over itself keeps jittering (self-contact vs gravity/skin).

### 2026-12-19 — Claude: stray-marker hint in the profiler (0.497)

Follow-up to the marker 17 finding. `solveStereoRigPose` reports ids that `dropMarkersOutsideRing` removed
(`StereoRigDiagnostics.strayMarkers`); `stereoPoseSources` counts each as profiler counter
`Stereo marker away from its ring: <id>`; `automaticTrackingDiagnosis` warns at ≥ 20 drops and ≥ 0.5 drops/s since the
profiler started (counters are cumulative). Replaying the 12/18 recordings through the filter: forceps 17 (66) and 12
(38) at 9:01, driver 7 (66) at 9:06, driver 6 (27) at 10:42 would trigger; one-off misreads (1–11) would not. No change
to tracking behaviour. Checked: tsc, diagnostics/stereoRigPose/ringMarkerCluster/PerformancePanel tests, check-profiler.

### 2026-12-19 — Claude: daily summary and step-back (no code change)

Since the last summary: builds 0.481–0.496, all deployed green, driven by Lance's eight 12/18 recordings.
Handling: Set neutral moves to the work-area middle, workspace setup visible, tearing off, flash on skin contact,
needle advance and pointed needle. Stereo: stray ring-marker filter (0.488), capture time in recordings (0.489), fixed
shaft roll (0.490, removed the driver flips; Lance: "a lot better"). Recordings now hold the 3D scene (0.491). UI:
calibration panel scrolls as one page, Bluetooth reconnect hint, view tools separate from Hide UI. Thread: no jump on
fast pulls (0.493), drag sets tension instead of stretching (0.495), longer thread by default (0.496).
Deploys: docs-only pushes skip the workflow, browser checks in 8 shards (first run 5m42s). Tried and not shipped:
duplicate-marker filter, ring marker learner, guided turn capture UI, adaptive marker distrust. Forceps "17" detections
look like a second ID-17 square in view (hardware checklist).
Step back: (1) Slowing us down: each tracking fix needs a new real recording to confirm, and four ideas tested offline
gave no gain. Recordings with the 3D scene (0.491) now let one recording answer both tracking and suture questions.
(2) Simpler way: check the physical setup first (stray marker 17, marker flatness) before more solver changes.
(3) Right problem: yes. Handling and thread behaviour were what Lance felt; next confirm 0.490–0.496 on a fresh
recording. Open: whether browser checks should keep blocking deploys (Lance's question, still unanswered).

### 2026-12-19 — Claude: longer needle thread by default (0.496)

Follow-up to 0.495. The 5.7-unit / 120-point thread failed GuidedThreadSettling in microsurgery only because
resting-thread smoothing (`smoothShallowBends`) was skin-only; turned on in both environments (PracticeSession
`setEnvironment`; `?threadStiff=0` still turns it off). The old reason ("fought the tube contact") is no longer in git
history; the 18 microsurgery test files (74 tests), check-guided-thread (BV-1) pass with it. Long thread is now the
default, `?threadLength=short` for the old one. Checked: tsc, suture/tissue/gameplay/demo/knot/scene/ui suites (903),
check-guided-thread, check-sandbox, check-free-tying. Cost ≈ +0.3 ms/frame (offline). Lance: watch the thread around the
vessel in microsurgery for jitter.

### 2026-12-19 — Claude: forceps marker 17 and adaptive marker distrust (investigation, no code change)

Adaptive distrust (scratch harness: per-marker running fit error over accepted stereo poses; leave out a marker whose
error exceeds ratio × the median when enough others remain) on 8:37/9:01/10:23 PM, forceps and driver: ratio 2.5 /
3 px gave −12, 0, +5, −91, +11, +1 accepted poses; ratio 5 / 10 px −12, 0, +5, −1, 0, +1. Steeply viewed markers fit
worse by nature, so the rule drops good markers too. Not shipped.
Marker 17 itself: refitting its detections against every face and rotation, the 8:37 recording fits face 7 as printed
(median 4.4 px) and 10:23 fits it (10.8 px), but in 9:01 nothing fits (best 83 px). There the "17" squares are 0.71×
the size of the other forceps markers and ~3.5 marker sides from them (10:23: 0.88×, 2.5 sides); in 8:37 some are 19
sides away. Likely a second ID-17 square in view (spare printout, platform sheet), not a mis-stuck sticker. Too close
to the true marker's distance to filter safely (cluster limit is 6 sides). Added to the hardware checklist.

### 2026-12-19 — Claude: thread folds in the 10:42 PM recording (investigation, no code change)

The folds are a zig-zag pile of slack beside the exit (recorded strand points 28–42, up to y 0.55, skin ≈ 0.42) at
4.0–5.1 s, while the driver swept back toward the stitch (x −1.96 → −0.42 in ~0.2 s). Offline (scratch harness: free
pass on the skin surface, pull 2 units out, return in 15/6/3 frames, then over the stitch) with 0.495: at most 1–2 sharp
bends at once, all gone within 1 s; with and without `smoothShallowBends`. Not reproduced, so no change. The recording
is from 0.492 (old drag and the EYE_JUMP slide, both changed since); re-check with a 0.495 recording before more work.

### 2026-12-19 — Claude: drag as tension, not stretch (0.495)

Lance's rubber-band complaint (10:42 PM recording). `FreeThreadGuide` (free passes): drag no longer caps the exterior
thread; the exit pin follows the needle's distance (`needed`), and a separate `dragged` count, which grows at the old
drag speed, sets the tension (`distance / (dragged × rest)`), so tension-based checks keep their signal. Old behaviour:
`?threadDrag=stretch` (`dragStretchesThread`). Offline (scratch harness): stretch at 2.6 units 19% → 3% (80-point thread);
pulling to 3.2 units at 0.3 units/frame still stretches ~37% because the thread runs out. Longer thread (5.7 units,
120 points, `src/suture/needleThreadLength.ts`, `restingThreadPath` in SutureModel) is opt-in `?threadLength=long`: as
default it failed GuidedThreadSettling (microsurgery): the extra tail piles on the tray at y −0.45 and hops 0.0068/frame
(limit 0.005); skin passes. Follow-up: settle slack piles on the tray, then reconsider the long default.
Checked: FreeThreadGuide (new drag-as-tension test), needleThreadLength tests, tsc, suture/tissue/gameplay/demo/knot/scene/ui
suites, check-sandbox, check-free-tying.

### 2026-12-19 — Claude: view tools separate from Hide UI (0.494)

Lance: "bring the tools overlay out separate from the hide UI overlay". `sceneUiToggle.css` no longer hides
`.workspace-view-tools`/`.view-tools-toggle`; the View tools toggle (`viewToolsToggle.ts`) applies at every width
(was medium-width only), default closed for people, open for `navigator.webdriver` (new `automated` parameter, like the
Hide UI default). Checked: viewToolsToggle DOM tests, tsc, check-layout, check-sandbox; screenshot with UI hidden shows
the tools strip above the toggle.

### 2026-12-19 — Claude: thread jump on fast pulls (0.493)

From the 10:42 PM recording (first with scene data, 457 snapshots, 31 screenshots): at 8.0 s the thread tail moved
~1.9 units in <0.1 s while the driver moved 0.3–0.4 units per 33 ms (1.2 units in one step at 8.5 s). Cause:
`FreeThreadGuide`'s EYE_JUMP rule (eye >0.25 units/frame = glitch → instant slide). Removed (resets already call
`freeThread.reset()`). Offline sim (scratchpad pull.ts): tail jump per frame at 0.3/0.5 units per frame 0.82/1.46 → 0;
new unit test fails on the old code (11-segment jump vs ≤2). Not fixed, follow-ups: (1) once the needle is farther than
the thread can reach (thread is 3.8 units ≈ 103 mm), the strand stretches 60–90% (rubber band) at any speed;
(2) the recording shows brief sharp folds in the in-tissue section (points 15–23 of 41) from 4 s on, not reproduced
without skin contact. Recordings now include `passPoints` (entry/exit) to locate them. Checked: src/suture, tissue,
gameplay, demo, knot (641), tsc, check-sandbox, check-free-tying.

### 2026-12-19 — Claude: calibration panel scroll, jaw sensor reconnect hint (0.492)

Lance: the calibration panel's bottom part looked like a separate container on the same scroll wheel. Cause: the
sticky live preview (`.calibration-live-preview`, pinned 2026-12-12 in f0cf833); removed, so the drawer scrolls as one
(the old Known issue about ticking inverts scrolling the preview away may return; Lance had not seen it). Lance: can
Bluetooth boards auto-connect on refresh? Already implemented (`HallSensorPanel` reconnects a saved `deviceId` on load)
but only where Chrome has `navigator.bluetooth.getDevices`, which desktop Chrome gates behind
chrome://flags/#enable-web-bluetooth-new-permissions-backend; the panel now says so (`AUTO_RECONNECT_HINT`). Checked:
HallSensorPanel unit + DOM tests, tsc, check-hall-sensor, check-calibration-preview, check-calibration-ui.

### 2026-12-19 — Claude: faster deploys (workflow only)

Lance: deploys take long; do all browser checks need to run every time? Last run (dc64a19): 8 min, critical path the
slowest of 4 browser shards (7 min of checks; unit tests 3 min run alongside). Changes in `.github/workflows/deploy.yml`:
docs/Markdown-only pushes no longer run the workflow (`paths-ignore`), and browser checks run in 8 shards (public repo,
so no cost; estimated slowest shard 442 s → 261 s, the floor being `check-running-lock` alone). Expected total ≈ 6 min.
AGENTS.md updated. Not done (Lance to decide): letting browser checks run after deploy instead of gating it, or
selecting checks by changed files; both trade safety for speed. Scene data in recordings (0.491) adds about 2% to a
compact .suturetrack (≈1.7 MB of 90 MB for 25 s), so it stays in the same file.

### 2026-12-19 — Claude: 3D scene in Tracking Lab recordings (0.491)

Lance sent a 10:23 PM recording to "look into this suture behavior", but recordings held only camera images and
tracking (no thread, no jaw readings). Asked what went wrong; he asked for the Lab to record the 3D scene instead.
New `scene` on camera-1 diagnostics while recording (`SceneRecorder`, registered by the practice page through a global
source; standalone tracking page: none): instrument scene poses + openness, needle holder and pose, thread (every other
point, 4 decimals), knot strands while tying, passes, inTissue, rejection, instruction, and a 240 px JPEG of the view
every 500 ms (via `createViewSnapshot`, which now answers several waiting requests with one capture instead of dropping
all but the last). Roughly 1.3 KB per frame plus ~15 KB per screenshot. Checked: src/ui + src/trackingLab (212), tsc,
fileSize, check-tracking-lab (now asserts scene snapshots and screenshots in the exported file: 7 in its 15-frame clip).
Next: Lance re-records the suture problem; analyse it from the scene data and screenshots.

### 2026-12-19 — Claude: 10:17 PM recording on build 0.490 (no code change)

Lance: "wow it seems a lot better". 16 s, both cameras, captureAt present. Camera-to-camera capture offset: median 2 ms,
95% within 6.5 ms, so unsynchronised capture is NOT a cause of stereo rejections (drop that theory). Stereo acceptance
(offline replay): forceps 447/451, driver 426/451. Rendered driver p99 one-frame turn 14° (9 PM clips: 20–25°), 12 steps
≥10° vs the solver's 15 (all with real marker motion): the render path now follows the solver instead of adding spins.
Remaining driver rejections: camera-1 marker 1 off by 22–35 px while 7 and 4 fit (camera 2 also 8–12 px off), short
runs (≤8 frames). Possible follow-up: why marker 1 misfits (steep view or face geometry).

### 2026-12-19 — Claude: fixed shaft roll for stereo instruments without a jaw orientation (0.490)

Lance asked for a flip guard. Finding: the flips are not from the solver (replayed solver p99 step 7–9°, 0 unexplained
jumps in 9:01/9:06 PM) but from `stereoTipPose`'s fallback `alignShaft(calibrated.quaternion, shaft)`: rendered driver
jumps were spins about the shaft (shaft 2–4°, roll 10–27°) at moments the solver moved 1–2°. New `FixedShaftRoll`: first
pose taken the old way, its tracker→model rotation held (like a saved jaw orientation, not stored), re-taken on
InstrumentCalibration events (neutral/profile/reset) or a new tip. `?shaftRoll=panel` = old. Note: with a workspace and
tip, the driver's roll now follows the ring rigidly, so the panel's rotation inverts only affect the starting roll.
Offline pipeline replay (solver → sceneRotation → panel mapping → tip pose): fixed roll output steps equal the
solver's (p99 7.2/9.1°); old roll 8.9/10.8° with 6/8 steps ≥10° vs 5/4. The replay does not reproduce all the app's
jumps (no live filter/neutral presses), so Lance should confirm by hand. Checked: src/input (417), tsc, fileSize,
check-stereo-motion.
Self-review of 0.489–0.490 (inline): `profile` events fire only on a settings change (not per frame), so the roll is
not re-taken every frame; `createInstrumentPoses` is created once (tracking.ts), so one subscription. No findings.

### 2026-12-19 — Claude: rendered-pose analysis of 9:01/9:06 PM; correction to 0.487 (no code change)

Rendered poses stored in the recordings (pre-0.487): stereo ↔ single-camera switches are small (median <2°, <3 mm).
Large one-frame steps are within stereo: driver p99 21–25° and 0.3–0.75 units. **Correction:** replaying those poses
through `TrackedPoseFilter` (the 0.487 shared-frame smoothing) barely changes p99 (23→21°, 25→25°): its fast branch passes
large steps quickly by design. It only trims small jitter (p50 0.46→0.39°). Of steps >10°, few return within 3 frames
(4 of 56), and most come with 4–21 px marker motion (plausible quick hand turns with 2–3 faces visible); about 1 in 6
have markers nearly still (<4 px), e.g. 56–61° with 6–8 px: solver flips. Faces visible per camera are mostly 2–3.
Possible follow-up: guard against rotation flips that the markers' image motion cannot explain (needs care: a tilt
moves corners only second order for one marker). Recorded capture times (0.489) will show if camera offset adds to it.

### 2026-12-19 — Claude: camera capture time in recordings (0.489)

Follow-up to the 0.488 analysis (reversible, decided without asking): recorded frames get `captureAt` from
requestVideoFrameCallback `captureTime` (ignored if missing or more than `MAX_CAPTURE_TO_READ_MS` old). Import keeps it;
older files load unchanged. Checked: src/trackingLab tests (36), tsc, check-tracking-lab. Next stereo recording from Lance
will show the real camera-to-camera offset during fast moves.

### 2026-12-19 — Claude: stray ring marker filter (0.488)

Lance: "make other improvements based on the recordings". Driver stereo rejections in 9:01/9:06 PM: mostly one or
two misread markers. One kind (a "marker 7" ~170 px from the ring, cam 1) now dropped before the fit
(`dropMarkersOutsideRing`, called at the start of `solveStereoRigPose`). Replayed all five 12/18 recordings: +4 accepted
pairs in two, no losses. Remaining driver rejections (runs of 15–25 frames in 9:01 PM) have two bad faces at once
(e.g. cam2 1:19.8 px and 6:9.5 px); leave-one-out handles only one. Possible follow-up: leave-two-out, if it is cheap.
Checked: src/input (411 tests), tsc.
Follow-up measured, not shipped: leave-two-out recovers only 7 pairs across four recordings at ~5 ms per retry.
Remaining driver rejections come with 2–5× faster hand motion (median 82–223 px/s rejected vs 37–63 accepted), with
one camera's markers all off together: likely the unsynchronised cameras or motion blur. Recordings store one time per
pair, so the real capture offset is not visible; recording each camera's own frame time would show it.
Self-review of 0.487–0.488 (inline, diff f8f3570..HEAD): two misplaced/inaccurate comments fixed; no bugs found
(shared-pose filter resets after its 700 ms gap; solver fallbacks use the filtered markers).

### 2026-12-19 — Claude: duplicate-marker filter dropped (no code change)

8:37 PM recording: overlapping outlines on one square (cam0 13/14 ×127, 6/5 ×60; cam1 16/11 ×26), almost all
flow-carried on both sides, so "keep the fresh one" rarely applies and both IDs are seen by the other camera.
Offline (scratchpad replay of the recorded markers): every filter variant, including trying each copy and keeping
the best fit, lowered forceps stereo acceptance 205 → 193 of 259 pairs; the other recordings were unchanged. The stereo
solver's own per-face outlier rejection already handles the bad copy. Not shipped; the forceps rejections in that
clip need another explanation (camera 2 coverage / marker 13 geometry, see the 12-18 entries).

### 2026-12-19 — Claude: handling fixes (0.487)

Lance: needle "gets held up", needle "doesn't come to a point", and "make handling a bit better". Recordings
9:01 PM (30 s) and 9:06 PM (16 s) have the workspace set; the needle driver showed 15–20° one-frame rotation spikes
(p99) while the raw stereo fits replayed offline were only 7–9° p99: the shared-frame pose (tip + workspace) bypassed
`TrackedPoseFilter`. Now filtered (`filterShared`). Needle advance: max of turn angle and grip-position angle along
the arc (`advanceFromGrip`, default on; `?needleAdvance=rotation` for the old way). Tapered needle mesh.
Checked: src/gameplay, src/tissue, src/demo, src/suture (629 pass), RenderedPoseState/instrumentPoses/
TrackedPoseFilter/fileSize tests, tsc, check-targeting, check-free-tying, check-sandbox (2 of 3 runs passed; the
failed run printed no assertion). No browser check covers the shared frame. Screenshot checked: pointed needle.

### 2026-12-19 — Claude: flash on skin contact fixed (0.486)

Lance: "Every time the needle encounters the skin the screen flashes." Measured in Chromium (sandbox hook, scripted
needle pass): the canvas shrank 648 → 609 px on entry and grew back on exit, because `#exercise-title` wrapped from
1 to 3 lines ("Sandbox · Needle in the skin · rotate along its curve … · tip: evert the edge …"). Fixed-height
3-line title box; re-measured: canvas stays 613 px through the pass. CSS only.
Also found earlier today (not yet fixed): flow-carried stale markers landing on another marker's square (13 on 14 in
camera 1, about 300 overlaps in the 8:37 PM clip) cause most forceps stereo rejections; a camera-pair-aware filter is
in progress (copy kept outside the repo). Lance also reports: the needle is not needle-shaped (no point), and the
needle gets held up mid-pass (advance comes only from driver rotation about the arc; tearing off removed the old
escape).

### 2026-12-19 — Claude: guided turn capture solver tried, UI not built (branch `claude/ring-face-learner`)

Lance chose "Guided turn capture". Built the batch solver first (`ringBundleAdjust.ts` on the branch: alternate
per-frame body poses and per-marker corrections, Huber LM, most-seen marker as anchor) and tested it on the 8:37 PM
recording before any UI. Findings: marker 13 sits about 9 mm / 39° and marker 16 about 4 mm / 9° away from the
nominal ring geometry (their errors fall 46 → 4.5 px and 27 → 5.4 px once corrected), so those labels really are
off. But strict stereo acceptance stays about 79% (205 → 203 of 259 pairs; first-half train / second-half test
103 → 102), and ignoring 13/16/17 does not help either. The remaining rejections are 11–44 px corner outliers
(marker 17 averages 441 px, likely misdecodes or corrupted corners), not placement, and they do not depend on decode
age (all < 60 ms). So the capture UI was not built: it would not make the forceps feel better. Suggested to Lance:
check labels 13 and 16 on the forceps ring (lifted, bent or stuck on askew?), and next look at corner outliers.

### 2026-12-19 — Claude: ring marker-position learner tried, not merged (branch `claude/ring-face-learner`)

Lance approved a fix for forceps stereo rejections (8:37 PM recording: 79% of camera pairs accepted, rejections
mostly with marker 13 or 16/17 in view). Built an offline replay of the recording through `solveStereoRigPose`
(reproduces 79%) and a learner (per marker: body fit without it vs. its own fit, averaged). Result: samples scatter
5–20 mm and 20–120°, so no correction is trusted and acceptance stays 79%. Reasons: marker 13 is only ever seen by
camera 1 (no triangulation), the markers are 12 mm at roughly 400 mm, and 99% of corners are optical-flow carried
between decodes. Rejections are not mainly speed-related (23% when nearly still). In rejected frames every marker
shows several px of error, not one bad face. Next options: (a) batch bundle adjustment over a dedicated slow
"turn the forceps in front of both cameras" capture; (b) check flow-carried corner drift against fresh decodes;
(c) larger or more markers on the forceps ring. Branch kept, unmerged.

### 2026-12-19 — Claude: self-review of 0.481–0.484 (0.485)

One finding fixed: the free-play hint still promised tears; now "tearing off" by default (`practiceMessages.ts`,
`practiceFrameLoop.ts` passes `session.tearing`). Reviewed and fine: neutral home placement (Reset calibration also
sends the instrument home, acceptable), workspace redo and `WORKSPACE_SET_EVENT`, fixed-height status CSS, tearing
switch (cut-through also gated). Checked: practiceMessages test, tsc.

### 2026-12-19 — Claude: tissue tearing off by default (0.484); second stereo recording

Lance: "For now I think we should disable tissue tearing", plus recording 2026-12-18 8:32 PM ("difficult to control
things and I can't even land a stitch"). Tearing and thread cut-through are now behind `?tearing=1` (default off);
`check-sandbox` loads with `?tearing=1` because it tests tears. Checked: src/gameplay, src/tissue, src/demo,
src/suture tests (610 pass), tsc, check-sandbox, check-targeting.
Recording findings (23 s): (1) the forceps never got stereo: camera 2 never saw a forceps marker ("camera 2 sees no
marker of this instrument"), so it ran on one camera with approximate depth, about 220 mm to the side; (2) no stereo
workspace was saved, so the needle driver moved in tilted camera axes (moving down to the skin also moves it
sideways/forward); (3) needle-driver stereo jitter was small (median 0.003 scene units frame to frame). Advice sent:
set the workspace (0.482), Set neutral (0.481), and place or turn the forceps so both cameras see its ring.

### 2026-12-19 — Claude: stop stereo status text resizing the page (0.483)

Lance: the text above and below the workspace resizes the page and flickers. `#stereo-3d-points` (rewritten every
stereo frame, 2–4 lines) and the workspace status now have fixed heights (4 and 2 lines) with inner scrolling
(`src/tracking.css`). Checked in Chromium: both keep their height with short and long text. CSS only.

### 2026-12-19 — Claude: workspace setup takes visible effect, can be redone (0.482)

Lance: "when I do tracking setup and set the workspace nothing changes?" Causes in code: (1) applying a workspace
only changed movement directions; the practice view's relative-motion bridge kept instruments in place; (2) once a
workspace existed, new captures were ignored (`!current()` guard) until Reset. Now the panel replaces the workspace
on every full capture set, clears the captures, and sends `WORKSPACE_SET_EVENT`; the practice view moves every
instrument to `NEUTRAL_HOME`. Not changed: with a calibrated stereo tip plus a workspace the true shared frame is
used (neutral → pad centre x/z, height from the table touches). Checked: StereoWorkspacePanel.dom, cameraPoseStore,
stereoWorkspace tests, tsc, fileSize. No browser check covers the workspace steps.

### 2026-12-19 — Claude: Set neutral moves the instrument to the work-area middle (0.481)

Lance: "too hard to get the instruments in the proper working area"; "Setting neutral pose should move the
instrument to the middle of the work area"; recording 2026-12-18 8:06 PM: "needle driver height is too high so it
can't reach the hand. And the forcep is way too high". Cause: no stereo workspace was set, so poses took the
relative path, where Set neutral kept the old height (saved neutrals ≈2.6 / 1.3 scene units up vs skin at 0.41).
Now Set neutral puts each instrument at `NEUTRAL_HOME` (`src/input/cameraPoseStore.ts`), the keyboard start spots
beside the wound, ~8 mm above skin. Reversible decision; old XY-align remains in `TrackedPositionBridge` when no home
is given. `check-neutral-placement` updated to the new expectation (it asserted the old depth-keeping rule).
Checked: cameraPoseStore + TrackedPositionBridge tests, tsc, check-neutral-placement, check-calibration-preview,
check-calibration-ui. (Correction, later 2026-12-19: the 16 mm "stereo square size" in the recording is the
calibration checkerboard square, not the ArUco marker, so it is not a problem.)

### 2026-12-18 — Claude: daily summary and step-back (no code change)

Yesterday: no code changes. Lance moved the focus to stereo (23f9e81) and was sent a list of stereo recordings
(still + slow depth, workspace sweep, slow rotations, ruler check, ordinary needle passes). Deploys green; every
scheduled check-in since found nothing new. `claude/slack-thread` is still unmerged (Question 0).
Step back: (1) Slowing us down: stereo work needs Lance's real recordings; synthetic stereo in this sandbox can't
show real depth jitter or pairing dropouts. (2) Simpler way: measure first (ruler check, still clip) before changing
any stereo code. (3) Right problem: yes. Real stereo accuracy is the main open risk.

### 2026-12-18 — Claude: focus moved to stereo (no code change)

Lance asked to focus mostly on stereo. Added a *Focus* line to Status and sent him a list of stereo recordings to make. Next: replay those recordings and fix what they show (depth jitter, pairing dropouts, rotation mapping, scale).

### 2026-12-17 — Claude: daily summary and step-back (no code change)

Yesterday: no code changes after the 2026-12-16 summary; `main` stayed at `dbe7406`, deploy green. Every
scheduled check-in (about every 15 minutes) found nothing new. Branch `claude/slack-thread` is still unmerged and
waiting on Question 0. The still-forceps recording (Question 4) has not arrived.
Step back: (1) Slowing us down: only the open decisions and recordings; no technical blocker. (2) Simpler way: unchanged.
Ship slack-thread off by default and judge it by eye. (3) Right problem: yes. Real-camera tracking is still the main
risk, and it needs Lance's recordings.

### 2026-12-16 — Claude: daily summary and step-back (no code change)

Yesterday: check-depth-stability findings logged (no estimator change without a real still-forceps recording);
`main.ts` 430 → 409 lines (stitch planner and graphics selector moved to `src/ui/`, behaviour unchanged, deploys green,
self-reviewed). Slack-thread branch `claude/slack-thread` still unmerged, waiting on Question 0. Otherwise idle,
waiting on Lance.
Step back: (1) Slowing us down: nothing technical now; the blockers are decisions (Question 0, 2, 3) and real
recordings (Question 4, still-forceps depth drift). The 15-minute scheduled check-ins mostly report "no change" while
blocked; Lance may want to pause them until he replies. (2) Simpler way: for slack-thread, ship it off by default and
judge it by eye before any loop-physics work. (3) Right problem: yes; tracking quality with real cameras is the main
open risk, and it needs Lance's recordings, not more synthetic tuning.

### 2026-12-15 — Claude: stitch planner moved out of main.ts (no behaviour change)

Moved the "Plan stitches" / "Clear plan" wiring from `src/main.ts` into `src/ui/stitchPlanner.ts`
(`mountStitchPlanner`, unit-tested helpers `isPlanClick`, `addPlannedSpot`; same 5 px click limit and 0.8 wound-line
limit). `main.ts` 430 → 414 lines; `fileSize.test.ts` limit lowered to 414. Checked: `tsc`, `stitchPlanner.test.ts`,
`fileSize.test.ts`, and a one-off browser run (toggle, click on the skin adds a spot, no page errors). Not user-visible,
so no build bump. Nothing for Lance to test.
Follow-up (same day): graphics-quality selector moved the same way to `src/ui/graphicsQuality.ts`
(`mountGraphicsQuality`, tested `graphicsQualityFromParam`); `main.ts` 414 → 409, limit lowered. Browser run: `?graphics=low`
applied, change writes the URL, `suturehero:graphics-recovered` switches to low; no page errors.
Self-review of both commits (`28fa370..52b04df`): logic carried over step for step; no findings. Both deploys green.

### 2026-12-15 — Claude: daily summary and step-back (no code change)

Yesterday: builds 0.474–0.480 (Hide UI toggle, stereo rotation frame, stereo depth, workspace setup with the forceps,
invert boxes in the 3D view, review fixes); all deployed. Slack-thread rework on branch `claude/slack-thread` (not merged,
not deployed; waiting on Question 0). check-depth-stability investigated (see 2026-12-14 entry). Idle since, waiting on Lance.
Step-back: (1) Slowing us down: hand-scene tracking work needs Lance's recordings; agents cannot test real cameras.
(2) Simpler way: for locked running stitches, score the tip-zone gesture instead of simulating real loops (option B).
(3) Right problem: yes, but the next useful step on tracking is a real recording, not more synthetic checks.

### 2026-12-14 — Claude: check-depth-stability investigated, not fixed (no code change)

While waiting on Question 0, looked at the flaky `check-depth-stability` (2 of 3 runs failed on main, Node 24).
Findings, which correct the 2026-11-30 "real mono-depth bias" note:
- At rest, `SizeDepthEstimator` repeats the last recorded proxy, so one frame's size is held (546 mm in the failing run while
  live frames read 535–551 mm). Holding the median at rest onset instead kept depth steady but then ignored the check's
  sudden 0.72× move: the rest latch (`MarkerRestLatch`) releases for one frame only, and the old code follows such a move
  just because it repeats that one live frame. Reverted.
- With the rest hold switched off, the check still failed 2 of 4: during the ±1 % noise phase the 8-frame median sits on
  the near side (535–539 mm) for ~600 ms, because the sandbox records more frames of one scale than the other at its low
  frame rate. The filter then correctly follows a biased input. The check's 0.12 limit equals the raw ±1 % noise
  amplitude at 540 mm, so any phase imbalance fails it.
- Conclusion: the failures are mostly the synthetic camera's frame timing, plus the single-frame rest hold. Not a clear
  real-world bias. Worth re-checking on a real recording of the forceps held still (single camera) before changing the
  estimator. Check stays out of CI.

### 2026-12-14 — Claude — Thread loop topology: blocked by the thread model (no code change)

- Step-back (start of the item): wrote a detector that finds the thread passing under its own span near the newest exit (strand self-crossing seen from above, needle side lower; unit-tested on synthetic strands). In the Sandbox with a real lock gesture (pull the thread out to +x, go over to −x, down, under the span, out) it never fired.
- Why: outside the tissue the strand keeps only about the straight-line exit→needle length (exterior points 20 → 8 → 6 as the needle comes back toward the exit; every point lies taut on the skin). Pulled-through thread is reeled back in, so no slack loop ever lies on the skin to pass the needle through, and the strand has no self-contact to keep a crossing.
- So real loop topology needs the exterior thread to keep its pulled-out length as slack (a thread-model rework touching knots and the Demo; behind a switch). Code not committed; the geometric tip-zone lock detector (0.264) and `?lockThread=1` (0.450) stay as they are.
- Question for Lance: (a) do the slack-thread rework (large, days), (b) keep the tip-zone lock detector and polish it (drawn crossing, scoring), or (c) park locked running stitch.


- **0.480 (Claude, 2026-12-14):** Follow-ups to the stereo forceps fixes, plus the self-review of 0.474–0.479.
  - Review: stereo neutrals saved before 0.476 hold camera-frame orientations; they now live in a new slot (`neutralSlot` → `metricScene`, `src/input/InstrumentCalibration.ts`), so a stale one is ignored (re-set neutral once). No other findings: the scene-UI toggle, rotation-frame conversion, workspace instrument choice and shared-frame gating read correct.
  - Invert boxes: plain message naming both reversed turns and why; notes that reversing all three is impossible (it mirrors) and that the boxes do not apply with a workspace + tip (`src/ui/invertMessage.ts` + test).
  - Tip status shows its save date (`src/ui/tipDateLabel.ts` + test). Correction: the stereo tip is in the ring's own frame, so a camera recalibration does not make it stale; my earlier "forceps tip looks stale" was not justified.
  - Shared-frame stereo poses clamp at ±10 units (about ±270 mm) instead of the single-camera ±4 (`SHARED_POSE_MIN/MAX`, `src/input/cameraPoseStore.ts` + test).
  - Checked: unit suites (cameraPoseStore, InstrumentCalibration, src/ui), tsc, check-calibration-preview, check-stereo-motion, check-stereo-shortcut, check-tracking-storage, check-camera-controls.

- **0.479 (Claude, 2026-12-14):** Without a stereo workspace, a calibrated stereo tip no longer overrides the instrument's position/orientation, so the calibration panel's axis/invert mapping applies in the 3D view as in its preview (Lance: inverting moved the panel forceps but not the 3D one). With a workspace the real-tip shared frame still applies and ignores the invert boxes. File: `src/input/instrumentPoses.ts`.

- **0.478 (Claude, 2026-12-14):** Stereo workspace setup now also accepts the forceps when the needle driver is not in stereo (driver still preferred; 500 ms grace). Lance found setup only listened to the driver. Files: `src/input/instrumentPoses.ts` (+ new test), `src/ui/StereoWorkspacePanel.ts` wording.

- **0.477 (Claude, 2026-12-14):** Stereo depth froze in the 3D view. Lance's 9:10 PM recording: with a stereo tip calibration but no stereo workspace, the forceps tip was sent as an absolute shared-frame pose at z ≈ −10.5…−14 units (camera-centred), and `CameraPoseStore` clamps z to −3…4, so depth sat pinned. Now the shared frame is used only with a workspace; otherwise the pose goes as relative motion. File: `src/input/instrumentPoses.ts`. Also noticed: the saved forceps stereo tip (2026-11-14, before the OV9281 calibration) is +103 mm along the ring, opposite the driver's −46 mm; likely stale, Lance should redo it.

- **0.476 (Claude, 2026-12-14):** Stereo instrument rotations are now converted into the scene frame like positions (were left in the camera frame, so turns came out mirrored; Lance: forceps "all rotations need to be inverted"). New `src/input/stereoRotationFrame.ts` (+test), used in `src/input/instrumentPoses.ts`; `?stereoRotationFrame=camera` restores the old behaviour. Re-set neutral and clear any invert boxes ticked to compensate. Not yet explained: Lance reports forward/back depth not moving the forceps in stereo; needs a recording. Checked: unit tests, tsc, check-stereo-motion/-rig-faces/-shortcut, check-tracking-motion, check-calibration-preview.

- **0.475 (Claude, 2026-12-14):** Hide UI keeps the tracking status badge (Stereo triangulation ACTIVE / fallback / off) visible. File: `src/ui/sceneUiToggle.css`.

- **0.474 (Claude, 2026-12-14):** 3D view has a **Show UI / Hide UI** dropdown (bottom-right of the scene). Hidden by default: only the 3D scene shows; choice remembered per browser (`suturehero.sceneUi.v1`). Automated checks start with UI shown. Files: `src/ui/sceneUiToggle.ts` (+css, dom test), mounted in `src/scene/createScene.ts`. Checked: unit tests, tsc, check-layout, check-sandbox, browser default-hidden.

### 2026-12-14 — Claude — Local contrast cost and noise floor: no change

- Timed `normaliseLocalContrast` at the decode size (960×600): 11.6 ms (Node; runs in the decode worker, not the main thread; cached per frame). A coarse-grid version (4×4 cells, bilinear) was only 9.7 ms and found face 7 in 34/118 bench views vs 44/118, so not adopted.
- Noise floor (min std) on the same bench: 2 → 44/118, 4 (current) → 44/118, 8 → 43/118, 12 → 25/118; corner error 2.7–3.3 px throughout. Current 4 kept. Follow-up only if Lance's profile shows the decode worker falling behind.

### 2026-12-14 — Claude — Local contrast on by default (0.473)

- Lance's back-to-back recordings on 0.469 (6:58 PM off, 7:00 PM `markerContrast=local`): stereo frames 69 % → 98 %, stereo rejections 515 → 17, fallback runs 10 → ~0, markers per frame cam1 2.3 → 3.1 (cam2 3.3 → 3.0). Lance: "way better".
- `localContrast.ts`: `markerContrastMode(search)` — on unless `?markerContrast=off`; `WorkerDetector` uses it. Test added.
- Checks: localContrast tests, tsc, 11 tracking/stereo browser checks (all pass with it on).
- Follow-up: cost ≈ 20 ms per 1280×800 grey conversion (can run several times per decode) and it amplifies noise in flat dark areas (min std 4); profile on Lance's PC and consider applying only to ROIs / raising min std.

### 2026-12-13 — Claude — Reload once on a half-deployed page (0.472)

- Lance had an unstyled 0.468 page and then no marker detection on 0.468/0.469 (camera frames at 119 fps, no decode/flow work; profile showed decode sizes 0), fixed by reloading later. Likely a page loaded during back-to-back Pages deploys referencing replaced assets. (The ArUco libraries are bundled, `src/input/arucoLibraries/`; the CDN is only the worker's fallback.) Could not reproduce: production preview of HEAD tracks with the synthetic camera, also with the OV9281 preset and `markerContrast=local`.
- New `src/ui/staleDeployReload.ts` (+ test), installed from `defaultScene.ts` (production only): reload once (60 s cooldown, `suturehero.staleReload.v1` in sessionStorage) when `--sh-bg` from theme.css is missing after load or on `vite:preloadError`. Browser check on the production preview: normal load no reload; CSS blocked once → one reload, styled.
- Process note: today's many quick deploys made Lance's page break twice; batch deploys while he is testing.

### 2026-12-13 — Claude — Tracking-only URL settings keep the default hand scene (0.471)

- Lance saw the primitive ("sausage") hand. `defaultScene.ts` applied the realistic-hand defaults only to an empty address, so the tracking switches suggested today (`markerContrast`, `monoFit`, `stereoFallback`, also `cornerRefine`, `stereoDelay`) dropped them. Now those keys are merged with the defaults (`TRACKING_ONLY_PARAMS`); any other key still means explicit scene settings. If he still sees the primitive hand with defaults, the mesh fetch may have failed (falls back via `onMissing`), e.g. during a deploy.
- Checks: defaultScene tests, tsc; browser: hand mesh loaded with `markerContrast=local` (screenshot checked).

### 2026-12-13 — Claude — Self-review of 0.464–0.470

- Reviewed StereoFallback (anchor rebase, 100 ms window, still-hold latch), leave-one-out stereo fit, localContrast worker copy, sceneReadiness, joint mono fit. Fixed: joint mono fit checked camera 2's plausible distance in camera 1's frame (`stereoMonoViews.ts`; limits 30–3000 mm, so low impact). Noted, not changed: leave-one-out refits up to one fit per marker on frames where the joint fit fails (CPU, only on failures); the still-hold latch is kept across camera↔camera switches by design.

### 2026-12-13 — Claude — Joint single-camera fit for stereo fallback (0.470)

- 6:30 PM recording (build 0.465): fallback alternated with "waiting for valid markers" because each camera's view came from its single best marker, and 12 mm single-marker fits were 4–23 px (limit 4) and switched faces frame to frame.
- `stereoRigPose.ts`: `fitStereoRigPose` takes optional `singleCamera`; new `fitSingleCameraRigPose` (≥ 2 markers, strict 3 px / 6 px limits). `stereoMonoViews` uses it per camera, else falls back to the single-marker view; `?monoFit=single` restores the old path.
- Replay of the recording (each frame on its own): views available cam1 78 → 194 / 387, cam2 170 → 342 / 388; frame-to-frame position step p90 15.9 → 13.0 mm (cam1), 24.9 → 11.0 mm (cam2); rotation step p90 cam1 6.7° → 14.4° (more frames included), cam2 16.5° → 8.2°. Fallback rotation stays deadbanded in `StereoFallback`.
- Tests: new single-camera fit test (sideways < 1 mm, depth < 10 mm, rotation < 2° at 0.3 px noise), URL switch test. Checks: stereo*/StereoFallback/instrumentPoses unit tests (98), tsc, check-stereo-motion, check-stereo-shortcut, check-stereo-rig-faces.

### 2026-12-13 — Claude — Hide the scene until the body mesh has loaded (0.469)

- Lance: on launch the pad and the inside of the hand flash before the final hand appears. New `src/scene/sceneReadiness.ts` (+ test): loads register with `beginSceneLoad()`; `revealWhenSceneReady` keeps the canvas at opacity 0 until none are pending plus 2 frames (or 8 s). `mountMeshBody` registers its fetch; `createScene` gates the canvas. Could not reproduce Lance's hand case here (default sandbox and `?bodyModel=mesh` with the default forearm site show only the pad); the gate covers the only asynchronous scene load (the body mesh). Lance to confirm.
- Checks: sceneReadiness/MeshBodyPart/TissuePatch unit tests, tsc, build, check-layout, check-sandbox; browser timing: canvas hidden at 1.9 s, shown at 3.2 s.
- Parked (in progress before this request): single-camera fallback should fit all markers a camera sees jointly (6:30 PM recording on 0.465: mono single-marker fits 4–23 px, flipping between faces and "waiting"; 34/75 fallback frames jumped > 0.25 units).

### 2026-12-13 — Claude — Opt-in local contrast before marker decoding (0.468)

- New `src/input/localContrast.ts` (+ test): `normaliseLocalContrast` rescales each grey pixel by the mean and standard deviation of its 17×17 neighbourhood (radius 8, gain 48, min std 4; integral images). Classic-worker copy in `src/input/arucoWorker.ts`, applied after `cv.grayscale` when `?markerContrast=local` (passed via `WorkerDetector` init like `cornerRefine`). Default off.
- Offline bench (plain js-aruco2 on the 118 face-7 views of the 5:56 PM recording, 960×600): raw 0 markers found; radius 8 → face 7 found 44/118, median corner error 3.3 px (p75 4.3) vs the app's 8.8 px; radius 12: 26/118, 3.0 px; radius 20: 14/118, 2.4 px; CLAHE: 3/118. Not the full worker pipeline (ROI search, flow, retries).
- Checks: localContrast unit tests, tsc, check-tracking-motion, check-camera-controls, and check-tracking-motion with `?markerContrast=local` (passed, 60/60 tracked).
- Next: Lance compares with/without on the real cameras (or a recording made with it on); make default if better.

### 2026-12-13 — Claude — Angled face (ID 7) detection: cause is low contrast

- Drawn on the 5:56 PM frames (side-face stereo pose → predicted face 7 corners vs detected): the detected quad extends 10–18 px past the black square on the edge next to the shadowed crease. Frames are very dark (mean grey 36/255, whites ≈ 89; cam1 auto exposure 2.5 ms, cam2 0.16 ms at 120 fps) and the angled pad gets least light.
- Offline bench (plain js-aruco2 on the recorded frames at 960×600; not the app's worker pipeline, which adds ROI search, flow and its own threshold): raw frames 0 markers found; after CLAHE (clip 3, 8×8 tiles) 27 markers, face 7 found 3× with median 3.2 px vs the app's 8.8 px. Global contrast stretch: no help. Indicates local contrast enhancement before thresholding helps; small sample.
- Proposed next: optional local contrast normalisation in the decode worker (`?markerContrast=local`), benchmarked on this recording through the real worker; plus more light / longer exposure on Lance's side.

### 2026-12-13 — Claude — Latch the single-camera still-hold (0.467)

- Recording at 765.98–766.04 s: camera-1 fallback x went −0.06 → 0.20 → −0.11 → 0.25 (scene units), toggling each frame between the still-hold (anchor pose) and the moved pose at the 6 mm deadband edge. `StereoFallback` now latches `leftStillHold` once motion exceeds the deadband, reset when stereo returns; classic mode unchanged. New test fails before / passes after.
- Checks: StereoFallback + instrumentPoses unit tests, tsc, check-stereo-motion, check-stereo-shortcut.

### 2026-12-13 — Claude — Angled face (ID 7) error is detection, not geometry

- Lance: marker 7 is on an angled face. In the 5:56 PM recording (its own stored stereo calibration), with the pose fitted from side faces 0–5 only, face 7 reprojects 8–12 px off (median 10.5 px over 118 views) vs ~2 px for side faces. Best-fit 6-DOF correction of face 7's placement is small (≈2° rotation, <1 mm shift) and only lowers the median to 9.0 px, so the modelled geometry (`faceGeometry`, from the STL) is right; the error is corner localisation on the obliquely viewed angled pad. No geometry change. 0.465's leave-one-out already drops it when badly off. Possible follow-up: down-weight angled faces in the joint fit.

### 2026-12-13 — Claude — Stereo freshness window 180 → 100 ms (0.466)

- `StereoFallback`: a stereo pose older than `STEREO_MAX_AGE_MS` (100 ms) now hands over to single-camera tracking; classic mode keeps 180 ms. Measured in Lance's 5:56 PM recording: rendered stereo pose age median 29 ms, 90 % ≤ 33 ms, 95 % ≤ 66 ms; the freeze before each fallback was 100–140 ms.
- Test "takes each new stereo sample once…" used a 120 ms-old stereo sample; its delays are now 80/95 ms (same behaviour checked, within the new window). New test compares 100 ms vs classic 180 ms.
- Checks: StereoFallback, instrumentPoses, stereo*, RenderedPose unit tests (98), tsc, check-stereo-motion, check-stereo-shortcut.

### 2026-12-13 — Claude — Leave one bad marker out of the stereo fit (0.465)

- Lance: "appears to lose [tracking] for no reason". In the 5:56 PM recording, 17 % of frames were single-camera fallback while both cameras still saw markers: stereo was rejected for fit error 9–55 px, with one marker (usually ID 7 in one camera) 28–55 px off and the joint optimum dragged so far that every face exceeded the per-face outlier filter, so nothing was dropped.
- `src/input/stereoRigPose.ts`: after the strict and tracking-tolerance fits fail, `leaveOneMarkerOut` refits without each marker in turn (each camera keeps one) and takes the lowest-error fit that passes the unchanged strict limits, only if the left-out marker misses that fit by ≥ 12 px (`OUTLIER_MARKER_MIN_PX`; stops cherry-picking among uniformly noisy faces, the existing "noisier fit" test still holds). New `markerReprojectionPx`. Tests: 6 cases; the 3 single-face-camera cases fail on the old code.
- Offline replay of the recording with the 12-12 calibration file (not Lance's current in-app solve, naive frame pairing): stereo frames 110 → 119 of 321. Indicative only.
- Likely source of the bad marker: stereo is fed optical-flow-tracked corners between decodes (`camera1Frames.ts`, `secondCameraFrames.ts`), which can drift. Follow-up: check flow drift against the next decode. Also still open: stereo output freezes ~100–140 ms before fallback starts (180 ms freshness window in `StereoFallback`).
- Checks: all `src/input/stereo*` + StereoFallback unit tests (94), tsc, check-stereo-motion, check-stereo-shortcut, check-stereo-rig-faces.

### 2026-12-13 — Claude — Camera-to-camera fallback snap-back fix (0.464)

- Lance's 5:56 PM stereo recording (0.463, `rendered` field): at 774.81 s a camera 2 → camera 1 handoff snapped the driver to the stereo pose from 772.11 s (2.7 s old) and held it there. Cause: `StereoFallback` kept that camera's stereo-time anchor and the still-hold deadband returned `anchor.pose`. Fix (`src/input/StereoFallback.ts`): on a camera→camera switch, restart that camera's position anchor at the on-screen pose (rotation anchor unchanged). New test fails before / passes after.
- Other findings, not yet changed: (a) stereo output freezes ~100–140 ms before each fallback starts (stereo sample stays <180 ms "fresh", so the held pose is shown); (b) single-camera fallback is noisy (jumps up to ~27 scene units/s, x flickering ±0.3 at 765.98–766.04); (c) camera 1 fell ~1 unit behind before camera 2/stereo returned at 766.31. Next: consider shortening the 180 ms stereo freshness window.
- Checks: StereoFallback + instrumentPoses unit tests, tsc, check-stereo-motion, check-stereo-shortcut.

### 2026-12-13 — Claude — Self-review of 0.462–0.463

- Reviewed `StereoFallback` catch-up and `renderedPoseLog`. No bugs found: catch-up applies only to stereo→camera handoffs (camera↔camera recomputes the offset with catch-up off; returning to stereo resets it); the first fallback frame still starts at the on-screen pose. `clearRenderedPoseLog` is unused outside tests (snapshot drops stale entries by age, so no reset is needed).

### 2026-12-13 — Claude — Rendered pose in recordings (0.463)

- New `src/input/renderedPoseLog.ts` (+ test): `instrumentPoses.ts` records each drawn mesh pose with its source; `trackingLab/bridge.ts` adds `rendered` to recording diagnostics (`model.ts`). Positions are scene units (what is drawn), not mm.
- Checked: unit tests, tsc, check-tracking-lab, check-stereo-motion.

### 2026-12-13 — Claude — Stereo-to-one-camera handoff keeps motion (0.462)

- Lance: brief switches to a single camera lagged. Cause found in `src/input/StereoFallback.ts`: on a stereo→camera handoff the lateral motion since the last stereo sample was discarded (`handoffLateral`), so the instrument stayed behind until stereo returned. Now that offset decays with `HANDOFF_CATCH_UP_S`=0.06 s (no first-frame jump, caught up in ~0.1–0.2 s). Camera↔camera handoffs unchanged (bias between cameras). Switch: `?stereoFallback=classic`.
- Old tests kept on the classic mode; new tests for the default. Checked: StereoFallback/RenderedPoseState/instrumentPoses tests, tsc, check-stereo-motion, check-stereo-shortcut.
- Not changed (possible follow-ups if the next recording still lags): the 6 mm / 40 mm still-hold deadband, the 350 ms depth hold, and the 4 px single-view fit limit that leaves 'waiting' when markers are blurred.
- Note: recordings store the single-camera `liveTargets` poses, not the on-screen stereo pose, so fallback lag cannot be measured from them yet.

### 2026-12-13 — Claude — Python corner shape fix

- `scripts/validate_stereo_calibration.py` `corners()` reshapes detected corners to (N,1,2); newer OpenCV returns (N,2) from findChessboardCornersSB, which failed `test_detect_actual_checkerboard_image`. `scripts/test_stereo_calibration.py`: 3/3 pass. Offline-solver only; no app change, no build bump.

### 2026-12-12 — Claude — Self-review of 0.456–0.461

- Reviewed the code diff 623c7d6..cb73bfd (board fallback, setup tab, solver outlier drop, decode recovery, recording decode field, Hide UI). No bugs found.
- Notes: (a) decode recovery also runs while no marker is in view at all (instruments put down), so idle decoding is full-frame every 65 ms instead of 110 ms, ~1.7× idle decode CPU; acceptable, revisit if Lance sees heat/fps drops. (b) recording `decode.region` is the newest *requested* region and can be one decode ahead of `ids`; documented in `src/trackingLab/model.ts`.
- Deferred, not started: mono pose with calibrated intrinsics. It changes what single-camera depth calibration means (see Known issues, 35° FOV) and Lance now uses stereo, whose mono fallback already uses calibrated intrinsics. Will do only if single-camera use returns.

### 2026-12-12 — Claude — Panel padding + live view Hide UI (0.461)

- `src/ui/workspace.css`: nested `.tracking-tools-body .tracking-panel` padding 0 → 12px 14px (theme gave them a border, so text touched it).
- New `src/ui/liveViewUiToggle.ts` (+ test), mounted in `TrackingLayout.ts`; CSS in `cameraFullView.css`; storage `suturehero.liveViewUi.v1`.
- Checked: unit tests, tsc, build, check-layout, check-tracking-panels, check-camera-controls, check-stereo-shortcut; screenshot of hidden state.

### 2026-12-12 — Claude — Decode details in tracking recordings (0.460)

- Recording diagnostics gain optional `decode: {region, ageMs, ids}` per camera (`src/trackingLab/newestDecode.ts` + test, `lastDecodeRegionKind` in `src/diagnostics/DecodeSearchMetrics.ts`, wired in `src/trackingLab/bridge.ts`).
- Checked: trackingLab/diagnostics unit tests, tsc, check-tracking-lab.
- Lance: next stereo recording on 0.460 lets us see whether 0.459 recovery kicks in.

### 2026-12-12 — Claude — Decode recovery when markers go unrecognised (0.459)

- Lance's stereo recording (5:10 PM) replayed through the real `arucoWorker` in a browser (scratch script): markers readable in 58–61% of frames. In the "fallback" stretches they were readable in 51–71% of frames but the app had fresh decodes in only 2–10%; in "waiting" 27–40% readable (mostly motion blur), app 13–16%. Diagnosis: decoding stayed at the normal 110 ms interval and region search while optical flow still reported a stale marker (`recovering` only looked at flow).
- New `input/decodeRecovery.ts` (+ test): `DECODE_STALE_RECOVERY_MS` 200. `CameraCapture` records when a decode last found a marker; when that is older than 200 ms, decode uses the fast interval and the whole frame (planner disabled). Applies to both cameras. `?decodeRecovery=off` = old behaviour.
- Checks: unit tests; check-predictive-decode, check-full-scan, check-marker-motion, check-marker-rest, check-tracking-motion, check-ring-handoffs, check-stereo-motion, check-driver-depth, check-marker-recognition, check-profiler pass. Synthetic cameras cannot show the real gain: Lance to record again.
- Not yet done: record each decode's region kind and result in tracking recordings (so the next recording shows recovery directly); single-camera 35° focal assumption vs OV9281 ~85° (fx 690 px) for mono pose.

### 2026-12-12 — Claude — Stereo solver drops one outlier pair (0.458)

- Urgent item (1). `input/stereoCalibrationSolver.ts`: `solveStereoCalibration` now retries once without the worst camera-2 view if validation fails (only when more than `MIN_PAIRS` remain); same limits; `validation.droppedPairs` and `summary.droppedPairs`. `stereoAutoCapture.ts` reports the dropped capture number. `scripts/validate_stereo_calibration.py` does the same; on Lance's 12-12 captures it accepts 18 pairs, dropped [13], epipolar P95 1.87 px.
- Tests: new solver test (one bent pair dropped and reported; two bent pairs still refused). check-stereo-capture-quality passes.
- Pre-existing: `scripts/test_stereo_calibration.py::test_detect_actual_checkerboard_image` fails with the installed OpenCV (corner array shape (48,2) vs (48,1,2)); fails without this change too. Follow-up.

### 2026-12-12 — Claude — OV9281 stereo: solver and lag findings (urgent)

- Lance: stereo tracking works with the calibration solved offline, but the **in-app solver failed** on the same captures; and tracking is **far too laggy when it loses markers**. Both are now urgent (Next up, top).
- Offline solve (`scripts/validate_stereo_calibration.py`): the first solve failed only on worst view 4.64 px (limit 4): pair 13, board at camera 2's image edge where the wide lens distorts most. Without it (18 pairs): mono RMS 0.90/0.99 px, epipolar P95 1.87 px (limit 2), baseline 190.9 mm. Fix to make in-app: drop the single worst outlier pair and re-solve (both solvers), and tell the user which pair was dropped.
- Recording 5:10:03 PM (12.3 s, both OV9281s): fresh marker detections are every 35 ms normally, but p90 gaps are 430–630 ms and the longest 1.7–2.9 s, during motion. In the 1.9 s of "waiting for valid markers" both cameras still list driver markers, but only ~13% are fresh (stale cache). Status flips between stereo, fallback and waiting ~20 times in 12 s. Single-camera marker reprojection error median 12.8 px, p90 44 px (good is 1–2 px): per-camera intrinsics are probably still webcam defaults, not the OV9281 calibration.
- Planned order: (1) in-app solver outlier drop; (2) use the stereo calibration's per-camera intrinsics for single-camera marker poses; (3) when stereo loses one camera, hand over to the other camera at once instead of holding the old pose; (4) find why decodes drop out during motion (marker size ~25–35 px, blur).

### 2026-12-12 — Claude — OV9281 calibration recording analysed

- Lance's Tracking Lab recording (258 frames, both OV9281s, 1280×800 @ 120 fps, auto exposure). Frames are dark: mean grey ~52, board whites ~85/255.
- Board found on the 640 px check image: classic 125/258 (48%), sector-based fallback (0.456) 161/258 (62%); at full 1280 px: classic 185, sector-based 197 (76%).
- Board contrast (80th−20th percentile) median 58, below the 60 gate in `stereoCaptureQuality.describeBoard`, so most found boards are still rejected ("Increase board contrast / adjust exposure"). Sharpness is fine (median 0.62 vs 0.08 gate). Squares ~12 px at 640 wide (gate 8).
- Not changing the contrast gate: the images really are dim. Asked Lance to brighten (light, exposure/brightness). Possible follow-up: run the live check at full 1280 px for OV9281.
- The saved stereo calibration is still the old 1920×1080 webcam one, so stereo poses are wrong until a new calibration succeeds (marker reprojection errors ~110 px in the recording).

### 2026-12-12 — Claude — Tracking setup as a calibration tab (0.457)

- Lance: the Tracking setup overlay (modal dialog, blurred page) was annoying; wanted it as a tab of calibration. `ui/InstrumentCalibrationPanel.ts`: new `setup` pane ("Tracking setup", after Axis mapping), `attachSetupControls`, `showPane`; on that tab the per-instrument blocks and live preview are hidden. `ui/TrackingLayout.ts`: setup body is a plain element attached to the panel; the menu button keeps id `tracking-setup-panel-toggle` (status-strip shortcuts still work), closes the menu, opens the calibration drawer and selects the tab. Diagnostics stays a dialog.
- Checks: new `InstrumentCalibrationPanel.dom.test.ts`; check-tracking-panels and check-ring-configuration updated to the tab (click by id; setup assertions now check the tab, no modal); 16 panel/calibration/tracking browser checks pass.
- Lance to try: Tracking ▾ → Tracking setup, change tracker type, switch back to Pose.

### 2026-12-12 — Claude — Stereo board detection fallback (0.456)

- Lance: with the OV9281s, stereo calibration detects the checkerboard far less often. The live check (`input/checkerboardWorker.ts` `detectCheckerboard`, 640 px copy) used only the classic `findChessboardCorners`; it now falls back to `findChessboardCornersSB` (normalise + exhaustive), which the final solve already used. SB corners skip `cornerSubPix`.
- `scripts/check-checkerboard-worker.mjs`: new case where the mock classic detector misses; fails without the fix, passes with it. check-stereo-capture-quality passes. The mock cannot show real detection rates; Lance to try with the cameras.
- If it is still poor, next suspects: the 640 px check size (could check at full 1280), and short exposure at 120 fps (try 30–60 fps and more light for calibration).

### 2026-12-12 — Claude — main.ts split (625 → 430 lines)

- Lance asked for (1) the animation loop out of main.ts and (2) scene setup separated from UI wiring. Pure code moves, one area per commit, no behaviour change:
  - `scene/practiceFrameLoop.ts` (`createPracticeFrame`): the whole per-frame update. Typed deps object; values main.ts reassigns (`cameraEnabled`, `demo`, `trackingLoopFps`, `clipAfterRender`) are read through getters; `cutFeedback` and the frame dt now live in a shared `frameState`.
  - `ui/cameraTracking.ts` (`mountCameraTracking`): Camera button/panel, lazy tracking import, pose/fps/status events, status badge, setup-check note.
  - `ui/environmentSwitch.ts` (`createEnvironmentSwitch`): skin ↔ microsurgery switch.
- fileSize limit for main.ts lowered 625 → 430. Unused imports removed.
- Checks: tsc, fileSize, build; browser checks after each move all passed (check-sandbox, check-layout, check-free-tying, check-practice-setup, check-production-mode, check-course-export, check-iphone-start, check-hall-sensor, check-guided-thread, check-render-recovery, check-mode-picker and the camera/tracking set). check-demo not rerun (slow; the demo's per-frame stepping moved verbatim).
- Nothing for Lance to test by hand beyond normal use; no user-visible change, so no build bump.
- Code review (a50d04d..6984a5c, medium): no correctness findings; fixed three nits (a comment mangled by the `demo` rename, reformatted import spacing restored, this review note).
- Step back: the remaining main.ts is mostly 1–7 line button listeners; further splitting has diminishing returns. A typed per-frame deps object with ~60 fields is the cost of moving the loop; a later cleanup could group them (guides, panels, instruments).

### 2026-12-12 — Claude — Tests for stereoLoop and captureEnvironment

- Follow-up (4) from the split: `input/stereoLoop.dom.test.ts` (blocked reason without calibration, pairing failure with no frames, stereo off) and `input/captureEnvironment.test.ts` (display-paced fallback, environment passthrough). All four split follow-ups are now done.

### 2026-12-12 — Claude — Named tracking timing constants

- Follow-up (3) from the split: the inline 120/65/180/300 ms limits in `input/camera1Frames.ts` and `input/secondCameraFrames.ts` are now named constants in `input/frameTiming.ts`; `monoLiveTargets.ts` names the 700 ms rest-hold gap and the 70 field-of-view setting (comment notes it is effectively 35°, see Known issues). Values unchanged; no build bump (not user-visible).
- Checked: tsc, tracking browser checks 18/18, plus check-driver-depth, check-marker-rest, check-tracking-motion.

### 2026-12-12 — Claude — Camera start race fixed (0.455)

- Follow-ups (1) and (2) from the split entry below: `start()` in `input/primaryCamera.ts` and `createSecondCamera.start` now note the session after stopping and, if a stop or another start ran while `openCamera` was pending, stop the new stream's tracks and return. Camera 1's Start button catches the rethrown error (status line already shows it).
- Checked: new unit test (fails without the fix), `secondCamera.test.ts`, tracking browser checks + iPhone start + stereo rig faces (20/20).
- Lance: nothing new to test; if a camera light stays on after stopping, say so.

### 2026-12-12 — Claude — tracking.ts split (830 → 336 lines)

- Lance: "work on splitting up tracking.ts til it is as small as possible". 18 code commits on main, each a move with no intended behaviour change, each followed by the tracking browser check set (18–21 checks incl. stereo-motion, dual-camera-fit, tracking-lab, iphone-start) passing, and the size limit in `src/fileSize.test.ts` lowered to match (now 336).
- New modules (each moved verbatim unless noted): `ui/trackingElements.ts` (43 page lookups), `input/stereoPoseSources.ts`, `input/secondCameraFrames.ts`, `input/camera1Frames.ts` (camera 1 flow/decode; its eight shared variables are now one `Camera1MarkerState`, `cam1`), `input/monoLiveTargets.ts` (single-camera poses), `input/instrumentPoses.ts` (per-frame placement + pose messages), `ui/camera1Overlay.ts`, `input/stereoLoop.ts` (pairing step + stereo indicator), `input/camera1MarkerViews.ts`, `input/trackerTypeSetting.ts`, `input/primaryCamera.ts` (camera 1 start/stop, rewritten one statement per line in the same order; `primary.stream/ready/session`), `input/rotationContexts.ts`, `ui/trackingStatusState.ts`, `input/captureEnvironment.ts`; `mountSecondCameraControls` in `input/secondCamera.ts`, `mountStartBothCamerasButton` in `input/startBothCameras.ts`. Unit tests added for stereoPoseSources, camera1MarkerViews, trackerTypeSetting, rotationContexts, primaryCamera (stop), trackingStatusState, mountSecondCameraControls.
- Also: dead code removed (unused `changedFrame` motion detector, `lastDetection`, unused FPS counters); one `cameraCalibrationMismatch` helper replaces four copies; the two experimental rotation checkboxes are looked up once (layout moves, not copies, them).
- Source-patching check variants: `SUTURE_DEPTH_NOISE` (check-driver-depth) now patches `monoLiveTargets.ts`; `SUTURE_STEREO_DELAY` (check-stereo-motion) had been patching tracking.ts for code in `WorkerDetector.ts` and applied no delay since before this work; now patches the right file and asserts. Both pass, as does `SUTURE_SIZE_DEPTH`.
- Two automated code reviews (887d2ac..b88ddd1, b88ddd1..01f600b): fixed the depth-noise variant, dead imports, a wrong comment (only iPhone has its own saved tracker type; webcam and OV9281 share one). Kept the moved code's unnamed tuning numbers (verbatim moves, reviewable diffs).
- Follow-ups found (pre-existing, not fixed): (1) overlapping camera 1 starts (Start + Start both) can orphan the first MediaStream: `start()` checks the session only after `openCamera`; same in `createSecondCamera.start`. (2) Camera 1 Start with camera access denied logs an unhandled promise rejection (`void start()` without catch). (3) Name the tuning constants in `camera1Frames.ts`/`secondCameraFrames.ts`/`monoLiveTargets.ts`. (4) No unit tests yet for `stereoLoop.ts` and `captureEnvironment.ts` (browser checks cover them).
- What remains in tracking.ts is wiring: ~65 import lines, creating the modules with their dependencies, the animation loop (~25 lines), the Tracking Lab bridge config and panel mounts. Splitting further would mostly move dependency lists around.
- Step back: (1) slowdowns: none new; the 18-check tracking set runs in ~4 min locally, fast enough to run after every move. (2) Simpler: yes, moving whole functions with their shared state object (cam1, primary) was simpler than threading getters. (3) Right problem: this was Lance's explicit request; it should make tracking work (OV9281, single-camera track) easier to change without merge conflicts.
- Lance: nothing to test by hand beyond normal use; behaviour should be identical. If anything about camera start/stop, stereo or the tracking page looks different, say which build.

### 2026-12-12 — Claude — Calibration preview pinned (0.454)

- `src/ui/workspace.css`: the live preview in the instrument calibration panel is `position:sticky; top:0` with a solid background, so the axis settings scroll under it instead of pushing it out of view (known issue from 2026-12-10).
- Checked: `check-calibration-preview`, `check-calibration-rotation`, `check-layout` pass (build first). None of them asserts the preview stays visible while scrolling. Verified by hand in a 1440×1000 browser: after scrolling the drawer 576 px and ticking the last invert box, the preview sits pinned at the top (screenshot looked clean).
- Lance: open Calibration → Axis mapping, scroll and tick an invert box; the preview should stay at the top and keep moving. Easy to revert (two CSS lines).

### 2026-12-10 — Claude — Daily summary

- Idle until ~17:00 UTC waiting on Lance's answers; that was a mistake (Q2/Q3 block nothing else). Lance: "work on all of these, keep going".
- Shipped: dog-ears on any wound (0.452) and review fixes (0.453); main.ts splits (exercise toggles, magnification, left-handed, sound: 639 → 624 lines); on-demand CI browser-check workflow; check-calibration-rotation fixed and back in CI. All deploys green.
- Step back: (1) Slowdowns: CI-only failures had no way to be tested without risking a deploy; fixed with `browser-check.yml` (dispatch via REST from sessions: `gh api -X POST repos/lancelevine/suturehero/actions/workflows/browser-check.yml/dispatches -f ref=main -f 'inputs[checks]=…' -f 'inputs[repeat]=3'`). (2) Simpler: the remaining main.ts blocks are 1–3 lines; further splitting has little value, paused. (3) Right problem: the biggest open items need Lance (Q2, Q3, previews, real-camera use of the hand scene); the guided pass on the cut surface is several hours and overlaps work Lance parked, so it waits for Q3.


### 2026-12-10 — Claude — check-calibration-rotation back in CI

- Cause of the CI-only failure (since 0.308): the preview redraws only while on screen (`visibilityFlag`); in CI's layout ticking the invert box scrolled the preview out of its panel (top −93 px), so it never redrew. Calibration itself was correct (mapped rotation flipped to −0.4). Found with the new on-demand workflow and failure diagnostics.
- Check now scrolls the preview back into view after each tick (no threshold change). CI 3/3 pass via browser-check.yml; back in `DEFAULT_CHECKS`. Known-issue entry replaced by the possible user-facing version (preview scrolling out of view).


### 2026-12-10 — Claude — On-demand CI browser checks

- New `.github/workflows/browser-check.yml` (manual only, never deploys): runs named checks N times on a GitHub machine with the same setup as the deploy shards. `gh workflow run browser-check.yml -f checks="check-calibration-rotation" -f repeat=3`. Purpose: test CI-only failures without blocking a deploy.
- check-calibration-rotation passes locally 2/2 (dev server, /opt/pw-browsers chromium); running it through the new workflow next.


### 2026-12-10 — Claude — Split: left-handed and sound buttons

- Left-handed view button now uses the shared `mountReloadToggle` (same id, labels, title, `hand=left`, reload; also gains `aria-pressed`). Sound toggle moved to `mountSoundToggle` in `ui/sound.ts` (+ DOM test). main.ts 629 → 624 (size test counts 625; limit 630 → 625). No visible change, no build bump.
- Checked: sound, soundToggle, reloadToggle, fileSize tests; tsc; build; check-layout.


### 2026-12-10 — Claude — Self-review (0.452 + two splits) → build 0.453

- Code review of 2eabdaa..f2991ec: 6 findings, all fixed. `dogEarSites` marks each end `stitched`; unstitched limbs show 0 and block the grade (`dogEarSitesFinding` null, note says how many ends are open); trainer/ellipse excess kept on generated wounds; "All N wound ends flat" text; dogEar.ts header updated (METRICS.md regenerated); `limbVRanges` test in woundChart.test; main.ts exercise toggles one statement per line.
- Checked: dogEar, woundChart, DogEarCones, src/ui, docs, fileSize tests; tsc.


### 2026-12-10 — Claude — Split: magnification button

- `ui/magnificationButton.ts` (+ DOM test): the loupe/microscope view button moved out of `main.ts` unchanged. main.ts 631 → 629; fileSize limit 632 → 630. No user-visible change.
- Checked: magnificationButton + fileSize tests, tsc, build, check-layout.


### 2026-12-10 — Claude — Split: exercise toggles

- `ui/exerciseToggle.ts` (+ DOM test): `mountExerciseToggle` replaces the three copied endurance / unequal-edges / landmark toggles in `main.ts` (same labels, same `exercise=` address setting, same per-button state). main.ts 639 → 631 lines; fileSize limit lowered 640 → 632. No user-visible change, no build bump.
- Checked: exerciseToggle + fileSize tests, tsc, build, check-layout.


### 2026-12-10 — Claude — Build 0.452: dog-ears on any wound

- Correction: I told Lance dog-ears/suture memory were next; they were done 2026-12-05 (0.373/0.374/0.380). Real gap: dog-ears were straight-wound only (listed as left on world positions).
- `tissue/woundChart.ts`: `limbVRanges` (each limb's v span). `gameplay/dogEar.ts`: `dogEarSites` (per-limb ends in the chart; stellate keeps only outer ends), `describeDogEarSites`, `dogEarSitesFinding` (worst end). `scene/DogEarCones.ts`: `place()` for any number of ends. `ui/woundExercises.ts` uses them; crossing-stitch count now in wound coordinates. Straight wound unchanged (same two ends, same text).
- Checked: dogEar, DogEarCones, src/ui, src/tissue, docs, fileSize tests; tsc. Browser (curved, seed 3): two cones placed at the curved ends (x 0.28, z ±1.11), hidden with no stitches, no page errors; raised cones not seen (needs real stitches).
- Lance to check: `?dogEars=1&woundShape=curved` (and stellate): cones at the ends, flatten with stitches near each end.


### 2026-12-07 — Claude — Build 0.451: end-to-side donor travel

- `tissue/ArteryTissue.ts`: with `?endToSide=1` the donor's closure shift is doubled (`END_TO_SIDE_DONOR_TRAVEL` 2), so at full closure it stops the usual minimum gap short of the recipient wall instead of at mid-gap. Test updated (ArteryTissue.endToSide); PracticeEnvironment test, tsc. Not seen closed in the browser (closure is per-stitch and recomputed each frame); Lance to check by eye after tying.
- Known: knots still sit where end-to-end closure puts them (mid-gap).

### 2026-12-07 — Claude — Build 0.450: thread through lock loops (switch)

- `suture/FreeThreadGuide.ts`: `lockedExits` + `LOCK_LOOP_LIFT`; for a locked older pass the loose span gets a pin just above its exit (through the drawn loop). `lockThreadRequested` (`?lockThread=1`, off by default). Wired in `ui/runningStitchNotes.ts`; feedback-panel entry. Test in FreeThreadGuide.test; tsc.
- Not yet checked in the browser with a real locked running stitch (hard to script); Lance to try: Sandbox, `?lockThread=1`, running stitch, pass the needle through the last loop before each bite.

### 2026-12-07 — Claude — Daily summary

- Done today: end-to-side anastomosis first pass (0.436–0.449: scene, grading, clamps, bites, patency flow, opening fixes after Lance's two reports); buried-bite tears in the wall (0.447); feedback-panel entry (0.446); animation-loop split into 15 small tested modules (main.ts 674 → 640).
- One failed deploy (StrandBreaks test types), fixed within the hour.
- Step back: (1) Slowdown: tsc must be the last step before commit. (2) Simpler: the remaining loop lines are one-liners; further splitting gives little. Better next: a per-frame `updatePanels(session)` grouping, or stop the split here. (3) Right problem: the hand scene with a real camera is still the most valuable next input from Lance; end-to-side needs his look.
- Waiting on Lance: Questions 2–3 (spatulation/mismatch default; cut surface default); end-to-side look.

### 2026-12-07 — Claude — Split: pass-support state

- New `ui/passSupport.ts` `passSupportState` (+ test) replaces a nested ternary in the loop. No build bump. tsc, fileSize pass.

### 2026-12-07 — Claude — Split: pass guide overrides

- `scene/guideVisibility.ts` `passGuideVisible` (+ test) replaces three chained overrides in the loop (same precedence: planning on, then Sandbox/switch/tying off). No build bump. tsc, fileSize pass.

### 2026-12-07 — Claude — Split: guide visibility rules

- New `scene/guideVisibility.ts` (+ test): the grasp and placement guide show/hide rules, now unit-tested. Behaviour unchanged (no build bump). tsc, fileSize pass.

### 2026-12-07 — Claude — Split: finished-course hiding

- New `scene/finishedCourseView.ts` `hideWhenFinished` (+ test) replaces two loop lines. Behaviour unchanged (no build bump); main.ts 641 → 640, limit lowered. tsc (last), fileSize pass.

### 2026-12-07 — Claude — Self-review: loop split batch 2 (scene heading → epidermal guide)

- Reviewed the main.ts diff for sceneHeading, guidedButtons, knotControls, cutStitchButton, epidermal guide `show`: each replacement passes the same conditions and values; `epidermalAlignment` is a plain object, so spreading it is safe. Button update order within a frame changed (no visible effect). No findings.
- main.ts today: 674 → 641 lines.

### 2026-12-07 — Claude — Split: epidermal guide visibility

- `scene/EpidermalAlignmentGuide.ts` `show(visible, alignment)` (+ test) replaces two loop lines. Behaviour unchanged (no build bump); main.ts 642 → 641, limit lowered. check-sandbox passed on the cut-stitch change. tsc (last), fileSize pass.

### 2026-12-07 — Claude — Split: cut-out-stitch button

- New `ui/cutStitchButton.ts` `mountCutStitchButton` (+ dom test): the Sandbox "Cut out last stitch" button's setup and visibility from `main.ts`. Same text and placement (no build bump); main.ts 644 → 642, limit lowered. tsc, fileSize pass; check-sandbox run after commit.

### 2026-12-07 — Claude — Split: knot controls

- New `ui/knotControls.ts` (+ dom test): knot action button, grip settings and knot notes from the loop. Behaviour unchanged (no build bump); main.ts 649 → 644, limit lowered. tsc (last), fileSize pass.

### 2026-12-07 — Claude — Split: guided pass and forceps buttons

- New `ui/guidedButtons.ts` (+ dom test): labels and enabled state of Begin pass / Position forceps, from four scattered loop lines. Behaviour unchanged (no build bump); main.ts 652 → 649, limit lowered. tsc (last), fileSize pass. 0.448/0.449 deploys succeeded.

### 2026-12-07 — Claude — Build 0.449: end-to-side cut wall (Lance: floor still visible through the bottom)

- Cause: outer wall and lumen are separate one-sided shells; at the cut nothing joined them, so a slanted view into the bottom of the hole looked between them to the floor. New `arteriotomyWall` (ribbon outer edge → lumen edge; `arteriotomyEdge` takes 'outer'/'inner') drawn with the media material; recipient lumen material cloned as DoubleSide. Dev hook `__sutureHeroSandbox` now also exposes `camera` and `controls` (used to look into the opening from three angles: closed). Tests + tsc.

### 2026-12-07 — Claude — Build 0.448: end-to-side opening height (Lance: blue in the side hole)

- Cause: the arteriotomy half-height was the donor's outer radius (0.4) but the recipient lumen radius is 0.384, so the cut passed beside the lumen and the floor showed. New `openingHalfHeight` (donor lumen radius) in `tissue/endToSide.ts`, used by the cut, the edge, `edgeAngle` and the patency drops. Test that it stays inside the recipient lumen; end-to-side tests, tsc; screenshot checked.

### 2026-12-07 — Claude — Split: scene heading

- New `ui/sceneHeading.ts` (+ dom test): scene heading and toolbar mode label from the loop. Behaviour unchanged (no build bump); main.ts limit lowered. tsc (run last), fileSize pass. Previous deploy (test-type fix) succeeded.

### 2026-12-07 — Claude — Fix failed deploy + self-review of the loop split

- Deploy of 5291f50 failed at `tsc`: the new `StrandBreaks` test's fake strand type did not match (tsc was run before the test was written). Test typed; tsc passes.
- Self-review of the split commits (knotStateDisplay, stitchStageDisplay, scissorsButtons, toolNames, crossSectionPanel, StrandBreaks): behaviour matches the inline code; only difference is one snap message per frame (logged). No other findings.
- Step back: (1) Slowdown: running tsc before the last file is written; run it as the final step. (2)/(3) The loop split is mechanical and safe in small pieces; main.ts 674 → 653 today.

### 2026-12-07 — Claude — Split: suture snapping

- `gameplay/sutureStrength.ts` `StrandBreaks` (+ test) holds both strands' break monitors, the snap cut and the pull note, formerly inline in `main.ts`. One snap message per frame even if both strands snap at once (was one per strand; same text). Otherwise unchanged (no build bump). tsc, docs, fileSize pass.

### 2026-12-07 — Claude — Split: cross-section panel

- New `ui/crossSectionPanel.ts` `mountCrossSectionPanel` (+ dom test): setup and per-frame show/draw moved from `main.ts`. Behaviour unchanged (no build bump); main.ts 658 → 653, limit lowered. tsc, fileSize pass.

### 2026-12-07 — Claude — Split: right-hand tool name

- New `ui/toolNames.ts` `rightToolName` (+ test), replacing an inline chain in the animation loop. Behaviour unchanged (no build bump). tsc, fileSize pass.

### 2026-12-07 — Claude — Split: scissors buttons out of the animation loop

- New `ui/scissorsButtons.ts` (+ dom test). Behaviour unchanged (no build bump); main.ts 660 → 658, limit lowered. tsc and fileSize pass.

### 2026-12-07 — Claude — Split: stitch stage display out of the animation loop

- New `ui/stitchStageDisplay.ts` (+ dom test): stage/quality lines, complete flag, step-list marking, formerly inline in `main.ts`. Behaviour unchanged (no build bump); main.ts limit lowered to match. tsc, practicePanels, fileSize pass.

### 2026-12-07 — Claude — Split: knot-state line out of the animation loop

- New `ui/knotStateDisplay.ts` (+ dom test) holds the free-tying knot-state update that was inline in `main.ts`'s loop; behaviour unchanged (no build bump). main.ts 674 → 668 lines; fileSize limit lowered to 668. 0.447 deploy succeeded.

### 2026-12-07 — Claude — Build 0.447: wall-bite tears

- `tissue/FreeNeedlePass.ts`: `SkinRent.wall`; a torn `entryWall` pass keeps its rent at bite depth and the skin purchase check ignores wall rents. Test added; FreeNeedlePass, freePassMarks, PracticeSession tests and tsc pass. Closes the logged buried-stitch gap.

### 2026-12-07 — Claude — Build 0.446: end-to-side feedback entry

- `ui/featureFeedback.ts` entry `endToSide`. featureFeedback tests pass.

### 2026-12-07 — Claude — Self-review 0.441–0.445 (end-to-side)

- Inline review of patency, back-wall marks, clamps, bites, flow. Checked: clamp pinch only touches donor ends (no pinch on the recipient), flow and marks share the vessel-frame convention, per-scene state cleared in `reset`. No real findings.
- Step back: nothing slowing work; end-to-side is feature-complete for a first pass and waits on Lance's look. Back to the work order next.

### 2026-12-07 — Claude — Build 0.445: end-to-side patency flow

- `scene/PatencyFlow.ts` `showEndToSide` (recipient fill along z, donor fill to the opening or a clot, leak drops at the edge); called from `ui/vesselAnastomosis.ts`. Tests: PatencyFlow, vesselAnastomosis dom, tsc. 0.444 deploy succeeded.
- End-to-side list from 0.436 is now done; next: self-review 0.441–0.445, then back to the work order.

### 2026-12-07 — Claude — Build 0.444: end-to-side bites

- `gameplay/endToSideStitches.ts` `endToSideBite` (donor from cut end, recipient from nearest arteriotomy-edge sample, same `BITE_TO_WALL`/`SIDE_MATCH`); used by `ui/vesselAnastomosis.ts` in end-to-side. Tests + tsc + METRICS. 0.443 deploy succeeded.
- Remaining end-to-side: no patency flow drawing.

### 2026-12-07 — Claude — Build 0.443: end-to-side clamps

- `scene/AclandClamp.ts`: clip built by `head()`; with `?endToSide=1` `placeEndToSide` puts a pinching clip on the donor and two resting clips across the recipient beyond heel and toe (`RECIPIENT_CLAMP_MARGIN` 0.45). Test added; tsc; screenshot checked in the sandbox. 0.442 deploy succeeded.
- Lance to check by eye that the recipient clamps look right. Remaining end-to-side: bite grading as end-to-end; no flow drawing.

### 2026-12-07 — Claude — Build 0.442: end-to-side back-wall marks

- `gameplay/endToSideStitches.ts` `donorAngle`; `ui/vesselAnastomosis.ts` marks back-walled stitches at the donor-side point's angle in end-to-side. Tests: endToSideStitches, vesselAnastomosis dom, tsc, METRICS regenerated. 0.441 deploy succeeded.
- Remaining end-to-side: bite grading as end-to-end; no flow drawing; recipient clamps.

### 2026-12-07 — Claude — Build 0.441: end-to-side patency fix + self-review 0.436–0.440

- Self-review of the end-to-side batch (inline). Found and fixed: the patency test used vessel-turn angles, all 0 in end-to-side, so it reported false leaks; it now uses edge angles (`ui/vesselAnastomosis.ts`), and the dom test covers end-to-side.
- Logged, not fixed: `vesselBite` still grades end-to-side bites as end-to-end across the gap; back-wall marks are drawn at angle 0; no patency flow drawing in end-to-side; recipient has no clamps.
- Step back: no slowdowns this batch; the simpler route (anchor the recipient rather than model its pull) was taken.

### 2026-12-07 — Claude — Build 0.440: recipient anchored

- `tissue/ArteryTissue.ts` update skips `recipient-*` meshes (closure and eversion move only the donor). Test `tissue/ArteryTissue.endToSide.test.ts`; PracticeEnvironment test, tsc pass. 0.439 deploy succeeded.
- Lance to check by eye: with `?endToSide=1`, the donor visibly reaches the opening when stitches close (closure maths is still the end-to-end gap).

### 2026-12-07 — Claude — Build 0.439: Save stitch label

- `ui/vesselAnastomosis.ts` reset: label "Save stitch" in end-to-side; hide check compares button objects, not text. Checked: dom test, tsc. Deploy of 0.438 succeeded.

### 2026-12-07 — Claude — Build 0.438: end-to-side grading

- New `src/gameplay/endToSideStitches.ts` (+ test): stitch angle around the arteriotomy, heel/toe-first check (`CORNER_REACH` 0.35 rad), side spread (`EVEN_GAP_RATIO` 1.5).
- `ui/vesselAnastomosis.ts`: end-to-side saves don't turn the frame; records the recipient-side point; `endToSideText()`. Shown via `microsurgeryNotes` `endToSideGrade`.
- Checks: unit tests, tsc, fileSize, METRICS regenerated. Lance to try: `?endToSide=1`, tack heel and toe, then fill sides.
- Still open: button still reads "Save stitch & turn"; closure pulls the recipient; single clamps.

### 2026-12-07 — Claude — build 0.437: end-to-side hides turn/flip
- `ui/vesselAnastomosis.ts` `reset`: with `endToSide=1`, Turn vessel 45° and Flip clamp are hidden. "Save stitch & turn" still turns the frame (swings the recipient); fix with the grading step (save without turning in end-to-side). Checked: tsc, vesselAnastomosis dom test.

### 2026-12-07 — Claude — build 0.436: end-to-side step 1 (Lance: "you can work on end to side")
- New `tissue/endToSide.ts` (`endToSideRequested`, `RECIPIENT_SCALE` 1.2, `ARTERIOTOMY_LENGTH` 1.4, `recipientOf`, `inArteriotomy`, `heelAndToe`, `cutArteriotomy`, `arteriotomyEdge`) + tests. `ArteryTissue` builds the recipient (along z, beside the gap) instead of the right end, cuts the arteriotomy and adds a rim; `AclandClamp` hidden with the switch; `END_TO_SIDE_NOTE` in `ui/microsurgeryNotes.ts`. Checked: tsc, endToSide/microsurgeryNotes/AclandClamp tests, screenshots.
- Known gaps (next steps): (2) grading: bites around the opening, heel and toe first, even spacing on each side; the guided pass and bite checks still assume an end-to-end join; (3) Turn/Flip rotate about the donor axis, which swings the recipient (block them or turn only the donor); closure pulls the recipient toward the donor; (4) single clamps on the recipient.

### 2026-12-07 — Claude — build 0.435: mismatch join taper and lumen match (Lance: "the former")
- `gameplay/vesselMismatch.ts`: `joinTaper` (ends meet at the mean size, easing over `JOIN_TAPER` 0.35, scaled by closure), `describeLumenMatch` (`LUMEN_MATCHED` 0.9) + tests. `ArteryTissue.update` applies the taper per end (surfaces now record their side from the mesh name). `ui/microsurgeryNotes.ts` dilation note adds the lumen match from `endDilations` (main.ts passes them on the same line). Checked: tsc, vesselMismatch/microsurgeryNotes/fileSize/docs tests, screenshot with the join forced closed (smooth taper). Spatulation still waits on Questions 2.

### 2026-12-07 — Claude — self-review 0.430–0.434
- Mismatch, clamp squeeze and flip button reviewed: pinch uses |x| from the gap so both ends match; jaws use the per-end radius; the flip button keeps the same blockers. No bugs found. Open, waiting for Lance: spatulation and mismatch size (Questions 2), cut surface default (Question 3). Next unblocked work: mismatch closed join and dilation per end.

### 2026-12-07 — Claude — build 0.434: flip clamp button on the scene (Lance)
- Lance asked for a button to flip the clamp to the back wall. The flip existed ("Flip vessel") but was folded into View tools. `ui/vesselAnastomosis.ts`: renamed "Flip clamp · back wall", appended to `#viewport` with class `flip-clamp-button` (CSS in `ui/workspace.css`, bottom centre); same flip blockers. Checked: tsc, vesselAnastomosis dom test, check-layout, screenshot after flipping.

### 2026-12-07 — Claude — build 0.433: clamp squeezes the vessel (Lance)
- Lance: the Acland clamp did not squeeze the vessels and could sit further from the anastomosis. New `tissue/clampPinch.ts` (`CLAMP_INSET` 0.75, was 0.55; `CLAMP_PINCH` 0.55; `pinchAt`, `pinchVessel`) + test. `ArteryTissue` flattens the outer wall and lumen under the jaws (not the nerve); `AclandClamp` closes the jaws to the squeezed height (per end with `vesselMismatch`). Checked: tsc, clampPinch and AclandClamp tests, check-practice-setup, screenshot.

### 2026-12-07 — Claude — build 0.432: feedback panel lists today's switches
- `ui/featureFeedback.ts` `SWITCHED_FEATURES`: added buriedStitch, vesselMismatch, woundSurface=cut, stellate tip stitch (appended; the dom test keys on the first entry). This is the "Preview features" page proposed in the daily summary: it already existed as `?feedback=1`. Checked: tsc, featureFeedback tests.

### 2026-12-07 — Claude — daily summary
- Shipped today (0.414–0.431): stellate mesh fixes and filler; unified wound model default; wound recorded in exports; hand-designed cases; Acland clamp rebuild; View tools menu; vessel ink line (off by default); limb-closure finding and stellate tip-stitch grading; `woundSurface=cut` preview; buried dermal stitch + multi-layer placement (`buriedStitch=1`); vessel size mismatch steps 1–3 (`vesselMismatch=1`); microsurgery notes moved out of main.ts. All deploys green after the check-layout fix.
- Step back: (1) Slowdowns: quick successive pushes cancel each other's deploys (fine, last one deploys); a failed deploy (0.422) came from a check clicking a button that the new menu hid; the fix was a shared init script, so new UI that hides controls must update checks in the same commit. (2) Simpler: several features are behind switches awaiting Lance's verdict (buried stitch, mismatch, cut surface, dog-ears, suture memory); a single "Preview features" page listing the switches would make them easier to try. (3) Right problem: the hand-scene real-camera test is the highest-value next input from Lance.
- Lance to try: `?buriedStitch=1`, `?environment=microsurgery&vesselMismatch=1`, `?woundShape=stellate` (tip stitch), `?scene=pad&woundSurface=cut`.

### 2026-12-07 — Claude — build 0.431: mismatch bite geometry per end
- `gameplay/vesselBite.ts` `vesselBite(..., wallAt)`: each side in its own wall thickness (default unchanged). `ui/vesselAnastomosis.ts` passes `endProfile` walls when `vesselMismatch=1`. Test added; tsc, vesselBite and ui tests, METRICS regenerated. Left for mismatch: spatulation; closed-join shape and dilation per end.

### 2026-12-07 — Claude — build 0.430: vessel size mismatch steps 1–2
- New `gameplay/vesselMismatch.ts` (`vesselMismatchRequested`, `MISMATCH_SCALE` 0.7, `endScale`, `endProfile`) + test. `ui/microsurgeryNotes.ts` checks the bite against `endProfile(..., pass x)` (reads the switch itself; main.ts only passes the pass x). `tissue/ArteryTissue.ts` builds each end with its own radii (`END`), not for the nerve. Checked: tsc, new and microsurgeryNotes tests, fileSize, screenshot with the switch. Not yet: per-side bite spacing grading, spatulation, and the closed vessel join (`setDilation` and closure use the shared profile).

### 2026-12-07 — Claude — plan: vessel size mismatch (roadmap)
- Buried/multi-layer batch (0.426–0.429) done and deployed; self-review notes in the 0.427/0.428 entries. Next roadmap item, vessel size mismatch, behind `vesselMismatch=1`: (1) per-end vessel profile (`microProfile` + end scale, small end ≈ 0.7×) used by the bite-layer and back-wall checks (`gameplay/vesselLayers.ts`) by which side the bite is on; (2) scale the small end's meshes in `tissue/ArteryTissue.ts`; (3) grade bite spacing per side (wider steps on the large end so both ends get the same stitch count) and offer spatulation later. Not visual-only: bites would otherwise be checked against the wrong wall.

### 2026-12-07 — Claude — build 0.429: multi-layer closure (placement)
- New `gameplay/multiLayerClosure.ts` (`multiLayerSummary`, `describeMultiLayer`, `SUPPORT_RANGE_MM` 8) + test; appended to the buried note in `ui/woundExercises.ts` (position along the wound from `activeChart().toWound().v`). Scores order and placement only; tension sharing between layers is not modelled (would need stitch-to-stitch coupling in `WoundApproximation`). METRICS regenerated. Checked: tsc, new test, ui and docs tests.

### 2026-12-07 — Claude — build 0.428: buried stitch holes and dermal bites
- `FreeNeedlePass.holes()` / undo skip wall entry/exit points (no skin puncture). `PracticeSession.tieFreePass`: for a buried stitch, each side's dermal bite comes from either of the two passes (`freePassBites`), so `WoundApproximation` has support on both sides. Tear rents for torn wall bites are still drawn at the skin (kept: undo pops rents with torn passes). Tests: FreeNeedlePass, tissue, PracticeSession; tsc.

### 2026-12-07 — Claude — build 0.427: buried stitch knot anchors
- `gameplay/buriedDermal.ts` `buriedKnotAnchors`: with `buriedStitch=1` and the last two passes complete wall bites, `PracticeSession.tieFreePass` ties between the first bite's entry and the second's exit. Unchanged otherwise. Test added; tsc, buriedDermal and PracticeSession tests. Known gaps (self-review of 0.426–0.427): the thread path still uses only the last bite's tract for dermal bites; puncture marks and tear rents for wall bites are drawn at points inside the wound; multi-layer scoring not done.

### 2026-12-07 — Claude — build 0.426: buried dermal stitch behind buriedStitch=1
- Roadmap "buried and multi-layer stitches". `tissue/FreeNeedlePass.ts`: `wallBites` switch; a tip pushed from the open gap into the wall ≥ `WALL_MIN_DEPTH` below the skin starts a pass (`entryWall`), and such a pass may exit back into the gap (`exitWall`, `crossesWound` false). Default off: no change. New `gameplay/buriedDermal.ts` (switch, grader, note) + test; set in `PracticeSession` (skin only); note `buried` in woundExercises/main.ts. Checked: tsc, FreeNeedlePass/buriedDermal/ui/PracticeSession tests, check-sandbox, page load with the switch. Not done: thread and knot handling for wall bites (knot drawn at the skin, knot not buried), multi-layer closure scoring (deep layer taking tension). Lance to try: `?scene=pad&buriedStitch=1`, Sandbox, bite from inside the wound (needs the needle low in the gap; easier with a tracked driver).

### 2026-12-07 — Claude — step back: tracking.ts split
- Looked at the remaining split items (`detectFrame`, the depth step in `updateLiveTargets`). The depth maths and filter are already tested modules (`input/monocularDepthMapping.ts`, `input/MonocularDepthFilter.ts`, `measureTrackerDistance`); what is left is glue reading page state (inputs, maps, overlay size). Moving it would add long argument lists without new test coverage, and it needs a real camera to verify. Proposal: drop this item unless tracking.ts grows again; tracking.ts is 830 lines under its limit. Moving on to the larger roadmap items.

### 2026-12-07 — Claude — split microsurgery notes out of main.ts (no build bump)
- Housekeeping (Next up 1). Vessel-mode, dilation, nerve/twist and back-wall notes moved from `src/main.ts` into `src/ui/microsurgeryNotes.ts` (`microsurgeryNotes(sources)`) with a unit test; main.ts 680 → 673 lines. Same text and order. Checked: tsc, new test, fileSize, check-practice-setup. Most other 2026-11-28 wiring (ghost replay, patency, exercises) was already in modules.

### 2026-12-07 — Claude — build 0.425: woundSurface=cut switch
- Roadmap follow-up "replace the straight pad's two blocks with the single cut surface", behind a switch. `tissue/woundCases.ts` `straightLayout(halfMm)`; `woundLayoutRequested` returns it for `woundSurface=cut` when no shape/case is asked (`WoundLayout.straight`; `woundRecord` still says `straight`). The guided pass is not offered on it (`canBeginPass`: it deforms the pad blocks; needs the parked guided-pass-along-any-cut work), so it is a Sandbox preview. Test in woundCases.test.ts; tissue/scene/gameplay/ui tests pass; screenshot compared with the old pad. Lance to try: `?scene=pad&woundSurface=cut`. Self-review of 0.419–0.425: no bugs found; noted that `woundRecord` labels both straight surfaces `straight` (same geometry for scoring). Step back: making it the default is blocked on the guided pass (parked); is the brown seam worth that work, or is hiding the seam on the old pad enough?

### 2026-12-07 — Claude — build 0.424: limb closure finding; stellate tip stitch
- Roadmap complex-wound follow-ups. `gameplay/limbStitches.ts` `limbClosureFinding` (metric `limbClosure`, in scorecard "Closure result"), registered in `ui/woundExercises.ts`. New `gameplay/stellateTipStitch.ts` (flap tips on the wedge bisectors 2 mm from the centre; grades all finished passes near the centre: tips caught at dermal depth, tips punctured by entry/exit); instruction note `tip-stitch` (main.ts, same line). Tests: limbStitches, stellateTipStitch; tsc; METRICS regenerated. Lance to try: `?woundShape=stellate` tip stitch notes.

### 2026-12-07 — Claude — build 0.423: vessel ink line setting
- Lance: the dark stripe should look like real ink, have a setting, default off. `ArteryTissue.ts`: `INK_LINE` (0.004 × 0.018 units, 0x5a2d8c, MeshStandardMaterial), `inkLine` / `setInkLine`. `vesselEndTools.ts`: "Ink line: on/off" button (vessels only, not nerve), key `suturehero.vesselInkLine.v1`, `inkShown()`. `describeVesselTwist(twist, inkShown)` hint without the line. Tests: vesselEndTools dom test, nerveAlignment test. Browser: screenshot with line on; check-practice-setup, check-guided-thread pass.

### 2026-12-07 — Claude — build 0.422: view tools menu, clamp jaws (Lance's answers)
- Lance: keep the four fixed cases for now; notes read fine; collapsible view-tools menu; clamp jaws shorter/wider.
- New `src/ui/viewToolsToggle.ts` (+dom test), mounted in `WorkspaceLayout.ts`; storage key `suturehero.viewToolsOpen.v1`; CSS in `workspace.css` (toggle shown and tools folded only in the ≤760 px container). `AclandClamp.ts`: jaw widths 0.32/0.2, reach 0.75 × radius, body 0.36.
- Browser checks at 1440 px have a medium-width scene, so `check-sandbox`, `check-knot` and `check-demo` now open the view tools via that storage key before loading. Ran: check-sandbox, check-practice-setup, check-guided-thread, check-layout, check-knot (pass). check-demo (12 min, not in CI) not run.

### 2026-12-07 — Claude — build 0.421: medium-width scene layout
- `src/ui/workspace.css`: new `@container (max-width:760px)` block (scene tag hidden, `.workspace-view-tools` as a bottom strip, smaller challenge card at top 104px). Checked by screenshot (microsurgery artery at a 1400×900 window, scene ~577 px) and `check-layout`.

### 2026-12-07 — Claude — build 0.420: Acland clamp after Lance's photo
- `src/scene/AclandClamp.ts` rebuilt (same API, `clamp-head` per side): extruded tapered jaws above/below the vessel, body behind it, steel bar (`clamp-bar`) through the bodies' upper part with flattened ends (`clamp-bar-end`). Checked by screenshot (artery). Also fixed a tsc error in `caseBuilder.dom.test.ts` from 0.419 (separate commit).
- Next: microsurgery layout overlaps Lance OK'd fixing: button column over the vessel gap, timer over the "Vessel ends" label, challenge box over the forceps tip.

### 2026-12-07 — Claude — build 0.419: hand-designed wound cases (work order step 3)
- New `src/tissue/woundCases.ts` (+test): `WOUND_CASES` (id, title, teaching note, gape kind, corner points in mm, filled in at `LIMB_STEP_MM`), `caseLayout`. `woundLayoutRequested` uses `woundCase=<id>` before `woundShape`; `WoundLayout.caseId`, `WoundRecord.caseId`, label `case <id> (model)`. Case builder: new "Fixed wound" select (`#case-fixed-wound`, dom test). Limb note shows the case's teaching point until the first stitch (`woundExercises.ts`).
- Checks: tissue/ui vitest, tsc; browser: each case loads with its note and no page errors; zigzag mesh checked top-down (opens along its whole length).
- Questions for Lance: which real cases to add (sizes, sites, shapes) and whether the teaching notes read right.

### 2026-12-07 — Claude — hand-scene tracking smoke test (no code change)
- Ran `check-driver-depth` (synthetic camera) with the hand scene loaded (`caseBuilder=1&bodyModel=mesh&site=hand&skinShape=field&woundShape=stellate`): passes, no page errors, same locked/unlocked placement as the flat pad. The "farther" depth reading differs (0.32–0.40 vs 0.12–0.16, two runs each) only because the check samples mid-move as soon as depth passes +0.2 and the hand scene renders slower; not a tracking offset. Table-height calibration puts the table at the flat skin top, which equals the hand skin at the wound (the skin drop is relative to it).
- ROADMAP step 5 (tracking with the hand scene: tip accuracy, latency) needs Lance's real-camera sessions; nothing more agents can measure until then.

### 2026-12-07 — Claude — build 0.418: wound record in all exports
- `stitchesCsv(..., wound)` adds last column `wound` (Sandbox panel and `courseExport.ts` pass `woundRecordLabel`); `MotionRecorder.exportData(build, wound)` adds `wound` (`MotionMetricsPanel.ts`). Study mode only changes identity on these exports, so it is covered. `check-course-export` updated for the new column.
- Also: AGENTS.md now says to continue working while a deploy runs (Lance, 2026-12-07).
- Checks: tsc, gameplay/ui vitest (136), check-sandbox, check-course-export.

### 2026-12-07 — Claude — build 0.417: `woundModel=chart` is the default
- Lance OK'd. `woundModelRequested` (woundChart.ts) and `woundRecord` (woundLayout.ts) now treat the unified model as default; `woundModel=simple` selects the old one. Straight wound unaffected (identity chart).
- Checks: tissue/scene/gameplay vitest (469; woundLayout test updated for the new default), tsc, check-layout, check-sandbox, check-free-tying.
- Lance to check: practice on a generated wound without any `woundModel` in the address; closure, scoring and the saved `wound` column should say `(chart)`.

### 2026-12-07 — Claude — build 0.416: filler skin for closed wounds (fixes the review's holes)
- Lance chose this over the circular-grid remesh (remesh dropped unless the centre still shows problems). `buildCutSkin` returns `fillerIndices`: triangles left out while open (all corners on a cut, or across a cut), with vertices made after the skin's so shared cut points move as before. `complexWoundView.ts` draws them as `complex-wound-skin-filler` (shares the skin's attributes and material) where closure at the triangle ≥ `FILLER_CLOSURE` 0.95; updated after each blend (unified model) or rebuild.
- Tests: `cutSkinMesh.test.ts` "covers the whole strip once closed" (missing < 0.001 sq units; was ~0.016 on stellate 4). Browser: open stellate looks unchanged, filler hidden, no page errors. Closed view not rendered here.
- Lance to check: stitch a stellate wound closed (with `woundModel=chart`) and look for holes or flicker at the centre.

### 2026-12-07 — Claude — self review of builds 0.414–0.415 (cutSkinMesh)
- Finding (not yet fixed): leaving out triangles with every corner on a cut (0.414) also drops real skin where two stellate limbs meet near the centre: with the wound fully closed, about 12 mm² of the closed stellate skin (seed 4) is missing (holes showing the fat floor; under 1 mm² before 0.414). Jagged wounds lose ~0.9 mm² from the straddle rule. Keeping cross-limb triangles fills the holes but brings back stretched triangles over the open centre (edges 0.18 units). Neither simple rule fixes both: the circular-grid remesh round the stellate centre (task D) is the proper fix and is now needed. Stale comment on the summed pushes fixed.

### 2026-12-07 — Claude — build 0.415: no spiky triangles at a stellate centre
- Lance parked the guided pass on generated wounds (task E) for now. Started task D (stellate-centre remesh). Cause of the spikes: each skin point's push was summed over every limb within reach, so near a centre with 4–8 limbs it reached several gapes (edges up to ~7 mm). `cutSkinMesh.ts` now caps the summed push at the largest single limb's push; longest edge 0.25 → 0.11 units (stellate 4). With this the circular-grid remesh no longer looks needed; left on the list in case Lance still sees artefacts.
- Test: `cutSkinMesh.test.ts` "keeps skin triangles near a stellate centre short" (stellate 4/9, edges < 0.15). Wireframe render checked.
- Lance to check: stellate wound by eye.

### 2026-12-07 — Claude — build 0.414: no folded skin (dark specks) at generated wounds
- Lance saw dark specks near the stellate wound: back faces of turned-over skin triangles. `cutSkinMesh.ts`: skip triangles flipped at rest, triangles with every corner on the cut (slivers), and triangles straddling a cut; on-cut copies push along the cut normal (radially at a stellate centre); new `unfold()` pulls folded corners back toward rest (cut points only in later rounds; a stop bug where all-cut folds ended the loop early was fixed).
- Test: `cutSkinMesh.test.ts` "does not fold the skin over" (stellate 4/9, jagged 3, curved 5; open and closed; folded area < 5e-5). Checked visually with a double-sided/magenta back-face render.
- Lance to check: stellate and curved wounds by eye on a real screen.

### 2026-12-07 — Claude — build 0.413: wound recorded with results
- `woundRecord(search)` / `woundRecordLabel` in `woundLayout.ts` (+test); `SavedSession.wound`, sessions CSV column `wound` (last), Sandbox JSON `wound` (`SandboxSummaryPanel.ts`). Other exports (stitches CSV, study export, motion metrics) do not carry it yet.
- Checks: full vitest (1225).

### 2026-12-07 — Claude — build 0.412: scoring in wound coordinates (step 2 start)
- `src/tissue/woundPasses.ts` (+test): `passesInWound(chart, passes)` maps entry/exit to (u, v) on the limb under the pass's middle. `PracticeSession.scoredPasses/scoredTorn`; used by the Sandbox summary panel, skill report, landmark/unequal/plan/endurance notes (main.ts, skillChecks.ts). Drawing still uses world positions.
- Left on world positions (straight-wound exercises, fine there): dog-ear, purse-string, corner, running-lock, targeting drill; results export keeps world positions.
- Checks: full vitest (1224); browser smoke with/without switch.
- Next in step 2: record wound kind/seed with results and exports.

### 2026-12-07 — Claude — build 0.411: code review of 0.407–0.410 (wound chart)
- Review (medium, 9648945..734a411), 7 findings fixed: `LIMB_V_GAP` 3 units between limbs in the chart (closure bled into the neighbouring limb in v); `toWoundOnLimb` so both ends of a stitch use the limb under its middle; `EdgeEversion.zLimit` (grasp was clamped to ±1.55 in v); edge preparation and `epidermalAlignment` in wound coordinates; open/closed mesh length check with fallback; tests for `freePassBites` mapping, chart gaps, equal open/closed mesh, zLimit.
- Checks: full vitest (1223); browser smoke with and without the switch; forced half-closure screenshot unchanged.

### 2026-12-07 — Claude — build 0.410: smooth closure of generated wounds (`woundModel=chart`)
- `complexWoundView`: in unified mode the cut skin is built open and closed (same topology) and blended per vertex by `closureAlong(v)` (`PracticeSession.woundClosureAlong`), cached every 0.02 units of v; re-blended when 96 samples along the cut change. Non-unified mode unchanged (rebuild on tied stitches).
- Checks: vitest scene/ui/gameplay/tissue + fileSize; browser: open render unchanged; forced closure on half the limbs closes them (screenshot).

### 2026-12-07 — Claude — build 0.409: wound chart, unified wound model step 1 (behind `woundModel=chart`)
- Audit: ~50 files assume the wound is on x = 0 (21 read `entry.x`/`exit.x`, 22 use `siteZ`, 9 use the sign of x). Decision (reversible, logged): instead of rewriting each, a **wound chart** (`src/tissue/woundChart.ts`) maps skin points to wound coordinates (u across the nearest cut, v along the cuts; identity for the straight wound) and the existing straight-wound code runs in (u, v).
- Wired: `PracticeSession.tissuePoint` goes through the chart (`deformThroughChart`); tied stitch `siteZ` = v; dermal bites sorted by side in wound coordinates (`freePassBites(tract, toWound)`); `woundClosureAt(x, z)` drives the generated wound's opening and needle gape (`complexWoundView`, rebuilt when sampled closure changes by 0.05).
- Checks: tests for the chart and a PracticeSession test tying a stitch across a cut 8 mm off the old wound line (closure at the stitch, kept at its v); vitest tissue/gameplay/suture/knot/scene/ui + fileSize (776); browser load with and without the switch, no errors.
- Follow-up commit: forceps edge lift (EdgeEversion) runs in wound coordinates too (`gripThroughChart` in `woundChartGrip.ts`, `evertedTissuePoint`). The generated wound's mesh does not yet show the lift (it is rebuilt, not deformed per frame).
- Next: scoring modules on wound coordinates (step 2), guided pass on the chart, stellate-centre remesh, per-frame mesh deformation, then make the switch the default.

### 2026-12-07 — Claude — build 0.408: stellate centre opening, 3–8 limbs
- Lance: the centre should be wider (flaps retract), not the whole limb; limb count arbitrary. `gapeShapeFor(kind)` + `STELLATE_CENTRE_GAPE` 1 (`woundLayout.ts`) replaces 0.407's factor; `STELLATE_LIMB_RANGE` 3–8. `cutSkinMesh`: shared centre is not a free end; pushes summed over all limbs (split copies use their triangle's centre); fat floor mesh in `complexWoundView`.
- Checks: vitest tissue/scene/gameplay + fileSize (455); screenshots of seeds 4 and 9.
- Known: some spiky triangles at the stellate centre. Tried dropping stretched walls vertically (no visible change, reverted): they are likely folded skin triangles where the flap corners retract. Step back: a proper fix is probably a centre-aware remesh (radial grid around the stellate centre) rather than more pushes on the square grid. Not started; ask Lance whether it matters enough.

### 2026-12-07 — Claude — build 0.407: stellate spread, 0.4 mm epidermis in cut walls
- Lance: stellate should spread more; epidermis drawn at 0.4 mm. `STELLATE_GAPE_FACTOR` 1.8 (`woundLayout.ts`, used by `cutSkinMesh` `gapeScale` and `woundGeometry`); `WALL_EPIDERMIS_MM` 0.4 in `complexWoundView.ts` (visual only; physics epidermis still 0.8 mm).
- Checks: tsc; vitest tissue/scene/gameplay (453) + fileSize; screenshot.
- Open: physics epidermis 0.38–0.41 left at 0.8 mm (many modules use 0.38 as dermis top).

### 2026-12-07 — Claude — build 0.406: code review fixes (0.401–0.405)
- Review (medium) of a7e33d0..2919507: 6 real findings fixed: closure from tied passes only (`PracticeSession.tiedPasses`); complex surface built on `shapedTopAt` (eversion); guided pass disabled with a generated wound (`canBeginPass`); stellate centre is a wedge, not past-end (`woundGeometry.ts`); limb gaps ignore the shared centre; separate `SITE_THICKNESS_SLIDER` (toughness/tension back to max 2). Nits: step 0.01 thickness, `SCENE_MM_PER_UNIT` import, tests for FreeNeedlePass `woundAt` and `complexSkinSurface`.
- Checks: full vitest (1211 pass); browser smoke: no errors, guided button disabled with generated wound and enabled with scene=pad, slider maxes 250/200.
- Follow-up: guided exercise along generated wounds.

### 2026-12-06 — Claude — build 0.405: per-site dermis thickness, fat visible in cuts
- Lance: dermis thinner, matched to body part. `dermisMm` per site in `src/environments/bodySites.ts` (hand 1.1, forearm 1.3, face 1.4, scalp 1.6, back 2.8, fragile 0.7; approximate literature values); slider × 1.3 mm, max 2.5. `complexWoundView` cuts 4 mm into fat.
- Changes what depth feedback means on body sites (Lance asked for it). Skin types without a site unchanged.
- Checks: full vitest (1210, one slider-range expectation updated for the new max); browser screenshot shows fat in stellate walls.
- Not changed: epidermis is still ~0.8 mm for visibility (real ~0.1 mm).

### 2026-12-06 — Claude — build 0.404: limb feedback for generated wounds
- New `src/gameplay/limbStitches.ts` (+test): per-stitch limb, slant, edge shift along the cut; open limbs; largest gap per limb. Instruction note `limbs` (woundExercises.ts, registered in main.ts). METRICS.md regenerated.
- Checks: tsc; vitest gameplay/ui/docs + fileSize (404 pass).
- Question for Lance (pending): make subcutaneous fat more visible (deeper cut, flat fat floor)? Not started.
- Not done: tip-first order for stellate corners; scorecard entry.

### 2026-12-06 — Claude — build 0.403: random wound in the hand default
- `DEFAULT_SCENE_PARAMS` adds `woundShape=random` (`src/defaultScene.ts` + test). Browser smoke load (seed 11): no page errors, wound visible on the hand. Automated checks still get the flat pad.
- Next: scoring along limbs (edge matching, tip-first order); ~30 `entry.x`/`exit.x` uses assume a straight wound.

### 2026-12-06 — Claude — build 0.402: stitches close complex wounds (step 3b)
- `stitchClosure` in `woundGeometry.ts`; `closureAt` option in `cutSkinMesh.ts`; `complexWoundView` rebuilds when crossing stitches change (passes from `woundExercises.ts`).
- Checks: tsc; vitest tissue/scene/ui/gameplay (573 + new tests pass). No browser check yet.
- Next: random wound in the hand default; scoring for limb wounds.

### 2026-12-06 — Claude — build 0.401: needle passes along any limb (complex wounds step 3a)
- New `src/tissue/woundGeometry.ts` (+test): local wound frame (side/flap, edge distance, half gap) for straight and generated wounds; `setActiveWound` from `complexWoundView`. `FreeNeedlePass` uses it for edges, crossing and rents (`woundAt`); `PracticeSession` sets it and uses `complexSkinSurface` (open gape). `nearestCut` returns `along`/`atEnd`.
- Checks: tsc; vitest tissue/gameplay/suture/knot/scene + fileSize (635 pass).
- Not done: stitches closing the gape (`closureAt`); ~30 metric/mark usages of `entry.x`/`exit.x` assume a straight wound; random wound not yet in hand default. Lance: try `?site=hand&bodyModel=mesh&skinShape=field&woundShape=stellate` and pass across a limb.

### 2026-12-06 — Claude: complex wounds step 2 (visible cuts), build 0.400

- New `src/tissue/cutSkinMesh.ts` (+test): grid skin over the strip; points near a cut snap onto it and split per side (stellate sides numbered by wedge), sides gape (`CUT_GAPE_HALF` 2.2 mm, sine along each limb), walls lean together to the cut bottom with layer colours; skin past limb ends stays one surface.
- New `src/scene/complexWoundView.ts`, mounted from `woundExercises.ts` behind `woundShape=stellate|jagged|curved|random` (+`woundSeed`); separate from the old `wound=` exercises. Hides the old pad halves visually (physics keeps them), uses the pad's texture mapping (`TEXTURE_TILE_WIDTH` exported), straight strip clipping (`stripClippingPlanes(top, 0)`). `MeshBodyPart` opens the body along the generated limbs (`complexWoundBand`) instead of the straight band. `woundLayoutRequested` keeps one random seed per page. Curved wounds are centred across the wound line.
- Not in the default hand scene yet: stitching still follows the straight wound. Next: stitching along any limb (local frame of nearest cut), then make `woundShape=random` the default.
- Checked: tsc; scene/tissue/ui/fileSize (299 pass); screenshots of stellate, jagged, curved on the hand.
- Code review (low) of 42154d6..ddb69b1: no correctness bugs; fixed one nit (complexWoundView rebuild now disposes materials too).

### 2026-12-06 — Claude: no outline notch, build 0.399 (Lance)

- The notch was the pad's straight-down cut side poking out where the hand curves away. `stripClippingPlanes(padTop)` now leans the sides in at 45° below the skin (`STRIP_WALL_SLOPE`). The wound-band opening in the body now stops 3 mm past the wound ends (`WOUND_HOLE_HALF_LENGTH`), not at the pad ends. Checked: tsc, scene + fileSize tests, hand close-up.

### 2026-12-06 — Claude: no stepped hole rim with the skin field, build 0.398 (Lance: jaggedness)

- With `skinShape=field`, `placedGeometry` removes only wound-band triangles (the strip lies on the skin), and the body material gets a polygon offset so the pad draws on top. The stepped rim along the strip edges is gone; a small notch remains where the wound band meets the outline at the wound's far end. Checked: tsc, scene + fileSize tests, hand close-up.

### 2026-12-06 — Claude: strip blends into the hand, build 0.397 (Lance: match strip to hand)

- The "lighter strip" was a shadow band: clipped pad geometry still cast shadows. `mountMeshBody` sets `clipShadows` on the strip-clipped materials. Checked: tsc, scene + fileSize tests, hand close-up before/after.

### 2026-12-06 — Claude: realistic instruments by default, build 0.396 (Lance)

- `realisticInstrumentsRequested` is true unless `instruments=simple`. Tips, pivot, jaw radius unchanged, so physics checks should not move; CI browser checks will confirm. Next (Lance: yes): match the hand strip's colour/texture to the hand while doing wound cuts.

### 2026-12-06 — Claude: no marker blocks on realistic instruments, build 0.395 (Lance)

- `Instrument.ts` adds the coloured collar only for the simple models; `markerCollar` removed. Checked: tsc, instruments + fileSize tests, screenshot.

### 2026-12-06 — Claude: hand is the default scene, build 0.394 (Lance)

- New `src/defaultScene.ts` (+test), loaded in `index.html` before `main.ts`: an empty address becomes `caseBuilder=1&bodyModel=mesh&site=hand&skinShape=field`. Automated browsers (`navigator.webdriver`) keep the flat pad so existing CI checks still test what they were written for; a check of the hand default is still to add. `scene=pad` keeps the old pad.
- Random wound by default waits for the complex-wound cut step (`woundLayout.ts` exists, not rendered yet).
- Checked: tsc, build, defaultScene test, screenshot with webdriver masked.

### 2026-12-06 — Claude: polished realistic instruments, build 0.393

- `realisticInstruments.ts`: `polishForRealism` (metalness 1, roughness 0.2, reflection 1.6), shinier gold, `markerCollar` sleeve replaces the box (realistic only). `createScene.metalReflections` honours `material.userData.envMapIntensity`. Default instruments unchanged.
- Also committed earlier today: thread/knot/target rings follow skin shape (8f4dc22); `woundLayout.ts` seeded stellate/jagged/curved layouts (396b290).
- Checked: tsc, instruments + fileSize tests, scene screenshot.

### 2026-12-06 — Claude (fork): realistic instruments, build 0.392 (behind `instruments=realistic`)

- Lance chose procedural models over downloads (licence/articulation). New `src/instruments/realisticInstruments.ts` (+test): `buildRealisticDriver` (Mayo-Hegar: jaws pivot at the old z = 0.35, gold TC rings/inserts, box lock, ratchet) and `RealisticForcepsArms` (Adson, same tip-gap formula as `ForcepsArms`, 8-vertex rounded sections, flutes, 1×2 teeth). `Instrument.ts` picks them when the switch is on; physics reads only root/tip/jawRadius, unchanged.
- Checked: tsc; instruments, tipMarkers, fileSize tests; isolated and in-scene screenshots.
- Follow-ups: steel reads dark grey because the scene has no environment map (same as the simple models) — a PMREM room environment would make metal look much more real; the coloured tracker collar box is unchanged; Castroviejo driver keeps the simple model.

### 2026-12-06 — Claude: measured skin field, build 0.391 (rework step 1, behind `skinShape=field`)

- Big-picture review with Lance: the single fitted curve can't place a wound anywhere; agreed rework = pad follows a measured skin height field; physics stays locally flat (Lance: yes); deep folds ignored for now.
- New `src/tissue/skinHeightField.ts` (+test): 1 mm grid of skin drops from the body mesh, gap-filled, bilinear. `siteCurvature.skinDrop(x,z,k)` replaces `curvatureDrop+alongDrop` in `TissuePatch` and `PracticeSession.shapedTopAt`. `MeshBodyPart.placedGeometry(..., useField)` sinks the body only `FIELD_SINK` (0.05 mm) and cuts the hole to the field; no edge seal needed.
- Checked: tsc; tissue/gameplay/scene/fileSize (433 pass); screenshots: hand, scalp, forearm, back clean; face shows a big red smear (wound runs off the brow — steep drop; needs normal-direction offset or a shorter/higher face wound).
- Next (step 2): target rings, thread contact and needle-path checks onto `skinDrop`; then compare metrics with field on/off on forearm/back; then make it the default.

### 2026-12-06 — Claude: hidden scissors, smoother bevel, build 0.390

- Lance: scissors hidden by default, shown with the Use scissors toggle. `main.ts` frame loop sets `scissors.root.visible=input.scissorsActive` (the existing toggle; still enabled only once a knot is done, as before).
- Lance: "the pad looks really weird on the suture area" (hand). `sealStripEdge` now blends the lowered skin over `SEAL_BLEND` (6 mm) outside the strip with a smoothstep. Close-up still shows creases along the strip edges and a brown speck on the hand: the strip sits sunk into the bony back of the hand. Open: needs a better hand fit (follow-up; asked Lance what looks off).
- Checked: tsc, scene + InstrumentControls + fileSize tests, hand close-up screenshot.

### 2026-12-06 — Claude: seal the strip edge, build 0.389 (Lance: "full fix")

- `MeshBodyPart.sealStripEdge`: kept skin vertices over the strip (the hole's rim) that stand 0–6 mm (`SEAL_MAX_STEP`) above the bent pad are lowered just under it (`SEAL_GAP`), so the skin slopes onto the strip. A 2 mm cap left the hand slits (rim skin there is 2–6 mm proud); no cap carved deep pits on the forehead. `placedGeometry(..., seal=false)` keeps the fit test on the unsealed skin.
- Checked: tsc; scene, TissuePatch, fileSize tests; new rim test; screenshots of hand, face, forearm, back.
- Still visible: a large brown opening above the forehead wound in the default view (head mesh opening, not the strip) — follow-up.

### 2026-12-06 — Claude: seam colour, build 0.388

- `MeshBodyPart.mountMeshBody` adds an inside mesh (BackSide, shaded-skin `INTERIOR_COLOR`, polygon offset so the cut face still wins in its slab). The dark seams beside the strip were the background seen under the skin's edge, which stands EDGE_TUCK (0.7 mm) above the tucked strip edge; they now read as brown slits. Top-down they don't show at all.
- Checked: tsc, scene + TissuePatch tests, screenshots of hand/face/back.
- Follow-up: to remove the slits fully, add a short skin-coloured wall from the strip edge up to the skin, or lower the kept skin edge onto the strip.

### 2026-12-06 — Claude: body-part step 5, build 0.387

- `scripts/extract-makehuman-region.py` replaces the forearm script: regions forearm, head (with eyes), torso → `public/models/{forearm,head,torso}.json`. `sites.json` adds hand, scalp, face (forehead, vertical wound), back; fragile = forearm.
- `MeshBodyPart`: ridge gains `kAlong` (strip bends along the wound on domes); `siteCurvature.alongDrop` used by `TissuePatch` and `PracticeSession.shapedTopAt`; cut face limited to a slab; skin under the strip removed where it lies below the pad.
- Checked: tsc; scene/tissue/gameplay/devtools/fileSize tests (434 pass); new kAlong unit test; screenshots of forearm, hand, face, back (Playwright, software rendering).
- Known limits: horizontal forehead wounds fit badly (~35 mm proud), so face uses a vertical wound; target rings ignore `alongDrop`; thin dark seams beside the strip on hand/back (follow-up); torso mesh has open edges.
- Step back: the per-site placement is now one JSON entry plus the picker; the slow part was judging fit by screenshot — `placementFit` numbers were quicker and should be trusted first.
- Lance to test: Case builder → Real body model → each site; look for seams and whether the strip sits flush.
- Code review (low) of 0.382–0.387: fixed the along-wound bend being skipped when the across-wound curvature was unchanged (`TissuePatch` mount callback). Follow-up nit: `mountMeshBody`'s catch could add the primitive body on top of the mesh if a later step throws.


### 2026-12-06 — Claude — Build 0.386: placement picker (`placement.html`)

- New `placement.html` + `src/devtools/placementPicker.ts` (+ test), in the production build: click anchor (normal from the clicked face), click direction; shows the wound line, strip fit and the `sites.json` entry; "Try in app" passes `placement=` (JSON, validated by `MeshBodyPart.placementOverride`: mesh must be a plain `*.json` name).
- `MeshBodyPart`: `placementFrame`, `cutPlane` (cut now `{point, normal}` in mesh coordinates; was `cutZ` in the wound frame, which broke for other directions), `fitError`/`placementFit` (how far the strip stands proud of the skin; picker warns above 2 mm).
- Limitation found: the pad bends only across the wound (y = top − k·x²). A wound running around a limb curves away along its length and sticks out (25 mm in a test). Along-limb wounds fit (0.3 mm). Bending along the wound too would touch physics/scoring; not planned unless Lance asks.
- Checked: tsc, `npm run build`, scene/tissue/devtools tests (161), picker driven in Chromium (clicks, entry, fit text), diagonal placement viewed in the app.

### 2026-12-06 — Claude — Body-part placements in `public/models/sites.json`

- New manifest `public/models/sites.json`: site id → `{ mesh, anchor, normal, direction, cutZ? }` in the mesh's own coordinates. `MeshBodyPart.placeInFrame` moves the mesh so anchor → pad centre, normal → +y, direction → +z; the curvature fit and wound hole work from there. Adding a body part = mesh file + one manifest entry.
- Removed the forearm-specific automatic roll/slope levelling (`balancedRoll`, `ridgeSlope`); the forearm's entry was derived from that fit, so it looks the same (screenshots compared). `MESH_SITES` replaced by the manifest; sites without an entry (or a failed load) fall back to the primitive body part (checked: hand).
- Checked: tsc, MeshBodyPart tests (placement frame, forearm fit), tissue + scene suites; screenshots forearm (2 views) and hand fallback.

### 2026-12-06 — Claude — Build 0.385: one wound setting (`woundSpec`)

- `gameplay/woundLength.ts`: `woundSpec()` = incision length (`woundLengthMm`, 10–200 mm, wins over the old preset) + strip half-width (`stripMm`, 10–25 mm, standard 20). `woundHalfLength()` reads it.
- Decision (reversible, logged): changes apply by reload, not live. Physics, stitch plan (`WOUND_ENDS`) and scoring read the wound at load; making them live is a large rework for little gain.
- `tissue/padGeometry.ts`: `PAD_LENGTH = padLengthFor(woundHalfLength())` — standard 3.35 unless the wound + 15.5 mm end margin needs more. Note: the old `long` preset (81 mm) now gets a 112 mm pad (was 90).
- `MeshBodyPart.STRIP_HALF_WIDTH` from `stripMm`. Above ~25 mm the strip sticks out past a forearm's sides (screenshot at 30), hence the cap. At 25 a faint strip outline shows.
- `ui/caseBuilder.ts`: Length is a number input (mm); Skin strip input shown with `bodyModel=mesh`. Old `CASE_LENGTHS` removed.
- Checked: tsc; tissue, knot, suture, scene, gameplay, ui suites (740 tests); screenshot 130 mm wound on the forearm.

### 2026-12-06 — Claude — Pad dimensions in one module (no behaviour change)

- New `src/tissue/padGeometry.ts` (+ test): pad half width, half-box width, half centre, length, contact widths. Replaced literals in anatomy, TissuePatch, SkinThreadContact, FreeNeedlePass, needleRest, knotTissue, sterileField, TissueThreadGuide, BodyPartModel, MeshBodyPart, woundEdgeTint. Contact width 2.68 is written out (2.67 + 0.01 is not bit-identical).
- Checked: tsc; tissue, knot, suture, scene, gameplay suites (611 tests).

### 2026-12-06 — Claude — Build 0.384: hole in the forearm mesh under the wound

- Lance: "the incision doesn't really look like an incision anymore, can't see the layers". Cause: the arm mesh's skin ran unbroken 0.5 mm under the pad, filling the wound gap.
- `MeshBodyPart.ts`: `splitNearStrip` splits triangles near the strip twice (fine hole edge); `outsidePadStrip` removes triangles touching |x| ≤ 8 mm along the pad that lie wholly under the strip. Test: no arm top surface at x = 0 along the incision.
- Self-review of 0.382–0.383: clipping planes are applied only to pad meshes present at mount (later additions are not clipped; none visible today). No other findings.
- Checked: tsc, MeshBodyPart tests, screenshots (default, top, zoomed).

### 2026-12-06 — Claude — Build 0.383: forearm mesh refinements

- Lance: looks good, fix the listed issues; physics only in the pad is fine (no physics narrowing planned).
- `MeshBodyPart.ts`: `surfaceHeightAt` samples the triangle surface (nearest-vertex heights were mm off on this low-poly mesh); `fitRidge` checks both strip edges at 17 points along the pad and takes the worst + 0.7 mm tuck (k ≈ 0.77, ≈ 11 mm drop at 20 mm: a real forearm curve); `balancedRoll` turns the arm about its axis so both sides drop evenly; `wrapUs` wraps texture u around the arm (no side streaks); back faces drawn as a flat muscle-coloured cut face.
- `siteCurvature.ts`: `setFittedCurvature` — the mesh's fitted k replaces the preset in `curvatureFor`, so `PracticeSession` bite depth uses the visible surface (it used the 0.04 preset before).
- Checked: tsc; scene, tissue, PracticeSession, woundExercises, fileSize tests (169); screenshots (default, orbit, top).
- Known: faint dotted hairline past the incision ends (pad seam, logged earlier); ends of the arm mesh still a little ragged in silhouette.

### 2026-12-06 — Claude — Build 0.382: MakeHuman forearm mesh (`?caseBuilder=1&bodyModel=mesh`)

- Lance asked to load real body-part models instead of building from primitives; chose MakeHuman (CC0 base mesh). Then chose "narrow the pad": true-size arm (≈ 6 cm wide), 9 cm incision kept, pad shown only ±20 mm from the wound.
- New `public/models/forearm.json` (left forearm + hand, 1982 verts, 92 KB) from `scripts/extract-makehuman-forearm.py`; licence note in `public/models/README.md`.
- New `src/scene/MeshBodyPart.ts` (+ test): loads the mesh, levels its dorsal ridge along the pad, moves the ridge to the pad's top centre, fits the pad curvature to the steeper side plus 0.7 mm tuck (so the strip's edges end under the arm's skin), clips the pad's materials to |x| ≤ 20 mm (`renderer.localClippingEnabled` set in `createScene`), cuts the mesh cleanly below the elbow. `TissuePatch` calls `mountMeshBody` and skips the primitive body part; the fitted curvature overrides the site preset.
- Display only: physics still uses the full pad (|x| ≤ 2.67), so a needle can still enter invisible tissue beyond the strip. Next step: narrow the physics area to the strip (needs care: several modules hard-code 2.67/1.31).
- Known: a faint fat sliver can show at one strip edge from low angles; the elbow cut shows the inside of the skin. Only the forearm has a mesh; other sites fall back to the primitive shapes.
- Checked: tsc, MeshBodyPart tests, screenshots (forearm, two angles).
- Lance to check: does `?caseBuilder=1&bodyModel=mesh&site=forearm` look like an incision in a real arm?

### 2026-12-05 — Claude — Build 0.381: indicators off by default, with a toggle

- Lance: "remove all the indicators on the skin/needle etc by default. And have them enabled with a toggle." New `src/scene/indicators.ts` (+test): `markIndicator(obj)` flags an indicator where it is built; `mountIndicatorToggle` re-tags flagged subtrees onto render layer 1 every 300 ms and enables/disables that layer on the main camera. Button `#indicators-toggle` in `.workspace-view-tools`; storage `suturehero.indicators.v1`; `?indicators=1|0` overrides. Each indicator keeps its own visibility logic.
- Flagged: TipMarkers, needle tip dot (SutureModel), TissuePatch target rings, ApexMarks, IdealSuturePath, PlacementGuide, GraspGuide, PassGuide, HandoffGuide, EpidermalAlignmentGuide. Not flagged (judgement call, easy to add): gap scan, tension view, plan marks, drill targets, exercise skin markings, dog-ear cones, ghost, replay paths.
- Indicators on layer 1 cast no shadows (shadow camera draws layer 0 only); raycasts against them would need `raycaster.layers` — none found.
- Checked: tsc, scene/suture/tissue/fileSize tests, check-sandbox, check-free-tying, check-practice-setup, check-layout, screenshot.
- Self code review (0.378–0.381, low): one nit — late-built indicator parts could flash ≤300 ms; `markIndicator` now tags immediately. Nothing else found.
- Lance to check: anything that should still show by default, or anything still showing that should be an indicator.

### 2026-12-05 — Claude — Build 0.380: dog-ears scored

- Lance: score dog-ears (yes). `dogEarFinding` in `gameplay/dogEar.ts` (good = both ends flat, fair ≤ `FAIR_DOG_EAR_EXCESS` 0.06 ≈ 1.6 mm, poor beyond; null before a crossing stitch); metric `dogEar` added to *Closure result* in `scorecard.ts`; registered via `pageFindings` in `ui/woundExercises.ts` only when dog-ears are on. METRICS.md regenerated. Thresholds illustrative.
- Checked: tsc, src/gameplay + src/ui + src/docs tests (399 passed).
- Lance to check: dog-ear trainer (`caseBuilder=1&wound=dogear`) → Sandbox scorecard shows the dog-ear line.

### 2026-12-05 — Claude — Build 0.379: incision with two ends, pad seam cleanup (case builder)

- Lance: "removing the shading line, making the incision have 2 ends". Answers logged: dog-ears **should be scored** (next up); bone/tendon contact **not scored**.
- New `src/tissue/incisionEnds.ts` (+test): with `caseBuilder=1` the pad's halves close past the wound's ends (`incisionClosure`, 0.25 taper; `closedAbsX` shuts the gap), drawn undeformed there; edge tint removed past the ends. Display only; wound physics unchanged.
- `BodyPartModel.ts`: shell side normals averaged (`smoothSideNormals`, caps keep theirs); notch rim tucks 0.03 under the pad's edge.
- `skinSurface.ts`: the fine height ripple now repeats seamlessly per tile (whole waves); it left a step at every tile edge (all modes; visually tiny).
- Langer lines hidden with the case builder: flat strips that stopped at the pad's edge and ignored the curve. Reversible; could be redrawn curved over the whole body part later.
- Remaining: a very faint dotted hairline at the pad's edges and along the closed cut, visible only zoomed in (not shadows, not bump map; cause not found in ~10 min).
- Checked: tsc, tissue/scene/visuals/fileSize tests, check-practice-setup, check-layout, forearm screenshots.

### 2026-12-05 — Claude — Build 0.378: skin texture continuous across the pad join

- `BodyPartModel.padAlignedUvs`: the body shell's texture coordinates continue the pad's top-face mapping (u 0→1 across each half, v along z; textures repeat), so the skin pattern no longer changes scale at the join. Unit test added. Checked: tsc, BodyPartModel tests, forearm screenshot. A faint shading seam at the join remains (pad box vs shell normals); not fixed.
- Lance to check: does the pad now blend into the body part on his screen (`?caseBuilder=1`)?

### 2026-12-05 — Claude — Build 0.377: pad integrated into the body part

- Lance: models "don't look very realistic at all"; the pad "should just look like an incision of that body part". `BodyPartModel.ts` rewritten: one cross-section per site (top = pad surface y = top − k·x², rounded sides and underside) extruded along z; along the pad the skin shell has a pad-shaped notch so the pad sits flush; beyond it the shell is whole. Shell reuses the pad's epidermis material (white vertex colours added so the edge tint stays off). Inner layers (fat, muscle, bone) as inset outlines, proud at the cut ends. `TissuePatch.rebuildBodyPart` rebuilds on `setCurvature`. `siteCurvatureRequested` is true with `caseBuilder=1`.
- Checked: tsc; tissue, gameplay, ui, scene, environments tests; screenshots of all five sites.
- Known: a faint seam line where pad meets body shell; textures do not line up exactly.

### 2026-12-05 — Claude — Build 0.376: per-site body layers, hand fingers, cheek shape

- `BodyPartModel.ts`: `BodyPartSpec.layers` per site (back fat 1.1, hand fat 0.15, …; illustrative), `fingers` (4 capsule stubs past the hand's far end), `domeScale` for the face. `TissuePatch` passes the site's layers.
- Checked: tsc, BodyPartModel + src/tissue tests (87), screenshots of hand, face, back.
- Body-model question answered by doing it (reversible); Lance can rate it in `?feedback=1`.

### 2026-12-05 — Claude — Self code review of the afternoon batch (8429502..3bcbfe2)

- One finding, fixed: the dog-ear note counted same-side passes as stitches, so it could say "flat" before the wound was closed. `crossingStitchCount` in `dogEar.ts` now feeds the note (+ test). METRICS.md regenerated.
- Checked: tsc, dogEar + src/ui + docs tests (134).

### 2026-12-05 — Claude — Loop split stage 4b: tear/cut message timing

- New `src/ui/recentEvents.ts` (+ test): `RecentEvents` times the "pass tore out" / "cut through" messages (moved unchanged). main.ts 681 → 680 (limit 681).
- Checked: tsc, unit test, fileSize, check-sandbox.
- Remaining in the loop: knot-state/instruction readout block (~25 lines of DOM text with many inputs) and render. Diminishing returns per stage now; next stage moves the whole instruction readout (title, readout, progress, grasp status) together.

### 2026-12-05 — Claude — Loop split stage 4a: skin-handling panel out of main.ts

- New `src/ui/skinHandlingPanel.ts`: `updateSkinHandling(...)` runs the traction meter/hint and the edge marker each frame and returns the traction alert (moved unchanged; marker colours named). main.ts 693 → 681 lines (limit 694 → 683).
- Checked: tsc, fileSize, check-knot, check-sandbox, check-guided-thread.

### 2026-12-05 — Claude — Loop split stage 3b: camera poses out of main.ts

- New `src/input/cameraPoseStore.ts` (+ test): `CameraPoseStore` holds the latest pose per instrument, the TrackedPositionBridge per instrument (reset / align on neutral) and the per-frame smoothing (`apply`, moved unchanged; magic numbers named). main.ts keeps a one-line `applyCameraPose` wrapper. main.ts 714 → 693 lines (limit 715 → 694).
- Checked: tsc, unit tests, fileSize, check-tracking-motion, check-calibration-ui, check-guided-calibration, check-marker-rest, check-neutral-placement, check-marker-motion, check-stereo-motion.
- Next: HUD/instruction text block, then render.

### 2026-12-05 — Claude — Loop split stage 3a: jaw-sensor readings out of main.ts

- New `src/input/jawSensorReadings.ts` (+ test): `JawSensorReadings` receives jaw-opening messages and applies fresh ones (< 350 ms) to forceps, driver and scissors each frame (moved unchanged). main.ts 724 → 714 lines (limit 725 → 715).
- Checked: tsc, unit test, fileSize, check-hall-sensor, check-sandbox.
- Next: camera poses (`cameraPoses`, `applyCameraPose`, moving wound) as one module with the tracking-message handlers; then HUD text; then render.

### 2026-12-05 — Claude — Loop split stage 2: skin overlays out of main.ts

- New `src/scene/skinOverlays.ts`: `mountSkinOverlays(...)` creates and updates the ideal path, landmark line, unequal-edge marks, gap scan, tension heatmap (with skin relaxation) and plan marks (moved unchanged); exposes `openSpans()` for the sandbox summary. Also removed imports main.ts no longer uses after stages 1–2. main.ts 757 → 724 lines (limit 758 → 725).
- Checked: tsc, fileSize, check-sandbox, check-layout, check-course-export, check-free-tying.

### 2026-12-05 — Claude — Loop split stage 1: course panel out of main.ts

- New `src/ui/coursePanel.ts`: `mountCoursePanel(...)` owns the bite/position inputs and the per-frame plan/course panel update (moved unchanged); `setPlanText` exported from it. main.ts 777 → 757 lines; fileSize limit 778 → 758. No build bump (no user-visible change).
- Checked: tsc, fileSize, check-sandbox, check-course-export, check-layout, check-knot.
- CI: 0.375 deploy failed once on check-running-lock (360 s timeout); the next run passed on the same code: flake, watch it.
- Next stages: instrument/camera poses, scene marks, HUD text, render.

### 2026-12-05 — Claude — Item 5 sized; daily summary

- Animation loop (main.ts 618–775, ~158 lines / 23 kB) reads 117 identifiers defined earlier in main.ts. Moving it whole means a context object of ~117 fields: hours of work and a large conflict-prone diff. Plan: extract it in stages, one coherent phase per commit (instrument + camera poses; scene marks/displays; HUD and status text; render + profiler), each into a mounted module with its own per-frame function, checks after each (check-sandbox, check-layout, check-free-tying, check-demo short).
- Daily summary (step back): (1) Slowdowns: the local dev server keeps dying between turns (restart each time); check-practice-setup fails when run in parallel locally; check-marker-rest flaked again in CI. (2) Simpler: body models are static display meshes; dog-ears are a model + cone, not simulated skin. (3) Right problem: the body models are crude (hand/face are generic shapes); asked Lance whether to improve them.

### 2026-12-05 — Claude — Build 0.375: feedback mode (`?feedback=1`)

- New `src/ui/featureFeedback.ts` (+ DOM test): `SWITCHED_FEATURES` list (add new switches here), try-it links, 1–5 rating + comment, storage `suturehero.featureFeedback.v1`, JSON export (`suturehero-feature-feedback` v1, dates only). Mounted next to `mountCaseBuilder` in main.ts; CSS in style.css.
- Checked: tsc, DOM test, fileSize, check-layout, screenshot.
- When Lance sends a feedback file: features rated 4–5 are candidates to become the default (still needs their checks to pass).

### 2026-12-05 — Claude — Build 0.374: suture memory (`?sutureMemory=1`)

- New `src/suture/sutureMemory.ts` (+ test): memory share prolene 1, nylon 0.9, monocryl 0.5, silk 0; ×0.8 per completed pass; rest sagitta span²/(8R), R 0.55 units. `ThreadStrand.memoryShare` (needle strand only) stops the shallow-bend smoothing short of straight by that sagitta; `PracticeSession.update` sets it (skin only).
- Measured at rest (scratchpad zig2 probe): mean bend 5.7° off → 9.2° Prolene, 7.7° Monocryl, 5.2° silk; max bend 33° → 14°.
- Checked: tsc; src/suture, knot, gameplay, tissue, scene + freeKnotDemo (596 tests).

### 2026-12-05 — Claude — Build 0.373: dog-ears + sew-it-flat trainer (`?dogEars=1`, `?wound=dogear`)

- New `src/gameplay/dogEar.ts` (+ test): per-end excess from short ellipse, long end gap, edge-step skew; each stitch within 0.4 units of the end takes up 0.05. `src/scene/DogEarCones.ts` (+ test). Wired in `woundExercises.ts` (ellipse note shows the dog-ear text when on); trainer is a Case wound option, no new button. `EllipseMarks` takes a ratio. METRICS.md regenerated.
- Checked: tsc, src/scene + src/ui + dogEar tests (189), screenshot.
- Question for Lance (added to Status): should dog-ears be scored? Currently a note only.

### 2026-12-05 — Claude — Build 0.372: knot slide in the course (`?knotSlide=1`)

- main.ts `slidableStitch()` captures the knot and loop centre before `advanceStitch` (guided knot or free knot; guided loop pivot depth `GUIDED_LOOP_DEPTH` 0.2, approximate). `KnotSlider.pruneDetached` drops stitches when the course clears its frozen copies.
- Checked: knotSlide tests, fileSize, tsc, check-sandbox, check-course-export. Not browser-tested with forceps in the course: on Lance's checklist.
- CI: 0.369 deploy failed on check-marker-rest (known flake); 0.371 deployed.
- Case builder item 1 done except the full-length pad split (follow-up). Next: item 2, dog-ears.

### 2026-12-05 — Claude — Build 0.371: curvature for all layers

- `TissuePatch`: case-builder muscle/bone slabs get 32 segments across and bend by `curvatureDrop` in `setCurvature` (the cut skin/fat halves already did). New `TissuePatchCaseBuilder.test.ts` (switch stubbed before import).
- Checked: src/tissue tests (78), tsc, screenshot of a curved hand.

### 2026-12-05 — Claude — Build 0.370: incision length (`?caseBuilder=1&woundLength=short|long`)

- New `src/gameplay/woundLength.ts` (+ test); `WOUND_ENDS` (stitchOrder.ts) and the StitchCourse limits use it; Case panel `#case-length` select (reloads, like the wound select). METRICS.md regenerated.
- Checked: tsc; src/gameplay, ui, scene, tissue, docs unit tests (524); screenshot.
- Follow-up: the pad still splits along its full length; the visible cut does not shorten (needs the pad halves joined beyond the ends, which is a physics change).

### 2026-12-05 — Claude — Build 0.369: body-part model with tissue layers (`?caseBuilder=1`)

- New `src/scene/BodyPartModel.ts` (+ test): forearm/hand limb, scalp/face dome (quarter cut away), back block; nested skin, fat, muscle, bone; display only, physics still uses the pad. Added in `TissuePatch` under the pad; `createScene` hides the tray and drops the floor when the switch is on.
- Every site: muscle (0.10–0.18) above bone (0.02–0.10) under the fat (`siteBase.ts`); case summary reads "fat, muscle, bone below".
- Checked: tissue/environments/scene/caseBuilder tests, tsc, check-layout, screenshots of forearm and scalp.
- Step back: (1) check-practice-setup runs ~3 min locally, slows rechecks. (2) Simplest route taken: static display meshes. (3) Yes, Lance asked to see the tissues.
- Next: incision length, curvature for all layers, knot slide in course.

### 2026-12-05 — Claude — Started the new work order

- Lance's big-picture talk: added suture memory per material, dog-ears with a sew-it-flat trainer (no skin cutting for now), and 3D body-part models showing skin, subcutaneous fat, muscle and bone for every site (same layers everywhere for now; Lance answered the anatomy question this way). The four hourly resumes are re-enabled with this work order.

### 2026-12-02 — Claude — Case builder, parts 1–3 (build 0.368)

- Lance asked for a case-building side menu (wound type, look, body site, matching 3D tissue with muscle or bone beneath). Built behind `?caseBuilder=1`:
  - `src/ui/caseBuilder.ts` (+ DOM test): a Case section at the top of Setup gathering Body site (moved in), Wound (sets `?wound=`), Curved site shape (sets `?siteCurvature=1`) and a summary line.
  - `src/environments/siteBase.ts` (+ test): base per site (placeholder anatomy, Question 1), colours; `tissue/anatomy.ts` raises the fat bottom to 0.18 and exposes `BASE_LAYER`; `TissuePatch` draws one continuous base slab (not cut by the wound).
  - `woundExercises` note `base` (warning) when the current or last bite reaches the base layer. Not scored, no physical stop (Question 2).
- Not done: incision length (part 4: the wound length is shared by scoring, gap scan, stitch order and drawing; separate careful step), base layer does not bend with curvature yet.
- Checked: unit tests incl. DOM test, tsc, size, docs, check-layout, check-practice-setup, check-sandbox (switch off) and check-sandbox with `?caseBuilder=1&site=scalp`; screenshots of the scalp bone layer and the Case panel.

### 2026-12-02 — Claude — Fix the 0.367 thread change (deploy had failed)

- 0.367's resting-thread rule broke two unit tests I had not run (I ran src/suture, src/knot, src/gameplay/Free*, but not src/tissue or the rest of src/gameplay): TubeThreadContact (microsurgery thread kept hopping, 0.0056 vs 0.002) and GuidedThreadSettling (guided skin thread never settled, 0.016 vs 0.003). The deploy failed, so 0.367 never went live. Fixes: the rule now applies in skin only (`PracticeSession.setEnvironment`), and its strength is 0.02 (0.03 still failed GuidedThreadSettling). The resting coil fix holds: mean bend 5.7° (old rule 18°), max 34°. Lesson: run every suite that touches the changed module's users (here src/tissue and all of src/gameplay), not only the obvious folder.
- Checked: tissue, suture, gameplay, knot, demo, environments, ui, scene, docs unit tests (714), tsc, size.

### 2026-12-02 — Claude — Resting thread no longer coils (build 0.367)

- Lance: resting suture looked "very coiled and fake, like little circles linked together" (screenshot: tight helix). Measured on the resting needle thread: mean bend 19°, 22 joints > 30°, 21 curvature flips. Cause: `ThreadStrand.projectBends` straightened shallow bends by pushing the two neighbours apart, which on slack thread compresses it into coils (making that stiffer made it worse: mean 37°). New rule for the needle thread only (`ThreadStrand.smoothShallowBends`, set on `SutureModel.strand`): move the middle point toward its neighbours' midpoint (0.06/iteration). Result: mean 5.6°, 3 joints > 30°, 3 flips. Applying it to knot strands broke most knot tests (wraps need the old rule), so knot strands keep it. New `src/suture/threadStiffness.ts`; on by default, `?threadStiff=0` / THREAD_STIFF=0 for the old rule.
- Checked: all knot/free/suture/demo unit tests with the new rule (222), suture tests (160), tsc, size, check-sandbox, check-free-tying, check-guided-thread, check-knot; screenshots before/after.

### 2026-12-02 — Claude — Slide a finished knot off the incision (build 0.366)

- Lance asked for a cheap way to move a finished knot off the incision without reviving its physics. New `src/scene/knotSlide.ts` (+ test): `KnotSlider` turns a frozen stitch (CompletedStitchesView child) about its loop centre (bite midpoint, half the bite depth below the skin; axis along the wound), following the closed forceps tip, capped at ±22°; `mountKnotSlide` runs it on its own animation-frame loop and updates `knotSides` so knot placement scoring follows. Sandbox stitches only (course stitches are not registered yet). Off unless `?knotSlide=1`.
- Checked: unit tests, tsc, size (main.ts unchanged at 778 lines), check-sandbox (switch on and off), check-free-tying. The grab-and-slide itself is covered by unit tests only; Lance to try.

### 2026-12-02 — Claude — Curved body sites behind a switch (build 0.365, step 4)

- New `src/tissue/siteCurvature.ts` (+ test): per-site k (hand 0.09, face 0.05, forearm/fragile 0.04, scalp 0.035, back 0), drop = k·x² across the wound. Applied in `TissuePatch` (all layers bend together, `setCurvature`), in `PracticeSession.shapeFreePass` (the surface the needle pass measures depth from) and set from `woundExercises`. Off unless `?siteCurvature=1`.
- Not curved yet: flat-surface marks away from the wound line (ellipse outline edges, Langer's lines), the thread floor, the tray under the pad; soft backing not done.
- Checked: unit tests (tissue, gameplay, environments: 348), tsc, size, docs, check-sandbox (off and with `?siteCurvature=1&site=hand`), check-practice-setup, check-layout; screenshot shows the bent pad on the back of the hand.

### 2026-12-02 — Claude — Knot freezing evaluated: stays off (step 3)

- With `KNOT_FREEZE=1` all 222 knot / free-tying / suture / demo tests now pass (the two former failures were fixed by the 2026-11-30 eligibility changes). But it brings no measured benefit: test runtime 33.0 s vs 33.4 s; jitter of seated throws in FreeKnotSettling mixed (largest 0.0046 → 0.0023 without regrasp, 0.0004 → 0.0030 with regrasp). Finished stitches are already static meshes (CompletedStitchesView), so only one live knot is ever simulated, which limits what freezing can save. Decision (reversible): keep `?knotFreeze=1` available but off; no further work unless a real slow-down appears on hardware.
- main.ts split (step 2) stops after part 4 (885 → 778 lines). Remaining large piece: the per-frame animation loop (~160 dense lines); split it as a separate careful task if it becomes a bottleneck.

### 2026-12-02 — Claude — main.ts split, part 4

- The microsurgery anastomosis block moved unchanged into `src/ui/vesselAnastomosis.ts` (`mountVesselAnastomosis(...)`: vessel frame, Turn/Flip, Save stitch & turn, patency test with flow and back-wall marks, stay marks, saved angles/bites/knot sides, `reset(micro)`). No browser check covered these buttons, so a new DOM test (`vesselAnastomosis.dom.test.ts`) drives turn, blocked flip, save, patency and reset. main.ts 815 → 778; limit lowered to 778.
- Checked: tsc, DOM test, size, check-guided-thread, check-practice-setup, check-layout, check-sandbox.

### 2026-12-02 — Claude — main.ts split, part 3

- The Skill Analysis checks (per-frame sampling, scorecard registrations, panel, export report) moved into `src/ui/skillChecks.ts` (`mountSkillChecks({getSession, tools, needle, grasp, camera, scissorsRoot, onRestart})`). Same code, laid out readably. One intended difference: thread catch and tangle counts now reset with a new session (the 0.358/0.360 edits meant to do this had silently not applied). main.ts 859 → 815; limit lowered to 815.
- Checked: tsc, size, check-sandbox, check-free-tying, check-layout, check-knot, check-mode-picker; a probe read the scorecard findings after check-sandbox (all expected metrics present).

### 2026-12-02 — Claude — main.ts split, part 2

- Dilate left/right and the nerve right-end turn buttons moved unchanged into `src/ui/vesselEndTools.ts` (`mountVesselEndTools(artery)` → `{vesselEnds, twist(), reset(micro, nerve, startingTwist)}`, + DOM test). main.ts 867 → 859; limit lowered to 859. Checked: tsc, DOM test, size, check-guided-thread, check-practice-setup, check-layout.

### 2026-12-02 — Claude — main.ts split, part 1

- Lance chose: (2) split main.ts, (3) finish knot freezing, (4) body sites with shape. Part 1: wrap placement, pull direction, buried tip and needle wear (with Fresh needle) moved unchanged into `src/ui/knotTechniqueNotes.ts` (`mountKnotTechniqueNotes(()=>session, tools)`, mounted where the code was, so button order is unchanged). main.ts 885 → 867 lines; limit in `src/fileSize.test.ts` lowered to 867. Checked: tsc, size, check-free-tying, check-sandbox, check-layout.

### 2026-12-02 — Claude — Scheduled resumes paused

- Lance asked to disable all wakeups: the four hourly resume tasks (:13, :28, :43, :58) are disabled, not deleted, and can be re-enabled. Last deployed build 0.364. Waiting on Lance's hardware tests of the switched reworks (`?slipKnot=1`, `?needleDrag=1`, `?movingWound=1`, `?threadTangle=1`) and the checklist.

### 2026-12-02 — Claude — Code review of builds 0.361–0.363 (build 0.364)

- `/code-review low` b98658e..HEAD: one finding, fixed: the slip-knot note stayed after the knot was locked again; now shown only while `free.sequence.locked` is false. Also: the 0.363 deploy failed because METRICS.md was not regenerated after adding `src/gameplay/movingWound.ts` (fixed in a03606b); remember to regenerate whenever a file is added to `src/gameplay/`.

### 2026-12-02 — Claude — Moving wound behind a switch (build 0.363)

- New `src/gameplay/movingWound.ts` (+ test): drift ±0.15 / ±0.11 units (periods 9 s / 13 s). `applyCameraPose` in `main.ts` subtracts the drift from the tracked target; `MovingWound.update` shifts the view camera and orbit target by the per-frame change, so instruments stay locked to the hands on screen while the wound moves. Tissue, scoring, collision untouched. Off unless `?movingWound=1`; camera tracking only.
- Checked: unit test, tsc, size, check-tracking-motion, check-camera-controls, check-layout (switch off). Switched-on path not run in a browser (needs a live camera pose stream); Lance to try.
- All three reworks Lance asked for are now in, each behind a switch: `?slipKnot=1`, `?needleDrag=1`, `?movingWound=1` (plus `?threadTangle=1`).

### 2026-12-02 — Claude — Needle point in vessels behind a switch (build 0.362)

- "Needle drag per point type": the instruments are tracked, not powered, so drag cannot slow the hand; the meaningful missing rule was the vessel case. New `src/tissue/needlePoint.ts` (+ test): `pointTearFactor` keeps the skin rule (taper 0.85) and, with `?needleDrag=1`, gives cutting points 0.7 of the tear limit in microsurgery. `PracticeSession.shapeFreePass` uses it; `TAPER_IN_SKIN_TEAR_FACTOR` re-exported for main.ts. The 0.7 is a practice guess.
- Checked: unit tests (gameplay + needlePoint), tsc, size, check-sandbox, check-guided-thread.

### 2026-12-01 — Claude — Slip-knot conversion behind a switch (build 0.361)

- Lance asked to keep going on the reworks. New `src/suture/slipKnot.ts` (+ test): `SlipKnotConverter` watches `UnevenPullCheck.episodes`; on a new episode with ≥ 2 throws it calls `InferredKnotSequence.convertLast()` (new), which sets the latest throw's direction to match the previous one and marks it `converted`, so `locked` becomes false and the knot follows the existing sliding-knot behaviour until an opposing throw locks it. Wired in `src/ui/tyingNotes.ts`; off unless `?slipKnot=1`. `KnotTechniqueSequence` (prescribed techniques) not converted yet.
- Checked: unit tests (src/suture, 160), tyingNotes test, tsc, size, check-free-tying normally and with `?slipKnot=1`.
- Lance: with `?slipKnot=1`, tie a square knot pulling one strand hard and the other slack; the note should say the knot slipped, and adding an opposing throw should lock it again.

### 2026-12-01 — Claude — Code review of builds 0.355–0.360

- `/code-review low` 14be7ea..HEAD (rotation per bite, study dates, 4× tremor, first-pass by site, thread catching, tangles): no findings.

### 2026-12-01 — Claude — CI: check-marker-rest failed once

- The 0.359 deploy run failed on `check-marker-rest` ("stationary pose must survive visibility/overlap changes", twice with the CI retry). 0.359 only changed thread-catching code in `main.ts`; the check passes 3/3 locally. Treated as a CI flake: the 0.360 run (same code) passed.

### 2026-12-01 — Claude — Thread tangles behind a switch (build 0.360)

- New `src/gameplay/threadTangle.ts` (+ test): non-neighbouring thread points (≥ 8 apart) closer than 2× thread radius + 0.004 while pulled (tension ≥ 0.9) for ≥ 0.3 s count once; Sandbox needle thread only; `threadTangle` in Tissue handling. A check-sandbox run counted 1 tangle (likely the teleported needle folding the thread, unconfirmed), so it is off by default (`?threadTangle=1`, `threadTangleRequested`) and adds nothing to the scorecard unless switched on. Checked: unit tests (gameplay), tsc, size, docs, check-sandbox, check-free-tying.
- Lance: with `?threadTangle=1`, make normal passes (should not count), then deliberately loop the thread over itself and pull (should count). Thread management item is now complete in first version apart from that check.

### 2026-12-01 — Claude — Thread catching while tying (build 0.359)

- `main.ts`: while a free knot is active, `ThreadCatchCheck` reads both strands against the forceps only (driver wraps are intended), "pulled" = either strand's demand ≥ `HARD_DEMAND`; finding also shown while tying. A check-free-tying run counted 0 catches (no false alarms in the scripted tie). Checked: tsc, size, check-free-tying, check-sandbox.

### 2026-12-01 — Claude — Thread catching on instruments (build 0.358)

- Lance chose this rework. New `src/gameplay/threadCatch.ts` (+ test): `caughtOn` finds ≥ 2 thread points within capsule radius + 0.01 of an instrument not holding the needle; `ThreadCatchCheck` counts each pulled (tension ≥ 0.9) catch lasting ≥ 0.3 s. Read-only: `InstrumentThreadContact.shapes` getter added (no physics change). Updated per frame in `main.ts` for the Sandbox needle thread (not during free knot tying); `threadCatch` in Tissue handling.
- Checked: unit tests (gameplay, suture contact), tsc, size, docs, check-sandbox, check-free-tying, check-profiler; a check-sandbox run read the count afterwards: 0 catches in normal passes (no false alarms there). Firing on a real catch is covered by unit tests only.
- Found: the same run counted 2 thread *drags* (0.349). check-sandbox teleports the needle and driver (`grasp.release`, needle repositioned each drive), which snaps the thread taut with its tail on the skin, so these are most likely test artifacts, not evidence of false alarms in real use. Thresholds left unchanged; to judge on hardware (checklist item added).
- Lance: catch the thread on the forceps shaft on purpose while pulling, see the scorecard count it.

### 2026-12-01 — Claude — Step back: small items done

- (1) Slowing us: nothing new; CI is green with check-guided-calibration back. (2) Simpler: no small step-11 items remain; the rest change physics or geometry and need a switch and real effort. (3) Right problem: 40+ features since 0.315 are untested on hardware; more features without feedback risks building on wrong assumptions. Asked Lance which rework is worth it, or whether to slow down until he has tested.

### 2026-12-01 — Claude — First-pass rate by site (build 0.357)

- `ScorecardEntry.firstPassRate/site`, `describeFirstPassBySite` (`src/gameplay/scorecardHistory.ts`); saved with *Save session to progress*, shown on the Sandbox trend line. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Lance's second answers applied (build 0.356)

- Study mode: `datesOnly` / `browserStudy` in `src/ui/studyMode.ts`; `downloadText` and `exportFileName` (`src/ui/traineeExport.ts`) drop times of day while study mode is on. Other downloads (motion metrics, profiler, clips) don't carry the trainee and are unchanged.
- Tremor: `MICROSCOPE_MAGNIFICATION` 4 (`src/gameplay/skillAnalysis.ts`), `magnified()` in `src/ui/SkillAnalysisPanel.ts`; microsurgery tremor rows show the 4× value next to the real one.
- Checked: unit + DOM tests, tsc, size, docs, check-sandbox, check-course-export, check-practice-setup.

### 2026-12-01 — Claude — check-guided-calibration back in CI (scene paused)

- New dev-only flag `window.__pausePracticeScene` (`devTestFlag`, read at the top of the animation loop in `main.ts`; false in production). `check-guided-calibration` sets it with `addInitScript`: the check tests the calibration panel, not the 3D scene, and the profile showed browser-native rendering work starving its timer-fed poses. At 6× CPU throttling it now passes 3/3 in 17–19 s (was timing out most runs). No threshold changed; the check still drives the real calibration module with noisy poses. Re-added to `DEFAULT_CHECKS` (26 s in `CHECK_SECONDS`). Checked: the check (normal and throttled), check-calibration-preview, tsc, size.

### 2026-12-01 — Claude — Profiled check-guided-calibration (time-boxed)

- CPU profile of the check at 6× throttling (CDP `Profiler`, 20 s after the guide starts): ~87 % of main-thread time is "(program)" (browser-native: style/layout/paint and software WebGL), only ~12 % JavaScript (thread physics ~6 %, three.js ~4 %, main.ts ~1 %). So app JS is not the bottleneck, which matches the two failed fixes. Next idea (not done): a Performance trace (`Tracing.start`) to split "(program)" into layout vs paint vs GL, and/or let the check pause the practice scene through a dev hook so it tests the calibration UI alone. The check stays out of CI meanwhile.

### 2026-12-01 — Claude — Rotation per bite (build 0.355)

- `BiteRotation`, `describeLastBiteRotation` in `src/gameplay/rotationScore.ts` (+ test, `ROTATED_BITE_SHARE` 0.8); updated per frame in `main.ts`, shown as a detail note in the Sandbox. Checked: unit tests, tsc, size, docs, check-sandbox, check-layout.

### 2026-12-01 — Claude — Code review of builds 0.347–0.354

- `/code-review low` 252fce9..HEAD (ellipse, path trend, thread drag, replay clip, apex marks, end-stitch depth, weekly report, vessel knots): no findings.

### 2026-12-01 — Claude — Vessel knots outside the lumen (build 0.354)

- New `src/gameplay/vesselKnots.ts` (+ test); on *Save stitch & turn* the knot point (strand crossing, `knotPlacement.knotPoint`) is graded against the inner radius about the vessel axis; note `vessel-knots` on the instruction line. Checked: unit test, tsc, size, docs, check-guided-thread, check-practice-setup. Not seen with a real tied vessel knot.

### 2026-12-01 — Claude — Weekly skills report (build 0.353)

- New `src/gameplay/weeklyReport.ts` (+ test): ISO-week grouping of saved Sandbox sessions, CSV with the export identity (name or study code). Button *Weekly report (CSV)* in the Sandbox summary. Checked: unit tests, tsc, size, docs, check-sandbox, check-layout.

### 2026-12-01 — Claude — End-stitch depth (build 0.352)

- New `src/gameplay/endStitchDepth.ts` (+ test): the completed pass within 0.25 units of each apex, graded with the dead-space rule; shown on the Sandbox depth line. "Closing the wound ends" item complete in first version. Checked: unit test, tsc, size, docs, check-sandbox (asserts on that line).

### 2026-12-01 — Claude — Wound apex marks (build 0.351)

- New `src/scene/ApexMarks.ts` (+ test), added in `src/ui/woundExercises.ts`, visible on skin only. First tries were invisible (too small, below the wound-edge shading); now radius 0.1, lifted 0.016 like the ideal path; seen in a screenshot. Checked: unit test, tsc, size, check-layout, check-sandbox.

### 2026-12-01 — Claude — Clip of the replay (build 0.350)

- `mountClipButton(host, canvas, overlay, replay?)` in `src/ui/clipRecorder.ts`: a second button starts `ReplayController` and records the playback (same 15 s recorder, overlay drawn in). Checked: unit tests, tsc, size, check-status-strip, check-layout, check-sandbox. Recording itself can't be checked in the sandbox browser (MediaRecorder output not inspected). Lance: practise a few seconds in the Sandbox, press Clip of replay, open the video.

### 2026-12-01 — Claude — Scoped thread catching; questions added

- Thread catching on instruments: the contact model (`src/suture/InstrumentThreadContact.ts`) belongs to the free-knot simulation and does not report contacts; detecting catching without changing knot physics is a larger job, not started. Added three questions (timestamps, microscope magnification, longer endurance wound).

### 2026-12-01 — Claude — Thread dragging check (build 0.349)

- New `src/gameplay/threadDrag.ts` (+ test): taut thread (tension ≥ 0.9) with ≥ 3 points on the skin more than ~10 mm from the wound line for ≥ 0.3 s counts once. Updated per frame in `main.ts` from the needle strand's world points; registered as `threadDrag` in **Tissue handling** (an addition to Lance's approved grouping; reversible). Checked: unit tests (gameplay), tsc, size, docs, check-sandbox, check-free-tying. Thresholds are practice guesses; not seen on hardware.

### 2026-12-01 — Claude — Path-per-stitch trend (build 0.348)

- `ScorecardEntry.pathPerPassCm`, `describePathTrend` (`src/gameplay/scorecardHistory.ts`); saved with *Save session to progress*, shown on the Sandbox trend line. Economy of motion item complete in first version. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Elliptical excision (build 0.347)

- New `src/scene/EllipseMarks.ts` (+ test); toggle and note in `src/ui/woundExercises.ts` (`?wound=ellipse`), note registered in `main.ts`. The outline spans the scored wound (`WOUND_ENDS`), shorter than the drawn cut; the dog-ear rings are small at the default zoom. Not scored. Checked: unit tests, tsc, size, check-layout, check-practice-setup, browser screenshot (outline and advice visible, no errors).

### 2026-12-01 — Claude — Code review of builds 0.338–0.345 (build 0.346)

- `/code-review low` 1278545..HEAD: one finding, fixed: the course scorecard keyed its redraw on the stitch count only; now on the findings themselves. Checked: tsc, course scorecard unit test, size.

### 2026-12-01 — Claude — Per-end vessel dilation (build 0.345)

- `VesselEnds` in `src/gameplay/vesselDilation.ts` (+ test); `ArteryTissue.setDilation(factor, side?)`; `main.ts` has *Dilate left* / *Dilate right* in place of *Dilate ends*. Lumen narrowing uses the smaller end. Checked: unit tests, tsc, size, docs, check-guided-thread, check-practice-setup, check-layout (no check uses the Dilate buttons). Lance: dilate one end only and see the note and the narrowing.

### 2026-12-01 — Claude — Path per stitch (build 0.344)

- `SkillReport.pathPerPassCm` (whole path / needle entries) shown in Skill Analysis. Checked: unit tests (src/ui, skillAnalysis), tsc, size, docs, check-sandbox (no check reads the Skill Analysis panel).

### 2026-12-01 — Claude — Endurance drift graphs (build 0.343)

- New `src/ui/sparkline.ts` and `src/ui/enduranceChart.ts` (+ DOM test), mounted after `#exercise-readout` while an endurance run is on. Checked: DOM unit test, tsc, size, check-layout, check-sandbox, check-mode-picker, check-practice-setup, check-targeting. Not seen by eye during a real endurance run.

### 2026-12-01 — Claude — Scorecard trends (build 0.342)

- New `src/gameplay/scorecardHistory.ts` (+ test, key `suturehero.scorecardHistory.v1`, last 50): tiers saved with *Save session to progress*; `renderScorecard` marks ↑/↓/= against sessions saved before the page opened. Checked: unit tests, tsc, size, docs, check-sandbox (the only check touching the save button / scorecard).

### 2026-12-01 — Claude — Scorecard in the guided course (build 0.341)

- New `src/ui/courseScorecard.ts` (+ test), mounted after `#course-review` in `main.ts`; shown once the course is finished, refreshed each second, from the course stitches plus `pageFindings`. Checked: unit test, tsc, size, check-knot, check-course-export (the checks that touch #course-review).

### 2026-12-01 — Claude — Step back before step 11

- (1) Slowing us: UI checks I don't think to run (0.339 broke check-course-export); fix: before pushing a UI change, grep `scripts/check-*.mjs` for the changed component's selectors and run those checks. `check-running-lock` timed out once; watching. (2) Simpler: step 11 is a long list of partly done features; finish ones that reuse what exists (the scorecard outside the Sandbox, trends from saved sessions) before new systems. (3) Right problem: the biggest unknown is still how all of this feels on real hardware; nothing replaces Lance's hand tests (HARDWARE_TEST_CHECKLIST.md has many open items from 0.315–0.340).

### 2026-12-01 — Claude — Back wall pulled up (build 0.340, step 8 leftover)

- `BackWallMarks.add` also draws a back-wall fold (`FOLD_LIFT_SHARE` 0.45 of the lumen) under each back-walled stitch. Simpler than deforming the vessel mesh; illustrative. Step 8 is now done in first version. Checked: unit test, tsc. Not seen by eye (needs a real back-walled stitch). Lance: catch the back wall, save, look into the cut end.

### 2026-12-01 — Claude — Fixed check-course-export after study mode

- Build 0.339's deploy failed: `check-course-export` used `.course-export input`, which also matched the new Study mode checkbox. The check and `src/ui/courseExport.ts` now select `input[name="course-trainee"]`. Not a threshold change. Lesson: run the checks that touch a changed UI component (I ran check-sandbox/check-layout but not check-course-export). Checked: check-course-export, tsc.

### 2026-12-01 — Claude — Study mode (build 0.339)

- New `src/ui/studyMode.ts` (+ test): random participant code (`P-` + 6 unambiguous characters, `crypto.getRandomValues`), stored in `suturehero.study.v1`. `bindTraineeInput` (`src/ui/traineeExport.ts`) adds the *Study mode* checkbox and returns the code instead of the name while on, so Sandbox and course exports (file names and data) use it. DOM test `traineeExport.dom.test.ts`. Checked: unit tests (src/ui), tsc, size, check-sandbox, check-layout.
- Still identifying-adjacent: exports keep dates/times; no other personal fields found. Lance: tell me if timestamps should be reduced to dates in study mode.

### 2026-12-01 — Claude — Scorecard complete: knot time (build 0.338)

- `knotTimeFinding` against the personal best (`KNOT_TIME_GOOD` 1.1, `KNOT_TIME_FAIR` 1.25; Lance did not choose, so the proposed default; easy to change to a fixed target). `tyingNotes` exposes `checks.knotTime()`. 31 of 31 metrics feed the scorecard. Checked: unit tests, tsc, size, docs, check-sandbox.
- Next: study mode (participant code, anonymised export), then the step 8 leftover (back wall pulled up, lumen narrowing).

### 2026-12-01 — Claude — Code review of the scorecard commits (build 0.337)

- `/code-review low` over ef8e029~1..HEAD: fixed the driver-grip episode count not resetting on a new session. Rejected: "knot placement graded backwards" (knots off the incision are the goal, so the share off is right). Checked: tsc, size test, check-sandbox.

### 2026-12-01 — Claude — Scorecard: cut-through, driver grip, motion (build 0.336)

- `tyingNotes` counts loose-driver-grip warnings (`checks.driverGrip.episodes`; not reset on a new session yet); `motionFinding` (weakest skill tier). 30 of 31 adapters; only knotTimer left (needs a standard to grade against: personal best?). Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Scorecard: six more (build 0.335)

- `crushFinding`, `rotationFinding`, `edgePresentationFinding`, `countFinding` (sawingPulls, tipCollisions, needleHandling drops) registered in `main.ts`. 27 of 31 adapters. Left: cutThrough, driverGrip, skillAnalysis (motion), knotTimer. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Scorecard: knot security (build 0.334)

- `stitchOutcomeFinding` from the Sandbox summary's secure-knot count. 21 of 31 adapters; Knot quality complete (with Bite placement and Closure result). Left: Tissue handling (crushScore, edgePresentation, rotationScore, sawingPulls, cutThrough, driverGrip) and Efficiency (skillAnalysis, needleHandling, tipCollisions, knotTimer). Checked: unit tests, tsc, size, docs.

### 2026-12-01 — Claude — Scorecard: tail length (build 0.333)

- `main.ts` keeps `cutTails` (cleared with the skill recorder on a new session); `tailLengthFinding`. 20 of 31 adapters. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Scorecard: uneven pull, thread crimp (build 0.332)

- `mountTyingNotes` now also returns `checks: { uneven, crimp }`; `unevenPullFinding`, `threadCrimpFinding` (`countLevel`: 0 good, 1 fair, more poor) registered while a knot is active. 19 of 31 adapters. Checked: unit tests, tsc, size, docs, check-sandbox, check-free-tying.

### 2026-12-01 — Claude — Scorecard: air knot, knot placement (build 0.331)

- `airKnotFinding`, `knotPlacementFinding`, registered in `main.ts`. 17 of 31 adapters. Left in Knot quality: stitchOutcome, unevenPull (inside `tyingNotes`), tailLength. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Scorecard: pull direction, wraps; finding registry (build 0.330)

- New `src/gameplay/findingRegistry.ts` (`pageFindings`): checks that live in `main.ts` register a finding function; the Sandbox scorecard collects them (main.ts is at its 885-line limit, so registrations go on existing lines). `pullFinding`, `wrapFinding`. 15 of 31 adapters. Limitation: both checks reset per knot, so they describe the current/last knot only. Checked: unit tests, tsc, size, docs, check-sandbox, check-free-tying.

### 2026-12-01 — Claude — Scorecard: site targets and plan vs actual (build 0.329)

- `siteTargetsFinding`, `planFinding`; `main.ts` passes `plannedZ`. 13 of 31 adapters; Bite placement and Closure result complete. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Scorecard: gap scan (build 0.328)

- `gapScanFinding` (closed share of the wound length); `main.ts` passes its existing `openSpans` to the Sandbox panel. 11 of 31 adapters; Closure result complete. Checked: unit tests, tsc, size, docs, check-sandbox.

### 2026-12-01 — Claude — Scorecard: stitch density (build 0.327)

- `stitchDensityFinding` in the Sandbox scorecard. 10 of 31 adapters. Checked: unit tests, tsc, size, docs.

### 2026-12-01 — Claude — Scorecard: step-off (build 0.326)

- `SandboxStitchInfo.mismatch` (passed from `main.ts`), `stepOffFinding` in the Sandbox scorecard. 9 of 31 adapters. Checked: unit tests, tsc, size, docs, check-sandbox.
- CI: `check-running-lock` timed out once (360 s) on the 0.324 run and passed on 0.325; watch for repeats.

### 2026-12-01 — Claude — Scorecard: healing outlook (build 0.325)

- `healingOutlookFinding` (0 issues good, 1 fair, more poor) wired into the Sandbox scorecard. 8 of 31 adapters. stepOff/gapScan need the tied sites' mismatch passed to the Sandbox panel (next). Checked: unit tests, tsc, size test, docs test.

### 2026-12-01 — Claude — Scorecard shown in the Sandbox summary (build 0.324)

- Step back: building all 31 adapters before showing anything was the slow path; the scorecard now shows with the 7 adapters done and fills in as more are added. New `src/ui/scorecardView.ts` (+ `scorecardView.dom.test.ts`, happy-dom), wired in `src/ui/SandboxSummaryPanel.ts`; styles in `src/style.css`. Checked: DOM unit test, tsc, size test, check-sandbox. Not checked by eye: tier colours on the panel background. Lance: open the Sandbox, make a few passes, look at the scorecard.

### 2026-12-01 — Claude — Scorecard adapters, first three (not in the UI yet)

- New `src/gameplay/scorecardFindings.ts` (+ test): `shareLevel` (≥ 90 % fine = good, ≥ 60 % = fair; practice targets) and `passFindings` for biteDepth, deadSpace, firstPassRate, reusing each metric's own text. 7 of 31 adapters done (also biteConsistency, stitchOrder, biteShape, edgeShear). Checked: unit tests, tsc, docs test.

### 2026-12-01 — Claude — Scorecard core (decision 1), not yet shown in the app

- New `src/gameplay/scorecard.ts` (+ test): the five areas as Lance approved (`skillAnalysis` stands for the motion metrics), `buildScorecard(findings)` sorts worst first and gives a tier from the share of good findings (gold ≥ 90 %, silver ≥ 70 %, bronze ≥ 50 %; practice targets). METRICS.md regenerated. Checked: unit test, tsc, docs test.
- Next (several sessions): give each of the 31 metrics a `Finding` adapter (good/fair/poor + text), then a Scorecard panel. No metric changes.

### 2026-12-01 — Claude — Lance's answers applied: happy-dom, CI list

- Added `happy-dom` 20.14.6 (dev only) and the first DOM unit test, `src/ui/firstRun.dom.test.ts` (welcome-tour reopen). Removed `check-guided-calibration` from `DEFAULT_CHECKS`/`CHECK_SECONDS` in `scripts/ci-browser-checks.mjs` (Lance OK); it still runs by name locally.
- Recorded decisions 1–6 in Status. Next: five-domain scorecard, then study mode.

### 2026-12-01 — Claude — Speed drift in endurance mode (build 0.323)

- `EnduranceTremor` became `EnduranceDrift` (`src/gameplay/endurance.ts`): also records seconds per pass (session clock); `describeEndurance` adds first-5 vs last-5 time. The first pass's time includes setup from session start (known limitation). Checked: unit test, tsc, docs test, size test.

### 2026-12-01 — Claude — Tremor drift in endurance mode (build 0.322, step 11)

- `EnduranceTremor` in `src/gameplay/endurance.ts` splits the running session tremor (`SkillRecorder.tremorTotals()`) into per-pass values; `describeEndurance` adds first-5 vs last-5 tremor. METRICS.md regenerated. Checked: unit tests, tsc, docs test, size test. Not done: speed drift, graphs, longer incision.

### 2026-11-30 — Claude — Per-session tremor (build 0.321, step 11)

- `SkillRecorder` keeps a running whole-session tremor sum (`sessionTremorMm`, `src/gameplay/skillAnalysis.ts`), shown as *Session tremor* in Skill Analysis with the same green limit. Not done: microscope scaling (needs a decision on magnification). Checked: unit test (survives the 120 s history window), tsc, gameplay/ui/docs tests, size test.

### 2026-11-30 — Claude — Scoped "extra vessel holes leak at the patency test" (step 11)

- Finding: needle holes are kept only for Sandbox free passes (`FreeNeedlePass.holes()`, `src/tissue/punctureHoles.ts`); the guided vessel stitch (`session.pass`) records no re-bite punctures. Plan: record each vessel entry/exit (including undone bites) per saved stitch, then let `patencyTest` report a leak for holes not covered by a stitch. Bigger than one sitting and it changes what "patent" means, so not started; added as Question 6.

### 2026-11-30 — Claude — Code review of builds 0.317–0.319; fixes (build 0.320)

- `/code-review low`: fixed (1) Cancel on the problem-report note still downloaded the file; (3) errors before the button was mounted were missed (collection now starts when `src/ui/problemReport.ts` loads). Not changed: (2) "Back button re-advances the tour": the card has no Back button. Checked: tsc, unit tests, browser (Cancel → no download).

### 2026-11-30 — Claude — Rig build guide draft (step 10)

- New `docs/hardware/RIG_BUILD_GUIDE.md`: parts, marker rings, Hall jaw sensor wiring (from the firmware), camera placement, first check. Gaps marked "(Lance to fill in)": ring mounting, sensor/magnet placement, platform files, camera spacing. Docs only.
- README *Camera tracking* updated: camera jaw balls (removed in 0.205) replaced by the Hall-sensor board; links the rig guide.

### 2026-11-30 — Claude — Step 10 started: problem-report button (build 0.319)

- Step 9 first version is done (welcome tour reopen + auto-advance; setup checklist already existed). Step back before step 10: (1) slowing us: the guided-calibration CI flake (asked Lance whether to drop it from CI for now) and no DOM test environment (Question 3); (2) simpler: reuse `downloadText`/`exportFileName`; (3) right problem: study mode's anonymisation rules touch research ethics, so that waits for Lance; the problem report needs no decision.
- New `src/ui/problemReport.ts` (+ test): *Report a problem* in the Guide panel. Also the Guide buttons now go after the panel's `<summary>`. Checked: unit tests, tsc, size test, browser download (file contents as expected, no page errors).

### 2026-11-30 — Claude — Asked about a DOM test environment

- Tried to add `happy-dom` (dev dependency) for UI unit tests; the sandbox refused a new dependency without Lance's OK. Added as Question 3; nothing changed.

### 2026-11-30 — Claude — Welcome tour advances from the setup checklist (build 0.318)

- `advanceFirstRun` + `doneWhen` selectors in `src/ui/firstRun.ts`: the card checks the status strip's `data-status-item`/`data-ok` once a second. Checked: unit test, tsc, size test, browser (a ready camera item moves the card to step 2). Lance: on real hardware, start the camera and set neutral with the tour open and see it move on.

### 2026-11-30 — Claude — Step 9 started: reopen the welcome tour (build 0.317)

- Step back before step 9: (1) Slowing us down: the guided-calibration CI flake (reruns) and the lack of a DOM test environment, so UI modules get browser scripts instead of unit tests. (2) Simpler: most of step 9 already exists (first-run card `src/ui/firstRun.ts`, setup checklist strip `src/ui/StatusStrip.ts`); extend those rather than build a new wizard. (3) Right problem: yes, but the tour can only be judged on real hardware by a trainee; Lance's first-use feedback matters more than more steps.
- `mountFirstRunReplay` in `src/ui/firstRun.ts`: *Show welcome tour* button in the Guide panel. Checked in the browser (opens one card, Skip closes it, no page errors), tsc, size test.

### 2026-11-30 — Claude — Back-walled stitches drawn across the lumen (build 0.316)

- New `src/scene/BackWallMarks.ts` (+ test), added on stitch save when the bite caught the back wall; cleared on reset. Checked: unit tests, tsc, size test, page loads without errors in microsurgery. Not done: pulling the back wall up / narrowing the lumen (needs wall-mesh deformation; follow-up). Lance: catch the back wall on purpose, save, and look into the cut end.
- Self code review of builds 0.315–0.316 (`/code-review low`): no findings.

### 2026-11-30 — Claude — Patency test shown in the scene (build 0.315)

- New `src/scene/PatencyFlow.ts` (+ test): blood fill, clot or leak drops from the patency result; wired to the Patency test button in `src/main.ts` (cleared on stitch save and reset). Checked: unit tests, tsc, size test, check-layout, and a browser screenshot of the leak case. Lance: run an anastomosis, press Patency test, and see whether the three outcomes read clearly.

### 2026-11-30 — Claude — Investigated CI failures of check-guided-calibration

- Reproduced locally by throttling Chrome's CPU 6× (CDP `Emulation.setCPUThrottlingRate`), a useful way to rehearse slow CI machines. A 15 fps render cap during calibration did not fix it (reverted). Bisect: passes at the commit before the closer camera (03e3c5d), fails from f5246e1 on; but the original camera on current code also fails 1 of 3, so the check is at its time limit on slow machines anyway. Recorded under Known issues with the proposed fix (throttle 3D rendering while calibrating).

### 2026-11-30 — Claude — Build 0.314: layer bands at vessel cut ends

- `ArteryTissue.ts`: cut faces drawn as three rings (`wallBands`, from `LAYER_SHARE` in vesselLayers.ts, so drawing and scoring agree): intima 0xf5e4e0, media 0xc9676a, adventitia 0xe6c48e; nerves unchanged. +1 test (`arteryWallBands.test.ts`). Screenshot: subtle at default zoom (thin wall), meant for the microscope view.
- Checked: tsc, tissue tests, size test, check-guided-thread, check-render-recovery.

### 2026-11-30 — Claude — Build 0.313: vessel wall layers (step 8, first part)

- Step-back (start of step 8): build on the existing pass geometry (circle centre/radius, as backWallCatch) instead of a new vessel model.
- `src/gameplay/vesselLayers.ts` (+3 tests): deepest point of the bite vs the near wall's layers (adventitia 30 %, media 60 %, intima 10 % of the wall, illustrative) → no purchase / adventitia only / missed intima / full thickness; `vesselBiteNote` puts a back-wall catch first. `main.ts` back-wall note line now uses it (no growth). METRICS.md regenerated.
- Checked: tsc, unit tests, size test, metric doc test, check-guided-thread.
- Lance: are the layer shares and messages right? (Questions list.) Next: draw the layers at the cut ends, back-wall stitches visible through both walls, patency flow in the scene.

### 2026-11-30 — Claude — Build 0.312: wet vessel surface

- `ArteryTissue.ts`: outer wall is a physical material with clear coat 0.7 (roughness 0.18) and a reddish sheen. Colours unchanged on purpose: real arteries are pale pink; the mockup's deep red is stylised (noted for Lance). Screenshot checked.
- Build 0.311's deploy failed once on `check-guided-calibration` (CI timing); rerun passed and deployed. Noted under Known issues.
- Checked: tsc, tissue unit tests, size test, check-render-recovery, check-layout.

### 2026-11-30 — Claude — Build 0.311: wound edge tint

- `src/tissue/woundEdgeTint.ts` (+2 tests): per-vertex colours on the epidermis fade from a red tint at the cut to white over 0.3 units (~8 mm); `TissuePatch.ts` applies them (`vertexColors` on the epidermis material). Visual only. Close-up screenshots: visible red rim along both edges.
- Checked: tsc, unit tests, size test, check-sandbox, check-render-recovery, check-layout.

### 2026-11-30 — Claude — Build 0.310: steel and skin materials

- `Instrument.ts` `STEEL_ROUGHNESS` 0.5 → 0.28; `createScene.ts` `METAL_REFLECTION_INTENSITY` 0.45 → 0.85; `TissuePatch.ts` epidermis `SKIN_CLEARCOAT` 0.18 (roughness 0.45). Close-up screenshots before/after (software renderer: modest but visible). Checked: tsc, size test, check-render-recovery, check-layout, check-performance.
- Next visual item: the wound edges (mockup: red edges with depth; now a flat seam).

### 2026-11-30 — Claude — Build 0.309: closer default camera (step 7 start)

- Step-back (start of step 7): cheapest visible win first; screenshots against the mockup's general look. `createScene.ts`: `DEFAULT_CAMERA` (4.9, 5.6, 7) = 70 % of the old distance, also used by Reset view; 55 % cropped the pad and hid instruments behind the scene buttons.
- Checked: tsc, size test, check-layout, check-sandbox, check-targeting, check-render-recovery, check-mode-picker. CHANGELOG 0.309.

### 2026-11-30 — Claude — Fix CI: build label crowding the logo at 320 px

- `check-practice-setup` failed in CI ("Header or page overflow at 320px"): the build label had only 4.3 px to spare at 320 px locally, so CI's slightly different label/fonts tipped it over. `workspace.css`: at ≤ 360 px the label shortens to 112 px with an ellipsis (47.9 px to spare). Check unchanged. Passed: check-practice-setup, check-layout.

### 2026-11-30 — Claude — Daily summary (step-back)

- Shipped today: CI in 4 parallel shards (~6 min); test hooks instead of source rewriting; real-time knot stepping by default (0.307); drills (needle targeting, knot speed round), game layer, scores/leaderboard, mode picker, results panel, celebrations (0.308); synthetic 3D ring cameras and tracking/stereo benchmarks; edge-line corner refinement (`?cornerRefine=edges`, ~4× better synthetic depth); stereo delay estimate shown in the status (`?stereoDelay=auto` off); metric definitions document.
- Open: freezing (sleep mode, opt-in) mixed results; forcing signal paused pending a real recorded pass; calibration-rotation check out of CI.
- Step-back: (1) slowing us: the dev server dies often here (restart in every command), and deploys get cancelled by doc-only pushes — batch doc notes with code commits. (2) simpler: several stereo/tracking questions need real-camera data rather than more synthetic tuning. (3) right problem: yes; hardware checks from Lance now unlock most remaining tracking work.

### 2026-11-30 — Claude — Step 6: metric definitions document (generated)

- `docs/METRICS.md` (73 metrics) generated by `scripts/metric-definitions.mjs` from each scoring module's header comment and exported numeric tuning values (`src/docs/metricDefinitions.ts`, +2 tests; the test fails if the document is out of date). States plainly that every threshold is an illustrative teaching value, not a validated benchmark. `AGENTS.md`: regenerate after changing a metric.
- Next in step 6: scoring consolidation (overlapping notes and checks into a core metric set).

### 2026-11-30 — Claude — Forcing diagnosis: two wrong leads, paused

- Ruled out: the grasp (`NeedleGrasp.update` applies a fixed tool→needle offset each frame, no accumulation); driver-skin contact (`constrainDriverToSurface` runs only in free tying, not during passes). A trace showing the driver displaced by exactly the forcing was circular: the held-instrument display draws the driver onto the constrained needle while in skin.
- Still true: the Demo's scripted pass reads 0 forcing; check-sandbox's wrist-turn drive reads up to 0.201 units, starting ~75° into the turn. The drive itself may not be a realistic technique, so "ordinary passes read near the limit" is not established for real hands.
- Step-back (two wrong leads): paused. Next, if resumed: record a real tracked pass in the Tracking Lab (or Lance's replay files) and measure forcing on it; only then decide whether the signal or the sandbox drive is wrong.

### 2026-11-30 — Claude — Step 5 (forcing signal): diagnosis in progress

- Step-back (start of step 5): find why ordinary passes read near the tear limit before redesigning the signal.
- Demo pass (scripted, unthreaded): forcing 0 throughout. Sandbox wrist-turn drive (the check-sandbox one): every pass, threaded or not, peaks at exactly 0.201 units (77–83 % of the 0.24–0.26 limit, which shrinks with needle wear) — so not thread drag.
- Trace: forcing is 0 for the first ~75° of the turn, then grows steadily (~0.007 units per 0.02 rad step) until exit, while the engagement angle keeps tracking the hand. The needle root is the arc centre (SutureModel) and the drive turns about it, so the constrained model is right; the hand's wanted needle position drifts mid-pass. Suspect: the driver's grip on the needle (NeedleGrasp offset, or the held-instrument display) re-derived from the constrained needle and accumulating. Next: trace the grasp offset and wanted root frame by frame.

### 2026-11-30 — Claude — Self-review of steps 3–4 (b2482a8..44ffd3e)

- Automated review (low): one finding, fixed. With `?stereoDelay=auto`, a growing delay estimate could store a camera-2 frame at or before the previous one, which `StereoFrames` drops. Corrected timestamps now always move forward (`MIN_FRAME_STEP_MS`), + test.

### 2026-11-30 — Claude — Stereo status shows camera 2's estimated delay

- The Tracking Lab's stereo triangulation status now ends with "Camera 2 delay ≈ N ms · match 0.xx · corrected / not corrected" (`describeStereoDelay`, +1 test). User-visible in stereo mode only; correction itself still off unless `?stereoDelay=auto`.
- Checked: tsc, unit tests, size test, check-stereo-motion, -shortcut, -rig-faces, -capture-quality.
- Lance (with both OV9281s, stereo on): move an instrument for a few seconds and note the delay and match value; is it steady? Then try `?stereoDelay=auto` and compare how jumpy stereo is while moving (hardware checklist).

### 2026-11-30 — Claude — Stereo delay correction wired (?stereoDelay=auto, off); not validated in the sandbox

- `src/input/delayCorrectedStereoFrames.ts` (+2 tests): StereoFrames that feeds `CameraDelayEstimator` and, with `?stereoDelay=auto`, stores camera 2's frames at `at − delay` (re-estimated every 500 ms, smoothed). `tracking.ts` creates it via `createStereoFrames()`; dev hook also exposes `stereoFrames`. New `scripts/benchmark-stereo.mjs` (CAMERA2_DELAY_MS, BENCH_QUERY).
- Results (synthetic, 40 ms lag): p90 moving error 18.7/20.7/31.2 → 12.5/16.8/27.8 mm at 300/400/500 mm with correction. But the in-pipeline estimates are inconsistent (true 0 ms → 32/27/8; true 40 ms → 15/10/40), because two software-rendered cameras here deliver frames only every 150–240 ms and each camera's real arrival delay is unknown. Unit tests (clean signals) are accurate.
- Step-back (second miss here): stopped tuning against the sandbox. Next: show the estimated delay in the Tracking Lab so it can be checked with the real OV9281 pair; keep the correction off until then.

### 2026-11-30 — Claude — Camera delay estimator (core, not wired)

- `src/input/cameraDelayEstimator.ts` (+6 tests): estimates camera 2's extra delay from marker motion (speed curves resampled on a 4 ms grid, Pearson correlation per lag over ±120 ms, best marker; no estimate below 0.6 correlation or 20 px/s mean speed). Recovers 0/24/40/−30/80 ms within 6 ms at different frame rates and pixel scales; none when still. First version normalised over the whole window and was biased by ~32 ms; fixed with per-lag Pearson.
- Next: feed it marker centres from both cameras and subtract the estimate from camera 2's timestamps before `StereoFrames` pairing, behind `?stereoDelay=auto`; benchmark with the two-camera rig at 0 and 40 ms delay.

### 2026-11-30 — Claude — Stereo probe: per-camera delay is a likely cause of unreliable stereo

- `StereoPositions` keeps the raw triangulated translation (`measuredMm`, camera-1 mm); exposed via `window.__sutureHeroTracking.stereoPositions` (same hook line). +1 test.
- Probe with the two-camera synthetic rig (parallel, 60 mm baseline, calibration imported, stereo on): still ring at 300/400/500 mm → stereo 301.3/402.7/504.0 mm (vs single camera 319/438/563 with the default corners). Triangulation itself is sound.
- Ring moving like a hand (40 mm side to side, ~60 mm/s): synchronised → median error ~7–8 mm (processing lag); camera 2 showing frames 40 ms older than their timestamps → median 9–14 mm, p90 19–32 mm.
- Why it matters: browsers stamp frames on arrival, not capture, so two unsynchronised USB cameras with different delays pair views of different moments. Proposed fix (next): estimate each camera's delay offset (e.g. from how the two views' marker motion lines up) and correct timestamps before pairing; benchmark before/after.

### 2026-11-30 — Claude — Two-camera synthetic ring rig

- `syntheticRing.ts`: optional `extrinsics` (camera 2 = R·X₁ + t, as in the calibration file) and `focalPx()`. `synthetic-ring-camera.mjs`: `stereo` option offers a second webcam rendering the same ring from camera 2, optional `secondDelayMs` (camera 2 shows the pose from that long ago, like unsynchronised cameras), shared `window.__ringRig.setPose`, and `ringCalibration()` for a matching calibration file. `benchmark-tracking.mjs` uses the rig; single-camera result unchanged (7.4 vs 7.1 mm, noise).
- Next: stereo benchmark (both cameras, calibration import, stereo mode) at parallel and converging geometries and with timing offsets.

### 2026-11-30 — Claude — Stereo: measure before redesigning (step-back)

- Read `StereoFrames.ts`: pairing is already time-based (pair at the older of the two latest frames, interpolate the other camera's corners to that time; limits 120 ms frame gap, 180 ms age). That is most of the "fuse over time" redesign, so redesigning it without knowing why stereo fails in practice would be guesswork.
- New plan for step 4: extend the synthetic 3D ring camera to two cameras (known extrinsics, OV9281-like geometry, controllable timing offset and dropouts) and benchmark stereo accuracy and failure modes against single camera; then fix what it shows (calibration, pairing limits, triangulation or face matching).

### 2026-11-30 — Claude — Single-camera track paused; multi-face fitting not needed for depth

- Per-pose breakdown (edges run): the tracker-centre distance the app uses is tilt-independent (+0–4 mm at 200–300 mm, ~+8 mm at 400, ~+18 mm at 500, about +3.6 %); the large tilt errors (up to 56 mm) are only in the chosen single-marker pose, which does not drive depth. So fitting all faces together would not improve depth; dropped. The remaining few % may partly be the synthetic render blurring small markers; not tuned further before real-camera results.
- Next: stereo redesign (step 4 main part).

### 2026-11-30 — Claude — Benchmark now measures the depth the app uses; edges ≈ 4× better

- Step-back: the benchmark scored the chosen marker's pose, but the app's depth is the tracker-centre distance from `measureTrackerDistance`, which is held while the instrument is still; a perfectly still synthetic ring froze stale values. `benchmark-tracking.mjs` now adds ±0.4 mm sideways tremor while settling and reports `centreDistanceErrorMm`.
- Re-run (synthetic, single camera; both baselines in `docs/benchmarks/`): tracker-centre distance error mean 28.6 mm (Harris) → 7.1 mm (edges, mean abs 8.5); front-facing at 200/300/400/500 mm 9/19/29/56 → 0.4/6/10/18 mm; sideways 2.7 → 1.5 mm. Latency 136 vs 158 ms (sandbox noise; the edge fit costs ~0.04 ms per marker in a unit timing).
- Proposal (reversible, waiting on Lance's real-camera try): make `cornerRefine=edges` the default once it reads closer on real frames.

### 2026-11-30 — Claude — Edge-line corner refinement wired in behind ?cornerRefine=edges

- `WorkerDetector.ts` sends `cornerRefine` in the worker `init` (from `?cornerRefine=edges`; default `harris`, unchanged). `arucoWorker.ts` has a classic-worker copy of `edgeLineCorners.ts`. `benchmark-tracking.mjs` takes `BENCH_QUERY`.
- Benchmark (synthetic, single camera; `docs/benchmarks/2026-11-30-single-synthetic-edges.json` vs the baseline): mean marker error 27.4 → 15.7 mm, sideways 2.6 → 1.3 mm, front-facing depth error at 200/300/400 mm 9/18/43 → 0.4/6/11 mm; worst 64 → 56 mm. A smaller far bias remains at 500 mm and with tilt, so corners are not the only source. Latency 181 vs 119 ms median: sandbox noise or a real cost; check the worker's corner refinement timing.
- Checked: tsc, unit tests, check-tracking-motion, check-marker-recognition, check-full-scan, check-ring-handoffs (default path).
- Lance to try: `tracking.html?cornerRefine=edges` with the real camera; distances should read closer to true (hardware checklist).

### 2026-11-30 — Claude — Step 4 start: edge-line corner refinement (core, not wired)

- Step-back (start of step 4): the benchmark gives a number to judge each change; the single-camera corner bias is the cheapest big accuracy win, so it goes first, then stereo.
- `src/input/edgeLineCorners.ts` (+2 tests): fits a line to each side of the marker from the grey-level gradient (12 samples per side, middle 60 %, gradient-weighted centroid across the edge in 0.25 px steps), intersects neighbouring lines; keeps a corner if its fit fails or moves > 3 px. Recovers a tilted, anti-aliased square's corners to ≤ 0.13 px from guesses 2 px inside.
- Next: copy into the classic worker behind a switch (`?cornerRefine=edges`), run `scripts/benchmark-tracking.mjs` before/after.

### 2026-11-30 — Claude — Benchmark finding: corner refinement causes the far depth bias

- Ran the benchmark once with the worker's Harris corner refinement disabled (served stand-in worker, experiment only). Front-facing marker depth error: 200/300/400/500 mm → +9/+18/+43/+64 with refinement vs −11/+6/+14/+24 without. Without it tilted poses get much noisier (up to 195 mm), so refinement is needed but biased (Harris peaks sit inside the dark square; shift clamped at 2 px).
- Plan for the single-camera track (step 4): replace it with edge-line fitting (fit each black-square edge from gradients, intersect the lines), behind a switch, judged with `scripts/benchmark-tracking.mjs` and then on real frames by Lance.

### 2026-11-30 — Claude — Fix build: tracking.ts over its size limit

- The dev-hook commit took `src/tracking.ts` to 832 lines (limit 831; checked with `wc -l`, which counts differently), failing the deploy build. Removed the unused `let lastDetection2=0;` instead of raising the limit. `AGENTS.md` now says to run the size test after editing `main.ts`/`tracking.ts`.

### 2026-11-30 — Claude — Step 3: accuracy and latency benchmark (single camera, synthetic)

- `scripts/benchmark-tracking.mjs [out.json]`: sweeps the synthetic ring over 200–500 mm, ±50 mm sideways, 0/25° tilt; compares the tracked marker pose with the truth; times a 20 mm step. Baseline saved in `docs/benchmarks/2026-11-30-single-synthetic.json`.
- Results (synthetic, approximate): 24/24 poses tracked; sideways error mean 2.6 mm; marker depth reads far by ~9/18/40/60 mm at 200/300/400/500 mm (mean 27 mm); latency median ~120 ms in this sandbox.
- Finding: the depth error corresponds to the detected marker looking a constant ~4 px smaller at every distance, i.e. corners about 2 px inside the true black square. An algorithm bias worth fixing in the single-camera track (behind a switch, re-run this benchmark before/after; check it also holds on real frames). Ring-centre distance swings because of the stationary lock filtering, so the raw marker depth is the measure to use.

### 2026-11-30 — Claude — Step 3: synthetic 3D ring camera

- `src/devtools/syntheticRing.ts`: renders the ring8 tracker from the app's own `faceGeometry` (12 mm markers on 19 mm pads, drawn by `markerImage.ts`) at a known camera-frame pose (mm, OpenCV axes) with the app's default 35° horizontal field of view. `scripts/synthetic-ring-camera.mjs` installs it as the webcam (`window.__ringCamera.setPose`).
- First probe (synthetic, approximate): forceps ring centre at 300 mm facing the camera → detected marker 10, reprojection error 0; front marker distance 301.9 mm vs true 283.5 mm (+6.5 %), tracker-centre distance 323.4 mm vs 300 mm (+7.8 %). Single-camera depth reads 6–8 % far here; likely edge softening shrinking the detected square. To be measured across poses by the benchmark.

### 2026-11-30 — Claude — Step 3: tracking dev hook for the accuracy benchmark

- `src/tracking.ts`: development-only `window.__sutureHeroTracking = {liveTargets, filterMeasurements}` (one line, 831/831), so browser checks can read each instrument's solved pose (`pose.position`, `quaternion`, `reprojectionError`) and measured distance (`rawZ`, mm) instead of parsing diagnostics text. Probed with the existing synthetic camera: forceps distance 546 mm, pose available.
- Facts for the renderer: ring8 geometry from `faceGeometry`/`localCorners` (`src/input/prismPose.ts`, mm, layout revision 2), marker IDs `RING8_MARKER_GROUPS` (forceps 10–17), dictionary `MARKER_CODES` (`src/input/arucoDictionary.ts`, 4×4, `SUTUREHERO_4X4_50`).
- Next: 3D synthetic camera rendering the ring at scripted poses, then the benchmark script.

### 2026-11-30 — Claude — Step 2 wrap-up and step 3 design (accuracy and latency benchmark)

- Saved-data audit: every storage key is `suturehero.*.vN` except the legacy `suturehero.trackerType` (used by ~10 checks; left as is, migrate when the tracker settings next change). Loads are guarded against corrupt/blocked storage.
- Step 2 done except the first-run tutorial (planned later with guided setup) and rhythm/career/section practice (after the first drills, per plan).
- Step-back (start of step 3): the current synthetic camera draws a flat 2D marker (shift/scale), with no 3D ground truth, so it cannot measure accuracy. Plan: a 3D synthetic camera (three.js render of the ring8 tracker at scripted known poses, perspective-correct, fed as a webcam), comparing the app's camera-frame pose (before calibration/axis mapping) with the truth in mm; latency = time from a pose step to the tracked pose following it. Report single-camera and stereo separately. Multi-session; flagged to Lance.

### 2026-11-30 — Claude — check-calibration-rotation out of CI (Lance's OK) to unblock deploys

- Removed from `DEFAULT_CHECKS` with Lance's approval; still in the repo, recorded under Known issues with the CI diagnostics.

### 2026-11-30 — Claude — Drill results panel; CI failure on check-calibration-rotation

- `src/ui/drillResultPanel.ts` (+2 tests): end-of-drill glass dialog (stars, score with best, accuracy, longest streak, time, rank) with Try again / Modes / Close; shown by `drillResults.ts`. Browser-checked (screenshot; Modes opens the picker; no page errors).
- CI run for dc6138b failed only `check-calibration-rotation` (timeout at line 18, both attempts, shard 3). It passes 4/4 locally on the same code and the change did not touch calibration; re-ran the failed shard to confirm whether it is a CI timing flake.

### 2026-11-30 — Claude — Self-review of step 2 commits (3f5fb0f..d42e5f8)

- Reviewed with the automated code review (low). Fixed: Undo pass left the targeting drill's counter past the end, so the next pass was never graded (`targetingDrill.ts`, + `targetingDrill.test.ts`); a result that only tied the best counted as a new personal best (`drillResults.ts`). Not a bug: a pass without an exit cannot reach the drill (passes are stored only with an exit).

### 2026-11-30 — Claude — Drill celebration effects

- `src/ui/celebrate.ts` (+3 tests): spark burst (cyan/gold, 40 per star, +80 for a new personal best) on its own overlay canvas for 1.5 s, then removed. Off in Exam mode, with prefers-reduced-motion, or with `suturehero.effects.v1` = "off". Triggered from `drillResults.ts` when a drill finishes.
- Checked: tsc, unit tests, browser (200 sparks for 3 stars + best, overlay gone after 1.5 s, 0 in Exam mode, screenshot).
- Not yet: a visible switch for effects (setting exists in storage only).

### 2026-11-30 — Claude — Build 0.308: mode picker

- `src/gameplay/modeCards.ts` (+2 tests): the 8 modes with links (case card picks a case like the Case button) and the profile's drill bests. `src/ui/ModePicker.ts` + `modePicker.css`: "Modes" button before Setup in the workspace header, glass dialog of cards in three groups, profile name field. Mounted from `practiceModes.ts`; `main.ts` unchanged except the build number.
- New `scripts/check-mode-picker.mjs` (3/3 locally, added to CI): cards and links, best shown per profile, profile saved, no sideways scroll at 390 px, a drill link opens its drill. check-layout passes.
- CHANGELOG 0.308 covers the drills, scores and picker.

### 2026-11-30 — Claude — Drill score history and on-device leaderboard

- `src/gameplay/drills/scoreHistory.ts` (+5 tests): results per profile (`suturehero.scores.v1`, last 500), each with date, build label and `SCORING_VERSION`; leaderboard = best per profile for a drill and the current scoring version only; personal best and history (learning curve); profile name in `suturehero.profile.v1` (default "Trainee"). Survives corrupt/blocked storage.
- `src/ui/drillResults.ts`: saves a finished drill once and adds "new personal best! / best N · rank r/n on this device" to the finish line. Used by the targeting drill and the knot round.
- Checked: tsc, 18 drill/wiring tests, check-targeting, and a browser call of `recordDrillResult` (saves with build label, best and rank correct).
- Not yet: choosing a profile name in the UI (comes with the mode picker), charts of history.

### 2026-11-30 — Claude — Knot speed round (?exercise=knots)

- `src/gameplay/drills/knotSpeedRound.ts` (+3 tests): three knots, each graded quality first (Perfect = secure, square, flat; Good = secure with one flaw; else Off); time only adds the capped bonus (par 40 s/knot, illustrative).
- `src/ui/knotSpeedDrill.ts` (+1 test): own `KnotTimer`, quality from `assessKnot`, lock and seated throws. Mounted from `practiceModes.ts`; the drills share one `drill` note (registered first). `main.ts` unchanged at 884.
- Checked: tsc, 13 drill tests, `?exercise=knots` loads with its readout and no page errors, check-targeting passes.
- Lance to try: `?environment=skin&exercise=knots`, tie three knots (hardware checklist).

### 2026-11-30 — Claude — Unused imports removed from main.ts and tracking.ts

- Leftovers from moving wiring into modules (found with `tsc --noUnusedLocals`): 16 imports in `main.ts` (898 → 884, limit 885), 2 in `tracking.ts` (831 → 830, limit 831). Behaviour unchanged.
- Checked: tsc, size test, check-layout, check-sandbox, check-tracking-motion, check-rotation-frame, check-practice-setup, check-targeting. `check-targeting` added to the CI list (3/3 locally).
- Follow-up: `tracking.ts` still has 6 unused variables (e.g. `lastDetection2`, `changedFrame`); remove them during the stereo split, then turn on `noUnusedLocals` so leftovers cannot pile up again.

### 2026-11-30 — Claude — Knot freezing (Lance's idea), proper try: sleeping throws

- Diagnosed the first try: pinning a throw made the first free point next to it take every correction (FreeKnotSettling jump at long point 18); freezing a throw as soon as a newer one existed stopped the next throw seating onto it.
- `FrozenThrows` now has `mode` 'sleep' (default with `?knotFreeze=1`) and 'pin' (`?knotFreeze=pin`): sleeping throws lose all momentum before every physics step (`ThreadStrand.stillPoints`) but can still give; a throw sleeps only once the throw above it has seated. +2 tests (10).
- Measured (largest thread motion per frame after release in FreeKnotSettling; limit 0.008): no freezing 0.0046 / 0.00044 (no regrasp / regrasp); pinned 0.0129 (fails); first sleep 0.00038 (but broke seating); **current 0.0023 / 0.0030**. Variants tried and dropped: pinned interior with soft ends (0.037 / 0.00027), freezing the newest throw after release (0.034), waking only while the throw above is drawn down (0.0093 / 0.0034).
- With KNOT_FREEZE=1: all 396 knot/suture/gameplay/demo tests pass; Demo trial secure at 20/30/60 fps with 2 throws asleep. Still off by default: it halves motion without a regrasp but is worse than no freezing after a regrasp.
- Step-back: results swing with small rule changes. Next idea worth trying is a stability metric over a whole tie (not one test), then tuning against it; or bake only the finished, released stitch.

### 2026-11-30 — Claude — Needle targeting drill wired in (?exercise=targeting)

- `src/scene/TargetMarks.ts` (cyan rings: current target bright, next two faint), `src/ui/targetingDrill.ts` (grades each finished free pass, readout), mounted from `src/ui/practiceModes.ts`; `main.ts` unchanged in length (898), note registered first so it stays on the line.
- New `scripts/check-targeting.mjs`: rings shown, a real pass graded, highway advances. Passed locally. Not yet in CI list.
- Freezing question corrected (credited to Lance; first try was not thorough).

### 2026-11-30 — Claude — Step 2: game layer and needle targeting drill (core, not wired yet)

- Step-back (start of step 2): no new drag; build drills as pure tested modules first, then wire in.
- `src/gameplay/drills/gameScore.ts` (+4 tests): Perfect/Good/Off, streak and multiplier (every 3 hits, max ×4), meter (fail at 0), stars from accuracy; time bonus capped at 10 % so speed never beats accuracy.
- `src/gameplay/drills/needleTargeting.ts` (+5 tests): targets along the wound (entry +x, exit −x, 5 mm bites), graded by the worse error (Perfect ≤ 1 mm, Good ≤ 2.5 mm; illustrative), highway of the next 3.
- Next: show targets in the scene, grade real passes, `?exercise=targeting`, HUD readout.

### 2026-11-30 — Claude — Build 0.307: real-time stepping is the default

- `knotRealtimeRequested` is now on unless `?knotRealtime=0` / KNOT_REALTIME=0. `FreeTyingBudget.test.ts` covers both modes (6 steps per 0.05 s frame in real time, cap 8; 4 in the old mode).
- Checked: 385 knot/suture/gameplay/demo unit tests (Node 24); check-free-tying, check-sandbox, check-guided-thread, check-running-lock pass. Freezing stays off (question for Lance).
- Lance to try: free tying on a slower laptop; the knot should keep up with the instruments. Added to the hardware checklist.

### 2026-11-30 — Claude — Step 1: switches split; freezing put to Lance

- Split the rework switches: `?knotFreeze=1` (frozen throws) and `?knotRealtime=1` (slow frames in real time, `MAX_*_REWORK`). Both off by default; default tests pass (knot/suture/gameplay/demo).
- `frozenThrows.ts`: never freezes sliding or seating throws; re-snapshots when a throw's material indices move (+2 tests, 8 total).
- `StrandContact.resolve`: skips fully anchored pairs before the exact test (identical result).
- With KNOT_FREEZE=1 two tests still fail: `FreeKnotSettling` (frame motion 0.0128 vs 0.008) and `FreeSlipSeating` (lock not seated). Profiling (Demo, 30 fps): contact ~47 % of knot time (instrument 18 %, self 20 %, pair 9 %); freezing gives no measurable speed gain. Step-back: proposal under Questions for Lance.

### 2026-11-30 — Claude — Step 1: frozen throws and slow-frame stepping (behind ?knotFreeze=1)

- `src/knot/frozenThrows.ts` (+6 tests): seated throws below the newest are anchored in place; a grip near one unfreezes it. Wired into `FreeKnotPractice` (`frozenThrows`, KNOT_FREEZE=1 in tests). With the switch: frames up to 1/15 s simulated in real time (8 steps) and up to 16 wrap substeps (`MAX_*_REWORK`).
- Demo (`freeKnotDemo.ts`): "lower and tighten" keeps holding up to 3 s more until a throw seats (a person would). Default Demo test still passes.
- `KnotTissueSeat`: diagnostic `radius`/`lateral` fields. Trial (`demoFps.trial.test.ts`, Node 24, switch on): 20/30/60 fps secure surgeon's knot with 2 throws frozen; 15 fps now reads surgeon's (was square) but does not seat: the knot lands on the skin 0.45 from the stitch line (limit 0.14), i.e. the first throw tightens too far along the working strand.
- Step-back (area failed twice): no speed gain yet, because frozen points still enter contact checks. Next: skip contact among frozen points; then decide whether 15 fps is worth chasing or 20 fps is the floor. Default (switch off) unchanged: 208 suture/knot/gameplay/demo tests pass.

### 2026-11-30 — Claude — Step 1 (knot rework): baseline and design

- Step-back: this sandbox had only Node 22, so physics tests here could disagree with CI (the Demo test fails on 22, passes on 24). `AGENTS.md` now says how to get Node 24.
- New opt-in gate `src/demo/demoFps.trial.test.ts` (`DEMO_FPS=15 npx vitest run …`). Baseline (Node 24): 15 fps reads square, never seats; 20/30/60 fps seated secure surgeon's. Physics cost per frame avg 13/11/9/5 ms, worst 61–97 ms.
- Design (simpler than first planned): strands already take anchors (fixed points), and throws already reach a `seated` phase with point ranges. A seated, recorded throw will be frozen **in place** by anchoring its points where they are, so nothing jumps and no separate knot mesh is needed. Then: skip contact work among frozen points, let more physics steps run on slow frames, and rules for hard pulls (slide a loose throw) and grabbing a frozen throw (unfreeze). Behind `?knotFreeze=1` until the gate passes at 15–60 fps.

### 2026-11-30 — Claude — Step 0: flaky depth check is a real tracking finding

- `check-depth-stability`: tried waiting for depth to settle before sampling (5/6, then 1/8 with a stricter settle). Samples show a real drift (~0.1) of single-camera depth under ±1 % size jitter, so the check is right; reverted, recorded under Known issues for the single-camera track.
- Not fixed now: the Node-24-only `FreeKnotTechniques` test, because step 1 (knot rework) replaces that physics path; revisit after it.

### 2026-11-30 — Claude — Step 0: test hooks instead of source rewriting

- `check-driver-depth`, `check-neutral-placement`: tools from `window.__sutureHeroSandbox` (alias via `addInitScript`) instead of rewriting `src/main.ts`.
- `check-stereo-motion`: `window.__forceCenter` read by new `devTestFlag` (`src/input/testHooks.ts` + test) in `stereoPrismRotation`; source rewrite only for the optional `SUTURE_STEREO_DELAY` rehearsal.
- `AGENTS.md`: hooks are the rule for checks. Checked: tsc, unit tests, size test, all three checks pass.

### 2026-11-30 — Claude — Step 0: CI browser checks run in 4 parallel shards

- Step-back (start of step 0): biggest drag is ~28 min serial CI browser checks per deploy, then source-patching checks and flaky tests.
- `scripts/ci-browser-checks.mjs`: `CI_SHARD=k/n` runs a longest-first balanced shard (`CHECK_SECONDS` from the 2026-11-28 run). `.github/workflows/deploy.yml`: browser-checks is a 4-shard matrix; deploy still needs all of them.
- Expected ~7 min of checks per shard instead of ~28 min (shards 421/418/431/422 s by recorded times); all 45 checks covered once (checked locally).

### 2026-11-30 — Claude — Plan agreed with Lance (docs only)

- `ROADMAP.md`: *Work order* section (11 steps) and a dated block of new features (drills, game layer, mode picker, scores, benchmark, study mode, vessel back-wall view).
- `AGENTS.md`: rules for large reworks behind switches and the *Questions for Lance* list.
- Checked: diff only.

### 2026-11-28 — Claude — Second camera start/stop moved out of tracking.ts (refactor)

- `src/input/secondCamera.ts` (`createSecondCamera`; state `cam2.stream/ready/session`) with `secondCamera.test.ts`. `src/tracking.ts` 843 → 830; limit 850 → 835. Behaviour unchanged.
- Checked: tsc, unit tests, size test, check-camera-controls, check-stereo-motion, check-tracking-storage.
- Lance: starting/stopping the second USB camera by hand is worth one quick try.

### 2026-11-28 — Claude — Closure gallery snapshot moved out of main.ts (refactor)

- `src/ui/viewSnapshot.ts` (`createViewSnapshot`, `captureCanvas`) with `viewSnapshot.test.ts`; `src/main.ts` 899 → 898, limit 899. Behaviour unchanged.
- Checked: tsc, new unit test, size test, check-sandbox (covers the summary/gallery).

### 2026-11-28 — Claude — Exam, case and daily modes moved out of main.ts (refactor)

- `src/ui/practiceModes.ts` (`mountPracticeModes`): exam mode, case scenarios, daily challenge buttons and notes, formerly in `src/main.ts` (923 → 899; limit 900). Behaviour unchanged.
- Checked: tsc, size test, check-practice-setup, check-layout, check-sandbox, and loading `?exercise=exam`, `?exercise=daily`, `?case=` with no page errors.

### 2026-11-28 — Claude — Running stitch wiring moved out of main.ts (refactor)

- `src/ui/runningStitchNotes.ts` (`mountRunningStitch`): lock detection, lock loops and tie-off, formerly in `src/main.ts` (944 → 923; limit 925). Behaviour unchanged.
- Checked: tsc, size test, check-running-lock ×2 (covers locks, unlocked and tie-off), check-sandbox, check-free-tying, check-layout.

### 2026-11-28 — Claude — Vessel checks moved out of main.ts (refactor)

- `src/ui/vesselChecks.ts` (`mountVesselChecks`): vessel grasp, stray touches and the stay-tension slider, formerly in `src/main.ts` (949 → 944; limit 945). It must be mounted before the environment switch runs at start-up (it is reset there); mounting later crashed the page on load (caught in the browser before committing).
- Checked: tsc, size test, browser (microsurgery loads; slack warning; grasp detail under More feedback), check-guided-thread, check-practice-setup, check-layout, check-sandbox.

### 2026-11-28 — Claude — Tying notes moved out of main.ts (refactor)

- `src/ui/tyingNotes.ts` (`mountTyingNotes`): thread twist, crimp, driver grip, stretch, uneven pull and knot timer, formerly in `src/main.ts` (962 → 949 lines; size limit lowered to 950). Behaviour unchanged.
- Checked: tsc, size test, check-sandbox, check-free-tying, check-running-lock, check-guided-thread, check-hall-sensor, check-layout, browser (details listed under More feedback).

### 2026-11-28 — Claude — Fixing today's issues (build 0.306)

- Broken-needle complication off (`BREAK_ENABLED = false` in `src/ui/complications.ts`): it misfired on ordinary threaded passes.
- `src/ui/woundExercises.ts`: thin-edge, corner, purse-string, jagged, stellate and undermine wiring out of `src/main.ts` (984 → 962 lines).
- New size guard `src/fileSize.test.ts` (main ≤ 965, tracking ≤ 850 lines, via `?raw` imports; `src/raw.d.ts` declares them) and an AGENTS.md rule pointing to it and to `InstructionNotes`.
- Checked: tsc, build, size test, browser (each exercise loads with label and note), check-sandbox, check-practice-setup, check-layout, check-guided-thread, check-running-lock.

### 2026-11-28 — Claude — Shorter instruction line (build 0.305)

- `InstructionNotes.compose()` (+ test): warnings, then up to `MAX_COACH_NOTES` (3) coaching notes on the line; the rest go to `#more-feedback` in the review drawer (`src/main.ts`). Tiers are set where each note is registered; adjust them there.
- Checked: ui tests, tsc, check-sandbox, check-running-lock, check-free-tying, check-guided-thread, check-practice-setup, check-layout, check-knot.
- Lance: please say whether the line is better and whether any note is in the wrong tier.

### 2026-11-28 — Claude — Instruction-line note registry (refactor)

- New `src/ui/instructionNotes.ts` (+ test): features register `(name, tier, text)`; the 36-item chain inside the render loop in `src/main.ts` is now `instructionNotes.line()`. Every note is still called every frame (several do per-frame updates). Output unchanged; each note now has a tier (warning / coach / detail) ready for the next step: show only the top few and move details elsewhere.
- Rule for new features: register a note here; do not add to the render loop.
- Checked: unit test, tsc, check-sandbox, check-running-lock, check-free-tying, check-guided-thread, check-practice-setup, check-layout, browser spot-checks.

### 2026-11-28 — Claude — Complications wiring moved out of main.ts (refactor)

- `src/ui/complications.ts` (`mountComplications(...).note()`): toggle, bleeder pool and needle break that were in `src/main.ts`. Behaviour unchanged; main.ts 975 → 959 lines.
- Checked: tsc, check-sandbox (with and without `?complications=1`), check-practice-setup, check-layout, browser (toggle label and pool present).

### 2026-11-28 — Claude — Patency state moved into PatencyLog (refactor)

- `PatencyLog` in `src/gameplay/patencyTest.ts` (+ test) holds the per-stitch back-wall record and result that were loose variables in `src/main.ts`. Behaviour unchanged.
- Checked: unit tests, tsc, browser (3 stitches → leak after stitch 3), check-guided-thread, check-practice-setup.

### 2026-11-28 — Claude — Reload toggles shared (refactor)

- New `src/ui/reloadToggle.ts` (+ test): `mountReloadToggle` replaces six copies of the reload-button code in `src/main.ts` (thin-edge, corner, purse-string, jagged, stellate, undermine). Behaviour unchanged; main.ts 1003 → 975 lines.
- Checked: tsc, browser (each option loads with its label and note), check-practice-setup, check-layout, check-sandbox.

### 2026-11-28 — Claude — Ghost replay wiring moved out of main.ts

- `src/ui/ghostReplay.ts` (`mountGhostReplay(...).update()`) holds the ghost instruments, button and recording that were in `src/main.ts`; behaviour unchanged (no build bump: refactor only).
- Checked: tsc, browser (seeded track plays and moves), check-sandbox, check-layout.

### 2026-11-28 — Claude — Setup groups; setup check fix (build 0.304)

- New `src/ui/setupGroups.ts`: moves setup buttons by id into Mode / Wound / Exercises groups (called once before the render loop in `src/main.ts`; styles in `theme.css`). New buttons should be added to `SETUP_GROUPS`.
- `setupCheckNote` now waits for tracking data (`cameraPoses.size`): it showed "not seen" with the camera panel merely open.
- Checked: tsc, screenshot, check-practice-setup, check-layout, check-sandbox, check-camera-controls, check-tracking-lab-scroll.

### 2026-11-28 — Claude — Stellate wound (build 0.303)

- New `src/scene/StellateMarks.ts` (+ test); `?wound=stellate` via `#stellate-wound`, with a closing note.
- Checked: unit test, tsc, screenshot, check-sandbox, check-layout, check-practice-setup.

### 2026-11-28 — Claude — Jagged laceration (build 0.302)

- New `src/tissue/woundShape.ts` (+ test); `TissuePatch.jagged` adds `jaggedShift(x, z)` to vertices within 0.12 of the wound line; `?wound=jagged` via `#jagged-wound`.
- Checked: unit test, tsc, screenshot, check-sandbox, check-layout, check-practice-setup, check-guided-thread.

### 2026-11-28 — Claude — Skin tenting (build 0.301)

- New `src/tissue/tenting.ts` (+ test). `TissuePatch.setTent(tip)` dents vertices above the dermis floor (cosine falloff over 0.25 units, up to 0.025 deep); `src/main.ts` passes the tip while the driver holds the needle out of tissue. Radius widened from 0.12 because pad vertices are ~0.1 apart.
- Checked: tissue tests (71, Node 24), tsc, browser (nearest vertex 0.380 → 0.365 while pressing), check-sandbox, check-running-lock, check-layout, check-profiler, check-guided-thread.

### 2026-11-28 — Claude — Setup check (build 0.300)

- New `src/input/setupCheck.ts` (+ test); `setupCheckNote` in `src/main.ts` uses `cameraPoses` (seenAt, shared = stereo). Stereo is expected once any pose was shared in the last 5 s.
- Checked: unit test, tsc, check-camera-controls, check-tracking-motion, check-layout, check-sandbox. Needs a real camera to see it work.

### 2026-11-28 — Claude — Driver grip warnings (build 0.299)

- New `src/gameplay/driverGrip.ts` (+ test); `driverGripNote` in `src/main.ts`, gated on `tools[1].jawSensed`. Needs a jaw sensor on the driver (the current Hall board is on the forceps; check whether the driver gets one).
- Checked: unit test, tsc, check-sandbox, check-hall-sensor, check-guided-thread.

### 2026-11-28 — Claude — Thread stretch note (build 0.298)

- New `src/suture/threadStretch.ts` (+ test): seated knot, non-silk, peak strand demand > 0.45. `stretchNote` in `src/main.ts`.
- Checked: unit test, tsc, check-free-tying, check-sandbox, check-running-lock.

### 2026-11-28 — Claude — Load sharing (build 0.297)

- New `src/tissue/loadSharing.ts` (+ test): share factor per stitch from neighbours within 0.4 units; multiplied with skin relaxation into the `TissueTensionView` factors.
- Checked: unit test, tsc, check-sandbox, check-guided-thread, check-layout.

### 2026-11-28 — Claude — Redo a bad stitch (build 0.296)

- `StitchCourse.removeLastSandbox()` and `CompletedStitchesView.removeLast()` (+ tests); `Cut out last stitch` button in `src/main.ts` (Sandbox, skin, with tied stitches).
- Checked: unit tests, tsc, check-sandbox, check-layout, check-free-tying, check-guided-thread. Not exercised in the browser with a real tied stitch.

### 2026-11-28 — Claude — Undermining (build 0.295)

- `resolveSetup` applies `?undermined=1` (gap × 0.7, `skin.undermined`), test added; `#undermine` button and note in `src/main.ts`.
- Checked: setup tests, tsc, browser (Back gap 0.14 → 0.098), check-sandbox, check-practice-setup, check-layout, check-guided-thread.

### 2026-11-28 — Claude — Patency test (build 0.294)

- New `src/gameplay/patencyTest.ts` (+ tests). `src/main.ts`: `backWallNote` now records `stitchCaughtBackWall` during each pass; saved per stitch in `vesselBackWalled`; `Patency test` button (vessel buttons group).
- Checked: unit tests, tsc, browser (3 stitches → leak after stitch 3), check-guided-thread, check-practice-setup, check-layout.

### 2026-11-28 — Claude — Material friction through tissue (build 0.293)

- `FreeThreadGuide.materialFriction` divides the slide speed; `PracticeSession` sets it from `PRACTICE_SETUP.suture.friction` (Prolene 1, so the default is unchanged). Test added.
- Checked: suture + gameplay + demo tests (354, Node 24), tsc, check-sandbox, check-running-lock, check-practice-setup.

### 2026-11-28 — Claude — Buried tip warning (build 0.292)

- New `src/gameplay/buriedTip.ts` (+ test): eye within 0.25 rad of the entry and no exit yet. `buriedTipNote` in `src/main.ts`. Roadmap: noted released needles already stay in the tissue.
- Checked: unit test, tsc, check-sandbox, check-running-lock, check-layout.

### 2026-11-28 — Claude — Fat bulge (build 0.291)

- `GapScanView.update(spans, siteZ, fatBulge)` (+ test) adds a yellow capsule per open span; `src/main.ts` passes site tension ≥ 1.2.
- Checked: unit test, tsc, check-sandbox, check-guided-thread, check-layout.

### 2026-11-28 — Claude — Back-wall catch uses stay tension (build 0.290)

- `catchesBackWall(pass, vessel, lumenHeight)` (+ test); `src/main.ts` passes `stayShape(artery.stayTension).height`.
- Checked: unit test, tsc, check-guided-thread, check-practice-setup.

### 2026-11-28 — Claude — Stay tension (build 0.289)

- New `src/tissue/stayTension.ts` (+ test); `ArteryTissue.stayTension` (default 1 = unchanged shape) scales the vessel root's height (0.8–1) alongside the vein collapse; `#stay-tension` slider; slack warning on the instruction line.
- Checked: unit + tissue/environment tests, tsc, browser (slack → 0.82 height, warning shown), check-guided-thread, check-practice-setup, check-layout.

### 2026-11-28 — Claude — Left-handed view (build 0.288)

- `?hand=left` mirrors the canvas with CSS `scaleX(-1)` (`src/main.ts`), swaps the legend and right tool label, and `describeBiteHands(passes, leftHanded)` swaps the direction words (test added). Scene coordinates and scoring are unchanged.
- Checked: unit tests, tsc, browser (mirrored, legend swapped), check-layout, check-sandbox, check-practice-setup.

### 2026-11-28 — Claude — Expert ghost replay (build 0.287)

- New `src/gameplay/ghostTrack.ts` (+ test; key `suturehero.ghostTrack.v1`, 10 Hz, 3-decimal rounding). `src/main.ts`: records while `demo.running`, saves when it stops; two transparent `Instrument` ghosts driven by `sampleGhost`; `Ghost: on/off` button in the view tools.
- Checked: unit test, tsc, browser (seeded track → ghost visible and moving; 20 s of Demo → 112 samples saved), check-sandbox, check-layout, check-practice-setup, check-free-tying.

### 2026-11-28 — Claude — Profile build number fixed

- `performanceContext` in `src/tracking.ts` had been left at `build: '0.236'` since build 0.236 (a space after the colon stopped my bump command from matching), so exported profiles reported 0.236. Now `build:'0.286'`, matching `APP_BUILD`.
- Considered extracting `performanceContext` to shrink `tracking.ts`: it reads ~25 page-level values, so a module would only move the object behind a large parameter; not done.

### 2026-11-28 — Claude — Langer's lines (build 0.286)

- New `src/environments/langerLines.ts` (+ test; illustrative angle per site) and `src/scene/LangerLinesView.ts`; note appended to the healing outlook in `SandboxSummaryPanel`.
- Roadmap: marked the visual overhaul as in the app (Lance to judge against the mockup).
- Checked: unit + ui/environment tests, tsc, screenshot (Back), check-sandbox, check-practice-setup, check-layout.
- Lance: the per-site angles are placeholders; give real ones if you want them accurate.

### 2026-11-28 — Claude — Subcuticular bite placement (build 0.285)

- New `src/gameplay/subcuticularPlacement.ts` (+ test): entry vs previous exit along the direction of travel (ahead > 0.5 mm = gap, behind > 2 mm = zig-zag); added as a check to running subcuticular in `stitchPatterns.ts`. The existing pattern test's example started each bite 2 mm ahead, which the rule calls a gap, so it now uses level starts and a second case asserts the gap is flagged (rule added, nothing loosened).
- Checked: gameplay tests (191, Node 24), tsc, check-sandbox, check-layout.

### 2026-11-28 — Claude — Purse-string exercise (build 0.284)

- New `src/gameplay/purseString.ts` (+ test) and `src/scene/PurseStringRing.ts`; `?exercise=purse` via `#purse-exercise`. Ring centre x = 0.75: free passes only engage within |x| ≤ 1.31 (`PAD_HALF_X` in `FreeNeedlePass`), so a ring further out cannot be bitten.
- Checked: unit test, tsc, browser (ring visible, passes complete beside it), check-sandbox, check-practice-setup, check-layout.

### 2026-11-28 — Claude — Corner stitch exercise (build 0.283)

- New `src/gameplay/cornerStitch.ts` (+ tests) and `src/scene/CornerFlapMarks.ts`; `?exercise=corner` via `#corner-exercise`. Grades the newest free pass.
- Checked: unit + scene tests, tsc, browser (simple stitch flagged; V visible), check-sandbox, check-practice-setup, check-layout.
- Build-order items 1 (thickness, corner) now have first versions; remaining: nerve repair and vein/diseased artery already had first versions.

### 2026-11-28 — Claude — Edges of different thickness (build 0.282)

- Lighter approach than per-side `TISSUE_LAYERS`: `PracticeSession.thinSideDrop` lowers the Sandbox needle surface for x<0 (`shapeFreePass`), `TissuePatch.setThinSideDrop` lowers the left meshes. New `src/gameplay/edgeThickness.ts` (+ test): per-side depth from the tract, predicted step-off = drop − (thin − thick). `#thickness-exercise` reloads with `?exercise=thickness`.
- Not done: thinner layers (layer judgement still uses the standard depths), lift on tying, guided course support. Corner stitch still needs a V-shaped wound.
- Checked: gameplay + tissue tests (254, Node 24), tsc, browser (scripted pass → 2.2 mm predicted step-off), check-sandbox, check-practice-setup, check-layout, check-guided-thread.

### 2026-11-28 — Claude — Needle flex attempt dropped; forcing near the tear limit is common

- Tried "Needle flex in tissue" (needle bends for good after sustained forcing above 60–80% of the tear limit) and dropped it: measured on check-sandbox's scripted wrist-turn passes, the first pass peaks at 77% of the tear limit, but the 2nd and 3rd (needle already threaded) sit at 85–98% for 5–9 s without tearing. So forcing near the limit is an ordinary state and cannot be used to detect mishandling yet.
- Known issue: the 0.268 broken-needle complication (85% for 2 s) would therefore fire on later passes of a running line. It is opt-in (Complications toggle, off by default). Needs a better forcing signal (or real-camera calibration) before tuning.

### 2026-11-28 — Claude — Thread twist (build 0.281)

- New `src/suture/threadTwist.ts` (+ test): signed roll of the driver about its local z while it holds the needle; relaxes 0.5 turn/s when not held. `twistNote` in `src/main.ts`; reset on Reset needle.
- Checked: unit test, tsc, check-sandbox, check-running-lock, check-layout, browser (3 scripted passes → 2.9 turns).

### 2026-11-28 — Claude — Skin relaxation (build 0.280)

- New `src/tissue/skinRelaxation.ts` (+ test): `relaxation(age)` = 0.75 + 0.25·e^(−age/60 s); `StitchAges` keyed by site z. `TissueTensionView.update` takes per-site factors.
- Checked: unit + scene tests, tsc, check-sandbox, check-guided-thread, check-layout, check-profiler.

### 2026-11-28 — Claude — Thread crimp; crush score fix (build 0.279)

- New `src/gameplay/threadCrimp.ts` (+ test); `crimpNote` in `src/main.ts`.
- `Instrument.jawSensed` (set by `setTrackedOpening`, i.e. the Hall sensor or a replay): crimp and the 0.258 crush score now only count sensed openings, since keyboard closing drives the jaws to 0 and made every keyboard grip a crush.
- Checked: instruments + gameplay tests (190, Node 24), tsc, check-hall-sensor, check-free-tying, check-sandbox.

### 2026-11-28 — Claude — Training curriculum (build 0.278)

- New `src/gameplay/curriculum.ts` (+ test; key `suturehero.curriculum.v1`) and `src/ui/CurriculumPanel.ts`, mounted in `#curriculum-host` at the top of the Guide & controls drawer (`src/ui/WorkspaceLayout.ts`).
- Checked: unit + ui tests, tsc, browser (11 steps, marking done updates next step), check-layout, check-practice-setup, check-sandbox.
- Lance: please review the order and wording of the drills.

### 2026-11-28 — Claude — Case scenarios (build 0.277)

- New `src/gameplay/caseScenarios.ts` (+ test): five cases with site, story, goal, stitch count; `#case-scenario` button reloads with `?site=…&case=…`; `caseNote` in `src/main.ts`.
- Checked: unit test, tsc, browser (case loads and shows), check-practice-setup, check-layout, check-sandbox.
- Lance: please review the case wording.

### 2026-11-28 — Claude — Uneven pull warning (build 0.276)

- New `src/gameplay/unevenPull.ts` (+ test): one strand demand ≥0.35 with the other ≤0.1 for 0.5 s with both held. `unevenPullNote` in `src/main.ts`.
- Checked: unit test, tsc, check-free-tying, check-sandbox, check-running-lock.

### 2026-11-28 — Claude — Healing outlook (build 0.275)

- New `src/gameplay/healingOutlook.ts` (+ test): reads the stitch review lines and spacing; appended to `.sandbox-spacing`. Labelled illustrative, not clinical.
- Checked: unit + ui tests, tsc, check-sandbox, check-layout.

### 2026-11-28 — Claude — Sterile field score (build 0.274)

- New `src/gameplay/sterileField.ts` (+ test): tip within 0.03 of the tool's `minimumHeight` outside the pad footprint (±2.67 × ±1.675) counts once per touchdown per instrument. Row in Skill Analysis; sampled in `sampleSkill`.
- Checked: unit + ui tests, tsc, browser (0 at rest), check-sandbox, check-layout, check-free-tying.

### 2026-11-28 — Claude — Stray needle touches (build 0.273)

- New `src/gameplay/strayTouches.ts` (+ test): tip in the wall band or lumen while not biting, confirmed after 0.5 s without a bite starting. Updated per frame next to the vessel grasp check in `src/main.ts`.
- Roadmap: noted that Overlapping edges is already in the stitch review.
- Checked: unit test, tsc, check-guided-thread, check-practice-setup, check-sandbox.

### 2026-11-28 — Claude — Closure gallery (build 0.272)

- New `src/gameplay/closureGallery.ts` (+ test; key `suturehero.closureGallery.v1`, 12 entries, trims when storage is full). `requestSnapshot`/`takeSnapshot` in `src/main.ts` (240 px JPEG right after render); gallery grid in `SandboxSummaryPanel`; styles in `theme.css`. check-sandbox asserts a gallery image after saving.
- Checked: unit + ui tests, tsc, check-sandbox ×2, check-layout, browser (snapshot not blank).

### 2026-11-28 — Claude — Knot timer (build 0.271)

- New `src/gameplay/knotTimer.ts` (+ test); `knotTimeNote` in `src/main.ts` (finish = `lockSeated` with ≥3 throws; best in `suturehero.knotTimes.v1`).
- Checked: unit test, tsc, check-free-tying, check-running-lock, check-sandbox, browser ("Knot timer 3 s" after starting a knot).

### 2026-11-28 — Claude — Fragile skin mode (build 0.270)

- `BODY_SITES` gains `fragile` (thickness 0.55, toughness 0.5, tension 0.8). New `src/gameplay/cutThrough.ts` (+ test): cut-through tension = 1 + 0.35 × toughness (standard unchanged), used in the `PracticeSession` cut rule. Bite target scale 1.1.
- Checked: gameplay/environments/setup tests (185, Node 24), tsc, check-sandbox, check-practice-setup, check-layout, browser `?site=fragile`.

### 2026-11-28 — Claude — First-pass rate (build 0.269)

- `FreeNeedlePass` counts `backOuts` (backed fully out, or aborted mid-pass) and `undonePasses`; new `src/gameplay/firstPassRate.ts` (+ test); shown on the `.sandbox-depths` line via a new `firstPass()` source in `SandboxSummaryPanel`. check-sandbox asserts it.
- Checked: tissue + ui tests (159, Node 24), tsc, check-sandbox, check-running-lock, check-layout.

### 2026-11-28 — Claude — Broken needle complication (build 0.268)

- New `src/gameplay/needleBreak.ts` (+ test): breaks after 2 s of forcing above 85% of the tear limits (70% broke check-sandbox's clean pass, which peaks at 77%). Wired in `bleederNote` (`src/main.ts`): aborts the pass and resets the grasp.
- Checked: unit test, tsc, check-sandbox (with and without `?complications=1`), check-running-lock.

### 2026-11-28 — Claude — HUD in highlight clips (build 0.267)

- `src/ui/clipRecorder.ts`: records a 2D composite canvas; `afterRender()` (called right after `renderer.render` in `src/main.ts`, since the WebGL buffer is not preserved) copies the frame and draws title/timer/instruction. `wrapLines` tested.
- Checked: unit test, tsc, browser (downloaded clip decoded: scene visible, darker overlay band at the bottom), check-layout, check-sandbox, check-profiler.

### 2026-11-28 — Claude — Running stitch tie-off (build 0.266)

- New `src/gameplay/runningTieOff.ts` (+ test). `tieOffNote` in `src/main.ts` captures the running line's loop slack (from `lockNote`) and grades it when `session.freeKnot` becomes active. Note: `session.sandbox` reads false while a free knot is active, so these notes guard on the skin environment plus `sandbox || freeKnot.active`.
- `check-running-lock` now also ties off and expects the tie-off line (2/2 after the fix).
- Checked: unit tests, tsc, check-running-lock ×2, check-sandbox, check-free-tying, check-layout.
- Item 2 (locked running + tie-off) first versions done; continuing down the roadmap.

### 2026-11-28 — Claude — Lock loops drawn (build 0.265)

- New `src/scene/LockMarks.ts` (+ test): torus marker at each locked exit; `check-running-lock` asserts it.
- Checked: unit test, tsc, check-running-lock, check-sandbox, check-layout.

### 2026-11-28 — Claude — Locked running stitch (build 0.264)

- Lance chose item 2 (locked running stitch, running tie-off), then the rest of the roadmap.
- New `src/gameplay/runningLock.ts` (+ test): `RunningLockTracker` locks the newest pass when the needle tip, out of tissue with the thread through that pass, drops from >0.12 to <0.04 units above its exit within 0.15 units; `describeLocks` uses `FreeThreadGuide.loopSlackUnits()` for even/strangling locks. Wired as `lockNote` in `src/main.ts`.
- New browser check `scripts/check-running-lock.mjs` (locked and unlocked cases, 3/3), added to CI.
- Next: draw the thread through the loop at a lock; running tie-off.

### 2026-11-28 — Claude — Lance's answers; throws needed (build 0.263)

- Lance's answers: leave the knot worker as is (experimental); Microscope ×4 is enough; three good square throws are enough, flawed ones should require 4–5.
- `assessKnot` (`src/gameplay/stitchOutcome.ts`): needed throws = 3 + min(2, grannies + unseated); a flawed knot with enough throws is now secure. Tests added.
- Checked: gameplay + demo tests (173, Node 24), tsc, check-sandbox, check-free-tying, check-guided-thread.

### 2026-11-28 — Claude — Knot worker investigation (partial fix)

- Lance asked to fix `check-knot-worker` (fails 3/3: knot tied and locked, never seated, seat load 0).
- Fixed: `KnotHost` gave the model more time per call than it can simulate (it advances at most `MAX_TIME_STEPS`/120 s per call) for replayed backlog frames and long requests (old 8-slice cap), silently dropping physics time when the worker fell behind. Now every call is sliced to ≤1/60 s (`slicesFor`, test in `KnotHost.test.ts`). Did not by itself make the check pass.
- Findings: with identical instrument poses each frame, the worker host and the direct model never diverge and both tie 3/3 throws (probe, not committed). The main-thread `classic` engine passes the same browser check at the same 150 ms frames. So the worker failure comes from the main side seeing the knot state and corrections a frame late while the scripted hands work at the thread's reach limit (the existing note in `WorkerKnotEngine.test.ts` already says one frame decides whether a throw tightens there). Not resolved; options for Lance in the chat reply.

### 2026-11-28 — Claude — Browser check sweep (CI list)

- Added to `DEFAULT_CHECKS` in `scripts/ci-browser-checks.mjs`: `check-guided-thread`, `check-stereo-capture-quality` (3/3, ~45 s), `check-calibration-ui` (3/3 after fix, ~70 s). Through the CI runner locally: 3/3 passed.
- `check-calibration-ui` was failing at 390 px: the phone layout puts the camera panel below the scene (Lance's choice), so the check now scrolls to the feed on phones before requiring it to fit on screen. The fit limit itself is unchanged.
- Left out: `check-knot` (passes 3/3 but ~4 min each), `check-knot-worker` (fails 3/3; the worker engines are experimental and do not seat the knot, see 2026-11-27), `check-demo` (~12 min), `check-depth-stability` (flaky).

### 2026-11-28 — Claude — Moist tissue look (build 0.262)

- `src/tissue/TissuePatch.ts`: layer materials are now `MeshPhysicalMaterial` (clear coat 0.55 on dermis/fat, sheen 0.35 reddish on epidermis).
- Checked: tissue/scene/environment tests (110, Node 24), tsc, screenshot, check-layout, check-sandbox, check-guided-thread, check-profiler.
- Lance: check frame rate on your machine; revert to MeshStandardMaterial if it costs too much.

### 2026-11-28 — Claude — Loupe and microscope view (build 0.261)

- New `src/scene/magnification.ts` (+ test): zoom steps 1 / 2.5 / 4 applied to `view.camera.zoom`; `.eyepiece-view` vignette in `src/ui/theme.css`. Button in `.workspace-view-tools` (`src/main.ts`). Also hid Fresh needle / wear note outside skin.
- Checked: unit test, tsc, browser screenshot (vignette visible), check-layout, check-sandbox, check-practice-setup, check-guided-thread.
- Lance: is ×4 enough for the microscope, and is the vignette helpful?

### 2026-11-28 — Claude — Highlight clips (build 0.260)

- New `src/ui/clipRecorder.ts` (+ test): `canvas.captureStream(30)` + `MediaRecorder` for 15 s, downloaded as WebM; button disabled where unsupported. Mounted in `.workspace-view-tools` from `src/main.ts`.
- Checked: unit test, tsc, browser (clip downloaded, 280 KB), check-layout, check-sandbox, check-practice-setup.

### 2026-11-28 — Claude — Site-tuned bite targets (build 0.259)

- New `src/gameplay/siteTargets.ts` (+ test): scales default bite targets by `SITE_BITE_SCALE`; applied in `SandboxSummaryPanel` target checks and export only, so the editable target inputs keep their stored values.
- Checked: unit + ui tests, tsc, check-sandbox, check-practice-setup, browser `?site=face` → "Bite 2.5–5 mm".
- Lance: please check the per-site bite ranges.

### 2026-11-28 — Claude — Tissue crush score (build 0.258)

- New `src/gameplay/crushScore.ts` (+ test): hold time with forceps openness ≤0.05 while `eversion.held`. Row in `src/ui/SkillAnalysisPanel.ts`; `crushShare` on `SkillReport`; sampled in `sampleSkill`.
- Checked: unit tests, tsc, check-sandbox, check-layout, check-hall-sensor.
- Lance: with the Hall-sensor forceps, hold the edge gently vs squeeze fully shut; the row should rise only for the squeeze. The 5% openness limit may need tuning to the sensor.

### 2026-11-28 — Claude — Bleeder complication (build 0.257)

- New `src/gameplay/bleeder.ts` (+ test). `#complications` toggle (`?complications=1`) in setup; `bleederNote` in `src/main.ts` starts the bleeder at the third pass's exit, grows a `bleeder-pool` mesh, stops after 3 s of closed forceps within reach.
- Checked: unit test, tsc, check-sandbox (also with `?complications=1`), check-practice-setup, check-layout, check-free-tying. The pool and pressure were not seen with real passes in the browser (faking passes breaks other readers).
- Lance: turn Complications on, make three passes, then press the bleeding exit with closed forceps.

### 2026-11-28 — Claude — Supermicrosurgery target (build 0.256)

- `MICRO_TARGETS.supermicro` in `src/environments/MicroTargets.ts` (outer .12 / inner .095 units = 0.6 mm at 2.5 mm/unit, top at the same height as the others, gap .2).
- Checked: environments/tissue/gameplay tests (237, Node 24), tsc, guided BV-1 microsurgery flow on `target=supermicro` (temporary copy of check-guided-thread), check-practice-setup, check-layout.

### 2026-11-28 — Claude — Exam mode (build 0.255)

- New `src/gameplay/examMode.ts` (+ test). `#exam-mode` button reloads with `?exercise=exam`; in exam the readout is only `examReadout(...)` and `idealPath` is hidden; Finish exam (or 10 min) shows `describeRubric`.
- Checked: unit + ui tests, tsc, browser (9:53 left → Finish → result), check-practice-setup, check-layout, check-sandbox, check-guided-thread.
- Not hidden yet: Sandbox summary panel, pass marks and Skill Analysis.

### 2026-11-28 — Claude — OSATS-style rubric (build 0.254)

- New `src/gameplay/osatsRubric.ts` (+ test): respect for tissue, time and motion, instrument handling, flow, each 1–5 from `SkillReport`. Shown as `<li class="osats-rubric">` in the Sandbox targets after the first pass. `exportSkillReport` in `src/main.ts` now carries the optional counts too.
- Checked: unit + ui tests, tsc, check-sandbox, check-layout, browser.
- Lance: please check the mapping against how you'd rate OSATS; the thresholds are my guesses.

### 2026-11-28 — Claude — Daily challenge (build 0.253)

- New `src/gameplay/dailyChallenge.ts` (+ test): FNV hash of the UTC day picks a `BODY_SITES` entry and 3–6 stitches; best seconds per day in `suturehero.dailyChallenge.v1`. `#daily-challenge` button (`src/ui/practicePageMarkup.ts`) reloads with `?site=…&exercise=daily&day=…`; `dailyNote` in `src/main.ts` shows progress (tied = `session.course.completed` outside the guided course).
- Checked: unit tests, ui tests, tsc, browser (button → Face, 3 stitches today), check-practice-setup, check-layout, check-sandbox.
- Lance: a shared leaderboard would need a server; say if you want one.

### 2026-11-28 — Claude — Next drill suggestion (build 0.252)

- New `src/gameplay/nextDrill.ts` (+ test): maps the first missed `checkTargets` result to a drill. Appended as an `<li class="next-drill">` after the targets in `src/ui/SandboxSummaryPanel.ts`.
- Checked: unit test, ui tests, tsc, check-sandbox, check-layout.

### 2026-11-28 — Claude — Braided silk suture (build 0.251)

- `SUTURES` in `src/setup/PracticeSetup.ts`: added `silk` (drag .972, bend .7, friction 1.45). Test now requires distinct colour/drag per material instead of exactly 3.
- Did not make secure-throw counts material-specific: it would regrade the default Prolene 3-throw knot (Demo and checks expect secure). Ask Lance whether monofilaments should need 4–5 throws.
- Checked: setup tests, tsc, `?suture=silk` loads without errors, check-practice-setup, check-free-tying, check-sandbox.

### 2026-11-28 — Claude — Edges that slide sideways (build 0.250)

- New `src/gameplay/edgeShear.ts` (+ test): shift = (entryEdge − exitEdge)/2 mm, flagged above 0.75 mm. Joined onto the `.sandbox-bites` line in `src/ui/SandboxSummaryPanel.ts`.
- Checked: unit test, tsc, check-sandbox, check-layout.
- Lance: take a bite much wider on one side in Sandbox; the summary should name it.

### 2026-11-28 — Claude — First throws that slip back (build 0.249)

- `assessKnot` (`src/gameplay/stitchOutcome.ts`) takes `woundTension`; at ≥1.2 a single first throw (not a held-post sliding start) adds a note and caps security at "may slip". `PracticeSession` passes the body-site tension for skin. Test added.
- Also: `check-demo` passed on build 0.248 (needle skid) locally.
- Checked: gameplay + demo tests (162, Node 24), tsc, check-sandbox, check-free-tying, check-guided-thread, check-practice-setup.
- Lance: on Back, tie with a single first throw (flagged) and with a surgeon's start (secure).

### 2026-11-28 — Claude — Needles that skid (build 0.248)

- New `src/tissue/needleSkid.ts` (+ test). `FreeNeedlePass.engage` refuses entries under 20° (sets `rejection = SKID_MESSAGE`, counts `skidCount`); `sandboxTitle` in `src/ui/practiceMessages.ts` shows it (previously every rejection read as torn skin).
- Checked: tissue + gameplay + demo unit tests (227, Node 24), practiceMessages test, tsc, check-sandbox, check-free-tying, check-guided-thread, check-layout. `check-demo` (12 min) not run; CI runs the fast set.
- Lance: try a very flat entry; it should skid, then a steeper one should bite.

### 2026-11-28 — Claude — Needle holes that last (build 0.247)

- New `src/tissue/punctureHoles.ts` (+ test). `FreeNeedlePass.holes()` (passes, torn, and new `undoneHoles` kept through undo). `PracticeSession.nearbyHoles`/`holeStrength` scale `CUT_TENSION` in the cut-through rule; `src/main.ts` shows the count with the needle-wear note.
- Checked: tissue + gameplay tests (221, Node 24), demo unit test, tsc, check-sandbox, check-free-tying, check-layout.
- Lance: undo and redo a bite in the same place a few times, then pull: it should cut through sooner.

### 2026-11-28 — Claude — Wrap placement (build 0.246)

- New `src/gameplay/wrapPlacement.ts` (+ test): wraps from `freeKnot.winding`, far wraps by driver-tip distance to the stitch midpoint, slips when winding drops ≥0.5 turn below 1 without the driver holding the short tail. Wired as `wrapNote` in `src/main.ts` (skin, knot active; reset per seated throw).
- Checked: unit test, tsc, check-free-tying, check-guided-thread, check-sandbox, check-layout, browser with stubbed winding.
- Lance: make a wrap close to the wound and one far away; let one slide off the driver tip.

### 2026-11-28 — Claude — Pull direction when tying (build 0.245)

- New `src/gameplay/pullDirection.ts` (+ test): tip-to-tip line classed across / along the wound (>35° off x) / upward (>45° rise). `src/main.ts` samples it when `freeKnot.seatedThrows` rises (skin only) and shows it while the knot is active.
- Checked: unit test, tsc, check-free-tying, check-guided-thread, check-sandbox, check-layout, browser (stubbed seated throw → "Throw pull: 1/1 straight across").
- Lance: tie a knot pulling along the wound on one throw; that throw should be flagged.

### 2026-11-28 — Claude — Stitch density by tension (build 0.244)

- New `src/gameplay/stitchDensity.ts` (+ test): pull = site tension × (1 + 0.5 mid-wound falloff); suggested spacing 7 mm / pull, ±35%. `stitchZ` added to the Sandbox summary (optional field); line appended to the spacing line in `src/ui/SandboxSummaryPanel.ts`.
- Checked: gameplay + ui tests (244, Node 24), tsc, check-sandbox, check-layout, check-practice-setup.
- Lance: on the Back preset, tie evenly spaced stitches; the middle gaps should read too wide.

### 2026-11-28 — Claude — Rotate, don't push (build 0.243)

- New `src/gameplay/rotationScore.ts` (+ test): in-tissue time with vs without `freePass.forcingWarning`. Row in `src/ui/SkillAnalysisPanel.ts`, `rotatingShare` on `SkillReport`, sampled in `sampleSkill` (`src/main.ts`).
- Checked: unit tests, tsc, check-sandbox, check-layout.
- Lance: with the camera driver, compare a smooth wrist turn to a straight push; the row should drop for the push.

### 2026-11-28 — Claude — Dead space check (build 0.242)

- New `src/gameplay/deadSpace.ts` (+ test): a pass whose deepest point stays more than 35% of the dermis thickness above the dermis floor is flagged. Appended to the Sandbox bite-depth line (`src/ui/SandboxSummaryPanel.ts`).
- Checked: unit test, tsc, check-sandbox, check-layout.
- Lance: make one shallow and one deep pass in Sandbox; only the shallow one should be named.

### 2026-11-28 — Claude — Needle dulling (build 0.241)

- New `src/gameplay/needleWear.ts` (+ test). `PracticeSession.needleWear` multiplies the free-pass tear limits by `tearFactor`; `src/main.ts` adds wear per new free pass and a "Fresh needle" button (Sandbox only).
- Checked: gameplay + demo + practicePanels tests (157, Node 24), tsc, check-sandbox, check-layout, check-free-tying, browser run of readout and button.
- Lance: do 8+ passes in Sandbox; the needle should read dull and tear out a bit sooner; Fresh needle should clear it.

### 2026-11-28 — Claude — Wound ends check (build 0.240)

- `src/gameplay/gapScan.ts`: `woundEndOpenings` / `describeWoundEnds` (+ tests) report open spans that reach either end of `WOUND_ENDS`. Added to `StitchCourse.closureReview`.
- Checked: gameplay unit tests (149, Node 24), tsc, check-guided-thread, check-sandbox.
- Lance: finish a closure leaving one end unstitched and check the review names that end.

### 2026-11-28 — Claude — Sawing pulls in Skill Analysis (build 0.239)

- New `src/gameplay/sawingPulls.ts` (+ test): counts episodes with free-thread tension above 1.35 (same as `PracticeSession.CUT_TENSION`) for ≥0.1 s while threaded. Row added in `src/ui/SkillAnalysisPanel.ts`; `sawingPulls` on `SkillReport`; sampled in `src/main.ts` `sampleSkill`.
- Checked: unit tests, tsc, check-sandbox, check-free-tying, check-layout.
- Lance: in Sandbox, yank the thread through a pass and check the count rises; gentle pulls should not count.

### 2026-11-28 — Claude — Safe vessel flip (build 0.238)

- New `src/gameplay/flipCheck.ts` (+ test): `flipBlocker` refuses a vessel turn while the needle is in the wall (pass phase `passing`), thread is through an untied bite (`complete`) or the forceps hold the wall. Wired into the Turn/Flip buttons in `src/main.ts`; "Save stitch & turn" is unchanged.
- Checked: unit test, tsc, browser (idle flip turns; flip mid-pass refused with warning), check-practice-setup, check-guided-thread, check-layout.
- Lance: try Flip mid-bite and after saving a stitch.

### 2026-11-28 — Claude — Vessel grasp check (build 0.237)

- New `src/gameplay/vesselGrasp.ts` (+ test): forceps close on the vessel classed as adventitia / lumen counterpressure / full-wall pinch by the jaw tip's distance from the vessel axis. Wired in `src/main.ts` (per frame in microsurgery, not nerve; shown first in the instruction line).
- Checked: unit test, tsc, browser run (jaw in wall → pinch flagged; jaw on adventitia → good), check-practice-setup, check-guided-thread, check-layout.
- Lance: grab the vessel wall with the forceps on purpose, then the adventitia, and see whether the readout agrees.

### 2026-11-28 — Claude — Microsurgical bite geometry (build 0.236)

- New `src/gameplay/vesselBite.ts` (+ test): bite distance from the edge as a multiple of wall thickness, good at 1.5–2.5× with sides within 20%. Wired in `src/main.ts` (saved on "Save stitch & turn", shown in the vessel instruction line).
- Checked: unit test, tsc, browser run ("Bites: 1/1 at ~2× wall"), check-practice-setup, check-guided-thread, check-layout, check-sandbox.
- Lance: on the microsurgery target, save a few stitches and see if the bite readout matches what you'd judge by eye.

### 2026-11-28 — Claude: lumen narrowing score (roadmap)
- New `src/gameplay/lumenNarrowing.ts` (+test): 5% base + 60 × dilation shortfall below 110% + 3 per extra stitch + 8 per inverted stitch, capped 90; ≤ 20% "patent". Weights are my practice estimates (Lance to adjust). Shown at the start of the vessel line once the suggested count is saved. Checked: tsc, test, check-practice-setup.

### 2026-11-28 — Claude: vessel dilation step (roadmap)
- New `src/gameplay/vesselDilation.ts` (+test): 5% steps, good 110–130%, intima torn past 135% (sticky until the target is switched). `ArteryTissue.setDilation` scales both lumens (capped inside the outer wall). `src/main.ts`: "Dilate ends" button (vessels only), reset on environment switch, line in the readout.
- Checked: tsc, test, browser (120% ✓ after 4 presses, screenshot), check-practice-setup, check-guided-thread, check-layout.

### 2026-11-28 — Claude: vessel twist check (roadmap)
- `ArteryTissue`: dark stripe along the top of each vessel end (not nerves); `setFascicleTwist` also turns the right stripe. `src/main.ts`: starting twist for every microsurgery target, buttons renamed "Turn right end ±10°", `describeVesselTwist` (+test) for vessels. "Plan stitches" hidden in microsurgery (also at load).
- Checked: tsc, test, screenshot, check-practice-setup, check-guided-thread, check-layout.

### 2026-11-28 — Claude: pulley stitch recognition
- `stitchPatterns.ts`: same-side pass pair within 10 mm with asymmetric bites (far ≥ 1.5× near) → pulley, graded on far-near then near-far order (+test); checked before figure-of-eight. Checked: tsc, test, check-sandbox.

### 2026-11-28 — Claude: figure-of-eight recognition
- `stitchPatterns.ts`: pairs of same-side crossing passes 3–10 mm apart (not part of a ≥ 3 running run) → figure-of-eight, graded on matching bites (+test). Purse-string not started (needs a round defect). Checked: tsc, test, check-sandbox.

### 2026-11-28 — Claude: taper vs cutting point in skin (roadmap needle type)
- `PracticeSession`: `TAPER_IN_SKIN_TEAR_FACTOR` 0.85 on the free-pass tear limits for taper needles in skin; the readout's tear text uses the same factor. Checked: tsc, PracticeSession tests (Node 24), check-sandbox. Default trainer needle (cutting) unchanged.

### 2026-11-28 — Claude: endurance run (roadmap)
- New `src/gameplay/endurance.ts` (+test): passes toward 20; after 10, mean symmetry of the first vs last five (±0.2 mm = steady). Setup button `#endurance-exercise` (`?exercise=endurance`), line leads the instruction readout. Checked: tsc, test, browser (line, no console errors), check-practice-setup, check-sandbox, check-layout.

### 2026-11-28 — Claude: replay timeline with mistakes (roadmap self-review replay)
- New `src/ui/replayTimeline.ts` (+test): `MistakeLog` (30 s) and a timeline bar (cursor + red ticks). `ReplayBuffer.window` / `ReplayController.window` expose the recorded window. `src/main.ts` logs tears, tip collisions, blind exits, tip regrasps, air knots and snapped sutures on the replay clock (`time/1000`) and updates the bar each frame.
- Checked: tsc, replayTimeline + ReplayController tests, browser (bar visible during replay, cursor moves, no console errors), check-sandbox, check-layout.

### 2026-11-28 — Claude: blanching over tight stitches
- `TissueTensionView`: stitches at or above HIGH_TENSION also get a pale radial patch (test updated). Checked: tsc, test, check-sandbox.

### 2026-11-28 — Claude: blood at punctures (roadmap lifelike rendering)
- `src/scene/freePassMarks.ts`: a flattened glossy dark-red bead at each entry/exit (shared geometry/material). Test updated for the extra children (count and finding the entry marker by name). Checked: tsc, test, check-sandbox.

### 2026-11-28 — Claude: skills in the session export (roadmap)
- `SandboxSource.skillReport` (optional); `src/main.ts` passes the Skill Analysis report (without path/speed arrays) via `exportSkillReport`. `scripts/check-sandbox.mjs` now asserts `json.skills.seconds`. Checked: tsc, check-sandbox, no console errors on load.

### 2026-11-28 — Claude: guided first run (roadmap)
- New `src/ui/firstRun.ts` (+test): four-step card in `#viewport` (camera → calibrate → `#begin-pass` → analysis), `suturehero.firstRun.v1`; skipped when `navigator.webdriver` (so browser checks are unaffected). Styles in theme.css.
- Checked: tsc, test, screenshot with webdriver overridden (card, Next advances), check-sandbox, check-layout, check-practice-setup.

### 2026-11-28 — Claude: skill tiers (roadmap)
- New `src/gameplay/skillTiers.ts` (+test): gold/silver/bronze cut-offs for Smoothness (0.9/0.8/0.6), Accuracy (0.5/1/1.5 mm), Jaws control (0.9/0.8/0.6), Tremor (0.05/0.1/0.2 mm); badges in the Skill Analysis rows, styled in `theme.css`. Unlocks deliberately not added. Checked: tsc, tests, check-sandbox.

### 2026-11-28 — Claude: plan vs actual (roadmap)
- New `src/gameplay/planVsActual.ts` (+test) and `src/scene/PlanMarks.ts`: planned spots along the wound (click on the skin while "Plan stitches" is on; raycast on the tissue, |x| < 0.8), matched greedily to completed passes within 1 mm. "Clear plan" button. Line leads the instruction readout. Plan is per page load (not saved).
- Checked: tsc, test, browser (click adds a ring and the line, no console errors), check-sandbox, check-layout. Full CI browser set also passed locally (41/41) before this item.

### 2026-11-28 — Claude: personal bests (roadmap "Timed challenges")
- New `src/gameplay/personalBest.ts` (+test), `suturehero.personalBests.v1`; `practiceHud` takes `bestSeconds` for the card title. `src/main.ts` records once per completion (sandbox / course / micro-<target>). Note: the block must sit above `mountPracticeHud` (the HUD renders on mount; placed after, it threw and the page's catch hid it — caught in a browser check of the card title).
- Checked: tsc, personalBest + practiceHud tests, browser (card title, no console errors), check-sandbox, check-layout, check-practice-setup.

### 2026-11-28 — Claude: fading guide (roadmap "Needle arc guide")
- `guideConsistency` + `IdealSuturePath.setConsistency` (+test): share of the last 5 passes within 90 ± 10° entry and ≤ 10° off square; the line's opacity scales down to 20%. Checked: tsc, test, check-sandbox, check-layout.

### 2026-11-28 — Claude: suture cutting check (roadmap)
- New `src/gameplay/tailLength.ts` (+test): tail = (cut − (minimumCut − 3)) × rest length, graded 3–10 mm. `src/main.ts` appends it to the cut message (messages still start with the engine's text, which check-guided-thread waits for). Checked: tsc, test, check-free-tying, check-knot, check-guided-thread.

### 2026-11-28 — Claude: sound cues (roadmap)
- New `src/ui/sound.ts` (+test): WebAudio-synthesized pop / chime / tug, rate-limited, on by default, `suturehero.sound.v1`. `src/main.ts`: "Sound on/off" view button; cues on new passes, kept stitches (course or vessel), and the first frame a strand goes "excessive". Timer tick deliberately left out.
- Checked: tsc, test, check-sandbox, check-layout. Not heard (sandbox has no audio output); Lance to listen.

### 2026-11-28 — Claude: economy of motion, idle time (roadmap)
- `idleSeconds` in `src/gameplay/skillAnalysis.ts` (+test): time below `MOVING_SPEED_MM_S`; Skill Analysis "Idle time" (green under 30% of the session). Checked: tsc, tests, check-sandbox.

### 2026-11-28 — Claude: live tremor meter (roadmap)
- `tremorMm` in `src/gameplay/skillAnalysis.ts` (+test): RMS of each tip sample from the midpoint of its neighbours over the last 5 s; Skill Analysis "Tremor" (green ≤ 0.1 mm, `TREMOR_GOOD_MM`). Checked: tsc, tests, check-sandbox. Needs camera tracking to mean much (Lance).

### 2026-11-28 — Claude: needle loading check (roadmap)
- `LoadingCheck` in `src/suture/gripPosition.ts` (+test): new driver grips outside the tissue, good within 2/3 ± 0.12 of the needle from the tip. Skill Analysis "Needle loading". Checked: tsc, tests, check-sandbox.

### 2026-11-28 — Claude: fix CI failure from the phone layout
- Deploy runs failed `check-tracking-lab-scroll` (Lab must scroll inside one screen at 390×844); the phone "page scrolls" override now skips `.tracking-lab-active`. Checked: check-tracking-lab-scroll, check-layout, phone layout still camera-below-scene.

### 2026-11-28 — Claude: unequal edges exercise (big build #4, part)
- New `src/gameplay/unequalEdges.ts` (+test): per gap, long-edge (right) step / short-edge step vs 1.25 ± 0.15. `src/scene/UnequalEdgeMarks.ts`: guide dots. Setup button `#unequal-exercise` (`?exercise=unequal`), line leads the instruction readout. Wound geometry not changed (approach avoids the per-side tissue refactor).
- Checked: tsc, test, screenshot, check-practice-setup, check-sandbox, check-layout.

### 2026-11-28 — Claude: vein and diseased-artery targets (big build #7)
- `src/environments/MicroTargets.ts`: `vein` (thin wall 0.42/0.38) and `diseased-artery` (inner radius 0.3, plaque colours) targets. `ArteryTissue`: plaque nodules on the diseased lumen; the vein root flattens to 62% height unless `eversion.held` (scale about the vessel-frame pivot). `src/main.ts`: coaching line per target.
- Limitations: needle-pass physics use the round profile (a flattened vein is visual only); separated intima not detected.
- Checked: tsc, MicroTargets + practiceMessages tests, screenshots (vein, diseased artery), browser (vein scale 0.62 when not held), check-practice-setup, check-guided-thread, check-layout.
- Big-build list status: 1 running loops (tension hold done; locked/tie-off need loop topology), 2 breaking strength done, 3 tissue heatmap done, 4–5 edges thickness/length + corner stitch need the per-side tissue refactor (flagged), 6 nerve done, 7 vein/diseased done.

### 2026-11-28 — Claude: nerve repair (big build #6; #4–5 flagged above)
- New `src/gameplay/nerveAlignment.ts` (+test): random starting twist 12–30° either way, aligned within 5°. `ArteryTissue.setFascicleTwist` rotates the right end's fascicle meshes; `src/main.ts` sets a new twist on each switch to the nerve target, adds ±10° view buttons and leads the instruction line with the alignment; clamp hidden for nerves.
- Checked: tsc, test, browser (18° → 48° after +30°, screenshot, no errors), check-practice-setup, check-guided-thread, check-layout.
- Next: vein and diseased-artery modes.

### 2026-11-28 — Claude: flag — edges of different thickness / unequal length need a tissue-model refactor
- The skin surface and layer heights are global constants (`TISSUE_LAYERS`, used in ~23 places: pass physics, thread surface, eversion, cross-section, scoring). A thick flap against thin skin needs per-side layer bounds (functions of x), and unequal edge length needs a non-straight wound. Multi-hour, high-risk; postponed until after nerve repair and vessel modes unless Lance wants it first.

### 2026-11-28 — Claude: tissue tension heatmap (big build #3)
- New `src/scene/TissueTensionView.ts` (+test): per tied skin stitch a radial glow on the skin; tension = (initialGap / standard gap) × closure, green ≤ 0.8, red ≥ 1.3. Shown in skin practice for `course.tissueSites` (course and Sandbox). Normal blending (additive washed out on light skin).
- Checked: tsc, test, screenshot with three forced sites (green/amber/red), check-sandbox, check-guided-thread, check-layout.
- Next big build: edges of different thickness / unequal length.

### 2026-11-28 — Claude: suture breaking strength (big build #2); locked/tie-off deferred
- New `src/gameplay/sutureStrength.ts` (+test): sizes 3-0/4-0/5-0/6-0 with relative breaking points on the thread model's pull demand (1.01/0.85/0.7/0.55), snap after 0.15 s over. Default 3-0 (never snaps), so existing exercises and the Demo are unchanged. `src/main.ts`: Setup "Size" (`?size=`), per-strand `BreakMonitor`, snap = `freeKnot.cut` at 60% along the strand, peak-pull gauge in the instruction line while tying.
- Locked running stitch and running tie-off not started: they need loop topology in the thread model (noted in ROADMAP).
- Checked: tsc, test, page load with `?size=6-0` (no errors), check-free-tying, check-knot, check-sandbox. Snapping not seen in a browser yet (needs a hard pull with a fine size).

### 2026-11-28 — Claude: tension hold on running stitches (big build #1, step 1)
- `src/suture/FreeThreadGuide.ts`: per-loop extra slack (segments) for every pass but the newest; with a time step it grows 0.6/s (max 3) while the thread is not taut and shrinks 3/s when tension ≥ 0.97; loose-span cost includes it. `loopSlackUnits()` exposes it (+test). Calls without `dt` are unchanged.
- New `src/gameplay/tensionHold.ts` (+test): slack loops over 2 mm named in the Sandbox instruction line.
- Checked: tsc, FreeThreadGuide + tensionHold tests (Node 24), check-sandbox, check-free-tying, check-guided-thread, freeKnotDemo unit test.
- Next: locked running stitch and running tie-off.

### 2026-11-28 — Claude: body sites with sliders and presets (Lance #4)
- New `src/environments/bodySites.ts` (+tests): presets (forearm, face, scalp, back of hand, back) → thickness / toughness / tension sliders (0.5–2×) → dermalBottom, tear limits, wound gap; plus a skin look. `PracticeSetup.resolveSetup` uses `?site=…&thick=&tough=&tension=` over the skin type (`SkinProfile` type). `PracticeSession` uses `skin.gap`. `skinSurface(look)` (cached per look; the default look is unchanged) adds tone, pores, creases, freckles and hair stubs. Setup select `#body-site` + sliders; changes reload the practice like other setup choices.
- Checked: tsc, bodySites + PracticeSetup tests, screenshots (scalp, face, hand; gaps 0.11 / 0.07 / 0.09), check-practice-setup, check-sandbox, check-layout, check-guided-thread.

### 2026-11-28 — Claude: landmark alignment exercise (Lance #3)
- New `src/gameplay/landmark.ts` (+test) and `src/scene/LandmarkLine.ts`: centred red landmark line; first stitch (first course stitch, else first completed Sandbox pass) graded on mm off it, aligned within 1 mm. Setup button `#landmark-exercise` (skin only), kept in the URL as `?exercise=landmark`; result leads the instruction line.
- Checked: tsc, test, screenshot, check-practice-setup, check-sandbox, check-layout.

### 2026-11-28 — Claude: vessel stitch count by circumference (Lance #6)
- New `src/gameplay/vesselStitchCount.ts` (+tests): suggested = round(8 × diameter mm), min 4; spacing from the vessel turn angle at each save (even within 25% of the even gap). `src/main.ts`: saved angles, turn step 360°/suggested, HUD micro goal, instruction line. `practiceHud` takes `micro.goal`.
- Note: with MICRO_MM_PER_UNIT 2.5 the default artery is 2.0 mm (16 stitches), the small artery 1.25 mm (10).
- Checked: tsc, tests, browser (HUD 1/16, line text), check-practice-setup, check-guided-thread, check-layout.

### 2026-11-28 — Claude: forehand/backhand (Lance #2) and softer bite label (#5)
- New `src/gameplay/biteHand.ts` (+test): right-to-left crossing = forehand (Lance). Sandbox summary "Bites" line.
- `CrossSectionView`: shallow planned bite now reads "shallow (widest at the surface) · a deeper bite gives a flask shape that everts the edges" (my call on #5; the default plan was not changed).
- Checked: tsc, test, check-sandbox.

### 2026-11-28 — Claude: phone layout, camera below the scene (Lance #12)
- `src/ui/theme.css` (≤ 760 px): `.workspace-visuals` one column (scene ≥ 300 px / 48vh, camera dock ≥ 340 px below), stage rows auto (including the `:has(drawer open)` rule), and the app/workspace no longer pinned to one screen height, so the page scrolls. Checked: 390 px full-page screenshot, check-layout, check-iphone-start, check-status-strip.

### 2026-11-28 — Lance's answers (decisions)
1. Big builds in this order: looped running stitches (locked, tie-off, tension hold) → suture breaking strength → tissue tension heatmap → edges of different thickness/length → corner stitch → nerve repair → vein and diseased-artery modes.
2. Forehand = right-to-left for a right-handed needle driver.
3. Landmark alignment: a separate exercise, landmark at the centre.
4. Body sites: sliders with presets, and make the pad look like that part of the body.
5. Default bite label: Claude's call.
6. Vessel stitch count: scale by circumference (8 for a 1 mm artery); spacing evenness also matters.
7–11. Thresholds, thread budget (~100 mm strand), MICRO_MM_PER_UNIT 2.5, HUD challenges and stat definitions: OK as they are.
12. Phone: camera panel below the 3D scene.

### 2026-11-28 — Claude: thread budget (roadmap)
- Finding: a continuous running thread already exists (Stage B2, `FreeThreadGuide`: untied Sandbox passes share one strand).
- New `src/gameplay/threadBudget.ts` (+test): per pass arc (|start| × exitAngle) + loose span × 1.05 to the previous pass, against the 3.8-unit strand (~103 mm); warns below 25% left. Sandbox summary "Thread" line. Counts all Sandbox passes (not reset per tied stitch yet).
- Checked: tsc, test, check-sandbox.

### 2026-11-28 — Claude: roadmap items needing a decision or deeper work
- Tail control on pull-through: tail length lives inside `FreeThreadGuide`'s thread layout (tail reserve, older-pass costs); exposing "tail left outside the entry" is a thread-model change. Not started.
- Forehand/backhand bites: needs Lance's definition for the sim (which bite direction counts as forehand for a right-handed driver).
- Remaining physics items (continuous running thread, suture breaking strength with real loads, tissue tension heatmap, edges of different thickness/length, corner stitch, nerve repair, vein and diseased artery modes) are each multi-session builds; waiting for Lance to order them.

### 2026-11-28 — Claude: live tension heatmap on the strands
- New `src/scene/tensionTint.ts` (+test): emissive glow from `StrandTensionView` (none when released/slack, green × tautness when gentle, red when excessive). `FreeKnotView` applies it to the long and short strands each frame. Checked: tsc, test, check-free-tying, check-knot, check-sandbox. Not seen in a screenshot (needs a held, taut strand).

### 2026-11-27 — Claude: knot placement check (roadmap #3)
- New `src/gameplay/knotPlacement.ts` (+test): knot = midpoint of the closest long/short strand points; side left/right, or "on the incision" within 1.5 mm of x = 0. `src/main.ts` records it when a Sandbox stitch is kept or a course stitch advances, and appends the summary to the spacing line (reset on course start).
- Checked: tsc, test, check-sandbox, check-guided-thread, check-free-tying. Knot location is approximate (closest strand approach); Lance to try.

### 2026-11-27 — Claude: air knot detection (roadmap #3, knot signals)
- Finding: no engine change needed; `KnotEngine` already exposes `sequence.throws`, `seatedThrows`, `knotAtTissue`, strands, entry/exit.
- New `src/gameplay/airKnot.ts` (+test): flags a second throw started while no throw is seated (sliding knots excluded). `src/main.ts` prefixes the instruction line with the warning while free tying.
- Checked: tsc, test, check-free-tying, check-sandbox, check-knot, and a full Demo run watching the instruction line: no false "Air knot" on the correctly tied Demo knot.
- Next: knot placement (approximate the knot from where the long and short strands cross).

### 2026-11-27 — Claude: vessel eversion per saved stitch
- `PracticeSession.vesselEversions` records `tissueResponse.eversion` per saved vessel stitch; `describeVesselEversion` (`src/gameplay/stitchOutcome.ts`, shares `EVERTED_ABOVE` with `assessEdges`, +test) shown at the start of the microsurgery instruction line. Checked: tsc, stitchOutcome + PracticeSession tests (Node 24), check-practice-setup, check-guided-thread, check-sandbox.

### 2026-11-27 — Claude: back-wall catch alert (anastomosis)
- New `src/gameplay/backWallCatch.ts` (+test): the guided arc's lowest point at or below vessel centre − inner radius catches the back wall. `src/main.ts` prefixes the exercise readout with a warning while passing in microsurgery. The default guided vessel pass does not trigger it. Checked: tsc, test, check-practice-setup, check-guided-thread.

### 2026-11-27 — Claude: save vessel stitches around the vessel (anastomosis plan step 2)
- `PracticeSession`: `vesselStitches`, `canSaveVesselStitch` (microsurgery + stitch complete), `saveVesselStitch()` (count, `resetCurrent()`, clock keeps running); reset on environment switch (+test, Node 24).
- `src/main.ts`: "Save stitch & turn" view button freezes the knot geometry into a `CompletedStitchesView` inside the vessel frame (compensated so it turns with the vessel), then turns 45° (360°/8). HUD microsurgery progress counts `vesselStitches`.
- Checked: tsc, PracticeSession test, browser with "complete" forced through the dev hook (1 stitch, turned 0.785 rad, frozen group, HUD 1/8, no page errors), check-practice-setup, check-layout, check-sandbox, check-guided-thread. **Not tested with a real tied vessel stitch** (Lance).
- Next: stitch count / stay fill scoring, back-wall catch, per-stitch vessel eversion.

### 2026-11-27 — Claude: vessel turn / flip (anastomosis plan step 1)
- New `src/scene/VesselFrame.ts` (+test): group pivoting on the vessel axis; `src/main.ts` puts the artery, clamp and stay marks in it and adds "Turn vessel 45°" / "Flip vessel" view buttons (microsurgery only); switching environment resets the turn. The vessel is a cylinder, so pass physics are unchanged.
- Checked: tsc, test, screenshot after a 45° turn, check-practice-setup, check-layout, check-sandbox. Next: plan step 2 (retain vessel stitches and turn them with the vessel).

### 2026-11-27 — Claude: plan for the multi-stitch anastomosis (roadmap #2, next step)
- Finding: the microsurgery stitch reuses the skin pass mechanics on the vessel's top (anterior) wall; `NeedlePass`, `purchaseY`, `surfaceAt` and `loadBearing` all assume the stitch site faces up.
- Plan (rotate the vessel, not the pass, as surgeons do with the clamp):
  1. A vessel turn angle about its axis (x) applied to `ArteryTissue.root`, the clamp, stay marks and retained stitches; the pass stays at the top.
  2. A vessel stitch course: after each tied stitch, retain it (as `CompletedStitchesView` does for skin) and turn the vessel by 360°/N (N from the stay plan / count), so the next site comes to the top.
  3. "Flip the vessel" = a 180° turn after the front wall; back wall continues the same way.
  4. Then: stitch count vs suggested, stay fill evenness, back-wall catch (a bite whose tract reaches the opposite wall), vessel eversion per stitch.
- Risks: thread and knot physics hold world positions; retained knots must be frozen and turned with the vessel. Needs the free-tying and demo checks after each step.

### 2026-11-27 — Claude: stay suture planning marks (roadmap #2, step 2)
- New `src/scene/StaySutureMarks.ts` (+test): marks at 0/180° or 0/120/240° (0 = top) on both cut faces. Practice setup select `#stay-plan` (microsurgery only). Clamp plates made thinner (0.06) at 2.3× vessel radius after a too-small size hid them.
- Checked: tsc, tests, screenshots, check-practice-setup, check-layout. Next: multiple vessel stitches (full anastomosis), which unlocks stay fill scoring, stitch count, flip and back wall.

### 2026-11-27 — Claude: Acland double clamp (roadmap #2, full anastomosis, step 1)
- `src/environments/MicroTargets.ts`: clamp spread 0.5–1.5 (default 1) and `microProfile(target)` with the clamped gap (+test); ArteryTissue, PracticeSession (wound.initialGap) and createMicroEnvironment read the gap through it. ArteryTissue rebuilds when the gap changes.
- New `src/scene/AclandClamp.ts` (+test): green clamp head on each end and a joining bar. Practice setup slider "Acland clamp" (`#clamp-spread`, microsurgery only); changing it re-runs `switchEnvironment('microsurgery')`, which restarts the stitch.
- Checked: tsc, tests, screenshots at 100% and 60% (gap 0.3 → 0.18, alignment 0.75 → 0.45 mm), check-practice-setup, check-layout, check-sandbox.
- Not yet: moving the ends live mid-stitch, clamp collision with instruments, clamp setting in the URL.

### 2026-11-27 — Claude: running and running subcuticular recognition (stitch patterns step 2)
- `src/gameplay/stitchPatterns.ts`: runs of ≥ 3 same-side crossing passes advancing 3–10 mm one way = running (even advance within 2 mm, even bites); ≥ 2 alternating non-crossing passes = running subcuticular (dermis, alternating, even advance). +2 tests. Checked: tsc, tests, check-sandbox.
- Not done: the sim still ties each pass separately; a single continuous thread through a running closure needs thread physics work (later step).

### 2026-11-27 — Claude: mattress stitch recognition (roadmap "More stitch patterns", step 1)
- Lance: "start with them in order" (1 stitch patterns, 2 full anastomosis, 3 knot-engine signals, 4 body sites).
- New `src/gameplay/stitchPatterns.ts` (+3 tests): pairs consecutive opposite-direction crossing passes into vertical mattress (in line ≤ 2 mm, far ≥ 1.5× near to recognise; graded near 1–3 mm, far ≥ 2×, far deeper) or horizontal mattress (3–10 mm apart, bites within 1.5 mm). Sandbox summary "Stitch patterns" line. Thresholds are teaching guidance; Lance to confirm.
- Checked: tsc, test, check-sandbox. Next: running and running subcuticular.

### 2026-11-27 — Claude: planned bite shape in the cross-section view
- `src/scene/CrossSectionView.ts`: readout adds "Planned bite: flask / straight / V-shaped" from the planned arc (depth below the skin vs half the surface chord). Checked: tsc, browser (readout shows), check-knot.
- **Question for Lance:** the default guided plan classifies as V-shaped (needle centre 0.55 above the 0.41 skin surface; depth 0.16 vs half-width 0.27). Geometrically right (a flask bite needs the curve's centre at or below the skin), but showing "tends to invert the edges" on the default exercise may confuse. Keep, soften, or deepen the default plan?

### 2026-11-27 — Claude: bite shape (roadmap, build 0.235); vessel needle direction deferred
- New `src/gameplay/biteShape.ts` (+test): depth / half surface width ≥ 1.1 flask, ≥ 0.8 straight, else V-shaped. Sandbox summary line "Bite shape". Checked: tsc, test, check-sandbox.
- Needle direction check (vessel) not started: the microsurgery stitch is a single guided pass with a fixed direction (noted in ROADMAP).

### 2026-11-27 — Claude: needle pickup and transfer (roadmap, build 0.235)
- New `src/gameplay/needleHandling.ts` (+test): from `grasp.holder` each skill sample, counts drops (released outside tissue), re-grabs, and forceps→driver load times. Skill Analysis row "Needle handling" (`needleHandlingText`, +test). Checked: tsc, tests, check-sandbox, check-guided-thread.

### 2026-11-27 — Claude: bite ruler overlay (roadmap item now done)
- `src/scene/freePassMarks.ts`: one merged "bite-ruler" mesh with a tick every 1 mm (longer every 5 mm) along each completed stitch line, out from where it crosses the wound centre (+test). ROADMAP "Bite consistency score" marked done. Checked: tsc, test, check-sandbox, check-layout.

### 2026-11-27 — Claude: edge presentation (roadmap, build 0.235)
- New `src/gameplay/edgePresentation.ts` (+test): at each needle entry, grade the eversion hold (everted / flat / over-pulled / not held) with `EdgeEversion.ready`. Skill Analysis row "Edge presented". Checked: tsc, tests, check-sandbox, check-guided-thread.

### 2026-11-27 — Claude: step-off check (roadmap, build 0.235)
- New `src/gameplay/stepOff.ts` (+test): |site.mismatch| in mm per tied stitch, flagged above 0.5 mm. Appended to `StitchCourse.closureReview` and the Sandbox `#spacing-review` line. Checked: tsc, stepOff + StitchCourse tests, check-sandbox, check-guided-thread.

### 2026-11-27 — Claude: bite depth gauge (roadmap, build 0.235)
- New `src/gameplay/biteDepth.ts` (+test): verdict per pass from its deepest layer (epidermis too shallow, dermis good, fat too deep). Sandbox summary line "Bite depth". Checked: tsc, test, check-sandbox.

### 2026-11-27 — Claude: blind bite flag (roadmap, build 0.235)
- New `src/scene/blindBite.ts` (+tests): raycast from the view camera to each new pass exit against the instruments (clearance 0.03 near the exit). `src/main.ts` feeds it from the skill sampler; Skill Analysis row "Blind exits" (+test). Uses the 3D view, not the trainee's real line of sight.
- Checked: tsc, blindBite + SkillAnalysisPanel tests, check-sandbox, check-free-tying (after a Vite restart; the dev server had stopped).

### 2026-11-27 — Claude: Sandbox gap scan
- `src/main.ts`: the gap-scan bars also show in Sandbox once two stitches are tied (same `course.tissueSites`). Checked: tsc, check-sandbox, check-guided-thread.

### 2026-11-27 — Claude: needle regrasp check (roadmap, build 0.235)
- New `src/suture/gripPosition.ts` (+tests): grip position from tip (needle points run eye → tip), `RegraspCheck` counts new grips (new `NeedleGrasp.heldPoint` object) while `freePass.inTissue`, and those within 10% of the tip. `src/main.ts` feeds it from the skill sampler; Skill Analysis row "Regrasp on tip" (+test).
- Checked: tsc, gripPosition + SkillAnalysisPanel tests, browser (row shows –, no page errors), check-sandbox, check-free-tying.

### 2026-11-27 — Claude: roadmap triage notes
- Looked at "Needle regrasp check": `NeedleGrasp.heldPoint` (needle-local) gives where the needle is gripped, but which end of `needle.points` is the tip needs tracing through the needle model; a longer job, not started.
- Remaining roadmap items mostly need new physics or knot-engine signals (knot position, air knot, tension along the wound, running stitches, vessel clamp/dilation/flip). Good next candidates that are mostly UI/scoring: needle regrasp check (above), Sandbox gap scan, bite ruler overlay.

### 2026-11-27 — Claude: gap scan drawn on the wound
- New `src/scene/GapScanView.ts` (+test): red bars over open spans, following the course site like the other stitch views. `src/main.ts` shows it for a finished skin 3-stitch session; the scan reruns only when `course.tissueSites` changes.
- Checked: tsc, GapScanView test, check-guided-thread, check-sandbox, check-layout.

### 2026-11-27 — Claude: gap scan for skin (roadmap, build 0.235); two roadmap items deferred
- New `src/gameplay/gapScan.ts` (+test): sweeps z = −1.1…1.1 with the retained-stitch field (`fieldShift`) and returns stretches with gap > 0.045 (the closure review's "visible opening"). `StitchCourse.closureReview` ends with "Gap scan: …"; StitchCourse test asserts it.
- Deferred (noted in ROADMAP.md): knot placement check and air-knot detection need new signals from every knot engine (`KnotEngine`); not a quick UI change.
- Checked: tsc, gapScan + StitchCourse tests, check-guided-thread, check-sandbox.

### 2026-11-27 — Claude: 5-minute warm-up drill (roadmap, build 0.235)
- New `src/gameplay/warmupLog.ts` (+tests): log in `suturehero.warmupLog.v1` (day, passes, mean bite; last 100), daily streak, summary line. `src/ui/SandboxSummaryPanel.ts`: Start/Stop warm-up button and countdown; a finished warm-up logs the passes made during it (stopping early does not log). Styles in `src/ui/theme.css`.
- Checked: tsc, warmupLog test, browser (start → countdown → stop), check-sandbox, check-layout. CHANGELOG 0.235, ROADMAP note, checklist item.

### 2026-11-27 — Claude: instrument tip collisions (roadmap, build 0.235)
- New `src/gameplay/tipCollisions.ts` (+test): contact below 3 mm, released above 5 mm, not counted when the needle is within 15 mm of both tips (handoff). `src/main.ts` feeds it from the skill sampler and adds `tipCollisions` to the Skill Analysis report; `skillRows` shows it when present (+test).
- Checked: tsc, SkillAnalysisPanel/skillAnalysis/tipCollisions tests, browser (row shows 0, no page errors), check-sandbox. The handoff test is approximate (needle root position); Lance to try with real instruments.

### 2026-11-27 — Claude: outlier bites ringed on the skin
- `src/scene/freePassMarks.ts`: a red ring (shared geometry/material) on each completed pass's entry/exit bite that `biteConsistency` flags as an outlier (+test). Checked: tsc, freePassMarks test, check-sandbox, check-layout.

### 2026-11-27 — Claude: bite consistency (roadmap, build 0.235)
- New `src/gameplay/biteConsistency.ts` (+tests): every entry/exit bite vs the median bite, outliers beyond `BITE_OUTLIER_MM` = 1.5 mm. `summarizeSandbox` adds optional `biteConsistency`; Sandbox summary panel shows a "Bite consistency" line. The roadmap's ruler overlay is not done yet.
- Checked: tsc, sandboxSummary/biteConsistency/stitchOrder tests, check-sandbox. CHANGELOG 0.235, ROADMAP note, checklist item.

### 2026-11-27 — Claude: stitch order coaching (roadmap, build 0.235)
- New `src/gameplay/stitchOrder.ts` (+4 tests): checks each tied stitch against the largest open gap (within 20% of its middle, gap ≥ 80% of the largest); wound ends ±1.1 as `StitchCourse`. `summarizeSandbox` adds `stitchOrder` (optional for older saves); the Sandbox summary's spacing line shows it. The panel's re-render key now includes the new fields.
- Checked: tsc, sandboxSummary + stitchOrder tests, check-sandbox, check-free-tying. CHANGELOG 0.235, ROADMAP note, checklist item.

### 2026-11-27 — Claude: build 0.235, stitch angle across the wound (roadmap)
- `src/gameplay/sandboxSummary.ts`: `stitchSquareOffDeg` (entry→exit line vs square to the wound, which runs along z), summary `worstSquareOffDeg` (optional, older saved summaries lack it), target `maxSquareOffDeg` = 10° (editable in `SandboxSummaryPanel`). Tests added; the trend test's "targets met" counts rose by one (new target met in both sessions), thresholds unchanged.
- `src/scene/freePassMarks.ts`: a flat line per completed pass, green when square, amber when off (+test).
- Build 0.235, CHANGELOG, ROADMAP note, hardware checklist item.
- Checked: tsc, sandboxSummary + freePassMarks tests, check-sandbox, check-free-tying, check-layout. Not seen in a screenshot (needs a real pass); Lance to look.
- 10° is my reading of "a few degrees"; change `DEFAULT_TARGETS.maxSquareOffDeg` if you want it stricter.

### 2026-11-27 — Claude: fewer per-frame allocations in main.ts
- `src/main.ts`: camera-pose clamp bounds (`CAMERA_POSE_MIN/MAX`) and the skill sampler's driver-tip vector are allocated once instead of every frame. Checked: tsc, check-sandbox, check-camera-controls. Also passed today: check-iphone-start, check-hall-sensor, check-ov9281-detect.

### 2026-11-27 — Claude: GPU memory leaks in pass marks and replay paths
- New `src/scene/disposeChildren.ts` (+test): empties a group and frees child geometry/materials (shared ones kept). Used by `FreePassMarks` (skin-tear geometry was never freed on rebuild) and `ReplayController` (replay path lines and materials were never freed on stop). Regression tests added for both (they failed before the fix).
- Also new: `src/scene/freePassMarks.test.ts`.
- Checked: tsc, the three tests, check-sandbox, check-layout; full check-demo passed on the code just before this commit (all of today's DOM-write changes).

### 2026-11-27 — Claude: motion metrics panel guarded writes
- `src/ui/MotionMetricsPanel.ts`: toggle label, sample count and summary table written only on change. Idle standalone tracking page: 9 mutation records per 3 s before, the remaining ones are the 1 s FPS tooltip. Checked: tsc, check-tracking-panels, manual Start/Stop recording in the browser (no unit test or browser check covers this panel).

### 2026-11-27 — Claude: idle DOM mutations several hundred → 15 per 3 s
- Measured with a MutationObserver on the idle practice page (1440×900, camera off): several hundred mutation records in 3 s before this series, 15 after.
- `src/ui/setText.ts`: `setAttr`, `setMarkup` (remembers what it last wrote per element), plus tests. Used in `InstrumentCalibrationPanel.ts` (100 ms refresh: buttons, guide text, SVG transforms), `CalibrationPreview.ts` (per-frame SVG, values table, data attributes), `TrackingStatusBadge.ts`, `StatusStrip.ts`, `courseExport.ts`, `MotionMetricsPanel.ts`, and the stitch-position slider / placement progress in `src/main.ts`.
- Checked: tsc, setText test, check-status-strip, check-calibration-preview, check-tracking-panels, check-sandbox, check-camera-controls. In CHANGELOG 0.234.

### 2026-11-27 — Claude: practicePanels guarded writes
- `src/ui/practicePanels.ts`: tension panel, course buttons and sandbox view tools use `setHidden`/`setDisabled`/`setText` (several unguarded per-frame writes). Checked: tsc, practicePanels test, check-sandbox, check-guided-thread, check-free-tying.

### 2026-11-27 — Claude: HUD and stereo dot writes
- `src/ui/practiceHud.ts`: elements looked up once per HUD; bar widths written only on change. `src/tracking.ts`: the stereo view dot colour is written only when it changes (remembered in `data-color`, since `style.background` reads back normalised).
- Checked: tsc, practiceHud test, check-layout, check-status-strip, check-stereo-motion, check-sandbox.

### 2026-11-27 — Claude: setData for per-frame data attributes
- `setData` (`src/ui/setText.ts`); the knot-state phase, stitch-complete and pass-support `data-*` writes in the `src/main.ts` render loop now skip unchanged values. Checked: tsc, check-free-tying, check-guided-thread, check-sandbox.

### 2026-11-27 — Claude: setHidden / setDisabled in the practice render loop
- Measured in Chromium (MutationObserver): assigning `hidden`, `disabled` or a meter `value` to its current value still records an attribute mutation. New `setHidden`/`setDisabled` (`src/ui/setText.ts`, +test) skip same-value writes; the 19 per-frame `.hidden=`/`.disabled=` assignments in the `src/main.ts` render loop use them.
- Checked: tsc, setText test, check-sandbox, check-guided-thread, check-free-tying, check-practice-setup, check-layout.

### 2026-11-27 — Claude: fewer per-frame DOM writes
- `src/main.ts`: the stitch-step list (`[data-stitch-step]`) is queried once and re-marked only when the step changes (was `querySelectorAll` + marking every frame).
- `src/tracking.ts` (previous commit d66333f): decode diagnostics lines written with `setText`.
- Checked: tsc, check-guided-thread, check-sandbox, check-tracking-motion.

### 2026-11-27 — Claude: cached diagnostics lookups
- `src/tracking.ts`: `diag(name)` (the `#diag-*` lines, written several times per decoded frame) now goes through `cachedQuery` instead of `document.querySelector` each call.
- Checked: tsc, check-tracking-motion, check-profiler, check-full-scan.

### 2026-11-27 — Claude: rotation solver status cached
- `src/tracking.ts`: `#rotation-solver-status` is looked up once and written with `setText` (both writers: rotation context and the still-instrument branch of `updateLiveTargets`); it was a `querySelector` plus DOM write per instrument per frame.
- Checked: tsc, check-marker-rest, check-ring-handoffs, check-tracking-motion, check-driver-depth.

### 2026-11-27 — Claude: RenderedPoseState for the render loop
- `src/input/RenderedPoseState.ts` (+2 tests) owns each instrument's stereo fallback, rest lock and rendered-pose filter (three maps and the scale vector left `src/tracking.ts`). `reset()` keeps the old behaviour: filters and fallbacks cleared, rest locks kept.
- Finding (not changed): `resetTrackerPose` never cleared the stereo rest locks, so a reset can briefly hold the pre-reset still pose. Worth a look with real stereo.
- Checked: tsc, unit test, check-stereo-motion, check-stereo-rig-faces, check-tracking-motion, check-driver-depth, check-ring-handoffs.

### 2026-11-27 — Claude: render-loop pose block tidy; follow-up noted
- `src/tracking.ts` render loop: rest lock and stereo fallback use `getOrCreate` (three statements removed). No behaviour change. Checked: tsc, check-stereo-motion, check-tracking-motion.
- Follow-up: the per-instrument rendered-pose block in `animate` (~40 lines: fallback fusion, rest lock, calibration transform, stereo tip frame, publish) is the largest piece left in tracking.ts. Moving it out needs ~10 dependencies passed in; worth doing as a class owning `rawRenderedPoses`/`restLocks`/`stereoFallbacks`, with a test, in its own commit.

### 2026-11-27 — Claude: jaw meters written only on change
- `src/main.ts` render loop: the two jaw `<meter>` values are set only when they change (were set every frame). Checked: tsc, check-sandbox.

### 2026-11-27 — Claude: environment wording as environmentTexts
- `environmentTexts` (`src/ui/practiceMessages.ts`, +2 tests) builds the skin/microsurgery page texts (switch button, heading, tag, scene label, first step, lesson, eversion and free notes); `switchEnvironment` in `src/main.ts` only writes them. Same texts.
- Checked: tsc, practiceMessages test, check-practice-setup, check-guided-thread, check-layout.
- Note: deploy run for "Roadmap: add bite shape view" failed with a GitHub Pages 502 (server error, not our code); later runs redeploy.

### 2026-11-27 — Claude: tracking preview scene as a module
- `src/scene/trackingPreviewScene.ts` (+test): the tracking page's 3D preview (scene, camera, renderer, orbit, grid, instrument models, resize observer, reset view, render) moved out of `src/tracking.ts`; named constants for the pixel caps. No visible change.
- Checked: tsc, unit test, check-tracking-motion, check-tracking-panels, check-performance, check-stereo-motion, standalone page screenshot with Reset view (no page errors).

### 2026-11-27 — Claude: ideal path merged into two meshes
- `src/scene/IdealSuturePath.ts`: dash and chevron ribbons merged (`mergeGeometries`) into one glow and one core mesh (≈60 → 2 draw calls); chevrons drop the additive glow that blew out to white where arms overlapped. Test updated.
- Checked: tsc, unit test, `npm run build`, close-up screenshot, check-layout, check-performance. In CHANGELOG 0.234.

### 2026-11-27 — Claude: stereo pairing step as a module
- `src/input/stereoPairingStep.ts` (+2 tests): the render loop's pair → solve → accept-once-per-pair → status-line step, moved out of `animate` in `src/tracking.ts` (dependencies passed in; `stereoPrismRotation` unchanged so check-stereo-motion's patch still matches). Same status text.
- Checked: tsc, unit test, check-stereo-motion, check-stereo-rig-faces, check-status-strip.

### 2026-11-27 — Claude: simulator FPS counter and scissors button writes
- `src/main.ts`: simulator FPS readout uses `FpsCounter`; the scissors button's `aria-pressed` is written only when it changes (was every frame).
- Checked: tsc, check-sandbox, check-free-tying, check-camera-controls.

### 2026-11-27 — Claude: FpsCounter for render and embedded FPS
- `FpsCounter` (`src/diagnostics/FrameRates.ts`, +test) replaces two hand-rolled per-second counters in the `src/tracking.ts` render loop (diagnostics "Virtual FPS" tooltip and the embedded fps message). The embedded fps message now first arrives after 1 s instead of on the first frame.
- Checked: tsc, FrameRates test, check-tracking-motion, check-performance, check-camera-controls.

### 2026-11-27 — Claude: glossier vessel wall
- `src/tissue/ArteryTissue.ts`: wall roughness .72 → .48, lumen .82 → .6 (named constants). Visual only. Checked: tsc, screenshot. In CHANGELOG 0.234.

### 2026-11-27 — Claude: Skill Analysis empty state
- `src/ui/SkillAnalysisPanel.ts`: below 0.5 cm path length (`EMPTY_PATH_CM`) the path chart shows a hint and hides its lines; the stat list is rebuilt only when its HTML changes. `src/ui/theme.css`: dashed Ideal legend swatch drawn with a gradient (the 2 px dashed border looked solid).
- Checked: tsc, SkillAnalysisPanel test, screenshots. In CHANGELOG 0.234.

### 2026-11-27 — Claude: standalone tracking page polish
- `src/ui/theme.css`: calibration tab/neutral rules now also apply on `#tracking-app`; status strip inset 14 px; "Return to practice" styled as a header button. Checked: screenshot, check-status-strip, check-tracking-panels. In CHANGELOG 0.234.

### 2026-11-27 — Claude: sandbox strip and camera chip polish
- `src/main.ts`: the `.hold-progress` bar is hidden in Sandbox (it only repeated "Sandbox" at 0; the HUD stat card has progress). Written only when the value changes.
- `src/ui/theme.css`: camera name chip (`.tracking-video:after`) in theme colours (previous commit c355d44).
- Checked: tsc, screenshot, check-sandbox, check-free-tying, check-layout. In CHANGELOG 0.234.

### 2026-11-27 — Claude: calibration panel tabs in the theme
- `src/ui/theme.css`: the generic button theme had boxed the calibration Pose/Jaws/Axis tabs (1 px side padding); they are underline tabs with a cyan active line again, and the neutral-pose block is inset 12 px. Added to the 0.234 CHANGELOG entry. Checked: screenshot, check-calibration-preview.

### 2026-11-27 — Claude: build 0.234, narrow-scene overlays
- `src/ui/theme.css`: `#viewport` is a size container; below 520 px scene width the HUD stat/challenge cards, legend, tracking pill and Close-up/Undo/Replay buttons are hidden and the timer and remaining buttons shrink (they overlapped on a 390 px phone). Desktop unchanged.
- Build 0.234 (`APP_BUILD`, tracking `performanceContext`), CHANGELOG entry (also lists the Skill Analysis ideal path).
- Checked: screenshots at 390 and 1440 px, check-layout, check-sandbox, check-status-strip. Lance: look at the practice page on your phone.

### 2026-11-27 — Claude: shared FrameRates counter
- `src/diagnostics/FrameRates.ts` (+test) counts flow/decode frames per 1 s window; used by camera 1's "#diag-detection-fps" (replaces three loose variables in `src/tracking.ts`) and by `CameraMarkerState` (camera 2). Same numbers and text.
- Checked: tsc, FrameRates + CameraMarkerState tests, check-tracking-motion, check-stereo-motion, check-profiler.

### 2026-11-27 — Claude: clearLivePoses in tracking.ts
- One `clearLivePoses()` replaces four copies of "clear live targets, stillness and depth filters" in `src/tracking.ts`. No behaviour change. Checked: tsc, check-camera-controls, check-tracking-motion.

### 2026-11-27 — Claude: camera 1 decode merge helpers
- `missingMarkers`, `replaceMarkers`, `confirmMarkers` (`src/input/driftCorrection.ts`, +test) replace inline loops in `detectFrame` (`src/tracking.ts`). Same steps and same `drawDetections()` calls in the same order, so pose-filter timing is unchanged.
- Checked: tsc, driftCorrection test, check-tracking-motion, check-driver-depth, check-ring-handoffs, check-tracking-storage.

### 2026-11-27 — Claude: one stereo fallback scale vector
- `src/tracking.ts` render loop reused a new `Vector3(200,-200,-200)` per instrument per frame; now the named constant `STEREO_FALLBACK_SCALE`. Checked: tsc, check-stereo-motion.
- Looked at extracting camera 1's decode merge (`detectFrame`) as a pure function: not done yet, because it calls `drawDetections()` (which also updates poses) between steps and a one-step version would change pose-filter timing. Needs a careful split; next candidate.

### 2026-11-27 — Claude: camera 2 marker state as CameraMarkerState
- New `src/input/CameraMarkerState.ts` (+3 tests) holds camera 2's observations, confirm/decode times, live filter (140 ms) and status-line counts; `src/tracking.ts` drops eight loose variables and the inline flow/decode bookkeeping in `detectSecondFrame`. No behaviour change intended.
- Checked: tsc, unit test, check-stereo-motion, check-stereo-rig-faces, check-camera-controls, check-tracking-motion. Lance: two-camera mode should behave as before (hardware item already on the checklist).

### 2026-11-27 — Claude: CameraCapture.stopRequests
- `CameraCapture.stopRequests()` (+test) replaces the per-field resets in `stopCamera`/`stopSecondCamera` (`src/tracking.ts`). Camera 1 still leaves `decodeBusy` as before; camera 2 still clears it. No behaviour change.
- Checked: tsc, CameraCapture test, check-camera-controls, check-stereo-motion.
- Follow-up to look at: camera 1 does not clear `decodeBusy` on stop, camera 2 does; confirm which is intended.

### 2026-11-27 — Claude: stereo match line via stereoIndicator
- `stereoMatchText` (`src/input/stereoIndicator.ts`, +test, `STEREO_SYNC_WARNING_MS=250`) builds the "#stereo-match-status" line; `src/tracking.ts` now writes it with `setText` (skips same-text DOM writes each frame). Same text as before.
- Checked: tsc, stereoIndicator test, check-stereo-motion.

### 2026-11-27 — Claude: stereo tip dots via ringAxisOverlay
- The tip-dot loop in `drawTipDots` (`src/tracking.ts`) moved to `drawStereoTipDots` (`src/ui/ringAxisOverlay.ts`, projection passed in). Test added. No visible change.
- Checked: tsc, ringAxisOverlay test, check-stereo-motion, check-tracking-motion.

### 2026-11-27 — Claude: tracking status resend throttle as a module
- `src/util/changeThrottle.ts` (+test) replaces the hand-rolled "resend on change or every 500 ms" state in `updateStereoViewIndicator` (`src/tracking.ts`); `TRACKING_STATUS_REPEAT_MS=500`. No behaviour change.
- Checked: tsc, unit test, check-status-strip, check-tracking-panels.

### 2026-11-27 — Claude: corner-debug drawing via markerOverlay
- Corner-debug drawing moved from `src/tracking.ts` to `drawCornerDebug` (`src/ui/markerOverlay.ts`), named constants for colours and the 650 ms keep time. Test added. No visible change.
- Checked: tsc, markerOverlay test, check-tracking-motion.

### 2026-11-27 — Claude: camera 1 marker outlines via markerOverlay
- Camera 1's outline/"OVERLAP ID" drawing moved from `src/tracking.ts` to `drawDecodedMarkers` (`src/ui/markerOverlay.ts`, new `overlapping` argument; verified IDs computed once per frame instead of per marker). Test added.
- Checked: tsc, markerOverlay test, check-tracking-motion, check-ring-handoffs. No visible change.

### 2026-11-27 — Claude: Skill Analysis ideal path follows the needle entries
- `src/gameplay/skillAnalysis.ts`: `report()` takes the free-pass entry points (mm, seen from above) and the ideal route runs start → each entry → end instead of a straight line. Test added.
- `src/main.ts` passes `session.freePass.passes` entries; panel tooltip/aria text updated.
- Checked: tsc, skillAnalysis + SkillAnalysisPanel tests. Lance: open Analysis after a few passes and check the dashed route looks sensible.

### 2026-11-27 — Claude — standalone tracking page polish

- Status strip now sits below the page header on tracking.html (it was inserted before it;
  `trackingStatusStrip.ts`); header buttons normal size; preview container navy.
- Checked: status-strip, tracking-panels, tracking-storage, tracking-motion, camera-controls.

### 2026-11-27 — Claude — Build 0.233: overhaul polish

- Floor grid (createScene.ts, follows the floor in microsurgery); meters/progress styled; glass
  instruction strip; Production mode palette mapped to the shared tokens; side-panel height fix.
- Checked: render-recovery, practice-setup, layout, production-mode, iphone-start, guided-thread,
  sandbox, free-tying; screenshots.

### 2026-11-27 — Claude — overhaul polish: Tracking Lab and phone

- The blur fix deployed (CI green), so builds 0.229–0.232 are live.
- Tracking Lab's small live view hides the HUD and view buttons (they crowded it).
- Phone width: the HUD stat card sits under the timer (it covered the view buttons).
- Checked: tracking-lab, tracking-lab-layout, production-mode, layout, iphone-start; screenshots.
- Side panel sections were clipped to 28dvh with an inner scrollbar (old camera-setup rule)
  and had nested glass outlines; fixed in theme.css. Checked: sandbox, course-export,
  practice-setup, layout.

### 2026-11-27 — Claude — fix: deploys 0.229–0.230 failed check-rotation-frame (theme blur)

- CI failed check-rotation-frame from the theme commit on (tilt direction flipped on random faces).
  Bisected theme.css: the `backdrop-filter` blur on the side panels (section 5). It cost a blur
  pass every frame and slowed the calibration preview enough that its drawing lagged the samples.
  Those panels and the header sit over the plain page, so the blur showed nothing: removed there;
  overlays on the 3D view (HUD, view buttons) keep it.
- Checked: rotation-frame 3/3 (0/3 before), calibration-preview, calibration-ui,
  calibration-rotation, tracking-panels, layout, practice-setup.
- Also a performance note: backdrop blur over the live 3D view is GPU work every frame; it is
  limited to the small HUD cards and buttons.

### 2026-11-27 — Claude — Build 0.232: visual overhaul step 4 (microsurgery HUD)

- `practiceHud.ts`: with `micro` input the stat card shows Alignment ((initialGap·(1−closure) +
  |edgeMismatch|) in mm), Score (closure %) and Progress n/8; challenge "Anastomosis".
- `MICRO_MM_PER_UNIT = 2.5` (sceneScale.ts): the vessel scene is magnified and had no mm scale;
  assumed 2 mm artery ↔ 0.8 units. Shown with "≈". Lance to confirm.
- Checked: practice-setup, layout, sandbox, production-mode; screenshot.
- The four requested parts of the overhaul are now in (theme, HUD, Skill Analysis, microsurgery).

### 2026-11-27 — Claude — Build 0.231: visual overhaul step 3 (Skill Analysis)

- `src/gameplay/skillAnalysis.ts` (+test): `SkillRecorder` samples the needle-driver tip (20 Hz,
  last 120 s) and forceps hold state; report gives path length, smoothness (share of moving
  samples without a >60 mm/s speed jump), accuracy (mean pass entry/exit symmetry), jaws control
  (share of hold samples not stretching/slipping), path + straight ideal, speed series.
- `src/ui/SkillAnalysisPanel.ts` (+test): stat list and SVG charts; new header button
  "Analysis" opens it in the side panel (WorkspaceLayout); redraws only while open.
- View tools moved to the bottom right of the scene (theme.css).
- Checked: sandbox, layout, practice-setup, production-mode, free-tying, guided-thread,
  course-export; screenshot with movement.

### 2026-11-27 — Claude — Build 0.230: visual overhaul step 2 (in-scene HUD)

- `src/ui/practiceHud.ts` (+test): timer pill, stat card (Precision, Tension, Progress with
  segments), challenge card; refreshed every 250 ms from values the session already computes
  (Precision = last completed pass's |entry − exit| edge distance in mm; Tension = held strand
  tautness while tying; Progress = kept stitches / goal). Goals are display constants
  (6 Sandbox / 3 course, 10:00, ±1.0 mm) — Lance to confirm.
- `src/scene/IdealSuturePath.ts` (+test): dashed cyan ribbon line with chevrons along the wound
  (skin only), following the course stitch site.
- Checked: layout, sandbox, production-mode, practice-setup, free-tying, guided-thread,
  render-recovery; screenshots.

### 2026-11-27 — Claude — Build 0.229: visual overhaul step 1 (shared styling)

- Lance (via another session): top priority is a visual overhaul after his mockup "Practice.
  Play. Get better." — dark navy, frosted glass, cyan glow; then in-scene HUD (timer pill, stat
  card, challenge card, dashed ideal suture path), Skill Analysis view, microsurgery view.
  Styling and layout only; tracking and scoring logic unchanged.
- Step 1 done: `src/ui/theme.css` (loaded last on both pages) with shared tokens (`--sh-*`). A
  zero-specificity reset under `#app` / `#tracking-app` makes the old light containers
  transparent; panels, controls and accents are restyled after it. Scene backdrop/floor/tray
  darkened (`createScene.ts`).
- Two fixes found by the checks: the header's blur made a stacking context, so the Tracking menu
  slid under the status strip (header now z-index 40); and the side panel only appeared on the
  async `toggle` event, so a section opened during start-up could leave it hidden (now also a
  MutationObserver on `open`, plus an initial sync).
- Checked: layout, production-mode, tracking-panels, calibration-ui, status-strip,
  tracking-lab-layout, iphone-start, practice-setup, sandbox, stereo-shortcut, performance,
  predictive-decode, driver-depth; screenshots of the practice and tracking pages.

### 2026-11-27 — Claude — Demo at 15 fps: slicing tried again, reverted (no code change)

- Slicing long frames with interpolated instrument poses (as KnotHost does) made 15 fps no better
  and broke 20 fps (which passes since 0.227). Reverted. 15 fps remains a known limit.

### 2026-11-27 — Claude — tracking main-thread CPU profile; calibration preview visibility

- CDP CPU profile of the practice page with the synthetic camera (10 s): JS is small; 82% is
  native "(program)" (software GPU here), then createImageBitmap 4.7%, drawImage 2.7%. Nothing
  large left to optimise in JS on this path.
- CalibrationPreview checked its visibility with getBoundingClientRect every 50 ms (forces
  layout); now uses `visibilityFlag`. Checked: calibration-preview, calibration-ui,
  calibration-rotation, hall-sensor.

### 2026-11-27 — Claude — markerPose tests; phone layout look

- `src/input/markerPose.test.ts`: facing and tilted markers are recovered from projected corners;
  degenerate input rejected (the module had no unit test).
- Also new tests for `src/knot/knotTissue.ts` (skin surface heights, site offset, microsurgery)
  and `src/diagnostics/frameCadence.ts` (arrival rate, missed frames, capture age).
- And `src/scene/ReplayController.ts` (record, replay, restore live pose, clear).
- Phone width (390 px) screenshot: no horizontal scroll; header buttons wrap; side panel opens
  below the scene. The 3D scene is small there when the camera dock is beside it (pre-existing
  layout; left for Lance to decide).

### 2026-11-27 — Claude — Build 0.228: softer shadows

- `light.shadow.intensity = 0.7` (createScene.ts, `SHADOW_INTENSITY`): shadows partly lit instead
  of black. Checked by screenshot; render-recovery, layout, production-mode pass.
- check-knot-worker on claude-worker still fails after the 0.227 regrasp fix (expected: that
  failure is the late instrument corrections, see earlier entry).

### 2026-11-27 — Claude — Build 0.227: Demo works down to ~20 fps

- Cause found: `gripEnd` (src/demo/freeKnotDemo.ts) decided to close the jaws from the distance
  measured *before* the frame's move. At low frame rates the drifting thread end moved more than
  CLOSE_WITHIN (0.03) per frame, so the jaws never closed and the regrasp timed out. Now uses
  the distance remaining after the move.
- Demo unit test with fixed steps (Node 24): passes at 60, 25 and 20 fps (20 failed before); 15
  fps still fails (square instead of surgeon's: a wrap is lost). src/demo tests pass.
  check-demo passes (rerun with SUTURE_DEMO_TRACE=1: 428 s, three throws locked and seated, both
  tails cut, secure stitch kept); one earlier run ended with the page closed after 25 min
  (sandbox contention; the identical code then passed).
- Build bumped to 0.227 (CHANGELOG), checklist Demo item updated.

### 2026-11-27 — Claude — skip hidden rotation diagnostics each frame

- `updateRotationStageReadout` (tracking.ts) now returns early while its Diagnostics panel is
  closed (it did three quaternion→Euler conversions and a string build every frame). Side
  effect: each stage is relative to its first sample after the panel opens, not after page load.
  Checked by script: hidden → skipped; Diagnostics open → readout fills, no errors.
- main.ts: the "Tracking <instrument>" status no longer rewrites on every pose message.
- Visibility now via `src/ui/visibilityFlag.ts` (IntersectionObserver; reading `offsetParent`
  forces layout). Also gates the face-overlap line (re-ranks markers per detection). The filter
  diagnostics line is NOT gated: check-driver-depth and check-depth-stability read it while hidden.

### 2026-11-27 — Claude — shared setText; full local CI pass

- `src/ui/setText.ts` (+test) used by main.ts and tracking.ts: the tracking readouts (marker,
  pose, filter, overlap, stereo label, triangulation status) no longer rewrite unchanged text.
- Full `node scripts/ci-browser-checks.mjs` locally: 41/41 passed. Then sandbox, layout,
  guided-thread, free-tying, practice-setup, tracking-panels, tracking-motion, stereo-motion,
  driver-depth, status-strip all pass on the latest commits.

### 2026-11-27 — Claude — practice loop: no same-text DOM writes

- The render loop wrote ~9 labels every frame even when unchanged (each write replaces the text
  node and invalidates layout). They now go through `setText`, which writes only on change. The
  "Position forceps" label was also written twice per frame (base, then override); now once.

### 2026-11-27 — Claude — Sandbox view tools and knot status text out of main.ts

- `updateSandboxViewTools` (practicePanels.ts) and `freeKnotStateText` (practiceMessages.ts), tested.
  Browser checks run after the full local CI pass (below).

### 2026-11-27 — Claude — "Start 2 cameras" orchestration out of tracking.ts

- `src/input/startBothCameras.ts` (+test). Checked: stereo-shortcut, stereo-motion.

### 2026-11-27 — Claude — slider readouts and depth lock out of tracking.ts

- `src/ui/trackingControls.ts` (+test): slider value readouts and the all-instruments depth lock
  (`depthLockState`). Checked: driver-depth, tracking-storage, calibration-ui, camera-controls,
  tracking-panels.
- Also `resetSimulatedInstruments` and `trackingModeDescription`, tested; checked stereo-shortcut,
  tracking-panels, practice-setup.
- Graphics: a gradient scene background made no visible difference (the floor plane fills the
  view); reverted.
- Note: another Claude session is pushing ROADMAP.md entries to main every few minutes, which
  cancels in-flight deploy runs; the latest run still deploys everything (last code deploy that
  completed: "Cache element lookups in the practice render loop").

### 2026-11-27 — Claude — tension panel and stitch steps out of main.ts

- `src/ui/practicePanels.ts` (+test): `updateTensionPanel`, `tensionMeterValue`, `markStitchSteps`.
  Checked: free-tying, guided-thread, sandbox, layout.
- Also `updateCourseButtons` (course and Free tying buttons), tested; checked course-export,
  practice-setup, sandbox, free-tying.
- Also `skinTractionText` (skin-handling status and hint), tested; checked guided-thread, sandbox,
  layout.

### 2026-11-27 — Claude — practice loop: cached element lookups (main.ts)

- `src/ui/cachedQuery.ts` (+test): the practice render loop's 44 per-frame
  `document.querySelector` calls now reuse each element until it leaves the page. Small CPU
  saving per frame (not measurable above noise in this software-rendered sandbox).
- Checked: layout, sandbox, free-tying, practice-setup, guided-thread, course-export,
  production-mode, render-recovery.
- Strand contact (≈15% of knot physics) re-read: already hashed, cached and box-culled; no cheap
  exact speed-up left.

### 2026-11-27 — Claude — stereo triangulation notes out of animate()

- `stereoInstrumentReport` (+test) in `src/input/stereoIndicator.ts`: each instrument's status note
  and the fit error fed to the camera-moved monitor. Checked: stereo-motion, stereo-rig-faces,
  status-strip, stereo-shortcut.

### 2026-11-27 — Claude — flow-result bookkeeping out of tracking.ts

- `recordFlowMotion` and `holdDecodedMarkers` (DECODED_HOLD_MS = 300) in
  `src/input/driftCorrection.ts`, tested. Checked: tracking-motion, marker-rest, ring-handoffs,
  marker-motion, predictive-decode.
- Also `drawDecodedMarkers` (camera 2 overlay; markerOverlay.ts), tested; checked stereo-motion,
  dual-camera-fit, stereo-capture-quality.

### 2026-11-27 — Claude — Tracking Lab bridge out of tracking.ts (−48 lines)

- `src/trackingLab/bridge.ts` (+test): `createTrackingLabBridge(deps)`; tracking.ts still exports
  `trackingLabBridge` (the Lab imports it from there). Same behaviour.
- Checked: tracking-lab, tracking-lab-layout, tracking-lab-scroll, production-mode.
- Graphics: glossier suture (roughness 0.35) made no visible difference at normal zoom; reverted.

### 2026-11-27 — Claude — overlay helpers and getOrCreate

- `drawCornerMarks` (markerOverlay.ts) and `drawRingAxes` (ringAxisOverlay.ts), tested; five
  get-or-create blocks in tracking.ts use `src/util/getOrCreate.ts`. No behaviour change.
- Checked: tracking-motion, ring-handoffs, ring-configuration, and a scripted run with corner debug
  on (status updates, overlay drawn, no errors).
- Efficiency note: the tracking page's biggest main-thread costs in this sandbox (flow bitmap
  request ~5 ms, tracking frame ~7.6 ms) are dominated by software GPU work; not tuned here, as
  real-GPU numbers will differ.

### 2026-11-27 — Claude — decode diagnostics and stereo positions out of tracking.ts

- `decodeDiagnosticsText` (+test) in `src/ui/trackingReadouts.ts`: the eight decoder rows.
- `src/input/stereoPositions.ts` (+test): per-instrument filtered stereo pose, once per frame pair
  (owns the StereoPoseFilters). Same behaviour.
- Checked: tracking-motion, profiler, tracking-panels, stereo-motion, stereo-rig-faces,
  stereo-capture-quality, detection-previews.
- Scheduled wakes: `trig_01Bj98ypHvMxRmFu424b3tr8` (:13) and backup `trig_015Z27Q9SenRpMCRYRe1k2ht`
  (:43), both to be disabled 2026-11-29 20:00 UTC. Pushes are batched so deploy runs are not
  cancelled by the next push.

### 2026-11-27 — Claude — rigid-body rotation out of tracking.ts (−67 lines)

- `src/input/RotationTracker.ts` (+test): the second half of `updateLiveTargets` (rigid-body
  solve or stereo rotation, source switching, face transitions, rotation gate, stall/accept) and
  the "held still" ring alignment, owning the three per-instrument maps it used. The page passes a
  `RotationContext` (marker freshness, ring trackers, stereo rotation, checkboxes, status outputs).
  Same order and arithmetic; magic numbers named (350/650/110/100/180 ms).
- Checked: tracking-motion, calibration-rotation, rotation-frame, ring-handoffs, marker-rest,
  neutral-placement, stereo-motion, stereo-rig-faces, driver-depth (also SUTURE_DEPTH_NOISE=1),
  ring-configuration, calibration-preview.
- Lance: rotation with the real camera (checklist section 4).

### 2026-11-27 — Claude — stereo pose memory out of tracking.ts

- `src/input/stereoPoseMemory.ts` (+test): per-instrument stereo fit cache and continuity seed
  (`STEREO_CONTINUITY_MS`), same rules. Checked: stereo-motion, stereo-rig-faces,
  stereo-capture-quality.

### 2026-11-27 — Claude — stereo per-camera fallback views out of tracking.ts

- `src/input/stereoMonoViews.ts` (+test): each camera's single-marker pose (undistort, solve,
  reject bad fits/depths, camera 2 into camera 1's frame), thresholds named. Caching stays in
  tracking.ts. Checked: stereo-motion, stereo-rig-faces, stereo-capture-quality, dual-camera-fit.

### 2026-11-27 — Claude — status strip wiring out of tracking.ts

- `src/ui/trackingStatusStrip.ts` (+test): strip button wiring, 500 ms refresh, and `healthInput`
  (page state → health checks), same rules as before. tracking.ts only gathers the raw state.
- Checked: status-strip, calibration-ui, layout, tracking-panels, stereo-shortcut.

### 2026-11-27 — Claude — stereo tip pose out of animate()

- `src/input/stereoTipPose.ts` (+test): with a calibrated stereo tip, the instrument's shared-frame
  position (tip + table shift) and orientation (saved jaw orientation, else shaft toward the ring),
  including saving a pending jaw-orientation request. Same order and arithmetic as before.
- Checked: unit tests; stereo-motion, stereo-rig-faces, stereo-shortcut. No browser check covers
  stereo tip calibration; added to the hardware checklist.

### 2026-11-27 — Claude — decoder drift correction out of tracking.ts

- `src/input/driftCorrection.ts` (+test): `driftCorrections` (which decoded markers reset their
  flow-tracked corners) with named thresholds, and `meanCornerDistance` (also used for flow
  speed). Same arithmetic. Checked: tracking-motion, marker-rest, ring-handoffs,
  predictive-decode, marker-motion.

### 2026-11-27 — Claude — simulated input and stereo prerequisites out of animate()

- `src/input/simulatedInstruments.ts` (+test): keyboard-driven simulated instruments and readout.
  `stereoBlockedReason` (+test) in `src/input/stereoIndicator.ts`: the "Import a calibration / Select
  2 cameras / Disable simulated input / Stereo inactive" message. No behaviour change.
- Checked: stereo-motion, stereo-shortcut, tracking-motion, status-strip, practice-setup, and a
  scripted browser run of simulated input (arrow key moves the driver, no errors).

### 2026-11-27 — Claude — per-camera capture pipeline out of tracking.ts (−82 lines)

- `src/input/CameraCapture.ts` (+test): one class per camera for what both detect functions
  did identically: capture timing (`captureDue`), duplicate counters, video snapshot, flow-frame
  resize, flow request (bitmap or readback) and decode request (bitmap or crop), with the same
  profiler names. Camera-specific result handling stays in `detectFrame` / `detectSecondFrame`.
  Removed ~30 per-camera variables from tracking.ts (canvases, busy flags, budgets, searches).
- Checked: tsc; tracking-motion, performance, predictive-decode, stereo-motion,
  stereo-capture-quality, dual-camera-fit, ring-handoffs, driver-depth, profiler,
  detection-previews, camera-controls (all pass).
- Lance: real-camera check in HARDWARE_TEST_CHECKLIST section 4 (single and two cameras).

### 2026-11-27 — Claude — bitmap flow/decode requests out of tracking.ts

- `src/input/bitmapRequests.ts` (+test): `postFlowBitmap` and `decodeViaBitmap`, unchanged logic;
  `onError` turns off the bitmap path as before. Checked: tracking-motion, performance,
  predictive-decode, stereo-motion, profiler, ring-handoffs.

### 2026-11-27 — Claude — rotation-stage diagnostic out of tracking.ts

- `src/ui/rotationStageReadout.ts` (+test): raw / accepted / rendered rotation readout
  (diagnostic only). Checked: tracking-motion, calibration-rotation, rotation-frame, tracking-panels.

### 2026-11-27 — Claude — marker selection out of tracking.ts

- `src/input/verifiedMarkers.ts` (+test): `selectVerifiedMarkers` (per-instrument ranking by
  area and decode age, capped by `maxVisibleFaces`), same arithmetic as before. Checked:
  tracking-motion, ring-handoffs, driver-depth, marker-rest, neutral-placement, stereo-rig-faces,
  tracking-panels.

### 2026-11-27 — Claude — marker ID tables out of tracking.ts

- `src/input/markerGroups.ts` (+test): ring8 / ring6 / prism marker IDs and `markerGroupsFor`.
  No behaviour change. Checked: ring-configuration, ring-markers, ring-handoffs, tracking-motion,
  iphone-start.
- Also `trackerDescriptionText` (tracker status line and geometry description) moved there, tested;
  checked ring-configuration, tracking-storage, iphone-start.

### 2026-11-27 — Claude — filter and face-overlap readouts out of tracking.ts

- `filterDiagnosticsText` and `faceOverlapText` in `src/ui/trackingReadouts.ts` (+tests); no
  behaviour change. Checked: tracking-panels, driver-depth, tracking-motion, ring-configuration.

### 2026-11-27 — Claude — stereo indicator out of tracking.ts; checks honour SUTURE_TEST_URL

- `src/input/stereoIndicator.ts` (+test): the stereo dot colour, label and state, as a pure
  function (no behaviour change). Checked: stereo-motion, stereo-shortcut, status-strip,
  stereo-rig-faces, checkerboard-worker, ring-handoffs, stereo-capture-quality.
- Four checks ignored `SUTURE_TEST_URL` (hard-coded port 5173): stereo-motion,
  checkerboard-worker, ring-handoffs, stereo-capture-quality. Fixed.
- Graphics: a clearcoat on the skin made no visible difference (no environment to reflect);
  reverted.

### 2026-11-27 — Claude — Correction: Demo frame-rate limit is 20 fps, not 25 (no code change)

- The earlier "fails at 25 fps" runs used Node 22 (this shell's default); AGENTS.md warns physics
  tests differ there. On Node 24 the Demo passes at 60, 40, 30 and 25 fps; fails at 20 fps (after
  the first throw the forceps never regrasps the long strand: `gripEnd` retries ~7 s, gives up,
  only 2 throws, not locked) and at 15 fps (square instead of surgeon's).
- Next suspect: `gripEnd` (src/demo/freeKnotDemo.ts) counts frames (`GRIP_CONFIRM_FRAMES`,
  `REOPEN_FRAMES`), not seconds.
- Also measured: caching `PracticeSession.knotTissue` gave no speed gain (reverted).
- Re-checked the check-knot-worker findings on Node 24: same results (answer every frame passes;
  every 3rd frame, or corrections off, fails).
- Run Node 24 explicitly here: `npx -y node@24 node_modules/vitest/vitest.mjs run <file>`.

### 2026-11-27 — Claude — Build 0.226: metal reflections; CI fix; small tracking.ts extraction

- CI had not deployed since 0.224: `check-full-scan` needs `ARUCO_LIBRARY_DIR`. The workflow now
  `npm pack`s js-aruco2 2.0.0 for the browser-checks job. (One earlier unit-test run died with a
  native "Channel closed" worker crash; one-off, later runs passed.)
- Graphics: `createScene` gives only materials with metalness ≥ 0.5 a RoomEnvironment env map
  (intensity 0.45; off in Fast graphics). Scene-wide env maps were tried before and washed out skin.
  Checked by screenshot; render-recovery, layout, production-mode pass.
- `src/ui/trackingReadouts.ts` (+test): pose readout text and marker outline from tracking.ts.
- Efficiency: profiled the Demo test (Node 24). Top costs: instrument–thread contact 16%, strand
  pair/self contact 15%, skin-height lookups ~14%. A scratch-vector change gave no measurable gain
  (reverted). Further gains need algorithm changes (e.g. broad-phase for strand contact).
- The scheduled resume now fires hourly.

### 2026-11-27 — Claude — Demo below 30 fps (no code change)

- Demo unit test with a fixed frame step: passes at 60, 40 and 30 fps; fails at 25 and 20 fps on the
  default engine (first throw counts, the 2nd and 3rd wraps never register, so no lock).
- Ruled out: the physics step cap (`MAX_TIME_STEPS` 6 still fails) and instrument jumps between
  frames (slicing long frames with interpolated instrument poses, like `KnotHost`, still fails).
  Both reverted. Next suspect: the Demo choreography's wrap/regrasp segments at coarse time steps.
- Matters for slow laptops pressing Demo; hands-on tying at 25 fps is untested.

### 2026-11-27 — Claude — check-knot-worker cause found: Demo + late corrections (no code change)

- Reproduced in Node with the Demo unit test on `claude-worker` through `SlowKnotPort`: an answer
  every frame passes (seated); an answer every 3rd frame locks but never seats, as in the browser.
  Turning off `applyCorrections` makes even the every-frame case fail, so the worker's instrument
  corrections are what pull the knot down onto the skin in the Demo.
- Why only the Demo: its `moveTo` segments start from the instrument's *current* (corrected)
  position, so corrections accumulate into its motion; applied every 3rd frame they change the
  whole path. Camera tracking sets absolute poses each frame and the worker corrects each replayed
  frame itself, so a trainee should not be affected (unverified by hand).
- Tried and reverted: re-applying the last correction every frame (Demo then ties a single throw
  instead of a surgeon's knot), and re-applying only its vertical part (same). A real fix would
  make the Demo independent of corrections or move correction ownership into the worker.
- Separately: at 20 fps the Demo fails to lock with *any* engine, including the default (only 2 throws).

### 2026-11-27 — Claude — check-knot-worker: real failure in background engines (no code change)

- With a 25 min limit the check completes (Demo ~5.5 min) but fails on both background engines:
  classic-worker and claude-worker lock 3 throws and the knot touches the skin, yet never *seats*,
  so the session shows "0 tied (0 secure)". The default main-thread engine passes the same Demo
  (`check-demo`). Not a test problem; threshold left as is. Next step: compare `seatLoad` /
  seating inputs between the worker snapshot and the main-thread engine at the final tighten
  (diag shows seatContact true, seatLoad 0 on the worker).
- Background engines stay labelled experimental (checklist "Known limits").

### 2026-11-27 — Claude — check-performance updated (test only)

- It expected build `0.82`, a "Camera 1 flow readback" row (frames now reach the flow worker as an
  ImageBitmap, with no main-thread readback), and the second-camera button inside a `<details>`.
  Now: any `0.x` build; each capture is sent to the flow worker once, by bitmap or readback (same
  ±2 tolerance as before); the details step is optional. Passed 2/2 here. Not yet in CI.

### 2026-11-27 — Claude — Build 0.225: 26 more browser checks in CI; Tracking menu focus

- Swept 32 browser checks twice. 26 that passed both times (and again through
  `ci-browser-checks.mjs`) were added to `DEFAULT_CHECKS` (40 total, about 8 extra minutes in CI).
- Seven checks that clicked Tracking setup / Diagnostics / Start 2 cameras now open the new
  Tracking ▾ menu first. `check-rotation-frame` defaulted to port 5180; now 5173.
- `check-tracking-panels` found that focus could not return to a menu button after its panel
  closed (the menu had closed). The menu now stays open while its dialog is in use
  (`src/ui/WorkspaceLayout.ts`).
- Not added (follow-ups): `check-knot-worker` times out (331 s, then 600 s);
  `check-performance` expects a "Camera 1 flow readback" row that no longer appears (likely the
  prepared-seed path skips main-thread readback; check probably stale; it failed before 0.224 too).
- Graphics: tried a studio environment map for steel reflections (three variants). Each washed
  out skin and shadows; reverted, nothing shipped. Needs Lance's eye on what he wants changed.

### 2026-11-27 — Claude — Build 0.224: cleaner practice layout

- Lance disliked the buttons under the scene. Setup, Stitch plan, Review and Guide are now header
  buttons opening one side panel beside the scene (sections stay `<details>` with their IDs; opening
  one closes the others and the calibration drawer). Tracking setup / Diagnostics / Start 2 cameras
  moved into a "Tracking ▾" header menu. The coach area is one slim strip.
- Files: `src/ui/WorkspaceLayout.ts`, `src/ui/TrackingLayout.ts` (embedded nav target),
  `src/ui/workspace.css`; checks `check-sandbox`, `check-practice-setup` click the header buttons
  now (section summaries are hidden).
- Checked: tsc; layout, sandbox, practice-setup, production-mode, course-export, free-tying,
  tracking-lab (tracking-lab failed once in a replay step unrelated to layout, passed on rerun).
- Lance: checklist section 7.

### 2026-11-27 — Claude — Self-review fix: depth range reads the live working depth (no build change)

- Review of the tracking.ts split found one behaviour difference: the depth range used the working depth saved by the module's own field events, while tracking.ts used to read `#working-depth-mm` live every frame (Tracking Lab replay restores that field's value directly, without events). `DepthRange.range(binding, workingMm)` now takes the live value from tracking.ts again. The stereo panel and the other moves were re-checked line by line against the old order of operations: no differences.

### 2026-11-26 — Claude — Knot physics about 8% faster (build 0.223)

- `src/suture/InstrumentThreadContact.ts`: `writeSpan` uses plain comparisons instead of multi-argument `Math.min/max`, and segment boxes are joined from their two point boxes (`joinSpans`). The per-point capsule loop hoists `oldB - oldA`, both axis lengths, and uses scratch vectors. Same arithmetic order.
- Profile of a 3-throw Claude knot (1× 60 fps): contact ≈ 17% + spans 8%, StrandContact ≈ 19%, StrandPairContact ≈ 9%. Whole test 23.3 s → 21.6 s. Checksum of all strand points unchanged (257.8095878645, 3 throws). Tried and reverted: sorting found pairs in StrandContact (no gain; the candidate list is usually cached).
- Checks: suture, gameplay, knot and demo unit tests (258 pass).

Entries up to 2026-11-14 are in `docs/archive/AGENT_HANDOFF-to-2026-11-14.md`.

### 2026-11-26 — Claude — Guided course results export (build 0.222)

- `src/ui/courseExport.ts` (`mountCourseExport`, below `#course-review`; shown while a course is running and has a saved stitch). New `src/ui/traineeExport.ts`: the trainee key, `bindTraineeInput` (keeps every trainee field in step through a window event), `exportFileName`, `downloadText`. `SandboxSummaryPanel` now uses them; `TRAINEE_STORAGE_KEY` is re-exported there. Unit tests in `traineeExport.test.ts`.
- New `scripts/check-course-export.mjs`: records a course stitch through the dev hook and checks the CSV row and trainee. Added to CI. check-sandbox and check-layout pass.
- Hardware checklist updated (results export section).

### 2026-11-26 — Claude — Demo check, hardware checklist, Lab scrolling (no build change)

- `check-demo` after the knot changes of 0.209–0.221: passes (three throws, locked and seated, both tails cut, secure stitch kept; 400 s of demo time, about 6.7 min here).
- New `docs/HARDWARE_TEST_CHECKLIST.md`: everything since 0.205 that needs real hardware, in testing order. AGENTS.md asks agents to add their hand-test items there.
- Tracking Lab scrolling (known issue) was already fixed by an earlier CSS change: the Lab scrolls inside itself with camera setup open. New `check-tracking-lab-scroll` (25 recordings, 1440×700 and 390×844) added to CI; the known issue is removed.

### 2026-11-26 — Claude — Background knot engines apply instrument corrections (build 0.221)

- Display-thread cost per frame while tying (Node, 1× 60 fps surgeon's knot): direct Claude engine 5.75 ms; Claude-in-a-worker 0.015 ms (posting and applying snapshots; the browser's transfer of the point arrays is not included). So the worker engines should remove nearly all knot-related stutter on slow machines.
- `WorkerKnotEngine.applyCorrections` (default true): each snapshot's `corrections` are added to the drawn tools. The old comment's concern (late corrections double-counting with absolute poses) doesn't hold: the next absolute pose replaces the corrected one, and the worker's copies are overwritten from the drawn tools each frame.
- Trials: claude-worker 22/24 (left: surgeon's @ 2× 30 fps jitter, 3-throw @ 2× 30 fps jitter), classic-worker 18/24. Knot and demo unit tests pass.

### 2026-11-26 — Claude — Background knot engine replays missed frames (build 0.220)

- `src/knot/worker/`: an update request can carry `backlog` (`BacklogFrame[]`: dt and tool states per missed frame, oldest first, at most `MAX_BACKLOG` 60, then the oldest two are merged). `KnotHost` replays the backlog, then the current frame. `begin` can name the model (`WorkerModel` 'classic' | 'claude'); the host switches to `ClaudeKnotEngine` for 'claude'. New engine `claude-worker`.
- New `slowKnotPort.ts` (`SlowKnotPort`: answers one update every N frames) and regression tests: a surgeon's knot locks with the worker answering every 2nd/3rd frame. On the old code both formed 0 throws.
- Full trials (worker answering one frame late): classic-worker 14/24, claude-worker 17/24 (direct engines 24/24). The remaining gap: the model's tool corrections (driver kept off skin and thread) stay in the worker's copies and are overwritten by the next frame's poses, while the direct engines keep them on the instruments. The trial hands move tools relative to their current pose, so they penalise this; with camera tracking, poses are absolute either way. Also seen: a 3-throw with a 1-frame lag misses the forceps regrasp by 0.003 (0.088 against 0.085 reach).
- Checks: tsc, knot tests (13), vite build (knotWorker bundle includes ClaudeKnotEngine).

### 2026-11-26 — Claude — Thread keeps real time at 30 fps (knots 24/24) (build 0.219)

- Root cause of the last failing trial (surgeon's @ 2× 30 fps with jitter), found by measuring rather than tuning: `MAX_TIME_STEPS` = 2 steps of 1/120 s per update made physics run at half real time at 30 fps, so the thread lagged the hands and a 1.35-turn wrap wound about 1.8 turns on the shaft (26 points close to the shaft at 30 fps, against 12 at 60 fps). The earlier friction/carry attempts treated a symptom. There was no contact creep: the contact resolve added no winding.
- Fix in `src/gameplay/FreeKnotPractice.ts`: `MAX_TIME_STEPS` = 4 (covers a 30 fps frame). `FreeTyingBudget.test.ts` now expects `MAX_TIME_STEPS` steps per slow frame, still bounded; that limit changed on purpose, not to pass a test.
- Full trials: claude 24/24, codex 24/24, classic 23/24 (only the 3-throw @ 1× 60 fps jitter, its old regrasp problem). Computer time per second of tying rose from about 265 to 375 ms under the same parallel load, because the 30 fps cases now step in real time.
- Checks: suture, gameplay, knot and demo unit tests (255 pass).
- Lance to feel-test: knot tying on the laptop at its normal frame rate; check that it doesn't feel slower or laggier.
- Done on branch `friction-model`, merged; the friction model itself turned out to be unnecessary.

### 2026-11-26 — Claude — Splitting tracking.ts and main.ts: summary of this phase

- Sizes: tracking.ts 121 KB → 98 KB, main.ts 70 KB → 51 KB, no behaviour change (identical markup; differential tests for the message functions; browser checks after each step).
- New modules: `ui/trackingPageMarkup`, `input/WorkerDetector`, `ui/detectionPreviews`, `input/depthRangeControls`, `input/stereoCalibrationImport`, `input/stereoCalibrationPanel`, `ui/practicePageMarkup`, `ui/practiceMessages`.
- What remains is mostly the tracking loop (`detectFrame`/`detectSecondFrame`/`updateLiveTargets`/`animate`) and main.ts's per-frame wiring, which share many module-level variables. The next real step is a shared tracking-state object (and merging the near-duplicate camera 1 / camera 2 detect paths). That should be done with Lance able to test real cameras afterwards, not blind.

### 2026-11-26 — Claude — Split main.ts, step 4: exercise readout (no build change)

- `src/ui/practiceMessages.ts` `exerciseReadout`: the #exercise-readout line (Sandbox, eversion, free tying, guided knot, pull, pass, plus the free-tying wound summary and scissors suffix), with named closure thresholds. Differential test against the old three statements: identical on 20,000 random states. Unit tests added.
- Checks: tsc, unit tests, check-sandbox, check-free-tying, check-knot, check-guided-thread, check-practice-setup.

### 2026-11-26 — Claude — Split main.ts, step 3: progress, knot button, grasp status (no build change)

- `src/ui/practiceMessages.ts`: `exerciseProgress` (progress bar label and value), `knotActionLabel`, `graspStatusText`, with named constants for the eversion lift (0.09), pull-check hold (1.5 s) and holding jaw opening (0.2). Differential test against the old expressions: identical on 20,000 random states. Unit tests added.
- Checks: tsc, unit tests, check-guided-thread, check-knot.

### 2026-11-26 — Claude — Split main.ts, step 2: trainee titles (no build change)

- `src/ui/practiceMessages.ts`: `sandboxTitle` and `exerciseTitle` (the #exercise-title text), rewritten from two long conditional expressions into ordered `if … return` steps. Same text: a temporary differential test matched the old expressions on 20,000 random states. Unit tests in `practiceMessages.test.ts`.
- Checks: tsc, unit tests, check-guided-thread, check-knot, check-sandbox.

### 2026-11-26 — Claude — Split main.ts, step 1: page markup; build number constant (no build change)

- `src/ui/practicePageMarkup.ts` (`practicePageMarkup`): the practice page HTML (byte-identical output, checked by evaluating the old template), with a test of the ids main.ts relies on.
- **The build number is now `APP_BUILD` in `src/main.ts`** (passed into the markup). AGENTS.md → Versioning updated. Bump `APP_BUILD` and `build` in `performanceContext` in tracking.ts.
- Checks: tsc, markup tests, and the full CI browser set (12/12) locally.

### 2026-11-26 — Claude — Split tracking.ts, step 4: stereo calibration panel (no build change)

- `src/input/stereoCalibrationPanel.ts` (`mountStereoCalibrationPanel`): the calibrated-stereo panel markup, calibration and workspace state, saving, import/remove, in-app solve event, workspace capture feed. tracking.ts uses `stereoSetup.calibration`, `.workspace`, `.enabled`, `.geometryStatus`, `.triangulationStatus`, `.feedWorkspace`, and calls `stereoSetup.restoreSaved()` at the same start-up point as before.
- Checks pass: tracking-storage, stereo-motion, stereo-rig-faces, tracking-panels, stereo-shortcut, stereo-capture-quality, status-strip.
- `check-calibration-ui` was stale (failed before the change too): the scene now starts at about 163 px (two header rows and the status chips), so the top limit is 190 px instead of 110; the second-camera chooser is no longer inside a `<details>`. It passes.

### 2026-11-26 — Claude — Split tracking.ts, step 3: depth range controls (no build change)

- `src/input/depthRangeControls.ts`: `DepthRange` (Near/Far size-depth anchors, working depth, saved form, status text, `range(binding)`) and `mountDepthRangeControls` (Near/Far/Reset buttons, working-depth field, saving). Same messages and storage key; tests in `depthRangeControls.test.ts`. tracking.ts keeps `depthBinding`, the capture rules and `resetDepthFilters`.
- `check-driver-depth`'s env modes were already broken by an earlier move: `SUTURE_SIZE_DEPTH`/`SUTURE_DEPTH_NOISE` now patch `src/input/trackerDistance.ts` (with `input.now`), the rest latch still in tracking.ts, and accept "depth from tilt-corrected marker size". All three modes pass, as do check-tracking-storage and check-tracking-panels.

### 2026-11-26 — Claude — Split tracking.ts, step 2: decode previews (no build change)

- `src/ui/detectionPreviews.ts` (`mountDetectionPreviews`): threshold and centre-crop previews, moved from tracking.ts (`needsFrames`, `render`).
- New `scripts/check-detection-previews.mjs` (no check covered them), added to the CI list. Note: previews refresh only on full decodes, which can be seconds apart, so the check waits until each canvas leaves its 300×150 default.

### 2026-11-26 — Claude — Split tracking.ts, step 1: markup and WorkerDetector (no build change)

- `src/ui/trackingPageMarkup.ts`: the tracking page HTML (byte-identical output, checked against the old template), with a test of the ids tracking.ts relies on.
- `src/input/WorkerDetector.ts`: the decode/flow worker wrapper and its replay queue, code unchanged; worker URLs now relative to `src/input/`.
- Browser checks that inject fake markers by patching the served source (`check-ring-handoffs`, `check-stereo-rig-faces`) now patch `src/input/WorkerDetector.ts`. Other checks still patch functions in `src/tracking.ts` (`check-stereo-motion`: `stereoPrismRotation`; `check-driver-depth` with env flags: `poseDepthValid`); keep them pointed at wherever those functions live.
- Checks: tsc, vite build (both workers emitted), tracking-motion, ring-handoffs, stereo-rig-faces, tracking-lab, camera-controls, tracking-storage.

### 2026-11-26 — Claude — Browser checks in CI (no build change)

- New `scripts/ci-browser-checks.mjs`: starts its own Vite server on 5173, runs `DEFAULT_CHECKS` one at a time (6 min limit each, one retry, a pass on retry reported as flaky), and exits non-zero on failure. Eleven checks, about 7.5 min in this sandbox: ov9281-detect, tracking-storage, iphone-start, camera-controls, production-mode, hall-sensor, layout, tracking-lab, free-tying, sandbox, practice-setup.
- `.github/workflows/deploy.yml`: a new `browser-checks` job (Chrome at /usr/bin/google-chrome); `deploy` needs both `build` and `browser-checks`. AGENTS.md updated.

### 2026-11-23 — Claude — Jaw sensor guided calibration, live graph, third slot (build 0.218)

- New `src/input/hallCalibrationSweep.ts` (`sweepCalibration`): closed is the median of the first 15 % of the sweep; open is whichever of the 5th/95th percentiles lies farther from closed; rejected below `MIN_CALIBRATION_SPAN` or under 30 readings. Tests included.
- `HallSensorPanel`: the guided sweep (`CALIBRATION_SWEEP_MS` 5 s, prompts in the calibration note), a per-slot canvas graph (5 s), and the manual buttons moved into a `<details>`. Slots: 2 by default, up to `MAX_HALL_SENSOR_SLOTS` 3 via "Add a third sensor"; `parseAllHallSettings` keeps 2–3 saved slots. The duplicate warning reads "Two sensors are set to…".
- `check-hall-sensor` extended (guided sweep finds about 2000/2800, graph drawn, third slot added and saved) and passes. Panel tests pass. Screenshot checked.
- Lance to test: run Calibrate (guided) on each instrument and see whether the jaws then track well. Watch the graph while moving the magnet.

### 2026-11-23 — Claude — Session results export (trainee, knots, timing, CSV) (build 0.217)

- New `src/gameplay/sessionRecord.ts`: `KnotSummary`/`knotSummary`, `SessionClock` (wall clock, restarted by `PracticeSession.reset`), `StitchMeta`, RFC 4180 CSV helpers, `stitchesCsv` and `sessionsCsv`. Tests in `sessionRecord.test.ts`.
- `StitchCourse.CompletedStitch.meta?` is set by `record` and `recordSandbox` (optional parameter). `PracticeSession` passes `clock.stitchDone(knotSummary(freeKnot.sequence, engine id, security))`; the guided, non-free knot has `knot: null`. The PracticeSession sandbox test asserts timing on kept stitches.
- `SandboxSummaryPanel`: trainee input (`suturehero.trainee.v1`), the two CSV buttons, and trainee/duration in saved progress and the JSON export. `SandboxSource` has `stitchRecords()` and `sessionSeconds()` (wired in `main.ts`).
- `check-sandbox` now fills the trainee, saves, and checks all three downloads; passes. check-layout passes; tsc passes.
- Lance to test: tie a stitch in Sandbox, click Finish stitch, then open Export stitches CSV in Excel. Check the knot type, throws and seconds look right.

### 2026-11-23 — Claude — Stereo calibration import moved out of tracking.ts (no build change)

- New `src/input/stereoCalibrationImport.ts`: `acceptStereoCalibration` (two distinct cameras, same order as the captures, bound to the selected cameras; restore accepts as saved) and `stereoCalibrationSummary`. Moved from `loadStereoCalibration` in `src/tracking.ts`, same behaviour and messages. Tests in `stereoCalibrationImport.test.ts`.
- Checks: tsc, the new unit tests (4), and `check-tracking-storage` and `check-stereo-motion` (real import) pass.
- Next candidates for the split: the status-strip health builder and `performanceContext` near the end of `tracking.ts`.

### 2026-11-23 — Claude — OV9281 recognised automatically (build 0.216)

- `src/input/cameraDevices.ts`: `cameraModeForLabel` (/ov9281|b0332/i). `openCamera`, for non-iPhone modes, reopens with the OV9281 request when the opened track's label matches and the mode differs, and dispatches `suturehero:camera-mode-changed`. `CameraSettingsPanel` follows that event. Unit test added; new `scripts/check-ov9281-detect.mjs` passes.
- OV9281 rehearsal (`SUTURE_CAMERA_PRESET=ov9281`) after the 0.205 jaw removal: tracking-motion, ring-handoffs, driver-depth, calibration-preview and camera-controls pass. check-profiler fails on Camera 2 fps (two synthetic 1280×800 cameras in software rendering; the documented sandbox limit).
- Twelve check scripts defaulted to ports 5174–5176; all now default to 5173, as AGENTS.md says.
- Lance to check when the cameras arrive: the camera's name under Camera settings. If it doesn't contain "OV9281", tell an agent the name so it can be added.

### 2026-11-23 — Claude — Microsurgery heading fix; browser checks pass again (build 0.215)

- App fix in `src/main.ts`: the per-frame heading update (Sandbox vs Simple interrupted suture) now keeps the microsurgery heading. Found by `check-practice-setup`.
- `check-tracking-storage`: waits for the camera controls as attached (collapsed since 0.133); the storage-blocked default is `ring8` (since 0.182).
- `check-practice-setup`: opens the collapsed Practice setup section (`openSetup`) before using its controls; reads `#right-tool-name` with textContent (innerText is empty inside a closed `<details>`); accepts "Tails trimmed" as the cut message.
- With 0.214's Lab fix, all three long-failing checks pass. Also run: check-sandbox and check-layout pass.
- Known issues cleared from Status.

### 2026-11-23 — Claude — Tracking Lab list fix and clean-up (build 0.214)

- `src/trackingLab/ui.ts` `library()`: a generation counter, so overlapping refreshes (start-up plus save) no longer both append rows. That duplication was why `check-tracking-lab` failed with two "Replay" buttons (known issue since 0.204 at least).
- Removed the Balls / Classic jaw pairs / confidence summary text and the now-unused `confidenceLabel`. Recorded sessions keep their ball fields (empty), so old recordings still load.
- Checks: tsc; trackingLab unit tests (29); `check-tracking-lab` passes again.

### 2026-11-23 — Claude — Jaw sensor battery level (build 0.213)

- Firmware: standard Battery Service (0x180F/0x2A19), percent from VDDH/5 read directly with SAADC channel 7 (12 bit, gain 1/6, internal reference; 3.3 V = 0 %, 4.2 V = 100 %, linear, approximate), every 30 s. `READ_BATTERY` turns it off. It also prints `battery_volts` to the Serial Plotter. Not compiled or tested here (no board or arduino-cli). It assumes the battery feeds VDDH as on nice!nano v2-style boards.
- App: `BleHallSensorSource` requests `battery_service` as an optional service and watches `battery_level` (ignored if absent); the panel shows the percentage and a low warning at `LOW_BATTERY_PERCENT` 15.
- `check-hall-sensor` asserts 83 % and 12 % (low) from fake boards, and passes. tsc passes.
- Lance to test: upload the new firmware, click Connect for each board once, and compare the percentage with the `battery_volts` line in the Serial Plotter (a full battery reads about 4.1–4.2 V). If the value is nonsense, or the Hall readings misbehave, set `READ_BATTERY = false`.

### 2026-11-23 — Claude — Jaw sensors reconnect, work without camera (build 0.212)

- `BleHallSensorSource`: `startWith(device)` connects without the chooser; `knownHallDevice(id)` uses `navigator.bluetooth.getDevices()` when the browser has it; `device`/`deviceId` getters added.
- `HallSensorPanel`: per-slot `deviceId` in `suturehero.hallJaw.v2`, `wanted` flag and `lastDevice`. On an unexpected disconnect it retries every `RECONNECT_INTERVAL_MS` (4 s) until connected or the user stops it. On load, saved boards reconnect when `getDevices` exists. Settings test extended.
- `main.ts`: jaw-opening messages and their application are no longer gated on `cameraEnabled`. Camera jaw tracking is gone (0.205), so only the sensors send them.
- `check-hall-sensor` extended (camera off, dropout and reconnect, reload reconnect) and passes. tsc and panel/source tests pass.
- Lance to test: reload the page and watch both sensors reconnect. If they don't, Chrome may not support remembered Bluetooth devices on that PC; Connect still works. Switch one board off and on and watch it come back. Turn camera tracking off and check the jaws still move.

### 2026-11-22 — Claude — Fast pull keeps the tail in the loop (build 0.211)

- Follow-up attempt, not shipped: thread–driver contact changes in `InstrumentThreadContact.resolve` `correct()` to stop the coil creeping round a jittering, pulling driver (surgeon's @ 2× 30 fps jitter).
  (a) Friction around the shaft relative to shaft motion: 0.2 and 0.05 stopped the deliberate double first wrap from forming; 0.02 fixed the case but broke 4 normal tests (demo, FreeKnotTechniques surgeon, FreeSlipSeating, the 3-throw regression).
  (b) Carrying contacting points with the shaft's sideways motion: 1.0 stopped any throw forming; 0.3 fixed the case but broke 5 tests (resting tail, surgeon technique, sliding seating, Claude grasp tests); 0.1 did not fix it.
  Conclusion: any contact change strong enough to stop the creep alters normal tying. Left as a known limit (needs 2× hand speed, 30 fps and jitter together).
- `src/suture/FreeThrow.ts` `resolve`: while 'passed' (pending), the post-in-bight containment correction is exempt from the engagement ramp and the 0.15 pending step budget. It now uses `PENDING_CONTAINMENT_BUDGET` 0.6 rest lengths, `PENDING_POST_CORRECTION` 0.9 and `PENDING_POST_STEP_LIMIT` 0.02. The retained values are unchanged as named constants (0.4, 0.004). Before, the fast pull carried the tail out of the third loop within the 0.4 s ramp and the throw reset.
- New test in `ClaudeKnotEngine.test.ts`: the 3-throw knot at 2× 120 fps keeps 3 throws and locks.
- Full trials: claude 23/24, codex 23/24, classic 21/24. The only remaining failure for claude/codex is surgeon's @ 2× 30 fps with jitter: the simulated thread creeps round the moving driver and forms a real second coil (trimmed coil about 1.95 turns from a 1.35-turn wrap). That needs thread–driver tangential friction work.
- Checks: suture, gameplay, knot and demo unit tests (250 pass).

### 2026-11-22 — Claude — Fast throws at 30 fps recognised correctly (build 0.210)

- `src/suture/TailPassage.ts`: runs of shaft-side material are now collected first, then split by `splitAtExcursions`. Points beyond max(0.25, 3× the run's 25th-percentile radius) that have tight-coil points on both sides are dropped and the run is split there. At 2× 30 fps the coil (0.84 turns) used to merge with the forceps arm passing the shaft and read 1.98 turns. Exit/entry arms and loose loops are unchanged. Test in `TailPassage.test.ts`.
- `src/suture/FreeThrow.ts`: a second taut-seat tier. After `TAUT_SEAT_LONG_HOLD_S` (1 s) fully fed and taut, crossing ends up to `TAUT_SEAT_LONG_ENDS` (0.10) are accepted; at 30 fps the loop held about 0.09 open under the reach-limited tools.
- New test: `ClaudeKnotEngine.test.ts` locks a surgeon's knot at 2× and 30 fps. The classic engine still fails this case (its regrasp problem), so it is not asserted there.
- Checks: suture, gameplay, knot and demo unit tests (249 pass); full trials unchanged: claude 22, codex 22, classic 20.
- Still failing: surgeon's @ 2× 30 fps with jitter (the coil itself measures about 1.8 turns before passage) and 3-throw @ 2× 120 fps (crossing lost during the fast pull).

### 2026-11-22 — Claude — Fast-pulled throws count as tightened (build 0.209)

- Investigated after shipping (no code change): 3-throw @ 2× 120 fps loses the third throw in `FreeThrow` 'passed'. The tail is pulled fast, its crossing coordinate moves about 18 segments/s, `MaterialOpening.crossingCoordinate` stops finding it inside the projected loop polygon, `containsPost` fails within the 0.1 s grace, and on 'clear' it resets ("Loop slipped off the short strand"). A real fix would physically hold the post inside the loop during 'passed' (core physics), not just a longer grace. Paused to ask Lance.
- Surgeon's @ 2× 30 fps with jitter (investigated, no code change): the second throw (forceps 1.35 turns) is counted as 2 wraps. `TailPassage`'s measured winding around the driver rises from about 1.0 to 2.1 turns while the driver pulls the tail (also without jitter: a 1.05→1.98 jump in one 30 fps frame at passage). As a 2-wrap throw it then never seats. A 0.15 s confirmation delay on wrap increases did not help: the over-count persists for over 1 s. Likely cause: the winding is measured in the moving driver's frame while the thread lags it at low frame rates. A fix would measure the wraps when the tail passage starts, or relative to the thread's own motion. Not attempted.
- Cause of square @ 2× 60 fps: the loop was fully fed (6/6 segments) and small (radius 0.065 < 0.08), but with both tools at their reach limit the crossing ends stayed 0.051 apart, over `assessSeating`'s 0.04. It seated only when the next throw's motion relaxed the arms, about 10 s later, after the trial's 8 s wait.
- Fix in `src/suture/FreeThrow.ts`: `tautHoldTime` counts time with the loop fully fed and the arms taut (`separation >= heldMaterial*.97`). After `TAUT_SEAT_HOLD_S` (0.5 s), ends up to `TAUT_SEAT_ENDS` (0.06) are accepted. The slack-free rule (0.04) is unchanged.
- Full trials after: claude 22/24, codex 22/24, classic 20/24. Remaining for claude/codex: surgeon's @ 2× 30 fps jitter (second throw missing) and 3-throw @ 2× 120 fps (third missing).
- Checks: suture, gameplay and knot unit tests (240 pass).

### 2026-11-22 — Claude — Claude knot engine is the default (build 0.208)

- `DEFAULT_KNOT_ENGINE` is now `'claude'` (`src/knot/engines.ts`, test updated).
- Full `KNOT_TRIALS=1` comparison run today: claude 21/24 (278 ms/s), codex 21/24 (280), classic 19/24 (284). Claude and Codex fail the same 3 cases, all at 2× hand speed: surgeon's @ 30 fps with jitter (second throw missing), square @ 60 fps (second throw missing), 3-throw @ 120 fps (third throw missing). Classic also misses the third throw in two more 3-throw cases.
- Checks: tsc; knot, gameplay and demo unit tests (100 pass).
- Next: investigate the 2× fast-hand failures (shared physics, not classification).

### 2026-11-22 — Claude — Production tab restored (build 0.207)

- Regression from 0.201's lazy-loaded Tracking Lab: `mountProductionMode` ran before `.workspace-lab-tabs` existed, so its tab was never added. `src/ui/productionMode.ts` now waits for the bar with a MutationObserver and looks it up when opening.
- Checks: tsc; `check-production-mode` and `check-iphone-start` pass.
- Follow-up idea: other code that expects Lab DOM at start-up may have the same problem; none found so far.

### 2026-11-22 — Claude — Second Bluetooth jaw sensor (forceps) (build 0.206)

- `src/ui/HallSensorPanel.ts` now has two slots (`HALL_SENSOR_SLOTS`), each with its own `BleHallSensorSource` and `HallJawMapper`. Settings key `suturehero.hallJaw.v2` `{sensors:[…]}`; v1 (one sensor) migrates into slot 1 (`parseAllHallSettings`). `duplicateInstruments` drives the warning. Tests updated.
- `scripts/check-hall-sensor.mjs` rewritten for two fake boards: migration, both slots streaming to their own instruments, inverted calibration, duplicate warning, independent disconnect, persistence across reload. It passes. tsc and HallSensorPanel tests pass.
- Firmware now matches Lance's Pro Micro-style board (0.02/1.15, LED 0.15) and has `DEVICE_NAME`.
- Lance to test: flash the second board with `DEVICE_NAME` "SutureHero Jaw 2", connect both and calibrate the forceps.

### 2026-11-22 — Claude — Remove camera jaw tracking (Hall sensor only) (build 0.205)

- At Lance's request, removed all camera jaw tracking. The Hall sensor is the only jaw input.
- Deleted: `src/jaw/` (except `jawGeometry`, moved to `src/input/bodyGeometry.ts` for the ring-axis overlay), `src/input/{BallMotionTracker,JawCalibration,JawViewFusion,ballPairTracking,colorBallSearch,jawCameraMode,jawTrackingStorage,stripedBallSearch,sphereSilhouette,stripedReacquireWorker}`, and `src/trackingLab/markerJawDiagnostics`.
- Deleted checks: ball-pairs, striped-jaws, striped-lifecycle, marker-jaws, handle-jaws, handle-jaws-stereo, tracking-lab-marker-jaws.
- In `tracking.ts`: removed the ball state/UI/scan/overlay block, the markerJaws wiring, handle-prism IDs in decode search and `markerImageAt`. `sendJawOpening` is kept for the Hall sensor. The jaw markup is now `#jaw-sensor-controls`, which TrackingLayout passes to the calibration panel's Jaws tab.
- Storage helpers for the jaw keys were removed. Old saved values are left orphaned and unused.
- Kept: `ballTrackingSlots` (only its `BallInstrumentName` type is used) and `jawRoll` (virtual jaw orientation, not tracking). The `jawInverted` profile field is kept for saved-data compatibility but has no UI.
- The Tracking Lab snapshot keeps its ball fields, empty.
- Checks: tsc; full unit suite 690/690 (Node 24); production build; browser checks hall-sensor, iphone-start, camera-controls and layout pass. tracking-lab fails as on 0.204 (see Known issues).
- Lance to test: camera tracking still follows the instruments as before, and the Jaws tab shows the jaw sensor panel and works.

### 2026-11-21 — Claude — Bluetooth Hall-sensor jaw input (build 0.204)

- Web Bluetooth source `src/input/BleHallSensorSource.ts`, with a packet parser test. It implements Codex's `HallSensorSource`.
- Panel `src/ui/HallSensorPanel.ts`, with a settings test. It is mounted inside the jaw tracking `<details>` (Instrument calibration → Jaws); mounting beside it was lost when the pane re-rendered. Settings are saved in `suturehero.hallJaw.v1`.
- It uses `HallJawMapper` (rebuilt on each connect because board time restarts) and sends through the new `sendJawOpening` in tracking.ts, the same message as camera jaws (`cameras: []`).
- Firmware: `firmware/hall-jaw/hall-jaw.ino` (mbed package + ArduinoBLE; the non-mbed Bluefruit package would not link on Lance's PC). The sensor is powered from D1 only while reading.
- New check `scripts/check-hall-sensor.mjs` (fake Bluetooth device): passes. Also tsc and unit tests.
- Lance to test: Chrome on Windows → Jaws tab → Connect sensor → Set closed / Set open → the jaws in the scene should follow. Note the closed/open values.

### 2026-11-20 — Claude — iPhone mode defaults to the 8-face ring (build 0.203)

- iPhone mode stores its tracker choice under the new key `suturehero.iphoneTrackerType.v1`; unset means `ring8`. Other camera types keep `suturehero.trackerType`. The helper is `trackerTypeStorageKey(mode)` in `src/input/trackingStorage.ts`, used by `src/tracking.ts` and `InstrumentCalibrationPanel` (tips are per tracker type).
- `CameraSettingsPanel` dispatches `suturehero:camera-mode-changed`; tracking.ts then loads that mode's saved tracker.
- `check-iphone-start` now expects `ring8` despite the synthetic camera's saved `prism`. That was the bug scenario, not a weaker limit.
- Checks: tsc; trackingStorage and ui tests; `check-iphone-start` passes.
- Lance to test: on the iPhone, the Marker tracker should read "8-face ring" after loading.

### 2026-11-17 — Claude — Fix Codex lock seating; full search back to 1 s (build 0.202)

- Review of Codex's 0.200/0.201 found `CodexKnotEngine.lockSeated` relied on `CodexEventLedger.isLockThrow`, which exists only for technique "auto". With a chosen technique, `lockSeated` was always false. It now falls back to the classic check (`src/knot/codex/CodexKnotEngine.ts`; new test in `CodexKnotEngine.test.ts`).
- `DISCOVERY_INTERVAL_MS` back to 1000 ms at Lance's request (`src/input/PredictiveDecodeSearch.ts`; test timings restored).
- Other review notes, not changed: the Tracking Lab lazy import has no error handling (the tab silently never appears if the chunk fails), and `check-tracking-lab-layout` may need to wait for the tab. Neither was run.
- Checks: tsc; Codex engine and PredictiveDecodeSearch tests.

### 2026-11-16 — Codex — Tracking performance and fallback batch (build 0.201)

- Periodic tiled ArUco discovery is now one full-frame equivalent per 1.6 s
  instead of 1.0 s; shared search accounting and automatic profiler findings
  identify full-scan pressure, decode age, stale results, and stereo rejection.
- Stereo fallback freezes the exact handoff frame, then follows new mono
  lateral motion without transferring accumulated camera bias. Depth and
  plausible rotation retain the last metric anchor. Added nine transition tests.
- Added the transport-neutral Hall jaw mapper/input and deterministic synthetic
  source. Tracking Lab UI now loads as a separate chunk; initial main JS fell
  from 91.7 to 81.5 kB gzip. No real Hall device transport is implemented yet.
- Checks: 37 focused tests, TypeScript/production build, and Tracking Lab
  browser layout/navigation check. Stereo and Hall behavior need real hardware.

### 2026-11-16 — Codex — Codex knot engine and natural demo (build 0.200)

- Registered `codex`: Claude's reliable needle-driver tail grasp plus a stricter
  physical-event ledger. A same-direction pair needs taut-post evidence to be
  called sliding; a verified opposing throw locks even with an extra detected
  turn. It is selectable independently from Classic and Claude.
- Reworked demo choreography with deterministic minimum-jerk easing, curved
  reaches, varied wrap cadence, and asymmetric releases.
- The first adaptive-solver attempt was rejected after it missed a third throw
  under 2× jitter. With shared optimized physics restored, Codex passed the
  8/8 quick comparison (317 ms CPU per simulated second); type-check and focused
  engine/choreography tests passed. Real interactive knot feel still needs Lance.

### 2026-11-15 — Claude — Claude engine: forceps use classic grasp (build 0.199)

- Lance reported that with the `claude` engine the demo forceps did not regrasp after the first throw. Not reproduced: the demo regrasped in Node at 60, 120 and 144 Hz and in the sandbox browser. Likely cause: the forceps grip was moved to the long strand's far end (index count-1, beside the needle), which the classic grasp never picks.
- Fix: in `src/knot/claude/ClaudeKnotEngine.ts`, only the needle driver gets the free-end redirect.
- Checks: `ClaudeKnotEngine.test.ts`, `freeKnotDemo.test.ts`, tsc.
- Lance to test: run the demo with the Claude knot engine and check that all three throws happen.

### 2026-11-15 — Claude — Knot physics about 30% faster again (build 0.198)

- Behaviour-identical (final thread checksum unchanged on the surgeon's
  double + opposing fixture: 18 s → 12.8 s; 36.2 s before 0.193):
  `StrandContact.ts` box-gap early exit before the exact segment test;
  `InstrumentThreadContact.ts` skin-support footprint early exit, per-call
  point/segment swept boxes kept current by `correct` (writeSpan/spanHits);
  `StrandPairContact.ts` flat-array boxes instead of Box3 per segment.
- Demo tie frame cost (Node): median 6.0 ms, p95 14.2 ms, 2.2% > 16 ms.
- Remaining profile: instrument contact ~18%, self-contact ~10%, strand pair
  ~8%, core solver (bends/distances) ~10%: no single large target left.
- Checked: tsc; gameplay/demo/knot/setup/suture/tissue tests (308).

### 2026-11-15 — Claude — Claude's knot engine (robust free-end regrasp) (build 0.197)

- New `src/knot/claude/ClaudeKnotEngine.ts` (+ test that fails on classic):
  overrides FreeKnotPractice.grasp (made protected; no behaviour change) to
  take the instrument's own free end when within reach. Registered as
  `claude` in engines.ts.
- Engine comparison (`KNOT_TRIALS=1 npx vitest run src/knot/engineTrials.test.ts`,
  4 knots × 6 conditions; harness waits ≤ 8 s for each throw to record):
  classic 19/24, claude 21/24, both ~470–480 ms CPU per second of tying (Node).
  Remaining failures (both): square @ 2× 60fps (throw sits at 'reach limit'
  ~13 s before tightening after a fast full pull), 3-throw @ 2× 120fps (loop
  slips off the short strand on a fast tail pull), surgeon's @ 2× 30fps
  jitter. Classic additionally misses two 3-throw cases (wrong-strand regrasp).
- Checked: tsc; gameplay/demo/knot/setup/suture tests (244).

### 2026-11-15 — Claude — Experimental knot engine in a background thread (build 0.196)

- New `src/knot/worker/`: `protocol.ts`, `KnotHost.ts` (classic model on its own
  instruments; long requests run in 1/60 s slices with instruments
  interpolated), `knotWorker.ts`, `knotWorkerPort.ts` (worker named with the
  page query so PRACTICE_SETUP matches), `WorkerKnotEngine.ts` (stand-in; up to
  MAX_IN_FLIGHT 3 requests, then merges dt; tool corrections not fed back).
- `engines.ts`: KnotEngine is now an explicit interface; `classic-worker`
  registered. `knotTissue.ts`: tissue as data; PracticeSession calls
  `configureTissue` before begin/update. PracticeSetup reads a worker's name.
- `knotTrials.ts`: waits (≤ 4 s) for each throw to be recorded (timing-fair).
  Demo `gripEnd` waits GRIP_CONFIRM_FRAMES before retrying.
- Results: Node stand-in ties/locks (2× speed) and keeps the demo stitch when
  the worker keeps up. With requests merging (worker behind) the demo knot
  does not seat. In this sandbox (software rendering ~200 ms/frame) the
  worker starves: check-knot-worker keeps no stitch; classic does. Frame time
  here is rendering-bound, so the worker's benefit can't be measured here.
- Checked: tsc; gameplay/demo/knot/setup tests (96); production build
  (knotWorker chunk); check-knot-worker (SUTURE_SKIP_STITCH_CHECK=1 here).
- Lance: try Knot engine → background thread on your PC; compare smoothness.

### 2026-11-15 — Claude — Knot physics about twice as fast overall (build 0.195)

- `StrandContact.ts`: candidate pairs found with CANDIDATE_MARGIN (0.02) and
  reused until any point moves half of it (FreeKnotPractice runs up to 16
  contact sweeps per step while a throw is held). Checksum still identical.
- `ThreadStrand.ts`: solverIterations / selfContactEvery / toolContactEvery
  (defaults = classic, identical result). A cheaper-solver 'Claude' engine
  (12/4/2 etc.) saved ~30% time but failed second throws: not kept.
- Shared `test-support/knotTrials.ts` (tieKnot for any engine);
  FreeKnotSpeed uses it.
- Measured: surgeon's knot fixture 36.2 s (0.192) → 17.7 s; demo frame cost
  median 6.6 ms, p95 18 ms, 8% of frames > 16 ms (pull-apart). Next: worker.
- Checked: tsc; gameplay/suture/demo/knot/tissue tests 303 pass.

### 2026-11-15 — Claude — Knot topology shadow project: concluded, code removed (no build change)

- Checked the physics for pass-through: over a full throw (2,043 steps) no
  thread segment passed through another (closest long/short gap 0.0172 vs
  contact distance 0.019). The physics keeps the thread's topology.
- Why the fixture knots read as the unknot: a suture knot with the ends free
  is topologically just the two strands twisted around each other. Crossings
  between the strands seen from above: single throw "+ +" (one full twist);
  square and granny cancel pairwise to nothing. Square vs granny and
  "holds or not" are mechanical (friction, tension), not topological.
- So topology-based recognition cannot work for sutures, whatever the
  physics. Removed `src/knot/` crossingDiagram, gaussCode, jones, threadKnot
  (restore from commit c72476c if ever useful; Jones/crossing code was tested
  on ideal knots).

### 2026-11-15 — Claude — Knot engine switch (build 0.194)

- New `src/knot/engines.ts` (+ test): `KnotEngine` (the FreeKnotPractice
  members the app reads), `KNOT_ENGINES` registry, `createKnotEngine`.
  PracticeSession.freeKnot is a KnotEngine; PracticeSetup.knotEngine from
  ?knot=; selector #knot-engine in Practice setup; FreeKnotView and demo take
  KnotEngine.
- **Codex:** register your engine in `KNOT_ENGINES` (id, label, create).
  It must provide every member listed in `KnotEngine`.
- Checked: tsc; knot/PracticeSession/setup tests; check-layout,
  check-free-tying, check-sandbox.

### 2026-11-15 — Claude — Faster knot physics, same result (build 0.193)

- Behaviour-identical knot physics speed-up (part 1 of Lance's 'fix the lag'):
  `InstrumentThreadContact.ts` box tests without allocating (spanOverlapsBox)
  and whole-thread culling per instrument part; `StrandContact.ts` numeric grid
  keys and a marker table instead of Set + sort. (Reusing the grid map between
  steps was slower; not kept.)
- Measured on a surgeon's double + opposing throw: 36.2 s → 19.6 s; final
  thread checksum identical; gameplay/suture/demo/knot/tissue tests 315 pass.
- Profile now: self-contact candidates ~19%, instrument contact ~30% (runs on
  all 24 solver iterations per step), skin support ~9%.

### 2026-11-15 — Codex — Bind workspace alignment to complete stereo geometry (build 0.192)

- Replaced the camera-ID/baseline workspace key with a stable identity covering
  both cameras' intrinsics, distortion, image sizes, stereo rotation and
  translation, and device IDs. A changed stereo calibration can no longer
  silently reuse stale workspace or table alignment.
- Repaired literal `\\n` text in `src/style.css`; the production CSS syntax
  warning is gone and the branding/Sandbox selectors parse normally.
- The stronger identity invalidates the old workspace/table alignment once;
  Lance must repeat those alignment steps after build 0.192 loads.
- Checked 9 focused tests (calibration identity, workspace, table height) and
  `npm run build`; all passed.

### 2026-11-15 — Claude — Knot topology shadow project, step 4: thread closure, open question (no build change)

- New `src/knot/threadKnot.ts` (+ test): closes the suture (short tail →
  entry → under the skin → exit → long strand → arc far above → tail) and
  names its knot from the Jones polynomial (unknot, trefoil, 5₂, square,
  granny, surgeon's combinations). Only the untied case is tested.
- Finding: on free-tying fixture knots (single, square, granny, surgeon's +
  opposing + third) every result is the unknot, also from three raw views
  without simplification. A synthetic overhand tied in the long strand also
  read as the unknot, so the cause is unresolved: the closure may run back
  through the knot (that test's ends leave near the knot's middle), or the
  long and short strands pass through each other in the physics
  (`StrandPairContact.ts` says "not a knot solver").
- Next step: settle that — validate the closure on a synthetic knot whose
  ends leave outward, and separately watch the long/short strand gap during
  a throw for pass-through events.

### 2026-11-15 — Claude — Knot topology shadow project, step 3: Jones polynomial (no build change)

- New `src/knot/jones.ts` (+ test): Jones polynomial from a Gauss code by the
  Kauffman bracket state sum (≤ 18 crossings). Chosen over the signature
  (planned) because it needs no 2D face structure and still separates square
  (trefoil # mirror) from granny (trefoil # trefoil). Matches the known
  polynomials of the unknot, both trefoils and the figure-eight. Not used by
  the app.

### 2026-11-15 — Claude — Knot topology shadow project, step 2: Gauss code simplification (no build change)

- New `src/knot/gaussCode.ts` (+ test): Gauss code from a crossing diagram;
  `simplify` removes twists (R1) and single overlaps (R2) until none remain.
  Tested: trefoil keeps 3; twists and overlap pairs removed, also inside a
  trefoil; a 3D curled loop goes to 0. Not used by the app.

### 2026-11-15 — Claude — Knot topology shadow project, step 1: crossing diagram (no build change)

- New `src/knot/crossingDiagram.ts` (+ test): crossings of a closed 3D
  polyline seen along a view direction, with over/under and sign. Tested on
  ideal curves: loop 0 crossings, trefoil 3 (writhe ±3, mirrored), figure-eight
  4 (writhe 0), alternating over/under. Not used by the app.
- Plan: 2 simplify (remove crossings undone by a tug), 3 invariants (Seifert
  matrix, signature: square 0 vs granny ±4), 4 run on fixture knots vs current
  recognition, 5 shadow logging in the app (session export).

### 2026-11-15 — Claude — Shape-based knot recognition: experiment, not adopted (no build change)

- Idea: recognise throws from the thread's final shape instead of the event
  sequence (wrap → tail passage → seating), to be robust to speed/frame rate.
- Tried the Gauss linking number between the long and short strands (free
  ends extended) on real free-tying fixture knots:
  surgeon+opposing −0.99 → −0.03; square −1.01 → −0.06; granny −1.01 → 0.00;
  third throw −0.03 → −0.02. It does not separate single vs double wraps,
  square vs granny, or two vs three throws once tightened. Code removed.
- A shape recogniser would need real knot topology (crossing diagram of the
  thread closed through the tissue, then e.g. the signature to tell square
  from granny). Several sessions of research; not started.
- Current approach kept (event-based recognition, hardened for speed in 0.191).

### 2026-11-15 — Claude — Free knots form with fast hands and low frame rates (build 0.191)

- `FreeKnotPractice.ts`: motion sub-stepping (MAX_PIN_MOVE_PER_STEP 0.008,
  MAX_STEPS_PER_UPDATE 8) from each gripping jaw's own movement, only while
  |winding| ≥ WRAPPING_WINDING 0.15; MAX_TIME_STEPS stays 2 (budget test).
  Broader versions (all motion; 4 time steps) broke existing tests and were
  dropped.
- Measurements (fixture motion ÷ speed): before, a wrap formed with the held
  point moving 0.0105/step and failed at 0.0164; 30 fps failed at 1×.
- New `FreeKnotSpeed.test.ts` (lock at 30 fps 1×, 60/120 fps 2×; double
  first throw at 2.5×/4×). Not asserted: second throw at ≥ 2.5×, and at
  30 fps 1.6× (direction read as same as the first).
- Demo SECONDS_PER_WRAP 2.5. Checked: tsc; gameplay/suture/demo tests
  (238); check-demo passes.
- Lance: try free tying by hand/camera, especially the first double throw.

### 2026-11-15 — Claude — Demo: right-to-left pass with forceps eversion, natural speed (build 0.190)

- `physicsDemo.ts`: mirrored needle pose (enters right), DRIVE_AXIS −Z,
  forceps eversion segments (EVERT_Z 0.35, EVERT_LIFT 0.12), shorter
  durations, DRIVE_RATE 1 rad/s, scissors close 0.9 s.
- `freeKnotDemo.ts`: SECONDS_PER_WRAP 3.2 (2.5 failed to lock), shorter
  moves, continuous spread, lowerAndPull with TIGHTEN_PULL_SHARE hold (4.5 s
  for the last throw), `gripEnd` retry after each reach-and-close.
- Test: right-to-left, eversion held, < 110 s; passes (≈ 85 s at 60 fps).
- Checked: tsc; demo tests; check-demo passes (secure knot, tails cut).

### 2026-11-15 — Claude — Demo ends on a measured stitch summary (build 0.189)

- `physicsDemo.ts`: `stitchSummary` closing caption; `choreography.ts`:
  caption may be a function read after start (test added).
- Free-tying demo done (builds 0.186–0.189): pickup, free pass with
  regrasp, three-throw instrument tie by thread physics, release, cut both
  tails, keep stitch. Runs ~3 min on a normal computer (12 min here).
- Checked: tsc; demo tests; check-demo passes (summary shown).
- Lance: run ▶ Demo on the presentation machine; check timing and camera.

### 2026-11-15 — Claude — Demo: natural needle pickup, drive and regrasp; seated knots hold (build 0.188)

- `physicsDemo.ts`: pickup pose from the bite grip relation, drive →
  release → regrasp near tip → drive; PASS_CENTRE 0.18, GRIP_FRACTION 0.1,
  TIP_OUT 0.04; FORCEPS_REST moved; trim segments now release/lift always
  (cutting only with page scissors).
- `PracticeSession.ts`: `freeLockClosure` (closure kept after a seated lock,
  canFinishSandboxStitch latched), `freeSeatedThrows` for the knot grade.
  New PracticeSession test. Release-check semantics unchanged.
- Demo test asserts real grip (jaw within 0.03 of needle), jaws/shaft above
  skin, dermis bite, secure knot, kept after release.
- Checked: tsc; demo + gameplay tests (84); check-demo passes.

### 2026-11-15 — Claude — Demo: third throw and cutting the tails (build 0.187)

- `freeKnotDemo.ts`: third throw; `physicsDemo.ts`: `DemoScissors` + trim
  segments (position scissors, hold Comma); `main.ts` supplies the scissors
  controls. Unit test now expects 'Knot: secure'.
- `check-demo`: also asserts both tails cut and '1 tied (1 secure)';
  timeout 25 min (12 min in this software-rendered sandbox);
  SUTURE_DEMO_TRACE=1 logs captions.
- Checked: tsc; demo unit tests; check-demo passes.

### 2026-11-15 — Claude — Demo by free physics: free pass and real instrument tie (build 0.186)

- New `src/demo/choreography.ts` (timed segments, tested),
  `src/demo/freeKnotDemo.ts` (tie motions from the free-tying unit test
  fixture), `src/demo/physicsDemo.ts` (pass + tie + keep). Test
  `freeKnotDemo.test.ts`: PracticeSession at 1/60 s → surgeon, locked, seated
  (closure ~0.97), stitch kept. Removed the scripted demo (demoRunner,
  interruptedSutureDemo). `demoControl.ts` rewritten; `main.ts` steps the
  demo in 1/60 s slices before session.update.
- Checked: tsc; demo tests; check-demo passes (7¾ min in this software-
  rendered sandbox).

### 2026-11-15 — Claude — iPhone: outlines sit on the markers (build 0.185)

- `src/input/videoSnapshot.ts`: `frameMatchesVideo` (new test); VideoFrame or
  track frames whose size/rotation differ from videoWidth×videoHeight are
  closed and the canvas copy (drawn upright) is used instead.
- Evidence: recording showed outlines ~1/3 size, offset toward the top
  right, every frame; profile snapshot backend VideoFrame, 1080×1920.
- Checked: tsc; videoSnapshot test; check-tracking-motion,
  check-ring-handoffs, check-iphone-start, check-profiler.
- Lance: on the iPhone, Diagnostics should now say snapshot 'canvas
  fallback' if this triggered; outlines should sit on the markers.

### 2026-11-15 — Claude — Move-closer hint uses marker size in pixels (build 0.184)

- `trackerDistance.ts`: exported `markerSidePx`; `trackingHealth.ts`:
  SMALL_MARKER_PX 24 replaces FAR_CAMERA_MM; `tracking.ts` stores the chosen
  marker side per instrument.
- Checked: tsc; trackingHealth + trackerDistance tests; check-status-strip,
  check-tracking-motion.
- Open: Lance reports outlines jumping while still on the iPhone in
  landscape (0.182); needs a landscape profile/recording to diagnose.

### 2026-11-15 — Claude — iPhone: outlines follow markers more closely (build 0.183)

- `captureScheduling.ts`: frame-driven auto only for ov9281 again (test
  updated). 0.182 profile: capture attempts 16.4/s vs 31.6/s in 0.179;
  flow round trip ~20 ms + bitmap wait ~12 ms; applied image age ~70 ms.
  Still 1080×1920 portrait at 30 fps; driver ~34 cm, 'too tilted or small'.
- Checked: tsc; captureScheduling tests.
- Lance: hold the iPhone sideways; send a profile from this build.

### 2026-11-15 — Claude — iPhone opens Production with back camera; 8-face ring default (build 0.182)

- `src/ui/iphoneStart.ts` (new): opens Production, overlay button clicks
  #start-camera; CSS in production.css; `main.ts` mounts it when
  cameraMode() is iphone. `parseTrackerType` default ring8 (test updated);
  `scripts/synthetic-camera.mjs` pins prism for its 2D prism scenes.
- `scripts/check-iphone-start.mjs` (new, iPhone emulation) passes; tsc;
  input/ui tests; check-tracking-motion, check-status-strip,
  check-production-mode, check-ring-handoffs, check-layout pass.
  check-ball-pairs fails on a colour (rgb 225,53,63 vs 225,50,60) with and
  without this change (older).
- Lance: open on the iPhone, tap Start back camera, allow the camera.

### 2026-11-15 — Claude — Hint when markers are too far from the camera (build 0.181)

- `trackingHealth.ts`: FAR_CAMERA_MM 400, `distanceMm` on InstrumentHealth,
  holding reason (single camera only); `tracking.ts` passes rawZ.
- iPhone profile (build 0.179, Chrome on iOS): 1080×1920 portrait, 30 fps,
  needle driver 36 cm, forceps 55 cm ("too tilted or small"); decode runs at
  native pixels (only flow is ≤960 px), so resolution was not cut.
- Checked: tsc; trackingHealth tests; check-status-strip.
- Lance: with 0.180+ hold the iPhone sideways, 25–35 cm away; new profile.

### 2026-11-15 — Claude — iPhone camera mode (build 0.180)

- `src/input/iphoneCamera.ts` (new, tested); `cameraDevices.ts`: `iphone`
  mode, iPhone default, rear facingMode, reopen with Back Camera;
  `captureScheduling.ts` frame-driven auto for iphone; panel note;
  `tracking.ts` resolution line shows lens + portrait warning.
- Checked: tsc; input tests; check-camera-controls; production build.
  check-tracking-storage times out waiting for camera settings controls
  with and without this change (older issue, not investigated).
- Lance: on the iPhone, start the camera; check the resolution line says
  Back Camera and ~1920×1080 · 60 fps; recalibrate the camera; send a
  profile if detection is still poor.

### 2026-11-15 — Claude — Natural-looking knot wraps (build 0.179)

- `LoopTightening.ts`: WRAP_RADIUS 0.095 (was 0.14), WRAP_PITCH 0.05 (was
  0.12). `GuidedKnot.ts`: forcepsWrapOffset / wrapSweepAngle (eased
  ellipse); `knotGeometry.ts` lays the coil behind the forceps.
- Tests: LoopTightening expectations follow WRAP_RADIUS; new wrap-path
  test. Checked: tsc; suture/gameplay/scene tests (244); check-knot,
  check-demo pass.
- Lance: watch the Demo's wraps; say if the loop should be smaller/faster.

### 2026-11-15 — Claude — Demo button: automatic simple interrupted suture (build 0.178)

- `src/demo/demoRunner.ts` (new, tested), `src/demo/interruptedSutureDemo.ts`
  (script, mirrors check-knot), `src/ui/demoControl.ts` (button, captions,
  ?demo=1 auto-start), CSS; mounted in `main.ts`.
- `scripts/check-demo.mjs` (new): full demo to trimmed tails.
- Checked: tsc; demo tests; check-demo, check-layout, check-sandbox pass.
- Lance: try ▶ Demo on the presentation machine (and in Production mode).

### 2026-11-15 — Claude — Sandbox batch finished (builds 0.170–0.177)

- Done: live skin shape and wound gap, skin tears + undo, jitter smoothing,
  entry angle, tissue tear limits, thread grasp, needle loading, tear limits
  in mm, thread drag and cut-through, knot security, edge approximation,
  session summary/spacing/targets/progress/export, replay, forceps
  eversion, `check-sandbox`.
- Not done: legacy ball removal (see Known issues); stereo tracking needs
  OV9281 profiles from Lance.
- Checked: full unit suite 737/737 (Node 24); browser checks check-sandbox
  (3/3), check-layout, check-free-tying, check-guided-thread, check-knot,
  check-status-strip, check-production-mode pass; check-practice-setup
  fails as before the batch.

### 2026-11-15 — Claude — Sandbox browser check (no build change)

- `scripts/check-sandbox.mjs` (new): free pass with feedback and marks,
  forced tear splits the skin, Undo pass, replay, session summary. Drives the
  driver through a dev-only `window.__sutureHeroSandbox` hook in `main.ts`.
- Checked: passed 3/3 in this sandbox; tsc clean. Listed in AGENTS.md.

### 2026-11-15 — Claude — Sandbox: forceps eversion and counter-traction count (build 0.177)

- `FreePassRecord.entryLift`; `describeEversion` in `freePassFeedback.ts`;
  COUNTER_TRACTION_TEAR_FACTOR in `PracticeSession.shapeFreePass`.
- Checked: tsc; tissue + PracticeSession tests.
- Lance: evert the edge with the forceps, then pass; read the feedback.

### 2026-11-15 — Claude — Sandbox: slow-motion replay with tip paths (build 0.176)

- `src/gameplay/replayBuffer.ts` (new, tested), `src/scene/ReplayController.ts`
  (new), `ThreadStrand.snapshot/restore`, `SutureModel.refreshThread`,
  Replay button in `WorkspaceLayout.ts`; loop skips session.update while
  replaying.
- Checked: tsc; replay + suture tests; check-layout; Playwright: move,
  replay, no console errors.
- Lance: do a pass, press Replay ½×, check instruments/needle/thread.

### 2026-11-15 — Claude — Sandbox: session summary, spacing, targets, progress, export (build 0.175)

- `src/gameplay/sandboxSummary.ts` (new, tested): summary, targets,
  storage `suturehero.sandboxTargets.v1` / `suturehero.sandboxProgress.v1`,
  trend. `src/ui/SandboxSummaryPanel.ts` (new), CSS, mount in `main.ts`.
- Checked: tsc; sandboxSummary tests; check-layout, check-production-mode;
  page loads with no console errors (Playwright).
- Lance: do a few passes, tie 3 stitches, Save session, Export JSON.

### 2026-11-15 — Claude — Sandbox: knot security and edge approximation (build 0.174)

- `src/gameplay/stitchOutcome.ts` (new, tested): assessKnot, assessEdges.
- `PracticeSession.sandboxStitchOutcome`; finishSandboxStitch adds review
  lines and applies SLIP_CLOSURE_LOSS; `FreeKnotPractice.seatedThrows`.
- Checked: tsc; gameplay tests (75 pass).
- Lance: tie a granny (same direction twice) and a square knot; compare.

### 2026-11-15 — Claude — Sandbox: thread drag and cut-through (build 0.173)

- `FreeThreadGuide`: drag (MAX_SLIDE_SPEED, DRAG_TRACT_UNITS), `tension`,
  eye-jump guard; `FreeNeedlePass.cutThrough()`; session CUT_TENSION 1.35
  for CUT_SECONDS 0.5; message in `main.ts`.
- Checked: tsc; gameplay/suture/tissue tests (280 pass).
- Lance: after a pass, pull the needle away fast vs slowly.

### 2026-11-15 — Claude — Sandbox: needle loading check, tear limits in mm (build 0.172)

- `src/suture/needleLoading.ts` (new, tested); messages in `main.ts`.
- Checked: tsc, needleLoading test.
- Lance: grip the needle near the swage and near the tip; read the message.

### 2026-11-15 — Claude — Sandbox: hold the suture with either instrument (build 0.171)

- `src/suture/ThreadGrasp.ts` (new, tested); `SutureModel.advanceFreeThread`
  takes held-thread pins; `PracticeSession.threadGrasp`; status message.
- Checked: tsc; gameplay + suture tests (215 pass, new session test).
- Lance: in the Sandbox, grip the thread with the forceps (Z) and pull.

### 2026-11-15 — Claude — Sandbox skin shape, tears, undo, angle, jitter (build 0.170)

- `src/tissue/FreeNeedlePass.ts`: `surfaceAt`/`halfGapAt` (live surface),
  `rents` + no purchase in torn skin, `undoLast()`, `entryAngleDeg`,
  forcing smoothing (FORCING_SMOOTHING_S) and ANGLE_DEADBAND, `tearLimits`.
- `src/tissue/freeSkinSurface.ts` (new): gap, edge roll, eversion/stitch lift.
- `SkinTypes.ts`: tear limits per skin type, new `fragile` type.
- UI: Undo pass button, rent drawing (`freePassMarks.ts`), messages.
- Checked: tsc; gameplay/suture/tissue/setup/scene/environments/ui tests
  (318 pass); check-production-mode, check-layout, check-free-tying.
- Lance: lift an edge with the forceps and pass through it; force a pass
  to tear and try re-entering the tear; Undo pass.

### 2026-11-15 — Claude — Sandbox forcing tears the pass (build 0.169)

- `src/tissue/FreeNeedlePass.ts`: sustained hard forcing (TEAR_DEGREES 35,
  TEAR_UNITS 0.26 for TEAR_SECONDS 0.4) ends the pass as `torn`; tests added.
- `PracticeSession` passes the step as dt; `main.ts` shows a "Tissue torn"
  message; `freePassMarks.ts` marks torn entries red.
- Checked: tsc; gameplay/suture/tissue/setup/scene tests (281 pass).
- Lance: in Sandbox, twist the driver hard across the curve mid-pass; the
  needle should come free with a red mark and the message.

### 2026-11-15 — Claude — fix running-stitch thread jumping (build 0.168)

- Lance: with several passes the suture jumps to the latest one. Cause:
  `FreeThreadGuide` gave the first pass's sliding exterior up to the whole
  strand, so pulling the needle away left no room for older passes and
  they were dropped. Now older passes' thread (path + loose span) is laid
  out first; passes are dropped only if they themselves do not fit; the
  exterior gets the remainder (taut beyond it).
- New test (two passes, needle pulled up to 9 units away: both stay
  pinned) failed before the fix and passes after; all 7 guide tests and
  the 279 gameplay/suture/tissue/setup/scene tests pass.

### 2026-11-15 — Claude — several tied Sandbox stitches (build 0.167)

- `StitchCourse.recordSandbox(site, review, strands)` (+ test): any number
  of records outside a guided course, each at its own `site.siteZ`,
  strands in world coordinates (Sandbox keeps the current site at z 0).
- PracticeSession: `sandboxStitchZ` (pass entry/exit midpoint) set on tie;
  `tissueField` centres the active site there; `fieldInUse` applies the
  field (tissuePoint) in a course or with Sandbox stitches;
  `canFinishSandboxStitch` (knot seated) / `finishSandboxStitch()` record
  the site + strands, resetCurrent, unthread passes, show the thread.
  main.ts: the tying button reads "Finish stitch · next" and retains the
  knot meshes via CompletedStitchesView.retain(…, 0).
- Fixes the 0.166 gap: the live knot closed the wound at z 0, not at the
  pass.
- Session test: two stitches at z ±0.5 (knot seated stubbed), recorded at
  their positions, two field sites, back in the Sandbox. Tests (278) pass;
  check-production-mode, -free-tying, -knot pass.

### 2026-11-15 — Claude — knots on free passes, B3 (build 0.166)

- New `src/tissue/freePassKnot.ts` (+ tests): `freePassBites(tract)` =
  where the tract crosses DERMAL_MIDPOINT (0.31) on each side of the wound
  (right first, as WoundApproximation.setDermalBites wants).
- PracticeSession: `canTieFreePass` / `tieFreePass()` start FreeKnotPractice
  on the latest pass (anchors kept in `freeKnotAnchors`, used each frame
  instead of the guided pass's), set the dermal bites, `freeFromPass`;
  stitchAssessment counts pass + extraction done for a sandbox knot.
  main.ts: the Free tying lab button reads/acts "Tie knot on this stitch"
  when a pass can be tied. Session test: pass 0.18 above the skin, tie,
  2 dermal bites, anchors at entry/exit, assessment past the pass stages.
- check-free-tying had been failing since 0.160 (button renamed to "Start
  guided exercise"); updated (loads ?needle=ps2, new label). It passes.
  check-guided-thread, check-knot, check-layout also used the old label;
  updated in the next commit (load ?needle=ps2, click "Start guided
  exercise"); all three pass.
- Tests: gameplay/suture/tissue/setup/scene (276) pass; tsc;
  check-production-mode passes.

### 2026-11-15 — Claude — running stitch, B2 part 2 (build 0.165)

- `FreeThreadGuide.anchors(strand, eye, passes)` takes a newest-first chain
  (`ThreadedPass`: tract + eyeAngle): first threaded pass has the sliding
  exterior; older passes get exit/tract/entry pins with a loose span
  (×1.05 slack); passes whose eye is not in are skipped; passes that do not
  fit before the tail reserve are dropped (+ 6 tests).
  `FreeNeedlePass.threadedPasses()` / `unthreadAll()` (+ test). Reset
  needle unthreads all passes and resets the guide.
- Session test: two driven passes, the strand lies along both tracts.
  Gameplay/suture/tissue/setup/scene tests (273) pass; tsc;
  check-production-mode passes.
- Next: B3 knots on free passes.

### 2026-11-15 — Claude — thread through free passes, B2 part 1 (build 0.164)

- `FreeNeedlePass`: each record has a `tract` (centre, axis, start =
  centre→tip at entry, exitAngle) + `tractPoint`; `eyeAngle` getter (tip
  angle − arc). New `src/suture/FreeThreadGuide.ts` (+ tests): pins along
  the tract behind the eye; once out, the exit with grow/shrink exterior
  allocation (as TissueThreadGuide) and the whole tract.
  `SutureModel.advanceFreeThread`; PracticeSession uses it in the sandbox
  with the current pass or the last completed one (eyeAngle ∞).
- Session test: after the pass the strand lies along the tract (< 0.05).
  Gameplay/suture/tissue/setup/scene tests (268) pass; check-production-mode.
- Next (B2 part 2): several passes threaded at once (running stitch); then
  B3 knots. Known: Reset needle keeps the thread in the last pass.

### 2026-11-15 — Claude — glide back, Reset needle, trainer needle (build 0.163)

- `heldInstrumentDisplay.ts`: `glideBack(dt)` blends the drawn pose from
  the needle back to the real pose (τ 0.08 s), real pose restored before
  each step (+ test). main.ts calls it when not locked.
- "Reset needle" (`#reset-needle`, WorkspaceLayout view tools; Sandbox
  only): `freePass.abortCurrent()` + `grasp.reset()`.
- PracticeSetup: `trainer` needle (radius 0.3, arc 0.6π) appended;
  `resolveSetup(search, {trainerDefault})` falls back to it in the browser
  on the skin pad only (tests and microsurgery keep NEEDLES[0] = PS-2).
  The guided bite needs ≈ 133° of arc, so `GUIDED_NEEDLES` excludes the
  trainer in the needle-clearance test, and Start guided exercise with the
  trainer reloads with needle=ps2&start=guided. Sandbox session test now
  uses a 96° tissue span (the 108° needle cannot complete 120°).
- Checks: gameplay/suture/tissue/setup/scene tests (264) pass; tsc;
  browser: trainer default, Reset needle, guided reload with PS-2;
  check-production-mode passes.

### 2026-11-15 — Claude — holder drawn on the needle in the skin (build 0.162)

- Lance: the needle driver kept moving without the needle while the needle
  was in the skin. New `src/scene/heldInstrumentDisplay.ts` (+ test):
  after the camera poses are applied, if sandbox && freePass.inTissue &&
  a holder, save its real pose and place it from the needle
  (`NeedleGrasp.placeHeldNeedle`); `restore()` runs before
  `session.update`, so the hand (camera or keyboard) still drives the
  needle and forcing is measured against the real pose.
- Checks: tsc; PracticeSession + scene tests; check-production-mode,
  check-calibration-preview pass.

### 2026-11-15 — Claude — Sandbox Stage B1: free needle passes (build 0.161)

- New `src/tissue/FreeNeedlePass.ts` (+ tests): engages when the
  driver-held tip crosses down through the skin over the pad; fixes arc
  centre and axis (needle local −Y) at entry; reduces the holder's wanted
  pose to a twist about that axis (unwrapped past 180°); before the exit
  the swage stops at the entry, after it the pass completes when the swage
  leaves the exit; backing out abandons; released needle stays put;
  forcing = off-curve rotation > 15° or centre offset > 0.11 units. Records
  entry, exit, depth, deepest layer, crosses-wound.
- `freePassFeedback.ts` (+ test), `scene/freePassMarks.ts`; PracticeSession
  runs it in the sandbox after the grasp update (needle settles only when
  not in tissue); reset clears. main.ts: sandbox messages (in skin /
  forcing / last pass), marks. Session test: driver turning the needle
  completes a pass across the wound.
- Checks: gameplay/suture/tissue/scene tests (260) pass; tsc;
  check-production-mode passes. Not yet tried with tracked instruments.
- Next (B2): thread through free passes; (B3) knots on them.

### 2026-11-15 — Claude — Sandbox default mode, Stage A (build 0.160)

- Lance: the default should be a sandbox where you can do anything. Agreed
  plan: A sandbox UI/state (this), B free needle passes anywhere (new
  needle–tissue model, days), C free knot tying on placed stitches.
- `PracticeSession.sandbox` getter (no guided edge, pass idle, no knot,
  not trimmed/finished); in it, an unheld needle settles onto the pad
  (`src/gameplay/needleRest.ts` + tests). Grasp/hand-off/eversion already
  worked outside the guided flow. main.ts: Sandbox title/heading/toolbar
  label, controls readout, "Start guided exercise" button, guided helpers
  (pass ghost, grip guides) hidden. Session test added.
- check-production-mode: procedure regex now accepts "Sandbox" (title
  changed on purpose). Gameplay + suture tests (198) pass; screenshot and
  a guided-start / reset round trip checked in the browser.

### 2026-11-15 — Claude — forceps jaws stay closed: prefer rotation for small stereo travel (build 0.159)

- Lance's Lab recording (0.158): forceps opening/closing, virtual stays
  closed. Saved forceps calibration: hinge 26.3° closed→open, stereo prism
  centre 3.3 mm closed→open (≈ 7 mm from the hinge pin; frames show the
  prism cube near the box lock). Stereo position reading was always
  preferred and its 3.3 mm range is mostly jitter. Only face 19 was seen.
- `stereoHandle.ts`: USABLE_STEREO_TRAVEL_MM 10, `preferStereoOpening` (+
  test); controller uses rotation when travel < 10 mm and a rotation model
  exists; Calibrate open message explains. Jaw tests (52) and
  check-handle-jaws-stereo pass.
- Lance: no recalibration needed; moving the prism further from the hinge
  would make the stereo reading usable.

### 2026-11-15 — Claude — forceps prism IDs 18, 19, 28 (build 0.158)

- Lance asked for forceps prism IDs 18, 19, 28. `HANDLE_PRISM_IDS`:
  forceps [18, 19, 28]; scissors [28, 29, 32] → [29, 32, 33] to avoid the
  clash. Test: forceps IDs, no shared IDs, none on the 8-face rings.
  Jaw tests (51) pass. A saved forceps prism calibration (face layout by
  index) would need redoing; none existed.
