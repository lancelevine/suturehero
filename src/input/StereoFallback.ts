import {Quaternion,Vector3} from 'three';
export type FallbackPose={position:Vector3;quaternion:Quaternion;at:number};
export type MonoView=FallbackPose&{camera:0|1;axis:Vector3};
/** Single-marker rotation changes smaller than this are noise on small markers: hold rotation (radians). */
export const MONO_ROTATION_DEADBAND_RADIANS=4*Math.PI/180;
/** Single-camera sideways moves smaller than this (mm) are treated as noise at rest. */
export const MONO_STILL_MM=6;
/** Single-camera depth (marker-size) changes smaller than this (mm) are treated as noise at rest. */
export const MONO_STILL_DEPTH_MM=40;
/** Larger single-marker rotation changes are pose-ambiguity flips: hold rotation (radians). */
export const MONO_MAX_TURN_RADIANS=30*Math.PI/180;
/** Rotation from a single-camera view relative to its anchor. Small 12 mm
 * markers give 1–3° noise and occasional large flips per frame, so only a
 * clear, plausible turn moves the instrument; otherwise the anchor's (stereo) rotation holds. */
function monoRotation(view:MonoView,anchor:{view:MonoView;pose:FallbackPose}):Quaternion{
 const turn=view.quaternion.angleTo(anchor.view.quaternion);
 if(turn<MONO_ROTATION_DEADBAND_RADIANS||turn>MONO_MAX_TURN_RADIANS)return anchor.pose.quaternion.clone();
 return view.quaternion.clone().multiply(anchor.view.quaternion.clone().invert()).multiply(anchor.pose.quaternion).normalize();
}
/**
 * Whether motion seen by a camera since the last stereo sample is kept when stereo drops to that
 * camera (Lance, 2026-12-13: brief drops to one camera lagged). Discarding it left the instrument
 * behind its real position until stereo returned; it now catches up over ~0.1 s instead of jumping.
 * `?stereoFallback=classic` restores the old handoff.
 */
export function stereoHandoffKeepsMotion(search:string):boolean{
 return new URLSearchParams(search).get('stereoFallback')!=='classic';
}
/** A stereo pose older than this hands over to single-camera tracking. Normal stereo poses are
 * 29 ms old (median; 90 % ≤ 33 ms, 12/13 recording); 180 ms froze the instrument ~0.1 s before each
 * fallback. Classic mode keeps 180 ms. */
