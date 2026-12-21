import * as THREE from 'three';
import type { Instrument } from '../instruments/Instrument';
import type { SutureModel } from './SutureModel';
/** Real reach for picking up the needle with measured stereo tips (mm from the jaw point). */
export const GRASP_REACH_MM = 4;
/** The grasping point between the jaws: this far up the shaft from the measured tip (mm). */
export const JAW_POINT_MM = 3;
/** Real reach for a forceps hand-off from the needle driver (mm from the jaw point). */
export const HANDOFF_REACH_MM = 6;
/**
 * Pickup grace (2026-12-20, build 0.542): a pickup used to count only if the needle was in reach on
 * the very frame the jaws closed, so tracking jitter of a few mm (Lance's 1:13 PM recording) made
 * closes miss and he had to reopen and try again. Now jaws that close within PICKUP_GRACE_MS of the
 * needle being in reach still pick it up if it is within PICKUP_GRACE_REACH_SCALE times the reach.
 * Since 0.545 the forceps handoff (taking the exposed needle from the driver) uses the same grace.
 * `?graspGrace=off` restores the old rule.
 */
export const PICKUP_GRACE_MS = 250;
export const PICKUP_GRACE_REACH_SCALE = 1.5;
export function pickupGraceEnabled(search: string = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('graspGrace') !== 'off';
}

