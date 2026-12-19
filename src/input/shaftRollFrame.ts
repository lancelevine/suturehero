import type { Quaternion } from 'three';
import { bodyToModel, modelPose } from './jawRoll';
import type { StereoWorkspace } from './stereoWorkspace';

/**
 * Fixed roll for a stereo instrument with a calibrated tip but no saved jaw orientation (0.490).
 *
 * Before, such an instrument (the needle driver in Lance's setup) took its orientation each frame from
 * the calibration panel's mapped rotation, turned by the smallest rotation that points the shaft from
 * tip to ring (`alignShaft`). When the mapped shaft points far from the real one that correction is
 * badly conditioned: in the 12/18 9:01 and 9:06 PM recordings the driver spun 10–27° about its shaft in
 * one frame while the shaft itself moved 2–4° and the stereo solver only 1–2° (26 of 27 and 26 of 29
 * jumps over 10°). The forceps, which has a saved jaw orientation, showed none.
 *
 * Now the first shared-frame pose after start, Set neutral or a calibration change is taken the old
 * way and its tracker→model rotation is held (not saved), so afterwards the instrument turns rigidly
 * with the ring, like an instrument with a saved jaw orientation. `?shaftRoll=panel` restores the
 * per-frame behaviour.
 */
export class FixedShaftRoll {
  private readonly frames = new Map<string, { rotation: Quaternion; tip: string }>();

  /**
   * The model's tracking-pose quaternion. `firstPose` gives the pose to take the roll from when none is
   * held yet, or when the calibrated tip (`tip`, any stable text) has changed since.
   */
  pose(name: string, ringInCamera: Quaternion, workspace: StereoWorkspace | null, tip: string, firstPose: () => Quaternion): Quaternion {
    let held = this.frames.get(name);
    if (!held || held.tip !== tip) {
      held = { rotation: bodyToModel(ringInCamera, workspace, firstPose()), tip };
      this.frames.set(name, held);
    }
    return modelPose(ringInCamera, workspace, held.rotation);
  }

  /** Take the roll again from the next pose (one instrument, or all). */
  reset(name?: string) {
    if (name === undefined) this.frames.clear();
    else this.frames.delete(name);
  }
}

/** Fixed roll is on unless the page address has `shaftRoll=panel`. */
export function fixedShaftRollEnabled(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('shaftRoll') !== 'panel';
}

export const fixedShaftRoll = new FixedShaftRoll();
