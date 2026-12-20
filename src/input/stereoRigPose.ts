import {Matrix4,Quaternion,Vector3} from 'three';
import {dropMarkersOutsideRing} from './ringMarkerCluster';
import {undistort,type StereoCalibration} from './stereoGeometry';
import {bodyPoseFromMarker,linearSolve,localCorners,trackerGeometry,type TrackerType} from './prismPose';
import {estimateMarkerPose} from './markerPose';
import type {MarkerObservation} from './arucoTracking';
type Pose={quaternion:Quaternion;translation:Vector3};
type Size={width:number;height:number};
type Point={local:Vector3;x:number;y:number;fx:number;fy:number;camera:0|1;id:number};
export type StereoRigPose=Pose&{errorPx:number;faces:number;corners:number;firstIds:number[];secondIds:number[]};
/** Filled with the reason when solveStereoRigPose returns null. */
/** `strayMarkers`: ids left out because they sat away from the rest of their ring (ringMarkerCluster.ts), per camera. */
export type StereoRigDiagnostics={reason?:string;strayMarkers?:number[]};
const RMS_LIMIT_PX=3,CORNER_LIMIT_PX=6;
/**
 * Once tracking, a fit up to these limits is kept if it stays close to the
 * previous pose: small 12 mm markers make occasional 3–5 px fits normal, and
 * dropping to the single-camera fallback for them caused visible jumps.
 * Starting (no previous pose) still needs the strict limits.
 */
const TRACKING_RMS_LIMIT_PX=5,TRACKING_CORNER_LIMIT_PX=10;
/** A face is dropped as an outlier when its own fit error exceeds the RMS limit by this much (3.5 px when starting). */
const FACE_OUTLIER_MARGIN_PX=.5;
/** A marker is left out of the joint fit only if it misses the fit made without it by at least this much (RMS px). */
const OUTLIER_MARKER_MIN_PX=12;
/**
 * Build 0.528: while tracking, a fit without one marker may also pass the looser tracking limits (and the move/turn
 * gate), and the left-out marker then only has to miss that fit by OUTLIER_MARKER_MIN_PX_TRACKING. Offline (decode +
 * flow + stereo re-run of the 12/19 1:13 PM recording, fits of 1172): needle driver 871 → 887, forceps 910 → 952;
 * 12:53 PM replay driver 607 → 613; no added pose flips. Approximate. `?stereoLeaveOut=strict` keeps the old rule.
 */
const OUTLIER_MARKER_MIN_PX_TRACKING=8;
export function looseLeaveOutRequested(search=typeof location==='undefined'?'':location.search){return new URLSearchParams(search).get('stereoLeaveOut')!=='strict';}
const LOOSE_LEAVE_OUT=looseLeaveOutRequested();
const TRACKING_MAX_TURN_RADIANS=10*Math.PI/180,TRACKING_MAX_MOVE_MM=15;
/**
 * The looser tracking fit's move and turn allowances also grow with the time since the previous
 * pose (build 0.504): a fixed 15 mm rejected fast moves, and those drops to single-camera depth
 * were Lance's stereo cut-outs (12/19 10:13 recording, a third of the drops). Fast hand speeds:
 * approximate. `?stereoMoveGate=fixed` keeps the fixed allowances.
 */
export const TRACKING_MAX_SPEED_MM_PER_S=400,TRACKING_MAX_TURN_RADIANS_PER_S=180*Math.PI/180;
/** Elapsed time counted at most this long when growing the allowances (ms). */
export const TRACKING_MAX_ELAPSED_MS=150;
export function stereoMoveGateGrows(search=typeof location==='undefined'?'':location.search){return new URLSearchParams(search).get('stereoMoveGate')!=='fixed';}
const MOVE_GATE_GROWS=stereoMoveGateGrows();
/** Move (mm) and turn (radians) a looser tracking fit may make from a previous pose `elapsedMs` old. */
export function trackingAllowance(elapsedMs:number|undefined,grows=MOVE_GATE_GROWS){
 const seconds=grows&&elapsedMs!==undefined&&Number.isFinite(elapsedMs)?Math.min(Math.max(elapsedMs,0),TRACKING_MAX_ELAPSED_MS)/1000:0;
 return {moveMm:TRACKING_MAX_MOVE_MM+TRACKING_MAX_SPEED_MM_PER_S*seconds,turnRadians:TRACKING_MAX_TURN_RADIANS+TRACKING_MAX_TURN_RADIANS_PER_S*seconds};
}
type Limits={rms:number;corner:number};
const STRICT:Limits={rms:RMS_LIMIT_PX,corner:CORNER_LIMIT_PX};
/** A single-marker fallback fit may turn at most this far from the previous pose per update. */
const FALLBACK_MAX_TURN_RADIANS=25*Math.PI/180;
/** Joint calibrated reprojection fit. Different cameras need not see the same
 * face: localCorners supplies the known rigid relationship between every ID. */
