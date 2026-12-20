import type { MarkerObservation } from './arucoTracking';
import { localCorners, solvePrismPose, type PrismPose, type TrackerType } from './prismPose';
import { markerSidePx } from './trackerDistance';

/**
 * Single-camera tracker-centre depth from all visible ring faces fitted together (build 0.536).
 *
 * The older distance used only the chosen face's own planar pose and moved it to the tracker centre with that
 * face's noisy tilt. Offline test (synthetic projected corners, 0.2 px noise, ring8): one face gives depth
 * noise of 1–45 mm (SD) depending on tilt and distance; all faces together give 0.1–0.2 mm.
 * Synthetic only. ?monoDepth=face restores the single-face distance.
 */

/** Fits worse than this (RMS px) fall back to the single-face distance... */
export const MULTI_FACE_MAX_ERROR_PX = 2;
/** ...unless the error is below this share of the mean marker side (large, close markers have larger px errors). */
export const MULTI_FACE_MAX_ERROR_SIDE_FRACTION = 0.03;
/** Fewer visible faces than this fall back to the single-face distance (one face has ambiguous tilt). */
export const MULTI_FACE_MIN_FACES = 2;

/** Faces must have been decoded (not only followed by optical flow) within this long (ms); as rotation (RotationTracker FLOW_ROTATION_DECODE_MS). */
export const MULTI_FACE_DECODE_MS = 650;

export type MonoDepthMode = 'faces' | 'face';

export function monoDepthMode(search: string): MonoDepthMode {
  return new URLSearchParams(search).get('monoDepth') === 'face' ? 'face' : 'faces';
}

export interface MultiFaceDepth {
  depthMm: number;
  errorPx: number;
  faces: number;
  pose: PrismPose;
}

/**
 * Camera-axis depth (mm) of the tracker centre from every visible face of one instrument, or null when fewer than
 * two faces are visible or the fit is poor. `ids` lists the instrument's marker IDs in face order.
 */
export function multiFaceDepth(
  markers: readonly MarkerObservation[],
  ids: readonly number[],
  trackerType: TrackerType,
  width: number,
  height: number,
  previous?: PrismPose,
  focalPx?: number,
): MultiFaceDepth | null {
  const faces = markers.flatMap((marker) => {
    const index = ids.indexOf(marker.id);
    return index >= 0 && marker.corners.length === 4 ? [{ ...marker, id: index }] : [];
  });
  if (faces.length < MULTI_FACE_MIN_FACES) return null;
  const meanSide = faces.reduce((sum, face) => sum + markerSidePx(face.corners), 0) / faces.length;
  const limit = Math.max(MULTI_FACE_MAX_ERROR_PX, MULTI_FACE_MAX_ERROR_SIDE_FRACTION * meanSide);
  let pose = solvePrismPose(faces, 0, width, height, previous, undefined, trackerType, focalPx);
  let used = faces;
  // One badly located face (oblique, blurred) spoils the fit: retry without the face that fits worst.
  if (pose && !(pose.error < limit) && faces.length > MULTI_FACE_MIN_FACES) {
    const worst = worstFace(faces, pose, trackerType, width, height, focalPx);
    const rest = faces.filter((_, i) => i !== worst);
    const retry = solvePrismPose(rest, 0, width, height, previous, undefined, trackerType, focalPx);
    if (retry && retry.error < pose.error) {
      pose = retry;
      used = rest;
    }
  }
  if (!pose || !Number.isFinite(pose.translation.z) || pose.translation.z <= 0) return null;
  if (!(pose.error < limit)) return null;
  return { depthMm: pose.translation.z, errorPx: pose.error, faces: used.length, pose };
}

/** Index of the face whose corners are furthest (RMS px) from where `pose` puts them. */
function worstFace(faces: readonly MarkerObservation[], pose: PrismPose, trackerType: TrackerType, width: number, height: number, focalPx?: number): number {
  // Same pinhole model as solvePrismPose.
  const focal = focalPx ?? width / (2 * Math.tan((70 * Math.PI) / 360 / 2));
  let worst = 0;
  let worstError = -1;
  faces.forEach((face, i) => {
    const local = localCorners(face.id, trackerType);
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const point = local[k].clone().applyQuaternion(pose.quaternion).add(pose.translation);
      const u = (focal * point.x) / point.z + width / 2;
      const v = (focal * point.y) / point.z + height / 2;
      sum += (u - face.corners[k].x) ** 2 + (v - face.corners[k].y) ** 2;
    }
    if (sum > worstError) {
      worstError = sum;
      worst = i;
    }
  });
  return worst;
}
