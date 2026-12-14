/** " · saved 14 Nov" for a stereo tip's ISO save time, so an old calibration is visible in the panel (0.480). */
export function tipDateLabel(at: string | undefined): string {
  const time = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(time)) return '';
  return ' · saved ' + new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
