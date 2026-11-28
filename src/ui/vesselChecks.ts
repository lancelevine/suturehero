import * as THREE from 'three';
import type { MicroTargetProfile } from '../environments/MicroTargets';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { describeStrayTouches, StrayTouchCheck } from '../gameplay/strayTouches';
import { describeVesselGrasp, VesselGraspCheck } from '../gameplay/vesselGrasp';
import type { Instrument } from '../instruments/Instrument';
import type { SutureModel } from '../suture/SutureModel';
import { describeStayTension } from '../tissue/stayTension';

/** Microsurgery checks wired up in one place (moved out of main.ts, 2026-11-28): forceps grasp on the
 * vessel, stray needle touches, and the stay tension slider. Call `update(dt)` once a frame. */
export interface VesselCheckDeps {
  session: PracticeSession;
  forceps: Instrument;
  needle: SutureModel;
  artery: { stayTension: number };
  /** The current vessel, or null when not on a vessel target (skin or nerve). */
  vessel: () => MicroTargetProfile | null;
}

export function mountVesselChecks({ session, forceps, needle, artery, vessel }: VesselCheckDeps) {
  const grasp = new VesselGraspCheck();
  const stray = new StrayTouchCheck();
  const jaw = new THREE.Vector3();
  const input = document.querySelector<HTMLInputElement>('#stay-tension');
  input?.addEventListener('input', () => { artery.stayTension = Number(input.value); });
  const update = (dt: number) => {
    const profile = vessel();
    if (!profile) return;
    forceps.root.updateWorldMatrix(true, false);
    grasp.update(forceps.root.localToWorld(jaw.set(0, 0, 0.05)), forceps.openness, profile);
    const biting = session.pass.phase !== 'idle' || session.pull.phase !== 'waiting' || session.freePass.inTissue;
    stray.update(needle.getTipPose().position, biting, profile, dt);
  };
  const notes = {
    handling: () => (session.environment.id === 'microsurgery' ? [describeVesselGrasp(grasp), describeStrayTouches(stray)].filter(Boolean).join(' · ') : ''),
    stayTension: () => (vessel() ? describeStayTension(artery.stayTension) : ''),
  };
  return { update, notes, reset: () => { grasp.reset(); stray.reset(); } };
}
