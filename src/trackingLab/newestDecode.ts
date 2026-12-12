/** Summarises a camera's newest marker decode for tracking recordings (region searched, age in ms, ids found). */
export interface DecodeWorkerState {
  lastResultAt: number;
  lastDetectedIds: number[];
}

export function newestDecode(workers: DecodeWorkerState[], now: number, region?: string): { region?: string; ageMs: number | null; ids: number[] } {
  let newest: DecodeWorkerState | undefined;
  for (const worker of workers) {
    if (Number.isFinite(worker.lastResultAt) && (!newest || worker.lastResultAt > newest.lastResultAt)) newest = worker;
  }
  if (!newest) return { region, ageMs: null, ids: [] };
  return { region, ageMs: Math.round(now - newest.lastResultAt), ids: [...newest.lastDetectedIds] };
}
