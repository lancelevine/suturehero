import {threadStiffRequested} from './threadStiffness';import type {JawState,ThreadGrasp} from './ThreadGrasp';
import { markIndicator } from '../scene/indicators';
import {PRACTICE_SETUP} from '../setup/PracticeSetup';
import { ThreadStrand,type StrandObstacle } from './ThreadStrand';
import { TissueThreadGuide,threadSurfaceAt } from './TissueThreadGuide';
import { StrandMesh } from '../scene/StrandMesh';
import { NEEDLE_ARC, NEEDLE_RADIUS } from './needleGeometry';
import type { FreeThreadGuide, ThreadedPass } from './FreeThreadGuide';
import * as THREE from 'three';
import { taperedNeedleGeometry } from '../scene/needleMesh';
import { SHORT_NEEDLE_THREAD, needleThread } from './needleThreadLength';
import { threadSelfContactRequested } from './threadSelfContact';
import { hangNeedle } from './looseNeedle';
import { looseSwageDrawPoints, pinSwageExit, swageSleeveGeometry } from './swageExit';
type ToolContact=NonNullable<Parameters<ThreadStrand['advance']>[3]>;
/** Tip marker (an indicator): small enough not to hide the needle's point (was 0.035 before 0.487). */
const TIP_MARKER_RADIUS=0.012;
/**
 * The thread's resting path after a reset: the original curl over the pad, then (for a thread longer than the old 3.8 units,
 * 0.495) a straight leg along the pad, so the strand starts at its natural spacing instead of squeezed onto a shorter
 * path (it then crept for seconds while relaxing).
 */
