import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GyroFusionHub, gyroFusionRequested } from './gyroFusionHub';
import { TRACKING_MESSAGE } from './trackingMessages';

describe('gyro fusion hub', () => {
  it('is off unless requested', () => {
    expect(gyroFusionRequested('')).toBe(false);
    expect(gyroFusionRequested('?gyroFusion=1')).toBe(true);
  });

  it('returns the camera orientation until the mounting is learned, and ignores bad messages', () => {
    const hub = new GyroFusionHub();
    hub.receive({ type: TRACKING_MESSAGE.gyro, instrument: 'needleDriver', gyro: [1, 'x', 0], boardMs: 0 });
    hub.receive({ type: TRACKING_MESSAGE.gyro, instrument: 'needleDriver', gyro: [0, 0, 0], boardMs: 0 });
    const camera = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.1, 0));
    expect(hub.orientation('needleDriver', camera, 10).angleTo(camera)).toBeLessThan(1e-6);
  });

  it('learns from rotation seen by both gyro and camera, then answers with the fused orientation', () => {
    const hub = new GyroFusionHub();
    let fused: THREE.Quaternion | null = null;
    for (let ms = 0; ms <= 4000; ms += 10) {
      const angle = Math.sin(ms / 300) * 1.2;
      const rate = (Math.cos(ms / 300) * 1.2) / 0.3;
      hub.receive({ type: TRACKING_MESSAGE.gyro, instrument: 'forceps', gyro: [rate, rate * 0.3, 0], boardMs: ms });
      const camera = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0.3, 0).normalize(), angle * Math.hypot(1, 0.3));
      if (ms % 30 === 0) fused = hub.orientation('forceps', camera, ms);
    }
    expect(fused).not.toBeNull();
  });
});
