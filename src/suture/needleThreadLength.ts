/**
 * Length of the needle's thread (0.495). It was 3.8 scene units (≈ 10 cm, 80 points): sweeping the needle about
 * 3 units from the stitch used it all up, after which the thread could only stretch (Lance's 12/18 10:42 PM recording
 * went 2.5 units out). Since 0.496 the thread is 5.7 units (≈ 15 cm) at the same point spacing; the simulation costs
 * about 0.3 ms more per frame (offline measurement). (In 0.495 it was opt-in: in microsurgery the extra tail piled
 * on the tray and kept hopping until resting-thread smoothing was turned on there too.) `?threadLength=short`
 * restores the old thread. Knot tying uses its own strands.
 */
export const NEEDLE_THREAD = { length: 5.7, points: 120 } as const;
export const SHORT_NEEDLE_THREAD = { length: 3.8, points: 80 } as const;

export function needleThread(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): { length: number; points: number } {
  return new URLSearchParams(search).get('threadLength') === 'short' ? SHORT_NEEDLE_THREAD : NEEDLE_THREAD;
}
