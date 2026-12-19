import { Quaternion, Vector3 } from 'three';
import { localCorners, type TrackerType } from './prismPose';

/**
 * Learned ring marker positions (Lance, 2026-12-19: "Build marker fix").
 *
 * In the 2026-12-18 8:37 PM recording about a quarter of the forceps stereo fits were rejected
 * (median 22 px against a 3 px limit), almost always when marker 13 or an angled marker (16/17)
 * was in view: those labels sit a little differently on the real ring than the nominal geometry
 * in prismPose.ts says. This module learns, per marker ID, a rigid correction of its square in
 * the ring's body frame, from frames where the other markers already give a good stereo fit:
 *
 *   C = P⁻¹ · P_F
 *
 * where P is the body pose fitted without marker F, and P_F the body pose fitted from F alone
 * with its nominal corners. Corrected corners are C applied to the nominal ones.
 *
 * Markers whose learned correction is within MIN_CORRECTION_* of nominal stay nominal, so the
 * markers that already agree keep defining the body frame. Approximate: each sample is only as
 * good as the camera calibration and a 12 mm marker's corners.
 */

/** Samples needed before a marker's correction is used. */
export const MIN_SAMPLES = 30;
/** Most recent samples kept per marker. */
export const MAX_SAMPLES = 200;
/** A sample is kept for the estimate only within this distance of the median, mm. */
export const SAMPLE_INLIER_MM = 3;
/** ...and this angle from the median-nearest sample, radians. */
export const SAMPLE_INLIER_RADIANS = (6 * Math.PI) / 180;
/** At least this share of samples must be inliers for a correction to be trusted. */
export const MIN_INLIER_SHARE = 0.6;
/** Corrections smaller than both of these are ignored (the marker stays nominal). */
export const MIN_CORRECTION_MM = 0.8;
export const MIN_CORRECTION_RADIANS = (2 * Math.PI) / 180;

export type RigidTransform = { quaternion: Quaternion; translation: Vector3 };
export type FaceCorrection = RigidTransform & { samples: number };

type Sample = RigidTransform;

