/** Setup check before each session (roadmap). With camera tracking on, reports which instruments'
 * markers are not being seen, and which are seen by only one camera when stereo is expected.
 * Lighting and lens smudges are not detected. */
export const STALE_MS = 500;

export interface SeenState { seenAgoMs: number | null; stereo: boolean }

export function setupCheck(instruments: Record<string, SeenState>, expectStereo: boolean, names: Record<string, string>) {
  const missing = Object.entries(instruments).filter(([, s]) => s.seenAgoMs === null || s.seenAgoMs > STALE_MS).map(([id]) => names[id] ?? id);
  const mono = expectStereo ? Object.entries(instruments).filter(([, s]) => s.seenAgoMs !== null && s.seenAgoMs <= STALE_MS && !s.stereo).map(([id]) => names[id] ?? id) : [];
  return { ok: !missing.length && !mono.length, missing, mono };
}

export function describeSetupCheck(r: ReturnType<typeof setupCheck>) {
  if (r.ok) return '';
  const parts = [r.missing.length ? `not seen: ${r.missing.join(', ')}` : '', r.mono.length ? `seen by one camera only: ${r.mono.join(', ')}` : ''].filter(Boolean);
  return `Setup check · ${parts.join(' · ')} · bring the markers into view of the camera${r.mono.length ? 's' : ''}`;
}
