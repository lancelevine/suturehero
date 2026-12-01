/**
 * Thread dragging across the field (roadmap: thread management scoring, 2026-12-01): counts each time
 * the thread is pulled taut while several of its points lie on the skin well away from the wound
 * line, where it would drag across the field. Approximate: from the simulated strand points and the
 * flat practice skin; the wound runs along z at x = 0.
 */
/** Points within this height above the skin (scene units, ≈ 0.5 mm) count as lying on it. */
export const ON_SKIN_HEIGHT = 0.02;
/** Points farther than this from the wound line (scene units, ≈ 10 mm) count as out on the field. */
export const FIELD_DISTANCE = 0.37;
/** How many points must lie out on the field for the thread to count as dragging. */
export const DRAG_MIN_POINTS = 3;
/** Thread tension (geometric share of its length) above which it counts as pulled. */
export const DRAG_TENSION = 0.9;
/** Dragging must last this long (s) to count. */
export const DRAG_MIN_SECONDS = 0.3;

export function pointsOnField(points: ReadonlyArray<{ x: number; y: number }>, surfaceY: number) {
  return points.filter((p) => p.y <= surfaceY + ON_SKIN_HEIGHT && Math.abs(p.x) > FIELD_DISTANCE).length;
}

export class ThreadDragCheck {
  count = 0;
  private seconds = 0;
  private counted = false;

  update(points: ReadonlyArray<{ x: number; y: number }>, surfaceY: number, tension: number, dt: number) {
    const dragging = tension >= DRAG_TENSION && pointsOnField(points, surfaceY) >= DRAG_MIN_POINTS;
    if (!dragging) {
      this.seconds = 0;
      this.counted = false;
      return;
    }
    this.seconds += dt;
    if (this.seconds >= DRAG_MIN_SECONDS && !this.counted) {
      this.count++;
      this.counted = true;
    }
  }

  reset() {
    this.count = 0;
    this.seconds = 0;
    this.counted = false;
  }
}
