// Single-camera instrument poses from camera 1's markers: face choice, rest latch,
// tracker distance and filtered depth, camera-plane position and rotation tracking.
// Moved out of src/tracking.ts (2026-12-12) unchanged. Depth is approximate: it uses
// the assumed field of view (see `defaultIntrinsics`) until the camera is calibrated.
import * as THREE from 'three';
import type {MarkerObservation} from './arucoTracking';
import type {DepthRange} from './depthRangeControls';
import {instrumentCalibration} from './InstrumentCalibration';
import {estimateMarkerPose} from './markerPose';
import {MarkerRestLatch} from './MarkerRestLatch';
import {MonocularDepthFilter} from './MonocularDepthFilter';
import {cameraPlaneXY,desiredDepthZ,filteredDepthZ,LOCKED_DEPTH_Z} from './monocularDepthMapping';
import {trackerGeometry,type TrackerType} from './prismPose';
import type {RotationContext,RotationTracker} from './RotationTracker';
import {chooseFace,faceCandidates} from './rotationTracking';
import {multiFaceDepth,monoDepthMode,MULTI_FACE_DECODE_MS} from './multiFaceDistance';
import type {PrismPose} from './prismPose';
import {type DistanceTracks,markerSidePx,measureTrackerDistance} from './trackerDistance';
import type {Camera1MarkerState} from './camera1Frames';
import {getOrCreate} from '../util/getOrCreate';
import {setText} from '../ui/setText';

/** A still instrument keeps its held pose only if it was seen within this long (ms). */
const REST_HOLD_MAX_GAP_MS=700;
/**
 * Field-of-view setting for the single-camera focal length. Note the formula halves it twice, so the
 * effective horizontal field of view is 35°, not 70° (known issue in the handoff log; must match
 * `defaultIntrinsics` in bodyGeometry.ts, do not change without re-checking depth calibration).
 */
const ASSUMED_FOV_SETTING_DEG=70;

export type InstrumentName='needleDriver'|'forceps'|'scissors';
export type LiveTarget={position:THREE.Vector3;quaternion:THREE.Quaternion;lastSeen:number;id:number;pose:NonNullable<ReturnType<typeof estimateMarkerPose>>};
export type FilterMeasurement={rawZ:number;filteredZ:number;angle:number;locked:boolean;source:string;valid:boolean};

export type MonoLiveTargetDeps={
 overlay:HTMLCanvasElement;
 cam1:Camera1MarkerState;
 markerGroups:()=>Record<InstrumentName,readonly number[]>;
 liveMarkers:()=>MarkerObservation[];
 trackerType:()=>TrackerType;
 liveTargets:Map<InstrumentName,LiveTarget>;
 stationaryStates:Map<InstrumentName,MarkerRestLatch>;
 depthBinding:()=>string;
 distanceTracks:DistanceTracks<InstrumentName>;
 trackingMode:HTMLSelectElement;
 markerSides:Map<string,number>;
 depthRangeState:DepthRange;
 workingDepthInput:HTMLInputElement;
 depthStates:Map<InstrumentName,number>;
 depthSensitivity:HTMLInputElement;
 monoDepthFilters:Map<InstrumentName,MonocularDepthFilter>;
 stableDepth:HTMLInputElement;
 filterMeasurements:Map<InstrumentName,FilterMeasurement>;
 rotationContextFor:(name:InstrumentName,ids:readonly number[])=>RotationContext;
 rotationTracker:RotationTracker<InstrumentName>;
 rotationStageStatus:Map<InstrumentName,string>;
 rotationSolverStatus:HTMLElement;
};

