import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { RenderedPoseState } from './RenderedPoseState';

it('keeps one filter per instrument until reset', () => {
  const state = new RenderedPoseState<string>();
  const first = state.filter('a', new Vector3(1, 0, 0), new Quaternion(), 0);
  expect(state.filter('a', new Vector3(1, 0, 0), new Quaternion(), 16)).toBe(first);
  expect(state.filter('b', new Vector3(), new Quaternion(), 16)).not.toBe(first);
  state.reset();
  expect(state.filter('a', new Vector3(1, 0, 0), new Quaternion(), 32)).not.toBe(first);
});

it('reports no fused pose without stereo or camera views', () => {
  const state = new RenderedPoseState<string>();
  expect(state.fuse('a', 0, undefined, [])).toBeNull();
});

it('smooths the shared-frame pose too, so a one-frame wobble does not reach the screen (0.487)', () => {
  const state = new RenderedPoseState<string>();
  const still = new Quaternion();
  for (let i = 0; i <= 20; i++) state.filterShared('forceps', new Vector3(1, 1, 1), still, i * 16);
  const wobble = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (8 * Math.PI) / 180);
  const shown = state.filterShared('forceps', new Vector3(1, 1, 1), wobble, 21 * 16);
  expect((shown.quaternion.angleTo(still) * 180) / Math.PI).toBeLessThan(4);
  state.reset();
  const fresh = state.filterShared('forceps', new Vector3(2, 2, 2), wobble, 0);
  expect(fresh.position.toArray()).toEqual([2, 2, 2]);
});
