import { afterEach, describe, expect, it, vi } from 'vitest';
import { provideSceneSource, rounded, SceneRecorder, sceneSource, withScene, type SceneState } from './sceneRecording';

const state: SceneState = {
  environment: 'skin',
  needleHolder: 'right',
  needle: { position: [0, 1, 0], quaternion: [0, 0, 0, 1] },
  instruments: [],
  thread: [[0, 0, 0]],
  knotStrands: [],
  passes: 1,
  inTissue: false,
  rejection: null,
  instruction: 'Pull the thread through',
};

afterEach(() => provideSceneSource(null));

describe('Tracking Lab scene recording (0.491)', () => {
  it('records nothing without a practice-page source (standalone tracking page)', () => {
    expect(new SceneRecorder(undefined).snapshot(0)).toBeUndefined();
  });

  it('adds a screenshot at most once per interval, on the snapshot after it arrives', async () => {
    const image = vi.fn(async () => 'data:image/jpeg;base64,AAAA');
    const recorder = new SceneRecorder({ state: () => state, image }, 500);
    expect(recorder.snapshot(0)?.image).toBeUndefined();
    await Promise.resolve();
    expect(recorder.snapshot(100)?.image).toBe('data:image/jpeg;base64,AAAA');
    expect(recorder.snapshot(200)?.image).toBeUndefined();
    expect(image).toHaveBeenCalledTimes(1);
    recorder.snapshot(600);
    expect(image).toHaveBeenCalledTimes(2);
  });

  it('survives a scene that throws', () => {
    const recorder = new SceneRecorder({ state: () => { throw new Error('mid-reset'); }, image: async () => null });
    expect(recorder.snapshot(0)).toBeUndefined();
  });

  it('puts the scene on camera-1 diagnostics only', () => {
    const recorder = new SceneRecorder({ state: () => state, image: async () => null });
    expect(withScene({ at: 1 }, 0, recorder, 5).scene?.instruction).toBe('Pull the thread through');
    expect(withScene({ at: 1 }, 1, recorder, 5)).toEqual({ at: 1 });
  });

  it('finds the source the practice page registered', () => {
    const source = { state: () => state, image: async () => null };
    provideSceneSource(source);
    expect(sceneSource()).toBe(source);
  });

  it('rounds coordinates to keep recordings small', () => {
    expect(rounded([0.123456, -1.000049])).toEqual([0.1235, -1]);
  });
});
