import { expect, it } from 'vitest';
import { GapScanView } from './GapScanView';

it('draws one bar per open span and follows the current site', () => {
  const view = new GapScanView(0.42);
  view.update([{ from: -1.1, to: -0.9, widest: 0.06 }, { from: 0.2, to: 0.4, widest: 0.05 }], 0.3);
  expect(view.root.children).toHaveLength(2);
  expect(view.root.position.z).toBe(-0.3);
  expect(view.root.children[1].position.z).toBeCloseTo(0.3);
  view.update([], 0);
  expect(view.root.children).toHaveLength(0);
});

import { GapScanView as View } from './GapScanView';
it('adds a fat bulge in each open span when the wound is tight', () => {
  const view = new View(0.41);
  view.update([{ from: -0.2, to: 0.1, widest: 0.06 }], 0, true);
  expect(view.root.children.filter((c) => c.name === 'gap-scan-fat')).toHaveLength(1);
  view.update([{ from: -0.2, to: 0.1, widest: 0.06 }], 0, false);
  expect(view.root.children.filter((c) => c.name === 'gap-scan-fat')).toHaveLength(0);
});
