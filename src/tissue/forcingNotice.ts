/**
 * When to show the "Forcing the needle off its curve" message (2026-12-20, build 0.542).
 *
 * FreeNeedlePass.forcingWarning goes on as soon as the low-passed forcing crosses its limit, and a
 * tracking spike can do that for a frame or two, so the message flickered on during careful passes.
 * The message now waits until the warning has lasted NOTICE_ONSET_S and goes off as soon as the
 * warning does. Only the on-screen message changes: the forcing scores (rotation score, bite
 * rotation) still read FreeNeedlePass.forcingWarning directly. `?forcingNotice=instant` restores
 * the old immediate message.
 */
export const NOTICE_ONSET_S = 0.3;

export function forcingNoticeDelayed(search: string = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('forcingNotice') !== 'instant';
}

export class ForcingNotice {
  private overFor = 0;
  constructor(private readonly delayed = forcingNoticeDelayed()) {}
  /** Whether to show the message this frame, given the raw warning and the frame time (s). */
  update(warning: boolean, dt: number): boolean {
    if (!warning) {
      this.overFor = 0;
      return false;
    }
    this.overFor += Math.max(0, dt);
    return !this.delayed || this.overFor >= NOTICE_ONSET_S;
  }
}
