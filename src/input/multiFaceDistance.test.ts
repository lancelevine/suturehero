import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { localCorners, trackerGeometry } from './prismPose';
import { monoDepthMode, multiFaceDepth } from './multiFaceDistance';

const WIDTH = 960;
const HEIGHT = 540;
// Same pinhole model as solvePrismPose (35° horizontal field of view).
const FOCAL = WIDTH / (2 * Math.tan((70 * Math.PI) / 360 / 2));
const IDS = [10, 11, 12, 13, 14, 15, 16, 17];

function visibleFaces(position: THREE.Vector3, rotation: THREE.Quaternion, noisePx: number, seed = 7) {
  let state = seed;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647 - 0.5;
  };
  const faces = [];
  for (let index = 0; index < trackerGeometry('ring8').faceCount; index++) {
    const corners = localCorners(index, 'ring8').map((p) => p.clone().applyQuaternion(rotation).add(position));
    const normal = new THREE.Vector3().crossVectors(corners[1].clone().sub(corners[0]), corners[3].clone().sub(corners[0])).normalize();
    const centre = corners.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(0.25);
    if (-normal.dot(centre.normalize()) < 0.35) continue;
    faces.push({
      id: IDS[index],
      corners: corners.map((p) => ({ x: (FOCAL * p.x) / p.z + WIDTH / 2 + random() * 2 * noisePx, y: (FOCAL * p.y) / p.z + HEIGHT / 2 + random() * 2 * noisePx })),
    });
  }
  return faces;
}

describe('multi-face tracker depth', () => {
  it('defaults to all faces; ?monoDepth=face keeps the single face', () => {
    expect(monoDepthMode('')).toBe('faces');
    expect(monoDepthMode('?monoDepth=face')).toBe('face');
  });

  it('measures the tracker-centre depth within 1 mm from noisy faces', () => {
    for (const [z, tilt] of [[200, 0], [400, 25], [500, 0]]) {
      const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler((tilt * Math.PI) / 180, 0, 0));
      const faces = visibleFaces(new THREE.Vector3(20, -10, z), rotation, 0.2);
      expect(faces.length).toBeGreaterThanOrEqual(2);
      const result = multiFaceDepth(faces, IDS, 'ring8', WIDTH, HEIGHT);
      expect(result, `z ${z} tilt ${tilt}`).not.toBeNull();
      expect(Math.abs(result!.depthMm - z)).toBeLessThan(1);
    }
  });

  it('returns null with a single face (its tilt is ambiguous)', () => {
    const faces = visibleFaces(new THREE.Vector3(0, 0, 300), new THREE.Quaternion(), 0.2).slice(0, 1);
    expect(multiFaceDepth(faces, IDS, 'ring8', WIDTH, HEIGHT)).toBeNull();
  });

  it('drops one badly located face and keeps the depth', () => {
    const faces = visibleFaces(new THREE.Vector3(0, 0, 300), new THREE.Quaternion(), 0.2);
    expect(faces.length).toBeGreaterThanOrEqual(3);
    // A stale face 40 px away from where it should be.
    faces[0] = { ...faces[0], corners: faces[0].corners.map((p) => ({ x: p.x + 40, y: p.y + 25 })) };
    const result = multiFaceDepth(faces, IDS, 'ring8', WIDTH, HEIGHT);
    expect(result).not.toBeNull();
    expect(result!.faces).toBe(faces.length - 1);
    expect(Math.abs(result!.depthMm - 300)).toBeLessThan(1);
  });

  it('uses a calibrated focal length when given (OV9281: about 693 px at 1280 wide)', () => {
    const focal = 693;
    const width = 1280, height = 800;
    const faces = [10, 11, 17].map((id, k) => {
      const index = IDS.indexOf(id);
      const corners = localCorners(index, 'ring8').map((p) => p.clone().add(new THREE.Vector3(0, 0, 250)));
      return { id, corners: corners.map((p) => ({ x: (focal * p.x) / p.z + width / 2, y: (focal * p.y) / p.z + height / 2 })), k };
    });
    const visible = faces.filter((face) => face.corners.every((p) => Number.isFinite(p.x)));
    const calibrated = multiFaceDepth(visible, IDS, 'ring8', width, height, undefined, focal);
    expect(calibrated).not.toBeNull();
    expect(Math.abs(calibrated!.depthMm - 250)).toBeLessThan(1);
  });
});
