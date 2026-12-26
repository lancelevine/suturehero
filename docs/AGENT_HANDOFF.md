# Agent handoff log

Shared notes between ChatGPT Codex, Claude Code and Lance. Rules are in
`AGENTS.md`. Read the Status block before starting; update it and add a Log
entry when finishing.

## Status

- **In progress:** none (gyro fusion 0.560 behind ?gyroFusion=1 waits for Lance to flash the Sense board).
- **Plan:** *Work order* at the top of `ROADMAP.md` (revised with Lance 2026-12-07: wound model, scoring on any wound, hand-designed cases, dog-ears/suture memory, tracking). App serves both training and research. When working on its own, Claude posts a short daily summary in its session.
- **Focus (Lance, 2026-12-18):** mostly stereo tracking from now on. Lance will send stereo `.suturetrack` recordings (still + slow depth sweep, workspace sweep, slow rotations, known-distance ruler check, ordinary needle passes); work from those first.
- **Complex wounds (Lance, 2026-12-06):** stellate, jagged and curved first (flaps later); jagged edges interlock like a real tear, so matching them counts; randomly generated wounds (seeded) are the default, with hand-designed cases also supported; ~6 cm to start, bigger later. Built on the measured skin field; approach: wounds as data (cut polylines), real cuts in the pad, each stitch uses the local frame of its nearest edge pair.
- **Questions for Lance:**
  - (2026-12-21) Shaft crossings (0.547) show in Skill Analysis and the replay timeline but not the scorecard. Add them to the scorecard's Efficiency group? (Changes the score.)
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

### 2026-12-26 — Claude — 0.560 Gyro smoothing for the Sense jaw board (try with ?gyroFusion=1)

Gyro fusion stage 2 (wired, behind ?gyroFusion=1). TRACKING_MESSAGE.gyro + parseGyroMessage (input/trackingMessages.ts); HallSensorPanel sets source.onMotion and publishes gyro like jaw openings (in-page event when embedded, else postMessage; no tracking.ts change). New input/gyroFusionHub.ts: per-instrument GyroOrientationFusion, gyroFusionRequested, listen(); CameraPoseStore.orientationFilter hook used by ui/cameraTracking.ts when requested; within POSE_MAX_AGE_MS 350 the gyro keeps turning the instrument between camera poses. Checks: tsc; gyroFusion, gyroFusionHub, cameraPoseStore, trackingMessages, BleHallSensorSource, HallSensorPanel, fileSize (42); check-hall-sensor, check-camera-controls, check-tracking-motion. Not verified: firmware compile and the real IMU (no Arduino toolchain here); whether LSM6DS3 begin() powers the Sense IMU with Lance's library version. Follow-ups: a status line (gyro on / learning mounting / fused) in the jaw panel; bias estimation; longer bridging than 350 ms.

### 2026-12-26 — Claude: gyro fusion stage 1 (firmware + parsing + filter, not wired)
- Lance has the Seeed XIAO nRF52840 Sense (LSM6DS3TR-C IMU). `firmware/hall-jaw/hall-jaw.ino`: USE_IMU (Seeed Arduino LSM6DS3 library), gyro ±1000 dps at 208 Hz, new optional characteristic 5a1e0003 (int16 x/y/z in 1/16 deg/s + uint32 ms, 10 bytes) sent with each jaw reading; added only when the IMU answers, so other boards are unchanged. Not compiled here (no Arduino toolchain): Lance must build and flash.
- `src/input/BleHallSensorSource.ts`: MOTION_READING_UUID, parseMotionPacket (rad/s), optional watchMotion → onMotion / hasMotion. Test added.
- New `src/input/gyroFusion.ts`: complementary filter (gyro steps orientation, camera pulls with CAMERA_PULL_SECONDS 0.3), MountingEstimator (Horn fit of gyro vs camera body rates above 0.5 rad/s, 30+ pairs) so the board may be mounted any way. Orientation only. `gyroFusion.test.ts`: synthetic rocking motion with an arbitrary mount, gyro bias/noise, ±2° camera jitter at 33 Hz and a 0.5 s marker gap: mounting within 5°, fused mean error below 70% of the camera's, max under 4°.
- Checks: tsc; BleHallSensorSource and gyroFusion tests.