export function restingThreadPath(eye:THREE.Vector3,length:number):THREE.Vector3[]{
  const path=[eye,eye.clone().add(new THREE.Vector3(0.6,-0.1,0.2)),new THREE.Vector3(1.2,0.44,0.65),new THREE.Vector3(1.8,0.44,0.2),new THREE.Vector3(2.3,0.44,1),new THREE.Vector3(2.4,0.44,1.4),new THREE.Vector3(1.8,0.44,1.1)];
  let curl=0;for(let i=1;i<path.length;i++)curl+=path[i].distanceTo(path[i-1]);
  if(length>SHORT_NEEDLE_THREAD.length&&length>curl)path.push(path[path.length-1].clone().addScaledVector(new THREE.Vector3(-1,0,-0.3).normalize(),length-curl));
  return path;
}
/** Kinematic needle and an independent, length-constrained thread strand. */
export class SutureModel {
  readonly root = new THREE.Group();
  readonly points = Array.from({length:65},(_,i)=>{
    const a=i/64*NEEDLE_ARC;
    return new THREE.Vector3(Math.cos(a)*NEEDLE_RADIUS,0,Math.sin(a)*NEEDLE_RADIUS);
  });
  /** Needle thread: 5.7 units since 0.496, 3.8 with `?threadLength=short` (suture/needleThreadLength.ts). */
  readonly strand=Object.assign(new ThreadStrand(needleThread().length,needleThread().points),{smoothShallowBends:threadStiffRequested(),selfContact:threadSelfContactRequested()});
  readonly threadGuide=new TissueThreadGuide();
  private thread: StrandMesh;
  private material = new THREE.MeshStandardMaterial({color:0xe0e9ed,metalness:0.95,roughness:0.2});
  constructor() {
    this.strand.internalDamping=.3;
    // Tapered to a sharp point at the tip (scene/needleMesh.ts, 0.487), with a round cap on the swage end.
    const bodyRadius=0.018*Math.sqrt(NEEDLE_RADIUS/.3);
    this.root.add(new THREE.Mesh(taperedNeedleGeometry(this.points,bodyRadius,PRACTICE_SETUP.needle.tip==='cutting'?3:12),this.material));
    // Swage end (suture/swageExit.ts, 0.553): a slight thickening of the needle's end; the thread leaves its end face.
    const sleeve=new THREE.Mesh(swageSleeveGeometry(bodyRadius),this.material);sleeve.position.copy(this.points[0]);sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),this.points[1].clone().sub(this.points[0]).normalize());this.root.add(sleeve);
    this.thread=new StrandMesh(this.strand.count);
    this.root.add(this.thread);
    const tipMarker=new THREE.Mesh(new THREE.SphereGeometry(TIP_MARKER_RADIUS,12,8),new THREE.MeshBasicMaterial({color:0x70d5ee}));
    tipMarker.position.copy(this.points[this.points.length-1]); this.root.add(markIndicator(tipMarker));
    this.root.traverse(object=>{if(object instanceof THREE.Mesh) object.castShadow=true;});
    this.reset();
  }
  setThreadVisible(visible: boolean) {this.thread.visible=visible;}
  getPointAt(fraction: number) {
    const a=THREE.MathUtils.clamp(fraction,0,1)*NEEDLE_ARC;
    return new THREE.Vector3(Math.cos(a)*NEEDLE_RADIUS,0,Math.sin(a)*NEEDLE_RADIUS);
  }
  getTipPose() {
    this.root.updateWorldMatrix(true,false);
    const end=this.points.length-1;
    return {
      position:this.points[end].clone().applyMatrix4(this.root.matrixWorld),
      tangent:new THREE.Vector3(-Math.sin(NEEDLE_ARC),0,Math.cos(NEEDLE_ARC)).transformDirection(this.root.matrixWorld),
    };
  }
  advanceThread(dt:number,tipAngle:number|null,center:THREE.Vector3,surfaceAt=threadSurfaceAt,tissueContact?:StrandObstacle) {
    this.root.updateWorldMatrix(true,false);
    const eye=this.points[0].clone().applyMatrix4(this.root.matrixWorld);
    this.strand.tissueContact=tissueContact;
    const guidePins=this.threadGuide.anchors(this.strand,eye,tipAngle,center);pinSwageExit(guidePins,this.points,this.root.matrixWorld,this.strand.restLength);
    this.strand.advance(dt,guidePins,surfaceAt);
    this.thread.update(this.strand.points,this.root.matrixWorld);
  }
  /** Advances the thread with pins from FreeThreadGuide (Sandbox free passes) instead of the guided-pass guide. */
  advanceFreeThread(dt:number,guide:FreeThreadGuide,passes:readonly ThreadedPass[],surfaceAt=threadSurfaceAt,tissueContact?:StrandObstacle,held?:{grasp:ThreadGrasp;jaws:readonly JawState[]},loose?:{needle:boolean;toolContact?:ToolContact}) {
    this.root.updateWorldMatrix(true,false);
    const eye=this.points[0].clone().applyMatrix4(this.root.matrixWorld);
    this.strand.tissueContact=tissueContact;
    const pins=guide.anchors(this.strand,eye,passes,dt);
    // A loose needle (suture/looseNeedle.ts) hangs from the thread's end instead of pinning it.
    if(loose?.needle)pins.delete(0);else pinSwageExit(pins,this.points,this.root.matrixWorld,this.strand.restLength);
    // Thread held by an instrument (suture/ThreadGrasp.ts) follows the jaw; thread in the tissue stays put.
    if(held){held.grasp.update(held.jaws,this.strand.points,new Set(pins.keys()));for(const [i,p] of held.grasp.pins(held.jaws))if(!pins.has(i))pins.set(i,p);}
    this.strand.advance(dt,pins,surfaceAt,loose?.toolContact);
    if(loose?.needle){hangNeedle(this.root,this.points,this.strand,surfaceAt,dt);}
    this.thread.update(loose?.needle?looseSwageDrawPoints(this.strand.points,this.points,this.root.matrixWorld,this.strand.restLength):this.strand.points,this.root.matrixWorld);
  }
  /** Redraws the thread from the strand (after a replay sets it). */
  refreshThread(){this.root.updateWorldMatrix(true,false);this.thread.update(this.strand.points,this.root.matrixWorld);}
  reset() { this.root.position.set(-0.3,Math.max(.74,.44+NEEDLE_RADIUS),0);
    this.root.quaternion.setFromAxisAngle(new THREE.Vector3(-Math.cos(NEEDLE_ARC),0,-Math.sin(NEEDLE_ARC)),Math.PI/2);
    if(this.thread) {
      this.thread.visible=true;this.root.updateWorldMatrix(true,false);
      const eye=this.points[0].clone().applyMatrix4(this.root.matrixWorld);
      this.strand.reset(restingThreadPath(eye,this.strand.length));
      this.threadGuide.reset();this.thread.update(this.strand.points,this.root.matrixWorld);
    }
  }

  highlight(ready: boolean) { this.material.emissive.setHex(ready?0x278b65:0); }
}