export function fitStereoRigPose(cal:StereoCalibration,first:MarkerObservation[],second:MarkerObservation[],size1:Size,size2:Size,firstId:number,type:TrackerType,previous?:Pose,diagnostics?:StereoRigDiagnostics,limits:Limits=STRICT,singleCamera?:0|1):StereoRigPose|null{
 const reject=(reason:string)=>{if(diagnostics)diagnostics.reason=reason;return null;};
 if(diagnostics)delete diagnostics.reason;
 if(![size1.width,size1.height,size2.width,size2.height].every(v=>Number.isFinite(v)&&v>0))return reject('camera image size unknown');
 const R=cal.stereo.rotation,T=cal.stereo.translationMm;
 const extrinsic=new Quaternion().setFromRotationMatrix(new Matrix4().set(...[...R[0],0,...R[1],0,...R[2],0,0,0,0,1] as [number,number,number,number,number,number,number,number,number,number,number,number,number,number,number,number]));
 const inverse=extrinsic.clone().invert(),translation2=new Vector3(...T as [number,number,number]);
 const points:Point[]=[],seeds:Pose[]=[];
 if(previous)seeds.push({quaternion:previous.quaternion.clone(),translation:previous.translation.clone()});
 for(const [camera,markers,size] of [[0,first,size1],[1,second,size2]] as const){
  const intrinsic=camera?cal.camera2:cal.camera1,k=intrinsic.cameraMatrix,source=intrinsic.imageSize??cal.imageSize;
  const fx=k[0][0]*size.width/source.width,fy=k[1][1]*size.height/source.height,seen=new Set<number>();
  for(const marker of markers){
   const face=marker.id-firstId;
   if(seen.has(marker.id)||face<0||face>=trackerGeometry(type).faceCount||marker.corners.length!==4||marker.corners.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))continue;
   const area=Math.abs(marker.corners.reduce((s,p,i)=>{const n=marker.corners[(i+1)%4];return s+p.x*n.y-n.x*p.y;},0))/2;
   if(area<16)continue;seen.add(marker.id);
   const normalized=marker.corners.map(p=>undistort(p,k,intrinsic.distortionCoefficients,source,size));
   const local=localCorners(face,type);
   normalized.forEach((p,i)=>points.push({local:local[i],x:p[0],y:p[1],fx,fy,camera,id:marker.id}));
   const mono=estimateMarkerPose({id:marker.id,corners:normalized.map(p=>({x:1000+p[0]*1000,y:1000+p[1]*1000}))},2000,2000,trackerGeometry(type).markerSizeMm,1000);
   if(!mono)continue;
   const pose=bodyPoseFromMarker(mono,face,type);
   if(camera){pose.translation.sub(translation2).applyQuaternion(inverse);pose.quaternion.premultiply(inverse);}
   if(!seeds.some(s=>s.quaternion.angleTo(pose.quaternion)<.08&&s.translation.distanceTo(pose.translation)<8))seeds.push(pose);
  }
 }
 const usedCameras=singleCamera===undefined?[0,1] as const:[singleCamera];
 for(const camera of usedCameras){
  if(points.some(p=>p.camera===camera))continue;
  const ids=(camera?second:first).map(m=>m.id).filter(id=>id-firstId>=0&&id-firstId<trackerGeometry(type).faceCount);
  return reject(ids.length?`camera ${camera+1} markers ${ids.join(',')} too small or malformed`:`camera ${camera+1} sees no marker of this instrument`);
 }
 if(!seeds.length)return reject('no starting pose from any single marker');
 function evaluate(pose:Pose,list:Point[],jacobian=false){
  const e=new Matrix4().makeRotationFromQuaternion(pose.quaternion).elements;
  const A=Array.from({length:6},()=>Array(6).fill(0)),b=Array(6).fill(0),errors:number[]=[];
  let cost=0;
  for(const p of list){
   const l=p.local,vx=e[0]*l.x+e[4]*l.y+e[8]*l.z,vy=e[1]*l.x+e[5]*l.y+e[9]*l.z,vz=e[2]*l.x+e[6]*l.y+e[10]*l.z;
   const wx=vx+pose.translation.x,wy=vy+pose.translation.y,wz=vz+pose.translation.z;
   const x=p.camera?R[0][0]*wx+R[0][1]*wy+R[0][2]*wz+T[0]:wx;
   const y=p.camera?R[1][0]*wx+R[1][1]*wy+R[1][2]*wz+T[1]:wy;
   const z=p.camera?R[2][0]*wx+R[2][1]*wy+R[2][2]*wz+T[2]:wz;
   if(z<30||z>3000||![x,y,z].every(Number.isFinite))return null;
   const residual=[p.fx*(x/z-p.x),p.fy*(y/z-p.y)],error=Math.hypot(...residual),weight=Math.min(1,2.5/Math.max(.001,error));
   errors.push(error);cost+=error<=2.5?error*error:5*error-6.25;
   if(!jacobian)continue;
   for(let row=0;row<2;row++){
    const g=row===0?[p.fx/z,0,-p.fx*x/(z*z)]:[0,p.fy/z,-p.fy*y/(z*z)];
    const world=p.camera?[0,1,2].map(i=>g[0]*R[0][i]+g[1]*R[1][i]+g[2]*R[2][i]):g;
    const [gx,gy,gz]=world,J=[-gy*vz+gz*vy,gx*vz-gz*vx,-gx*vy+gy*vx,gx,gy,gz];
    for(let i=0;i<6;i++){b[i]-=weight*J[i]*residual[row];for(let j=0;j<6;j++)A[i][j]+=weight*J[i]*J[j];}
   }
  }
  return {A,b,cost,errors};
 }
 function optimize(seed:Pose,list:Point[]){
  let pose={quaternion:seed.quaternion.clone(),translation:seed.translation.clone()},lambda=.001;
  for(let iteration=0;iteration<14;iteration++){
   const value=evaluate(pose,list,true);if(!value)return null;
   for(let i=0;i<6;i++)value.A[i][i]+=lambda*(value.A[i][i]+1e-6);
   const delta=linearSolve(value.A,value.b);if(!delta||!delta.every(Number.isFinite))return null;
   const axis=new Vector3(delta[0],delta[1],delta[2]),angle=axis.length(),shift=new Vector3(delta[3],delta[4],delta[5]);
   if(angle<1e-6&&shift.length()<1e-4)break;
   const scale=Math.min(1,.6/Math.max(angle,1e-9),250/Math.max(shift.length(),1e-9));
   const next={quaternion:pose.quaternion.clone(),translation:pose.translation.clone().addScaledVector(shift,scale)};
   if(angle>1e-12)next.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis.multiplyScalar(1/angle),angle*scale)).normalize();
   const candidate=evaluate(next,list);
   if(candidate&&candidate.cost<value.cost){pose=next;lambda=Math.max(1e-7,lambda*.3);if(angle<1e-6&&shift.length()<1e-4)break;}
   else lambda=Math.min(1e6,lambda*10);
  }
  const value=evaluate(pose,list);return value?{pose,...value}:null;
 }
 let best:NonNullable<ReturnType<typeof optimize>>|null=null;
 for(const seed of seeds.slice(0,7)){
  const fit=optimize(seed,points);if(fit&&(!best||fit.cost<best.cost))best=fit;
 }
 if(!best)return reject('fit failed (pose went behind a camera)');
 // A bad extra face may be dropped only if another face in that same camera
 // still constrains the body. Never relabel a one-camera fit as stereo.
 const groups=new Map<string,{sum:number;count:number}>();
 points.forEach((p,i)=>{const key=`${p.camera}:${p.id}`,g=groups.get(key)??{sum:0,count:0};g.sum+=best!.errors[i]**2;g.count++;groups.set(key,g);});
 let selected=points;
 const good=new Set([...groups].filter(([,g])=>Math.sqrt(g.sum/g.count)<limits.rms+FACE_OUTLIER_MARGIN_PX).map(([key])=>key));
 const filtered=points.filter(p=>good.has(`${p.camera}:${p.id}`));
 if(filtered.length<points.length&&usedCameras.every(camera=>filtered.some(p=>p.camera===camera))){
  const fit=optimize(best.pose,filtered);if(fit){best=fit;selected=filtered;}
 }
 const rms=Math.sqrt(best.errors.reduce((s,e)=>s+e*e,0)/selected.length);
 // Per-face fit error, e.g. "cam1 0:0.8 6:5.1 · cam2 0:1.0 5:0.9", to show which marker disagrees.
 const faceErrors=()=>[0,1].map(camera=>{
  const byId=new Map<number,number[]>();
  selected.forEach((p,i)=>{if(p.camera===camera)byId.set(p.id,[...(byId.get(p.id)??[]),best!.errors[i]]);});
  return `cam${camera+1} `+[...byId].map(([id,e])=>`${id}:${Math.sqrt(e.reduce((s,x)=>s+x*x,0)/e.length).toFixed(1)}`).join(' ');
 }).join(' · ');
 const worst=Math.max(...best.errors);
 if(rms>limits.rms||worst>limits.corner)return reject(`fit error ${rms.toFixed(1)} px (limit ${limits.rms}), worst corner ${worst.toFixed(1)} px (limit ${limits.corner}) · per marker px: ${faceErrors()}`);
 for(const camera of usedCameras){
  const values=selected.flatMap((p,i)=>p.camera===camera?[best!.errors[i]]:[]);
  if(values.length<4)return reject(`camera ${camera+1} has fewer than 4 consistent corners`);
  const cameraRms=Math.sqrt(values.reduce((s,e)=>s+e*e,0)/values.length);
  if(cameraRms>limits.rms)return reject(`camera ${camera+1} fit error ${cameraRms.toFixed(1)} px (limit ${limits.rms}) · per marker px: ${faceErrors()}`);
 }
 const firstIds=[...new Set(selected.filter(p=>p.camera===0).map(p=>p.id))],secondIds=[...new Set(selected.filter(p=>p.camera===1).map(p=>p.id))];
 return {...best.pose,errorPx:rms,faces:new Set([...firstIds,...secondIds]).size,corners:selected.length,firstIds,secondIds};
}