### 2026-12-25 — Claude: fix the 0.559 deploy (check-practice-setup)
- 0.559 deploy failed: check-practice-setup expected the physics knot's 'Detecting knot start' in the readout, now replaced by the assisted step; it then timed out waiting for 'Tails trimmed', which was part of the replaced physics instruction.
- Fix: session.assistedTieInstruction appends the physics trim hint (tails are still trimmed on the physics strands); check now expects 'Throw 1: wrap the long thread' (assisted default since 0.558). No other check matches physics knot wording.
- Checks: tsc, fileSize; check-practice-setup, check-assisted-tie, check-free-tying pass.

### 2026-12-25 — Claude — 0.559 Assisted tying

Assisted tying wired in (Lance 'Yes, build assisted tying'). PracticeSession: in assisted mode the free-knot branch feeds AssistedTie with the hands' tips read before freeKnot.update (the physics clamps the gripping forceps to the strand, so the drawn tool cannot circle the driver; first browser run counted 1.2 rad of a 2-turn wrap), via new src/gameplay/assistedTieSession.ts (tip offset, tail = knot exit + 0.3 up, closure 0.8 after one throw, 1.0 from 2 throws). Seated throws set freeLockClosure/freeSeatedThrows, so the Sandbox stitch can be finished; sandboxStitchOutcome assesses the assisted throws. Instruction line: session.assistedTieInstruction in practiceFrameLoop. Physics free knot still runs underneath for the drawn strands. New check-assisted-tie (in DEFAULT_CHECKS, ~10 s): double wrap, tail grasp and pull seat [2,1], then [1,-1]. Checks: tsc; gameplay/fileSize/docs 332; check-assisted-tie, check-free-tying, check-sandbox, check-layout, check-demo (SHORT). Follow-ups: draw assisted throws instead of physics strands; guided course release (freeReleaseTime) still needs the physics lockSeated; thresholds (WRAP_DEGREES 300, GRASP_MM 15, PULL_MM 30, DRIVER_STILL_MM_S 80) need Lance's hands.

