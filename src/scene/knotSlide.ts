import * as THREE from 'three';

/**
 * Sliding a finished knot off the incision (Lance, 2026-12-02). A finished stitch is a frozen copy
 * (CompletedStitchesView), not physics. Sliding the knot along its loop is approximated by turning the
 * whole frozen loop a little about the loop's centre (axis along the wound, z): the knot and tails move
 * to one side, the rest of the loop follows. Works in the Sandbox and the guided course (build 0.372). Capped at KNOT_SLIDE_MAX so the buried part does not
 * visibly come out through the skin. Off unless `?knotSlide=1`. Approximate; the loop keeps its shape.
 */
/** Largest turn of a finished stitch either way (radians, 22°). */
export const KNOT_SLIDE_MAX = (22 * Math.PI) / 180;
/** Closed forceps this close to a finished knot (scene units, ≈ 1.6 mm) grab it. */
export const KNOT_GRAB_RADIUS = 0.06;
/** Forceps jaws below this opening count as closed. */
export const KNOT_GRAB_OPENNESS = 0.2;

/** Guided-course loop depth below the skin (scene units) for the turn pivot; approximate. */
export const GUIDED_LOOP_DEPTH = 0.2;

export function knotSlideRequested(search: string = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('knotSlide') === '1';
}

export interface SlidableStitch {
  group: THREE.Object3D;
  /** Knot position in the parent's (root) coordinates; moves as the stitch turns. */
  knot: THREE.Vector3;
  /** Loop centre (turn pivot) in root coordinates. */
  center: THREE.Vector3;
  /** Current turn (radians). */
  angle: number;
  /** Knot position before any turn, for measuring the wanted turn. */
  restKnot: THREE.Vector3;
  /** Index in the caller's knot-side list. */
  sideIndex: number;
}

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const angleAbout = (point: THREE.Vector3, center: THREE.Vector3) => Math.atan2(point.y - center.y, point.x - center.x);

export class KnotSlider {
  readonly stitches: SlidableStitch[] = [];
  private held: SlidableStitch | null = null;
  private readonly matrix = new THREE.Matrix4();
  private readonly step = new THREE.Matrix4();

  add(group: THREE.Object3D, knot: THREE.Vector3, center: THREE.Vector3, sideIndex: number) {
    this.stitches.push({ group, knot: knot.clone(), center: center.clone(), angle: 0, restKnot: knot.clone(), sideIndex });
  }

  removeLast() {
    const last = this.stitches.pop();
    if (last && last === this.held) this.held = null;
  }

  /** Drops stitches whose frozen copy was removed (e.g. the course restarted). */
  pruneDetached() {
    for (let i = this.stitches.length - 1; i >= 0; i--) {
      if (this.stitches[i].group.parent) continue;
      if (this.stitches[i] === this.held) this.held = null;
      this.stitches.splice(i, 1);
    }
  }

  clear() {
    this.stitches.length = 0;
    this.held = null;
  }

  /** `tip`: forceps tip in root coordinates. Returns the stitch that moved, or null. */
  update(tip: THREE.Vector3, closed: boolean): SlidableStitch | null {
    if (!closed) {
      this.held = null;
      return null;
    }
    if (!this.held) {
      this.held = this.stitches.find((s) => s.knot.distanceTo(tip) <= KNOT_GRAB_RADIUS) ?? null;
      if (!this.held) return null;
    }
    const s = this.held;
    // The wanted turn: the knot's rest direction from the loop centre turned to point at the tip.
    const target = THREE.MathUtils.clamp(angleAbout(tip, s.center) - angleAbout(s.restKnot, s.center), -KNOT_SLIDE_MAX, KNOT_SLIDE_MAX);
    const delta = target - s.angle;
    if (Math.abs(delta) < 1e-6) return null;
    // Turn about the axis along the wound through the loop centre: T(c)·R(delta)·T(-c).
    this.matrix.makeTranslation(s.center.x, s.center.y, s.center.z);
    this.matrix.multiply(this.step.makeRotationAxis(Z_AXIS, delta));
    this.matrix.multiply(this.step.makeTranslation(-s.center.x, -s.center.y, -s.center.z));
    s.group.applyMatrix4(this.matrix);
    s.knot.applyMatrix4(this.matrix);
    s.angle = target;
    return s;
  }
}

export interface KnotSlideDeps {
  /** The forceps (tools[0]); its jaw tip grabs the knot. */
  forceps: { root: THREE.Object3D; openness: number };
  /** CompletedStitchesView.root: finished stitches are its children. */
  root: THREE.Object3D;
  /** A finished knot moved: update the caller's knot-side record (x in world units across the wound). */
  onMove: (sideIndex: number, knotX: number) => void;
}

/** Runs the slider every animation frame (own loop, so main.ts stays unchanged in size). */
export function mountKnotSlide(deps: KnotSlideDeps, enabled = knotSlideRequested()) {
  const slider = new KnotSlider();
  if (!enabled || typeof requestAnimationFrame === 'undefined') return { slider, enabled: false };
  const tip = new THREE.Vector3();
  const knotWorld = new THREE.Vector3();
  const frame = () => {
    slider.pruneDetached();
    if (slider.stitches.length) {
      deps.forceps.root.updateWorldMatrix(true, false);
      deps.root.updateWorldMatrix(true, false);
      deps.forceps.root.localToWorld(tip.set(0, 0, 0.05));
      deps.root.worldToLocal(tip);
      const moved = slider.update(tip, deps.forceps.openness < KNOT_GRAB_OPENNESS);
      if (moved) deps.onMove(moved.sideIndex, deps.root.localToWorld(knotWorld.copy(moved.knot)).x);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { slider, enabled: true };
}