/** If bad extra faces corrupt the joint optimum, retry independent shared-square
 * constraints. Every accepted candidate still satisfies both cameras and the
 * unchanged reprojection limits; different-face fits keep the normal path. */
export function solveStereoRigPose(cal:StereoCalibration,first:MarkerObservation[],second:MarkerObservation[],size1:Size,size2:Size,firstId:number,type:TrackerType,previous?:Pose,diagnostics?:StereoRigDiagnostics,previousAgeMs?:number):StereoRigPose|null {
 const own=(marker:MarkerObservation)=>marker.id>=firstId&&marker.id<firstId+trackerGeometry(type).faceCount;
 const ownFirst=first.filter(own),ownSecond=second.filter(own);
 first=dropMarkersOutsideRing(ownFirst);second=dropMarkersOutsideRing(ownSecond);
 const stray=[...ownFirst.filter(m=>!first.includes(m)),...ownSecond.filter(m=>!second.includes(m))].map(m=>m.id);
 if(diagnostics&&stray.length)diagnostics.strayMarkers=stray;
 const joint=fitStereoRigPose(cal,first,second,size1,size2,firstId,type,previous,diagnostics);
 if(joint)return joint;
 // While tracking: accept a somewhat looser fit that stays near the previous pose.
 if(previous){
  const looser=fitStereoRigPose(cal,first,second,size1,size2,firstId,type,previous,undefined,{rms:TRACKING_RMS_LIMIT_PX,corner:TRACKING_CORNER_LIMIT_PX});
  const allowance=trackingAllowance(previousAgeMs);
  if(looser&&looser.quaternion.angleTo(previous.quaternion)<=allowance.turnRadians&&looser.translation.distanceTo(previous.translation)<=allowance.moveMm){
   if(diagnostics)delete diagnostics.reason;
   return looser;
  }
 }
 const valid=(marker:MarkerObservation)=>marker.id>=firstId&&marker.id<firstId+trackerGeometry(type).faceCount;
 const a=first.filter(valid),b=second.filter(valid);
 const withoutOne=leaveOneMarkerOut(a,b,marker=>{
  const keptFirst=a.filter(m=>m!==marker),keptSecond=b.filter(m=>m!==marker);
  let fit=fitStereoRigPose(cal,keptFirst,keptSecond,size1,size2,firstId,type,previous),margin=OUTLIER_MARKER_MIN_PX;
  if(!fit&&previous&&LOOSE_LEAVE_OUT){
   const looser=fitStereoRigPose(cal,keptFirst,keptSecond,size1,size2,firstId,type,previous,undefined,{rms:TRACKING_RMS_LIMIT_PX,corner:TRACKING_CORNER_LIMIT_PX});
   const allowance=trackingAllowance(previousAgeMs);
   if(looser&&looser.quaternion.angleTo(previous.quaternion)<=allowance.turnRadians&&looser.translation.distanceTo(previous.translation)<=allowance.moveMm)fit=looser;
  }
  if(fit&&previous&&LOOSE_LEAVE_OUT)margin=OUTLIER_MARKER_MIN_PX_TRACKING;
  if(!fit)return null;
  const camera=first.includes(marker)?0:1;
  const leftOutError=markerReprojectionPx(cal,marker,camera,camera?size2:size1,firstId,type,fit);
  return leftOutError>=margin?fit:null;
 });
 if(withoutOne){
  if(diagnostics)delete diagnostics.reason;
  return withoutOne;
 }
 if(a.length<=1&&b.length<=1)return null;
 const candidates:StereoRigPose[]=[];
 const seen=new Set<number>();
 for(const marker of a){
  if(seen.has(marker.id))continue;
  seen.add(marker.id);
  const other=b.find(candidate=>candidate.id===marker.id);
  if(!other)continue;
  const candidate=fitStereoRigPose(cal,[marker],[other],size1,size2,firstId,type,previous);
  if(candidate)candidates.push(candidate);
 }
 // Single-marker fits from different faces can disagree by tens of degrees
 // (e.g. a steeply viewed angled marker). Choosing the lowest error per frame
 // made the pose flip between them, so prefer continuity with the previous
 // pose and refuse a large jump; without a previous pose, take the lowest error.
 const best=chooseFallbackPose(candidates,previous);
 if(best&&diagnostics)delete diagnostics.reason;
 else if(candidates.length&&diagnostics)diagnostics.reason=`single-marker fits turn more than ${Math.round(FALLBACK_MAX_TURN_RADIANS*180/Math.PI)}° from the previous pose`;
 return best;
}