/** Assisted body grasps retain their local attachment point throughout motion. */
export class NeedleGrasp {
  holder: Instrument | null=null;
  candidate: Instrument | null=null;
  receiver: Instrument | null=null;
  heldPoint: THREE.Vector3 | null=null;
  candidatePoint: THREE.Vector3 | null=null;
  receiverPoint: THREE.Vector3 | null=null;
  private relative=new THREE.Matrix4();
  private previous=new Map<Instrument,number>();
  /** When each tool last had the needle in normal reach (ms, from `clock`). */
  private lastInReach=new Map<Instrument,number>();
  /** Scene units per real mm when instruments come from measured stereo tips, else null (scene-unit reach). */
  private unitsPerMm: number | null = null;
  constructor(readonly needle: SutureModel, private readonly clock: () => number = () => performance.now(), private readonly pickupGrace = pickupGraceEnabled()) {}
  /**
   * With measured stereo tips (2026-11-14) the reach is a fixed real distance
   * (GRASP_REACH_MM / HANDOFF_REACH_MM) instead of a box in scene units, whose
   * real size depended on the workspace scale. Null restores the box.
   */
  setMetricReach(unitsPerMm: number | null) {
    this.unitsPerMm = unitsPerMm && Number.isFinite(unitsPerMm) && unitsPerMm > 0 ? unitsPerMm : null;
  }
  /** World point between the jaws: JAW_POINT_MM up the shaft from the measured tip, or the model's jaw point. */
  private jawPoint(tool: Instrument): THREE.Vector3 {
    if (this.unitsPerMm === null) return tool.root.localToWorld(new THREE.Vector3(0,0,0.05));
    const shaft = new THREE.Vector3(0,0,1).applyQuaternion(tool.root.getWorldQuaternion(new THREE.Quaternion()));
    return tool.root.getWorldPosition(new THREE.Vector3()).addScaledVector(shaft, JAW_POINT_MM*this.unitsPerMm);
  }
  findGrip(tool: Instrument, exposedOnly=false, reachScale=1): THREE.Vector3 | null {
    tool.root.updateWorldMatrix(true,false); this.needle.root.updateWorldMatrix(true,false);
    const jaw=this.jawPoint(tool);
    const inverse=this.needle.root.matrixWorld.clone().invert();
    const toTool=tool.root.matrixWorld.clone().invert();
    let closest: THREE.Vector3 | null=null, distance=Infinity;
    for(let i=1;i<this.needle.points.length;i++) {
      const a=this.needle.points[i-1].clone().applyMatrix4(this.needle.root.matrixWorld);
      const b=this.needle.points[i].clone().applyMatrix4(this.needle.root.matrixWorld);
      // Clip each segment at the skin surface; buried body cannot be grasped.
      if(exposedOnly) {
        if(a.y<0.425 && b.y<0.425) continue;
        if(a.y<0.425) a.lerp(b,(0.425-a.y)/(b.y-a.y));
        if(b.y<0.425) b.lerp(a,(0.425-b.y)/(a.y-b.y));
      }
      const nearest=new THREE.Line3(a,b).closestPointToPoint(jaw,true,new THREE.Vector3());
      const local=nearest.clone().applyMatrix4(toTool);
      const eligible=this.unitsPerMm!==null
        ? nearest.distanceTo(jaw)<=(exposedOnly?HANDOFF_REACH_MM:GRASP_REACH_MM)*this.unitsPerMm*reachScale
        : exposedOnly?nearest.distanceTo(jaw)<=0.24*reachScale:Math.abs(local.x)<0.12*reachScale && Math.abs(local.y)<0.085*reachScale && Math.abs(local.z-0.05)<0.14*reachScale;
      const d=nearest.distanceToSquared(jaw);
      if(eligible && d<distance) { closest=nearest.clone().applyMatrix4(inverse); distance=d; }
    }
    return closest;
  }
  private alignJaws(tool: Instrument, point: THREE.Vector3) {
    this.needle.root.updateWorldMatrix(true,false); tool.root.updateWorldMatrix(true,false);
    const destination=point.clone().applyMatrix4(this.needle.root.matrixWorld);
    const jaw=this.jawPoint(tool);
    const rootWorld=tool.root.getWorldPosition(new THREE.Vector3()).add(destination.sub(jaw));
    if(tool.root.parent) tool.root.parent.worldToLocal(rootWorld);
    tool.root.position.copy(rootWorld);
  }
  attach(tool: Instrument, point=this.findGrip(tool)) {
    tool.root.updateWorldMatrix(true,false); this.needle.root.updateWorldMatrix(true,false);
    this.relative.copy(tool.root.matrixWorld).invert().multiply(this.needle.root.matrixWorld);
    this.holder=tool; this.heldPoint=point?.clone()??null;
  }
  /** Place a guided needle from its fixed attachment, without accumulating pose corrections. */
  placeHeldNeedle(pose:THREE.Matrix4){
    if(!this.holder)return;
    const world=pose.clone().multiply(this.relative.clone().invert()),root=this.holder.root;
    if(root.parent){root.parent.updateWorldMatrix(true,false);world.premultiply(root.parent.matrixWorld.clone().invert());}
    world.decompose(root.position,root.quaternion,root.scale);
    root.quaternion.normalize();root.updateWorldMatrix(true,false);
  }
  update(tools: readonly Instrument[], allowHandoff=false) {
    this.candidate=null; this.candidatePoint=null;
    if(this.holder) {
      const tool=this.holder; tool.root.updateWorldMatrix(true,false);
      const world=new THREE.Matrix4().multiplyMatrices(tool.root.matrixWorld,this.relative);
      if(this.needle.root.parent) { this.needle.root.parent.updateWorldMatrix(true,false); world.premultiply(this.needle.root.parent.matrixWorld.clone().invert()); }
      world.decompose(this.needle.root.position,this.needle.root.quaternion,this.needle.root.scale);
    }
    // A staged forceps grip keeps the grace reach, so jitter does not cancel it the next frame.
    const keepReach=this.pickupGrace?PICKUP_GRACE_REACH_SCALE:1;
    if(!allowHandoff || (this.receiver && (this.receiver.openness>0.2 || !this.findGrip(this.receiver,true,keepReach)))) { this.receiver=null; this.receiverPoint=null; }
    if(allowHandoff && this.holder?.kind==='needle-driver') {
      for(const tool of tools) {
        if(tool.kind!=='forceps') continue;
        const now=this.clock();
        let point=this.findGrip(tool,true);
        if(point) this.lastInReach.set(tool,now);
        // Same grace as pickup: forceps that close just after jitter moved the exposed needle out of reach still take it.
        else if(this.pickupGrace && tool.openness<=0.2 && !this.receiver && (this.previous.get(tool)??tool.openness)>0.2 && now-(this.lastInReach.get(tool)??-Infinity)<=PICKUP_GRACE_MS) point=this.findGrip(tool,true,PICKUP_GRACE_REACH_SCALE);
        if(!point) continue;
        if(tool.openness>0.2) { this.candidate=tool; this.candidatePoint=point; }
        if(tool.openness<=0.2 && !this.receiver) {
          this.alignJaws(tool,point); this.receiver=tool; this.receiverPoint=point.clone();
        }
      }
    }
    if(this.holder && this.holder.openness>=0.45) {
      this.holder=null; this.heldPoint=null;
      if(this.receiver && this.receiverPoint && this.findGrip(this.receiver,true,keepReach)) this.attach(this.receiver,this.receiverPoint);
      this.receiver=null; this.receiverPoint=null;
    }
    if(!this.holder) {
      const now=this.clock();
      for(const tool of tools) {
        const exposedOnly=allowHandoff && tool.kind==='forceps';
        let point=this.findGrip(tool,exposedOnly);
        if(point) this.lastInReach.set(tool,now);
        else if(this.pickupGrace && tool.openness<=0.2 && (this.previous.get(tool)??tool.openness)>0.2 && now-(this.lastInReach.get(tool)??-Infinity)<=PICKUP_GRACE_MS) point=this.findGrip(tool,exposedOnly,PICKUP_GRACE_REACH_SCALE);
        if(!point) continue;
        if(tool.openness>0.2 && !this.candidate) { this.candidate=tool; this.candidatePoint=point; }
        const previous=this.previous.get(tool)??tool.openness;
        if(tool.openness<=0.2 && (previous>0.2 || (allowHandoff && tool.kind==='forceps'))) {
          this.alignJaws(tool,point); this.attach(tool,point); this.candidate=null; this.candidatePoint=null; break;
        }
      }
    }
    this.needle.highlight(!!this.candidate || !!this.receiver);
    for(const tool of tools) this.previous.set(tool,tool.openness);
  }
  release() {
    this.holder=null; this.candidate=null; this.receiver=null;
    this.heldPoint=null; this.candidatePoint=null; this.receiverPoint=null;
    this.previous.clear(); this.lastInReach.clear(); this.needle.highlight(false);
  }
  reset() {this.release(); this.needle.reset();}
  get status(): string {
    if(this.receiver) return 'Forceps grip ready · Open right driver (period) to transfer';
    if(this.candidate && this.holder) return 'Exposed needle body in reach · Close left forceps (Z), then open driver (period)';
    if(this.holder) return `Needle held · ${this.holder.kind==='forceps'?'left forceps':'right needle driver'} · Gold dot marks the grip`;
    if(this.candidate) return `Needle body in reach · Close ${this.candidate.id==='left'?'left jaws (Z)':'right jaws (comma)'}`;
    return 'Needle free · Bring open jaws to the needle body';
  }
}
