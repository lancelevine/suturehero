import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { dropBackFacingMarkers, faceFacingCos, MAX_POSE_AGE_MS, MIN_FACING_COS, stereoFacingFilterRequested } from './stereoFacingFilter';
import type { StereoCalibration } from './stereoGeometry';

const calibration = { stereo: { rotation: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], translationMm: [-120, 0, 0] } } as unknown as StereoCalibration;
const pose = { quaternion: new Quaternion(), translation: new Vector3(0, 0, 300) };
const marker = (id: number) => ({ id, corners: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }] });

it('drops the instrument faces that point away from the camera in a recent pose, and keeps the rest', () => {
  const cosines = Array.from({ length: 8 }, (_, face) => faceFacingCos(calibration, face, 'ring8', pose, 0));
  const visible = cosines.map((cos, face) => (cos >= MIN_FACING_COS ? face : -1)).filter((face) => face >= 0);
  const hidden = cosines.map((cos, face) => (cos < MIN_FACING_COS ? face : -1)).filter((face) => face >= 0);
  // A ring seen from one side shows some faces and hides the others.
  expect(visible.length).toBeGreaterThan(0);
  expect(hidden.length).toBeGreaterThan(0);
  // Driver IDs 0–7 plus a forceps marker (ID 12), which this instrument's filter must leave alone.
  const markers = [...Array.from({ length: 8 }, (_, id) => marker(id)), marker(12)];
  const kept = dropBackFacingMarkers(calibration, markers, 0, 0, 'ring8', pose, 20).map((m) => m.id);
  expect(kept).toEqual([...visible, 12]);
});

it('keeps every marker without a pose recent enough to judge visibility', () => {
  const markers = Array.from({ length: 8 }, (_, id) => marker(id));
  expect(dropBackFacingMarkers(calibration, markers, 0, 0, 'ring8', undefined, undefined)).toHaveLength(8);
  expect(dropBackFacingMarkers(calibration, markers, 0, 0, 'ring8', pose, MAX_POSE_AGE_MS + 1)).toHaveLength(8);
});

it('judges camera 2 through the stereo extrinsics', () => {
  // Turn camera 2 half a turn about the vertical axis: a face that looks at camera 1 looks away from camera 2.
  const behind = { stereo: { rotation: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], translationMm: [0, 0, 600] } } as unknown as StereoCalibration;
  for (let face = 0; face < 6; face++) {
    const first = faceFacingCos(behind, face, 'ring8', pose, 0);
    const second = faceFacingCos(behind, face, 'ring8', pose, 1);
    expect(Math.sign(first)).toBe(-Math.sign(second));
  }
});

it('is on unless ?stereoFacing=off', () => {
  expect(stereoFacingFilterRequested('')).toBe(true);
  expect(stereoFacingFilterRequested('?stereoFacing=off')).toBe(false);
});

it('keeps a camera\'s markers when the recent pose would hide every one of them', () => {
  const cosines = Array.from({ length: 8 }, (_, face) => faceFacingCos(calibration, face, 'ring8', pose, 0));
  const hidden = cosines.map((cos, face) => (cos < MIN_FACING_COS ? face : -1)).filter((face) => face >= 0);
  const onlyHidden = hidden.map((id) => marker(id));
  expect(dropBackFacingMarkers(calibration, onlyHidden, 0, 0, 'ring8', pose, 20)).toHaveLength(onlyHidden.length);
});
