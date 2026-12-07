import { setDisabled, setText } from './setText';

/**
 * Scissors buttons (moved out of main.ts's animation loop unchanged, 2026-12-07): "Use scissors" toggles with
 * the needle driver and shows its pressed state; both it and "Position scissors" are off when scissors can't be used.
 */
export function updateScissorsButtons(find: (selector: string) => Element | null, usable: boolean, active: boolean) {
  const cutting = find('#select-scissors') as HTMLButtonElement | null;
  setDisabled(cutting, !usable);
  setText(cutting, active ? 'Use needle driver' : 'Use scissors');
  const pressed = String(active);
  if (cutting && cutting.getAttribute('aria-pressed') !== pressed) cutting.setAttribute('aria-pressed', pressed);
  setDisabled(find('#position-scissors') as HTMLButtonElement | null, !usable);
}
