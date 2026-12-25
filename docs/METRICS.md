# SutureHero metric definitions

Generated from the scoring modules by `node scripts/metric-definitions.mjs`; do not edit by hand
(`src/docs/metricDefinitions.test.ts` fails when this file is out of date).

**Validation status:** every threshold and score below is an illustrative teaching value set in the
simulator, not a validated benchmark, unless a line says otherwise. Distances are approximate
millimetres in the simulator (27 mm per scene unit for skin; ~2.5 mm per unit under the microscope).
Never treat these numbers as clinical assessments.

98 metrics.

## airKnot

Source: `src/gameplay/airKnot.ts`

Air knot detection (roadmap, 2026-11-27): a first throw that is not snugged down onto the tissue before the next throw leaves a loose loop under the knot. Watches the active knot engine through the shared `KnotEngine` interface (throw count and seated throws), so every engine is covered. Sliding knots are excluded: their first throws are meant to slide down later.

## assistedMode

Source: `src/gameplay/assistedMode.ts`

Assisted mode (Lance, 2026-12-24, after "It is literally impossible"): exact physics driven by noisy camera tracking made picking up the needle, completing a pass and tying feel impossible. Assisted mode keeps the trainee in charge of what teaches suturing (where the bite goes, its angle and depth, knot type) and lets the simulator carry what tracking noise makes unfair: - the instruments leave the loose thread alone until it runs through the tissue (suture/threadContactGate.ts); - once the tip is in, forward hand movement carries the needle along its curve with extra gain (tissue/FreeNeedlePass.ts `assist`), so the arc need not be traced exactly. On by default in the browser; `?assist=0` is the realistic mode (full physics, the old behaviour). Unit tests run without a page location, so they keep the realistic behaviour unless they opt in.

## assistedTie

Source: `src/gameplay/assistedTie.ts`

