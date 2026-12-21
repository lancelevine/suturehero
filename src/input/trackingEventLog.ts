/**
 * Every tracking result while a Tracking Lab recording runs (build 0.515): each optical-flow and
 * decode result per camera, and each drawn instrument pose with its stereo source. Recorded
 * frames are captured at the page's drawing rate (about 30 Hz) and carry only a snapshot, so a
 * 50–100 ms stereo dropout or the real flow/decode rates could not be measured from a recording.
 *
 * Events are collected only between startTrackingEventCapture() and takeTrackingEvents(), so
 * normal tracking pays nothing. Times are performance.now() in ms; takeTrackingEvents() makes them
 * relative to the recording start.
 */

/** A marker's centre in the camera's flow image, px, rounded to 0.1 px. */
export type EventMarker = [id: number, x: number, y: number];

export type TrackingEvent =
  | { t: number; kind: 'flow'; camera: number; markers: EventMarker[] }
  | { t: number; kind: 'decode'; camera: number; region: string; markers: EventMarker[]; workerMs?: number }
  | { t: number; kind: 'pose'; instrument: string; source: string; position: number[] }
  /** One stereo fit (0.520): `pairAt` is the image time the two views were paired at; on success the fit error (px) and the IDs per camera, otherwise the rejection reason. */
  /** A needle/stitch step from the practice scene (0.545, src/gameplay/stitchEvents.ts). */
  | { t: number; kind: 'stitch'; event: string; holder: string | null; reason?: string }
  | { t: number; kind: 'stereo'; instrument: string; pairAt: number; ok: boolean; errorPx?: number; ids?: [number[], number[]]; reason?: string; stray?: number[] };

/** Cap on events per recording (about 20 minutes at ~150 events/s; a recording stops sooner). */
export const MAX_TRACKING_EVENTS = 200_000;

let events: TrackingEvent[] | null = null;
let dropped = 0;

export function startTrackingEventCapture(): void {
  events = [];
  dropped = 0;
}

export function trackingEventCaptureActive(): boolean {
  return events !== null;
}

/** Add an event while capturing (no-op otherwise). */
export function logTrackingEvent(event: TrackingEvent): void {
  if (!events) return;
  if (events.length >= MAX_TRACKING_EVENTS) {
    dropped++;
    return;
  }
  events.push(event);
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Compact marker centres for an event. */
export function eventMarkers(markers: readonly { id: number; corners: readonly { x: number; y: number }[] }[]): EventMarker[] {
  return markers.map((marker) => {
    const x = marker.corners.reduce((sum, point) => sum + point.x, 0) / marker.corners.length;
    const y = marker.corners.reduce((sum, point) => sum + point.y, 0) / marker.corners.length;
    return [marker.id, round1(x), round1(y)];
  });
}

/** Log a flow or decode result when capturing; builds the event only then. */
export function logMarkerResult(
  kind: 'flow' | 'decode',
  camera: number,
  markers: readonly { id: number; corners: readonly { x: number; y: number }[] }[],
  region = '',
  workerMs?: number,
): void {
  if (!events) return;
  const t = performance.now();
  const compact = eventMarkers(markers);
  if (kind === 'flow') logTrackingEvent({ t, kind, camera, markers: compact });
  else logTrackingEvent({ t, kind, camera, region, markers: compact, workerMs: workerMs === undefined || !Number.isFinite(workerMs) ? undefined : round1(workerMs) });
}

/** Stop capturing and return the events, times relative to `startedAt` (ms), oldest first. */
export function takeTrackingEvents(startedAt: number): { events: TrackingEvent[]; dropped: number } {
  const taken = events ?? [];
  const lost = dropped;
  events = null;
  dropped = 0;
  const relative = (event: TrackingEvent): TrackingEvent => event.kind === 'stereo'
    ? { ...event, t: round1(event.t - startedAt), pairAt: round1(event.pairAt - startedAt) }
    : { ...event, t: round1(event.t - startedAt) };
  return { events: taken.filter((event) => event.t >= startedAt).map(relative), dropped: lost };
}

/** Imported recordings: keep a well-formed event list, else none. */
export function validTrackingEvents(value: unknown): TrackingEvent[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_TRACKING_EVENTS) return undefined;
  const markersOk = (markers: unknown) =>
    Array.isArray(markers) && markers.every((m) => Array.isArray(m) && m.length === 3 && m.every((n) => Number.isFinite(n)));
  const ok = value.every((event) => {
    if (!event || typeof event !== 'object' || !Number.isFinite(event.t)) return false;
    if (event.kind === 'flow') return Number.isInteger(event.camera) && markersOk(event.markers);
    if (event.kind === 'decode') return Number.isInteger(event.camera) && typeof event.region === 'string' && markersOk(event.markers);
    if (event.kind === 'stereo') return typeof event.instrument === 'string' && Number.isFinite(event.pairAt) && typeof event.ok === 'boolean';
    if (event.kind === 'stitch') return typeof event.event === 'string' && (event.holder === null || typeof event.holder === 'string');
    if (event.kind === 'pose') return typeof event.instrument === 'string' && typeof event.source === 'string' && Array.isArray(event.position) && event.position.every((n: unknown) => Number.isFinite(n));
    return false;
  });
  return ok ? (value as TrackingEvent[]) : undefined;
}
