import { expect, it } from 'vitest';
import { JAW_READING_MAX_AGE_MS, JawSensorReadings } from './jawSensorReadings';
import { TRACKING_MESSAGE } from './trackingMessages';

it('applies fresh jaw readings and ignores stale or foreign ones', () => {
  const readings = new JawSensorReadings();
  const openings: number[] = [];
  const forceps = { setTrackedOpening: (v: number) => openings.push(v) };
  readings.receive({ type: TRACKING_MESSAGE.jawOpening, instrument: 'forceps', opening: 0.4 }, 1000);
  readings.receive({ type: 'something-else', instrument: 'forceps', opening: 0.9 }, 1000);
  readings.apply('forceps', forceps, 1000 + JAW_READING_MAX_AGE_MS - 1);
  readings.apply('forceps', forceps, 1000 + JAW_READING_MAX_AGE_MS);
  readings.apply('needleDriver', forceps, 1000);
  expect(openings).toEqual([0.4]);
});