/** Pick among single-marker fits: nearest the previous pose (refusing a turn
 * beyond FALLBACK_MAX_TURN_RADIANS), or the lowest error without a previous pose. */
export function chooseFallbackPose<T extends {quaternion:Quaternion;errorPx:number}>(candidates:T[],previous?:{quaternion:Quaternion}):T|null{
 if(!previous)return [...candidates].sort((x,y)=>x.errorPx-y.errorPx)[0]??null;
 const turn=(pose:T)=>pose.quaternion.angleTo(previous.quaternion);
 return candidates.filter(pose=>turn(pose)<=FALLBACK_MAX_TURN_RADIANS).sort((x,y)=>turn(x)-turn(y))[0]??null;
}

/**
 * One badly decoded marker (e.g. a steeply viewed face, 28–55 px off in the 12/13 recording)
 * can pull the joint fit so far that every face looks wrong, so the per-face outlier filter
 * keeps nothing and stereo drops to one camera. Refit leaving out each marker in turn (each
 * camera keeps at least one) and return the lowest-error fit that passes the normal limits.
 */
export function leaveOneMarkerOut<T extends {errorPx:number}>(first:MarkerObservation[],second:MarkerObservation[],fit:(left:MarkerObservation)=>T|null):T|null{
 if(first.length+second.length<3)return null;
 let best:T|null=null;
 for(const marker of [...first,...second]){
  const leavesFirstEmpty=first.length===1&&first[0]===marker,leavesSecondEmpty=second.length===1&&second[0]===marker;
  if(leavesFirstEmpty||leavesSecondEmpty)continue;
  const candidate=fit(marker);
  if(candidate&&(!best||candidate.errorPx<best.errorPx))best=candidate;
 }
 return best;
}

