import { describe, expect, it } from 'vitest';
import { graphicsQualityFromParam } from './graphicsQuality';

describe('graphicsQualityFromParam', () => {
  it('reads "low" and treats anything else as standard', () => {
    expect(graphicsQualityFromParam('low')).toBe('low');
    expect(graphicsQualityFromParam('standard')).toBe('standard');
    expect(graphicsQualityFromParam(null)).toBe('standard');
    expect(graphicsQualityFromParam('ultra')).toBe('standard');
  });
});
