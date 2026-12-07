/**
 * Wound chart (unified wound model, Lance 2026-12-07): maps a point on the skin to wound coordinates and back.
 * u is the signed distance across the nearest cut (negative on the left, like x for the straight wound) and v the
 * distance along the cuts, so the existing straight-wound physics and scoring (written for a wound on x = 0 running
 * along z) can work on any wound by running in (u, v). The straight wound's chart is the identity.
 *
 * Limbs are laid end to end along v in order (limb 0 first), centred on v = 0; a stellate wound's limbs are
 * therefore separate stretches of v, so stitches on neighbouring limbs near the centre appear further apart in v
 * than on the skin (approximation). Far from the cuts the nearest cut can jump; the chart is meant for the skin near
 * the wound. Scene units.
 */
import { nearestCut, type WoundLayout } from './woundLayout';

export interface WoundPoint { u: number; v: number; limb: number }

export interface WoundChart {
  /** True for the straight practice wound (identity chart). */
  readonly straight: boolean;
  toWound(x: number, z: number): WoundPoint;
  toWorld(u: number, v: number): { x: number; z: number };
  /** Unit direction along the cut at wound position v (world x, z). */
  tangentAt(v: number): readonly [number, number];
}

export const STRAIGHT_CHART: WoundChart = {
  straight: true,
  toWound: (x, z) => ({ u: x, v: z, limb: 0 }),
  toWorld: (u, v) => ({ x: u, z: v }),
  tangentAt: () => [0, 1],
};

export function chartForLayout(layout: WoundLayout, mmPerUnit: number): WoundChart {
  const limbs = layout.limbs.map(({ points }) => {
    const cumulative = [0];
    for (let i = 1; i < points.length; i++) cumulative.push(cumulative[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    return { points, cumulative, length: cumulative[cumulative.length - 1] };
  });
  const total = limbs.reduce((sum, limb) => sum + limb.length, 0);
  const offsets: number[] = [];
  let running = -total / 2;
  for (const limb of limbs) { offsets.push(running); running += limb.length; }
  /** The limb and point (mm) at wound position v (mm), with the segment direction. */
  const locate = (vMm: number) => {
    let index = limbs.length - 1;
    for (let k = 0; k < limbs.length; k++) if (vMm < offsets[k] + limbs[k].length) { index = k; break; }
    const limb = limbs[index];
    const s = Math.min(limb.length, Math.max(0, vMm - offsets[index]));
    let i = 1;
    while (i < limb.points.length - 1 && limb.cumulative[i] < s) i++;
    const [ax, az] = limb.points[i - 1];
    const [bx, bz] = limb.points[i];
    const segment = limb.cumulative[i] - limb.cumulative[i - 1] || 1e-9;
    const t = (s - limb.cumulative[i - 1]) / segment;
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / segment, tz: (bz - az) / segment };
  };
  return {
    straight: false,
    toWound(x, z) {
      const near = nearestCut(layout, x * mmPerUnit, z * mmPerUnit);
      const [tx, tz] = near.tangent;
      // Normal pointing to the right of the cut's direction, so that u matches x for a cut running along +z.
      const u = (x * mmPerUnit - near.point[0]) * tz - (z * mmPerUnit - near.point[1]) * tx;
      return { u: u / mmPerUnit, v: (offsets[near.limb] + near.along * limbs[near.limb].length) / mmPerUnit, limb: near.limb };
    },
    toWorld(u, v) {
      const at = locate(v * mmPerUnit);
      return { x: (at.x + u * mmPerUnit * at.tz) / mmPerUnit, z: (at.z - u * mmPerUnit * at.tx) / mmPerUnit };
    },
    tangentAt(v) {
      const at = locate(v * mmPerUnit);
      return [at.tx, at.tz];
    },
  };
}

/** `woundModel=chart` turns the unified wound model on (off by default until its checks pass; ROADMAP step 1). */
export function woundModelRequested(search: string) {
  return new URLSearchParams(search).get('woundModel') === 'chart';
}

/** The chart in use: set by a generated wound when the unified wound model is on; the straight chart otherwise. */
let active: WoundChart = STRAIGHT_CHART;
export function setActiveChart(chart: WoundChart | null) {
  active = chart ?? STRAIGHT_CHART;
}
export function activeChart(): WoundChart {
  return active;
}

/**
 * Applies a straight-wound deformation (written for a wound on x = 0 along z) to a world point through the chart:
 * world → wound coordinates → deform → world. Height (y) is passed through. The identity chart skips the mapping.
 */
export function deformThroughChart<T extends { x: number; y: number; z: number }>(
  chart: WoundChart,
  point: T,
  deform: (u: number, y: number, v: number) => { x: number; y: number; z: number },
) {
  if (chart.straight) return deform(point.x, point.y, point.z);
  const w = chart.toWound(point.x, point.z);
  const d = deform(w.u, point.y, w.v);
  const back = chart.toWorld(d.x, d.z);
  return { x: back.x, y: d.y, z: back.z };
}
