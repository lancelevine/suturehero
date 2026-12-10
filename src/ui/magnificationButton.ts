import { MAGNIFICATION_STEPS, nextMagnification } from '../scene/magnification';

/** Camera and canvas the magnification button changes. */
export interface MagnifiedView {
  camera: { zoom: number; updateProjectionMatrix(): void };
  canvas: HTMLElement;
}

/**
 * Loupe and microscope view button (scene/magnification.ts): each click steps the camera zoom through
 * MAGNIFICATION_STEPS and switches the round eyepiece frame on the canvas's parent where the step has one.
 */
export function mountMagnificationButton(host: Element | null, view: MagnifiedView, doc: Document = document) {
  let step = 0;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'vessel-turn';
  button.title = 'Magnify the view like surgical loupes or an operating microscope (tremor is magnified too)';
  const show = () => {
    const s = MAGNIFICATION_STEPS[step];
    view.camera.zoom = s.zoom;
    view.camera.updateProjectionMatrix();
    button.textContent = `View: ${s.label}`;
    view.canvas.parentElement?.classList.toggle('eyepiece-view', s.eyepiece);
  };
  button.addEventListener('click', () => {
    step = nextMagnification(step);
    show();
    button.blur();
  });
  show();
  host?.prepend(button);
  return button;
}
