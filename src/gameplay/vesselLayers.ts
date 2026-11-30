/**
 * Vessel wall layers (2026-11-30, work order step 8). A vessel wall is, from outside in, adventitia, media and
 * intima. A correct microvascular bite goes through the full thickness of the near wall, catching the intima;
 * a bite that stops in the adventitia or media misses the intima and can lift an intimal flap (a thrombosis
 * risk). The guided pass is a circle of `radius` about `centreY` (as in backWallCatch.ts), so the deepest point
 * of the bite is centreY − radius, compared with the near (top) wall's layers. Layer shares of the wall are
 * illustrative teaching values, not measured anatomy. Scene units; approximate.
 */
import { BACK_WALL_WARNING, catchesBackWall } from './backWallCatch';

export type VesselLayer = 'adventitia' | 'media' | 'intima';
/** Share of the wall thickness, from the outside in (illustrative). */
export const LAYER_SHARE: Readonly<Record<VesselLayer, number>> = { adventitia: 0.3, media: 0.6, intima: 0.1 };

export type LayerVerdict = 'no purchase' | 'adventitia only' | 'missed intima' | 'full thickness';
export interface LayerResult { verdict: LayerVerdict; deepest: VesselLayer | null; caughtIntima: boolean }

export function vesselLayers(pass: { centreY: number; radius: number }, vessel: { centerY: number; innerRadius: number; outerRadius: number }): LayerResult {
  const deepestY = pass.centreY - pass.radius;
  const outer = vessel.centerY + vessel.outerRadius;
  const inner = vessel.centerY + vessel.innerRadius;
  if (deepestY >= outer) return { verdict: 'no purchase', deepest: null, caughtIntima: false };
  if (deepestY < inner) return { verdict: 'full thickness', deepest: 'intima', caughtIntima: true };
  // Depth into the wall as a share of its thickness, from the outside.
  const share = (outer - deepestY) / (outer - inner);
  if (share <= LAYER_SHARE.adventitia) return { verdict: 'adventitia only', deepest: 'adventitia', caughtIntima: false };
  if (share <= LAYER_SHARE.adventitia + LAYER_SHARE.media) return { verdict: 'missed intima', deepest: 'media', caughtIntima: false };
  // Into the intima but not through it: the needle point is in the inner layer, so count it as caught.
  return { verdict: 'full thickness', deepest: 'intima', caughtIntima: true };
}

export const LAYER_NOTES: Readonly<Record<LayerVerdict, string>> = {
  'no purchase': '',
  'adventitia only': 'Bite in the adventitia only: it will pull out on tying · go through the full wall',
  'missed intima': 'Intima missed: the bite stops in the media and can lift an intimal flap · take the full wall thickness',
  'full thickness': '',
};

/** The bite note during a vessel pass: a back-wall catch first (backWallCatch.ts), otherwise the layer check. */
export function vesselBiteNote(pass: { centreY: number; radius: number }, vessel: { centerY: number; innerRadius: number; outerRadius: number }, lumenHeight = 1) {
  if (catchesBackWall(pass, vessel, lumenHeight)) return { backWall: true, text: BACK_WALL_WARNING };
  return { backWall: false, text: LAYER_NOTES[vesselLayers(pass, vessel).verdict] };
}
