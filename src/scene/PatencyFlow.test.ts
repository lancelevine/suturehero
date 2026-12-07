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

it('fills the recipient and stops the donor at the opening when back-walled in end-to-side', () => {
  const vessel = { centerY: 0.01, innerRadius: 0.32, outerRadius: 0.4, gap: 0.3, length: 2.6 };
  const flow = new PatencyFlow();
  flow.showEndToSide({ patent: false, backWalled: [1], leaks: [{ after: 1, degrees: 180 }] }, [0], vessel);
  expect(flow.root.children.filter((c) => c.name === 'patency-blood')).toHaveLength(2);
  expect(flow.root.getObjectByName('patency-clot')?.position.x).toBeCloseTo(-0.15);
  expect(flow.root.children.filter((c) => c.name === 'patency-leak')).toHaveLength(3);
});
