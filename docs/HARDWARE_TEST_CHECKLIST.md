# Hardware test checklist

Everything shipped recently that only Lance can check, because it needs the real
camera, the Bluetooth jaw sensors, the iPhone or hands-on knot tying. Agents can only
test these with simulated hardware. Tick each box, and note anything that fails (a
screen recording or exported profile helps most).

Last updated: 2026-12-12 (section 0 is newest; older sections from builds 0.205–0.454). Check the build number in the header
first (`BUILD 0.2xx`).

## 0. Newest — try these first (added 2026-12-12, builds 0.393–0.455)

0.560 gyro: install the Seeed Arduino LSM6DS3 library, flash firmware/hall-jaw to the XIAO Sense (Serial Monitor should still show hall: readings). Open the app with ?gyroFusion=1, connect the board, assign it to the needle driver, rotate the driver for ~5 s in view, then compare orientation smoothness and quick marker covers with and without ?gyroFusion=1. Report if the instrument turns the wrong way (mounting learned wrong).

0.559 assisted tying: after a pass (or Free tying lab), sweep the forceps around the driver tip twice while holding the driver still, close the driver near where the thread leaves the skin, pull the instruments apart: the line should say Throw 2. Repeat with one wrap the other way; then finish the stitch. Report if wraps are missed (driver moving too much?) or the tail grasp is hard to hit.

0.558: with assisted mode (default), reach for the resting needle with open jaws: it should stay put. Take a pass: about half the wrist rotation should complete it. Compare with ?assist=0.

0.557: finish a stereo calibration: the green board outlines should disappear from both camera views.

0.556: let the skin grasp slip in the sandbox: the panel should appear over the lower left of the 3D view without anything else moving.

0.555: take a bite too deep to come out, then (a) carry the hand back along the curve: the needle should back out; (b) pull firmly away for half a second: it should come out with no tear. Normal passes should not back out by themselves.

0.554: recalibrate the stereo cameras, then check the stereo dot is green and depth changes without ticking anything. Then judge the smoothing again with stereo on (?poseSmoothing=jump to compare).

0.553: look at the needle's swage end, resting and held: the thread should leave straight out of the end.

0.551: in microsurgery with ?freeVesselPass=1, pass the needle freely across the vessel, tie, Save stitch & turn, repeat, then run the patency test; a deliberately deep bite should show as back-walled.

0.547: open Skill Analysis after a few stitches with a regrasp: 'Pull-through follows curve' and 'Shafts crossed' should look plausible. Tick the cross-section view after a pass: a gold path should show the bite.

0.546: hold the needle just above the skin with cameras: a ring should sit under the tip, green when the tip points steeply down, amber when flat. Say if it helps or distracts.

0.545: with cameras, hand the needle from driver to forceps a few times: the forceps should take it reliably. Make a Tracking Lab recording while placing two or three stitches and send it.

0.544: lift the thread with the forceps: black nylon should hang less and keep its curls; compare with ?suture=prolene&sutureMemory=0. Tie a knot to check it still feels workable.

0.543: pass a needle carefully with cameras: the rotation score should stay near 100% unless you really push off the curve.

0.542: with cameras, hold the driver still over the pad: it should look steadier than before; slow aiming should not lag. Close jaws on the needle a few times: misses should be rare. Pass a needle carefully: the forcing message should not flash. Compare with ?poseSmoothing=jump&graspGrace=off&forcingNotice=instant.

- [ ] 0.540 stereo: cover one camera while moving each instrument; the instrument should keep tracking from the other camera without jumping, also with the microwave (marker 17) in view.

- [ ] 0.539: turn the view to look at the cut end of the forearm; it should be a solid red face with no hole.

- [ ] 0.538 iPhone: on the full layout, swipe up and down on the 3D view and elsewhere; the page should scroll to the camera panels, and a sideways drag should still turn the view.

