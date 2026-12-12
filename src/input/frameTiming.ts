// Timing limits shared by camera 1 and camera 2 frame processing (camera1Frames.ts,
// secondCameraFrames.ts). Values unchanged from when they were inline (2026-12-12).

/** With no flow result for this long (ms), decode runs at its faster recovery rate. */
export const FLOW_STALE_RECOVERY_MS=120;
/** When flow finds no markers, the next decode is due at most this long after (ms). */
export const DECODE_RECOVERY_INTERVAL_MS=65;
/** Decoded markers older than this (ms since capture) are not added to the stereo frame buffer. */
export const STEREO_PUSH_MAX_AGE_MS=180;
/** A decode result younger than this (ms since capture) may re-seed optical flow and restore lost IDs. */
export const DECODE_RECOVERY_MAX_AGE_MS=300;
