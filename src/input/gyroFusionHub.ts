import * as THREE from 'three';
import { GyroOrientationFusion } from './gyroFusion';
import { parseGyroMessage, TRACKING_MESSAGE, type TrackedInstrument } from './trackingMessages';

/**
 * Practice-page side of gyro fusion (input/gyroFusion.ts): one filter per instrument, fed by the jaw
 * boards' gyro messages and the camera poses, behind `?gyroFusion=1` while it is new (old behaviour,
 * camera orientation only, stays the default until Lance has tried it on the Sense board).
 */
export function gyroFusionRequested(search = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('gyroFusion') === '1';
}

export class GyroFusionHub {
  private readonly fusions = new Map<TrackedInstrument, GyroOrientationFusion>();
  private readonly lastCameraAt = new Map<TrackedInstrument, number>();

  private fusion(instrument: TrackedInstrument) {
    let fusion = this.fusions.get(instrument);
    if (!fusion) {
      fusion = new GyroOrientationFusion();
      this.fusions.set(instrument, fusion);
    }
    return fusion;
  }

  /** Records one gyro message (window event detail or postMessage data); ignores anything else. */
  receive(data: unknown) {
    const reading = parseGyroMessage(data);
    if (!reading) return;
    this.fusion(reading.instrument).addGyro(new THREE.Vector3(...reading.gyro), reading.boardMs);
  }

  /** The fused orientation for a camera pose (new poses correct the filter); the camera's own until gyro data arrives. */
  orientation(instrument: TrackedInstrument, camera: THREE.Quaternion, seenAtMs: number): THREE.Quaternion {
    const fusion = this.fusion(instrument);
    if (this.lastCameraAt.get(instrument) !== seenAtMs) {
      this.lastCameraAt.set(instrument, seenAtMs);
      fusion.addCamera(camera, seenAtMs / 1000);
    }
    return fusion.mounting.mounting && fusion.orientation ? fusion.orientation : camera;
  }

  listen(target: Pick<Window, 'addEventListener'> = window) {
    target.addEventListener(TRACKING_MESSAGE.gyro, (event) => this.receive((event as CustomEvent).detail));
    target.addEventListener('message', (event) => this.receive((event as MessageEvent).data));
    return this;
  }
}
