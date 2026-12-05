import type * as THREE from 'three';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { setPlanText } from './coursePanel';
import { skinTractionText } from './practicePanels';
import { setHidden } from './setText';

/** Edge-marker colours: stretching, slipping/slipped, held, waiting to be held. */
const MARKER_STRETCHING = 0xf4b95d;
const MARKER_SLIPPING = 0xf08b86;
const MARKER_HELD = 0x65df9b;
const MARKER_WAITING = 0xf7ce73;

type Query = <E extends Element = Element>(selector: string) => E | null;

/**
 * Skin-edge handling each frame (moved out of main.ts's animation loop unchanged, 2026-12-05, work
 * order item 5): the traction meter and hint while the forceps hold the skin edge, and the edge
 * marker's visibility and colour. Returns whether a traction alert is showing (used by the
 * instruction line and grasp status).
 */
export function updateSkinHandling(session: PracticeSession, holderKind: string | undefined, frameQuery: Query, edgeMarker: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>) {
  const edge = session.eversion;
  const knot = session.knot;
  const skinContext = session.environment.id === 'skin' && !knot.active && !session.course.finished && !session.freeKnot.grips.has('left') && holderKind !== 'forceps' && !(session.pass.phase === 'complete' && session.pull.phase === 'waiting' && !edge.held);
  const tractionAlert = skinContext && ['stretching', 'slipping', 'slipped'].includes(edge.traction.state);
  const skinPanel = frameQuery('#skin-handling') as HTMLElement;
  setHidden(skinPanel, !skinContext || (!edge.active && edge.traction.state !== 'slipped'));
  if (!skinPanel.hidden) {
    const traction = edge.traction;
    const meter = frameQuery('#skin-traction') as HTMLMeterElement;
    if (Math.abs(meter.value - traction.load) > 0.001) meter.value = traction.load;
    if (meter.dataset.state !== traction.state) meter.dataset.state = traction.state;
    const text = skinTractionText({ alert: tractionAlert, instruction: edge.instruction, held: edge.held, ready: edge.ready, state: traction.state, progress: traction.progress, edgesShown: session.oppositeEdgeRequired && session.pass.phase === 'passing' });
    setPlanText('#skin-traction-state', text.state);
    setPlanText('#skin-traction-hint', text.hint);
  }
  edgeMarker.visible = !knot.active && (session.preparingEdge || edge.held || tractionAlert);
  edgeMarker.position.copy(edge.target);
  edgeMarker.material.color.setHex(tractionAlert ? (edge.traction.state === 'stretching' ? MARKER_STRETCHING : MARKER_SLIPPING) : edge.held ? MARKER_HELD : MARKER_WAITING);
  return tractionAlert;
}
