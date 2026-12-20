import { describe, expect, it } from 'vitest';
import { memoryShare, PACKET_CURL_RADIUS, restSagitta, sutureMemoryRequested } from './sutureMemory';

describe('sutureMemory', () => {
  it('orders materials: Prolene and nylon high, Monocryl less, silk none', () => {
    expect(memoryShare('prolene', 0)).toBeGreaterThan(memoryShare('monocryl', 0));
    expect(memoryShare('nylon', 0)).toBeGreaterThan(memoryShare('monocryl', 0));
    expect(memoryShare('monocryl', 0)).toBeGreaterThan(0);
    expect(memoryShare('silk', 0)).toBe(0);
    expect(memoryShare('unknown', 0)).toBe(0);
  });
  it('relaxes with each pass', () => {
    expect(memoryShare('prolene', 3)).toBeLessThan(memoryShare('prolene', 1));
  });
  it('gives the sagitta of the curl circle', () => {
    const span = 0.1;
    const exact = PACKET_CURL_RADIUS - Math.sqrt(PACKET_CURL_RADIUS ** 2 - (span / 2) ** 2);
    expect(restSagitta(span, 1)).toBeCloseTo(exact, 4);
    expect(restSagitta(span, 0)).toBe(0);
  });
  it('is off unless asked', () => {
    expect(sutureMemoryRequested('')).toBe(false);
    expect(sutureMemoryRequested('?sutureMemory=1')).toBe(true);
    expect(sutureMemoryRequested('', true)).toBe(true);
    expect(sutureMemoryRequested('?sutureMemory=0', true)).toBe(false);
  });
});
