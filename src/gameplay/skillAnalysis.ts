/**
 * Skill Analysis (2026-11-27, mockup): practice motion measures from the needle driver's tip in
 * the 3D scene (it follows the camera when tracking is on). Approximate practice measures, not a
 * validated assessment. Each value's definition is next to it.
 */

/** Seconds of history kept for the path and speed charts. */
export const HISTORY_SECONDS = 120;
/** Magnification assumed for microsurgery tremor readings (Lance, 2026-12-01). */
export const MICROSCOPE_MAGNIFICATION = 4;
/** Samples per second recorded (the display runs faster; this keeps the history small). */
export const SAMPLE_HZ = 20;
/** A speed change larger than this between samples counts as abrupt (mm/s). */
export const ABRUPT_SPEED_CHANGE_MM_S = 60;
/** Below this tip speed the hand is resting, not moving (mm/s). */
export const MOVING_SPEED_MM_S = 5;

export interface SkillSample {
  /** Seconds since the session started. */
  t: number;
  /** Tip position seen from above (mm). */
  x: number;
  z: number;
  /** The forceps are holding the skin edge this sample, and whether the hold is safe. */
  holding: boolean;
  safeHold: boolean;
}

export interface SkillReport {
  seconds: number;
  pathLengthCm: number;
  /** Share (0–1) of moving samples without an abrupt speed change; null before any movement. */
  smoothness: number | null;
  /** Mean entry/exit symmetry of completed needle passes (mm); null before any. */
  accuracyMm: number | null;
  /** Share (0–1) of forceps hold time without over-stretching or slipping; null before any hold. */
  jawsControl: number | null;
  /** The tip path seen from above (mm), and the ideal: the shortest route from its start through
   * each needle entry point, in order, to its end (straight start → end before any pass). */
  path: Array<{ x: number; z: number }>;
  ideal: Array<{ x: number; z: number }> | null;
  /** Tip speed over time (s, mm/s). */
  speed: Array<{ t: number; v: number }>;
  /** Tip tremor (mm RMS): jitter of each sample about the midpoint of its neighbours; null before enough samples. */
  tremorMm?: number | null;
  /** Tip tremor over the whole session (mm RMS, same measure as `tremorMm`); null before enough samples. */
  sessionTremorMm?: number | null;
  /** Optical magnification the trainee works under (microsurgery), to show tremor as it looks; absent or 1 = naked eye. */
  viewMagnification?: number;
  /** Tip path per needle entry (cm): economy of motion per stitch; null before the first entry. */
  pathPerPassCm?: number | null;
  /** Seconds the tip stayed below MOVING_SPEED_MM_S (economy of motion). */
  idleSeconds?: number;
  /** Driver/forceps tip bumps outside needle handoffs (src/gameplay/tipCollisions.ts), when counted. */
  tipCollisions?: number;
  /** Sustained pulls that dragged the taut thread through tissue (sawingPulls.ts). */
  sawingPulls?: number;
  /** Share of in-tissue time following the needle's curve rather than pushing (rotationScore.ts). */
  rotatingShare?: number | null;
  /** Share of skin-hold time with the forceps jaws squeezed shut (crushScore.ts). */
  crushShare?: number | null;
  /** Instrument tip touchdowns outside the sterile field (sterileField.ts). */
  sterileBreaks?: number;
  /** In-tissue needle regrasps, and how many landed on the tip (src/suture/gripPosition.ts), when counted. */
  /** Instrument shafts crossing away from the tips (src/gameplay/tipCollisions.ts), when counted. */
  shaftCrossings?: number;
  /** pulls / followedCurve (0.547): pull-throughs after an in-tissue regrasp and how many followed the needle's curve (src/gameplay/rotationScore.ts). */
  regrasps?: { total: number; onTip: number; pulls?: number; followedCurve?: number };
  /** Completed passes, and how many exited behind an instrument from the view camera (src/scene/blindBite.ts). */
  blindExits?: { total: number; hidden: number };
  /** Needle entries made with the edge everted by the forceps (src/gameplay/edgePresentation.ts). */
  edgePresentation?: { total: number; everted: number };
  /** Needle drops and forceps-to-driver load times in seconds (src/gameplay/needleHandling.ts). */
  needleHandling?: { drops: number; regrabs: number; loads: readonly number[] };
  /** Driver loads of the needle and how many were about two-thirds back from the tip (src/suture/gripPosition.ts). */
  needleLoading?: { total: number; good: number };
}

/**
 * Live tremor (roadmap, 2026-11-28): RMS distance (mm) of each tip sample from the midpoint of its
 * neighbours, which ignores smooth movement and keeps the fast back-and-forth jitter.
 */
