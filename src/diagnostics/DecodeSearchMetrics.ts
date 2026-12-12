import type { DecodeRegion } from '../input/PredictiveDecodeSearch';

export interface CounterSink { count(name: string, amount?: number): void }

const lastRegionKind = new Map<number, string>();

/** The region kind of the newest decode Camera `camera` (1 or 2) asked for, for tracking recordings. */
export function lastDecodeRegionKind(camera: 1 | 2): string | undefined {
  return lastRegionKind.get(camera);
}

/** Shared accounting for Camera 1/2 decode regions. */
export function recordDecodeSearch(sink: CounterSink, camera: 1 | 2, region: DecodeRegion): void {
  lastRegionKind.set(camera, region.kind);
  const prefix = `Camera ${camera}`;
  sink.count(`${prefix} search ${region.kind}`);
  if (region.kind === 'full') sink.count(`${prefix} full reason: ${region.reason}`);
  sink.count(`${prefix} searched pixels`, region.width * region.height);
}
