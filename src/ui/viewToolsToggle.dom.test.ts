// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mountViewToolsToggle, VIEW_TOOLS_STORAGE_KEY } from './viewToolsToggle';

it('folds the view buttons away and remembers the choice', () => {
  document.body.innerHTML = '<div id="viewport"><div class="workspace-view-tools"><button>Reset view</button></div></div>';
  const tools = document.querySelector<HTMLElement>('.workspace-view-tools')!;
  const saved = new Map<string, string>();
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
  const button = mountViewToolsToggle(tools, document.getElementById('viewport')!, storage, false);
  expect(tools.classList.contains('open')).toBe(false);
  expect(button.getAttribute('aria-expanded')).toBe('false');
  button.click();
  expect(tools.classList.contains('open')).toBe(true);
  expect(saved.get(VIEW_TOOLS_STORAGE_KEY)).toBe('1');
  document.body.innerHTML = '<div id="viewport"><div class="workspace-view-tools"></div></div>';
  const again = mountViewToolsToggle(document.querySelector<HTMLElement>('.workspace-view-tools')!, document.getElementById('viewport')!, storage, false);
  expect(again.getAttribute('aria-expanded')).toBe('true');
});

it('works without storage', () => {
  document.body.innerHTML = '<div id="viewport"><div class="workspace-view-tools"></div></div>';
  const button = mountViewToolsToggle(document.querySelector<HTMLElement>('.workspace-view-tools')!, document.getElementById('viewport')!, null, false);
  button.click();
  expect(document.querySelector('.workspace-view-tools')!.classList.contains('open')).toBe(true);
});

it('starts closed for people and open for automated checks, unless a choice was saved (0.494)', () => {
  const mount = (saved: string | null, automated: boolean) => {
    document.body.innerHTML = '<div id="viewport"><div class="workspace-view-tools"></div></div>';
    const storage = { getItem: () => saved, setItem: () => {} };
    return mountViewToolsToggle(document.querySelector<HTMLElement>('.workspace-view-tools')!, document.getElementById('viewport')!, storage, automated).getAttribute('aria-expanded');
  };
  expect(mount(null, false)).toBe('false');
  expect(mount(null, true)).toBe('true');
  expect(mount('0', true)).toBe('false');
  expect(mount('1', false)).toBe('true');
});
