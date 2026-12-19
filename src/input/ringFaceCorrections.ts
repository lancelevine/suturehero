import { Quaternion, Vector3 } from 'three';
import { localCorners, type TrackerType } from './prismPose';

/**
 * Learned ring marker positions (Lance, 2026-12-19: "Guided turn capture").
 *
 * The stereo fit (src/input/stereoRigPose.ts) assumes every marker sits exactly where the nominal
 * ring geometry (src/input/prismPose.ts) puts it. A per-marker rigid correction, solved in one batch
 * from a guided capture (src/input/ringBundleAdjust.ts), moves a marker's square in the ring's body
 * frame. Off unless `enabled` (the stereo panel's switch); approximate, since it is only as good as
 * the capture and the camera calibration.
 */

export type RigidTransform = { quaternion: Quaternion; translation: Vector3 };

/** A saved correction this far from nominal is refused as implausible (mm). */
export const MAX_CORRECTION_MM = 15;

/** A marker square's corners in the body frame for one marker ID. */
export type CornerSource = (markerId: number, face: number, type: TrackerType) => Vector3[];

export const nominalCorners: CornerSource = (_id, face, type) => localCorners(face, type);

/** Corners of `face` with `correction` applied (nominal when there is none). */
export function correctedCorners(face: number, type: TrackerType, correction?: RigidTransform): Vector3[] {
  const nominal = localCorners(face, type);
  if (!correction) return nominal;
  return nominal.map((p) => p.clone().applyQuaternion(correction.quaternion).add(correction.translation));
}

/** Corner source from a plain map of corrections (used while solving). */
export function cornersFrom(corrections: ReadonlyMap<number, RigidTransform>): CornerSource {
  return (id, face, type) => correctedCorners(face, type, corrections.get(id));
}

export class RingFaceCorrections {
  /** The switch: off uses the nominal geometry everywhere. */
  enabled = false;
  private trackerType: TrackerType | null = null;
  private readonly corrections = new Map<number, RigidTransform>();

  /** Corners used by the stereo fits. */
  readonly corners: CornerSource = (id, face, type) =>
    correctedCorners(face, type, this.enabled && type === this.trackerType ? this.corrections.get(id) : undefined);

  /** Replaces the corrections for these marker IDs (others are kept). */
  set(type: TrackerType, corrections: ReadonlyMap<number, RigidTransform>) {
    if (type !== this.trackerType) this.corrections.clear();
    this.trackerType = type;
    for (const [id, c] of corrections) this.corrections.set(id, { quaternion: c.quaternion.clone().normalize(), translation: c.translation.clone() });
  }

  get(id: number): RigidTransform | undefined {
    return this.corrections.get(id);
  }

  ids(): number[] {
    return [...this.corrections.keys()].sort((a, b) => a - b);
  }

  forget() {
    this.corrections.clear();
  }

  serialize() {
    return {
      version: 1,
      trackerType: this.trackerType,
      faces: Object.fromEntries([...this.corrections].map(([id, c]) => [id, { quaternion: c.quaternion.toArray(), translation: c.translation.toArray() }])),
    };
  }

  /** Restores saved corrections; ignores malformed or implausible entries. */
  restore(raw: unknown) {
    this.forget();
    if (!raw || typeof raw !== 'object') return;
    const data = raw as { version?: unknown; trackerType?: unknown; faces?: unknown };
    if (data.version !== 1 || !['prism', 'ring6', 'ring8'].includes(String(data.trackerType)) || !data.faces || typeof data.faces !== 'object') return;
    this.trackerType = data.trackerType as TrackerType;
    const finite = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x));
    for (const [key, value] of Object.entries(data.faces as Record<string, unknown>)) {
      const id = Number(key);
      const face = (value ?? {}) as { quaternion?: unknown; translation?: unknown };
      if (!Number.isInteger(id) || !finite(face.quaternion, 4) || !finite(face.translation, 3)) continue;
      const quaternion = new Quaternion(...(face.quaternion as [number, number, number, number]));
      const translation = new Vector3(...(face.translation as [number, number, number]));
      if (quaternion.length() < 0.5 || translation.length() > MAX_CORRECTION_MM) continue;
      this.corrections.set(id, { quaternion: quaternion.normalize(), translation });
    }
  }
}

/** The app's shared corrections (stereo fits read them; the stereo panel switches them on). */
export const ringFaceCorrections = new RingFaceCorrections();