Assisted instrument tie (assisted mode, gameplay/assistedMode.ts; Lance 2026-12-24: "Here's my attempt at tying. It is literally impossible"). Thread physics driven by camera tracking was too fragile, so assisted tying recognises the three movements of an instrument tie from the tracked instrument tips and jaws, and forms each throw itself: 1. wrap: the forceps tip (carrying the long strand) sweeps around the driver tip. The swept angle in the horizontal plane counts the wraps (WRAP_DEGREES each, at most 2); its sign is the throw direction. 2. grasp: after at least one wrap, the driver closes within GRASP_MM of the short tail. 3. pull: with both jaws closed the tips separate across the wound by PULL_MM: the throw is seated. The throws keep what the trainee actually did (wraps and direction), so knot assessment (square or granny, surgeon's start) stays meaningful. Approximate: it recognises gestures, it does not simulate the thread. Distances in mm are converted with SCENE_MM_PER_UNIT.

Tuning values (illustrative):

- `SCENE_MM_PER_UNIT` = 27
- `WRAP_DEGREES` = 300
- `MAX_WRAPS` = 2
- `GRASP_MM` = 15
- `PULL_MM` = 30
- `CLOSED_JAW` = 0.2
- `SEATED_PAUSE_S` = 0.6
- `DRIVER_STILL_MM_S` = 80

## assistedTieSession

Source: `src/gameplay/assistedTieSession.ts`

Glue between the practice session and the assisted tie (gameplay/assistedTie.ts): instrument tips and jaws in, wound closure out. Approximate: the closure steps stand in for the thread tension that the physics knot would produce.

Tuning values (illustrative):

- `FIRST_THROW_CLOSURE` = 0.8
- `LOCKED_CLOSURE` = 1
- `LOCKING_THROWS` = 2

## backWallCatch

Source: `src/gameplay/backWallCatch.ts`

Back-wall catch alert (roadmap, 2026-11-27): during an anastomosis, a vessel bite whose needle arc dips through the lumen to the opposite (back) wall would sew the vessel shut. The guided pass is a circle of `radius` about `centreY`; the back wall's inner surface is at vessel centre − inner radius. Scene units; approximate.

## biteConsistency

Source: `src/gameplay/biteConsistency.ts`

Bite consistency (roadmap, 2026-11-27): each bite's distance from the wound edge (entry and exit of every completed pass) compared with the median bite; bites further than the tolerance are outliers. Millimetres from the 3D scene; approximate practice feedback.

Tuning values (illustrative):

- `BITE_OUTLIER_MM` = 1.5

## biteDepth

Source: `src/gameplay/biteDepth.ts`

Bite depth gauge (roadmap, 2026-11-27): each completed pass's deepest layer and depth below the skin. A skin stitch should hold dermis: staying in the epidermis is too shallow, reaching the subcutaneous fat is too deep. Approximate millimetres from the practice scene.

## biteHand

Source: `src/gameplay/biteHand.ts`

Forehand and backhand bites (roadmap, 2026-11-28). For a right-handed needle driver, a bite crossing the wound right to left (entry on the right, +x) is forehand; left to right is backhand (Lance, 2026-11-28). Passes that do not cross the wound are not counted.

## biteShape

Source: `src/gameplay/biteShape.ts`

Bite shape (roadmap "Bite shape view", 2026-11-27): a needle pass follows the needle's circular curve. If the bite goes deeper than half its width at the surface, the arc is wider below the skin than at it (flask-shaped), which pushes the edges up and everts them; about equal is a straight-walled bite; shallower is V-shaped, which tends to invert the edges. Approximate, from the pass's depth and surface entry–exit distance.

## bleeder

Source: `src/gameplay/bleeder.ts`

Complication event: a bleeder (roadmap: "Complication events mid-closure"). After a set number of passes one puncture starts to bleed; the pool grows until the trainee holds the closed forceps on it long enough to stop it with pressure. Practice model; rates are illustrative.

Tuning values (illustrative):

- `BLEED_AFTER_PASSES` = 3
- `POOL_GROWTH` = 0.02
- `MAX_POOL` = 0.18
- `PRESSURE_REACH` = 0.12
- `PRESSURE_SECONDS` = 3

## buriedDermal

Source: `src/gameplay/buriedDermal.ts`

Buried dermal stitch (roadmap "Buried knot check" / "Multi-layer closure", first version 2026-12-07, behind `?buriedStitch=1`). The needle bites from inside the open wound: on one side deep to superficial, then on the other side superficial to deep, so the knot ends up at the bottom of the wound. Graded from two consecutive wall bites (tissue/FreeNeedlePass.ts `entryWall`/`exitWall`): opposite sides, the right direction on each side, and the shallow ends kept in the dermis (not through the skin). Scene units in, millimetres out; approximate practice feedback, not validated.

## buriedTip

Source: `src/gameplay/buriedTip.ts`

Needle tips that don't come out (roadmap). A curved needle only travels its own arc: on a bite too wide or too deep for it, the eye reaches the entry before the tip has come out of the skin, and the tip stays buried. Warns when the eye is within BURIED_MARGIN radians of the entry and the pass has no exit yet.

Tuning values (illustrative):

- `BURIED_MARGIN` = 0.25

## cornerStitch

Source: `src/gameplay/cornerStitch.ts`

Corner stitch (roadmap). A V-shaped flap on the right side has its tip at the wound edge; the half-buried horizontal mattress enters and exits the skin on the far (left) side only and passes through the flap tip within the dermis, so the tip sits flush without being strangled. Approximate: graded from the needle's path; the flap is marked on the pad, not cut.

Tuning values (illustrative):

- `FLAP_TIP` = { x: 0.06, z: 0 }
- `FLAP_LENGTH` = 0.9
- `FLAP_HALF_WIDTH` = 0.45
- `TIP_REACH` = 0.06

## crushScore

Source: `src/gameplay/crushScore.ts`

Tissue handling score (roadmap): forceps crush damage. Holding the skin edge is fine; squeezing the jaws almost fully shut on it crushes the tissue. Time held below the crush openness counts. Uses the forceps openness (from the Bluetooth Hall-sensor jaws when connected); approximate.

Tuning values (illustrative):

- `CRUSH_OPENNESS` = 0.05

## cutThrough

Source: `src/gameplay/cutThrough.ts`

Thread tension (geometric, 1 = just straight) above which a held pull cuts through standard skin.

Tuning values (illustrative):

- `STANDARD_CUT_TENSION` = 1.35

## deadSpace

Source: `src/gameplay/deadSpace.ts`

Dead space check (roadmap: "Dead space check"). The practice wound runs through the full dermis; a bite whose deepest point stays well above the dermis floor leaves the deep wound unclosed under it, where fluid can collect. Approximate, from the pass's deepest point in the practice scene.

Tuning values (illustrative):

- `DEAD_SPACE_SHARE` = 0.35

## dogEar

Source: `src/gameplay/dogEar.ts`

Dog-ears at the wound ends (Lance, 2026-12-05; `?dogEars=1`). Excess skin that bunches at an end of a closure into a standing cone. Estimated per end (scene units of "excess"), from: - a short ellipse: below the usual 3:1, the edges are too long for the wound (`?wound=dogear` is a 2:1 ellipse for practice); - the last gap before the end being much longer than the average stitch spacing; - uneven steps between the two edges, summed toward that end. Each stitch within END_ZONE of the end takes up TAKEUP_PER_STITCH, so the trainer is "sew it flat": add stitches near the end, closer together, until the cone is gone. Illustrative model, not validated; shown as a note and a cone, and scored under Closure result (Lance 2026-12-05): good when every end is flat, fair up to FAIR_DOG_EAR_EXCESS, poor beyond (graded on the worst end). Any wound (dogEarSites, build 0.452): the straight wound has its two ends; a generated wound is measured per limb along its own cut in the wound chart, with only the outer tip of each stellate limb counted (the centre is a tip to close, not a free end). A limb is scored only once it has a stitch; until every limb has one, no grade.

Tuning values (illustrative):

- `DOG_EAR_TRAINER_RATIO` = 2
- `FLAT_ELLIPSE_RATIO` = 3
- `SHORT_ELLIPSE_EXCESS` = 0.08
- `END_GAP_SHARE` = 0.25
- `END_ZONE` = 0.4
- `TAKEUP_PER_STITCH` = 0.05
- `FAIR_DOG_EAR_EXCESS` = 0.06
- `FLAT_EXCESS` = 0.02

## driverGrip

Source: `src/gameplay/driverGrip.ts`

Driver grip force (roadmap). From the needle driver's sensed jaw opening while it holds the needle in tissue: too open and the needle can spin mid-bite; squeezed fully shut on a fine (microsurgery) needle, it can bend. Only with a jaw sensor; openings are not forces.

Tuning values (illustrative):

- `LOOSE_OPENNESS` = 0.3

## edgePresentation

Source: `src/gameplay/edgePresentation.ts`

Edge presentation (roadmap, 2026-11-27): how the forceps presented the skin edge at the moment each needle pass entered the skin. Uses the eversion model's own "ready" test (src/tissue/EdgeEversion.ts: held, lifted 0.09–0.3, gentle traction). Approximate.

## edgeShear

Source: `src/gameplay/edgeShear.ts`

Edges that slide sideways (roadmap). A bite wider on one side pulls the wound line toward that side when tied, so the edges shear along the wound. Estimated per pass as half the difference between its entry and exit distances from the edge (mm); approximate, not a tissue simulation.

Tuning values (illustrative):

- `MAX_SHIFT_MM` = 0.75

## edgeThickness

Source: `src/gameplay/edgeThickness.ts`

Edges of different thickness (roadmap). In this exercise the left wound edge is thinner: its skin surface sits THIN_SIDE_DROP lower than the right. Taking the bite deeper on the thin side by about the same amount lifts it level when tied; the predicted step-off is the drop minus that extra depth. Approximate: bite depth per side from the needle's path, no tissue simulation of the lift.

Tuning values (illustrative):

- `THIN_SIDE_DROP` = 0.04

## endStitchDepth

Source: `src/gameplay/endStitchDepth.ts`

End-stitch depth (roadmap: "Closing the wound ends", 2026-12-01): the completed pass nearest each wound apex should be placed near the apex and reach the deep dermis, or the end of the wound stays open underneath. Uses the dead-space rule (deadSpace.ts). Approximate, practice scene.

Tuning values (illustrative):

- `END_STITCH_REACH` = 0.25

## endToSideStitches

Source: `src/gameplay/endToSideStitches.ts`

End-to-side stitch order and spacing (roadmap, step 2 2026-12-07, with `?endToSide=1`, tissue/endToSide.ts). Each saved stitch is placed on the arteriotomy edge by its angle around the opening (0 at the toe, π at the heel, upper side between). Graded on: the first two stitches tacking the heel and toe, and how evenly the rest fill the upper and lower sides (largest gap over the even gap). Angles in radians; approximate teaching feedback, not validated.

Tuning values (illustrative):

- `CORNER_REACH` = 0.35
- `EVEN_GAP_RATIO` = 1.5

## endurance

Source: `src/gameplay/endurance.ts`

Endurance mode (roadmap, 2026-11-28): a long run of stitches, showing how precision drifts from the first passes to the last (entry/exit symmetry, mm), and tip tremor (mm RMS, approximate) and time per pass (2026-12-01).

Tuning values (illustrative):

- `ENDURANCE_GOAL` = 20
- `TREMOR_STEADY_MM` = 0.02
- `SPEED_STEADY_SHARE` = 0.15

## examMode

Source: `src/gameplay/examMode.ts`

Exam mode (roadmap: "Exam mode scored like OSATS"). A timed Sandbox run with no hints: the coaching text and guide overlays are hidden, and only the clock is shown until the time is up or the trainee finishes; then the OSATS-style rubric is the result.

## findingRegistry

Source: `src/gameplay/findingRegistry.ts`

Scorecard findings from checks that live in main.ts (2026-12-01): each check registers a function that returns its current finding (or null), and the Sandbox scorecard collects them. Keeps the metric state where it is instead of threading it through the panel's source interface.

## firstPassRate

Source: `src/gameplay/firstPassRate.ts`

First-pass rate (roadmap). Share of bites placed without being backed out, cancelled or undone and re-bitten. Counts from the Sandbox free passes.

## flipCheck

Source: `src/gameplay/flipCheck.ts`

Checks before turning or flipping the microsurgery vessel (roadmap: "Flip the vessel"). Turning the clamp while the needle or thread is still through the wall, or while the forceps hold the wall, would tear the stitch in a real anastomosis. Saved (tied) stitches turn with the vessel, and both ends turn together, so a turn itself adds no twist.

Tuning values (illustrative):

- `FLIP_WARNING_SECONDS` = 4

## freeVesselBite

Source: `src/gameplay/freeVesselBite.ts`

Free vessel bite grading, stage 2 of free vessel passes (2026-12-21, build 0.549; `?freeVesselPass=1`). The guided vessel pass is a circle in the vessel's cross-section, so vesselLayers.ts and backWallCatch.ts grade it from its centre height and radius. A free pass can be tilted or taken off the vessel's top line, so this takes the deepest point of the actual needle path and measures its distance from the vessel axis: inside the inner radius it went through the full near wall; between the radii it stopped in a wall layer (same shares and notes as vesselLayers.ts); below the back wall's inner surface it caught the back wall (as backWallCatch.ts). Scene units; approximate, illustrative.

## gameScore

Source: `src/gameplay/drills/gameScore.ts`

Game layer shared by the skill drills (2026-11-30, roadmap work order step 2): per-action grades, streak and multiplier, a performance meter, a score and stars. Accuracy always outweighs speed: the time bonus is small and capped, so a fast sloppy run cannot beat a careful one. All thresholds are illustrative teaching values, not validated benchmarks.

Tuning values (illustrative):

- `POINTS` = { perfect: 100, good: 50, off: 0 }
- `STREAK_PER_MULTIPLIER` = 3
- `MAX_MULTIPLIER` = 4
- `METER_STEP` = { perfect: 0.1, good: 0.04, off: -0.2 }
- `METER_START` = 0.5
- `MAX_TIME_BONUS_SHARE` = 0.1

## gapScan

Source: `src/gameplay/gapScan.ts`

Gap scan for skin (roadmap, 2026-11-27): after a closure, sweep the wound and find stretches where the edges are not touching, using the same retained-stitch field as the closure review (src/tissue/StitchField.ts). Scene units along z; approximate practice model.

Tuning values (illustrative):

- `OPEN_GAP` = 0.045

## healingOutlook

Source: `src/gameplay/healingOutlook.ts`

Healing outlook (roadmap: "Healing time-lapse", first step). An illustrative description of the likely scar from what the closure review already measures: edges meeting, eversion, level edges, overlap or gaps, and even spacing. Teaching feedback only; not a clinical prediction.

## KnotLoadTest

Source: `src/gameplay/KnotLoadTest.ts`

Dimensionless stretch/load proxy for a guided single-tail pull, not calibrated force.

## knotPlacement

Source: `src/gameplay/knotPlacement.ts`

Knot placement check (roadmap, 2026-11-27): skin knots should sit off the incision (not over the wound line at x = 0) and on the same side every time. The knot is approximated as the midpoint of the closest approach between the long and short strands (where they cross in the knot). Approximate, from the thread simulation.

Tuning values (illustrative):

- `OFF_INCISION_MM` = 1.5

## KnotReleaseCheck

Source: `src/gameplay/KnotReleaseCheck.ts`

Observes the guided model after release; not a knot-security or strength test.

## knotSpeedRound

Source: `src/gameplay/drills/knotSpeedRound.ts`

Knot speed round (2026-11-30, work order step 2): tie KNOTS_PER_ROUND knots; each is graded on quality first (secure, square, lying flat), and time only adds the game layer's small capped bonus. Quality checks come from the existing knot review; par times are illustrative teaching values.

Tuning values (illustrative):

- `KNOTS_PER_ROUND` = 3
- `PAR_SECONDS_PER_KNOT` = 40

## knotTimer

Source: `src/gameplay/knotTimer.ts`

Instrument tie speed drill (roadmap). Times each knot from the start of tying until it is locked and seated, and keeps the best time per browser. Square and flat come from the knot review.

## landmark

Source: `src/gameplay/landmark.ts`

Landmark alignment exercise (roadmap; Lance 2026-11-28: a separate exercise, landmark at the centre). A line such as the vermilion border crosses the wound at z = 0; the first stitch must line it up. Graded on millimetres off the line. Approximate practice measure.

Tuning values (illustrative):

- `LANDMARK_Z` = 0
- `LANDMARK_TOLERANCE_MM` = 1

## limbStitches

Source: `src/gameplay/limbStitches.ts`

Stitches along a generated complex wound (tissue/woundLayout.ts; Lance 2026-12-06): which limb each stitch closes, the gap to the next stitch on that limb, how square it sits across the cut, and how far it shifts the two edges along the cut (an interlocking tear only fits back when the stitch does not shift it). Limbs with no stitch are listed. Millimetres on the skin from the 3D scene; approximate practice feedback, not validated against expert grading.

Tuning values (illustrative):

- `LIMB_SLANT_LIMIT_DEG` = 20
- `EDGE_SHIFT_LIMIT_MM` = 1.5
- `LIMB_GAP_LIMIT_MM` = 10

## lumenNarrowing

Source: `src/gameplay/lumenNarrowing.ts`

Lumen narrowing score (roadmap, 2026-11-28): after the last vessel stitch, an estimate of how much the join narrows the lumen against the original vessel. A practice estimate from the sim's own inputs (weights below are not measured): too little dilation, extra stitches beyond the suggested count, and stitches that inverted the edge all narrow the join.

Tuning values (illustrative):

- `BASE_NARROWING` = 5
- `PER_DILATION_SHORTFALL` = 60
- `PER_EXTRA_STITCH` = 3
- `PER_INVERTED_STITCH` = 8
- `NARROWING_OK` = 20

## motionMetrics

Source: `src/gameplay/motionMetrics.ts`

Motion metrics from measured stereo tips (2026-11-14), the standard motion-analysis measures of surgical-skills research: time, path length, speed, idle time, number of movements, and how much the two hands move at once. Computed from the calibrated tip positions in real millimetres (src/input/stereoTipCalibration.ts). Approximate and not validated for this setup: for comparing attempts, not for assessment.

Tuning values (illustrative):

- `IDLE_SPEED_MM_S` = 5
- `MOVEMENT_SPEED_MM_S` = 20
- `MAX_SAMPLE_GAP_MS` = 250
- `SPEED_WINDOW_MS` = 100

## movingWound

Source: `src/gameplay/movingWound.ts`

Moving wound for timed challenges (roadmap: "Timed challenges like Moving Target", 2026-12-01). The tissue, scoring and collision are not moved. Instead the camera-tracked instruments are offset by -offset(t) and the view camera by the same amount, so on screen the instruments still follow the hands while the wound drifts slowly; to stay on target the trainee has to follow it. Off unless `?movingWound=1`; camera tracking only (keyboard control is relative and unaffected).

Tuning values (illustrative):

- `DRIFT_X` = 0.15
- `DRIFT_Z` = 0.11
- `PERIOD_X` = 9
- `PERIOD_Z` = 13

## multiLayerClosure

Source: `src/gameplay/multiLayerClosure.ts`

Multi-layer closure (roadmap, first version 2026-12-07, with `?buriedStitch=1`): buried dermal stitches first, then the skin layer over them. Scored from the order and placement of the passes only: whether every buried stitch came before the first skin stitch, and how many skin stitches have a buried stitch within SUPPORT_RANGE_MM along the wound under them. The tension the deep layer takes off the skin is NOT simulated; this is placement feedback, approximate and not validated.

Tuning values (illustrative):

- `SUPPORT_RANGE_MM` = 8

## needleBreak

Source: `src/gameplay/needleBreak.ts`

Complication event: a broken needle (roadmap: "Complication events mid-closure"). Holding the needle forced off its curve for long enough during one pass snaps it. Only with Complications on. Practice model; the time limit is illustrative.

Tuning values (illustrative):

- `BREAK_FORCING_SECONDS` = 2
- `BREAK_FORCING_SHARE` = 0.85

## needleHandling

Source: `src/gameplay/needleHandling.ts`

Needle pickup and transfer (roadmap, 2026-11-27): from the needle grasp's holder each frame, time how long it takes from the forceps picking the needle up to the driver holding it, and count drops (let go outside the tissue with nothing else holding it) and re-grabs. Times are seconds; approximate practice measures.

## NeedlePlacement

Source: `src/gameplay/NeedlePlacement.ts`

Geometric exercise criteria in sandbox units; not a clinical assessment.

## needleTargeting

Source: `src/gameplay/drills/needleTargeting.ts`

Needle targeting drill (2026-11-30, work order step 2): marked entry and exit points along the wound, taken in order like notes on a highway. Each pass is graded by the worse of its entry and exit errors. Thresholds are illustrative teaching values, not validated benchmarks.

Tuning values (illustrative):

- `PERFECT_MM` = 1
- `GOOD_MM` = 2.5
- `TARGET_BITE_MM` = 5
- `PAR_SECONDS_PER_TARGET` = 20
- `VISIBLE_AHEAD` = 3

## needleWear

Source: `src/gameplay/needleWear.ts`

Needle dulling (roadmap: "Needle dulling"). Each pass through skin wears the point a little, a cutting point faster than a taper. A dull needle needs more force to pass, so it tolerates less forcing off its curve before the bite tears out. Practice model; the rates are not measured.

Tuning values (illustrative):

- `WEAR_PER_PASS` = { cutting: 0.04, taper: 0.025 }
- `FRESH_NEEDLE_AT` = 0.3
- `MAX_EXTRA_FORCE` = 0.6

## nerveAlignment

Source: `src/gameplay/nerveAlignment.ts`

Nerve repair (roadmap, 2026-11-28): line up the fascicle bundles of the two nerve ends before the epineurial stitches, so the repair has no twist. The right end starts turned by a random angle; the trainee turns it back. Aligned within ALIGNED_DEGREES. Practice model only.

Tuning values (illustrative):

- `ALIGNED_DEGREES` = 5
- `TWIST_STEP_DEGREES` = 10

## nextDrill

Source: `src/gameplay/nextDrill.ts`

Adaptive next drill (roadmap). Picks one drill aimed at the first missed Sandbox target, in the order the targets are listed. The drills are existing exercises (URL `?exercise=`) or Sandbox focus suggestions; a simple rule, not spaced repetition yet.

## osatsRubric

Source: `src/gameplay/osatsRubric.ts`

OSATS-style rubric (roadmap: "Exam mode scored like OSATS"). Maps the app's measured numbers onto four of the standard OSATS global rating items, each 1–5. This is an approximate, automated stand-in for a trained rater, not a validated OSATS score.

## patencyTest

Source: `src/gameplay/patencyTest.ts`

Vessel anastomosis patency test (roadmap). Releasing the clamp shows the result: a stitch that caught the back wall sews the lumen shut (no flow, clot risk); a gap between neighbouring stitches much wider than even spacing leaks. Approximate: from the saved stitches' positions around the vessel and whether each caught the back wall while it was placed.

Tuning values (illustrative):

- `LEAK_GAP_FACTOR` = 1.5

## planVsActual

Source: `src/gameplay/planVsActual.ts`

Plan vs actual (roadmap, 2026-11-28): stitch spots marked along the wound before closing, matched to where the stitches actually went (each completed pass's middle along the wound). A stitch within PLAN_TOLERANCE_MM of a planned spot hits it; each spot is used once.

Tuning values (illustrative):

- `PLAN_TOLERANCE_MM` = 1

## pullDirection

Source: `src/gameplay/pullDirection.ts`

Pull direction when tying (roadmap). As each throw snugs down, the two strands should be pulled straight across the wound, in line with the bite, and roughly flat to the skin. The pull line is taken between the two instrument tips (the wound runs along z, so "across" is x). Approximate: uses the tips, not the strands themselves.

Tuning values (illustrative):

- `MAX_OFF_ACROSS_DEG` = 35
- `MAX_RISE_DEG` = 45

## purseString

Source: `src/gameplay/purseString.ts`

Purse-string stitch (roadmap: "Figure-of-eight and purse-string stitches"). A round defect is marked on the pad (not cut); the purse-string is a series of bites around it. Each bite's entry and exit should sit on the marked ring, going round in one direction, evenly spaced, covering nearly all of the circle. Approximate: graded from the Sandbox passes; cinching is not simulated.

Tuning values (illustrative):

- `RING_CENTRE` = { x: 0.75, z: 0 }
- `RING_RADIUS` = 0.2
- `RING_TOLERANCE` = 0.08
- `FULL_COVERAGE_DEG` = 300

## rotationScore

Source: `src/gameplay/rotationScore.ts`

Forcing shorter than this (s) is ignored as a tracking spike (build 0.543, Lance's decision); a longer stretch counts in full from its start. `?forcingScore=instant` counts every frame again.

Tuning values (illustrative):

- `MIN_FORCING_S` = 0.3
- `ROTATED_BITE_SHARE` = 0.8

## runningLock

Source: `src/gameplay/runningLock.ts`

Locked running (blanket) stitch (roadmap: "Running locked stitch"). After each running bite the needle is passed through the loop of thread left at the previous exit before the next bite, which locks that stitch. The thread model has no loop topology yet, so the lock is detected geometrically: with the needle out of the tissue and the thread still through the newest pass, the needle tip drops through a small zone just above the newest exit (where the loop lies). Approximate; the thread is not drawn passing through the loop.

Tuning values (illustrative):

- `LOCK_RADIUS` = 0.15
- `LOCK_ENTER_HEIGHT` = 0.12
- `LOCK_EXIT_HEIGHT` = 0.04
- `STRANGLE_SLACK_MM` = 0.2
- `UNEVEN_LOCK_MM` = 1

## runningTieOff

Source: `src/gameplay/runningTieOff.ts`

Running stitch tie-off (roadmap: "Running stitch tie-off"). A running line is finished by leaving the last loop long and tying the free end to it. When the knot starts after a running line, this grades from the loop slack captured then: the last loop should be left long enough to tie to, the earlier loops should be snug (little slack along the line), and the last bite must not be cinched (its loop pulled down to nothing). Approximate, from the thread's loop slack.

Tuning values (illustrative):

- `MIN_TIE_LOOP_MM` = 1.5
- `MAX_LINE_SLACK_MM` = 1
- `CINCHED_MM` = 0.2

## sandboxSummary

Source: `src/gameplay/sandboxSummary.ts`

Sandbox session summary, instructor targets and progress over time (2026-11-15). Practice feedback in approximate millimetres; not a validated assessment.

Tuning values (illustrative):

- `DEFAULT_TARGETS` = { biteMinMm: 4, biteMaxMm: 8, maxAsymmetryMm: 2, minEntryAngleDeg: 70, maxTears: 0, maxSpacingSpreadMm: 2, maxSquareOffDeg: 10 }
- `PROGRESS_LIMIT` = 50

## sawingPulls

Source: `src/gameplay/sawingPulls.ts`

Counts "sawing" pulls: episodes where the thread is pulled taut through a pass hard enough to cut through tissue if held (roadmap: "Thread management scoring"). Uses the same geometric tension as the cut-through rule, so it is approximate, not a force.

Tuning values (illustrative):

- `SAWING_TENSION` = 1.35
- `SAWING_MIN_SECONDS` = 0.1

## scorecard

Source: `src/gameplay/scorecard.ts`

Core scorecard (Lance, 2026-12-01): groups the existing metrics into five areas without changing them. Each area shows its worst finding first and a bronze/silver/gold tier from the share of its findings that are fine. Tier cut-offs are practice targets in this sim, not validated standards.

## scorecardFindings

Source: `src/gameplay/scorecardFindings.ts`

Scorecard findings (2026-12-01): turns existing metric results into good/fair/poor findings for the core scorecard (scorecard.ts). The metrics are unchanged; the level is a practice target in this sim, not a validated standard. One adapter per metric, added area by area.

Tuning values (illustrative):

- `GOOD_SHARE` = 0.9
- `FAIR_SHARE` = 0.6
- `KNOT_TIME_GOOD` = 1.1
- `KNOT_TIME_FAIR` = 1.25

## scorecardHistory

Source: `src/gameplay/scorecardHistory.ts`

Scorecard history (2026-12-01): each saved Sandbox session's tier per area, kept in this browser, so the scorecard can show whether an area went up or down since the last saved session.

Tuning values (illustrative):

- `MAX_SCORECARD_HISTORY` = 50

## siteTargets

Source: `src/gameplay/siteTargets.ts`

Site-tuned scoring (roadmap). Bite size suited to the body site: finer bites on the face and hand, larger on the scalp and back. Applied only while the bite targets are still the defaults, so a trainer's own targets are kept. Multipliers are illustrative teaching values.

Tuning values (illustrative):

- `SITE_BITE_SCALE` = { face: 0.6, hand: 0.75, fragile: 1.1, forearm: 1, scalp: 1.2, back: 1.4 }

## skillAnalysis

Source: `src/gameplay/skillAnalysis.ts`

Skill Analysis (2026-11-27, mockup): practice motion measures from the needle driver's tip in the 3D scene (it follows the camera when tracking is on). Approximate practice measures, not a validated assessment. Each value's definition is next to it.

Tuning values (illustrative):

- `HISTORY_SECONDS` = 120
- `MICROSCOPE_MAGNIFICATION` = 4
- `SAMPLE_HZ` = 20
- `ABRUPT_SPEED_CHANGE_MM_S` = 60
- `MOVING_SPEED_MM_S` = 5

## skillTiers

Source: `src/gameplay/skillTiers.ts`

Skill tiers (roadmap, 2026-11-28): bronze, silver or gold per skill from the Skill Analysis report. Thresholds are practice targets in this sim, not validated standards.

## stellateTipStitch

Source: `src/gameplay/stellateTipStitch.ts`

Tip stitch for a generated or fixed stellate wound (roadmap complex-wound follow-up, 2026-12-07). The flaps between neighbouring limbs all meet at the centre; a tip (corner) stitch passes horizontally through every flap tip in the dermis and enters and leaves the skin away from the tips, so the tips sit flush without being strangled. Graded from the needle's path: which tips it caught at dermal depth, and whether it punctured a tip where it entered or left the skin. Millimetres on the skin; approximate practice feedback, not validated.

Tuning values (illustrative):

- `TIP_INSET_MM` = 2
- `TIP_REACH_MM` = 1.5
- `TIP_PUNCTURE_MM` = 2
- `TIP_ATTEMPT_MM` = 5

## stepOff

Source: `src/gameplay/stepOff.ts`

Step-off check (roadmap, 2026-11-27): the height difference between the two wound edges at each tied stitch, from the retained stitch's edge mismatch (uneven bite depth or width lifts one edge). Approximate millimetres from the practice model.

Tuning values (illustrative):

- `STEP_OFF_MM` = 0.5

## sterileField

Source: `src/gameplay/sterileField.ts`

Sterile field score (roadmap). Counts each time an instrument tip touches down outside the sterile field: the table beyond the practice pad. The instruments cannot go below their floor height, so a tip at that floor outside the pad's footprint is resting on the table. Approximate.

Tuning values (illustrative):

- `TOUCH_HEIGHT` = 0.03

## StitchAssessment

Source: `src/gameplay/StitchAssessment.ts`

Observes achieved exercise stages. Quality feedback is geometric, not a clinical score.

## stitchDensity

Source: `src/gameplay/stitchDensity.ts`

Stitch density by tension (roadmap). Edge pull is highest in the middle of a straight wound and rises with the body site's tension; closer spacing is suggested where the pull is higher. Practice model: the pull profile and base spacing are illustrative, not measured.

Tuning values (illustrative):

- `BASE_SPACING_MM` = 7
- `MIDDLE_EXTRA_PULL` = 0.5
- `SPACING_TOLERANCE` = 0.35

## stitchEvents

Source: `src/gameplay/stitchEvents.ts`

Stitch events in tracking recordings (2026-12-21, build 0.545). Recordings held only marker and pose events, so the time a stitch took could not be split into its steps (Lance, 2026-12-20: "suturing feels clunky"). Each practice frame this compares the needle's grip and pass state with the last frame and logs what changed: pickup, release, handoff, skin entry, completed pass, tear, and a refused entry. Logged only while a recording runs (logTrackingEvent is a no-op otherwise).

## stitchOrder

Source: `src/gameplay/stitchOrder.ts`

Stitch order coaching (roadmap, 2026-11-27): on a long wound, place the first stitch in the middle, then halve each remaining gap. Each stitch is checked against the largest gap left at the time it was placed. Positions are along the wound in scene units; practice coaching only.

Tuning values (illustrative):

- `HALVING_TOLERANCE` = 0.2

## stitchOutcome

Source: `src/gameplay/stitchOutcome.ts`

Knot security and edge approximation for a finished Sandbox stitch (2026-11-15). Rule-based teaching feedback from the observed throws and the modelled wound; approximate, not a mechanical knot-security test.

Tuning values (illustrative):

- `SECURE_THROWS` = 3
- `SLIP_CLOSURE_LOSS` = 0.3
- `FIRST_THROW_SLIP_TENSION` = 1.2
- `MAX_EXTRA_THROWS` = 2
- `EVERTED_ABOVE` = 0.004

## stitchPatterns

Source: `src/gameplay/stitchPatterns.ts`

Stitch pattern recognition in Sandbox (roadmap "More stitch patterns", step 1, 2026-11-27): consecutive completed passes that cross the wound in opposite directions form a mattress stitch. - Vertical mattress: a wide, deep far-far pass and a narrow near-near pass back at the same spot. - Horizontal mattress: two passes of similar width back and forth, a few mm apart along the wound. Anything else counts as a simple pass. Thresholds are common teaching guidance, approximate.

Tuning values (illustrative):

- `VERTICAL_ALIGN_MM` = 2
- `FAR_TO_NEAR` = 2
- `HORIZONTAL_BITE_MATCH_MM` = 1.5
- `RUNNING_MIN_PASSES` = 3
- `RUNNING_SPREAD_MM` = 2
- `PULLEY_FAR_TO_NEAR` = 1.5

## strayTouches

Source: `src/gameplay/strayTouches.ts`

Stray needle touches (roadmap). Counts each time the needle tip touches the vessel wall (or enters the lumen) while no bite is in progress: scratched intima is a clot risk. Uses the same radial test as the vessel grasp check; approximate, from the tip point only.

Tuning values (illustrative):

- `CONFIRM_SECONDS` = 0.5

## subcuticularPlacement

Source: `src/gameplay/subcuticularPlacement.ts`

Subcuticular bite placement (roadmap). In a running subcuticular line each new bite should start level with, or just behind, the last exit on the other side (measured along the wound in the direction of travel). Starting ahead leaves a gap; starting far behind zig-zags back.

Tuning values (illustrative):

- `AHEAD_LIMIT_MM` = 0.5
- `BEHIND_LIMIT_MM` = 2

## sutureStrength

Source: `src/gameplay/sutureStrength.ts`

Suture breaking strength (roadmap, 2026-11-28). Each suture size snaps above its own share of the thread model's pull demand (0–1, src/suture/StrandTension.ts): finer sizes snap sooner. The model's pull is relative, not a measured force, so limits are relative too.

Tuning values (illustrative):

- `SNAP_HOLD_SECONDS` = 0.15

## tailLength

Source: `src/gameplay/tailLength.ts`

Suture cutting check (roadmap, 2026-11-28): grade the tail left after a cut. Too short and the knot may unravel (the engine already refuses cuts that would nick the knot); too long and it catches and is hard to remove. Teaching range for skin tails, approximate.

Tuning values (illustrative):

- `KNOT_CLEARANCE_POINTS` = 3

## tensionHold

Source: `src/gameplay/tensionHold.ts`

Tension hold on running stitches (roadmap, 2026-11-28): how much extra thread each earlier loop of a running stitch has taken while the thread was not held taut (src/suture/FreeThreadGuide.ts). Approximate millimetres from the thread model.

Tuning values (illustrative):

- `SLACK_LOOP_MM` = 2

## threadBudget

Source: `src/gameplay/threadBudget.ts`

Thread budget (roadmap, 2026-11-28): a running closure has one fixed length of suture (the practice strand). Each pass uses its arc through the tissue plus the loose span back to the previous pass (the thread model adds 5% slack there). Warns when too little is left to tie. Approximate millimetres; the strand is the sim's, not an 18-inch pack yet.

Tuning values (illustrative):

- `STRAND_UNITS` = 3.8
- `LOW_THREAD_SHARE` = 0.25

## threadCatch

Source: `src/gameplay/threadCatch.ts`

Thread catching on instruments (roadmap: thread management scoring, 2026-12-01): counts each time the pulled thread lies against an instrument that is not holding it (it has caught on a shaft or jaw and is being dragged around it). Read-only: uses the same instrument capsules as the thread contact model (InstrumentThreadContact.shapes) and does not change the physics. Approximate. First version: the needle thread in the Sandbox, not the strands while tying a knot.

Tuning values (illustrative):

- `CATCH_MARGIN` = 0.01
- `CATCH_MIN_POINTS` = 2
- `CATCH_TENSION` = 0.9
- `CATCH_MIN_SECONDS` = 0.3

## threadCrimp

Source: `src/gameplay/threadCrimp.ts`

Thread damaged by instruments (roadmap). Clamping the suture with the jaws squeezed fully shut crimps it, leaving a weak spot. Counts each crimping grip on the thread (per instrument) while tying; severity from jaw openness (Hall sensor when connected). The crimp does not yet weaken the simulated thread.

## threadDrag

Source: `src/gameplay/threadDrag.ts`

Thread dragging across the field (roadmap: thread management scoring, 2026-12-01): counts each time the thread is pulled taut while several of its points lie on the skin well away from the wound line, where it would drag across the field. Approximate: from the simulated strand points and the flat practice skin; the wound runs along z at x = 0.

Tuning values (illustrative):

- `ON_SKIN_HEIGHT` = 0.02
- `FIELD_DISTANCE` = 0.37
- `DRAG_MIN_POINTS` = 3
- `DRAG_TENSION` = 0.9
- `DRAG_MIN_SECONDS` = 0.3

## threadTangle

Source: `src/gameplay/threadTangle.ts`

Thread tangles (roadmap: thread management scoring, 2026-12-01): the loose needle thread touching itself between points far apart along it (a loop has crossed or snagged on itself), while it is being pulled. Counted once per episode. Not used while tying, where the strands cross on purpose. Approximate, from the simulated strand points.

Tuning values (illustrative):

- `TANGLE_MIN_GAP` = 8
- `TANGLE_TENSION` = 0.9
- `TANGLE_MIN_SECONDS` = 0.3

## tipCollisions

Source: `src/gameplay/tipCollisions.ts`

Instrument tip collisions (roadmap, 2026-11-27): counts the needle-driver and forceps tips bumping into each other. A contact starts when the tips come within CONTACT_MM and ends once they are RELEASE_MM apart, so one bump counts once. Contacts while the needle is being handed between the instruments are deliberate and not counted. Approximate scene millimetres.

Tuning values (illustrative):

- `CONTACT_MM` = 3
- `RELEASE_MM` = 5
- `SHAFT_MM` = 60
- `CROSS_MM` = 4
- `CROSS_RELEASE_MM` = 8
- `TIP_ZONE_MM` = 10

## unequalEdges

Source: `src/gameplay/unequalEdges.ts`

Edges of unequal length (roadmap, 2026-11-28). When one wound edge is longer, each bite must step a little further along the long edge than along the short one, so the extra length is spread evenly instead of bunching into a dog-ear at the end. Here the right edge (+x, exits of a right-to-left bite or entries of a left-to-right one) is the long one by RATIO. Graded on each gap's long/short step ratio against RATIO. Approximate; the pad's edges are drawn the same length.

Tuning values (illustrative):

- `LONG_EDGE_RATIO` = 1.25
- `RATIO_TOLERANCE` = 0.15

## unevenPull

Source: `src/gameplay/unevenPull.ts`

Square knots that turn into slip knots (roadmap). Snugging a square knot by pulling one strand much harder than the other turns it into a sliding half hitch that slips. Warns while one held strand carries most of the pull and the other is nearly slack, and counts such episodes. Uses the knot model's relative strand demand (geometric, not a measured force).

Tuning values (illustrative):

- `HARD_DEMAND` = 0.35
- `SLACK_DEMAND` = 0.1
- `UNEVEN_SECONDS` = 0.5

## vesselBite

Source: `src/gameplay/vesselBite.ts`

Microsurgical bite geometry (roadmap, 2026-11-28): each vessel bite should sit about twice the wall thickness from the cut edge, equal on both sides. Distances in scene units from the entry and exit points of each saved vessel stitch. With a size mismatch each side is measured in its own end's wall thickness, so the large end takes the longer bite. Approximate.

Tuning values (illustrative):

- `SIDE_MATCH` = 0.2

## vesselDilation

Source: `src/gameplay/vesselDilation.ts`

Vessel dilation step (roadmap, 2026-11-28): gently dilate each vessel end before suturing. Too little leaves the lumen narrow at the join; too much tears the intima and raises clot risk. Dilation is the lumen's stretch as a share of its rest diameter. Practice model only.

Tuning values (illustrative):

- `DILATION_STEP` = 0.05
- `INTIMA_TEAR` = 1.35
- `DILATION_MAX` = 1.5

## vesselGrasp

Source: `src/gameplay/vesselGrasp.ts`

Classifies a forceps grab on the microsurgery vessel by where the closed jaw sits relative to the wall: adventitia (outside the outer surface), counterpressure (inside the lumen) or a full-wall pinch (within the wall), which crushes the intima. Approximate: uses the jaw point only, not the jaw width.

Tuning values (illustrative):

- `ADVENTITIA_REACH` = 0.08
- `CLOSED_OPENNESS` = 0.2

## vesselKnots

Source: `src/gameplay/vesselKnots.ts`

Vessel knot placement (roadmap: "Knot placement check", 2026-12-01): a microvascular knot must sit outside the lumen, on the adventitia; a knot inside the vessel is thrombogenic. The knot is located where the strands cross (knotPlacement.ts) and compared with the vessel's inner radius about its axis (along x at the vessel's centre height, z = 0). Approximate, from the thread simulation.

## vesselLayers

Source: `src/gameplay/vesselLayers.ts`

Vessel wall layers (2026-11-30, work order step 8). A vessel wall is, from outside in, adventitia, media and intima. A correct microvascular bite goes through the full thickness of the near wall, catching the intima; a bite that stops in the adventitia or media misses the intima and can lift an intimal flap (a thrombosis risk). The guided pass is a circle of `radius` about `centreY` (as in backWallCatch.ts), so the deepest point of the bite is centreY − radius, compared with the near (top) wall's layers. Layer shares of the wall are illustrative teaching values, not measured anatomy. Scene units; approximate.

Tuning values (illustrative):

- `LAYER_SHARE` = { adventitia: 0.3, media: 0.6, intima: 0.1 }
- `LAYER_NOTES` = { 'no purchase': '', 'adventitia only': 'Bite in the adventitia only: it will pull out on tying · go through the full wall', 'missed intima': 'Intima missed: the bite stops in the media and can lift an intimal flap · take the full wall thickness', 'full thickness': '', }

## vesselMismatch

Source: `src/gameplay/vesselMismatch.ts`

Vessel size mismatch (roadmap, first step 2026-12-07, behind `?vesselMismatch=1`): the right end is smaller than the left (MISMATCH_SCALE of its radii, about the same axis), as when joining a larger to a smaller vessel. Each end's wall is checked with its own size, by which side of the gap the bite is on. Illustrative sizes, scene units; approximate.

Tuning values (illustrative):

- `MISMATCH_SCALE` = 0.7
- `JOIN_TAPER` = 0.35
- `LUMEN_MATCHED` = 0.9

## vesselStitchCount

Source: `src/gameplay/vesselStitchCount.ts`

Stitch count for the vessel (roadmap, Lance 2026-11-28): suggested count scales with the circumference, about 8 for a 1 mm artery; spacing evenness also matters. Stitch positions are the vessel's turn angle when each stitch was saved (the stitch is always made on top).

Tuning values (illustrative):

- `STITCHES_PER_MM_DIAMETER` = 8
- `EVEN_SPACING_TOLERANCE` = 0.25

## weeklyReport

Source: `src/gameplay/weeklyReport.ts`

Weekly skills report (roadmap: exportable skills report, 2026-12-01): saved Sandbox sessions grouped by ISO week, for a program director or researcher to see the trend. Means are over the sessions in the week that measured them. Approximate practice-scene values.

## woundLength

Source: `src/gameplay/woundLength.ts`

Incision length in the case builder (Lance, 2026-12-05; `?caseBuilder=1&woundLength=short|long`). Sets the wound's half-length along z (scene units, 27 mm per unit): short ≈ 30 mm, standard ≈ 59 mm (the old fixed wound), long ≈ 81 mm. The stitch course, stitch-order, density and end checks follow it. Without the case builder the wound stays standard. Illustrative lengths, not a clinical rule.

## wrapPlacement

Source: `src/gameplay/wrapPlacement.ts`

Wrap placement in the instrument tie (roadmap). Each full turn of thread wound onto the needle driver is a wrap; it should be made close to the wound (so the short tail can be reached) and stay on the driver until the tail is grasped. A drop of half a turn or more after a wrap counts as a wrap slipping off. Approximate: from the knot model's winding and the driver tip position.

Tuning values (illustrative):

- `MAX_WRAP_DISTANCE_MM` = 25
- `SLIP_TURNS` = 0.5
