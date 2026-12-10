import { mountComplexWound } from '../scene/complexWoundView';
import { describeLimbStitches, limbClosureFinding, limbStitches } from '../gameplay/limbStitches';
import { BASE_LAYER, CASE_BUILDER } from '../tissue/anatomy';
import { describeBaseHit, siteBase } from '../environments/siteBase';
import { curvatureFor } from '../tissue/siteCurvature';
import type * as THREE from 'three';
import { describeCornerPass, gradeCornerPass } from '../gameplay/cornerStitch';
import { describeThicknessPass, sideDepths, THIN_SIDE_DROP } from '../gameplay/edgeThickness';
import { describePurseString, gradePurseString } from '../gameplay/purseString';
import { CornerFlapMarks } from '../scene/CornerFlapMarks';
import { PurseStringRing } from '../scene/PurseStringRing';
import { EllipseMarks, ELLIPSE_RATIO } from '../scene/EllipseMarks';
import { DogEarCones } from '../scene/DogEarCones';
import { crossingStitchCount, describeDogEarSites, DOG_EAR_TRAINER_RATIO, dogEarRequested, dogEarSites, dogEarSitesFinding } from '../gameplay/dogEar';
import { pageFindings } from '../gameplay/findingRegistry';
import { WOUND_ENDS } from '../gameplay/stitchOrder';
import { ApexMarks } from '../scene/ApexMarks';

/** How often the apex marks follow the environment (ms). */
const APEX_VISIBILITY_MS = 500;
import { StellateMarks } from '../scene/StellateMarks';
import { PRACTICE_SETUP, UNDERMINED_GAP_FACTOR } from '../setup/PracticeSetup';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { TISSUE_LAYERS } from '../tissue/anatomy';
import type { FreeNeedlePass, FreePassRecord } from '../tissue/FreeNeedlePass';
import { SKIN_SURFACE_Y } from '../tissue/FreeNeedlePass';
import { woundCase } from '../tissue/woundCases';
import { buriedStitchRequested, describeBuriedStitch, gradeBuriedStitch } from '../gameplay/buriedDermal';
import { activeWound } from '../tissue/woundGeometry';
import { activeChart } from '../tissue/woundChart';
import { passesInWound } from '../tissue/woundPasses';
import { describeMultiLayer, multiLayerSummary } from '../gameplay/multiLayerClosure';
import { describeTipStitch, gradeTipStitch, type PathPoint } from '../gameplay/stellateTipStitch';
import { tractPoint } from '../tissue/FreeNeedlePass';
import { mountReloadToggle } from './reloadToggle';

/** Wound shapes and wound exercises set up from the practice setup (moved out of main.ts,
 * 2026-11-28): thin edge, corner stitch, purse-string, jagged and stellate wounds, undermining.
 * Each mounts its setup toggle and marks; `notes` are registered on the instruction line. */
export interface WoundExerciseDeps {
  scene: THREE.Scene;
  tissue: { jagged: boolean; setThinSideDrop(drop: number): void; setCurvature(k: number): void };
  session: { thinSideDrop: number; freePass: FreeNeedlePass; readonly tiedPasses: readonly FreePassRecord[]; woundClosureAt(x: number, z: number): number; woundClosureAlong(v: number): number };
  onSkin: () => boolean;
}