### 2026-12-25 — Claude: assisted tying step 1, gesture recogniser (not wired yet)
- New `src/gameplay/assistedTie.ts` (`AssistedTie`): wrap = forceps tip angle swept around the driver tip (horizontal plane, WRAP_DEGREES 300 per wrap, max 2; counted only while the driver moves under DRIVER_STILL_MM_S 80, jumps over 90°/frame ignored), grasp = driver closed within GRASP_MM 15 of the tail after a wrap, pull = both jaws closed and tips separate PULL_MM 30 across the wound, then a 0.6 s pause and the next throw. Throws keep the actual wraps and direction (ThrowRecord) for assessKnot.
- Tests: `assistedTie.test.ts` (surgeon's square sequence, same-direction throws kept, no seat without a wrap or away from the tail, opening the driver mid-pull). METRICS.md regenerated.
- Next: wire into PracticeSession for assisted sandbox stitches after a pass (instead of physics free tying), instruction line, finish the stitch through course.recordSandbox.

### 2026-12-25 — Claude — 0.558 Assisted mode: easier pickup and passes

Assisted mode (Lance approved 2026-12-24 after 'It is literally impossible'): new src/gameplay/assistedMode.ts (on when a page location exists, ?assist=0 realistic; unit tests without location stay realistic). (1) src/suture/threadContactGate.ts: instrument-thread contact only while the needle is in tissue, once threaded, while a jaw grips the thread, or during free tying (9:10 PM recording: the resting needle slid ~70 mm as the driver reached in). (2) src/tissue/passAssist.ts ASSIST_GAIN 2 on each frame's forward progress; forcing measured against the hand's own angle. (3) FreeNeedlePass escape/assist path now follows each reading's per-frame change (accumulated past the deadband) instead of comparing absolute readings with the needle angle: the 0.555 rule picked a lagging twist and dragged the needle back when the grip carried it (found by the new test). Realistic path without escape is unchanged. check-sandbox runs its pass and tear tests with session.assisted=false (the assisted clean pass leaves the needle where the following shove tears twice). Checks: tsc; tissue 161, suture/gameplay/knot/demo/fileSize 548; check-sandbox, check-layout, check-free-tying, check-demo (SHORT) pass. Next: tying assist from the 9:15 PM recording. Questions for Lance: assisted mode changes what pass scores mean (rotation needed is halved).

### 2026-12-25 — Claude — 0.557 Board outlines clear after calibrating

Lance: the green board outlines stayed on both camera views after calibrating. stereoAutoCapture.ts stop() never cleared the overlay canvases; it now calls clearOverlays(), and so does a finished solve. Overlay canvases carry data-board-overlay; check-stereo-capture-quality now asserts they are blank after capture completes (fails without the fix, passes with it). tsc clean.

### 2026-12-25 — Claude — 0.556 Skin traction panel no longer resizes the page

Lance: the 'Skin grasp slipped' popup resized everything. #skin-handling sat in the coach strip under the 3D view as a full-width flex row; showing it shrank #viewport from 613 to 534 px (measured in Chromium at 1400x900 with the panel forced visible). workspace.css (min-width 761px only): the panel is absolutely positioned over the lower-left of the 3D view, above its button rows (bottom: 100% + 178px of the coach), 40% wide (max 520 px), opaque, red border; viewport height unchanged with it shown. Checks: that measurement before/after, screenshot, check-layout, check-sandbox. CSS only. The 178 px offset assumes the 3D view's three button rows; if they wrap to four on a narrow desktop window the panel may touch them.

### 2026-12-25 — Claude — 0.555 A stuck needle can be backed or pulled out

Stuck needle (Lance's 8:44 PM recording; the practice-scene snapshot in Tracking Lab recordings, 0.491, showed it): the needle sat 10 s at one pose held by the driver while the driver moved up to about 13 mm, message 'The tip is not coming out: this bite is too wide or deep'. Causes: advance took max(twist, grip angle), so backing out needed both readings; tearing off left no other exit. New src/tissue/needleEscape.ts: advanceAngle takes the reading that moved farther (either direction); FreeNeedlePass.escape adds a clean pull-out (backOuts++, no tear) after PULL_OUT_UNITS 0.4 (about 11 mm) for PULL_OUT_SECONDS 0.5 when tearing is off. PracticeSession sets escape from ?needleEscape (default on). Tests: needleEscape.test.ts, 3 new FreeNeedlePass tests (both on and off), tissue+gameplay+freeKnotDemo+fileSize (481), tsc, check-sandbox, check-free-tying. Also from the 8:48 PM recording (no code): camera 2 missed the driver's markers in 396 of 410 failed driver stereo fits (dark room, driver held high near the body with the hand over the ring), so the driver fell back to camera 1 in about a third of frames. Told Lance about lighting and working low. Note: the scene snapshot was in his recordings all along; my extractor just did not print it.

### 2026-12-25 — Claude — 0.554 Recalibrating keeps stereo on

Lance's 8:03 PM recording (after recalibrating): stereo-enable unticked, so stereoActive() was false and both cameras ran mono (marker fit error median 13 px), which explains the rest jitter and frozen depth he reported (blamed on the 0.542 smoothing). stereoCalibrationPanel load() now keeps the box as it was for a new solve or import; restore on page load still starts unticked (Start both cameras ticks it). New stereoCalibrationPanel.dom.test.ts (fails before the fix). Checks: tsc, the new test, check-stereo-motion, check-tracking-storage. Smoothing not changed: recording was mono, so it says nothing about the 0.542 filter yet. Noted while looking: the speed filter's velocity comes from per-frame differences, so its noise grows with update rate; a two-average estimate was drafted but broke an existing small-movement test, so not shipped (follow-up).

### 2026-12-22 — Claude — 0.553 Thread leaves the swage in line

Swage exit (Lance's screenshot): new src/suture/swageExit.ts. Held/guided needle: thread point 1 pinned one rest length along the needle's outward swage line (pinSwageExit, after the guide's pins, never over an existing pin). Loose needle: drawing only (looseSwageDrawPoints puts the drawn point 1 on the line); moving the physics point broke freeKnotDemo.test in CI (0.553 deploy failed), fixed in the follow-up commit. Ball replaced by swageSleeveGeometry (end 1.12x body radius, 4 radii long, pointing into the needle). Checked: swageExit tests, src/suture, gameplay, tissue unit tests, freeKnotDemo test, tsc, fileSize; browser checks sandbox, free-tying; close-up screenshot. A short bend remains one segment out (thread curl).

### 2026-12-21 — Claude — 0.552 Vessel wording during free vessel passes

Free vessel passes: sandboxTitle takes vesselPass (set from vesselPassReadout) and says 'Needle in the vessel' without the skin describeFreePass readout. Checked: practiceMessages tests, fileSize, tsc. Stage (e) continuous anastomosis waits on Lance: turning with live thread vs front wall only.

### 2026-12-21 — Claude — 0.551 Free vessel passes, stage 4: save and patency

Free vessel passes stage 4. vesselStitchBite (gameplay/freeVesselBite.ts) picks the free pass's anchors and back-wall grade when the knot was tied on a free pass (PracticeSession.freeStitchAnchors getter), else the guided pass as before; vesselAnastomosis save uses it and calls patency.markCaught for a back-walled free bite. Checked: freeVesselBite tests, vesselAnastomosis DOM test (stub gained freePass/freeStitchAnchors), docs, tsc; browser: free vessel pass, then tieFreePass starts the knot with anchors, no page errors. Not checked end to end: tying the knot to completion and saving in the browser. Next: stage (e) continuous anastomosis.

### 2026-12-21 — Claude — 0.550 Free vessel passes, stage 3: entry angle

Free vessel passes stage 3. describeFreeVesselBite adds the entry angle (FreeNeedlePass entryAngleDeg, measured against the vessel surface normal) via describeEntryAngle. Direction not graded: entry only through an end's outer wall, exit only through the other end's outer wall, so it is always outside-in/inside-out; grading needs lumen-side entry (not modelled). Roadmap updated. Checked: freeVesselBite tests, docs, tsc. Next: stage (d) save stitch and patency test with free passes.

### 2026-12-21 — Claude — 0.549 Free vessel passes, stage 2: bite grading

Free vessel passes stage 2. New src/gameplay/freeVesselBite.ts: deepestTractPoint, gradeFreeVesselBite (radial distance of the deepest path point from the vessel axis, layers via vesselLayers.ts, back wall as backWallCatch.ts), describeFreeVesselBite, vesselPassReadout; practiceMessages exerciseReadout takes describeLastPass. Checked: freeVesselBite tests (layers, back wall, off-centre, readout), practiceMessages, docs, fileSize; tsc; browser: driven vessel pass reads 'Vessel bite: full thickness, intima caught'. Next: stage (c) needle direction (outside-in, inside-out) and angle to the wall.

### 2026-12-21 — Claude — 0.548 Free vessel passes, stage 1 (switch)

Free vessel passes stage 1. New src/tissue/vesselFreeSurface.ts (freeVesselPassRequested, vesselTopAt, overVessel, vesselArea); FreeNeedlePass gains withinTissueArea (default padArea, exported) and gapeMessage (null turns the open-wound check off); PracticeSession.shapeFreePass uses them in microsurgery with ?freeVesselPass=1. Checked: vesselFreeSurface tests (incl. a full pass across the gap), src/tissue, PracticeSession, environments, fileSize; tsc; browser: a driven pass completes across the vessel gap with the switch, no page errors; check-sandbox. Next: stage (b), grade the deepest point by wall layer and lumen and detect back-wall catches from the tract.

### 2026-12-21 — Claude — 0.547 Pull-through, shaft crossings, bite cutaway

Roadmap item 4 (Lance's picks): PullThroughRotation in src/gameplay/rotationScore.ts (per pull from an in-tissue regrasp, 80% curve share counts as followed); ShaftCrossingCounter + segmentGap in src/gameplay/tipCollisions.ts (shafts 60 mm, cross within 4 mm, >10 mm from both tips), Skill Analysis + replay mistake, not in the scorecard (question added); new src/tissue/tractSlice.ts and CrossSectionView draws the last free pass in gold with depth text. Vessel flip tear check: reviewed, already covered (refused while threaded, saved stitches frozen); roadmap updated. Checked: rotationScore, tipCollisions, tractSlice, src/gameplay, src/ui, docs, fileSize tests; tsc; screenshot of the cutaway after a driven pass (2.3 mm, dermis). Next: vessel wall layers (item 3).

### 2026-12-21 — Claude — 0.546 Needle aim marker

Aim marker: new src/scene/aimMarker.ts (aimState + AimMarker, SHOW_HEIGHT 15 mm, GOOD_ANGLE_DEG 70 from ENTRY_ANGLE_TOLERANCE_DEG, ring 3 mm), wired in practiceFrameLoop; FreeNeedlePass.skinBelow() made public for it. ?aimMarker=0 off. Checked: aimMarker tests, FreeNeedlePass tests, tsc, fileSize; browser checks sandbox, layout, free-tying; screenshot shows the amber ring under a held flat needle. Code review of 0.542-0.545 found nothing.

### 2026-12-21 — Claude — 0.545 Easier forceps handoff, stitch steps in recordings

Handoff grace + stitch events. src/suture/NeedleGrasp.ts: forceps handoff uses PICKUP_GRACE_MS / PICKUP_GRACE_REACH_SCALE, and a staged receiver keeps the 1.5x reach (?graspGrace=off old). New src/gameplay/stitchEvents.ts (StitchEventWatcher, called from practiceFrameLoop) logs kind 'stitch' events (pickup, release, handoff, entry, pass, tear, refused) into tracking recordings; validTrackingEvents accepts them. trackingPageMarkup.ts: emblem src ./ (was a 404 under /suturehero/). Checked: NeedleGrasp, stitchEvents, trackingEventLog, suture and trackingLab unit tests, tsc, fileSize; browser checks sandbox, free-tying, tracking-storage, layout. Next: analyse stitch timing once Lance records a few stitches.

### 2026-12-20 — Claude — 0.544 Default suture: light black nylon with memory

Lance asked for material-based suture mechanics with a light, high-memory black nylon default. src/setup/PracticeSetup.ts: SutureProfile.weight (nylon 0.3, monocryl 0.7, prolene and silk 1) scales gravity in ThreadStrand; BROWSER_DEFAULT_SUTURE nylon (unit tests keep Prolene, like the trainer needle). src/suture/sutureMemory.ts: memory on by default in the browser (?sutureMemory=0 off; unit tests still off unless ?sutureMemory=1). Checked: setup, suture and PracticeSession unit tests, tsc, browser checks sandbox, free-tying, layout, demo (short). Not yet tuned against recordings; values illustrative.

### 2026-12-20 — Claude — 0.543 Forcing scores ignore brief spikes

Lance decided forcing scores should ignore short spikes. src/gameplay/rotationScore.ts: MIN_FORCING_S 0.3 (sustained forcing counts from its start; ?forcingScore=instant old). docs/METRICS.md regenerated. Checked: rotationScore tests, metricDefinitions test, src/ui tests, tsc. Note: rotation scores before 0.543 are not directly comparable.

### 2026-12-20 — Claude — 0.542 Steadier aiming, easier needle pickup

Suturing feel (Lance: placing a stitch is clunky). The 1:13 PM recording holds poses only (no needle events); the drawn driver jittered 1.8 mm median, 6.6 mm p90, about a third of its drawn path. Cause: TrackedPoseFilter chose its time constant by jump size, so jumps over about 5 mm passed unsmoothed. Changes: new src/input/positionSmoothing.ts (speed-based tau, big jumps still fast; ?poseSmoothing=jump old); NeedleGrasp pickup grace (PICKUP_GRACE_MS 250, 1.5x reach; ?graspGrace=off); new src/tissue/forcingNotice.ts delays only the on-screen forcing message by 0.3 s (?forcingNotice=instant). Checked: unit tests (suture, tissue pass, filters, fileSize), tsc, browser checks tracking-motion, sandbox, free-tying, ring-handoffs. Synthetic only; Lance should try a few stitches by hand.

### 2026-12-20 — Claude: single-camera fallback, remaining ideas checked (no code change)
- (1) Frames where only one camera sees an instrument and the fallback still fails (rec1313+rec1253, after 0.540): almost all are 10–90 px fits of face sets that cannot be seen together (driver 3+7, 2+6, 1+5 are opposite faces; forceps with stray 17). Correct rejections, not limits to loosen; only ~3 frames were near the limit (3.3–4.6 px).
- (2) and (3) already exist: `StereoFallback` moves the instrument by each camera's change since the last stereo pose (anchor), holds rotation unless a clear 4–30° turn, and catches up handoff motion over ~0.1 s (`HANDOFF_CATCH_UP_S`). So the fallback's 2–5 mm absolute offset from stereo is not a jump.
- (4) Table height already applies to fallback poses (same `stereoTipPose` path) as an offset; a "tip never below the table" limit is possible but needs Lance's table-touch setup. Not built.
- (5) Per-face ring calibration: tried earlier today, no gain (see the slow-motion entry). Not repeated.
- Script: scratch `stereo/onlyone.ts`.


### 2026-12-20 — Claude — 0.541 Live site opens on the hand again

- Lance's iPhone showed the flat pad with the plain address. Cause: `defaultScene.ts` was a separate module script, but the production bundle merges it into the main entry and evaluates shared chunks (e.g. MeshBodyPart, which reads `bodyModel` from the address at load) before the entry's own code; the dev server keeps the order, so it looked fine locally. Reproduced with a production build (`--base=/suturehero/`) in an emulated iPhone with `navigator.webdriver` hidden (Playwright sets it, which keeps the flat pad on purpose).
- Fix: the rewrite runs as an inline script in `index.html` before any module; `defaultScene.ts` keeps the tested definition and `defaultScene.test.ts` runs the inline script against `defaultSceneSearch`. Production build now opens on the hand.
- Unrelated, seen: `suturehero-emblem.svg` 404 under the /suturehero/ base (favicon path).

### 2026-12-20 — Claude — 0.540 Stereo single-camera fallback ignores stray markers

- `fitSingleCameraRigPose` (`stereoRigPose.ts`): when the fit of all faces fails and ≥3 faces are seen, refit leaving out each face, keep the best that passes STRICT limits (+test; fails without the fix).
- Measured on rec1313/rec1253 (fallback run per camera on frames where full stereo fits, compared with the stereo pose): forceps camera 0 fitted 32/395 and 30/252 frames because face 17 sat ~100 px off (the stray marker 17 Lance saw on the microwave); now 364/395 and 249/252, position median 2.5–3.7 mm, rotation ~3° from stereo. Driver: fallback 2–5 mm / 2–3°; frames where only one camera sees the driver fit 10/25 (was 5/25) and 5/13.
- Still: full stereo fits only ~45–50 % of driver frames where both cameras see it (calibration/placement; waiting on Lance's recalibration). Script: scratch `stereo/fallback.ts`.
- Checks: src/input 471 tests; check-stereo-rig-faces, check-stereo-motion, check-ring-handoffs pass.

### 2026-12-20 — Claude: calibrated single-camera depth matches stereo within ~3 mm (Lance's recordings)
- Correction to the earlier entry: recordings number cameras 0/1 (not 1/2) and store corners at 960×600 (the app's working size), not the calibration's 1280×800. Redone with camera 0, corners scaled ×4/3, undistorted with camera 1's calibration.
- App today (assumed 35° field of view at 960 px): driver 501–537 mm, forceps 652–705 mm. Calibrated: driver 177–191 mm, forceps 216–228 mm.
- Cross-check against stereo (`fitStereoRigPose`, frames paired within 10 ms): calibrated mono minus stereo, median +2.1/+3.0 mm (driver), +2.6/−0.3 mm (forceps); typical absolute difference 2–3 mm (n 24–110 per instrument and recording). So calibration, not the fit, is what single-camera depth is missing.
- Open: with calibration the all-faces fit is accepted on only 6–40 % of frames with ≥2 faces (2 px limit; errors grow ×4/3 at 1280 scale). Next: use calibrated intrinsics (undistort + focal) in single-camera mode when a calibration matches the camera; asked Lance.
- Scripts: scratch `stereo/mono.ts`, `stereo/xcheck.ts` (not committed).


### 2026-12-20 — Claude — 0.539 Solid cut end on the arm

- `src/scene/cutCap.ts` (+test: cylinder, concave L outline, miss): slices the body mesh with its cut plane, joins crossing segments into closed loops (open chains dropped) and triangulates them; `MeshBodyPart.ts` adds it as `<mesh>-cap` (raw-muscle colour, double-sided, not clipped). The old back-face cut colouring stays. Lance's report: jagged hole when viewing the forearm end (rays left through the wound opening). Checked by screenshot in the dev page: hand site cap 46 triangles, solid from outside. CI checks use the flat pad, so they do not cover it.

### 2026-12-20 — Claude — 0.538 Phones: page scrolls to the camera panels

- Phone scrolling (Lance's iPhone report): `.camera-setup-active{overflow:hidden}` (workspace.css) set body overflow hidden, which on phones locks finger scrolling of the whole page (scripts could still scroll). Overridden at max-width 760 px. Also `#viewport>canvas{touch-action:pan-y!important}` for coarse pointers (OrbitControls sets touch-action:none inline). Checked computed styles in an emulated iPhone (body overflow auto, page 2436 px tall); headless Chromium cannot synthesize touch scrolling even on a plain page, so the swipe itself is untested. check-layout, camera-controls, iphone-start, practice-setup pass.
- Lance's iPhone opened the full desktop layout with the old flat pad: the phone layout opens only with camera type iPhone (his phone has a remembered other type), and the flat pad means the address had scene settings. Asked Lance for the address.

### 2026-12-20 — Claude: Lance's real recordings show single-camera depth ~3× too far
- Replayed camera-1 marker corners from rec1313 / rec1253 (OV9281, `.suturetrack` frames have corners, not images) through `multiFaceDepth`. With the app's assumed focal length (35°, ≈2030 px at 1280 wide) forceps depth reads 690–730 mm; with Lance's calibration (fx ≈ 693 px, k1 −0.36, undistorted corners) 224–237 mm (driver 281–283 mm). Fit error similar (1.4–1.6 px); all-faces fit accepted on 82–92 % of forceps frames with ≥2 faces, only 46–55 % for the driver (fits above 2 px; to look at).
- `solvePrismPose` and `multiFaceDepth` take an optional `focalPx` (default unchanged), with a test. No behaviour change yet.
- Next: use the camera's calibrated intrinsics (focal length + undistortion) in single-camera mode when a calibration for that camera and resolution exists; cross-check depth against stereo triangulation on the same recordings first. Script: scratch `stereo/mono.ts` (not committed).


### 2026-12-20 — Claude: synthetic ring camera drew back faces (not a tracking bug)
- The "hidden face kept live by optical flow" follow-up from 0.536 was a wrong diagnosis. `src/devtools/syntheticRing.ts` rendered pads double-sided, so a far-side face showed mirrored through the ring and decoded as a wrong ID (face 17, 35–75 px off). Pads are now drawn one-sided (`BackSide`, because the camera-frame flip reverses winding). Probe: phantom face gone; every face within ~1.5 px of the pinhole projection.
- Tried and reverted first: dropping flow-only markers not decoded within 1 s (`camera1Frames.ts`); face 17 was being decoded, so it made no difference.
- Benchmark after the fix (synthetic single camera): axial depth error mean abs 0.7–0.8 mm, unchanged. Only `benchmark-tracking.mjs` and `benchmark-stereo.mjs` use this camera; no CI check does. Dev tooling only, no build bump.


### 2026-12-20 — Claude — 0.537 Review fixes for single-camera depth

- Code review of 0.535–0.536 (6 findings, all fixed):
  - `edgeLineCorners.ts`: optional `toLinear`; edge presence judged on camera grey, position on linear light. 0.535 linearized before the 5-level gradient test, so dark OV9281-like edges (black 10, pad 89) were rejected and corners left unrefined (test reproduces: old 31.0 vs true 29.5; new 29.57). Worker copy updated.
  - `trackerDistance.ts`: size estimator always fed in single-camera mode (Near/Far capture reads its frames); all-faces depth held for `MULTI_FACE_HOLD_MS` (400 ms) and while stationary, so the estimator does not flip. Tests added.
  - `monoLiveTargets.ts`: all-faces depth only in mono mode.
  - `defaultScene.ts`: `edgeGamma`, `monoDepth`, `flowDepth` added to TRACKING_ONLY_PARAMS (+test).
  - Not changed: Near/Far anchors are captured from size-estimator frames while depth may come from all faces; both estimate axial depth, the size one ~3% far. Revisit if Lance's ruler check shows an offset.
- Checks: src/input 474 tests; benchmark 0.8 mm mean abs axial depth (synthetic); browser checks tracking-motion, ring-handoffs, marker-rest, stereo-rig-faces, profiler, driver-depth, calibration-preview, layout pass.

### 2026-12-20 — Claude — 0.536 Single-camera depth from all visible ring faces

- `src/input/multiFaceDistance.ts` (+test): tracker-centre depth from all recently decoded faces of the ring (`solvePrismPose`), one retry without the worst face, error limit max(2 px, 3% of marker side), faces must be decoded within 650 ms (as rotation). Used by `measureTrackerDistance` (new `multiFace` input) from `monoLiveTargets.ts`; `?monoDepth=face` restores the single-face distance. Offline: single face depth SD 1–45 mm vs 0.1–0.2 mm for all faces (0.2 px noise).
- `localContrast.ts`: two-scale normalisation is the default (`?markerContrast=local` = 0.473–0.535 single window). The 8 px window turned the inside of close markers' code cells grey, so at 200 mm faces failed to decode and optical flow carried stale corners 4–12 px off. Wide window from 8 px blocks, interpolated; output equals the old one where the small window has contrast. Cost at 1280×800: 13.5 → 16.8 ms. Worker copy in `arucoWorker.ts`, checked by `arucoWorkerContrastSync.test.ts`.
- Benchmark now also reports `centreDepthErrorMm` (axial depth; the old `centreDistanceErrorMm` compares axial depth with straight-line distance, -6 mm at 50 mm off-centre, 200 mm). Synthetic single camera: all today's changes off 33.4 mm; now 0.7–1.0 mm mean abs, all poses within ±3 mm. Saved in `docs/benchmarks/2026-12-20-*`.
- Dev hook `__sutureHeroTracking` now includes `liveMarkers`.
- Found, not fixed (follow-up): optical flow keeps a hidden face live on unrelated texture (face 17 held 75 px off for >1.5 s in the synthetic camera). Rotation and the new depth ignore flow-only faces; the chosen face and X/Y do not. Also corners sit ~0.5 px up-left of the pinhole model (pixel-centre convention), a small constant offset.
- Checks: src/input 467+ tests; browser checks tracking-motion, ring-handoffs, marker-rest, stereo-rig-faces, tracking-storage, camera-controls, profiler, driver-depth, calibration-preview pass.

### 2026-12-20 — Claude — 0.535 Sharper single-camera depth: edge-fitted marker corners

- Edge-line corner refinement is now the default, with gamma linearization (new `src/input/cornerRefineSettings.ts` + test; worker copy in `arucoWorker.ts`). Benchmark (`scripts/benchmark-tracking.mjs`, synthetic single camera, 24 poses): centre distance mean abs error Harris 31.7 mm, edges 10.7 mm (consistent +3.5% scale bias), edges+gamma 5.3–7.0 mm across runs; 300–500 mm all within ±4 mm. Saved `docs/benchmarks/2026-12-20-single-synthetic-edges-gamma.json`.
- Cause of the scale bias: blur happens in linear light; in gamma-encoded grey the gradient peak sits inside the black square. Unit test reproduces it with a Gaussian-blurred, gamma-encoded square.
- Remaining: at 200 mm, off-centre poses read +13 to +25 mm too far and vary between runs. Next.
- Checks: src/input 459 tests; browser checks tracking-motion, ring-handoffs, marker-rest, stereo-rig-faces, tracking-storage, camera-controls, profiler, driver-depth pass.
- Real camera gamma is assumed (2.2), not measured; the OV9281 may differ. Compare with ?edgeGamma=1 on the ruler check.

### 2026-12-20 — Claude: faster edits (environment, test:changed, short demo check)
- New personal cloud environment `suturehero` (Lance approved): setup script installs Node 24, js-aruco2 and runs `npm ci`. Unproven until a fresh session starts on it.
- `npm run test:changed`: runs only tests affected by uncommitted changes.
- `SUTURE_DEMO_SHORT=1 node scripts/check-demo.mjs`: stops at the first locked knot (2m57s here vs ~12 min); passed.
- Not done: coarser time step for slow physics tests. Measured: 674 knot/physics tests take ~95 s on 4 workers, slowest file 41 s; unit shards (≤2 min) already finish before browser shards (~3.5 min), so no deploy gain, and it would stop testing the 120 Hz physics the app runs.


### 2026-12-20 — Claude — development speed-ups (Lance approved)

- Deploys took 5–6 min; the single-machine unit test step (~5 min, 2 workers) was the critical path. `deploy.yml`: new `unit-tests` job, 4 shards (`vitest run --shard=k/4`, same V8-crash retry); build job no longer runs tests; deploy needs build + unit-tests + browser-checks. Expected ~3 min; check the next run's job times.
- Scheduled check-ins: four hourly triggers at :13/:28/:43/:58 (one every 15 min) → one hourly (`trig_01HGMyXzCrnxQmyg6rPKHJKn`, :28, prompt refreshed; stale work list removed). The other three are disabled, not deleted.
- Handoff log archived: entries before 2026-12-06 moved to `docs/archive/AGENT_HANDOFF-2026-11-15-to-2026-12-05.md` (4528 → ~1570 lines).
- New `scripts/release-notes.mjs`: build bump in main.ts and tracking.ts plus CHANGELOG/handoff/checklist inserts in one command (documented in AGENTS.md, with the local `--maxWorkers=4` tip).
- Later (needs Lance): run the slow full-tie physics tests (FreeKnotSpeed/Techniques/Settling) at a coarser step on push and in full nightly.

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

_Older entries: `docs/archive/AGENT_HANDOFF-2026-11-15-to-2026-12-05.md` and `docs/archive/AGENT_HANDOFF-to-2026-11-14.md`._
