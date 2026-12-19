// Closure gallery snapshots (gameplay/closureGallery.ts): a small JPEG of the
// 3D view, captured right after a render so the canvas still holds the frame.
const SNAPSHOT_WIDTH_PX = 240;
const SNAPSHOT_JPEG_QUALITY = 0.72;

export function captureCanvas(source: HTMLCanvasElement): string {
  const height = Math.round(SNAPSHOT_WIDTH_PX * source.height / Math.max(1, source.width));
  const copy = document.createElement('canvas');
  copy.width = SNAPSHOT_WIDTH_PX;
  copy.height = height;
  copy.getContext('2d')!.drawImage(source, 0, 0, SNAPSHOT_WIDTH_PX, height);
  return copy.toDataURL('image/jpeg', SNAPSHOT_JPEG_QUALITY);
}

/**
 * `request()` resolves with the image after the next `afterRender()`; null if capture fails. Several
 * requests may wait at once (Tracking Lab scene recording asks twice a second, 0.491); one capture
 * answers them all.
 */
export function createViewSnapshot(capture: () => string) {
  let pending: ((image: string | null) => void)[] = [];
  const request = () => new Promise<string | null>(resolve => { pending.push(resolve); });
  const afterRender = () => {
    if (!pending.length) return;
    const waiting = pending;
    pending = [];
    let image: string | null;
    try { image = capture(); } catch { image = null; }
    for (const resolve of waiting) resolve(image);
  };
  return { request, afterRender };
}
