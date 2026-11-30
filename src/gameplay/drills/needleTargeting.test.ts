import { describe, expect, it } from 'vitest';
import { SCENE_MM_PER_UNIT } from '../../setup/sceneScale';
import { NeedleTargetingDrill, createTargets, describeTargetResult, gradeErrorMm } from './needleTargeting';

const mm = (value: number) => value / SCENE_MM_PER_UNIT;

describe('needle targeting drill', () => {
  it('lays targets evenly along the wound, entry right and exit left', () => {
    const targets = createTargets(4, 5);
    expect(targets).toHaveLength(4);
    expect(targets[0].entry.x).toBeCloseTo(mm(5));
    expect(targets[0].exit.x).toBeCloseTo(-mm(5));
    expect(targets[1].entry.z).toBeGreaterThan(targets[0].entry.z);
  });

  it('grades by the worse of entry and exit error', () => {
    const drill = new NeedleTargetingDrill(2);
    const t = drill.current!;
    const result = drill.recordPass({ x: t.entry.x, z: t.entry.z + mm(0.5) }, { x: t.exit.x, z: t.exit.z + mm(2) })!;
    expect(result.grade).toBe('good');
    expect(result.exitMm).toBeCloseTo(2);
    expect(drill.index).toBe(1);
  });

  it('uses Perfect within 1 mm and Off beyond 2.5 mm', () => {
    expect(gradeErrorMm(0.8)).toBe('perfect');
    expect(gradeErrorMm(2.4)).toBe('good');
    expect(gradeErrorMm(3)).toBe('off');
  });

  it('finishes after the last target and shows the next few on the highway', () => {
    const drill = new NeedleTargetingDrill(4);
    expect(drill.upcoming).toHaveLength(3);
    for (const target of [...drill.targets]) drill.recordPass(target.entry, target.exit);
    expect(drill.finished).toBe(true);
    expect(drill.summary(60).stars).toBe(3);
  });

  it('describes a result for the instruction line', () => {
    expect(describeTargetResult({ grade: 'perfect', entryMm: 0.4, exitMm: 0.6, multiplier: 2, streak: 3 })).toBe('Perfect · in 0.4 mm, out 0.6 mm · streak 3 · ×2');
  });
});
