import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buriedKnotAnchors, buriedStitchRequested, describeBuriedStitch, gradeBuriedStitch } from './buriedDermal';

const v = (x: number, y: number) => new THREE.Vector3(x, y, 0);
const side = (p: { x: number }) => (p.x < 0 ? 'left' : 'right');
const dermis = { top: 0.38, bottom: 0.2 };
const wall = (from: THREE.Vector3, to: THREE.Vector3) => ({ entry: from, exit: to, entryWall: true, exitWall: true });

describe('buried dermal stitch', () => {
  it('is switched on with buriedStitch=1', () => {
    expect(buriedStitchRequested('?buriedStitch=1')).toBe(true);
    expect(buriedStitchRequested('')).toBe(false);
  });
  it('waits for two wall bites', () => {
    expect(gradeBuriedStitch([wall(v(0.1, 0.1), v(0.1, 0.3))], side, dermis, 0.41, 27)).toBeNull();
    expect(describeBuriedStitch(null)).toMatch(/deep to superficial/);
  });
  it('grades a correct stitch as good', () => {
    const grade = gradeBuriedStitch([wall(v(0.1, 0.1), v(0.1, 0.3)), wall(v(-0.1, 0.3), v(-0.1, 0.1))], side, dermis, 0.41, 27)!;
    expect(grade).toMatchObject({ oppositeSides: true, knotBuried: true, shallowInDermis: true });
    expect(grade.shallowDepthsMm[0]).toBeCloseTo(2.97, 2);
    expect(describeBuriedStitch(grade)).toMatch(/good/);
  });
  it('flags a knot that would end up on top, a same-side bite and shallow ends in the epidermis', () => {
    const grade = gradeBuriedStitch([wall(v(0.1, 0.39), v(0.1, 0.1)), wall(v(0.1, 0.1), v(0.1, 0.395))], side, dermis, 0.41, 27)!;
    expect(grade).toMatchObject({ oppositeSides: false, knotBuried: false, shallowInDermis: false });
    expect(describeBuriedStitch(grade)).toMatch(/other side.*knot ends up deep.*dermis/);
  });
  it('ties the knot between the two deep ends of a buried stitch', () => {
    const first = wall(v(0.1, 0.1), v(0.1, 0.3));
    const second = wall(v(-0.1, 0.3), v(-0.1, 0.12));
    expect(buriedKnotAnchors([first, second])).toEqual({ entry: first.entry, exit: second.exit });
    expect(buriedKnotAnchors([first])).toBeNull();
    expect(buriedKnotAnchors([first, { entry: v(0, 0.41), exit: v(0.2, 0.41) }])).toBeNull();
  });
});
