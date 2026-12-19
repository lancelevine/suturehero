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

/**
 * How many recently seen but undecoded markers the decode worker re-checks each decode, each in a small crop of
 * its own (build 0.519; was 3). Lance's 1:13 PM recording: optical flow keeps re-hinting misreads (IDs 37, 42) and
 * old forceps faces, which took all 3 places, so the needle driver's markers were rarely re-checked and live decodes
 * missed them ~70% of the time. Offline on that recording's camera 1 frames, with three such hints first, the driver
 * was decoded in 35 of 50 frames with 3 places and 50 of 50 with 8, at about the same cost. `?decodeRecoverySlots=3`
 * restores the old number.
 */
export const DECODE_RECOVERY_SLOTS = 8;
/** The most places allowed from the URL. */
export const MAX_DECODE_RECOVERY_SLOTS = 16;

export function decodeRecoverySlots(search: string): number {
  const requested = Number(new URLSearchParams(search).get('decodeRecoverySlots'));
  if (!Number.isInteger(requested) || requested < 1) return DECODE_RECOVERY_SLOTS;
  return Math.min(MAX_DECODE_RECOVERY_SLOTS, requested);
}
