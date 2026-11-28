/** Thread that stretches (roadmap). Monofilaments stretch under load and spring back when released,
 * so a knot snugged with the strand pulled very hard sits a little looser afterwards. Uses the knot
 * model's peak strand demand (relative, not a force); braided silk barely stretches. */
export const HARD_SNUG_DEMAND = 0.45;
const BRAIDED = new Set(['silk']);

export function stretchedKnot(materialId: string, peakDemand: number, seated: boolean) {
  return seated && !BRAIDED.has(materialId) && peakDemand > HARD_SNUG_DEMAND;
}

export const STRETCH_NOTE = 'Snugged with the monofilament pulled hard: it springs back, so this knot will sit a little looser · snug firmly but without stretching the thread';
