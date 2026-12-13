import { afterEach, describe, expect, it } from 'vitest';
import { clearRenderedPoseLog, recordRenderedPose, renderedPoseSnapshot } from './renderedPoseLog';

afterEach(clearRenderedPoseLog);

describe('renderedPoseLog', () => {
  it('keeps the newest pose per instrument and drops stale ones', () => {
    recordRenderedPose({ instrument: 'forceps', position: [1, 2, 3], quaternion: [0, 0, 0, 1], source: 'stereo', at: 100 });
    recordRenderedPose({ instrument: 'forceps', position: [4, 5, 6], quaternion: [0, 0, 0, 1], source: 'camera1', at: 200 });
    recordRenderedPose({ instrument: 'scissors', position: [0, 0, 0], quaternion: [0, 0, 0, 1], source: 'stereo', at: 0 });
    const snapshot = renderedPoseSnapshot(250, 120);
    expect(snapshot).toEqual([{ instrument: 'forceps', position: [4, 5, 6], quaternion: [0, 0, 0, 1], source: 'camera1', at: 200 }]);
    snapshot[0].position[0] = 99;
    expect(renderedPoseSnapshot(250, 120)[0].position[0]).toBe(4);
  });
});
