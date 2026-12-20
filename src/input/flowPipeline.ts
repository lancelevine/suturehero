/**
 * How many optical-flow requests one camera may have in flight (0.533).
 *
 * Lance's 12/19 profiles: the flow worker needs 10–13 ms per frame but the round trip is ~20 ms,
 * and with one request at a time flow ran 40–43 times a second per camera while the OV9281s
 * delivered 80–120 frames a second. With two in flight the worker starts the next frame while the
 * previous result travels back. The worker handles requests in order, and results older than the
 * last applied frame are already ignored, so a second request cannot apply out of order.
 * `?flowDepth=1` restores one request at a time.
 */
export const DEFAULT_FLOW_PIPELINE_DEPTH = 2;
export const MAX_FLOW_PIPELINE_DEPTH = 3;

export function flowPipelineDepth(search: string): number {
  const value = Number(new URLSearchParams(search).get('flowDepth'));
  if (!Number.isInteger(value) || value < 1) return DEFAULT_FLOW_PIPELINE_DEPTH;
  return Math.min(value, MAX_FLOW_PIPELINE_DEPTH);
}
