/**
 * Where the wound is, for the needle and stitches (complex wounds step 3, 2026-12-06). The standard practice wound
 * is the straight line x = 0; a generated wound (`woundShape=…`, tissue/woundLayout.ts) has several cut lines. For
 * any skin point this gives the local frame of the nearest cut: which side of the wound the point is on, how far it
 * is from the cut line, and how wide the wound gapes there. Each stitch then works in that frame as if the wound
 * were straight ("locally straight", agreed with Lance 2026-12-06). Gape widths are illustrative.
 */
import { CUT_GAPE_HALF } from './cutSkinMesh';
import { gapeShapeFor, nearestCut, type WoundLayout } from './woundLayout';

export interface WoundFrame {
  /** Which side of the wound the point is on; two points on different sides are across the wound. */
  side: string;
  /** Distance from the cut line (scene units). */
  distance: number;
  /** Half the wound's gape at the nearest point of the cut (scene units). */
  halfGap: number;
  /** Nearest point on the cut line ([x, z], scene units). */
  point: readonly [number, number];
  /** Unit direction of the cut there ([x, z]). */
  tangent: readonly [number, number];
}

export type WoundGeometry = (x: number, z: number) => WoundFrame;

/** The standard straight wound along z at x = 0, gaping by `halfGapAt(z)`. */
export function straightWound(halfGapAt: (z: number) => number): WoundGeometry {
  return (x, z) => ({ side: x < 0 ? 'left' : 'right', distance: Math.abs(x), halfGap: halfGapAt(z), point: [0, z], tangent: [0, 1] });
}

/**
 * A generated wound in scene units (`mmPerUnit` converts from the layout's mm). Sides are numbered so that, for a
 * stellate wound, the skin between two neighbouring limbs is one side (one flap), as in tissue/cutSkinMesh.ts.
 * `closureAt(x, z)` (0 open … 1 closed) narrows the gape where stitches have pulled the edges together.
 */
export function complexWound(layout: WoundLayout, mmPerUnit: number, closureAt: (x: number, z: number) => number = () => 0): WoundGeometry {
  const starts = layout.limbs.map(({ points }) => points[0]);
  const sharedCentre = layout.limbs.length > 1 && starts.every(([x, z]) => Math.hypot(x - starts[0][0], z - starts[0][1]) < 1e-6);
  const angleOf = (points: WoundLayout['limbs'][number]['points']) => {
    const probe = points[Math.min(3, points.length - 1)];
    return Math.atan2(probe[0] - points[0][0], probe[1] - points[0][1]);
  };
  const order = layout.limbs.map((limb, index) => ({ index, angle: angleOf(limb.points) })).sort((a, b) => a.angle - b.angle).map((entry) => entry.index);
  const gapeShape = gapeShapeFor(layout.kind);
  const rank = new Map(order.map((limb, position) => [limb, position]));
  const sortedAngles = order.map((limb) => angleOf(layout.limbs[limb].points));
  /** The wedge (between limb k and k+1 by angle) that a direction from the centre falls in. */
  const wedgeAt = (angle: number) => {
    let wedge = sortedAngles.length - 1;
    for (let k = 0; k < sortedAngles.length; k++) if (angle >= sortedAngles[k]) wedge = k;
    return wedge;
  };
  return (x, z) => {
    const near = nearestCut(layout, x * mmPerUnit, z * mmPerUnit);
    const [px, pz] = [near.point[0] / mmPerUnit, near.point[1] / mmPerUnit];
    const cross = near.tangent[0] * (z - pz) - near.tangent[1] * (x - px);
    const left = cross > 0;
    let side: string;
    // The shared centre of a stellate wound is a junction between flaps, not a free end of a limb.
    const atCentre = sharedCentre && near.atEnd && near.along === 0;
    const pastEnd = near.atEnd && !atCentre;
    if (atCentre) side = `w${wedgeAt(Math.atan2(x - px, z - pz))}`;
    else if (pastEnd) side = 'past-end';
    else if (sharedCentre) {
      const position = rank.get(near.limb)!;
      side = `w${left ? (position - 1 + layout.limbs.length) % layout.limbs.length : position}`;
    } else side = `${near.limb}:${left ? 'l' : 'r'}`;
    const open = pastEnd ? 0 : CUT_GAPE_HALF * gapeShape(near.along) * (1 - Math.min(1, Math.max(0, closureAt(px, pz))));
    return { side, distance: near.distance / mmPerUnit, halfGap: open, point: [px, pz], tangent: near.tangent };
  };
}

/** The wound in use: the straight practice wound unless a generated wound is shown. */
let active: WoundGeometry | null = null;
export function setActiveWound(geometry: WoundGeometry | null) {
  active = geometry;
}
export function activeWound(): WoundGeometry | null {
  return active;
}

/** Distance from the wound's edge (scene units, 0 inside the gape). */
export function distanceFromEdge(frame: WoundFrame) {
  return Math.max(0, frame.distance - frame.halfGap);
}

/** True when two points lie on different sides of the wound (a stitch across it). */
export function acrossWound(a: WoundFrame, b: WoundFrame) {
  return a.side !== b.side && a.side !== 'past-end' && b.side !== 'past-end';
}

/** A stitch pulls the cut closed within this distance of its midpoint (scene units, ~5 mm), less further out. */
export const STITCH_CLOSURE_REACH = 0.19;

/**
 * Closure (0 open … 1 closed) from completed stitches that cross the wound: full at each stitch's midpoint,
 * falling smoothly to 0 at STITCH_CLOSURE_REACH. Illustrative, not a tissue-mechanics model.
 */
export function stitchClosure(midpoints: ReadonlyArray<readonly [number, number]>) {
  return (x: number, z: number) => {
    let closure = 0;
    for (const [mx, mz] of midpoints) {
      const f = 1 - Math.hypot(x - mx, z - mz) / STITCH_CLOSURE_REACH;
      if (f > 0) closure = Math.max(closure, f * f * (3 - 2 * f));
    }
    return closure;
  };
}
