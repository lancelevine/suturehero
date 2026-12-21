import { endToSideRequested } from '../tissue/endToSide';
import { describeEndToSide, donorAngle, edgeAngle, endToSideBite, gradeEndToSide } from '../gameplay/endToSideStitches';
import { endProfile, vesselMismatchRequested } from '../gameplay/vesselMismatch';
import type * as THREE from 'three';
import type { MicroTargetProfile } from '../environments/MicroTargets';
import { flipBlocker, FLIP_WARNING_SECONDS } from '../gameplay/flipCheck';
import { vesselStitchBite } from '../gameplay/freeVesselBite';
import { knotPoint } from '../gameplay/knotPlacement';
import { PatencyLog, patencyTest } from '../gameplay/patencyTest';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { vesselBite } from '../gameplay/vesselBite';
import { vesselKnotSide, type VesselKnotSide } from '../gameplay/vesselKnots';
import { suggestedStitchCount } from '../gameplay/vesselStitchCount';
import { BackWallMarks } from '../scene/BackWallMarks';
import { CompletedStitchesView } from '../scene/CompletedStitchesView';
import { PatencyFlow } from '../scene/PatencyFlow';
import { StaySutureMarks, type StayPlan } from '../scene/StaySutureMarks';
import { VesselFrame } from '../scene/VesselFrame';
import { MICRO_MM_PER_UNIT } from '../setup/sceneScale';

export interface VesselAnastomosisDeps {
  getSession: () => PracticeSession;
  /** The vessel model and the Acland clamp; they turn with the vessel frame. */
  vesselParts: THREE.Object3D[];
  /** The current micro target's profile. */
  profile: () => MicroTargetProfile;
  /** The tied knot to freeze on the vessel: the free-tying view or the guided knot view. */
  knotRoot: () => THREE.Object3D;
  /** Return the instruments and needle for the next stitch (main.ts resetCourseTools). */
  resetCourseTools: () => void;
  host?: Element | null;
}

/**
 * Microsurgery anastomosis (moved out of main.ts unchanged, 2026-12-02): the vessel frame that turns
 * with the double clamp, Turn/Flip, Save stitch & turn (freezes the tied stitch on the vessel, records
 * its angle, bite, knot side and back-wall catch), the patency test with its flow and back-wall marks,
 * and the stay-suture marks.
 */
