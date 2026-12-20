/**
 * Suture memory (Lance, 2026-12-05; on by default since 0.544, `?sutureMemory=0` turns it off). Monofilament keeps the coil it had in the
 * packet: at rest the needle's thread lies in loose curls (centimetre scale) instead of relaxing
 * straight. Prolene and nylon have high memory, Monocryl less, braided silk none. The curl relaxes
 * with use (each completed pass), as handling straightens real suture. Applied only to the needle's
 * working thread (SutureModel.strand), never to the knot strands. Illustrative values, not measured.
 */
/** Memory share per material (1 = full packet curl, 0 = none). */
export const SUTURE_MEMORY: Readonly<Record<string, number>> = { prolene: 1, nylon: 0.9, monocryl: 0.5, silk: 0 };
/** Packet curl radius at full memory (scene units; 27 mm per unit, ≈ 15 mm). */
export const PACKET_CURL_RADIUS = 0.55;
/** Memory kept after each completed pass (handling straightens the thread). */
export const MEMORY_KEPT_PER_PASS = 0.8;

/** On by default in the browser since 0.544 (`?sutureMemory=0` turns it off); off in unit tests unless `?sutureMemory=1`. */
export function sutureMemoryRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '', browserDefault = typeof window !== 'undefined') {
  const value = new URLSearchParams(search).get('sutureMemory');
  return value === '1' || (browserDefault && value !== '0');
}

/** Memory share left for a material after a number of completed passes. */
export function memoryShare(materialId: string, passes: number) {
  return (SUTURE_MEMORY[materialId] ?? 0) * Math.pow(MEMORY_KEPT_PER_PASS, Math.max(0, passes));
}

/**
 * Rest offset of a middle point from its neighbours' midpoint (the sagitta of the curl), for a
 * neighbour spacing `span`: span²/(8R) for the circle of radius R through both neighbours, scaled by
 * the memory share. 0 when there is no memory.
 */
export function restSagitta(span: number, share: number, radius = PACKET_CURL_RADIUS) {
  if (share <= 0) return 0;
  return ((span * span) / (8 * radius)) * share;
}
