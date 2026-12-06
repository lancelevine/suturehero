import { expect, it } from 'vitest';
import { BODY_SITES, resolveSiteSkin, SITE_STANDARD_DERMIS_MM, siteSkin, STANDARD_GAP } from './bodySites';
import { SKIN_TYPES } from './SkinTypes';

const params = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });

it('turns a body-site preset into skin settings', () => {
  const forearm = siteSkin(BODY_SITES[0]);
  expect((0.38 - forearm.dermalBottom) * 27).toBeCloseTo(SITE_STANDARD_DERMIS_MM, 6);
  expect(forearm.dermalBottom).toBeGreaterThan(SKIN_TYPES[1].dermalBottom);
  expect(forearm.gap).toBe(STANDARD_GAP);
  const back = siteSkin(BODY_SITES.find((s) => s.id === 'back')!);
  expect(back.dermalBottom).toBeLessThan(forearm.dermalBottom);
  expect(back.gap).toBeGreaterThan(forearm.gap);
});

it('reads a site and slider overrides from the URL, clamped to the slider range', () => {
  expect(resolveSiteSkin(params({}))).toBeNull();
  const face = resolveSiteSkin(params({ site: 'face', tension: '9' }))!;
  expect(face.label).toBe('Face skin');
  expect(face.site.tension).toBe(2.5);
  expect(face.site.thickness).toBe(1.08);
});

it('gives each site its typical dermis thickness in mm', () => {
  for (const site of BODY_SITES) {
    expect(site.thickness).toBeCloseTo(site.dermisMm / SITE_STANDARD_DERMIS_MM, 2);
    expect((0.38 - siteSkin(site).dermalBottom) * 27).toBeCloseTo(site.dermisMm, 1);
  }
  const hand = BODY_SITES.find((s) => s.id === 'hand')!;
  const back = BODY_SITES.find((s) => s.id === 'back')!;
  expect(hand.dermisMm).toBeLessThan(back.dermisMm);
});
