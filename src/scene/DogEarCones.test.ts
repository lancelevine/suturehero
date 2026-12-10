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

it('places a cone at each end of any wound and hides the rest', () => {
  const cones = new DogEarCones(0.4, { min: -1, max: 1 });
  cones.place([
    { world: { x: 0.5, z: 0.2 }, excess: 0.1 },
    { world: { x: -0.3, z: 0.9 }, excess: 0 },
    { world: { x: 1.2, z: -0.4 }, excess: 0.05 },
  ]);
  expect(cones.cones).toHaveLength(3);
  expect(cones.cones[0].visible).toBe(true);
  expect(cones.cones[0].position.x).toBe(0.5);
  expect(cones.cones[1].visible).toBe(false);
  expect(cones.cones[2].position.z).toBe(-0.4);
  cones.place([{ world: { x: 0, z: 0 }, excess: 0 }]);
  expect(cones.cones.every((c) => !c.visible)).toBe(true);
});
