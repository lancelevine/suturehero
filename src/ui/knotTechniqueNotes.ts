import * as THREE from 'three';
import { BURIED_WARNING, tipBuried } from '../gameplay/buriedTip';
import { pageFindings } from '../gameplay/findingRegistry';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { classifyPull, describePulls, type PullVerdict } from '../gameplay/pullDirection';
import { pullFinding, wrapFinding } from '../gameplay/scorecardFindings';
import { describeWraps, WrapPlacementCheck } from '../gameplay/wrapPlacement';
import type { Instrument } from '../instruments/Instrument';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';

/**
 * Instruction-line notes for tying technique and needle condition (moved out of main.ts unchanged,
 * 2026-12-02): wrap placement and pull direction while tying (scorecard findings too), the buried-tip
 * warning, and needle wear with its Fresh needle button. `session` is read lazily because main.ts
 * creates the session after this is mounted.
 */
export function mountKnotTechniqueNotes(getSession: () => PracticeSession, tools: readonly Instrument[]) {
  // Wrap placement (gameplay/wrapPlacement.ts) and pull direction (gameplay/pullDirection.ts) while tying.
  const wrapCheck = new WrapPlacementCheck();
  const wrapTip = new THREE.Vector3();
  const wrapSite = new THREE.Vector3();
  let wrapSeated = 0;
  const wrapNote = () => {
    const session = getSession();
    const knot = session.freeKnot;
    if (session.environment.id !== 'skin' || !knot.active) {
      if (!knot.active) wrapCheck.reset();
      return '';
    }
    if (knot.seatedThrows !== wrapSeated) {
      wrapSeated = knot.seatedThrows;
      wrapCheck.nextThrow();
    }
    tools[1].root.updateWorldMatrix(true, false);
    const tip = tools[1].root.localToWorld(wrapTip.set(0, 0, 0.05));
    wrapSite.copy(knot.entry).add(knot.exit).multiplyScalar(0.5);
    wrapCheck.update(knot.winding, tip.distanceTo(wrapSite) * SCENE_MM_PER_UNIT, knot.gripLabel('right') === 'short tail');
    const text = describeWraps(wrapCheck);
    return text ? text + ' · ' : '';
  };
  const throwPulls: PullVerdict[] = [];
  let seenSeated = 0;
  const pullTipA = new THREE.Vector3();
  const pullTipB = new THREE.Vector3();
  const pullNoteTying = () => {
    const session = getSession();
    if (session.environment.id !== 'skin') return '';
    const seated = session.freeKnot.seatedThrows;
    if (seated < seenSeated) throwPulls.length = 0;
    if (seated > seenSeated) {
      tools[0].root.updateWorldMatrix(true, false);
      tools[1].root.updateWorldMatrix(true, false);
      throwPulls.push(classifyPull(tools[0].root.localToWorld(pullTipA.set(0, 0, 0.05)), tools[1].root.localToWorld(pullTipB.set(0, 0, 0.05))));
    }
    seenSeated = seated;
    const text = session.freeKnot.active ? describePulls(throwPulls) : '';
    return text ? text + ' · ' : '';
  };
  pageFindings.register(() => pullFinding(throwPulls)).register(() => wrapFinding(wrapCheck));

  // Needle dulling (gameplay/needleWear.ts): each new free pass wears the needle; Fresh needle resets it.
  const freshNeedleButton = document.createElement('button');
  freshNeedleButton.type = 'button';
  freshNeedleButton.textContent = 'Fresh needle';
  freshNeedleButton.hidden = true;
  freshNeedleButton.className = 'vessel-turn';
  freshNeedleButton.title = 'Swap in a new needle (resets needle wear)';
  freshNeedleButton.addEventListener('click', () => getSession().needleWear.fresh());
  document.querySelector('.workspace-view-tools')?.prepend(freshNeedleButton);
  let wornPasses = 0;
  const buriedTipNote = () => {
    const session = getSession();
    return session.sandbox && tipBuried(session.freePass.eyeAngle, !!session.freePass.current?.exit) ? BURIED_WARNING + ' · ' : '';
  };
  const needleWearNote = () => {
    const session = getSession();
    if (!session.sandbox || session.environment.id !== 'skin') return '';
    const count = session.freePass.passes.length;
    if (count > wornPasses) for (let i = wornPasses; i < count; i++) session.needleWear.addPass();
    wornPasses = count;
    freshNeedleButton.hidden = false;
    const holes = session.nearbyHoles;
    const text = [session.needleWear.describe(), holes ? `${holes} old needle hole${holes === 1 ? '' : 's'} near this stitch · tissue cuts through ~${Math.round((1 - session.holeStrength) * 100)}% sooner` : '']
      .filter(Boolean)
      .join(' · ');
    return text ? text + ' · ' : '';
  };
  return { wrapNote, pullNoteTying, buriedTipNote, needleWearNote, freshNeedleButton };
}
