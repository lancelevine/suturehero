import type * as THREE from 'three';
import { FpsCounter } from '../diagnostics/FrameRates';
import { trackingPerformance as perf } from '../diagnostics/TrackingPerformance';
import { recordedInput } from '../trackingLab/runtime';
import { setText } from '../ui/setText';
import { moveSimulatedInstruments, simulatedReadout } from './simulatedInstruments';
import { publishTrackingMessage, TRACKING_MESSAGE } from './trackingMessages';

/**
 * The tracking page's per-frame loop (moved out of tracking.ts, 2026-12-20): timing samples,
 * instrument placement or keyboard simulation, display-driven capture, stereo step and the
 * preview render. Frame-driven capture starts from each camera's frame callback instead.
 */
export interface TrackingLoopDeps {
  /** Camera timing for the skew samples. */
  timing: () => { primaryRunning: boolean; secondRunning: boolean; camera1AppliedAt: number; camera1ObservedAt: number; camera2ObservedAt: number };
  simulated: () => boolean;
  keys: ReadonlySet<string>;
  meshes: { driver: THREE.Object3D; forceps: THREE.Object3D; scissors: THREE.Object3D };
  readouts: { driver: HTMLElement; forceps: HTMLElement; scissors: HTMLElement };
  updateRotationStageReadout: () => void;
  placeInstruments: (now: number) => void;
  /** The diagnostics note element (its title shows the render rate). */
  note: () => HTMLElement;
  idle: () => boolean;
  frameDriven: () => boolean;
  detectFrames: (now: number) => void;
  stepStereo: (now: number) => void;
  /** Whether this page draws its own 3D preview (not when embedded in the practice page). */
  hasRenderer: () => boolean;
  render: () => void;
  embedded: () => boolean;
}

/** Returns the loop function; call `start()` to begin requesting animation frames. */
export function createTrackingLoop(deps: TrackingLoopDeps) {
  let last = performance.now();
  const renderFps = new FpsCounter(performance.now());
  const embeddedFps = new FpsCounter(performance.now());
  const animate = (now: number) => {
    const loopStarted = performance.now();
    perf.tick('Tracking loop');
    perf.sample('Tracking frame interval', Math.max(0, now - last));
    const timing = deps.timing();
    if (timing.primaryRunning && timing.camera1AppliedAt > 0) perf.sample('Camera 1 applied image age', Math.max(0, performance.now() - timing.camera1AppliedAt));
    if (timing.secondRunning && timing.camera1ObservedAt && timing.camera2ObservedAt) perf.sample('Camera accepted-update skew', Math.abs(timing.camera1ObservedAt - timing.camera2ObservedAt));
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    deps.updateRotationStageReadout();
    if (deps.simulated()) {
      const { driver, forceps, scissors } = deps.meshes;
      moveSimulatedInstruments(deps.keys, dt, { driver, forceps, scissors });
      setText(deps.readouts.driver, simulatedReadout(driver.position));
      setText(deps.readouts.scissors, simulatedReadout(scissors.position));
      setText(deps.readouts.forceps, simulatedReadout(forceps.position));
    } else deps.placeInstruments(now);
    const fps = renderFps.tick(now);
    if (fps !== null) deps.note().title = 'Virtual FPS ' + fps + ' · mode ' + (deps.idle() ? 'idle' : 'tracking');
    if (!recordedInput() && !deps.frameDriven()) deps.detectFrames(now);
    deps.stepStereo(now);
    if (deps.hasRenderer()) perf.measure('Tracking render submission', deps.render);
    else {
      const embeddedRate = embeddedFps.tick(now);
      if (embeddedRate !== null) publishTrackingMessage({ type: TRACKING_MESSAGE.fps, fps: embeddedRate }, deps.embedded());
    }
    perf.sample('Tracking CPU frame', performance.now() - loopStarted);
    if (!recordedInput()) requestAnimationFrame(animate);
  };
  return { animate, start: () => { if (!recordedInput()) requestAnimationFrame(animate); } };
}
