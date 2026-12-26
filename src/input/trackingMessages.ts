import {recordedInput} from '../trackingLab/runtime';
/**
 * Messages from the camera tracking code (`src/tracking.ts`) to the practice
 * scene (`src/main.ts`) and the calibration preview.
 *
 * When tracking runs inside the practice page, messages are window
 * CustomEvents named after their `type`. When it runs as its own page
 * (`tracking.html`), they are sent with `postMessage` to the parent window
 * (or to itself when there is no parent), restricted to the same origin.
 *
 * Receivers must validate everything: use the `parse…` functions below.
 */

export const TRACKED_INSTRUMENTS = ['needleDriver', 'forceps', 'scissors'] as const;
export type TrackedInstrument = (typeof TRACKED_INSTRUMENTS)[number];

export const TRACKING_MESSAGE = {
  pose: 'suturehero:tracking-pose',
  jawOpening: 'suturehero:jaw-opening',
  status: 'suturehero:tracking-status',
  fps: 'suturehero:tracking-fps',
  gyro: 'suturehero:gyro',
} as const;

/** Instrument pose in practice-scene units, as last rendered by tracking. */
export interface TrackingPoseMessage {
  type: typeof TRACKING_MESSAGE.pose;
  instrument: TrackedInstrument;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  /** Date.now() when sent. */
  seenAt: number;
  /**
   * Position is the instrument's real tip in the shared stereo workspace
   * (calibrated tip, src/input/sharedTipFrame.ts): place it as is, with no
   * per-instrument offset, so instruments whose tips touch also touch in the scene.
   */
  shared?: boolean;
  /** With `shared`: practice-scene units per real millimetre, so the simulator can use real distances (grasp reach). */
  unitsPerMm?: number;
}

/** Jaw opening from 0 (closed) to 1 (open). */
/** One gyro reading from a jaw board with a motion sensor (input/gyroFusion.ts): board axes, rad/s. */
export interface GyroMessage {
  type: typeof TRACKING_MESSAGE.gyro;
  instrument: TrackedInstrument;
  gyro: [number, number, number];
  boardMs: number;
}
export interface JawOpeningMessage {
  type: typeof TRACKING_MESSAGE.jawOpening;
  instrument: TrackedInstrument;
  opening: number;
  /** 1-based camera numbers that contributed. */
  cameras: number[];
  seenAt: number;
}

/** Overall tracking state for the status badge (validated by the badge). */
export interface TrackingStatusMessage {
  type: typeof TRACKING_MESSAGE.status;
  state: string;
  label: string | null;
  sources: Record<string, unknown>;
}

/** Tracking loop frame rate. */
export interface TrackingFpsMessage {
  type: typeof TRACKING_MESSAGE.fps;
  fps: number;
}

export type TrackingMessage = TrackingPoseMessage | JawOpeningMessage | TrackingStatusMessage | TrackingFpsMessage | GyroMessage;

/**
 * Send a message. `inPage` selects a window CustomEvent (tracking embedded in
 * the practice page) instead of `postMessage` to the parent window.
 */
export function publishTrackingMessage(message: TrackingMessage, inPage: boolean): void {
  if(recordedInput())return; // Replay observations never drive the live practice scene.
  if (inPage) window.dispatchEvent(new CustomEvent(message.type, { detail: message }));
  else window.parent.postMessage(message, location.origin);
}

const isInstrument = (value: unknown): value is TrackedInstrument =>
  (TRACKED_INSTRUMENTS as readonly unknown[]).includes(value);

const finiteArray = (value: unknown, length: number): value is number[] =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((item) => typeof item === 'number' && Number.isFinite(item));

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';

/** A valid pose message, or null. */
export function parseTrackingPose(data: unknown): TrackingPoseMessage | null {
  if (!record(data) || data.type !== TRACKING_MESSAGE.pose || !isInstrument(data.instrument)) return null;
  if (!finiteArray(data.position, 3) || !finiteArray(data.quaternion, 4)) return null;
  return data as unknown as TrackingPoseMessage;
}

/** A valid jaw-opening message with the opening clamped to 0–1, or null. */
export function parseJawOpening(data: unknown): { instrument: TrackedInstrument; opening: number } | null {
  if (!record(data) || data.type !== TRACKING_MESSAGE.jawOpening || !isInstrument(data.instrument)) return null;
  if (typeof data.opening !== 'number' || !Number.isFinite(data.opening)) return null;
  return { instrument: data.instrument, opening: Math.min(1, Math.max(0, data.opening)) };
}

/** A gyro message's reading, or null. */
export function parseGyroMessage(data: unknown): Omit<GyroMessage, 'type'> | null {
  if (!record(data) || data.type !== TRACKING_MESSAGE.gyro || !isInstrument(data.instrument)) return null;
  const gyro = data.gyro;
  if (!Array.isArray(gyro) || gyro.length !== 3 || !gyro.every((value) => typeof value === 'number' && Number.isFinite(value))) return null;
  if (typeof data.boardMs !== 'number' || !Number.isFinite(data.boardMs)) return null;
  return { instrument: data.instrument, gyro: [gyro[0], gyro[1], gyro[2]], boardMs: data.boardMs };
}

/** The frame rate from an fps message, or null. */
export function parseTrackingFps(data: unknown): number | null {
  if (!record(data) || data.type !== TRACKING_MESSAGE.fps || typeof data.fps !== 'number') return null;
  return data.fps;
}

export function isTrackingStatus(data: unknown): boolean {
  return record(data) && data.type === TRACKING_MESSAGE.status;
}
