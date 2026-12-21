/** Forcing shorter than this (s) is ignored as a tracking spike (build 0.543, Lance's decision);
 * a longer stretch counts in full from its start. `?forcingScore=instant` counts every frame again. */
export const MIN_FORCING_S = 0.3;

export function minForcingSeconds(search: string = typeof location === 'undefined' ? '' : location.search): number {
  return new URLSearchParams(search).get('forcingScore') === 'instant' ? 0 : MIN_FORCING_S;
}

/** "Rotate, don't push" (roadmap). While the needle is in tissue, time spent following the
 * needle's curve (rotating the wrist) versus forcing it off the curve (pushing straight), which
 * widens the puncture. Uses the free pass's forcing warning, so it is approximate. Forcing that
 * lasts less than MIN_FORCING_S is treated as tracking jitter and not counted. */
export class RotationScore {
  inTissueSeconds = 0;
  pushingSeconds = 0;
  private forcingFor = 0;
  constructor(private readonly minForcingS = minForcingSeconds()) {}
  update(inTissue: boolean, forcing: boolean, dt: number) {
    if (!inTissue || dt <= 0) {
      this.forcingFor = 0;
      return;
    }
    this.inTissueSeconds += dt;
    if (!forcing) {
      this.forcingFor = 0;
      return;
    }
    const before = this.forcingFor;
    this.forcingFor += dt;
    if (this.forcingFor < this.minForcingS) return;
    // The frame that confirms a sustained stretch also counts the stretch so far.
    this.pushingSeconds += before < this.minForcingS ? this.forcingFor : dt;
  }
  /** Share of in-tissue time spent rotating along the curve (null before any time in tissue). */
  get rotatingShare(): number | null {
    return this.inTissueSeconds > 0 ? 1 - this.pushingSeconds / this.inTissueSeconds : null;
  }
  reset() { this.inTissueSeconds = 0; this.pushingSeconds = 0; this.forcingFor = 0; }
}

/** A bite rotated along the curve for at least this share of its time in tissue grades as rotated. */
export const ROTATED_BITE_SHARE = 0.8;

/** Per-bite rotation (roadmap: "Rotate, don't push", 2026-12-01): the rotating share of each bite,
 * from entering the tissue to leaving it. */
export class BiteRotation {
  readonly bites: number[] = [];
  private current: RotationScore;
  private wasInTissue = false;
  constructor(private readonly minForcingS = minForcingSeconds()) {
    this.current = new RotationScore(minForcingS);
  }

  update(inTissue: boolean, forcing: boolean, dt: number) {
    if (inTissue) this.current.update(true, forcing, dt);
    if (!inTissue && this.wasInTissue) {
      const share = this.current.rotatingShare;
      if (share !== null) this.bites.push(share);
      this.current = new RotationScore(this.minForcingS);
    }
    this.wasInTissue = inTissue;
  }

  reset() {
    this.bites.length = 0;
    this.current = new RotationScore(this.minForcingS);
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

/** Pull-through after a regrasp (roadmap "Needle regrasp check", 2026-12-21, build 0.547): from an
 * in-tissue regrasp until the needle leaves the tissue, the share of time spent following the
 * needle's curve (same forcing signal and short-spike rule as RotationScore). A pull counts as
 * following the curve at ROTATED_BITE_SHARE or more. Approximate, like RotationScore. */
export class PullThroughRotation {
  readonly pulls: number[] = [];
  private current: RotationScore | null = null;
  constructor(private readonly minForcingS = minForcingSeconds()) {}

  update(inTissue: boolean, regrasped: boolean, forcing: boolean, dt: number) {
    if (inTissue && regrasped) {
      this.finish();
      this.current = new RotationScore(this.minForcingS);
    }
    if (!this.current) return;
    if (!inTissue) {
      this.finish();
      return;
    }
    this.current.update(true, forcing, dt);
  }

  /** Pulls that followed the curve. */
  get followed(): number {
    return this.pulls.filter((share) => share >= ROTATED_BITE_SHARE).length;
  }

  private finish() {
    const share = this.current?.rotatingShare;
    if (share !== null && share !== undefined) this.pulls.push(share);
    this.current = null;
  }

  reset() {
    this.pulls.length = 0;
    this.current = null;
  }
}
