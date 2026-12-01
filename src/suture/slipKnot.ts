/**
 * Square knots that turn into slip knots (roadmap, 2026-12-01). When the tyer pulls one strand much
 * harder than the other while snugging a locking throw (UnevenPullCheck), the square knot flips into a
 * sliding half hitch: the latest throw is converted to run the same way as the one before, so the
 * knot no longer counts as locked and slides like a sliding knot. Off by default (`?slipKnot=1`)
 * until checked on hardware; approximate, from the knot model's relative strand demand.
 */
export function slipKnotRequested(search: string = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('slipKnot') === '1';
}

/** Converts the latest throw when a new uneven-pull episode starts during a knot with ≥ 2 throws. */
export class SlipKnotConverter {
  private episodes = 0;
  conversions = 0;

  update(episodes: number, sequence: { throws: readonly unknown[]; convertLast?(): boolean } | undefined) {
    if (episodes < this.episodes) this.episodes = 0;
    if (episodes > this.episodes && sequence && sequence.throws.length >= 2 && sequence.convertLast?.()) this.conversions++;
    this.episodes = episodes;
  }

  reset() {
    this.episodes = 0;
    this.conversions = 0;
  }
}
