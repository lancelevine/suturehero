import { normaliseTwist, TWIST_STEP_DEGREES } from '../gameplay/nerveAlignment';
import { VesselEnds } from '../gameplay/vesselDilation';

/** What the end tools act on (tissue/ArteryTissue.ts). */
export interface VesselEndTarget {
  setDilation(factor: number, side?: -1 | 1): void;
  setFascicleTwist(degrees: number): void;
  setInkLine(visible: boolean): void;
}

/** Ink line setting (Lance 2026-12-07: off by default), remembered per browser. */
export const INK_LINE_STORAGE_KEY = 'suturehero.vesselInkLine.v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const browserStorage = (): StorageLike | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

/**
 * Microsurgery end tools (moved out of main.ts unchanged, 2026-12-02): Dilate left/right (one end at a
 * time, gameplay/vesselDilation.ts) and the nerve repair's right-end turn buttons (gameplay/nerveAlignment.ts),
 * plus the Ink line toggle for the orientation line on each vessel end (off by default).
 */
export function mountVesselEndTools(artery: VesselEndTarget, host: Element | null = document.querySelector('.workspace-view-tools'), storage: StorageLike | null = browserStorage()) {
  const vesselEnds = new VesselEnds();
  let twist = 0;
  let inkShown = false;
  try { inkShown = storage?.getItem(INK_LINE_STORAGE_KEY) === '1'; } catch { inkShown = false; }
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
  const inkButton = button('', (b) => {
    inkShown = !inkShown;
    try { storage?.setItem(INK_LINE_STORAGE_KEY, inkShown ? '1' : '0'); } catch { /* not remembered */ }
    showInk(b);
  });
  const showInk = (b: HTMLButtonElement) => {
    artery.setInkLine(inkShown);
    b.textContent = `Ink line: ${inkShown ? 'on' : 'off'}`;
    b.title = 'Orientation line on each vessel end, like a surgical marker, to see twist before stitching';
  };
  showInk(inkButton);
  return {
    vesselEnds,
    twist: () => twist,
    inkShown: () => inkShown,
    /** New target or environment: reset dilation and set the starting fascicle twist; show the tools that apply. */
    reset(micro: boolean, nerve: boolean, startingTwist: number) {
      twist = micro ? startingTwist : 0;
      artery.setFascicleTwist(twist);
      vesselEnds.reset();
      artery.setDilation(1);
      for (const b of dilateButtons) b.hidden = !micro || nerve;
      for (const b of nerveButtons) b.hidden = !micro;
      inkButton.hidden = !micro || nerve;
      artery.setInkLine(inkShown);
    },
  };
}
