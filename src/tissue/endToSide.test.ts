import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { arteriotomyEdge, ARTERIOTOMY_LENGTH, cutArteriotomy, endToSideRequested, heelAndToe, inArteriotomy, recipientOf, RECIPIENT_LENGTH } from './endToSide';

const donor = { outerRadius: 0.4, innerRadius: 0.32, centerY: 0.01, gap: 0.3 };

describe('end-to-side anastomosis', () => {
  it('is off unless endToSide=1', () => {
    expect(endToSideRequested('?endToSide=1')).toBe(true);
    expect(endToSideRequested('')).toBe(false);
  });
  it('places the recipient beside the gap and opens an arteriotomy facing the donor', () => {
    const recipient = recipientOf(donor);
    expect(recipient.x - recipient.outerRadius).toBeCloseTo(donor.gap / 2);
    const facing = { x: recipient.x - recipient.outerRadius, y: donor.centerY, z: 0 };
    expect(inArteriotomy(facing, donor)).toBe(true);
    expect(inArteriotomy({ ...facing, x: recipient.x + recipient.outerRadius }, donor)).toBe(false);
    expect(inArteriotomy({ ...facing, z: donor.outerRadius * ARTERIOTOMY_LENGTH * 1.1 }, donor)).toBe(false);
    const { heel, toe } = heelAndToe(donor);
    expect(toe.z - heel.z).toBeCloseTo(2 * donor.outerRadius * ARTERIOTOMY_LENGTH);
  });
  it('cuts the opening out of the recipient tube and nothing else', () => {
    const recipient = recipientOf(donor);
    const tube = new THREE.CylinderGeometry(recipient.outerRadius, recipient.outerRadius, RECIPIENT_LENGTH, 48, 40, true);
    tube.rotateX(Math.PI / 2);
    tube.translate(recipient.x, recipient.centerY, 0);
    const index = tube.getIndex()!.array;
    const kept = cutArteriotomy(tube.getAttribute('position').array, index, donor);
    const removed = (index.length - kept.length) / 3;
    expect(removed).toBeGreaterThan(20);
    expect(removed).toBeLessThan(index.length / 3 / 4);
  });
  it('traces the opening edge on the recipient wall, through the heel and toe', () => {
    const recipient = recipientOf(donor);
    const edge = arteriotomyEdge(donor, 32);
    for (const p of edge) expect(Math.hypot(p.x - recipient.x, p.y - recipient.centerY)).toBeCloseTo(recipient.outerRadius, 6);
    const { heel, toe } = heelAndToe(donor);
    expect(edge[0].z).toBeCloseTo(toe.z);
    expect(edge[16].z).toBeCloseTo(heel.z);
  });
});

it('keeps the opening inside the recipient lumen, so it never cuts past it', async () => {
  const { openingHalfHeight, recipientOf } = await import('./endToSide');
  const donor = { outerRadius: 0.4, innerRadius: 0.32, centerY: 0.01, gap: 0.3 };
  expect(openingHalfHeight(donor)).toBeLessThan(recipientOf(donor).innerRadius);
});

it('closes the cut wall from the outer edge to the lumen edge all round the opening', async () => {
  const { arteriotomyWall, recipientOf } = await import('./endToSide');
  const donor = { outerRadius: 0.4, innerRadius: 0.32, centerY: 0.01, gap: 0.3 };
  const recipient = recipientOf(donor);
  const samples = 32;
  const wall = arteriotomyWall(donor, samples);
  expect(wall.index).toHaveLength(samples * 6);
  for (let i = 0; i < samples; i++) {
    const [ox, oy, oz] = wall.positions.slice(i * 3, i * 3 + 3);
    const [ix, iy, iz] = wall.positions.slice((samples + i) * 3, (samples + i) * 3 + 3);
    expect(Math.hypot(ox - recipient.x, oy - recipient.centerY)).toBeCloseTo(recipient.outerRadius, 6);
    expect(Math.hypot(ix - recipient.x, iy - recipient.centerY)).toBeCloseTo(recipient.innerRadius, 6);
    expect([iy, iz]).toEqual([oy, oz]);
  }
});
