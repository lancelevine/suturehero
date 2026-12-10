// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mountSoundToggle, SOUND_STORAGE_KEY } from './sound';

it('flips sound, saves the choice and shows it', () => {
  const host = document.createElement('div');
  const saved = new Map<string, string>();
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => { saved.set(k, v); } };
  const sound = { on: true };
  const button = mountSoundToggle(host, sound, storage);
  expect(host.lastElementChild).toBe(button);
  expect(button.textContent).toBe('Sound on');
  button.click();
  expect(sound.on).toBe(false);
  expect(saved.get(SOUND_STORAGE_KEY)).toBe('off');
  expect(button.textContent).toBe('Sound off');
  expect(button.getAttribute('aria-pressed')).toBe('false');
});
