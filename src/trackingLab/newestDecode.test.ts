import { describe, expect, it } from 'vitest';
import { newestDecode } from './newestDecode';

describe('newestDecode', () => {
  it('reports the newest worker result with its age and region', () => {
    const workers = [
      { lastResultAt: 100, lastDetectedIds: [1] },
      { lastResultAt: 180, lastDetectedIds: [2, 3] },
      { lastResultAt: -Infinity, lastDetectedIds: [] },
    ];
    expect(newestDecode(workers, 200.4, 'predicted')).toEqual({ region: 'predicted', ageMs: 20, ids: [2, 3] });
  });

  it('reports no decode yet', () => {
    expect(newestDecode([{ lastResultAt: -Infinity, lastDetectedIds: [] }], 50)).toEqual({ region: undefined, ageMs: null, ids: [] });
  });
});
