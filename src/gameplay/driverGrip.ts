import { CRUSH_OPENNESS } from './crushScore';

/** Driver grip force (roadmap). From the needle driver's sensed jaw opening while it holds the
 * needle in tissue: too open and the needle can spin mid-bite; squeezed fully shut on a fine
 * (microsurgery) needle, it can bend. Only with a jaw sensor; openings are not forces. */
export const LOOSE_OPENNESS = 0.3;

export function driverGripWarning(opts: { sensed: boolean; holdingNeedle: boolean; inTissue: boolean; openness: number; fineNeedle: boolean }) {
  if (!opts.sensed || !opts.holdingNeedle || !opts.inTissue) return '';
  if (opts.openness >= LOOSE_OPENNESS) return 'Driver grip loose · the needle may spin in the jaws · close the driver a little more';
  if (opts.fineNeedle && opts.openness <= CRUSH_OPENNESS) return 'Driver clamped hard on a fine needle · it can bend · ease the grip';
  return '';
}
