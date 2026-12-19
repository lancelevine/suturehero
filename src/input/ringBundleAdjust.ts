import { Quaternion, Vector3 } from 'three';
import type { MarkerObservation } from './arucoTracking';
import { linearSolve, trackerGeometry, type TrackerType } from './prismPose';
import { correctedCorners, cornersFrom, MAX_CORRECTION_MM, nominalCorners, type CornerSource, type RigidTransform } from './ringFaceCorrections';
import { undistort, type StereoCalibration } from './stereoGeometry';
import { fitStereoRigPose, solveStereoRigPose, STRICT } from './stereoRigPose';

/**
 * Guided turn capture solver (Lance, 2026-12-19). From many time-matched camera pairs of one
 * instrument turning slowly in front of both cameras, find where each ring marker really sits.
 *
 * Alternates two steps a few times: (1) fit the ring's pose in every frame with the current marker
 * positions; (2) holding those poses, fit each marker's rigid correction to all of its corners in
 * all frames at once (Huber-weighted reprojection error). One marker, the most seen, is the anchor
 * and stays nominal so the body frame cannot drift. Seeing a marker from many angles makes step 2
 * far steadier than any single frame (a per-frame version scattered 5–20 mm on the 12/18 recording).
 *
 * Approximate: assumes the camera calibration is right and the instrument is rigid.
 */

export type CaptureFrame = { first: MarkerObservation[]; second: MarkerObservation[] };
type Size = { width: number; height: number };

/** Alternation rounds. */
export const ROUNDS = 6;
/** A marker needs corners in at least this many posed frames to be corrected. */
export const MIN_FRAMES_PER_MARKER = 12;
/** Frames whose body fit is worse than this (RMS px) are not used to move markers. */
export const MAX_BODY_FIT_PX = 6;
/** Looser limits for posing frames while the marker positions are still wrong. */
const POSE_LIMITS = { rms: MAX_BODY_FIT_PX, corner: 3 * MAX_BODY_FIT_PX };
/** Huber threshold for corner residuals (px). */
const HUBER_PX = 2.5;
/** A solved correction beyond these is refused as implausible. */
export const MAX_CORRECTION_RADIANS = Number(process.env.RING_MAX_DEG ?? 25) * Math.PI / 180;

type Observation = { frame: number; camera: 0 | 1; face: number; points: { x: number; y: number }[]; fx: number; fy: number };

export type MarkerReport = { id: number; frames: number; translationMm: number; angleDeg: number; rmsBeforePx: number; rmsAfterPx: number; corrected: boolean };
export type RingSolveResult = {
  anchor: number;
  corrections: Map<number, RigidTransform>;
  markers: MarkerReport[];
  /** Strict stereo fits accepted on the captured frames, nominal vs corrected. */
  acceptedBefore: number;
  acceptedAfter: number;
  frames: number;
};

function rotationVector(q: Quaternion): Vector3 {
  const w = Math.min(1, Math.max(-1, q.w));
  const angle = 2 * Math.acos(Math.abs(w));
  const s = Math.sqrt(Math.max(0, 1 - w * w));
  if (s < 1e-9) return new Vector3();
  const sign = w < 0 ? -1 : 1;
  return new Vector3(q.x, q.y, q.z).multiplyScalar((sign * angle) / s);
}

function fromRotationVector(v: Vector3): Quaternion {
  const angle = v.length();
  return angle < 1e-12 ? new Quaternion() : new Quaternion().setFromAxisAngle(v.clone().multiplyScalar(1 / angle), angle);
}

