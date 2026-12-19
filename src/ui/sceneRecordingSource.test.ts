import { describe, expect, it } from 'vitest';
import { SutureModel } from '../suture/SutureModel';
import { Instrument } from '../instruments/Instrument';
import { NeedleGrasp } from '../suture/NeedleGrasp';
import { PracticeSession } from '../gameplay/PracticeSession';
import { REST_COMMAND } from '../input/InstrumentControls';
import { practiceSceneState } from './sceneRecordingSource';

describe('practiceSceneState (0.491)', () => {
  it('captures instruments, needle holder, needle and a thinned thread', () => {
    const needle = new SutureModel();
    const tools = [new Instrument('left', 0), new Instrument('right', 0)];
    const grasp = new NeedleGrasp(needle);
    const session = new PracticeSession({ sample: () => REST_COMMAND, dispose: () => {} }, tools, grasp);
    grasp.holder = tools[1];
    const state = practiceSceneState(session, grasp, () => 'Grasp the needle');
    expect(state.needleHolder).toBe('right');
    expect(state.instruments.map((tool) => tool.kind)).toEqual(['forceps', 'needle-driver']);
    const count = needle.strand.points.length;
    expect(state.thread.length).toBe(Math.ceil(count / 2) + (count % 2 === 0 ? 1 : 0));
    expect(state.thread[state.thread.length - 1]).toEqual(needle.strand.points[needle.strand.points.length - 1].toArray().map((v) => Math.round(v * 1e4) / 1e4));
    expect(state.instruction).toBe('Grasp the needle');
    expect(state.passPoints).toEqual([]);
    expect(JSON.stringify(state).length).toBeLessThan(4000);
    // The wound on screen (0.513): straight without woundShape in a test environment.
    expect(state.wound).toEqual({ kind: 'straight', seed: null, model: 'chart' });
    expect(state.search).toBe('');
  });
});
