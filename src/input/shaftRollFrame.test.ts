import { Quaternion, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { FixedShaftRoll, fixedShaftRollEnabled } from './shaftRollFrame';
import { stereoTipPose } from './stereoTipPose';
import { trackedInstrumentRotation } from './trackingFrame';
import { workspacePracticePosition } from './stereoWorkspace';
import { tipPosition } from './pivotCalibration';

const degrees = (radians: number) => (radians * 180) / Math.PI;
const tip = new Vector3(-5, -46, -2);
const calibration = { tip: () => tip.clone(), jawOrientation: () => null, takeJawRequest: vi.fn(() => null), saveJawOrientation: vi.fn() };
const turn = (axis: [number, number, number], deg: number) => new Quaternion().setFromAxisAngle(new Vector3(...axis).normalize(), (deg * Math.PI) / 180);
// A panel-mapped rotation whose shaft points nearly opposite the real one (rotation inverts in the panel).
const panelQuaternion = turn([1, 0.02, 0], 178);

function poseAt(ringQuaternion: Quaternion, roll?: FixedShaftRoll) {
  const ring = { position: new Vector3(10, 20, 400), quaternion: ringQuaternion };
  return { ring, pose: stereoTipPose('needleDriver', ring, 'ring8', calibration, null, [], panelQuaternion, roll)! };
}

describe('fixed shaft roll (0.490)', () => {
  it('turns the instrument exactly as much as the ring once the roll is held', () => {
    const roll = new FixedShaftRoll();
    const start = poseAt(new Quaternion(), roll).pose.quaternion;
    const small = turn([0.3, 1, 0.2], 2);
    const next = poseAt(small, roll).pose.quaternion;
    expect(degrees(start.angleTo(next))).toBeCloseTo(2, 3);
  });

  it('keeps the shaft pointing from the tip to the ring after the ring turns', () => {
    const roll = new FixedShaftRoll();
    poseAt(new Quaternion(), roll);
    const { ring, pose } = poseAt(turn([1, 0.4, -0.3], 35), roll);
    const shaft = new Vector3(0, 0, 1).applyQuaternion(trackedInstrumentRotation(pose.quaternion));
    const tipToRing = workspacePracticePosition(ring.position, null).sub(workspacePracticePosition(tipPosition(ring, tip), null)).normalize();
    expect(degrees(shaft.angleTo(tipToRing))).toBeLessThan(0.01);
  });

  it('takes the roll again after a reset or a new tip calibration', () => {
    const roll = new FixedShaftRoll();
    const firstPose = vi.fn(() => new Quaternion());
    roll.pose('needleDriver', new Quaternion(), null, 'a', firstPose);
    roll.pose('needleDriver', new Quaternion(), null, 'a', firstPose);
    expect(firstPose).toHaveBeenCalledTimes(1);
    roll.pose('needleDriver', new Quaternion(), null, 'b', firstPose);
    expect(firstPose).toHaveBeenCalledTimes(2);
    roll.reset('needleDriver');
    roll.pose('needleDriver', new Quaternion(), null, 'b', firstPose);
    expect(firstPose).toHaveBeenCalledTimes(3);
  });

  it('is on unless the page asks for the panel roll', () => {
    expect(fixedShaftRollEnabled('')).toBe(true);
    expect(fixedShaftRollEnabled('?shaftRoll=panel')).toBe(false);
  });
});
