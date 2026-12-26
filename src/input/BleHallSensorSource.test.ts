import { describe, expect, it, vi } from 'vitest';
import { HALL_PACKET_BYTES, parseHallPacket } from './BleHallSensorSource';

const packet = (raw: number, boardMs: number) => {
  const view = new DataView(new ArrayBuffer(HALL_PACKET_BYTES));
  view.setUint16(0, raw, true);
  view.setUint32(2, boardMs, true);
  return view;
};

it('decodes the firmware packet (raw uint16 + board ms uint32, little-endian)', () => {
  expect(parseHallPacket(packet(1923, 123456))).toEqual({ raw: 1923, boardMs: 123456 });
  expect(parseHallPacket(packet(0, 0xffffffff))).toEqual({ raw: 0, boardMs: 0xffffffff });
});

it('rejects packets of the wrong size or out of the 12-bit range', () => {
  expect(parseHallPacket(new DataView(new ArrayBuffer(4)))).toBeNull();
  expect(parseHallPacket(packet(4096, 1))).toBeNull();
});

describe('reconnecting a remembered board after a refresh (0.500)', () => {
  it('gives up on a connect that never answers instead of waiting forever', async () => {
    const { withTimeout } = await import('./BleHallSensorSource');
    vi.useFakeTimers();
    try {
      const hung = withTimeout(new Promise<never>(() => {}), 100, 'The sensor did not answer');
      const settled = expect(hung).rejects.toThrow('The sensor did not answer');
      await vi.advanceTimersByTimeAsync(100);
      await settled;
      await expect(withTimeout(Promise.resolve(7), 100, 'late')).resolves.toBe(7);
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits for the board to advertise, and stops listening afterwards', async () => {
    const { waitForAdvertisement } = await import('./BleHallSensorSource');
    let signal: AbortSignal | undefined;
    const device = Object.assign(new EventTarget(), {
      watchAdvertisements: async (options?: { signal?: AbortSignal }) => {
        signal = options?.signal;
        setTimeout(() => device.dispatchEvent(new Event('advertisementreceived')), 5);
      },
    });
    await expect(waitForAdvertisement(device, 1000)).resolves.toBe(true);
    expect(signal?.aborted).toBe(true);
    await expect(waitForAdvertisement(new EventTarget(), 1000)).resolves.toBe(false);
    const silent = Object.assign(new EventTarget(), { watchAdvertisements: async () => {} });
    await expect(waitForAdvertisement(silent, 20)).resolves.toBe(false);
  });
});

describe('motion packets', () => {
  it('decodes the gyro in radians per second and the board time', async () => {
    const { parseMotionPacket, GYRO_STEPS_PER_DPS } = await import('./BleHallSensorSource');
    const view = new DataView(new ArrayBuffer(10));
    view.setInt16(0, 90 * GYRO_STEPS_PER_DPS, true);
    view.setInt16(2, -45 * GYRO_STEPS_PER_DPS, true);
    view.setInt16(4, 0, true);
    view.setUint32(6, 123456, true);
    const packet = parseMotionPacket(view)!;
    expect(packet.gyro[0]).toBeCloseTo(Math.PI / 2);
    expect(packet.gyro[1]).toBeCloseTo(-Math.PI / 4);
    expect(packet.boardMs).toBe(123456);
    expect(parseMotionPacket(new DataView(new ArrayBuffer(6)))).toBeNull();
  });
});
