import { describe, expect, it } from 'vitest';
import { createSecondCamera } from './secondCamera';

const element = () => ({ textContent: '', disabled: false, style: { display: '' }, value: '' }) as never;

function setup(initialize: () => Promise<unknown> = async () => {}) {
  const select = { value: 'cam-b' } as HTMLSelectElement;
  const status = element() as HTMLElement;
  const stopped: string[] = [];
  const track = { stop: () => stopped.push('track') };
  const camera = createSecondCamera({
    video: { srcObject: null, play: async () => {} } as unknown as HTMLVideoElement,
    primarySelect: { value: 'cam-a' } as HTMLSelectElement, select, status,
    startButton: element(), stopButton: element(), placeholder: element(),
    openCamera: async () => ({ getTracks: () => [track] }) as unknown as MediaStream,
    resetPipeline: () => stopped.push('pipeline'), initializePipeline: initialize, changed: () => {},
  });
  return { camera, select, status, stopped };
}

describe('createSecondCamera', () => {
  it('starts, becomes ready, and stops the stream', async () => {
    const { camera, stopped } = setup();
    await camera.start();
    expect(camera.state.ready).toBe(true);
    await camera.stop();
    expect(camera.state.stream).toBeNull();
    expect(camera.state.ready).toBe(false);
    expect(stopped).toContain('track');
  });
  it('refuses the same device as the primary camera', async () => {
    const { camera, select, status } = setup();
    select.value = 'cam-a';
    await camera.start();
    expect(camera.state.stream).toBeNull();
    expect(status.textContent).toMatch(/different camera/);
  });
  it('does not mark ready when stopped during initialization', async () => {
    let finish = () => {};
    const { camera } = setup(() => new Promise<void>(resolve => { finish = resolve; }));
    const starting = camera.start();
    await new Promise(resolve => setTimeout(resolve, 0));
    await camera.stop();
    finish();
    await starting;
    expect(camera.state.ready).toBe(false);
  });
});
