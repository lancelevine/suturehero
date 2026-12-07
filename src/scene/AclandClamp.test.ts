import { afterEach, expect, it, vi } from 'vitest';
import { CLAMP_SPREAD, microProfile, setClampSpread } from '../environments/MicroTargets';
import { AclandClamp } from './AclandClamp';

afterEach(() => { setClampSpread(CLAMP_SPREAD.default); vi.unstubAllGlobals(); });

it('places a clamp head on each vessel end that moves with the clamp spread', () => {
  const clamp = new AclandClamp();
  clamp.update(microProfile('artery'), true);
  const heads = () => clamp.root.children.filter((c) => c.name === 'clamp-head').map((c) => c.position.x);
  const wide = heads();
  expect(wide).toHaveLength(2);
  setClampSpread(0.5);
  clamp.update(microProfile('artery'), true);
  expect(Math.abs(heads()[1])).toBeLessThan(Math.abs(wide[1]));
  clamp.update(microProfile('artery'), false);
  expect(clamp.root.visible).toBe(false);
});

it('uses single clamps in end-to-side: one on the donor, one each side of the arteriotomy', () => {
  vi.stubGlobal('location', { search: '?endToSide=1' });
  const clamp = new AclandClamp();
  clamp.update(microProfile('artery'), true);
  expect(clamp.root.visible).toBe(true);
  expect(clamp.root.getObjectByName('clamp-bar')).toBeUndefined();
  const recipient = clamp.root.children.filter((c) => c.name === 'recipient-clamp');
  expect(recipient.map((c) => Math.sign(c.position.z))).toEqual([-1, 1]);
  expect(clamp.root.children.filter((c) => c.name === 'clamp-head')[0].position.x).toBeLessThan(0);
});
