import * as THREE from 'three';
import { TrackedPositionBridge } from './TrackedPositionBridge';
import type { TrackedInstrument } from './trackingMessages';
import { trackedInstrumentRotation } from './trackingFrame';

/** Workspace box a camera-driven instrument is kept inside (scene units). */
export const CAMERA_POSE_MIN = new THREE.Vector3(-4, 0.15, -3);
export const CAMERA_POSE_MAX = new THREE.Vector3(4, 4, 4);
/**
 * Wider bounds for shared-frame stereo poses (real tip at true scale, about 27 mm per unit): the
 * default ±4 units is only about ±100 mm, so normal hand travel around the pad pinned the instrument
 * at the edge (0.480). ±10 units is about ±270 mm.
 */
export const SHARED_POSE_MIN = new THREE.Vector3(-10, CAMERA_POSE_MIN.y, -10);
export const SHARED_POSE_MAX = new THREE.Vector3(10, 8, 10);
/**
 * Where Set neutral puts each instrument (scene units): the middle of the work area, either side of
 * the wound like the keyboard start (src/instruments/Instrument.ts reset), tip about 8 mm above the
 * skin. Before 0.481 neutral kept the current depth, so instruments were hard to bring onto the pad.
 */
export const NEUTRAL_HOME: Record<TrackedInstrument, THREE.Vector3> = {
  forceps: new THREE.Vector3(-0.85, 0.7, 0.1),
  needleDriver: new THREE.Vector3(0.85, 0.7, 0.1),
  scissors: new THREE.Vector3(0, 0.7, 0.1),
};
/** Window event sent when a stereo workspace is applied: every instrument goes to its NEUTRAL_HOME (0.482). */
export const WORKSPACE_SET_EVENT = 'suturehero:stereo-workspace-set';
/** A pose older than this (ms) no longer drives its instrument. */
export const POSE_MAX_AGE_MS = 350;
/** Below these errors the instrument is left alone (sub-pixel bridge jitter). */
const POSITION_DEADBAND = 0.004;
const ANGLE_DEADBAND = THREE.MathUtils.degToRad(0.22);
/** Smoothing rates (1/s) toward the tracked position and rotation. */
const POSITION_RATE = 45;
const ROTATION_RATE = 50;
/** Longest frame step used for smoothing (s). */
const MAX_STEP = 0.05;

export interface CameraPose {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  seenAt: number;
  shared?: boolean;
  unitsPerMm?: number;
}

/**
 * Camera-tracked instrument poses for the practice scene (moved out of main.ts unchanged,
 * 2026-12-05, work order item 5): the latest pose per instrument, the position bridge that keeps
 * an instrument where it was on first acquisition (or aligns it on Set neutral), and the per-frame
 * smoothing that moves the instrument model toward its tracked pose.
 */
export class CameraPoseStore {
  readonly poses = new Map<TrackedInstrument, CameraPose>();
  private readonly origins = new Map<TrackedInstrument, TrackedPositionBridge>();

  set(name: TrackedInstrument, pose: CameraPose) {
    this.poses.set(name, pose);
  }

  get(name: TrackedInstrument) {
    return this.poses.get(name);
  }

  clear() {
    this.poses.clear();
    this.origins.clear();
  }

  /** Calibration reset: forget the pose and its bridge. */
  reset(name: TrackedInstrument) {
    this.origins.delete(name);
    this.poses.delete(name);
  }

  /** Set neutral: the next pose puts the instrument at its home in the middle of the work area. */
  alignOnNeutral(name: TrackedInstrument) {
    this.bridge(name).alignOnNeutral(NEUTRAL_HOME[name]);
  }

  /** Workspace set: every instrument's next pose puts it at its home in the middle of the work area. */
  alignAllOnNeutral() {
    for (const name of Object.keys(NEUTRAL_HOME) as TrackedInstrument[]) this.alignOnNeutral(name);
  }

  /**
   * Moves `object` toward its fresh tracked pose. `offset` (e.g. the moving wound's drift) is
   * subtracted from the target position.
   */
  /** Optional orientation filter (gyro fusion); receives each pose's camera orientation and when it was seen (ms). */
  orientationFilter?: (name: TrackedInstrument, camera: THREE.Quaternion, seenAtMs: number) => THREE.Quaternion;

  apply(name: TrackedInstrument, object: THREE.Object3D, frameDt: number, offset: THREE.Vector3 | null = null, now = performance.now()) {
    const pose = this.poses.get(name);
    if (!pose || now - pose.seenAt > POSE_MAX_AGE_MS) return;
    // First acquisition preserves placement; explicit neutral moves the instrument to its
    // NEUTRAL_HOME, then follows relative motion.
    // A shared-frame pose is the real tip in the common stereo workspace: no per-instrument offset.
    const desiredPosition = pose.shared ? pose.position.clone() : this.bridge(name).target(pose.position, object.position);
    if (pose.shared) desiredPosition.clamp(SHARED_POSE_MIN, SHARED_POSE_MAX);
    else desiredPosition.clamp(CAMERA_POSE_MIN, CAMERA_POSE_MAX);
    if (offset) desiredPosition.sub(offset);
    // Use the same neutral handle-up mounting orientation as the lab previews.
    // With gyro fusion (?gyroFusion=1, input/gyroFusionHub.ts) the camera orientation is smoothed by the jaw board's gyro.
    const cameraOrientation = this.orientationFilter ? this.orientationFilter(name, pose.quaternion, pose.seenAt) : pose.quaternion;
    const desiredRotation = trackedInstrumentRotation(cameraOrientation);
    // Suppress subpixel bridge jitter without introducing another long
    // interpolation window. The lab's adaptive pose filter remains authoritative.
    const step = Math.min(frameDt, MAX_STEP);
    if (object.position.distanceTo(desiredPosition) > POSITION_DEADBAND) object.position.lerp(desiredPosition, 1 - Math.exp(-step * POSITION_RATE));
    if (object.quaternion.angleTo(desiredRotation) > ANGLE_DEADBAND) object.quaternion.slerp(desiredRotation, 1 - Math.exp(-step * ROTATION_RATE));
  }

  private bridge(name: TrackedInstrument) {
    let bridge = this.origins.get(name);
    if (!bridge) {
      bridge = new TrackedPositionBridge();
      this.origins.set(name, bridge);
    }
    return bridge;
  }
}
