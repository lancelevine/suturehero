import { expect, it } from 'vitest';
import { CONE_HEIGHT_PER_EXCESS, DogEarCones } from './DogEarCones';

it('shows a cone only at an end with excess, standing on the skin', () => {
  const cones = new DogEarCones(0.4, { min: -1, max: 1 });
  cones.update(0.1, 0);
  expect(cones.cones[0].visible).toBe(true);
  expect(cones.cones[1].visible).toBe(false);
  const height = 0.1 * CONE_HEIGHT_PER_EXCESS;
  expect(cones.cones[0].position.y).toBeCloseTo(0.4 + height / 2, 6);
  expect(cones.cones[0].position.z).toBe(-1);
  cones.update(0, 0);
  expect(cones.cones[0].visible).toBe(false);
});
