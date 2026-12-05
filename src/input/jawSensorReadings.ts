import { parseJawOpening, TRACKING_MESSAGE, type TrackedInstrument } from './trackingMessages';

/** A jaw reading older than this (ms) is ignored, so a disconnected sensor stops driving the jaws. */
export const JAW_READING_MAX_AGE_MS = 350;

interface JawDriven {
  setTrackedOpening(value: number): void;
}

/**
 * Bluetooth jaw-sensor readings for the practice scene (moved out of main.ts unchanged, 2026-12-05,
 * work order item 5). Jaw openings come only from the Bluetooth jaw sensors (build 0.205), which keep
 * working with camera tracking off, so they are not gated on camera mode (build 0.212). `apply()`
 * runs each frame and sets each instrument's opening from a fresh reading.
 */
export class JawSensorReadings {
  private readonly readings = new Map<TrackedInstrument, { opening: number; seenAt: number }>();

  /** Records one jaw message (window event detail or postMessage data); ignores anything else. */
  receive(data: unknown, now = performance.now()) {
    const jaw = parseJawOpening(data);
    if (!jaw) return;
    this.readings.set(jaw.instrument, { opening: jaw.opening, seenAt: now });
  }

  /** Sets the instrument's jaw opening from a reading no older than JAW_READING_MAX_AGE_MS. */
  apply(name: TrackedInstrument, instrument: JawDriven, now: number) {
    const jaw = this.readings.get(name);
    if (jaw && now - jaw.seenAt < JAW_READING_MAX_AGE_MS) instrument.setTrackedOpening(jaw.opening);
  }

  /** Listens for jaw messages on the window. */
  listen(target: Pick<Window, 'addEventListener'> = window) {
    target.addEventListener(TRACKING_MESSAGE.jawOpening, (event) => this.receive((event as CustomEvent).detail));
    return this;
  }
}