/** RMS reprojection error (px) of one marker's corners at a body pose (camera 1 frame, mm). */
export function markerReprojectionPx(cal:StereoCalibration,marker:MarkerObservation,camera:0|1,size:Size,firstId:number,type:TrackerType,pose:Pose):number{
 const intrinsic=camera?cal.camera2:cal.camera1,k=intrinsic.cameraMatrix,source=intrinsic.imageSize??cal.imageSize;
 const fx=k[0][0]*size.width/source.width,fy=k[1][1]*size.height/source.height;
 const R=cal.stereo.rotation,T=cal.stereo.translationMm,local=localCorners(marker.id-firstId,type);
 let sum=0;
 marker.corners.forEach((corner,i)=>{
  const [nx,ny]=undistort(corner,k,intrinsic.distortionCoefficients,source,size);
  const w=local[i].clone().applyQuaternion(pose.quaternion).add(pose.translation);
  const p=camera?new Vector3(R[0][0]*w.x+R[0][1]*w.y+R[0][2]*w.z+T[0],R[1][0]*w.x+R[1][1]*w.y+R[1][2]*w.z+T[1],R[2][0]*w.x+R[2][1]*w.y+R[2][2]*w.z+T[2]):w;
  sum+=(fx*(p.x/p.z-nx))**2+(fy*(p.y/p.z-ny))**2;
 });
 return Math.sqrt(sum/marker.corners.length);
}

