/** Vessel anastomosis patency test (roadmap). Releasing the clamp shows the result: a stitch that
 * caught the back wall sews the lumen shut (no flow, clot risk); a gap between neighbouring stitches
 * much wider than even spacing leaks. Approximate: from the saved stitches' positions around the
 * vessel and whether each caught the back wall while it was placed. */
/** A gap wider than this many times the even spacing (for the suggested count) leaks. */
export const LEAK_GAP_FACTOR = 1.5;

export interface PatencyResult { patent: boolean; backWalled: number[]; leaks: Array<{ after: number; degrees: number }> }

/** `angles`: each saved stitch's position around the vessel (radians, in placing order);
 * `backWalled`: whether that stitch caught the back wall; `suggested`: stitches for this vessel. */
export function patencyTest(angles: readonly number[], backWalled: readonly boolean[], suggested: number): PatencyResult {
  const full = Math.PI * 2;
  const caught = backWalled.map((b, i) => (b ? i + 1 : 0)).filter(Boolean);
  const order = angles.map((a, i) => ({ a: ((a % full) + full) % full, n: i + 1 })).sort((x, y) => x.a - y.a);
  const limit = (full / Math.max(1, suggested)) * LEAK_GAP_FACTOR;
  const leaks: PatencyResult['leaks'] = [];
  if (order.length === 0) leaks.push({ after: 0, degrees: 360 });
  order.forEach((s, i) => {
    const next = order[(i + 1) % order.length];
    const gap = order.length === 1 ? full : ((next.a - s.a + full) % full) || full;
    if (gap > limit) leaks.push({ after: s.n, degrees: Math.round((gap * 180) / Math.PI) });
  });
  return { patent: !caught.length && !leaks.length, backWalled: caught, leaks };
}

export function describePatency(r: PatencyResult) {
  if (r.backWalled.length) return `Patency test: no flow · stitch ${r.backWalled.join(', ')} caught the back wall and sewed the vessel shut (clot risk)`;
  if (r.leaks.length) return `Patency test: flow, but it leaks · ${r.leaks.map((l) => (l.after ? `a ${l.degrees}° gap after stitch ${l.after}` : 'no stitches')).join(', ')} · add a stitch there`;
  return 'Patency test: patent · no leaks, no back-walled stitches';
}

/** The state the patency test needs during an anastomosis: whether each saved stitch caught the back
 * wall while it was placed, and the last result shown. */
export class PatencyLog {
  readonly backWalled: boolean[] = [];
  private caughtNow = false;
  text = '';
  /** The current bite reached the back wall. */
  markCaught() { this.caughtNow = true; }
  /** A stitch was saved: remember whether it caught the back wall; any shown result is now stale. */
  saveStitch() { this.backWalled.push(this.caughtNow); this.caughtNow = false; this.text = ''; }
  run(angles: readonly number[], suggested: number) { this.text = describePatency(patencyTest(angles, this.backWalled, suggested)); return this.text; }
  clear() { this.backWalled.length = 0; this.caughtNow = false; this.text = ''; }
}
