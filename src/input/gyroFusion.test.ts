import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bodyAngularVelocity, fitRotation, GyroOrientationFusion } from './gyroFusion';

const angleBetween = (a: THREE.Quaternion, b: THREE.Quaternion) => THREE.MathUtils.radToDeg(a.angleTo(b));
/** A board mounted at an arbitrary angle on the instrument. */
const MOUNT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.7, -1.2, 2.1));

/** Truth: the instrument rocks about several axes; returns orientation and body rate at time t (s). */
function truth(t: number) {
  const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 2.1) * 0.8, Math.sin(t * 1.3 + 1) * 0.6, Math.sin(t * 2.9 + 2) * 0.7));
  const dt = 1e-4;
  const next = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin((t + dt) * 2.1) * 0.8, Math.sin((t + dt) * 1.3 + 1) * 0.6, Math.sin((t + dt) * 2.9 + 2) * 0.7));
  return { orientation, rate: bodyAngularVelocity(orientation, next, dt) };
}

describe('gyro fusion', () => {
  it('fits the board-to-instrument rotation from matched angular velocities', () => {
    const board: THREE.Vector3[] = [];
    const instrument: THREE.Vector3[] = [];
    for (let i = 0; i < 50; i++) {
      const v = new THREE.Vector3(Math.sin(i), Math.cos(i * 1.7), Math.sin(i * 0.3 + 1));
      board.push(v);
      instrument.push(v.clone().applyQuaternion(MOUNT));
    }
    expect(angleBetween(fitRotation(board, instrument), MOUNT)).toBeLessThan(0.5);
  });

  it('learns the mounting, then follows the gyro smoothly through noisy and missing camera poses', () => {
    const fusion = new GyroOrientationFusion();
    const inverseMount = MOUNT.clone().invert();
    let random = 7;
    const noise = () => { random = (random * 16807) % 2147483647; return random / 2147483647 - 0.5; };
    const errors = { fused: [] as number[], camera: [] as number[] };
    for (let ms = 0; ms <= 12000; ms += 10) {
      const t = ms / 1000;
      const { orientation, rate } = truth(t);
      // Gyro: board axes, small bias and noise (rad/s).
      const gyro = rate.clone().applyQuaternion(inverseMount).add(new THREE.Vector3(0.01 + noise() * 0.02, -0.01 + noise() * 0.02, noise() * 0.02));
      fusion.addGyro(gyro, ms);
      // Camera: every third reading (~33 Hz), ±2° jitter, and hidden for 0.5 s at 9 s.
      const hidden = t > 9 && t < 9.5;
      if (ms % 30 === 0 && !hidden) {
        const jitter = new THREE.Quaternion().setFromEuler(new THREE.Euler(noise() * 0.07, noise() * 0.07, noise() * 0.07));
        const camera = orientation.clone().multiply(jitter);
        fusion.addCamera(camera, t);
        if (t > 6) errors.camera.push(angleBetween(camera, orientation));
      }
      if (t > 6 && fusion.orientation) errors.fused.push(angleBetween(fusion.orientation, orientation));
    }
    expect(fusion.mounting.mounting).not.toBeNull();
    expect(angleBetween(fusion.mounting.mounting!, MOUNT)).toBeLessThan(5);
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    // Smoother than the camera alone, and never far off, including while the markers were hidden.
    expect(mean(errors.fused)).toBeLessThan(mean(errors.camera) * 0.7);
    expect(Math.max(...errors.fused)).toBeLessThan(4);
  });

  it('follows the camera until the mounting is known', () => {
    const fusion = new GyroOrientationFusion();
    const pose = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, 0));
    fusion.addGyro(new THREE.Vector3(5, 0, 0), 0);
    fusion.addGyro(new THREE.Vector3(5, 0, 0), 10);
    fusion.addCamera(pose, 0.01);
    expect(angleBetween(fusion.orientation!, pose)).toBeLessThan(1e-4);
  });
});
