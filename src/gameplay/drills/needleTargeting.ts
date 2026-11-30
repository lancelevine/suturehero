import { SCENE_MM_PER_UNIT } from '../../setup/sceneScale';
import { WOUND_ENDS } from '../stitchOrder';
import { WOUND_X } from '../../tissue/FreeNeedlePass';
import { GameScore, type Grade, type GameSummary } from './gameScore';

/**
 * Needle targeting drill (2026-11-30, work order step 2): marked entry and exit points along the
 * wound, taken in order like notes on a highway. Each pass is graded by the worse of its entry and
 * exit errors. Thresholds are illustrative teaching values, not validated benchmarks.
 */
export const PERFECT_MM = 1;
export const GOOD_MM = 2.5;
/** Bite distance from the wound edge to each target (mm), a typical skin bite. */
export const TARGET_BITE_MM = 5;
/** Par time per target (s) for the small, capped time bonus. */
export const PAR_SECONDS_PER_TARGET = 20;
/** How many upcoming targets the highway shows. */
export const VISIBLE_AHEAD = 3;

/** A point on the skin, in scene units (x across the wound, z along it). */
export interface SkinPoint { x: number; z: number }
export interface DrillTarget { entry: SkinPoint; exit: SkinPoint }
export interface TargetResult { grade: Grade; entryMm: number; exitMm: number; multiplier: number; streak: number }

/** `count` targets evenly along the wound, entry on the right (+x) and exit on the left. */
export function createTargets(count: number, biteMm = TARGET_BITE_MM): DrillTarget[] {
  const offset = biteMm / SCENE_MM_PER_UNIT;
  const span = WOUND_ENDS.max - WOUND_ENDS.min;
  return Array.from({ length: count }, (_, i) => {
    const z = WOUND_ENDS.min + span * (i + 0.5) / count;
    return { entry: { x: WOUND_X + offset, z }, exit: { x: WOUND_X - offset, z } };
  });
}

export function gradeErrorMm(errorMm: number): Grade {
  if (errorMm <= PERFECT_MM) return 'perfect';
  if (errorMm <= GOOD_MM) return 'good';
  return 'off';
}

const distanceMm = (a: SkinPoint, b: SkinPoint) => Math.hypot(a.x - b.x, a.z - b.z) * SCENE_MM_PER_UNIT;

export class NeedleTargetingDrill {
  readonly targets: DrillTarget[];
  readonly game = new GameScore();
  readonly results: TargetResult[] = [];

  constructor(count = 6, biteMm = TARGET_BITE_MM) {
    this.targets = createTargets(count, biteMm);
  }

  get index() { return this.results.length; }
  get finished() { return this.index >= this.targets.length || this.game.failed; }
  get current(): DrillTarget | undefined { return this.finished ? undefined : this.targets[this.index]; }
  /** The current target and the next few, for the highway display. */
  get upcoming(): DrillTarget[] { return this.finished ? [] : this.targets.slice(this.index, this.index + VISIBLE_AHEAD); }

  /** Grades a completed pass (entry and exit where the needle went through the skin) against the current target. */
  recordPass(entry: SkinPoint, exit: SkinPoint): TargetResult | undefined {
    const target = this.current;
    if (!target) return undefined;
    const entryMm = distanceMm(entry, target.entry);
    const exitMm = distanceMm(exit, target.exit);
    const { grade, multiplier, streak } = this.game.record(gradeErrorMm(Math.max(entryMm, exitMm)));
    const result = { grade, entryMm, exitMm, multiplier, streak };
    this.results.push(result);
    return result;
  }

  summary(seconds: number): GameSummary {
    return this.game.summary(seconds, PAR_SECONDS_PER_TARGET * this.targets.length);
  }
}

export function describeTargetResult(result: TargetResult): string {
  const label = result.grade === 'perfect' ? 'Perfect' : result.grade === 'good' ? 'Good' : 'Off';
  const streak = result.streak >= 2 ? ` · streak ${result.streak}` : '';
  const multiplier = result.multiplier > 1 ? ` · ×${result.multiplier}` : '';
  return `${label} · in ${result.entryMm.toFixed(1)} mm, out ${result.exitMm.toFixed(1)} mm${streak}${multiplier}`;
}
