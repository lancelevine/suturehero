import { describe, expect, it } from 'vitest';
import { createViewSnapshot } from './viewSnapshot';

describe('createViewSnapshot', () => {
  it('captures only when requested, once per request', async () => {
    let calls = 0;
    const snap = createViewSnapshot(() => { calls++; return 'img'; });
    snap.afterRender();
    expect(calls).toBe(0);
    const image = snap.request();
    snap.afterRender();
    snap.afterRender();
    expect(await image).toBe('img');
    expect(calls).toBe(1);
  });
  it('resolves null when capture throws', async () => {
    const snap = createViewSnapshot(() => { throw new Error('tainted'); });
    const image = snap.request();
    snap.afterRender();
    expect(await image).toBeNull();
  });
  it('answers several waiting requests with one capture (0.491)', async () => {
    let calls = 0;
    const snap = createViewSnapshot(() => { calls++; return 'img'; });
    const first = snap.request();
    const second = snap.request();
    snap.afterRender();
    expect(await first).toBe('img');
    expect(await second).toBe('img');
    expect(calls).toBe(1);
  });
});
