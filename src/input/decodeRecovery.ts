// Decode recovery after a marker is lost (Lance, 2026-12-12: with the OV9281s, markers clearly in
// view went unrecognised for up to ~1.4 s while optical flow still reported a stale marker, so
// decoding stayed slow and searched a predicted region). If no decode has found a marker for
// DECODE_STALE_RECOVERY_MS, decode at the fast interval and over the whole image until one does.
// `?decodeRecovery=off` restores the old behaviour.

/** No successful decode for this long (ms) counts as lost, whatever optical flow says. */
export const DECODE_STALE_RECOVERY_MS = 200;

export function decodeRecoveryEnabled(search: string): boolean {
  return new URLSearchParams(search).get('decodeRecovery') !== 'off';
}

/** Whether decoding should run in recovery mode (fast, full frame). */
export function decodeStale(now: number, lastFoundAt: number, enabled: boolean): boolean {
  return enabled && now - lastFoundAt > DECODE_STALE_RECOVERY_MS;
}
