// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { LIVE_VIEW_UI_HIDDEN_CLASS, LIVE_VIEW_UI_STORAGE_KEY, mountLiveViewUiToggle } from './liveViewUiToggle';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return { data, getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; } };
}

describe('mountLiveViewUiToggle', () => {
  it('hides the live view UI when "Hide UI" is chosen and remembers it', () => {
    const stage = document.createElement('div');
    const head = document.createElement('div');
    const storage = memoryStorage();
    const select = mountLiveViewUiToggle(stage, head, storage);
    expect(stage.classList.contains(LIVE_VIEW_UI_HIDDEN_CLASS)).toBe(false);
    select.value = 'hidden';
    select.dispatchEvent(new Event('change'));
    expect(stage.classList.contains(LIVE_VIEW_UI_HIDDEN_CLASS)).toBe(true);
    expect(storage.data[LIVE_VIEW_UI_STORAGE_KEY]).toBe('hidden');
  });

  it('starts hidden when that was saved', () => {
    const stage = document.createElement('div');
    mountLiveViewUiToggle(stage, document.createElement('div'), memoryStorage({ [LIVE_VIEW_UI_STORAGE_KEY]: 'hidden' }));
    expect(stage.classList.contains(LIVE_VIEW_UI_HIDDEN_CLASS)).toBe(true);
  });
});
