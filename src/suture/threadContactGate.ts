/**
 * When the instruments push the needle thread (Lance, 2026-12-24: "Now that the instruments react with
 * the thread all the time it is getting nearly impossible to pick up the needle"). In his 9:10 PM
 * recording the resting needle slid about 70 mm while he reached in with the driver: the instruments
 * pushed the loose thread, and the thread dragged the needle that hangs from it.
 *
 * Contact is now on only once it matters: while the needle is in the tissue, once the thread runs
 * through a pass (wrapping for instrument ties), while a jaw holds the thread, or during free tying.
 * Before the first pass the instruments pass through the loose thread. Part of assisted mode
 * (gameplay/assistedMode.ts); realistic mode (`?assist=0`) or `?threadContact=always` keeps contact at all times.
 */
export interface ThreadContactState {
  needleInTissue: boolean;
  threadedPasses: number;
  threadGripped: boolean;
  freeTying: boolean;
}

export function threadContactAlways(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('threadContact') === 'always';
}

export function instrumentThreadContactActive(state: ThreadContactState, always = threadContactAlways()): boolean {
  if (always) return true;
  return state.needleInTissue || state.threadedPasses > 0 || state.threadGripped || state.freeTying;
}