- [ ] 0.536 depth: with one camera, hold the forceps still at a measured distance (ruler), then move it slowly toward and away from the camera. Depth should be steady and follow; compare with ?monoDepth=face. Also check markers still decode in dim light (0.473's gain) and up close; if dim-light tracking is worse, compare ?markerContrast=local.

- [ ] 0.535 depth: put the forceps ring at a measured distance (ruler) and compare the shown distance with default settings, ?edgeGamma=1 and ?cornerRefine=harris. Default should be closest. Also check tracking is no less steady.

- [ ] 0.533: performance report with both OV9281s: flow updates per second per camera should rise above the old 40–43 (compare with `?flowDepth=1`); outlines should follow markers at least as well.

- [ ] 0.532: no address options needed — wrap around the forceps and around the driver; surgeon's and sliding knots should still seat. Note any thread snagging on the forceps arms (`?knotForcepsShaft=0` = old behaviour).

- [ ] 0.530: with `?knotForcepsShaft=1`, the forceps should pick up the gold tip as easily as the driver does.

- [ ] 0.529: with `?knotForcepsShaft=1`, wrap the long strand around the forceps and grab the gold end with the forceps; the wrap should count and the throw should form. Also confirm driver wraps still work.

- [ ] **0.528 leave-out:** with both cameras, move the forceps and driver quickly. Stereo should cut out less than on 0.527, with no sudden pose jumps. Compare with `?stereoLeaveOut=strict`.

- [ ] **0.527 (replaces the 0.525/0.526 items):** live tracking is back to 0.524 behaviour plus the lock-in fix. Optional: compare stereo cut-outs with `?flowPattern=on`.

- [ ] **0.526 (replaces the 0.525 item):** same test as 0.525. Also hold the driver still with markers half-turned: the 3D driver must stay still. The flow worker note in Tracking Lab shows "pattern fits" and "ghosts dropped" counts.

- [ ] **0.525 flow pattern fit:** with both cameras, move the needle driver back and forth quickly and roll it. Stereo should cut out less than on 0.524. Compare with `?flowPattern=off`. Also check single-camera tracking still looks steady, and that the Performance panel's flow worker time has not jumped (about 0.25 ms per tracked marker expected).

- **0.524 (stereo):** roll the needle driver slowly through a full turn with both cameras. Stereo should drop out less often than on 0.523. Compare with `?stereoFacing=off`, and record a full-quality Tracking Lab session if it looks worse.

- **0.522/0.523:** (default since 0.523; compare with `?driverHandleContact=off`) Drape the thread over the needle driver's shanks and finger rings: it should rest on the metal, not pass through. Report whether loading and handling the needle feel different.

- [ ] 0.521: with the microwave 17 in camera 1's view, move the forceps for a few seconds: the forceps stays on stereo (profiler "Stereo marker away from its ring: 17" stops climbing). Compare with `?staticStray=off`.

- [ ] 0.519: Profiler → camera decode workers: the needle driver's markers are read in most decodes (Tracking Lab recording event log); compare with `?decodeRecoverySlots=3`.

- [ ] 0.517: moving the needle driver gently back and forth with both cameras, it stays on stereo instead of flicking to one camera. Compare with `?stereoPairing=frame`.

- [ ] 0.516: the header Disconnect button stops both cameras and both jaw sensors; Connect starts both cameras and reconnects the sensors.

- [ ] 0.514: with both cameras tracking, the profiler's camera 2 full-scan count ("repeated region misses") is close to camera 1's, and camera 2's decode worker time drops. Compare with `?decodeMiss=strict`.

- **0.512 jaws and thread grab:** squeeze the driver fully; the drawn jaws should meet. Close the driver or forceps on the thread anywhere along the jaws, including right at the tips. It should pick up the thread more easily than 0.511.

- **0.510 manual exposure:** in Camera controls, set Exposure mode to Manual, or move the Exposure slider. It should stay on Manual. If a note says the camera refused, report the note text.

- **0.509 flow speed:** with both cameras running, copy Diagnostics → Performance diagnostics. Compare "Camera N flow worker" (was ~15 ms) and flow rate (was ~35/s) with the 16:32 report.

- **0.508 thread around the forceps:** hold the thread with the driver and wrap it around the forceps' arms, not just the tip. It should catch and wrap instead of passing through.

- **0.507 camera auto-start:** with a stereo calibration saved and both cameras chosen before, refresh the page. Both cameras should start without pressing the button.

- **0.505 forceps eversion:** close the forceps on the wound edge, with the jaws down beside the cut. The edge should lift and roll out. Closing well away from the edge sideways should still not grab.

- **0.504 stereo during fast moves:** move the driver quickly. The status should stay at "Stereo triangulation: ACTIVE" more often, with fewer depth jumps. Compare with `?stereoMoveGate=fixed`.

- **0.503 loose needle:** after a pass, let go of the needle and lift the thread with the driver. The needle should come up with it and hang. Wrap the thread around the forceps: it should wrap, not pass through. The thread should never run inside an instrument.

- **0.502 thread self-contact off:** leave a loose pile of needle thread on the pad with nothing moving. It should sit still instead of twitching. Check that tying still works. Compare with `?threadSelfContact=1`.
- [ ] 0.501: with a stereo calibration saved, refresh: both cameras should start with metric 3D on, without pressing the button. Without a saved calibration nothing should start by itself.
- [ ] 0.500: with the jaw sensor connected once, refresh the page with the board on: it should show "Looking for …" then connect within ~10 s. With the board off it should keep showing "Waiting for …" and connect when switched on.
- [ ] 0.499: do two free passes in a row: while taking the second bite, the thread in the first stitch should not move; it should only slide when the thread between the stitches is pulled tight.
- [ ] 0.498: on a generated wound, take a bite whose tip comes up in the open wound: the pass should finish (no stuck needle). Push the tip into the gap: a "Tip in the open wound" note should appear. Move the driver about after a pass: the thread at the entry should stay put. Entries at shallow angles should no longer be refused.
- [ ] 0.497: with stereo running and the profiler on, hold a spare printed copy of one ring marker in view for ~30 s: the automatic diagnosis should ask about a second copy of that marker; without the copy it should not appear.
- [ ] 0.496: the needle thread is longer (≈ 15 cm). Sweep the needle far from the stitch: no stretching until well out. In microsurgery, check the thread resting against the vessel for jitter (smoothing is now on there; `?threadStiff=0` to compare).
- [ ] Forceps marker 17: look for a second ArUco square with ID 17 in the cameras' view (spare printout, platform or calibration sheet, another instrument). Recordings 8:37 and 9:01 PM (12/18) show smaller "17" squares 3–19 marker widths from the forceps ring.
- [ ] 0.495: free pass, sweep the driver quickly 5–8 cm away from the stitch: the thread should slide through the tissue instead of stretching thin; tension warnings (sawing/drag) should still appear on fast pulls. Try `?threadLength=long` and say if the longer thread feels better.

- **0.494 View tools:** with Hide UI on, the "View tools" button (bottom right) still opens and closes the view
  buttons; with Show UI, the view buttons stay closed until you open them.

- **0.493 Fast pull:** after a pass, sweep the needle driver quickly away from the wound: the thread should go taut and
  slide through gradually, not jump through the stitch.

- **0.492 Calibration panel + jaw sensors:** the calibration panel scrolls as one page. Turn on
  chrome://flags/#enable-web-bluetooth-new-permissions-backend, relaunch Chrome, connect both jaw sensors once, then
  refresh: they should reconnect by themselves within a few seconds.

- **0.491 Scene in recordings:** make a Tracking Lab recording from the practice page while suturing, export it and
  send it; nothing to check by eye (it now includes the 3D scene and screenshots of the view).

- **0.490 Driver roll:** with the stereo workspace set, slowly roll the needle driver in your fingers and hold it still:
  the 3D driver should roll the same way and amount, without sudden spins. If its starting roll looks wrong, press
  Set neutral while holding it in the neutral pose (or "Set jaw orientation"). `?shaftRoll=panel` gives the old roll.

- **0.489 Recording timing:** record a short two-camera clip with some quick hand moves and send it; nothing to check
  by eye (it now stores each camera's capture time for analysis).

- **0.488 Stray marker:** with both cameras running, the stereo indicator should stay on a little more often
  when something marker-like (e.g. a pattern in the background) is in view of one camera.

- **0.487 Handling:** with the workspace set, instruments should move without sudden twitches; a needle pass should
  go all the way through by moving the driver along the curve; the needle should look pointed.

- **0.486 No flash:** push the needle into the skin and back out; the 3D view should not flash.

- **0.483 No flicker:** with stereo active, open the stereo/workspace panel and do the workspace steps; the page
  should not jump while the status text changes.

- **0.482 Workspace setup:** do steps 1–4. On the last capture the status says "Workspace set" and both 3D
  instruments jump beside the wound. Do steps 1–4 again with your hands elsewhere: it should apply again.

- **0.481 Set neutral → middle of work area:** with stereo on, hold each instrument comfortably over the pad and press
  Set neutral pose. The 3D instrument should jump beside the wound (forceps left, driver right) just above the skin,
  then follow your hand; lowering your hand ~1 cm should touch the skin.
- [ ] 0.480: after re-setting neutral in stereo, the forceps starts level; with a workspace set, moving well outside the pad is not pinned at the edge.
- [ ] 0.479: stereo, no workspace: ticking a rotation invert box changes the 3D-view forceps the same way as the panel preview.
- [ ] 0.478: with only the forceps in view, stereo workspace steps 1–5 complete.
- [ ] 0.477: in stereo without a workspace set, moving the forceps toward/away from the cameras moves it in depth in the 3D view.
- [ ] 0.476: in stereo with all invert boxes unticked and neutral re-set, forceps tilt/roll/turn follow the real instrument in the same direction.
- [ ] 0.475: with Hide UI on, the stereo status badge still shows in the 3D view.
- [ ] 0.474: 3D view opens with overlays hidden; the bottom-right dropdown → Show UI brings timer/metrics/View tools back, and the choice survives a reload.

- [ ] (0.473) Contrast boost is now on without the address setting. Tracking should match your 7:00 PM recording; `?markerContrast=off` to compare.

- [ ] (0.470) Stereo: cover one camera while moving. The status should stay on "Stereo fallback" (not flip to "waiting for valid markers"), and the instrument should follow without jumping. `?monoFit=single` for the old behaviour.

- [ ] (0.469) Launch the app with your hand case: nothing should flash; the scene appears once the hand is ready.

- [ ] (0.468) Add `?markerContrast=local` to the address. Stereo should drop to one camera less often, especially when an angled face points at a camera. Record 10 s with and without it if unsure.

- [ ] (0.467) Stereo: cover one camera and move slowly. The instrument should move smoothly, without flicking back and forth.

- [ ] (0.466) Stereo: cover one camera while moving. The instrument should keep moving with almost no pause at the moment of covering. If it now flickers between stereo and one camera while both are uncovered, say so (`?stereoFallback=classic` restores the old timing).

- [ ] (0.465) Stereo: move an instrument normally with both cameras uncovered. The status should rarely say "Stereo fallback" now; if it does, record it.

- [ ] (0.464) Stereo: cover camera 1, then uncover it while covering camera 2. The instrument should not jump back to an older position.

- [ ] (0.462) Stereo: cover one camera briefly while moving an instrument. It should keep following your hand without falling behind or jumping. Compare with `?stereoFallback=classic` if unsure.

- [ ] (0.461) Stereo calibration and other boxed sections: text no longer touches the box edge. Live view → Hide UI leaves only video + marker overlay; Show UI brings everything back, and the choice survives a reload.

- [ ] (0.460) Record a short stereo session with markers going in and out of view and send it: the recording now shows each decode's search region, age and ids found.

- [ ] `?lockThread=1`: Sandbox running stitch; pass the needle through the last loop before each bite. Does the lock draw through the loop?
- [ ] `?endToSide=1`: tack heel and toe, then fill the sides. Donor reaches the opening; clamps look right; no blue or floor visible in the side hole.
- [ ] `?buriedStitch=1`: start a bite from inside the wound wall; does it grade sensibly?
- [ ] `?environment=microsurgery&vesselMismatch=1`: the ends differ in size; does spacing feedback make sense?
- [ ] `?scene=pad&woundSurface=cut` (Question 3: make this the default?).
- [ ] `?woundShape=stellate`: tip stitch; close it and look for holes or flicker at the centre.
- [ ] `?dogEars=1&woundShape=curved`: cones at the ends flatten with stitches near each end.
- [ ] Real camera after the 2026-12-12 code splits: one camera, then Start 2 cameras; tracking should behave exactly as before.
- [ ] Build 0.459: stereo with both OV9281s — move as in your 5:10 PM recording and record again; markers in view should be picked up again within a fraction of a second. Compare with `?decodeRecovery=off` if unsure.
- [ ] Build 0.458: re-run Solve in the app on your OV9281 captures; it should accept and say which pair it left out.
- [ ] Build 0.457: Tracking ▾ → Tracking setup opens a tab in the calibration panel (no blurred overlay); does it fit how you work?
- [ ] Build 0.456: stereo calibration with both OV9281s — does the board outline appear much more often in Preview board check? Note the status line (square px, contrast, sharpness) if not.
- [ ] Build 0.454: Calibration → Axis mapping, scroll down and tick an invert box; the live preview stays pinned and keeps redrawing.

## 1. Jaw sensors (Bluetooth Hall boards)

Setup: Chrome or Edge on the Windows PC; both boards charged.

- [ ] **Firmware update.** Upload `firmware/hall-jaw/hall-jaw.ino` to both boards.
      Set `DEVICE_NAME` to `"SutureHero Jaw 2"` for the forceps board.
- [ ] **Connect both.** Instrument calibration → Jaws → Jaw sensors →
      Connect sensor 1 (SutureHero Jaw) and Connect sensor 2 (SutureHero Jaw 2).
- [ ] **Battery level.** Each sensor shows `battery NN%`. Compare it with the
      `battery_volts` line in the Arduino Serial Plotter: a full battery reads about
      4.1–4.2 V. If the percentage is nonsense, set `READ_BATTERY = false` in the
      firmware and tell an agent.
- [ ] **Guided calibration.** Calibrate (guided) on each: hold closed, then open
      and close fully 2–3 times. The note should read `Calibrated · closed … · open …`.
- [ ] **Live graph.** Opening and closing gives a clean, tall swing between the dashed
      closed and open lines.
- [ ] **Jaws follow.** The virtual needle driver and forceps open and close with the
      real ones, without visible lag or wobble.
- [ ] **Reconnect after reload.** Reload the page: both sensors reconnect by
      themselves (if they don't, Chrome may not support remembered Bluetooth devices
      on this PC; Connect still works).
- [ ] **Reconnect after dropout.** Switch one board off: "Stop reconnecting" shows.
      Switch it on: it reconnects within a few seconds.
- [ ] **Camera off.** Turn camera tracking off: the jaws still follow the sensors in
      Sandbox.
- [ ] **Third slot (optional).** "Add a third sensor" adds a scissors slot.

## 2. Knot tying (hands-on feel)

- [ ] **Default engine is Claude.** Practice setup → Knot engine shows Claude.
- [ ] **Knots lock normally.** A surgeon's knot and a square knot lock and seat, at your
      normal speed and when quick.
- [ ] **No new lag.** Since build 0.219, physics keeps real time at 30 fps (more work per
      second on a slow laptop). Tying should not feel slower or laggier than before.
- [ ] **Background engine (optional).** Knot engine → "Claude in a background thread
      (experimental)": tying should feel smoother on a slow laptop. Report whether knots
      behave as well as with the default.
- [ ] **Demo.** Press Demo: the instruments tie all three throws and the stitch is kept (since
      0.227 also on a slower laptop).

## 3. Results export (Sandbox)

- [ ] **Trainee name.** Session review → Sandbox session: enter a trainee name or ID.
- [ ] **Finish a stitch.** Tie a stitch in Sandbox and press Finish stitch.
- [ ] **Stitches CSV.** Export stitches CSV opens in Excel. Check the knot type, throws
      (e.g. `2+ 1-`), locked, security and seconds.
- [ ] **Progress CSV.** Save session to progress, then Export progress CSV: one row
      per saved session.
- [ ] **Guided course CSV.** Start the 3-stitch course, save a stitch, open Stitch plan:
      Export course stitches CSV gives one row per saved course stitch.

## 4. Cameras

- [ ] **Everyday camera unchanged.** Single-camera tracking works as before. The
      tracking page was reorganised internally (builds after 0.218) with no intended
      change.
- [ ] **Stereo setup unchanged.** If you use two cameras: importing or removing a
      stereo calibration, the workspace axes and "Start 2 cameras + metric 3D" behave as
      before.
- [ ] **Camera capture restructured (2026-11-27).** Both cameras' frame capture now runs through
      one shared module. Tracking should look and feel exactly as before with one camera and with
      two; Diagnostics → profile should still list Camera 1 / Camera 2 rows.
- [ ] **Stereo tip (if calibrated).** With two cameras and a calibrated tip, the instrument
      sits at its real tip and the saved jaw orientation still applies (code moved 2026-11-27).
- [ ] **Rotation unchanged (2026-11-27).** Rolling and tilting each instrument, and turning it
      so a different ring face shows, looks the same as before (the rotation code was moved).
- [ ] **Depth range.** Near / Far / Reset depth range and the working-depth field
      behave as before.
- [ ] **OV9281 (when they arrive).** Start one: Camera settings → Camera type switches
      to OV9281 by itself, at 1280×800 / 120 fps. Note the camera's name shown there if it
      doesn't contain "OV9281".

## 5. iPhone

- [ ] **8-face ring default.** On the iPhone, Marker tracker reads "8-face ring" after
      loading (even if a prism was chosen earlier on that phone).
- [ ] **Production start.** The page opens in Production mode with "Start back camera".

## 6. Production mode and titles

- [ ] **Production tab.** The Production tab is next to Simulator and Tracking Lab, and
      opens the clean full-screen view.
- [ ] **Microsurgery title.** In Microsurgery, the title above the scene reads e.g.
      "Nerve anastomosis · one stitch" (not "Sandbox").

## 7. Layout (build 0.224)

- [ ] **Header buttons.** Setup, Stitch plan, Review and ? Guide each open a panel to the
      right of the scene; ✕ or Esc closes it. Nothing is left under the scene but the
      instruction strip.
- [ ] **Tracking menu.** Tracking ▾ holds Tracking setup, Diagnostics and Start 2 cameras.
- [ ] **Laptop screen.** On your laptop the scene is still big enough to practise.

## 8. Graphics (build 0.226)

- [ ] **Steel instruments.** On Standard graphics the instruments look like polished steel, the
      skin colour is unchanged, and the frame rate is no worse than before.
- [ ] **Softer shadows (0.228).** Instrument shadows are lighter than before but still show where
      the instruments are. Say if you prefer the old darker ones.

## 8b. New look (build 0.229)

- [ ] **Readable everywhere.** Practice page, Tracking Lab, Production and the tracking page all
      use the dark theme; no white panels left, text readable, buttons clearly clickable.
- [ ] **Camera views.** Camera previews and overlays still look right on the dark panels.
- [ ] **HUD (0.230).** Timer counts up; Precision fills after a needle pass; Tension moves while
      tying; Progress fills a segment per kept stitch; the dashed line runs along the wound. Say
      whether the challenge targets (6 sutures, 10:00, ±1.0 mm) are the ones you want.
- [ ] **Skill Analysis (0.231).** Analysis → values update while you practise; the path chart
      follows the needle driver; check the definitions suit you (tooltips on each row).
- [ ] **Microsurgery HUD (0.232).** Alignment falls and Score rises as the vessel ends close.
      Confirm the display scale (2.5 mm per scene unit) or give the vessel size to use.

## 9. Older items still worth checking (optional)

Moved here from the handoff Status block on 2026-11-27; details are in
`docs/archive/AGENT_HANDOFF-to-2026-11-14.md`.

- [ ] **Stereo stabilisation (0.88).** Two cameras: hold the needle driver still; it should not
      jump. Then move it deliberately; response should stay usable.
- [ ] **Tracking Lab recording (0.83).** Record a real tracking failure, stop, replay and export it.
- [ ] **Camera-track frames (0.135).** With an OV9281, an exported profile shows `frameSource`
      "camera track" and capture rates above 30/s.

## Known limits (not bugs to report)

- The background-thread engines score below the default in synthetic trials
  (Claude in a background thread 22/24, default 24/24). They are experimental.
- Results are practice measures from the simulation: approximate, not a validated
  assessment.

- Build 0.235: on a phone, the practice scene is full width with the camera panel below it; scroll down for calibration and the instruction strip.
- Build 0.235: in Sandbox, make a straight pass and a deliberately slanted one; the straight one gets a green line across the wound, the slanted one amber, and the Targets list shows "Square to wound" with the worst angle.
- Build 0.235: in Sandbox, tie a stitch in the middle, then at about the quarter points; the summary's spacing line ends "Stitch order: middle first, then halving". Start at one end instead and it says from which stitch to change.
- Build 0.235: in Sandbox, make passes with one much wider bite; the summary's "Bite consistency" line names that pass as an outlier.
- Build 0.235: open Analysis, touch the forceps and needle-driver tips together (not while passing the needle): "Tip collisions" goes up by one per touch. Passing the needle between them should not count.
- Build 0.235: in Sandbox, press "Start 5-minute warm-up", make a few passes and let it run out; the line then reads "Warm-up done today · 1-day streak · last: N passes…". Stopping early does not log.
- Build 0.235: finish a 3-stitch session with the stitches far apart; the closure review ends "Gap scan: open at … to …". With close, even stitches it says "edges touching along the wound". Open stretches also show as red bars on the wound.
- Build 0.235: with the needle through the skin, regrasp it right at the tip, then behind the tip; Analysis "Regrasp on tip" shows 1/2.
- Build 0.235: make a pass with the needle driver between your view and the exit point; Analysis "Blind exits" counts it (1/1). A pass with a clear view does not.
- Build 0.235: in Sandbox make one shallow and one deep pass; the summary's "Bite depth" line names them (too shallow / too deep).
- Build 0.235: tie a stitch with a much wider bite on one side; the spacing/closure line reports a step-off for that stitch.
- Build 0.235: enter the skin once with the edge gently lifted and once without holding it; Analysis "Edge presented" shows 1/2.
- Build 0.235: after a Sandbox pass, the stitch line shows small ruler ticks every mm out from the wound centre, a longer one every 5 mm.
- Build 0.235: pick the needle up with the forceps, pass it to the driver, then drop it once on the table; Analysis "Needle handling" shows 1 drop and a load time.
- Build 0.235: in Sandbox, one deep narrow pass reads "flask" and one shallow wide pass reads "V-shaped" in the "Bite shape" line.
- Build 0.235: in Sandbox, make a wide deep pass across the wound, then a narrow shallow pass back at the same spot; the summary lists a vertical mattress with its checks. Two similar passes back and forth ~5 mm apart read as a horizontal mattress.
- Build 0.235: in Sandbox, three passes from the same side about 5 mm apart read as "running"; alternating bites that stay under the skin on each side read as "running subcuticular".
- Build 0.235: in Microsurgery, a green clamp sits on each vessel end; moving the "Acland clamp" slider to 60% brings the ends closer (Alignment readout drops) and to 140% spreads them.
- Build 0.235: in Microsurgery, set "Stay sutures" to 3 · 120°; three cyan marks appear on each vessel end, one at the top.
- Build 0.235: in Microsurgery, "Turn vessel 45°" turns the clamp and stay marks around the vessel; "Flip vessel" turns it half way round. The needle still works on the top of the vessel.
- Build 0.235: in Microsurgery, complete a stitch, press "Save stitch & turn": the knot stays on the vessel and turns with it, a fresh stitch starts on top, and the HUD reads 1/8. Repeat and use "Flip vessel" for the back wall.
- Build 0.235: in Microsurgery, plan a very deep vessel bite; while passing it the instruction line starts with "Back wall caught".
- Build 0.235: tie a first throw but leave it loose above the skin, then make the second throw; the instruction line starts with "Air knot". A normally seated knot shows no warning.
- Build 0.235: tie two Sandbox stitches with the knot pulled to the left each time; the spacing line ends "Knots: 2/2 off the incision · all on the left". Leave one over the wound line and it is counted.
- Build 0.235: while free tying, pull a strand gently taut: it glows green; pull hard: it turns red.
- Build 0.235: in Microsurgery (artery), the HUD progress reads x/16; after saving stitches the instruction line says "Stitches n/16 … evenly spaced" unless you turned the vessel unevenly between them.
- Build 0.235: Setup → "Landmark exercise": a red line crosses the wound at the centre; put the first stitch on it and the instruction line says "aligned ✓".
- Build 0.235: Setup → Body site → Scalp: the pad shows stubble and the dermis is thicker; Face: pinker, finer pores, freckles, edges closer. Move the Tension slider up and the wound gap widens.
- Build 0.235: in Sandbox, make two passes without tying and let the thread rest: after a few seconds the earlier loop sags and the line says "slack at loop 1"; pull the thread taut and it tightens.
- Build 0.235: Setup → Size 6-0, tie and pull hard: the strand snaps with "Suture snapped (6-0)"; with 3-0 the same pull does not snap. The instruction line shows "Pull: peak N% of … breaking point".
- Build 0.235: tie three stitches on a high-tension body site (Back, or Tension slider up): the glows around the stitches turn amber/red; on Face they stay green.
- Build 0.235: Microsurgery → Nerve: the instruction line says the fascicles are N° out of line; use "Turn nerve end ±10°" until it says aligned. No clamp on the nerve.
- Build 0.235: Microsurgery → Vein: the vessel sags flat until you hold the edge with the forceps; Diseased artery: yellow plaque inside, coaching line about inside-out bites.
- Build 0.235: Setup → "Unequal edges exercise": cyan dots on the left edge, amber dots spaced wider on the right; bite from dot to dot and the line reports each gap's step ratio near 1.25×.
- Build 0.235: with camera tracking, hold the needle driver still: Analysis "Tremor" stays low (green); shake it slightly and it rises.
- Build 0.235: with sound on, a needle pass clicks, keeping a stitch chimes, and over-pulling a strand gives a low tug; "Sound off" silences them.
- Build 0.235: cut a tail with the scissors about 5 mm from the knot: the message ends "tail 5 mm ✓"; cut far out and it says to trim.
- Build 0.235: press "Plan stitches", click three spots on the wound (purple rings), "Done planning", then stitch: the line reports hits within 1 mm and spots not used.
- Build 0.235: in a fresh browser (or after clearing site data) a "Welcome · Step 1 of 4" card appears over the scene; its buttons open Camera, Calibrate, the guided exercise and Analysis; Skip hides it for good.
- Build 0.235: make a mistake (for example tear a pass or bump the instrument tips), then press Replay: a bar under the scene shows a red tick at that moment as the cursor passes it.
- Build 0.235: Microsurgery → "Dilate ends" four times: "Dilated 120% ✓"; keep pressing past 135%: "Intima torn".
- [ ] Build 0.236: microsurgery — save several vessel stitches; the "Bites:" readout (≈2× wall, equal sides) should match your judgement.
- [ ] Build 0.237: microsurgery — close the forceps within the vessel wall (should flag a full-wall pinch), then on the adventitia / inside the lumen (should read good).
- [ ] Build 0.238: microsurgery — press Flip vessel mid-bite (should refuse with a warning) and after Save stitch & turn (should turn).
- [ ] Build 0.239: Sandbox — yank the thread through a pass: Skill Analysis "Sawing pulls" should rise; gentle pulls should not.
- [ ] Build 0.240: close a wound but leave one end unstitched — the closure review's "Wound ends" should name that end as open.
- [ ] Build 0.241: Sandbox — after 8+ passes the needle reads dull and tears out a little sooner; Fresh needle clears it.
- [ ] Build 0.242: Sandbox — one shallow and one deep pass: the summary's dead space note should name only the shallow pass.
- [ ] Build 0.243: Sandbox with camera — a smooth wrist rotation keeps Skill Analysis "Rotate, not push" high; pushing straight through lowers it.
- [ ] Build 0.244: Sandbox on the Back preset — evenly spaced stitches should show middle gaps as too wide in the density note.
- [ ] Build 0.245: tie a skin knot, pulling one throw along the wound and one straight across — only the first should be flagged.
- [ ] Build 0.246: instrument tie — a wrap close to the wound reads fine, one far away is flagged, and a wrap that slides off the driver before grasping the short tail is flagged as slipped.
- [ ] Build 0.247: Sandbox — undo and redo a bite in the same spot 3–4 times, then pull hard: the note shows nearby holes and the thread cuts through sooner.
- [ ] Build 0.248: Sandbox — a very flat needle entry should skid (title says so); a steeper entry should bite normally.
- [ ] Build 0.249: Back preset — a knot with a single first throw is flagged as slipping; a surgeon's start is secure.
- [ ] Build 0.250: Sandbox — a bite much wider on one side is named in the summary's edge shear note.
- [ ] Build 0.251: choose Silk · braided black — the thread should feel draggier and knots grip more than Prolene.
- [ ] Build 0.252: Sandbox — miss a target (e.g. tear a pass): the target list ends with a matching "Next drill" suggestion.
- [ ] Build 0.253: press Daily challenge — today's site loads; tying the goal number of stitches shows your time and best today.
- [ ] Build 0.254: Sandbox — after a few passes the OSATS-style line appears; compare its scores with your own rating.
- [ ] Build 0.255: Exam (10 min) — only the timer shows while stitching; Finish exam shows the OSATS-style result.
- [ ] Build 0.256: microsurgery — choose Supermicro · 0.6 mm lymphatic; the vessel is tiny and the guided stitch still completes.
- [ ] Build 0.257: Complications on — after the third Sandbox pass a blood pool grows at its exit; 3 s of closed-forceps pressure on it stops it.
- [ ] Build 0.258: Hall-sensor forceps — gentle edge hold keeps Skill Analysis "Tissue crush" low; squeezing fully shut raises it (tune CRUSH_OPENNESS if needed).
- [ ] Build 0.259: Face / Back presets — the Sandbox bite target changes (2.5–5 mm on Face, 5.5–11 mm on Back); are these ranges right?
- [ ] Build 0.260: press Record 15 s clip while stitching — a WebM downloads and plays back the view.
- [ ] Build 0.261: View button — Loupe ×2.5 and Microscope ×4 zoom in; the microscope shows a round eyepiece; tracking still feels right when zoomed.
- [ ] Build 0.262: tissue looks moist on the cut faces; frame rate is unchanged on your machine.
- [ ] Build 0.263: tie a knot with one granny throw — 3 throws read "may slip", adding a 4th makes it secure.
- [ ] Build 0.264: Sandbox running stitch — after a bite, pass the needle down through the loop at the last exit before the next bite; the line reports locked stitches.
- [ ] Build 0.266: Sandbox running line — leave the last loop long and tie: the tie-off line reports loop length, cinching and line slack.
- [ ] Build 0.267: record a clip — the title, timer and instructions appear along the bottom of the video.
- [ ] Build 0.268: Complications on — hold the needle bent hard (short of tearing) for 2 s: it breaks and asks for Reset needle; normal passes do not break it.
- [ ] Build 0.269: Sandbox — back a bite out and redo it: the first-pass rate drops below 100%.
- [ ] Build 0.270: Fragile skin preset — bites tear and pulls cut through much more easily than on Forearm.
- [ ] Build 0.271: tie a skin knot — the timer runs, and when the knot locks and seats it shows the time, square/flat and best.
- [ ] Build 0.272: Save session to progress — a snapshot with date and targets appears in the Sandbox gallery.
- [ ] Build 0.273: microsurgery — brush the needle tip against the vessel without biting: the stray touch count rises; normal bites do not count.
- [ ] Build 0.274: rest an instrument tip on the table beside the pad — Skill Analysis "Sterile field" counts it.
- [ ] Build 0.276: while snugging a throw, pull one end hard and leave the other slack — the slip-knot warning appears.
- [ ] Build 0.277: press Case scenario — a patient story with a matching body site and goal appears; does the wording read right?
- [ ] Build 0.278: Guide & controls — the curriculum lists the drills; links open them and done marks stick after reload. Is the order right?
- [ ] Build 0.279: with the Hall-sensor forceps, squeeze fully shut on the thread while tying — the crimp warning appears; a light grip does not.
- [ ] Build 0.280: tie an over-tight stitch (red glow) and wait a minute or two — the glow eases toward amber.
- [ ] Build 0.281: several Sandbox bites rolling the driver one way — the thread twist count rises; letting the needle hang lets it out.
- [ ] Build 0.282: Thin-edge exercise — the left half sits lower; a bite deeper on the left reads "edges should sit level", an even bite predicts a step-off.
- [ ] Build 0.283: Corner stitch exercise — a half-buried horizontal mattress from the left through the flap tip reads good; a simple stitch through the flap is flagged.
- [ ] Build 0.284: Purse-string exercise — bites in and out along the purple ring, going round, report coverage; at 300°+ it says ready to cinch.
- [ ] Build 0.287: run the Demo once, then press Ghost — see-through instruments replay its motion while you practise.
- [ ] Build 0.288: Left-handed view — the scene is mirrored and labels read left driver / right forceps; does it feel right with a left-handed setup?
- [ ] Build 0.289: microsurgery — drag Stay tension down: the vessel flattens and the slack warning appears; at full it is round.
- [ ] Build 0.294: microsurgery — after saving stitches, Patency test reports leaks where stitches are missing, and no flow if a stitch caught the back wall.
- [ ] Build 0.296: tie a Sandbox stitch, press Cut out last stitch — the knot disappears and the edges reopen there.
- [ ] Build 0.300: start camera tracking with one marker hidden — the setup check names it; with two cameras, a marker seen by one camera is named too.
- [ ] Build 0.305: the instruction line is shorter; details appear under More feedback in Session & stitch review. Any note you want back on the line?
- [ ] 2026-11-28 refactor: Tracking Lab — start and stop the second USB camera (and "Start 2 cameras"); it should behave as before.
- [ ] Build 0.307: free tying on a slower laptop (or with many tabs open) — the thread keeps up with the instruments and a double wrap reads as a surgeon's throw.
- [ ] 2026-11-30: drills — `?environment=skin&exercise=targeting` (pass through the cyan rings) and `?environment=skin&exercise=knots` (tie three knots); grades, streak and stars feel fair?
- [ ] Build 0.308: Modes button (workspace header) — cards open the right mode; set a profile name and see drill bests follow it.
- [ ] 2026-11-30: Tracking Lab with `?cornerRefine=edges` — hold the forceps ring at a measured 20 / 30 / 40 cm from the camera; does the reported distance match better than without it?
- [ ] 2026-11-30: stereo with both OV9281s — the stereo status shows "Camera 2 delay ≈ N ms" after moving an instrument; is the number steady (within ~10 ms)? Then add `?stereoDelay=auto` and compare how jumpy stereo is while moving.

- [ ] Build 0.318: reopen the welcome tour (? Guide → Show welcome tour), start the camera, then set neutral poses; the tour should move to step 2, then step 3, by itself.
- [ ] Build 0.324: Sandbox summary scorecard: after a few passes, do the five areas, tiers and worst findings read clearly (colours legible)?
- [ ] Build 0.339: tick Study mode next to the trainee name, export a Sandbox session and a course; the files should show the P-code, not the name.
- [ ] Build 0.345: microsurgery, Dilate left a few times only; the note should report each end, and the lumen at the join should stay narrow until the right end is dilated too.
- [ ] Build 0.350: Sandbox, practise ~15 s, press Clip of replay; the downloaded video should show the slow-motion replay with the title, timer and instructions.
- [ ] Build 0.358: Sandbox, after a pass let the thread hook over the forceps shaft and pull; the scorecard's Tissue handling should count "Thread caught on an instrument". Normal passes should not count it.
- [ ] Build 0.349: after a few normal passes (pulling the thread through as usual), does the scorecard count "Thread dragged across the field"? It should only count when the taut thread lies on the skin well away (>1 cm) from the wound. If normal pulls count, the rule is too strict.
- [ ] Build 0.360: open with `?threadTangle=1`; normal passes should not count "Thread tangled on itself"; looping the thread over itself and pulling should. If normal passes count, tell Claude before turning it on by default.
- [ ] Build 0.361: open with `?slipKnot=1`; tie a square knot pulling one strand hard and the other slack: the instruction line should say it slipped into a half hitch; an opposing throw should lock it again.
- [ ] Build 0.363: with the camera on, open with `?movingWound=1`; the wound should drift slowly on screen while the instruments stay with your hands; you should have to follow it to place stitches.
- [ ] Build 0.365: open with `?site=hand&siteCurvature=1`; the pad should curve away from the wound; do bites near the wound still feel natural and grade depth sensibly?
- [ ] Build 0.366: open with `?knotSlide=1`; tie and finish a Sandbox stitch, then close the forceps on the knot and move sideways: the stitch should turn so the knot and tails come off the incision (up to ~22°) and stay there; the buried part should not visibly poke out.
- [ ] Build 0.368: open with `?caseBuilder=1`; Setup → Case: pick sites and wounds; the pad should show the base layer (muscle red, tendon white, bone ivory) and a deep bite should warn about it.
- [ ] Build 0.369: with `?caseBuilder=1`, each body site shows a 3D body part around the pad; the cut ends show skin, fat, muscle and bone. Does it look right, and are the sizes sensible?
- [ ] Build 0.370: with `?caseBuilder=1`, Setup → Case → Length short/long: the orange wound-end marks and the course stitch positions should follow.
- [ ] Build 0.371: `?caseBuilder=1&siteCurvature=1`, hand site: muscle and bone under the pad curve with the skin.
- [ ] Build 0.372: `?knotSlide=1`, guided course: after Next stitch, grab a finished knot with closed forceps and slide it sideways; restart the course and check nothing odd remains.
- [ ] Build 0.373: `?caseBuilder=1&wound=dogear`: cones at both ends; add stitches near one end until its cone disappears. Does the amount of work feel right?
- [ ] Build 0.374: `?sutureMemory=1` with Prolene vs silk (`&suture=silk`): Prolene's resting thread should curl loosely, silk lie limp; the curl should ease after a few passes.
- [ ] Build 0.375: open with `?feedback=1`, try each feature, rate it, then Export feedback file and send it.
- [ ] Build 0.377: `?caseBuilder=1`, each site: does the wound look like an incision in that body part?
- [ ] Build 0.387: Case builder with the real body model — try Hand, Scalp, Face, Back; check the strip sits flush and note any dark seams beside it.
- [ ] Build 0.392: add `&instruments=realistic`: do the needle driver and forceps look like a Mayo-Hegar and an Adson? Do grasping and jaw opening still line up with what you see?

- **0.454** Calibration → Axis mapping: scroll down and tick an invert box; the live preview stays pinned at the top of the panel and keeps redrawing.
