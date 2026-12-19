import { describe, expect, it } from 'vitest';
import { dropMarkersOutsideRing, MAX_CLUSTER_SIDES } from './ringMarkerCluster';

const square = (id: number, x: number, y: number, size = 25) => ({
  id,
  corners: [
    { x, y },
    { x: x + size, y },
    { x: x + size, y: y + size },
    { x, y: y + size },
  ],
});

describe('dropMarkersOutsideRing', () => {
  it('drops a marker far from the rest of the ring (12/18 9:06 PM stray marker 7)', () => {
    const ring = [square(1, 450, 60), square(6, 500, 70), square(0, 425, 50)];
    const stray = square(7, 330, 335);
    expect(dropMarkersOutsideRing([...ring, stray]).map((m) => m.id)).toEqual([1, 6, 0]);
  });

  it('keeps markers spread across one ring', () => {
    const ring = [square(0, 400, 300), square(1, 440, 300), square(2, 480, 310), square(3, 520, 330)];
    expect(dropMarkersOutsideRing(ring)).toHaveLength(4);
  });

  it('leaves two markers alone: it cannot tell which is wrong', () => {
    const pair = [square(0, 0, 0), square(1, 25 * (MAX_CLUSTER_SIDES + 5), 0)];
    expect(dropMarkersOutsideRing(pair)).toHaveLength(2);
  });
});
