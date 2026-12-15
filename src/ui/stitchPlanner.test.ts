import { describe, expect, it } from 'vitest';
import { addPlannedSpot, isPlanClick, PLAN_CLICK_MAX_MOVE_PX, PLAN_MAX_OFFSET_X } from './stitchPlanner';

describe('isPlanClick', () => {
  it('needs a pointer-down first', () => {
    expect(isPlanClick(null, { x: 0, y: 0 })).toBe(false);
  });
  it('accepts small movement and rejects a drag', () => {
    expect(isPlanClick({ x: 10, y: 10 }, { x: 10 + PLAN_CLICK_MAX_MOVE_PX, y: 10 })).toBe(true);
    expect(isPlanClick({ x: 10, y: 10 }, { x: 10 + PLAN_CLICK_MAX_MOVE_PX + 1, y: 10 })).toBe(false);
  });
});

describe('addPlannedSpot', () => {
  it('adds the course z and keeps the list sorted', () => {
    const plannedZ = [0.5];
    expect(addPlannedSpot(plannedZ, { x: 0.1, z: -0.2 }, 0.3)).toBe(true);
    expect(plannedZ[0]).toBeCloseTo(0.1);
    expect(plannedZ[1]).toBe(0.5);
  });
  it('ignores clicks away from the wound line', () => {
    const plannedZ: number[] = [];
    expect(addPlannedSpot(plannedZ, { x: PLAN_MAX_OFFSET_X, z: 0 }, 0)).toBe(false);
    expect(addPlannedSpot(plannedZ, { x: -PLAN_MAX_OFFSET_X - 0.1, z: 0 }, 0)).toBe(false);
    expect(plannedZ).toEqual([]);
  });
});