/**
 * One camera's pose of the whole tracker from every marker it sees, fitted jointly with the ring's
 * known geometry (camera 1 frame). Single-marker fits on 12 mm markers are 4–23 px off and flip
 * between faces (12/13 6:30 PM recording); a joint fit over two or more faces is steadier. Needs at
 * least two markers; returns null otherwise or when the fit exceeds the normal stereo limits.
 */
export function fitSingleCameraRigPose(cal:StereoCalibration,camera:0|1,markers:MarkerObservation[],size:Size,firstId:number,type:TrackerType):StereoRigPose|null{
 const own=markers.filter(marker=>marker.id>=firstId&&marker.id<firstId+trackerGeometry(type).faceCount);
 if(new Set(own.map(marker=>marker.id)).size<2)return null;
 const fit=(markers:MarkerObservation[])=>fitStereoRigPose(cal,camera===0?markers:[],camera===1?markers:[],size,size,firstId,type,undefined,undefined,STRICT,camera);
 const all=fit(own);
 if(all)return all;
 // A stray marker with one of this ring's IDs (Lance's microwave read as marker 17) spoils the whole fit
 // (2026-12-20: forceps fallback on camera 0 fitted 8 % of frames, stray face 100 px off). Leave out each
 // face in turn and keep the best fit that passes, if at least two faces remain.
 const faceIds=[...new Set(own.map(marker=>marker.id))];
 if(faceIds.length<3)return null;
 let best:StereoRigPose|null=null;
 for(const left of faceIds){
  const candidate=fit(own.filter(marker=>marker.id!==left));
  if(candidate&&(!best||candidate.errorPx<best.errorPx))best=candidate;
 }
 return best;
}
