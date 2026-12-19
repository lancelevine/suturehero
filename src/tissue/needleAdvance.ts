/**
 * How a needle in the tissue advances (0.487, Lance: "I can't pass the needle all the way through. It
 * gets held up"). By default it follows whichever fits the hand better: the driver's turn about the
 * needle's curve, or how far along the curve the hand has carried the grip. `?needleAdvance=rotation`
 * restores the old turn-only behaviour.
 */
export function gripAdvanceEnabled(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('needleAdvance') !== 'rotation';
}
