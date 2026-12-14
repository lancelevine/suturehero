import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { workspacePracticePosition, type StereoWorkspace } from './stereoWorkspace';

/**
 * Stereo ring orientations arrive in the camera frame (x right, y down, z away from the camera),
 * while stereo positions are converted to the practice scene by workspacePracticePosition.
 * Before build 0.476 the orientation skipped that conversion, so turns came out mirrored
 * (Lance, 2026-12-14: "all rotations need to be inverted" for the forceps in stereo).
 * This expresses a camera-frame rotation in the same frame as the position: R' = M R M⁻¹,
 * where M is the (unit-scaled) linear part of workspacePracticePosition. M may be a mirror,
 * but the conjugated R' is always a proper rotation.
 * `?stereoRotationFrame=camera` keeps the old camera-frame behaviour.
 */
export function stereoRotationFrameRequested(search: string): 'scene' | 'camera' {
  return new URLSearchParams(search).get('stereoRotationFrame') === 'camera' ? 'camera' : 'scene';
}

export function cameraToSceneBasis(workspace: StereoWorkspace | null): Matrix3 {
  const origin = workspacePracticePosition(new Vector3(), workspace);
  const columns = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((axis) =>
    workspacePracticePosition(axis, workspace).sub(origin).normalize(),
  );
  return new Matrix3().set(
    columns[0].x, columns[1].x, columns[2].x,
    columns[0].y, columns[1].y, columns[2].y,
    columns[0].z, columns[1].z, columns[2].z,
  );
}

export function sceneRotation(cameraQuaternion: Quaternion, workspace: StereoWorkspace | null): Quaternion {
  const basis = new Matrix4().setFromMatrix3(cameraToSceneBasis(workspace));
  const rotation = new Matrix4().makeRotationFromQuaternion(cameraQuaternion);
  const conjugated = basis.clone().multiply(rotation).multiply(basis.clone().invert());
  return new Quaternion().setFromRotationMatrix(conjugated).normalize();
}