/** C = P⁻¹ · P_F (see the header). */
export function correctionFromPoses(body: RigidTransform, faceOnly: RigidTransform): RigidTransform {
  const inverse = body.quaternion.clone().invert();
  return {
    quaternion: inverse.clone().multiply(faceOnly.quaternion).normalize(),
    translation: faceOnly.translation.clone().sub(body.translation).applyQuaternion(inverse),
  };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** Robust mean of correction samples, or null when they are too few or too scattered. */
export function robustCorrection(samples: readonly Sample[]): FaceCorrection | null {
  if (samples.length < MIN_SAMPLES) return null;
  const centre = new Vector3(
    median(samples.map((s) => s.translation.x)),
    median(samples.map((s) => s.translation.y)),
    median(samples.map((s) => s.translation.z)),
  );
  const reference = samples.reduce((best, s) => (s.translation.distanceTo(centre) < best.translation.distanceTo(centre) ? s : best));
  const inliers = samples.filter(
    (s) => s.translation.distanceTo(centre) <= SAMPLE_INLIER_MM && s.quaternion.angleTo(reference.quaternion) <= SAMPLE_INLIER_RADIANS,
  );
  if (inliers.length < MIN_SAMPLES || inliers.length < samples.length * MIN_INLIER_SHARE) return null;
  const translation = inliers.reduce((sum, s) => sum.add(s.translation), new Vector3()).multiplyScalar(1 / inliers.length);
  // Small spread: sign-aligned component average, then normalise.
  const sum = { x: 0, y: 0, z: 0, w: 0 };
  for (const s of inliers) {
    const q = s.quaternion;
    const sign = q.dot(reference.quaternion) < 0 ? -1 : 1;
    sum.x += sign * q.x;
    sum.y += sign * q.y;
    sum.z += sign * q.z;
    sum.w += sign * q.w;
  }
  const quaternion = new Quaternion(sum.x, sum.y, sum.z, sum.w).normalize();
  return { quaternion, translation, samples: inliers.length };
}

/** Whether a correction is big enough to use (else the marker stays nominal). */
export function significant(correction: RigidTransform): boolean {
  return correction.translation.length() >= MIN_CORRECTION_MM || correction.quaternion.angleTo(new Quaternion()) >= MIN_CORRECTION_RADIANS;
}

/** A marker square's corners in the body frame: nominal, or corrected when a correction applies. */
export type CornerSource = (markerId: number, face: number, type: TrackerType) => Vector3[];

export const nominalCorners: CornerSource = (_id, face, type) => localCorners(face, type);

/**
 * The live set of learned corrections and their samples, per tracker type. `enabled` is the
 * switch (off by default): when off, `corners` returns the nominal geometry and nothing is learned.
 */
export class RingFaceCorrections {
  enabled = false;
  private trackerType: TrackerType | null = null;
  private readonly samples = new Map<number, Sample[]>();
  private readonly corrections = new Map<number, FaceCorrection>();

  /** Corners used by the stereo fits (src/input/stereoRigPose.ts). */
  readonly corners: CornerSource = (id, face, type) => {
    const nominal = localCorners(face, type);
    const correction = this.enabled && type === this.trackerType ? this.corrections.get(id) : undefined;
    if (!correction) return nominal;
    return nominal.map((p) => p.clone().applyQuaternion(correction.quaternion).add(correction.translation));
  };

  /** Starts over when the tracker type changes (corrections belong to one ring layout). */
  useTrackerType(type: TrackerType) {
    if (type === this.trackerType) return;
    this.trackerType = type;
    this.forget();
  }

  /** Adds one correction sample for a marker and updates its correction. */
  addSample(id: number, sample: Sample) {
    const list = this.samples.get(id) ?? [];
    list.push({ quaternion: sample.quaternion.clone(), translation: sample.translation.clone() });
    if (list.length > MAX_SAMPLES) list.shift();
    this.samples.set(id, list);
    const estimate = robustCorrection(list);
    if (estimate && significant(estimate)) this.corrections.set(id, estimate);
    else if (estimate) this.corrections.delete(id);
  }

  correction(id: number): FaceCorrection | undefined {
    return this.corrections.get(id);
  }

  sampleCount(id: number): number {
    return this.samples.get(id)?.length ?? 0;
  }

  /** Marker IDs with samples, sorted. */
  ids(): number[] {
    return [...this.samples.keys()].sort((a, b) => a - b);
  }

  forget() {
    this.samples.clear();
    this.corrections.clear();
  }

  /** Saved form: the corrections only (samples are rebuilt while tracking). */
  serialize() {
    return {
      version: 1,
      trackerType: this.trackerType,
      faces: Object.fromEntries(
        [...this.corrections].map(([id, c]) => [id, { quaternion: c.quaternion.toArray(), translation: c.translation.toArray(), samples: c.samples }]),
      ),
    };
  }

  /** Restores saved corrections; ignores malformed data or another tracker type. */
  restore(raw: unknown, type: TrackerType) {
    this.useTrackerType(type);
    if (!raw || typeof raw !== 'object') return;
    const data = raw as { version?: unknown; trackerType?: unknown; faces?: unknown };
    if (data.version !== 1 || data.trackerType !== type || !data.faces || typeof data.faces !== 'object') return;
    for (const [key, value] of Object.entries(data.faces as Record<string, unknown>)) {
      const id = Number(key);
      const face = value as { quaternion?: unknown; translation?: unknown; samples?: unknown };
      const q = face.quaternion, t = face.translation;
      const finite = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x));
      if (!Number.isInteger(id) || !finite(q, 4) || !finite(t, 3)) continue;
      const quaternion = new Quaternion(q[0], q[1], q[2], q[3]);
      if (quaternion.length() < 0.5) continue;
      const translation = new Vector3(t[0], t[1], t[2]);
      // Saved corrections are bounded like learned ones: a marker label cannot be centimetres off.
      if (translation.length() > 15) continue;
      this.corrections.set(id, { quaternion: quaternion.normalize(), translation, samples: Number(face.samples) || MIN_SAMPLES });
    }
  }
}

/** The app's shared corrections (stereo fits read them; the stereo panel switches them on). */
export const ringFaceCorrections = new RingFaceCorrections();
