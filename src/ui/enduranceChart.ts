import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { renderSparkline } from './sparkline';

/** Endurance drift graphs (roadmap: endurance mode, 2026-12-01): per-pass precision (entry/exit
 * symmetry), tremor and time as small line charts under the instruction line during an endurance
 * run. Approximate values from the practice scene. */
export interface EnduranceSeries {
  passes: ReadonlyArray<{ entryEdge: number; exitEdge: number | null }>;
  tremorPerPass: readonly number[];
  secondsPerPass: readonly number[];
}

/** How often the graphs refresh (ms). */
export const ENDURANCE_CHART_REFRESH_MS = 1000;

export function symmetrySeries(passes: EnduranceSeries['passes']) {
  return passes.filter((p) => p.exitEdge !== null).map((p) => Math.abs(p.entryEdge - p.exitEdge!) * SCENE_MM_PER_UNIT);
}

export function mountEnduranceChart(after: Element, series: () => EnduranceSeries | null) {
  const box = document.createElement('div');
  box.className = 'endurance-chart';
  box.setAttribute('aria-label', 'Endurance drift');
  box.hidden = true;
  after.after(box);
  let lastKey = '';
  setInterval(() => {
    const data = series();
    box.hidden = !data;
    if (!data) return;
    const symmetry = symmetrySeries(data.passes);
    const key = JSON.stringify([symmetry.length, data.tremorPerPass.length, data.secondsPerPass.length]);
    if (key === lastKey) return;
    lastKey = key;
    box.replaceChildren();
    renderSparkline(box, 'Symmetry', symmetry, (v) => `${v.toFixed(1)} mm`);
    renderSparkline(box, 'Tremor', data.tremorPerPass, (v) => `${v.toFixed(2)} mm`);
    renderSparkline(box, 'Time', data.secondsPerPass, (v) => `${v.toFixed(0)} s`);
  }, ENDURANCE_CHART_REFRESH_MS);
  return box;
}