export function solveRingFaces(cal: StereoCalibration, frames: CaptureFrame[], size1: Size, size2: Size, firstId: number, type: TrackerType): RingSolveResult {
  const faceCount = trackerGeometry(type).faceCount;
  const own = (m: MarkerObservation) => m.id >= firstId && m.id < firstId + faceCount && m.corners.length === 4;
  const clean = frames.map((f) => ({ first: f.first.filter(own), second: f.second.filter(own) })).filter((f) => f.first.length && f.second.length);
  const R = cal.stereo.rotation;
  const T = cal.stereo.translationMm;

  // Undistorted corners per marker sighting.
  const observations = new Map<number, Observation[]>();
  clean.forEach((frame, index) => {
    for (const [camera, markers, size] of [[0, frame.first, size1], [1, frame.second, size2]] as const) {
      const intrinsic = camera ? cal.camera2 : cal.camera1;
      const k = intrinsic.cameraMatrix;
      const source = intrinsic.imageSize ?? cal.imageSize;
      const fx = (k[0][0] * size.width) / source.width;
      const fy = (k[1][1] * size.height) / source.height;
      for (const marker of markers) {
        const points = marker.corners.map((p) => {
          const [x, y] = undistort(p, k, intrinsic.distortionCoefficients, source, size);
          return { x, y };
        });
        const list = observations.get(marker.id) ?? [];
        list.push({ frame: index, camera, face: marker.id - firstId, points, fx, fy });
        observations.set(marker.id, list);
      }
    }
  });
  const framesSeen = (id: number) => new Set((observations.get(id) ?? []).map((o) => o.frame)).size;
  const ids = [...observations.keys()].sort((a, b) => a - b);
  const anchor = ids.reduce((best, id) => (framesSeen(id) > framesSeen(best) ? id : best), ids[0] ?? firstId);

  const corrections = new Map<number, RigidTransform>();
  let poses: (RigidTransform | null)[] = clean.map(() => null);

  const residuals = (obs: Observation[], local: (o: Observation) => Vector3[]) => {
    const out: number[] = [];
    for (const o of obs) {
      const pose = poses[o.frame];
      if (!pose) continue;
      local(o).forEach((l, i) => {
        const w = l.clone().applyQuaternion(pose.quaternion).add(pose.translation);
        const p = o.camera ? new Vector3(R[0][0] * w.x + R[0][1] * w.y + R[0][2] * w.z + T[0], R[1][0] * w.x + R[1][1] * w.y + R[1][2] * w.z + T[1], R[2][0] * w.x + R[2][1] * w.y + R[2][2] * w.z + T[2]) : w;
        if (p.z < 30) {
          out.push(1e3, 1e3);
          return;
        }
        out.push(o.fx * (p.x / p.z - o.points[i].x), o.fy * (p.y / p.z - o.points[i].y));
      });
    }
    return out;
  };
  const huberCost = (r: number[]) => r.reduce((sum, e) => sum + (Math.abs(e) <= HUBER_PX ? e * e : 2 * HUBER_PX * Math.abs(e) - HUBER_PX * HUBER_PX), 0);
  const rms = (r: number[]) => (r.length ? Math.sqrt(r.reduce((s, e) => s + e * e, 0) / (r.length / 2)) : NaN);

  const poseAll = (corners: CornerSource) => {
    let previous: RigidTransform | undefined;
    poses = clean.map((frame) => {
      const fit = fitStereoRigPose(cal, frame.first, frame.second, size1, size2, firstId, type, previous, undefined, POSE_LIMITS, undefined, corners);
      if (fit) previous = fit;
      return fit && fit.errorPx <= MAX_BODY_FIT_PX ? { quaternion: fit.quaternion.clone(), translation: fit.translation.clone() } : null;
    });
  };

  // One marker's correction, refined with Levenberg–Marquardt on [rotation vector, translation].
  const solveMarker = (id: number, start: RigidTransform) => {
    const obs = (observations.get(id) ?? []).filter((o) => poses[o.frame]);
    let params = [...rotationVector(start.quaternion).toArray(), ...start.translation.toArray()];
    const transformOf = (p: number[]): RigidTransform => ({ quaternion: fromRotationVector(new Vector3(p[0], p[1], p[2])), translation: new Vector3(p[3], p[4], p[5]) });
    const evaluate = (p: number[]) => residuals(obs, (o) => correctedCorners(o.face, type, transformOf(p)));
    let current = evaluate(params);
    let lambda = 1e-3;
    for (let iteration = 0; iteration < 20; iteration++) {
      const steps = [1e-4, 1e-4, 1e-4, 1e-3, 1e-3, 1e-3];
      const jacobian = steps.map((h, j) => {
        const shifted = [...params];
        shifted[j] += h;
        return evaluate(shifted).map((value, i) => (value - current[i]) / h);
      });
      const weights = current.map((e) => Math.min(1, HUBER_PX / Math.max(1e-6, Math.abs(e))));
      const A = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => current.reduce((s, _e, r) => s + weights[r] * jacobian[i][r] * jacobian[j][r], 0)));
      const b = Array.from({ length: 6 }, (_, i) => -current.reduce((s, e, r) => s + weights[r] * jacobian[i][r] * e, 0));
      for (let i = 0; i < 6; i++) A[i][i] += lambda * (A[i][i] + 1e-6);
      const delta = linearSolve(A, b);
      if (!delta || !delta.every(Number.isFinite)) break;
      const next = params.map((v, i) => v + delta[i]);
      const candidate = evaluate(next);
      if (huberCost(candidate) < huberCost(current)) {
        params = next;
        current = candidate;
        lambda = Math.max(1e-7, lambda * 0.3);
        if (Math.hypot(...delta) < 1e-6) break;
      } else lambda = Math.min(1e6, lambda * 10);
    }
    return transformOf(params);
  };

  const markerFrames = (id: number) => new Set((observations.get(id) ?? []).filter((o) => poses[o.frame]).map((o) => o.frame)).size;
  const markerRms = (id: number, correction?: RigidTransform) => rms(residuals(observations.get(id) ?? [], (o) => correctedCorners(o.face, type, correction)));

  poseAll(nominalCorners);
  const before = new Map(ids.map((id) => [id, markerRms(id)]));
  for (let round = 0; round < ROUNDS; round++) {
    for (const id of ids) {
      if (id === anchor || markerFrames(id) < MIN_FRAMES_PER_MARKER) continue;
      const solved = solveMarker(id, corrections.get(id) ?? { quaternion: new Quaternion(), translation: new Vector3() });
      const plausible = solved.translation.length() <= Number(process.env.RING_MAX_MM ?? MAX_CORRECTION_MM) && solved.quaternion.angleTo(new Quaternion()) <= MAX_CORRECTION_RADIANS;
      if (plausible) corrections.set(id, solved);
      else corrections.delete(id);
    }
    poseAll(cornersFrom(corrections));
  }

  const accepted = (corners: CornerSource) => {
    let count = 0;
    let previous: RigidTransform | undefined;
    for (const frame of clean) {
      const pose = solveStereoRigPose(cal, frame.first, frame.second, size1, size2, firstId, type, previous, undefined, corners);
      if (pose) {
        count++;
        previous = pose;
      }
    }
    return count;
  };
  const markers: MarkerReport[] = ids.map((id) => {
    const c = corrections.get(id);
    return {
      id,
      frames: framesSeen(id),
      translationMm: c ? c.translation.length() : 0,
      angleDeg: c ? (c.quaternion.angleTo(new Quaternion()) * 180) / Math.PI : 0,
      rmsBeforePx: before.get(id) ?? NaN,
      rmsAfterPx: markerRms(id, c),
      corrected: !!c,
    };
  });
  return { anchor, corrections, markers, acceptedBefore: accepted(nominalCorners), acceptedAfter: accepted(cornersFrom(corrections)), frames: clean.length };
}

export { STRICT };
