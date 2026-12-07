import { describe, expect, it } from 'vitest';
import { describeEndToSide, donorAngle, edgeAngle, endToSideBite, gradeEndToSide } from './endToSideStitches';
import { heelAndToe, recipientOf } from '../tissue/endToSide';

const donor = { outerRadius: 0.4, innerRadius: 0.32, centerY: 0.01, gap: 0.3 };

describe('end-to-side stitches', () => {
  it('finds the toe at 0 and the heel at π', () => {
    const { heel, toe } = heelAndToe(donor);
    expect(edgeAngle(toe, donor)).toBeCloseTo(0);
    expect(Math.abs(edgeAngle(heel, donor))).toBeCloseTo(Math.PI);
    expect(edgeAngle({ y: donor.centerY + donor.innerRadius, z: 0 }, donor)).toBeCloseTo(Math.PI / 2);
  });
  it('places donor points in the vessel frame convention', () => {
    expect(donorAngle({ y: 1.01, z: 0 }, 0.01)).toBeCloseTo(0);
    expect(donorAngle({ y: 0.01, z: -1 }, 0.01)).toBeCloseTo(Math.PI / 2);
  });
  it('rewards heel and toe first and even sides', () => {
    const grade = gradeEndToSide([Math.PI, 0, Math.PI / 2, -Math.PI / 2])!;
    expect(grade).toMatchObject({ stitches: 4, heelAndToeFirst: true });
    expect(grade.upperSpread).toBeCloseTo(1);
    expect(describeEndToSide(grade)).toBe('End-to-side: 4 stitches · heel and toe first ✓ · upper side even ✓ · lower side even ✓');
  });
  it('flags a side stitch first and a crowded side', () => {
    const grade = gradeEndToSide([Math.PI / 2, 0, 0.5, 0.6])!;
    expect(grade.heelAndToeFirst).toBe(false);
    expect(describeEndToSide(grade)).toMatch(/tack the heel and toe .*upper side has a wide gap/);
    expect(describeEndToSide(null)).toBe('');
  });
});

it('measures end-to-side bites from the donor end and the arteriotomy edge', () => {
  const { toe } = heelAndToe(donor);
  const recipient = recipientOf(donor);
  const donorWall = donor.outerRadius - donor.innerRadius;
  const recipientWall = recipient.outerRadius - recipient.innerRadius;
  const donorPoint = { x: -donor.gap / 2 - 2 * donorWall, y: donor.centerY, z: 0 };
  const good = endToSideBite(donorPoint, { ...toe, z: toe.z + 2 * recipientWall }, donor);
  expect(good.ratio).toBeCloseTo(2, 1);
  expect(good.good).toBe(true);
  expect(endToSideBite(donorPoint, { ...toe, z: toe.z + 6 * recipientWall }, donor).matched).toBe(false);
});
