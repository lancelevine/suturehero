/**
 * Buried dermal stitch (roadmap "Buried knot check" / "Multi-layer closure", first version 2026-12-07, behind
 * `?buriedStitch=1`). The needle bites from inside the open wound: on one side deep to superficial, then on the
 * other side superficial to deep, so the knot ends up at the bottom of the wound. Graded from two consecutive wall
 * bites (tissue/FreeNeedlePass.ts `entryWall`/`exitWall`): opposite sides, the right direction on each side, and the
 * shallow ends kept in the dermis (not through the skin). Scene units in, millimetres out; approximate practice
 * feedback, not validated.
 */
import type { FreePassRecord } from '../tissue/FreeNeedlePass';

export function buriedStitchRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('buriedStitch') === '1';
}

export interface BuriedStitchGrade {
  /** The two bites were on opposite sides of the wound. */
  oppositeSides: boolean;
  /** First bite went deep to superficial, second superficial to deep: the knot lands deep. */
  knotBuried: boolean;
  /** Both shallow ends stayed in the dermis (below the epidermis, above the fat), in mm below the skin. */
  shallowDepthsMm: [number, number];
  shallowInDermis: boolean;
}

type Bite = Pick<FreePassRecord, 'entry' | 'exit' | 'entryWall' | 'exitWall'>;

/**
 * Grades the last two wall bites. `sideOf` names the wound side a point is on; `dermis` is the dermis as heights
 * (scene units, top above bottom) and `surfaceY` the skin height. Null until there are two complete wall bites.
 */
export function gradeBuriedStitch(passes: readonly Bite[], sideOf: (p: { x: number; z: number }) => string, dermis: { top: number; bottom: number }, surfaceY: number, mmPerUnit: number): BuriedStitchGrade | null {
  const bites = passes.filter((p) => p.entryWall && p.exitWall && p.exit);
  if (bites.length < 2) return null;
  const [first, second] = bites.slice(-2);
  const firstShallow = first.exit!.y;
  const secondShallow = second.entry.y;
  const inDermis = (y: number) => y <= dermis.top && y >= dermis.bottom;
  return {
    oppositeSides: sideOf(first.entry) !== sideOf(second.entry),
    knotBuried: first.entry.y < first.exit!.y && second.entry.y > second.exit!.y,
    shallowDepthsMm: [(surfaceY - firstShallow) * mmPerUnit, (surfaceY - secondShallow) * mmPerUnit],
    shallowInDermis: inDermis(firstShallow) && inDermis(secondShallow),
  };
}

/**
 * Where the knot is tied for a buried stitch: the thread ends come out of the wound walls at the first bite's
 * entry and the second bite's exit (deep when done right), so the knot sits there rather than on the skin.
 * Null unless the last two passes are complete wall bites.
 */
export function buriedKnotAnchors<V extends { x: number; y: number; z: number }>(passes: readonly { entry: V; exit: V | null; entryWall?: boolean; exitWall?: boolean }[]) {
  const last = passes.slice(-2);
  if (last.length < 2 || !last.every((p) => p.entryWall && p.exitWall && p.exit)) return null;
  return { entry: last[0].entry, exit: last[1].exit! };
}

export function describeBuriedStitch(grade: BuriedStitchGrade | null) {
  if (!grade) return 'Buried stitch: from inside the wound, bite one side deep to superficial, then the other side superficial to deep, so the knot sits at the bottom';
  const fixes: string[] = [];
  if (!grade.oppositeSides) fixes.push('take the second bite on the other side of the wound');
  if (!grade.knotBuried) fixes.push('first bite deep to superficial, second superficial to deep, so the knot ends up deep');
  if (!grade.shallowInDermis) {
    const [a, b] = grade.shallowDepthsMm.map((mm) => mm.toFixed(1));
    fixes.push(`keep the shallow ends in the dermis (now ${a} and ${b} mm below the skin)`);
  }
  if (!fixes.length) return 'Buried stitch: opposite sides, deep → superficial → deep, shallow ends in the dermis · knot will sit at the bottom · good';
  return `Buried stitch: ${fixes.join(' · ')}`;
}
