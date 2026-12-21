import { afterEach, describe, expect, it } from 'vitest';
import { eventMarkers, logMarkerResult, logTrackingEvent, MAX_TRACKING_EVENTS, startTrackingEventCapture, takeTrackingEvents, trackingEventCaptureActive, validTrackingEvents } from './trackingEventLog';
import { clearRenderedPoseLog, recordRenderedPose } from './renderedPoseLog';

const square = (id: number, x: number, y: number) => ({ id, corners: [{ x, y }, { x: x + 10, y }, { x: x + 10, y: y + 10 }, { x, y: y + 10 }] });

afterEach(() => { takeTrackingEvents(0); clearRenderedPoseLog(); });

it('logs nothing unless a recording is capturing', () => {
  expect(trackingEventCaptureActive()).toBe(false);
  logMarkerResult('flow', 0, [square(1, 0, 0)]);
  startTrackingEventCapture();
  expect(takeTrackingEvents(0).events).toEqual([]);
});

it('records flow, decode and drawn poses with times relative to the recording start', () => {
  const startedAt = performance.now();
  startTrackingEventCapture();
  logMarkerResult('flow', 1, [square(4, 100, 200)]);
  logMarkerResult('decode', 0, [square(2, 0.04, 0)], 'predicted', 41.234);
  recordRenderedPose({ instrument: 'forceps', position: [0.123456, 1, 2], quaternion: [0, 0, 0, 1], source: 'stereo', at: performance.now() });
  const { events, dropped } = takeTrackingEvents(startedAt);
  expect(dropped).toBe(0);
  expect(events.map((event) => event.kind)).toEqual(['flow', 'decode', 'pose']);
  expect(events[0]).toMatchObject({ camera: 1, markers: [[4, 105, 205]] });
  expect(events[1]).toMatchObject({ camera: 0, region: 'predicted', workerMs: 41.2, markers: [[2, 5, 5]] });
  expect(events[2]).toMatchObject({ instrument: 'forceps', source: 'stereo', position: [0.1235, 1, 2] });
  expect(events.every((event) => event.t >= 0 && event.t < 1000)).toBe(true);
  expect(trackingEventCaptureActive()).toBe(false);
});

it('caps the log and counts what it left out', () => {
  startTrackingEventCapture();
  for (let i = 0; i < MAX_TRACKING_EVENTS + 3; i++) logTrackingEvent({ t: i, kind: 'flow', camera: 0, markers: [] });
  const { events, dropped } = takeTrackingEvents(0);
  expect(events).toHaveLength(MAX_TRACKING_EVENTS);
  expect(dropped).toBe(3);
});

it('compacts marker centres to 0.1 px', () => {
  expect(eventMarkers([square(7, 1.234, 2.267)])).toEqual([[7, 6.2, 7.3]]);
});

it('records stereo fits with their pairing time relative to the recording start (0.520)', async () => {
  const { validTrackingEvents } = await import('./trackingEventLog');
  startTrackingEventCapture();
  logTrackingEvent({ t: 150, kind: 'stereo', instrument: 'needleDriver', pairAt: 130, ok: false, reason: 'fit error 14 px' });
  logTrackingEvent({ t: 160, kind: 'stereo', instrument: 'forceps', pairAt: 140, ok: true, errorPx: 1.2, ids: [[11], [12, 13]] });
  const { events } = takeTrackingEvents(100);
  expect(events).toEqual([
    { t: 50, kind: 'stereo', instrument: 'needleDriver', pairAt: 30, ok: false, reason: 'fit error 14 px' },
    { t: 60, kind: 'stereo', instrument: 'forceps', pairAt: 40, ok: true, errorPx: 1.2, ids: [[11], [12, 13]] },
  ]);
  expect(validTrackingEvents(events)).toEqual(events);
});

describe('stitch events in recordings', () => {
  it('imports recordings that contain stitch events', () => {
    const events = [{ t: 1, kind: 'stitch', event: 'pickup', holder: 'right' }, { t: 2, kind: 'stitch', event: 'release', holder: null }];
    expect(validTrackingEvents(events)).toHaveLength(2);
    expect(validTrackingEvents([{ t: 1, kind: 'stitch', holder: 'right' }])).toBeUndefined();
  });
});
