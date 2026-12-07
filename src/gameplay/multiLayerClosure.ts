/**
 * Multi-layer closure (roadmap, first version 2026-12-07, with `?buriedStitch=1`): buried dermal stitches first,
 * then the skin layer over them. Scored from the order and placement of the passes only: whether every buried
 * stitch came before the first skin stitch, and how many skin stitches have a buried stitch within
 * SUPPORT_RANGE_MM along the wound under them. The tension the deep layer takes off the skin is NOT simulated;
 * this is placement feedback, approximate and not validated.
 */
import type { FreePassRecord } from '../tissue/FreeNeedlePass';

/** A skin stitch counts as supported when a buried stitch lies within this distance along the wound (mm). */
export const SUPPORT_RANGE_MM = 8;

type Pass = Pick<FreePassRecord, 'entry' | 'exit' | 'entryWall' | 'exitWall' | 'crossesWound' | 'order' | 'torn'>;

export interface MultiLayerSummary {
  buried: number;
  skin: number;
  /** Every buried stitch was placed before the first skin stitch. */
  deepFirst: boolean;
  /** Skin stitches with a buried stitch under them (within SUPPORT_RANGE_MM along the wound). */
  supported: number;
}

/** `alongMm`: a point's position along the wound in mm (z for the straight wound). Null with no buried stitch. */
export function multiLayerSummary(passes: readonly Pass[], alongMm: (p: { x: number; z: number }) => number): MultiLayerSummary | null {
  const done = passes.filter((p) => p.exit && !p.torn);
  const wall = done.filter((p) => p.entryWall && p.exitWall);
  // A buried stitch is a pair of consecutive wall bites; its place is the middle of the pair.
  const buried: { order: number; along: number }[] = [];
  for (let i = 0; i + 1 < wall.length; i += 2) {
    const along = (alongMm(wall[i].entry) + alongMm(wall[i + 1].exit!)) / 2;
    buried.push({ order: wall[i + 1].order ?? 0, along });
  }
  if (!buried.length) return null;
  const skin = done.filter((p) => !p.entryWall && !p.exitWall && p.crossesWound);
  const skinAlong = skin.map((p) => (alongMm(p.entry) + alongMm(p.exit!)) / 2);
  const firstSkin = Math.min(...skin.map((p) => p.order ?? 0));
  return {
    buried: buried.length,
    skin: skin.length,
    deepFirst: buried.every((b) => b.order < firstSkin),
    supported: skinAlong.filter((s) => buried.some((b) => Math.abs(b.along - s) <= SUPPORT_RANGE_MM)).length,
  };
}

export function describeMultiLayer(summary: MultiLayerSummary | null) {
  if (!summary) return '';
  const parts = [`Layers: ${summary.buried} buried, ${summary.skin} skin`];
  if (summary.skin) {
    parts.push(summary.deepFirst ? 'deep layer first ✓' : 'place the buried (deep) stitches before the skin stitches');
    parts.push(`${summary.supported} of ${summary.skin} skin stitches over a buried stitch`);
  } else {
    parts.push('now close the skin over the buried stitches');
  }
  return `${parts.join(' · ')} · placement only, tension not simulated`;
}
