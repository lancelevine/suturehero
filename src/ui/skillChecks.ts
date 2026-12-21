import * as THREE from 'three';
import { CrushScore } from '../gameplay/crushScore';
import { EdgePresentationCheck } from '../gameplay/edgePresentation';
import { pageFindings } from '../gameplay/findingRegistry';
import { NeedleHandlingCheck } from '../gameplay/needleHandling';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { BiteRotation, PullThroughRotation, RotationScore } from '../gameplay/rotationScore';
import { SawingPullCheck } from '../gameplay/sawingPulls';
import { countFinding, crushFinding, edgePresentationFinding, rotationFinding } from '../gameplay/scorecardFindings';
import { MICROSCOPE_MAGNIFICATION, SkillRecorder } from '../gameplay/skillAnalysis';
import { SterileFieldCheck } from '../gameplay/sterileField';
import { ThreadCatchCheck } from '../gameplay/threadCatch';
import { ThreadDragCheck } from '../gameplay/threadDrag';
import { ThreadTangleCheck, threadTangleRequested } from '../gameplay/threadTangle';
import { SHAFT_MM, ShaftCrossingCounter, TipCollisionCounter } from '../gameplay/tipCollisions';
import { HARD_DEMAND } from '../gameplay/unevenPull';
import type { Instrument } from '../instruments/Instrument';
import { BlindBiteCheck } from '../scene/blindBite';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { LoadingCheck, RegraspCheck } from '../suture/gripPosition';
import { InstrumentThreadContact } from '../suture/InstrumentThreadContact';
import type { NeedleGrasp } from '../suture/NeedleGrasp';
import type { SutureModel } from '../suture/SutureModel';
import { SKIN_SURFACE_Y } from '../tissue/FreeNeedlePass';
import { mountSkillAnalysisPanel } from './SkillAnalysisPanel';

/** Needle-driver tip in its local frame (scene units). */
const DRIVER_TIP_LOCAL = new THREE.Vector3(0, 0, 0.05);
/** Shaft end, SHAFT_MM back from the tip along the instrument (local +z), for shaft crossings. */
const SHAFT_END_LOCAL = new THREE.Vector3(0, 0, 0.05 + SHAFT_MM / SCENE_MM_PER_UNIT);
/** The needle within this distance of both tips (mm) means a handoff, not a collision. */
const NEEDLE_HANDOFF_MM = 15;

export interface SkillCheckDeps {
  getSession: () => PracticeSession;
  tools: readonly Instrument[];
  needle: SutureModel;
  grasp: NeedleGrasp;
  camera: THREE.Camera;
  scissorsRoot: THREE.Object3D;
  /** Extra state main.ts clears when a new session starts (cut tails, driver-grip count). */
  onRestart: () => void;
}

/**
 * Skill Analysis checks (moved out of main.ts unchanged, 2026-12-02): the per-frame skill sampling
 * (tip motion, forceps hold, collisions, regrasps, loading, blind exits, edge presentation, needle
 * handling, sawing, thread drag/catch/tangle, rotation, crush, sterile field), their scorecard findings,
 * the Skill Analysis panel and the report for the session export.
 */
