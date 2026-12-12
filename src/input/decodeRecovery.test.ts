import { describe, expect, it } from 'vitest';
import { DECODE_STALE_RECOVERY_MS, decodeRecoveryEnabled, decodeStale } from './decodeRecovery';

describe('decode recovery', () => {
  it('is stale only after the limit, and never when switched off', () => {
    expect(decodeStale(1000, 1000 - DECODE_STALE_RECOVERY_MS, true)).toBe(false);
    expect(decodeStale(1000, 1000 - DECODE_STALE_RECOVERY_MS - 1, true)).toBe(true);
    expect(decodeStale(1000, 0, false)).toBe(false);
  });
  it('is on unless the address says decodeRecovery=off', () => {
    expect(decodeRecoveryEnabled('')).toBe(true);
    expect(decodeRecoveryEnabled('?decodeRecovery=on')).toBe(true);
    expect(decodeRecoveryEnabled('?x=1&decodeRecovery=off')).toBe(false);
  });
});
