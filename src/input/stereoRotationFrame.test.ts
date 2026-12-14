import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { sceneRotation, stereoRotationFrameRequested } from './stereoRotationFrame';
import { workspacePracticePosition } from './stereoWorkspace';

describe('sceneRotation', () => {
  it('turns a camera-frame rotation the same way the positions move in the scene', () => {
    for (const axis of [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 2, -1).normalize()]) {
      const camera = new Quaternion().setFromAxisAngle(axis, 0.6);
      const point = new Vector3(3, -2, 5);
      const turnedInCamera = point.clone().applyQuaternion(camera);
      const origin = workspacePracticePosition(new Vector3(), null);
      const scenePoint = workspacePracticePosition(point, null).sub(origin).normalize().multiplyScalar(point.length());
      const expected = workspacePracticePosition(turnedInCamera, null).sub(origin).normalize().multiplyScalar(point.length());
      const actual = scenePoint.applyQuaternion(sceneRotation(camera, null));
      expect(actual.distanceTo(expected)).toBeLessThan(1e-6);
    }
  });
  it('uses the scene frame by default and keeps the old frame on request', () => {
    expect(stereoRotationFrameRequested('')).toBe('scene');
    expect(stereoRotationFrameRequested('?stereoRotationFrame=camera')).toBe('camera');
  });
});
