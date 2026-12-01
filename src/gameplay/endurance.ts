import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';

/**
 * Endurance mode (roadmap, 2026-11-28): a long run of stitches, showing how precision drifts from
 * the first passes to the last (entry/exit symmetry, mm), and tip tremor (mm RMS, approximate) per pass
 * (2026-12-01). Speed is in Skill Analysis.
 */
export const ENDURANCE_GOAL = 20;
/** Passes averaged at each end of the run. */
const WINDOW = 5;

export function describeEndurance(passes: ReadonlyArray<{ entryEdge: number; exitEdge: number | null }>, tremorPerPass: readonly number[] = []) {
  const symmetry = passes.filter((p) => p.exitEdge !== null).map((p) => Math.abs(p.entryEdge - p.exitEdge!) * SCENE_MM_PER_UNIT);
  const head = `Endurance: ${symmetry.length}/${ENDURANCE_GOAL} passes`;
  if (symmetry.length < WINDOW * 2) return `${head} · precision drift shows after ${WINDOW * 2}`;
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const first = mean(symmetry.slice(0, WINDOW));
  const last = mean(symmetry.slice(-WINDOW));
  const change = last - first;
  const trend = Math.abs(change) < 0.2 ? 'steady' : change > 0 ? 'getting worse' : 'improving';
  return `${head} · symmetry ${first.toFixed(1)} → ${last.toFixed(1)} mm (${trend})${tremorDrift(tremorPerPass)}`;
}

/** Tremor change below this (mm RMS) between the first and last passes reads as steady. */
export const TREMOR_STEADY_MM = 0.02;

function tremorDrift(values: readonly number[]) {
  if (values.length < WINDOW * 2) return '';
  const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const first = mean(values.slice(0, WINDOW));
  const last = mean(values.slice(-WINDOW));
  const change = last - first;
  const trend = Math.abs(change) < TREMOR_STEADY_MM ? 'steady' : change > 0 ? 'getting worse' : 'improving';
  return ` · tremor ${first.toFixed(2)} → ${last.toFixed(2)} mm (${trend})`;
}

/** Tremor (mm RMS) over each pass: the session tremor added between one finished pass and the next. */
export class EnduranceTremor {
  readonly perPass: number[] = [];
  private passes = 0;
  private last = { sumSq: 0, count: 0 };

  /** Call every frame with the finished pass count and `SkillRecorder.tremorTotals()`. */
  update(passCount: number, totals: { sumSq: number; count: number }) {
    if (passCount < this.passes || totals.count < this.last.count) this.reset();
    if (passCount > this.passes) {
      const count = totals.count - this.last.count;
      if (count > 0) this.perPass.push(Math.sqrt((totals.sumSq - this.last.sumSq) / count));
      this.passes = passCount;
      this.last = { ...totals };
    }
    return this.perPass;
  }

  reset() {
    this.perPass.length = 0;
    this.passes = 0;
    this.last = { sumSq: 0, count: 0 };
  }
}
