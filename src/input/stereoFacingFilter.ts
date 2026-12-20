/**
 * Leaves out of the stereo rig fit any marker whose face points away from that camera in the instrument's
 * recent accepted pose (0.524).
 *
 * Optical flow keeps following a marker for a while after its face has turned out of view, and its corners then
 * shrink, skew or slide off the ring ("ghost" markers). In the 19 December recordings camera 1 often reported
 * four neighbouring side faces of the needle driver at once, which a six-sided ring cannot show to one camera,
 * and those ghosts made the joint fit fail. Every face used by an accepted fit in those recordings faced its
 * camera with a cosine of at least 0.24, so a face below MIN_FACING_COS in a pose under MAX_POSE_AGE_MS old
 * cannot really be visible. Offline replay of the 1:13 PM and 12:53 PM recordings: needle driver fits
 * 774 → 851 of 1163 and 587 → 607 of 759 frames, forceps 995 → 1001 and unchanged, no added pose flips
 * (150 ms: 811; 400 ms: 850 and 601).
 * Approximate: tuned on two recordings of one setup.
 *
 * `?stereoFacing=off` keeps every marker.
 */
import { Vector3, type Quaternion } from 'three';
import type { MarkerObservation } from './arucoTracking';
import { faceGeometry, trackerGeometry, type TrackerType } from './prismPose';
import type { StereoCalibration } from './stereoGeometry';

/** A face whose normal makes a smaller cosine than this with the camera's line of sight is not visible. */
export const MIN_FACING_COS = 0.2;
/** Only a pose accepted this recently (ms) is trusted to say which faces are visible. */
export const MAX_POSE_AGE_MS = 250;

export function stereoFacingFilterRequested(search = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('stereoFacing') !== 'off';
}

type BodyPose = { quaternion: Quaternion; translation: Vector3 };

/**
 * How squarely a face looks at the camera in this pose: the cosine between the face normal and the line
 * from the camera to the face centre (camera 1 frame for camera 0; camera 2 via the stereo extrinsics).
 */
export function faceFacingCos(calibration: StereoCalibration, face: number, type: TrackerType, pose: BodyPose, camera: 0 | 1) {
  const geometry = faceGeometry(face, type);
  let normal = new Vector3(0, 0, 1).applyQuaternion(geometry.rotation).applyQuaternion(pose.quaternion);
  let centre = geometry.center.clone().applyQuaternion(pose.quaternion).add(pose.translation);
  if (camera === 1) {
    const R = calibration.stereo.rotation;
    const T = calibration.stereo.translationMm;
    const rotate = (v: Vector3) => new Vector3(
      R[0][0] * v.x + R[0][1] * v.y + R[0][2] * v.z,
      R[1][0] * v.x + R[1][1] * v.y + R[1][2] * v.z,
      R[2][0] * v.x + R[2][1] * v.y + R[2][2] * v.z,
    );
    normal = rotate(normal);
    centre = rotate(centre).add(new Vector3(T[0], T[1], T[2]));
  }
  return normal.dot(centre.normalize());
}

/**
 * The markers this camera can really see: the instrument's own markers whose face points away from the camera
 * in `pose` are dropped; other markers pass untouched. Without a recent pose everything passes.
 */
export function dropBackFacingMarkers(
  calibration: StereoCalibration,
  markers: MarkerObservation[],
  camera: 0 | 1,
  firstId: number,
  type: TrackerType,
  pose: BodyPose | undefined,
  poseAgeMs: number | undefined,
): MarkerObservation[] {
  if (!pose || poseAgeMs === undefined || poseAgeMs > MAX_POSE_AGE_MS) return markers;
  const faces = trackerGeometry(type).faceCount;
  return markers.filter((marker) => {
    const face = marker.id - firstId;
    if (face < 0 || face >= faces) return true;
    return faceFacingCos(calibration, face, type, pose, camera) >= MIN_FACING_COS;
  });
}
