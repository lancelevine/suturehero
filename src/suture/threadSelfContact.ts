/**
 * Whether the needle thread collides with itself (build 0.502).
 *
 * Knots are tied on the knot practice's own strands (FreeKnotPractice, KnotSlack), never on
 * the needle thread, so the needle thread's self-contact only made a resting pile of thread
 * jostle itself. It is off by default; `?threadSelfContact=1` turns it back on.
 */
export function threadSelfContactRequested(search=typeof location==='undefined'?'':location.search):boolean{
  return new URLSearchParams(search).get('threadSelfContact')==='1';
}