export function createMonoLiveTargets(deps:MonoLiveTargetDeps){
const multiFaceRequested=monoDepthMode(location.search)==='faces';
const multiFacePoses=new Map<InstrumentName,PrismPose>();
function updateLiveTargets(){
 const {overlay,cam1,markerGroups,liveMarkers,trackerType:currentTrackerType,liveTargets,stationaryStates,depthBinding,distanceTracks,trackingMode,markerSides,depthRangeState,workingDepthInput,depthStates,depthSensitivity,monoDepthFilters,stableDepth,filterMeasurements,rotationContextFor,rotationTracker,rotationStageStatus,rotationSolverStatus}=deps;
 const trackerType=currentTrackerType();
 if(!overlay.width||!overlay.height)return;
 const now=cam1.observationsAt||performance.now();
 for(const name of ['needleDriver','forceps','scissors'] as const){
  const ids:readonly number[]=markerGroups()[name];
  const candidates=faceCandidates(liveMarkers(),ids,marker=>estimateMarkerPose(marker,overlay.width,overlay.height,trackerGeometry(trackerType).markerSizeMm));
  const previous=liveTargets.get(name);
  // PR #67 face selection: prefer a stable, well-fitting face instead of
  // switching IDs based on marker area on every frame.
  const chosen=chooseFace(candidates,previous?.id);
  if(!chosen)continue;
  const rest=getOrCreate(stationaryStates,name,()=>new MarkerRestLatch());
  const stationary=rest.observe(candidates.map(c=>c.marker),now);

  // Pose reprojection error gates rotation confidence, not marker-center translation.
  // Optical flow can track a valid 2D square even when the planar 3D fit is poor.
  const {pose}=chosen;
  // Translation comes directly from the displayed marker quadrilateral, not PnP pose.
  // The size-derived distance is approximate until camera intrinsics are calibrated.
  const markerCenter={x:chosen.marker.corners.reduce((sum,p)=>sum+p.x,0)/4,y:chosen.marker.corners.reduce((sum,p)=>sum+p.y,0)/4};
  const focalPx=overlay.width/(2*Math.tan(ASSUMED_FOV_SETTING_DEG*Math.PI/360/2));
  const binding=depthBinding();
  // Tracker-centre distance (3D pose or marker size) and, with one camera, tilt-corrected size depth.
  // All visible faces fitted together (multiFaceDistance.ts); ?monoDepth=face keeps the single-face distance.
  // Only faces decoded recently: optical flow can keep a hidden face 'live' on unrelated texture.
  const multiFace=multiFaceRequested&&trackingMode.value==='mono'?multiFaceDepth(rotationContextFor(name,ids).recentlyDecoded(ids,MULTI_FACE_DECODE_MS),ids,trackerType,overlay.width,overlay.height,multiFacePoses.get(name)):null;
  if(multiFace)multiFacePoses.set(name,multiFace.pose);else multiFacePoses.delete(name);
  const distance=measureTrackerDistance(distanceTracks.get(name),{multiFace,chosen,candidates,faceIndex:id=>ids.indexOf(id),trackerType,width:overlay.width,height:overlay.height,focalPx,now,stationary,singleCamera:trackingMode.value==='mono',binding,instrument:name});
  if(!distance)continue;
  const {measuredDistance,depthDistance,source:depthSource,valid:depthInputValid}=distance;
  markerSides.set(name,markerSidePx(chosen.marker.corners));
  const {near,span:range}=depthRangeState.range(binding,Number(workingDepthInput.value));

  const previousZ=depthStates.get(name);
  const lockedDepth=trackingMode.value==='mono'&&instrumentCalibration.profile(name).depthLock;
  const baseline=LOCKED_DEPTH_Z[name];
  const fraction=depthRangeState.size.fraction(depthDistance/(focalPx/overlay.width),binding);
  const desiredZ=desiredDepthZ(depthDistance,near,range,Number(depthSensitivity.value),fraction);
  const filter=getOrCreate(monoDepthFilters,name,()=>new MonocularDepthFilter());
  const z=filteredDepthZ(filter,trackingMode.value==='mono'&&(stableDepth.checked||lockedDepth),previousZ,desiredZ,now,lockedDepth,baseline,depthInputValid);
  depthStates.set(name,z);filterMeasurements.set(name,{rawZ:depthDistance,filteredZ:z,angle:filterMeasurements.get(name)?.angle??0,locked:lockedDepth,source:depthSource,valid:depthInputValid});
  // Perspective-correct camera-space X/Y, scaled against the same depth reference.
  const {x,y}=cameraPlaneXY(markerCenter,overlay.width,overlay.height,measuredDistance,focalPx,near,range);
  // Match simulator world axes: camera horizontal -> scene X, camera vertical
  // -> scene Y, and camera depth -> scene Z. Do not swap horizontal and depth:
  // doing so makes a left/right physical movement appear forward/back.
  const position=new THREE.Vector3(x,y,z);
  const rotationContext=rotationContextFor(name,ids);
  if(stationary&&previous&&now-previous.lastSeen<REST_HOLD_MAX_GAP_MS&&rotationTracker.has(name)){
   // Holding still is exactly when overlap alignment should accumulate.
   // The rest latch must not skip those calibration observations.
   const alignedStatus=rotationTracker.holdStill(name,now,rotationContext);
   // Let a real depth move finish filtering after the instrument stops. The
   // held raw distance above prevents face-count changes from creating new depth.
   position.x=previous.position.x;position.y=previous.position.y;
   liveTargets.set(name,{...previous,position,lastSeen:now,id:chosen.pose.id,pose:chosen.pose});
   rotationStageStatus.set(name,'stationary image geometry · pose held');
   setText(rotationSolverStatus,name+' · stationary image geometry · pose held'+alignedStatus);
   continue;
  }
  // Independent rigid-body rotation: never gate or alter the working translation (src/input/RotationTracker.ts).
  const quaternion=rotationTracker.update(name,now,previous?.quaternion,rotationContext);
  liveTargets.set(name,{position,quaternion,lastSeen:now,id:pose.id,pose});
 }
}

 return updateLiveTargets;
}
