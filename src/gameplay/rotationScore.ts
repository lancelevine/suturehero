/** "Rotate, don't push" (roadmap). While the needle is in tissue, time spent following the
 * needle's curve (rotating the wrist) versus forcing it off the curve (pushing straight), which
 * widens the puncture. Uses the free pass's forcing warning, so it is approximate. */
export class RotationScore {
  inTissueSeconds = 0;
  pushingSeconds = 0;
  update(inTissue: boolean, forcing: boolean, dt: number) {
    if (!inTissue || dt <= 0) return;
    this.inTissueSeconds += dt;
    if (forcing) this.pushingSeconds += dt;
  }
  /** Share of in-tissue time spent rotating along the curve (null before any time in tissue). */
  get rotatingShare(): number | null {
    return this.inTissueSeconds > 0 ? 1 - this.pushingSeconds / this.inTissueSeconds : null;
  }
  reset() { this.inTissueSeconds = 0; this.pushingSeconds = 0; }
}

/** A bite rotated along the curve for at least this share of its time in tissue grades as rotated. */
export const ROTATED_BITE_SHARE = 0.8;

/** Per-bite rotation (roadmap: "Rotate, don't push", 2026-12-01): the rotating share of each bite,
 * from entering the tissue to leaving it. */
export class BiteRotation {
  readonly bites: number[] = [];
  private current = new RotationScore();
  private wasInTissue = false;

  update(inTissue: boolean, forcing: boolean, dt: number) {
    if (inTissue) this.current.update(true, forcing, dt);
    if (!inTissue && this.wasInTissue) {
      const share = this.current.rotatingShare;
      if (share !== null) this.bites.push(share);
      this.current = new RotationScore();
    }
    this.wasInTissue = inTissue;
  }

  reset() {
    this.bites.length = 0;
    this.current = new RotationScore();
    this.wasInTissue = false;
  }
}

export function describeLastBiteRotation(bites: readonly number[]) {
  if (!bites.length) return '';
  const last = bites[bites.length - 1];
  const rotated = bites.filter((b) => b >= ROTATED_BITE_SHARE).length;
  const verdict = last >= ROTATED_BITE_SHARE ? 'rotated along the curve ✓' : 'pushed off the curve · turn the wrist to follow the needle';
  return `Last bite ${Math.round(last * 100)}% ${verdict} · ${rotated}/${bites.length} bites rotated`;
}
