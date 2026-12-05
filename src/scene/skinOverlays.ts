import type * as THREE from 'three';
import { gapScan, type OpenSpan } from '../gameplay/gapScan';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { stitchSquareOffDeg } from '../gameplay/sandboxSummary';
import { PRACTICE_SETUP } from '../setup/PracticeSetup';
import { SKIN_SURFACE_Y } from '../tissue/FreeNeedlePass';
import { loadShares } from '../tissue/loadSharing';
import { StitchAges } from '../tissue/skinRelaxation';
import { GapScanView } from './GapScanView';
import { guideConsistency, IdealSuturePath } from './IdealSuturePath';
import { LandmarkLine } from './LandmarkLine';
import { PlanMarks } from './PlanMarks';
import { TissueTensionView } from './TissueTensionView';
import { UnequalEdgeMarks } from './UnequalEdgeMarks';

/** Site tension at or above this shows fat bulging in the gap scan. */
const FAT_BULGE_TENSION = 1.2;

export interface SkinOverlayDeps {
  scene: THREE.Scene;
  getSession: () => PracticeSession;
  /** Exam mode hides the ideal path. */
  exam: boolean;
  landmarkExercise: () => boolean;
  unequalExercise: () => boolean;
  /** Planned stitch sites (main.ts planning clicks). */
  plannedZ: readonly number[];
}

/**
 * Marks drawn on the skin each frame (moved out of main.ts's animation loop unchanged, 2026-12-05,
 * work order item 5): the ideal suture path, landmark line, unequal-edge marks, gap scan, tension
 * heatmap (with skin relaxation) and plan marks.
 */
export function mountSkinOverlays(deps: SkinOverlayDeps) {
  const { scene, getSession } = deps;
  // Dashed cyan ideal suture line along the wound (src/scene/IdealSuturePath.ts).
  const idealPath = new IdealSuturePath(SKIN_SURFACE_Y);
  // Landmark alignment exercise (src/gameplay/landmark.ts): a centred line the first stitch must meet.
  const landmarkLine = new LandmarkLine(SKIN_SURFACE_Y);
  // Unequal-edges exercise (src/gameplay/unequalEdges.ts): guide dots and graded bite steps.
  const unequalMarks = new UnequalEdgeMarks(SKIN_SURFACE_Y);
  // Gap scan after a finished 3-stitch session (src/gameplay/gapScan.ts); recomputed only when the stitch sites change.
  const gapScanView = new GapScanView(SKIN_SURFACE_Y);
  // Tension heatmap around each tied stitch (src/scene/TissueTensionView.ts).
  const tensionView = new TissueTensionView(SKIN_SURFACE_Y);
  // Skin that relaxes under load (tissue/skinRelaxation.ts): each tied stitch's tension fades over a minute or two.
  const stitchAges = new StitchAges();
  // Plan vs actual (src/gameplay/planVsActual.ts): spots clicked on the skin while planning.
  const planMarks = new PlanMarks(SKIN_SURFACE_Y);
  scene.add(idealPath.root, landmarkLine.root, unequalMarks.root, gapScanView.root, tensionView.root, planMarks.root);
  let scannedSites: readonly unknown[] | null = null;
  let openSpans: OpenSpan[] = [];

  const update = () => {
    const session = getSession();
    const skin = session.environment.id === 'skin';
    const siteZ = session.course.siteZ;
    idealPath.update(skin && !deps.exam, siteZ);
    idealPath.setConsistency(guideConsistency(session.freePass.passes.filter((p) => p.exit && !p.torn).map((p) => ({ entryAngleDeg: p.entryAngleDeg, squareOffDeg: stitchSquareOffDeg(p.entry, p.exit!) }))));
    landmarkLine.update(deps.landmarkExercise() && skin, siteZ);
    unequalMarks.update(deps.unequalExercise() && skin, siteZ);
    const sites = session.course.tissueSites;
    const showScan = skin && (session.course.finished || (session.sandbox && sites.length >= 2));
    if (showScan && sites !== scannedSites) {
      scannedSites = sites;
      openSpans = gapScan(sites);
    }
    gapScanView.update(showScan ? openSpans : [], siteZ, (PRACTICE_SETUP.skin.site?.tension ?? 1) >= FAT_BULGE_TENSION);
    const zs = sites.map((site) => site.siteZ);
    const shares = loadShares(zs);
    tensionView.update(sites, siteZ, skin, stitchAges.factors(zs, session.clock.secondsSoFar).map((r, i) => r * shares[i]));
    planMarks.update(deps.plannedZ, siteZ, skin);
  };
  return { update, openSpans: () => openSpans };
}
