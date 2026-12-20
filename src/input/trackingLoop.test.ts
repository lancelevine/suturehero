import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createTrackingLoop, type TrackingLoopDeps } from './trackingLoop';

afterEach(() => vi.unstubAllGlobals());

function deps(overrides: Partial<TrackingLoopDeps> = {}): TrackingLoopDeps {
  const element = () => ({ textContent: '', title: '' }) as unknown as HTMLElement;
  return {
    timing: () => ({ primaryRunning: false, secondRunning: false, camera1AppliedAt: 0, camera1ObservedAt: 0, camera2ObservedAt: 0 }),
    simulated: () => false,
    keys: new Set<string>(),
    meshes: { driver: new THREE.Object3D(), forceps: new THREE.Object3D(), scissors: new THREE.Object3D() },
    readouts: { driver: element(), forceps: element(), scissors: element() },
    updateRotationStageReadout: vi.fn(),
    placeInstruments: vi.fn(),
    note: element,
    idle: () => false,
    frameDriven: () => false,
    detectFrames: vi.fn(),
    stepStereo: vi.fn(),
    hasRenderer: () => true,
    render: vi.fn(),
    embedded: () => false,
    ...overrides,
  };
}

it('places tracked instruments, captures, steps stereo, renders and asks for the next frame', () => {
  const raf = vi.fn();
  vi.stubGlobal('requestAnimationFrame', raf);
  const d = deps();
  createTrackingLoop(d).animate(16);
  expect(d.placeInstruments).toHaveBeenCalledWith(16);
  expect(d.detectFrames).toHaveBeenCalledWith(16);
  expect(d.stepStereo).toHaveBeenCalledWith(16);
  expect(d.render).toHaveBeenCalled();
  expect(raf).toHaveBeenCalled();
});

it('moves simulated instruments instead of placing tracked ones, and skips capture when frame-driven', () => {
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  const d = deps({ simulated: () => true, frameDriven: () => true, hasRenderer: () => false });
  createTrackingLoop(d).animate(16);
  expect(d.placeInstruments).not.toHaveBeenCalled();
  expect(d.detectFrames).not.toHaveBeenCalled();
  expect(d.render).not.toHaveBeenCalled();
});