export function mountWoundExercises({ scene, tissue, session, onSkin }: WoundExerciseDeps) {
  const thickness = mountReloadToggle({ id: 'thickness-exercise', param: 'exercise', value: 'thickness', labelOn: 'End thin-edge exercise', labelOff: 'Thin-edge exercise' });
  session.thinSideDrop = thickness ? THIN_SIDE_DROP : 0;
  tissue.setThinSideDrop(session.thinSideDrop);
  // Body-site curvature (tissue/siteCurvature.ts), behind ?siteCurvature=1.
  tissue.setCurvature(curvatureFor(PRACTICE_SETUP.skin.site?.id));
  tissue.jagged = mountReloadToggle({ id: 'jagged-wound', param: 'wound', value: 'jagged', labelOn: 'Clean cut wound', labelOff: 'Jagged laceration', title: 'Practise on a laceration with irregular edges instead of a clean cut' });
  const stellate = mountReloadToggle({ id: 'stellate-wound', param: 'wound', value: 'stellate', labelOn: 'Single cut wound', labelOff: 'Stellate wound', title: 'Practise on a star-shaped wound: extra limbs from the middle of the cut' });
  const stellateMarks = new StellateMarks(SKIN_SURFACE_Y);
  stellateMarks.root.visible = stellate;
  scene.add(stellateMarks.root);
  const ellipse = mountReloadToggle({ id: 'ellipse-wound', param: 'wound', value: 'ellipse', labelOn: 'Single cut wound', labelOff: 'Elliptical excision', title: 'Practise closing an elliptical excision: start in the middle, and watch the ends for dog-ears' });
  // Wound apex marks (scene/ApexMarks.ts): always on the skin, hidden in microsurgery.
  const apexMarks = new ApexMarks(SKIN_SURFACE_Y);
  scene.add(apexMarks.root);
  setInterval(() => { apexMarks.root.visible = onSkin(); }, APEX_VISIBILITY_MS);
  // Dog-ear trainer (gameplay/dogEar.ts): a short 2:1 ellipse whose ends must be sewn flat.
  // Chosen in the case builder's wound list (ui/caseBuilder.ts), not a separate button.
  const dogEarTrainer = new URLSearchParams(location.search).get('wound') === 'dogear';
  const ellipseMarks = new EllipseMarks(SKIN_SURFACE_Y, dogEarTrainer ? DOG_EAR_TRAINER_RATIO : ELLIPSE_RATIO);
  ellipseMarks.root.visible = ellipse || dogEarTrainer;
  scene.add(ellipseMarks.root);
  const dogEarsOn = dogEarRequested();
  // Generated complex wound (woundShape=…): one skin surface with the wound cut in, rebuilt when the skin shape changes.
  let complexWound: ReturnType<typeof mountComplexWound> = null;
  // A failure here must not stop the practice page from starting.
  try { complexWound = mountComplexWound(scene, location.search, () => session.tiedPasses, { closureAt: (x, z) => session.woundClosureAt(x, z), closureAlong: (v) => session.woundClosureAlong(v) }); } catch (error) { console.warn('[woundShape]', error); }
  if (complexWound) setInterval(() => { complexWound.group.visible = onSkin(); complexWound.update(); }, APEX_VISIBILITY_MS);
  const dogEarCones = new DogEarCones(SKIN_SURFACE_Y, WOUND_ENDS);
  scene.add(dogEarCones.root);
  // Every free end of the wound in use: the straight wound's two, or each generated limb's (unified wound model).
  const dogEarState = () => dogEarSites(activeChart(), session.freePass.passes, dogEarTrainer ? DOG_EAR_TRAINER_RATIO : ellipse ? ELLIPSE_RATIO : null, complexWound?.layout.kind === 'stellate');
  if (dogEarsOn) setInterval(() => {
    dogEarCones.root.visible = onSkin();
    dogEarCones.place(dogEarState());
  }, APEX_VISIBILITY_MS);
  /** Completed stitches across the wound, entry and exit in mm on the skin (for gameplay/limbStitches.ts). */
  const crossingMm = () => {
    const toMm = (v: { x: number; z: number }) => [v.x * SCENE_MM_PER_UNIT, v.z * SCENE_MM_PER_UNIT] as const;
    return session.freePass.passes.filter((p) => p.crossesWound && p.exit).map((p) => ({ entry: toMm(p.entry), exit: toMm(p.exit!) }));
  };
  /** Stellate tip stitch (gameplay/stellateTipStitch.ts): every finished pass's needle path in mm, depth below the skin. */
  const TIP_PATH_SAMPLES = 32;
  const tipStitchGrade = () => {
    if (!complexWound) return null;
    const finished = session.freePass.passes.filter((p) => p.exit && p.tract.exitAngle !== null);
    const path: PathPoint[] = finished.flatMap((p) => Array.from({ length: TIP_PATH_SAMPLES + 1 }, (_, i) => {
      const point = tractPoint(p.tract, (p.tract.exitAngle! * i) / TIP_PATH_SAMPLES);
      return { x: point.x * SCENE_MM_PER_UNIT, z: point.z * SCENE_MM_PER_UNIT, depthMm: (SKIN_SURFACE_Y - point.y) * SCENE_MM_PER_UNIT };
    }));
    const skinPoints = finished.flatMap((p) => [p.entry, p.exit!]).map((v) => ({ x: v.x * SCENE_MM_PER_UNIT, z: v.z * SCENE_MM_PER_UNIT }));
    const dermisMm = { top: (SKIN_SURFACE_Y - TISSUE_LAYERS.dermis.top) * SCENE_MM_PER_UNIT, bottom: (SKIN_SURFACE_Y - TISSUE_LAYERS.dermis.bottom) * SCENE_MM_PER_UNIT };
    return gradeTipStitch(complexWound.layout, path, skinPoints, dermisMm);
  };
  // Generated or fixed wound: limb closure in the scorecard (gameplay/limbStitches.ts).
  pageFindings.register(() => {
    if (!complexWound) return null;
    return limbClosureFinding(limbStitches(complexWound.layout, crossingMm()), complexWound.layout.limbs.length);
  });
  if (dogEarsOn) pageFindings.register(() => dogEarSitesFinding(dogEarState(), SCENE_MM_PER_UNIT, crossingStitchCount(passesInWound(activeChart(), session.freePass.passes))));
  const undermined = !!PRACTICE_SETUP.skin.undermined;
  mountReloadToggle({ id: 'undermine', param: 'undermined', value: '1', labelOn: 'Undo undermining', labelOff: 'Undermine edges', title: 'Free the wound edges before closing: they come together under less tension' });
  const purse = mountReloadToggle({ id: 'purse-exercise', param: 'exercise', value: 'purse', labelOn: 'End purse-string', labelOff: 'Purse-string exercise' });
  const purseRing = new PurseStringRing(SKIN_SURFACE_Y);
  purseRing.root.visible = purse;
  scene.add(purseRing.root);
  const corner = mountReloadToggle({ id: 'corner-exercise', param: 'exercise', value: 'corner', labelOn: 'End corner exercise', labelOff: 'Corner stitch exercise' });
  const cornerMarks = new CornerFlapMarks(SKIN_SURFACE_Y);
  cornerMarks.root.visible = corner;
  scene.add(cornerMarks.root);

  const lastPass = () => session.freePass.passes.at(-1);
  const buriedStitch = buriedStitchRequested();
  const notes = {
    thickness: () => {
      if (!thickness || !onSkin()) return '';
      const last = lastPass();
      if (!last?.exit) return 'Thin-edge exercise: the left edge is about 1 mm thinner · take the bite deeper on that side so the edges sit level';
      return describeThicknessPass(sideDepths(last.tract, (x) => SKIN_SURFACE_Y - (x < 0 ? THIN_SIDE_DROP : 0)), SCENE_MM_PER_UNIT);
    },
    ellipse: () => {
      if (!onSkin()) return '';
      if (dogEarsOn) return describeDogEarSites(dogEarState(), SCENE_MM_PER_UNIT, crossingStitchCount(passesInWound(activeChart(), session.freePass.passes)));
      return ellipse ? 'Elliptical excision: first stitch in the middle, then halve the gaps · keep bites even toward the ends (purple rings) so no dog-ear forms' : '';
    },
    // Case builder (environments/siteBase.ts): a bite reaching the base layer (muscle, tendon or bone).
    base: () => {
      if (!CASE_BUILDER || !onSkin()) return '';
      const pass = session.freePass.current ?? lastPass();
      return pass && SKIN_SURFACE_Y - pass.depth <= BASE_LAYER.top ? describeBaseHit(siteBase(PRACTICE_SETUP.skin.site?.id)) : '';
    },
    // Generated wound (woundShape=…): stitches per limb, gaps, and edge shift along the cut (gameplay/limbStitches.ts).
    limbs: () => {
      if (!complexWound || !onSkin()) return '';
      const crossing = crossingMm();
      if (!crossing.length) {
        // A hand-designed case (tissue/woundCases.ts) shows its teaching point until the first stitch.
        const fixed = woundCase(complexWound.layout.caseId ?? null);
        if (fixed) return `${fixed.title}: ${fixed.note}`;
        if (complexWound.layout.straight) return 'Straight wound, single cut surface (woundSurface=cut, preview): free stitching only · the guided exercise uses the standard pad';
        return 'Generated wound: stitch across each limb, then tie and finish each stitch · the guided exercise uses the straight wound (open with scene=pad)';
      }
      return describeLimbStitches(limbStitches(complexWound.layout, crossing), complexWound.layout.limbs.length);
    },
    // Buried dermal stitch (gameplay/buriedDermal.ts, ?buriedStitch=1).
    buried: () => {
      if (!buriedStitch || !onSkin()) return '';
      const sideOf = (p: { x: number; z: number }) => activeWound()?.(p.x, p.z).side ?? (p.x < 0 ? 'left' : 'right');
      const passes = session.freePass.passes;
      const buried = describeBuriedStitch(gradeBuriedStitch(passes, sideOf, TISSUE_LAYERS.dermis, SKIN_SURFACE_Y, SCENE_MM_PER_UNIT));
      // Multi-layer closure (gameplay/multiLayerClosure.ts): deep layer first, skin stitches over buried ones.
      const layers = describeMultiLayer(multiLayerSummary(passes, (p) => activeChart().toWound(p.x, p.z).v * SCENE_MM_PER_UNIT));
      return layers ? `${buried} · ${layers}` : buried;
    },
    tipStitch: () => {
      if (!onSkin()) return '';
      const grade = tipStitchGrade();
      return grade ? describeTipStitch(grade) : '';
    },
    stellate: () => (stellate && onSkin() ? 'Stellate wound: close each limb tip with a corner stitch first, then the limbs and main cut with simple stitches' : ''),
    undermined: () => (undermined && onSkin() ? `Edges undermined · the wound closes under ${Math.round((1 - UNDERMINED_GAP_FACTOR) * 100)}% less pull` : ''),
    purse: () => (purse && onSkin() ? describePurseString(gradePurseString(session.freePass.passes.filter((p) => p.exit).map((p) => ({ entry: p.entry, exit: p.exit! })))) : ''),
    corner: () => {
      if (!corner || !onSkin()) return '';
      const last = lastPass();
      if (!last?.exit) return 'Corner stitch: enter the skin on the left, pass horizontally through the flap tip (purple dot) in the dermis, and come back out on the left';
      return describeCornerPass(gradeCornerPass(last.tract, last.entry, last.exit, SKIN_SURFACE_Y, TISSUE_LAYERS.dermis));
    },
  };
  return { notes };
}
