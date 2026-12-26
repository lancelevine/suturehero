import * as THREE from 'three';

/**
 * Gyro + camera orientation fusion (2026-12-26, Lance has the XIAO nRF52840 Sense jaw board, whose
 * IMU gyro arrives through input/BleHallSensorSource.ts). A complementary filter: each gyro reading
 * turns the fused orientation by the measured rotation (smooth, ~100 Hz, unaffected by hidden or
 * blurred markers); each camera pose pulls it toward the camera's orientation with time constant
 * CAMERA_PULL_SECONDS, so gyro drift and bias cannot build up. Orientation only: gyro-only position
 * drifts in a fraction of a second, so position stays with the cameras.
 *
 * The board can sit on the instrument any way round: `MountingEstimator` finds the board-to-instrument
 * rotation by matching gyro angular velocity with the camera's (Horn's quaternion method), from
 * moments of clear rotation. Approximate; synthetic tests only until tried on the real board.
 */
/** Camera correction time constant (s): shorter trusts the camera more, longer smooths more. */
export const CAMERA_PULL_SECONDS = 0.3;
/** Gyro readings further apart than this are not integrated (s): a gap, not a rotation. */
export const MAX_GYRO_STEP_SECONDS = 0.1;
/** Rotation speed above which a gyro/camera pair is used to estimate the mounting (rad/s, ~30°/s). */
export const MOUNTING_MIN_SPEED = 0.5;
/** Pairs needed before the mounting estimate is used. */
export const MOUNTING_MIN_PAIRS = 30;
/** Pairs kept (oldest dropped). */
export const MOUNTING_MAX_PAIRS = 400;

/** Angular velocity in the body frame (rad/s) between two orientations `seconds` apart. */
export function bodyAngularVelocity(previous: THREE.Quaternion, current: THREE.Quaternion, seconds: number): THREE.Vector3 {
  const delta = previous.clone().invert().multiply(current);
  if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
  const sinHalf = Math.hypot(delta.x, delta.y, delta.z);
  if (sinHalf < 1e-9 || seconds <= 0) return new THREE.Vector3();
  const angle = 2 * Math.atan2(sinHalf, delta.w);
  return new THREE.Vector3(delta.x, delta.y, delta.z).multiplyScalar(angle / sinHalf / seconds);
}

/** Rotation q (board → instrument) minimising Σ|q·board_i − instrument_i|² (Horn 1987). */
export function fitRotation(board: readonly THREE.Vector3[], instrument: readonly THREE.Vector3[]): THREE.Quaternion {
  let sxx = 0, sxy = 0, sxz = 0, syx = 0, syy = 0, syz = 0, szx = 0, szy = 0, szz = 0;
  for (let i = 0; i < board.length; i++) {
    const a = board[i], b = instrument[i];
    sxx += a.x * b.x; sxy += a.x * b.y; sxz += a.x * b.z;
    syx += a.y * b.x; syy += a.y * b.y; syz += a.y * b.z;
    szx += a.z * b.x; szy += a.z * b.y; szz += a.z * b.z;
  }
  const n = [
    [sxx + syy + szz, syz - szy, szx - sxz, sxy - syx],
    [syz - szy, sxx - syy - szz, sxy + syx, szx + sxz],
    [szx - sxz, sxy + syx, -sxx + syy - szz, syz + szy],
    [sxy - syx, szx + sxz, syz + szy, -sxx - syy + szz],
  ];
  // Largest eigenvector by power iteration on N + shift·I (shift makes every eigenvalue positive).
  const shift = Math.abs(sxx) + Math.abs(syy) + Math.abs(szz) + Math.abs(sxy) + Math.abs(sxz) + Math.abs(syx) + Math.abs(syz) + Math.abs(szx) + Math.abs(szy) + 1e-9;
  let v = [1, 0.1, 0.1, 0.1];
  for (let iteration = 0; iteration < 200; iteration++) {
    const next = n.map((row, r) => row.reduce((sum, value, c) => sum + value * v[c], 0) + shift * v[r]);
    const length = Math.hypot(...next);
    v = next.map((value) => value / length);
  }
  return new THREE.Quaternion(v[1], v[2], v[3], v[0]).normalize();
}

export class MountingEstimator {
  private readonly board: THREE.Vector3[] = [];
  private readonly instrument: THREE.Vector3[] = [];
  /** Board → instrument rotation, or null until enough rotation has been seen. */
  mounting: THREE.Quaternion | null = null;

  add(boardGyro: THREE.Vector3, cameraBodyRate: THREE.Vector3) {
    if (cameraBodyRate.length() < MOUNTING_MIN_SPEED || boardGyro.length() < MOUNTING_MIN_SPEED) return;
    this.board.push(boardGyro.clone());
    this.instrument.push(cameraBodyRate.clone());
    if (this.board.length > MOUNTING_MAX_PAIRS) {
      this.board.shift();
      this.instrument.shift();
    }
    if (this.board.length >= MOUNTING_MIN_PAIRS) this.mounting = fitRotation(this.board, this.instrument);
  }
}

export class GyroOrientationFusion {
  /** Fused instrument orientation (world), or null before the first camera pose. */
  orientation: THREE.Quaternion | null = null;
  readonly mounting = new MountingEstimator();
  private lastGyroMs: number | null = null;
  private latestGyro = new THREE.Vector3();
  private lastCamera: { orientation: THREE.Quaternion; seconds: number } | null = null;

  /** A gyro reading (board axes, rad/s) at board time `boardMs`. */
  addGyro(boardGyro: THREE.Vector3, boardMs: number) {
    const seconds = this.lastGyroMs === null ? 0 : (boardMs - this.lastGyroMs) / 1000;
    this.lastGyroMs = boardMs;
    this.latestGyro.copy(boardGyro);
    const mounting = this.mounting.mounting;
    if (!this.orientation || !mounting || seconds <= 0 || seconds > MAX_GYRO_STEP_SECONDS) return;
    const rate = boardGyro.clone().applyQuaternion(mounting);
    const angle = rate.length() * seconds;
    if (angle < 1e-9) return;
    const step = new THREE.Quaternion().setFromAxisAngle(rate.normalize(), angle);
    this.orientation.multiply(step).normalize();
  }

  /** A camera orientation (world) at page time `seconds`. */
  addCamera(orientation: THREE.Quaternion, seconds: number) {
    if (this.lastCamera && seconds > this.lastCamera.seconds) {
      const dt = seconds - this.lastCamera.seconds;
      if (dt <= MAX_GYRO_STEP_SECONDS) this.mounting.add(this.latestGyro, bodyAngularVelocity(this.lastCamera.orientation, orientation, dt));
    }
    const previous = this.lastCamera?.seconds;
    this.lastCamera = { orientation: orientation.clone(), seconds };
    if (!this.orientation || !this.mounting.mounting) {
      this.orientation = orientation.clone();
      return;
    }
    const dt = previous === undefined ? 0 : Math.max(0, seconds - previous);
    this.orientation.slerp(orientation, 1 - Math.exp(-dt / CAMERA_PULL_SECONDS));
  }

  reset() {
    this.orientation = null;
    this.lastGyroMs = null;
    this.lastCamera = null;
  }
}
