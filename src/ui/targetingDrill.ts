import { recordDrillResult } from './drillResults';
import type * as THREE from 'three';
import { NeedleTargetingDrill, describeTargetResult, type TargetResult } from '../gameplay/drills/needleTargeting';
import { TargetMarks } from '../scene/TargetMarks';
import { SKIN_SURFACE_Y } from '../tissue/FreeNeedlePass';

/** Needle targeting drill wiring (?exercise=targeting): target marks, grading of each finished pass, a note. */
export interface TargetingSession {
  clock: { secondsSoFar: number };
  freePass: { passes: readonly { entry: THREE.Vector3; exit: THREE.Vector3 | null }[] };
  course: { siteZ: number };
}

export function mountTargetingDrill(scene: THREE.Scene, session: TargetingSession) {
  const drill = new NeedleTargetingDrill();
  const marks = new TargetMarks(SKIN_SURFACE_Y);
  scene.add(marks.root);
  let graded = session.freePass.passes.length;
  let last: TargetResult | undefined;
  let finishedAt: number | null = null;
  let saved = '';

  /** Called each frame through the instruction line: grades new passes and returns the drill note. */
  const note = () => {
    const passes = session.freePass.passes;
    // Undo pass removes the last pass: the next new pass must still be graded (its grade stays recorded).
    graded = Math.min(graded, passes.length);
    while (graded < passes.length && passes[graded].exit) {
      const pass = passes[graded++];
      const siteZ = session.course.siteZ;
      last = drill.recordPass({ x: pass.entry.x, z: pass.entry.z + siteZ }, { x: pass.exit!.x, z: pass.exit!.z + siteZ }) ?? last;
    }
    marks.update(drill.upcoming, session.course.siteZ);
    if (drill.finished) {
      finishedAt ??= session.clock.secondsSoFar;
      const result = drill.summary(finishedAt);
      saved ||= recordDrillResult('targeting', result, finishedAt, 'Needle targeting');
      const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
      return `Targeting ${result.failed ? 'failed' : 'complete'} · ${stars} · score ${result.score} · best streak ${result.longestStreak} · ${saved} · `;
    }
    const meter = Math.round(drill.game.meter * 100);
    const lastText = last ? ` · ${describeTargetResult(last)}` : '';
    return `Targeting ${drill.index + 1}/${drill.targets.length} · in at the bright right ring, out at the left · score ${drill.game.score} · meter ${meter}%${lastText} · `;
  };

  return { drill, note };
}
