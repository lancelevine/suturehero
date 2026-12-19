/**
 * Length of the needle's thread (0.495). It was 3.8 scene units (≈ 10 cm, 80 points): sweeping the needle about
 * 3 units from the stitch used it all up, after which the thread could only stretch (Lance's 12/18 10:42 PM recording
 * went 2.5 units out). `?threadLength=long` gives a 5.7-unit (≈ 15 cm) thread at the same point spacing; the
 * simulation costs about 0.3 ms more per frame (offline measurement). Opt-in only: in microsurgery the extra tail
 * piles up on the tray and keeps hopping slightly (GuidedThreadSettling.test.ts). Knot tying uses its own strands.
 */
export const NEEDLE_THREAD = { length: 3.8, points: 80 } as const;
export const LONG_NEEDLE_THREAD = { length: 5.7, points: 120 } as const;

export function needleThread(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): { length: number; points: number } {
  return new URLSearchParams(search).get('threadLength') === 'long' ? LONG_NEEDLE_THREAD : NEEDLE_THREAD;
}