export function mountSkillChecks(deps: SkillCheckDeps) {
  const { getSession, tools, needle, grasp } = deps;
  const skillRecorder = new SkillRecorder();
  const skillTip = new THREE.Vector3();
  const forcepsSkillTip = new THREE.Vector3();
  const needleSkillPoint = new THREE.Vector3();
  const sterileTip = new THREE.Vector3();
  const tipCollisions = new TipCollisionCounter();
  const shaftCrossings = new ShaftCrossingCounter();
  const regraspCheck = new RegraspCheck();
  const loadingCheck = new LoadingCheck();
  const blindBites = new BlindBiteCheck();
  const edgePresentation = new EdgePresentationCheck();
  const needleHandling = new NeedleHandlingCheck();
  const sawingPulls = new SawingPullCheck();
  const rotationScore = new RotationScore();
  const biteRotation = new BiteRotation();
  const pullThrough = new PullThroughRotation();
  let regraspsSeen = 0;
  const crushScore = new CrushScore();
  const threadDrag = new ThreadDragCheck();
  const threadCatch = new ThreadCatchCheck();
  const catchShapes = new InstrumentThreadContact();
  const threadTangle = new ThreadTangleCheck();
  const tangleOn = threadTangleRequested();
  const sterileField = new SterileFieldCheck();

  const passes = () => getSession().freePass.passes.length;
  pageFindings.register(() => (tangleOn && passes() ? countFinding('threadTangle', threadTangle.count, 'Thread tangled on itself') : null));
  pageFindings.register(() => (passes() || getSession().freeKnot.active || threadCatch.count ? countFinding('threadCatch', threadCatch.count, 'Thread caught on an instrument') : null));
  pageFindings.register(() => (passes() ? countFinding('threadDrag', threadDrag.count, 'Thread dragged across the field') : null));
  pageFindings
    .register(() => crushFinding(crushScore.crushShare))
    .register(() => rotationFinding(rotationScore.rotatingShare))
    .register(() => edgePresentationFinding(edgePresentation.counts))
    .register(() => (passes() ? countFinding('sawingPulls', sawingPulls.count, 'Sawing pulls') : null))
    .register(() => (passes() ? countFinding('tipCollisions', tipCollisions.count, 'Tip collisions') : null))
    .register(() => (passes() ? countFinding('needleHandling', needleHandling.drops, 'Needle drops') : null));

  let sawingClock = 0;
  let skillClock = 0;
  const sampleSkill = () => {
    const session = getSession();
    const t = session.clock.secondsSoFar;
    if (t < skillClock) {
      skillRecorder.clear();
      biteRotation.reset();
      pullThrough.reset();
      regraspsSeen = 0;
      threadDrag.reset();
      deps.onRestart();
      tipCollisions.reset();
      regraspCheck.reset();
      shaftCrossings.reset();
      loadingCheck.reset();
      blindBites.reset();
      edgePresentation.reset();
      needleHandling.reset();
      sawingPulls.reset();
      rotationScore.reset();
      crushScore.reset();
      sterileField.reset();
      threadCatch.reset();
      threadTangle.reset();
    }
    skillClock = t;
    tools[1].root.updateWorldMatrix(true, false);
    const tip = tools[1].root.localToWorld(skillTip.copy(DRIVER_TIP_LOCAL)).multiplyScalar(SCENE_MM_PER_UNIT);
    const hold = session.eversion;
    skillRecorder.add({ t, x: tip.x, z: tip.z, holding: hold.held, safeHold: hold.held && !['stretching', 'slipping', 'slipped'].includes(hold.traction.state) });
    // Tip collisions (src/gameplay/tipCollisions.ts): a handoff is when the needle is near both tips.
    tools[0].root.updateWorldMatrix(true, false);
    needle.root.updateWorldMatrix(true, false);
    const forcepsTip = tools[0].root.localToWorld(forcepsSkillTip.copy(DRIVER_TIP_LOCAL)).multiplyScalar(SCENE_MM_PER_UNIT);
    const needleMm = needle.root.getWorldPosition(needleSkillPoint).multiplyScalar(SCENE_MM_PER_UNIT);
    regraspCheck.update(needle.points, grasp.heldPoint, session.freePass.inTissue);
    loadingCheck.update(needle.points, grasp.heldPoint, grasp.holder?.kind === 'needle-driver', session.freePass.inTissue);
    needleHandling.update(grasp.holder?.kind ?? null, session.freePass.inTissue, t);
    const dt = Math.max(0, t - sawingClock);
    sawingPulls.update(session.freeThread.tension, session.freePass.threadedPasses().length > 0, dt);
    if (session.sandbox && session.grasp) threadDrag.update(session.grasp.needle.strand.points, SKIN_SURFACE_Y, session.freeThread.tension, dt);
    if (session.sandbox && !session.freeKnot.active) {
      // Without the driver's handle capsules (0.522): the catch score keeps its meaning until Lance decides.
      catchShapes.configure(tools, false, false, false);
      threadCatch.update(needle.strand.points, catchShapes.shapes, new Set(grasp.holder ? [grasp.holder.id] : []), session.freeThread.tension, dt);
      if (tangleOn) threadTangle.update(needle.strand.points, session.freeThread.tension, dt);
    } else if (session.freeKnot.active) {
      const free = session.freeKnot;
      catchShapes.configure([tools[0]], false, false, false);
      const pulled = Math.max(free.tension.long.demand, free.tension.short.demand) >= HARD_DEMAND ? 1 : 0;
      threadCatch.update([...free.long.points, ...free.short.points], catchShapes.shapes, new Set(free.grips.has('left') ? ['left'] : []), pulled, dt);
    }
    rotationScore.update(session.freePass.inTissue, session.freePass.forcingWarning, dt);
    biteRotation.update(session.freePass.inTissue, session.freePass.forcingWarning, dt);
    const regrasped = regraspCheck.regrasps > regraspsSeen;
    regraspsSeen = regraspCheck.regrasps;
    pullThrough.update(session.freePass.inTissue, regrasped, session.freePass.forcingWarning, dt);
    crushScore.update(hold.held && tools[0].jawSensed, tools[0].openness, dt);
    for (const tool of tools) {
      tool.root.updateWorldMatrix(true, false);
      sterileField.update(tool.id, tool.root.localToWorld(sterileTip.set(0, 0, 0.05)), tool.minimumHeight);
    }
    sawingClock = t;
    edgePresentation.update(session.freePass.inTissue, { held: hold.held, ready: hold.ready, lift: hold.lift, traction: hold.traction.state });
    blindBites.update(session.freePass.passes.map((p) => p.exit), deps.camera, [tools[0].root, tools[1].root, deps.scissorsRoot]);
    tipCollisions.update(tip.distanceTo(forcepsTip), needleMm.distanceTo(tip) < NEEDLE_HANDOFF_MM && needleMm.distanceTo(forcepsTip) < NEEDLE_HANDOFF_MM);
    // Shafts crossing away from the tips (src/gameplay/tipCollisions.ts), in mm.
    const shaftOf = (root: THREE.Object3D) => ({
      from: root.localToWorld(DRIVER_TIP_LOCAL.clone()).multiplyScalar(SCENE_MM_PER_UNIT),
      to: root.localToWorld(SHAFT_END_LOCAL.clone()).multiplyScalar(SCENE_MM_PER_UNIT),
    });
    shaftCrossings.update(shaftOf(tools[1].root), shaftOf(tools[0].root));
  };

  const passSymmetries = () =>
    getSession()
      .freePass.passes.filter((p) => p.exitEdge !== null)
      .map((p) => Math.abs(p.entryEdge - p.exitEdge!) * SCENE_MM_PER_UNIT);
  mountSkillAnalysisPanel(
    document.querySelector<HTMLElement>('#skill-analysis-host')!,
    () => {
      const session = getSession();
      return {
        viewMagnification: session.environment.id === 'microsurgery' ? MICROSCOPE_MAGNIFICATION : 1,
        ...skillRecorder.report(session.clock.secondsSoFar, passSymmetries(), session.scoredPasses.map((p) => ({ x: p.entry.x * SCENE_MM_PER_UNIT, z: p.entry.z * SCENE_MM_PER_UNIT }))),
        tipCollisions: tipCollisions.count,
        shaftCrossings: shaftCrossings.count,
        sawingPulls: sawingPulls.count,
        rotatingShare: rotationScore.rotatingShare,
        crushShare: crushScore.crushShare,
        sterileBreaks: sterileField.touches,
        regrasps: { total: regraspCheck.regrasps, onTip: regraspCheck.tipGrabs, pulls: pullThrough.pulls.length, followedCurve: pullThrough.followed },
        needleLoading: { total: loadingCheck.loads, good: loadingCheck.good },
        blindExits: { total: blindBites.exits, hidden: blindBites.hidden },
        edgePresentation: { total: edgePresentation.total, everted: edgePresentation.counts.everted },
        needleHandling: { drops: needleHandling.drops, regrabs: needleHandling.regrabs, loads: needleHandling.loads },
      };
    },
    () => !!document.querySelector<HTMLDetailsElement>('#workspace-skill-analysis')?.open,
  );
  const exportSkillReport = () => {
    const r = skillRecorder.report(getSession().clock.secondsSoFar, passSymmetries());
    return {
      ...r,
      path: undefined,
      ideal: undefined,
      speed: undefined,
      tipCollisions: tipCollisions.count,
      shaftCrossings: shaftCrossings.count,
      sawingPulls: sawingPulls.count,
      rotatingShare: rotationScore.rotatingShare,
      regrasps: { total: regraspCheck.regrasps, onTip: regraspCheck.tipGrabs, pulls: pullThrough.pulls.length, followedCurve: pullThrough.followed },
      needleHandling: { drops: needleHandling.drops, regrabs: needleHandling.regrabs, loads: needleHandling.loads },
    };
  };
  return { sampleSkill, exportSkillReport, skillRecorder, tipCollisions, shaftCrossings, regraspCheck, blindBites, biteRotation };
}