export function tremorMm(points: ReadonlyArray<{ x: number; z: number }>) {
  if (points.length < 3) return null;
  let sum = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i - 1].x + points[i + 1].x) / 2;
    const mz = (points[i - 1].z + points[i + 1].z) / 2;
    sum += (points[i].x - mx) ** 2 + (points[i].z - mz) ** 2;
  }
  return Math.sqrt(sum / (points.length - 2));
}

/** Seconds between samples while the tip moved slower than MOVING_SPEED_MM_S (economy of motion). */
export function idleSeconds(samples: ReadonlyArray<{ t: number; x: number; z: number }>) {
  let idle = 0;
  for (let i = 1; i < samples.length; i++) {
    const dt = samples[i].t - samples[i - 1].t;
    if (dt <= 0) continue;
    const speed = Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z) / dt;
    if (speed < MOVING_SPEED_MM_S) idle += dt;
  }
  return idle;
}

export class SkillRecorder {
  private samples: SkillSample[] = [];
  private totalPathMm = 0;
  /** Whole-session tremor: sum of squared jitter and how many samples it covers (kept beyond HISTORY_SECONDS). */
  private tremorSumSq = 0;
  private tremorCount = 0;
  private lastAt = -Infinity;

  /** Add a sample; ignored when it comes sooner than 1/SAMPLE_HZ after the last one. */
  add(sample: SkillSample) {
    if (sample.t - this.lastAt < 1 / SAMPLE_HZ - 1e-9) return;
    const previous = this.samples.at(-1);
    if (previous) this.totalPathMm += Math.hypot(sample.x - previous.x, sample.z - previous.z);
    const beforePrevious = this.samples.at(-2);
    if (previous && beforePrevious) {
      // Same jitter as tremorMm(): the middle sample's distance from the midpoint of its neighbours.
      const mx = (beforePrevious.x + sample.x) / 2;
      const mz = (beforePrevious.z + sample.z) / 2;
      this.tremorSumSq += (previous.x - mx) ** 2 + (previous.z - mz) ** 2;
      this.tremorCount++;
    }
    this.samples.push(sample);
    this.lastAt = sample.t;
    while (this.samples.length && sample.t - this.samples[0].t > HISTORY_SECONDS) this.samples.shift();
  }

  /** Running whole-session tremor totals, for per-stretch tremor (endurance drift). */
  tremorTotals() {
    return { sumSq: this.tremorSumSq, count: this.tremorCount };
  }

  clear() {
    this.samples = [];
    this.totalPathMm = 0;
    this.tremorSumSq = 0;
    this.tremorCount = 0;
    this.lastAt = -Infinity;
  }

  get pathLengthMm() {
    return this.totalPathMm;
  }

  report(seconds: number, passSymmetriesMm: readonly number[], waypoints: ReadonlyArray<{ x: number; z: number }> = []): SkillReport {
    const samples = this.samples;
    const speed: Array<{ t: number; v: number }> = [];
    for (let i = 1; i < samples.length; i++) {
      const dt = samples[i].t - samples[i - 1].t;
      if (dt > 0) speed.push({ t: samples[i].t, v: Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z) / dt });
    }
    let moving = 0;
    let smooth = 0;
    for (let i = 1; i < speed.length; i++) {
      if (speed[i].v < MOVING_SPEED_MM_S && speed[i - 1].v < MOVING_SPEED_MM_S) continue;
      moving++;
      if (Math.abs(speed[i].v - speed[i - 1].v) <= ABRUPT_SPEED_CHANGE_MM_S) smooth++;
    }
    const held = samples.filter((s) => s.holding);
    const mean = (values: readonly number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
    const first = samples[0];
    const last = samples.at(-1);
    return {
      seconds,
      pathLengthCm: this.totalPathMm / 10,
      // Economy of motion per stitch (roadmap, 2026-12-01): whole path over the entries made.
      pathPerPassCm: waypoints.length ? this.totalPathMm / 10 / waypoints.length : null,
      smoothness: moving ? smooth / moving : null,
      accuracyMm: mean(passSymmetriesMm),
      jawsControl: held.length ? held.filter((s) => s.safeHold).length / held.length : null,
      path: samples.map((s) => ({ x: s.x, z: s.z })),
      ideal: first && last && first !== last ? [{ x: first.x, z: first.z }, ...waypoints.map((w) => ({ x: w.x, z: w.z })), { x: last.x, z: last.z }] : null,
      speed,
      // Last ~5 s of tip samples for a live reading.
      tremorMm: tremorMm(samples.slice(-5 * SAMPLE_HZ)),
      // Whole session, for a per-session score (roadmap: live tremor meter, 2026-11-30).
      sessionTremorMm: this.tremorCount ? Math.sqrt(this.tremorSumSq / this.tremorCount) : null,
      idleSeconds: idleSeconds(samples),
    };
  }
}