export function mountVesselAnastomosis(deps: VesselAnastomosisDeps) {
  const host = deps.host === undefined ? document.querySelector('.workspace-view-tools') : deps.host;
  let flipWarning = { text: '', until: 0 };
  const makeButton = (label: string, title?: string) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.hidden = true;
    button.className = 'vessel-turn';
    if (title) button.title = title;
    return button;
  };

  const patency = new PatencyLog();
  const patencyFlow = new PatencyFlow();
  const backWallMarks = new BackWallMarks();
  const stayMarks = new StaySutureMarks();
  const frame = new VesselFrame();
  frame.root.add(patencyFlow.root, backWallMarks.root, ...deps.vesselParts, stayMarks.root);
  const stitchesView = new CompletedStitchesView();
  frame.root.add(stitchesView.root);
  // Saved stitch positions (vessel turn angle at each save) and the suggested count by circumference.
  const angles: number[] = [];
  // End-to-side (gameplay/endToSideStitches.ts): each stitch's place around the arteriotomy, from its recipient-side point.
  const edgeAngles: number[] = [];
  const knotSides: VesselKnotSide[] = [];
  const bites: ReturnType<typeof vesselBite>[] = [];
  const diameterMm = () => 2 * deps.profile().outerRadius * MICRO_MM_PER_UNIT;
  const goal = () => suggestedStitchCount(diameterMm());

  // Turn / flip the vessel: the next stitch site comes to the top, as with the double clamp.
  const FLIP_LABEL = 'Flip clamp · back wall';
  const turnButtons: HTMLButtonElement[] = (
    [
      ['Turn vessel 45°', Math.PI / 4],
      [FLIP_LABEL, Math.PI],
    ] as const
  ).map(([label, turn]) => {
    const button = makeButton(label);
    button.addEventListener('click', () => {
      const session = deps.getSession();
      const blocked = flipBlocker({ needleInWall: session.pass.phase === 'passing', untiedThread: session.pass.phase === 'complete', wallHeld: session.eversion.held });
      if (blocked) {
        flipWarning = { text: blocked, until: performance.now() + FLIP_WARNING_SECONDS * 1000 };
        return;
      }
      frame.turnBy(turn);
    });
    // The flip (Lance 2026-12-07) sits on the scene itself, not in the folded View tools menu, so it is easy to find.
    const scene = turn === Math.PI ? host?.closest('#viewport') : null;
    if (scene) {
      button.classList.add('flip-clamp-button');
      button.title = 'Turn the double clamp over to expose the back wall';
      scene.append(button);
    } else host?.prepend(button);
    return button;
  });

  // Save the tied vessel stitch (frozen on the vessel) and turn the vessel so the next site is on top.
  const saveButton = makeButton('Save stitch & turn');
  saveButton.addEventListener('click', () => {
    const session = deps.getSession();
    if (!session.canSaveVesselStitch) return;
    stitchesView.retain([deps.knotRoot()], 0);
    // The frozen copy is in world coordinates; place it in the turned vessel frame so it turns with the vessel.
    stitchesView.root.updateWorldMatrix(true, false);
    stitchesView.root.children.at(-1)?.applyMatrix4(stitchesView.root.matrixWorld.clone().invert());
    const profile = deps.profile();
    // Vessel size mismatch (gameplay/vesselMismatch.ts): each side in its own end's wall thickness.
    const mismatch = vesselMismatchRequested();
    const wallAt = (x: number) => { const end = endProfile(profile, x, mismatch); return end.outerRadius - end.innerRadius; };
    // Free vessel passes (gameplay/freeVesselBite.ts): a knot tied on a free pass saves that pass's bite and back-wall grade.
    const bite = vesselStitchBite(session.pass, session.freeStitchAnchors, session.freePass.passes.at(-1), profile);
    if (bite.backWall) patency.markCaught();
    const recipientFirst = bite.entry.x > bite.exit.x;
    const [donorSidePoint, recipientSidePoint] = recipientFirst ? [bite.exit, bite.entry] : [bite.entry, bite.exit];
    // End-to-side: the recipient side is measured from the arteriotomy edge, not across the end-to-end gap.
    bites.push(endToSideRequested() ? endToSideBite(donorSidePoint, recipientSidePoint, profile) : vesselBite(bite.entry.x, bite.exit.x, profile.gap, profile.outerRadius - profile.innerRadius, wallAt));
    const free = session.freeKnot.active;
    const point = knotPoint((free ? session.freeKnot.long : session.knotSlack.long).points, (free ? session.freeKnot.short : session.knotSlack.short).points);
    if (point) knotSides.push(vesselKnotSide(point, profile));
    angles.push(frame.angle);
    const endToSide = endToSideRequested();
    if (endToSide) edgeAngles.push(edgeAngle(recipientSidePoint, profile));
    patency.saveStitch();
    // End-to-side: the vessel does not turn, so the mark goes at the stitch's donor-side place.
    if (patency.backWalled.at(-1)) backWallMarks.add(endToSide ? donorAngle(donorSidePoint, profile.centerY) : frame.angle, profile);
    patencyFlow.clear();
    session.saveVesselStitch();
    deps.resetCourseTools();
    // End-to-side stitches go around the opening on the recipient, so the vessel stays put.
    if (!endToSide) frame.turnBy((2 * Math.PI) / goal());
  });
  host?.prepend(saveButton);
  turnButtons.push(saveButton);

  // Patency test (gameplay/patencyTest.ts): release the clamp and see leaks or a back-walled vessel.
  const patencyButton = makeButton('Patency test', 'Release the clamp: shows leaks between stitches and any stitch that caught the back wall');
  patencyButton.addEventListener('click', () => {
    // End-to-side: the vessel does not turn, so leaks are judged by the stitches' places around the opening (edge angles).
    if (endToSideRequested()) {
      patency.run(edgeAngles, goal());
      patencyFlow.showEndToSide(patencyTest(edgeAngles, patency.backWalled, goal()), edgeAngles, deps.profile());
      patencyButton.blur();
      return;
    }
    patency.run(angles, goal());
    patencyFlow.show(patencyTest(angles, patency.backWalled, goal()), angles, deps.profile());
    patencyButton.blur();
  });
  host?.prepend(patencyButton);
  turnButtons.push(patencyButton);

  const stayPlan = () => {
    const value = document.querySelector<HTMLSelectElement>('#stay-plan')?.value;
    return (value === '180' || value === '120' ? value : 'none') as StayPlan;
  };
  const updateStays = (micro: boolean) => stayMarks.update(deps.profile(), stayPlan(), micro);

  return {
    frame,
    stitchesView,
    angles,
    knotSides,
    bites,
    patency,
    goal,
    diameterMm,
    saveButton,
    flipWarning: () => flipWarning,
    updateStays,
    /** End-to-side order and spacing feedback; empty before the first stitch. */
    endToSideText: () => describeEndToSide(gradeEndToSide(edgeAngles)),
    /** New target or environment: clear the saved stitches and show the vessel tools in microsurgery. */
    reset(micro: boolean) {
      frame.setAxisHeight(deps.profile().centerY);
      frame.setAngle(0);
      edgeAngles.length = 0;
      stitchesView.clear();
      angles.length = 0;
      knotSides.length = 0;
      patency.clear();
      patencyFlow.clear();
      backWallMarks.clear();
      bites.length = 0;
      for (const button of turnButtons) button.hidden = !micro;
      // End-to-side (tissue/endToSide.ts): turning would swing the recipient about the donor's axis, so the turn
      // and flip are off until the recipient turns on its own axis.
      const endToSide = endToSideRequested();
      saveButton.textContent = endToSide ? 'Save stitch' : 'Save stitch & turn';
      if (endToSide) for (const button of turnButtons) if (button !== saveButton && button !== patencyButton) button.hidden = true;
    },
  };
}

