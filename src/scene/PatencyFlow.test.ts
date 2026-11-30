import {describe, expect, it} from 'vitest';
import {patencyTest} from '../gameplay/patencyTest';
import {PatencyFlow, leakAngles, surfacePoint} from './PatencyFlow';

const vessel = {centerY: 1, innerRadius: 0.1, outerRadius: 0.12, gap: 0.05, length: 1};
const names = (flow: PatencyFlow) => flow.root.children.map((c) => c.name);
const even = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);

describe('PatencyFlow', () => {
  it('fills the whole vessel when patent', () => {
    const flow = new PatencyFlow();
    flow.show(patencyTest(even, even.map(() => false), 8), even, vessel);
    expect(names(flow)).toEqual(['patency-blood']);
  });
  it('stops at a clot when a stitch caught the back wall', () => {
    const flow = new PatencyFlow();
    flow.show(patencyTest(even, even.map((_, i) => i === 2), 8), even, vessel);
    expect(names(flow)).toContain('patency-clot');
    expect(flow.root.getObjectByName('patency-blood')!.position.x).toBeLessThan(0);
  });
  it('shows drops in the middle of a wide gap', () => {
    const angles = even.filter((_, i) => i !== 4 && i !== 5);
    const result = patencyTest(angles, angles.map(() => false), 8);
    const [angle] = leakAngles(result, angles);
    expect(angle).toBeCloseTo((9 * Math.PI) / 8);
    const flow = new PatencyFlow();
    flow.show(result, angles, vessel);
    expect(names(flow).filter((n) => n === 'patency-leak')).toHaveLength(3);
    flow.clear();
    expect(flow.root.children).toHaveLength(0);
  });
  it('puts a stitch placed with no turn on top of the vessel', () => {
    const point = surfacePoint(0, 0.12, 0, 1);
    expect(point.y).toBeCloseTo(1.12);
    expect(point.z).toBeCloseTo(0);
  });
});
