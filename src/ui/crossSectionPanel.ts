import { CrossSectionView } from '../scene/CrossSectionView';
import { setHidden } from './setText';

type CrossSectionArgs = Parameters<CrossSectionView['update']>;

/**
 * Cross-section panel (moved out of main.ts unchanged, 2026-12-07): its toggle shows only in the skin scene,
 * the panel only when ticked there, and the view redraws only while shown.
 */
export function mountCrossSectionPanel(root: ParentNode = document) {
  const panel = root.querySelector('#cross-section') as HTMLElement;
  const toggle = root.querySelector('#show-cross-section') as HTMLInputElement;
  const view = new CrossSectionView(root.querySelector('#cross-section-canvas')!, root.querySelector('#cross-section-readout')!);
  toggle.addEventListener('change', () => toggle.blur());
  return (skin: boolean, source: () => CrossSectionArgs) => {
    setHidden(toggle.parentElement, !skin);
    setHidden(panel, !skin || !toggle.checked);
    if (!panel.hidden) view.update(...source());
  };
}
