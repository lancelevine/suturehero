import { normaliseTwist, TWIST_STEP_DEGREES } from '../gameplay/nerveAlignment';
import { VesselEnds } from '../gameplay/vesselDilation';

/** What the end tools act on (tissue/ArteryTissue.ts). */
export interface VesselEndTarget {
  setDilation(factor: number, side?: -1 | 1): void;
  setFascicleTwist(degrees: number): void;
}

/**
 * Microsurgery end tools (moved out of main.ts unchanged, 2026-12-02): Dilate left/right (one end at a
 * time, gameplay/vesselDilation.ts) and the nerve repair's right-end turn buttons (gameplay/nerveAlignment.ts).
 */
export function mountVesselEndTools(artery: VesselEndTarget, host: Element | null = document.querySelector('.workspace-view-tools')) {
  const vesselEnds = new VesselEnds();
  let twist = 0;
  const button = (label: string, onClick: (b: HTMLButtonElement) => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.hidden = true;
    b.className = 'vessel-turn';
    b.addEventListener('click', () => onClick(b));
    host?.prepend(b);
    return b;
  };
  const dilateButtons = (['right', 'left'] as const).map((end) =>
    button(`Dilate ${end}`, (b) => {
      artery.setDilation(vesselEnds.dilate(end), end === 'left' ? -1 : 1);
      b.blur();
    }),
  );
  const nerveButtons = (
    [
      ['Turn right end −10°', -TWIST_STEP_DEGREES],
      ['Turn right end +10°', TWIST_STEP_DEGREES],
    ] as const
  ).map(([label, step]) =>
    button(label, () => {
      twist = normaliseTwist(twist + step);
      artery.setFascicleTwist(twist);
    }),
  );
  return {
    vesselEnds,
    twist: () => twist,
    /** New target or environment: reset dilation and set the starting fascicle twist; show the tools that apply. */
    reset(micro: boolean, nerve: boolean, startingTwist: number) {
      twist = micro ? startingTwist : 0;
      artery.setFascicleTwist(twist);
      vesselEnds.reset();
      artery.setDilation(1);
      for (const b of dilateButtons) b.hidden = !micro || nerve;
      for (const b of nerveButtons) b.hidden = !micro;
    },
  };
}