export const STEREO_MAX_AGE_MS=100;
const CLASSIC_STEREO_MAX_AGE_MS=180;
/** Time constant (s) for catching up motion seen during a stereo-to-single-camera handoff. */
export const HANDOFF_CATCH_UP_S=.06;
const DEFAULT_KEEP_HANDOFF_MOTION=stereoHandoffKeepsMotion(typeof location==='undefined'?'':location.search);
/** All poses share camera 1's metric frame; source changes never reset calibration. */
export class StereoFallback {
 constructor(private readonly keepStereoHandoffMotion=DEFAULT_KEEP_HANDOFF_MOTION){}
 private output:FallbackPose|undefined;
 private anchors=new Map<number,{view:MonoView;pose:FallbackPose}>();
 private source:number|'stereo'='stereo';
 private switchedAt=0;private lastAt=0;private lastStereo=-Infinity;
 private lastStereoSample=-Infinity;
 private handoffLateral=new Vector3();private catchUp=false;
 private leftStillHold=false;
 private depth=0;private recovery:Vector3|undefined;private recoveryRotation:Quaternion|undefined;
 update(stereo:FallbackPose|undefined,views:MonoView[],now:number){
  const fresh=views.filter(v=>now-v.at<180);
  const dt=Math.max(0,Math.min(.1,(now-this.lastAt)/1000));this.lastAt=now;
  const stereoMaxAgeMs=this.keepStereoHandoffMotion?STEREO_MAX_AGE_MS:CLASSIC_STEREO_MAX_AGE_MS;
  if(stereo&&now-stereo.at<stereoMaxAgeMs){
   // Between stereo samples hold the last stereo pose. Adding single-camera
   // changes (12 mm markers: noisy, sometimes flipped) made a still
   // instrument jump on nearly every frame (11/8 recordings, 0.101).
   if(this.output&&stereo.at===this.lastStereoSample)return {...this.clone(this.output),source:'stereo' as const};
   this.lastStereoSample=stereo.at;
   if(this.output&&this.source!=='stereo'){
    this.recovery=this.output.position.clone().sub(stereo.position);
    this.recoveryRotation=this.output.quaternion.clone().multiply(stereo.quaternion.clone().invert());
   }
   this.source='stereo';this.lastStereo=stereo.at;this.handoffLateral.set(0,0,0);this.leftStillHold=false;
   this.recovery?.multiplyScalar(Math.exp(-dt/.18));
   this.recoveryRotation?.slerp(new Quaternion(),1-Math.exp(-dt/.18));
   this.output={position:stereo.position.clone().add(this.recovery??new Vector3()),quaternion:(this.recoveryRotation?.clone()??new Quaternion()).multiply(stereo.quaternion),at:stereo.at};
   for(const view of fresh)this.anchors.set(view.camera,{view:this.cloneView(view),pose:this.clone(this.output)});
   return {...this.clone(this.output),source:'stereo' as const};
  }
  if(!this.output||!fresh.length)return null;
  const view=fresh.find(v=>v.camera===this.source)??fresh[0];
  let justSwitched=false;
  if(this.source!==view.camera){
   // Remove the lateral motion accumulated before this source took over, so
   // the handoff begins exactly at the pose already on screen. Keep the last
   // stereo-time anchor for rotation and approximate depth: replacing it
   // made the first fallback sample become a permanent depth/rotation bias.
   const anchor=this.anchors.get(view.camera);
   // From stereo to the same camera the anchor was set at the last stereo sample, so this offset is
   // real motion: it starts the handoff at the pose on screen, then eases away (catchUp below).
   this.catchUp=this.source==='stereo'&&this.keepStereoHandoffMotion;
   this.handoffLateral=anchor?view.position.clone().sub(anchor.view.position):new Vector3();
   this.handoffLateral.addScaledVector(view.axis,-this.handoffLateral.dot(view.axis));
   if(anchor){
    const handoffTurn=view.quaternion.angleTo(anchor.view.quaternion);
    if(handoffTurn>=MONO_ROTATION_DEADBAND_RADIANS&&handoffTurn<=MONO_MAX_TURN_RADIANS){
     anchor.view.quaternion.copy(view.quaternion);
     anchor.pose.quaternion.copy(this.output.quaternion);
    }
   }
   if(!anchor)this.anchors.set(view.camera,{view:this.cloneView(view),pose:this.clone(this.output)});
   // Camera-to-camera: this camera's anchor dates from the last stereo sample, possibly seconds
   // ago, so holding still would snap back there (12/13 recording, 0.463). Restart its position at
   // the pose on screen; rotation keeps the stereo-time anchor.
   else if(this.source!=='stereo'){anchor.view.position.copy(view.position);anchor.pose.position.copy(this.output.position);this.handoffLateral.set(0,0,0);}
   this.source=view.camera;this.switchedAt=now;this.depth=0;this.recovery=undefined;this.recoveryRotation=undefined;justSwitched=true;
  }
  if(this.catchUp&&!justSwitched)this.handoffLateral.multiplyScalar(Math.exp(-dt/HANDOFF_CATCH_UP_S));
  const anchor=this.anchors.get(view.camera)!;
  const delta=view.position.clone().sub(anchor.view.position).sub(this.handoffLateral),along=view.position.clone().sub(anchor.view.position).dot(view.axis);
  // Within single-marker noise of the last stereo pose: hold it exactly
  // position (no sideways jitter, no drift toward marker-size depth).
  const sideways=delta.clone().addScaledVector(view.axis,-along).length();
  // Once the instrument has clearly moved, stop holding until stereo returns: toggling between
  // the held pose and the moved one flickered ±0.3 units per frame (12/13 recording, 0.465).
  const withinStill=sideways<=MONO_STILL_MM&&Math.abs(along)<MONO_STILL_DEPTH_MM;
  if(!withinStill&&this.keepStereoHandoffMotion)this.leftStillHold=true;
  if(withinStill&&!this.leftStillHold){
   this.output={position:anchor.pose.position.clone(),quaternion:justSwitched?anchor.pose.quaternion.clone():monoRotation(view,anchor),at:view.at};
   return {...this.clone(this.output),source:view.camera===0?'camera1' as const:'camera2' as const};
  }
  // Hold the last stereo distance briefly; then ease in marker-size depth.
  const approximate=now-Math.max(this.lastStereo,this.switchedAt)>350;
  this.depth+=( (approximate?along:0)-this.depth)*(1-Math.exp(-dt/.3));
  delta.addScaledVector(view.axis,this.depth-along);
  this.output={position:anchor.pose.position.clone().add(delta),quaternion:justSwitched?anchor.pose.quaternion.clone():monoRotation(view,anchor),at:view.at};
  return {...this.clone(this.output),source:view.camera===0?'camera1' as const:'camera2' as const};
 }
 private clone(p:FallbackPose):FallbackPose{return {position:p.position.clone(),quaternion:p.quaternion.clone(),at:p.at};}
 private cloneView(v:MonoView):MonoView{return {...this.clone(v),camera:v.camera,axis:v.axis.clone()};}
}
