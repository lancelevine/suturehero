// Per-frame stereo pose sources for each instrument: the joint two-camera rig fit
// (solveStereoRigPose) and each camera's own pose (stereoMonoViews), both cached per frame.
// Moved out of src/tracking.ts (2026-12-12) without behaviour changes.
import type {MarkerObservation} from './arucoTracking';
import type {TrackerType} from './prismPose';
import type {StereoCalibration} from './stereoGeometry';
import type {MonoView} from './StereoFallback';
import {MONO_VIEW_MAX_AGE_MS,stereoMonoViews} from './stereoMonoViews';
import {StereoPoseMemory} from './stereoPoseMemory';
import {solveStereoRigPose,type StereoRigDiagnostics,type StereoRigPose} from './stereoRigPose';
import type {createStereoFrames} from './delayCorrectedStereoFrames';
import {STRAY_MARKER_COUNTER} from '../diagnostics/automaticTrackingDiagnosis';
import {logTrackingEvent,trackingEventCaptureActive} from './trackingEventLog';
import {StaticStrayFilter} from './staticStrayMarkers';
import {dropBackFacingMarkers,stereoFacingFilterRequested} from './stereoFacingFilter';

/** Read once: leave out markers facing away in the recent pose (stereoFacingFilter.ts, 0.524) unless `?stereoFacing=off`. */
const FACING_FILTER=stereoFacingFilterRequested();

type Size={width:number;height:number};
export type StereoCameraMarkers={at:number;size:Size;markers:MarkerObservation[]};

export type StereoPoseSourceDeps<Name extends string>={
 /** Saved stereo calibration, or null when there is none. */
 calibration:()=>StereoCalibration|null;
 /** False skips the rig fit (stereo off, test flag, or overlays not sized yet). */
 rigFitAllowed:()=>boolean;
 /** Non-null when the calibration does not match the running cameras. */
 calibrationMismatch:(calibration:StereoCalibration)=>string|null;
 trackerType:()=>TrackerType;
 markerGroups:()=>Record<Name,readonly number[]>;
 sizes:()=>[Size,Size];
 /** Capture time of each camera's latest markers (cheap; used as the cache key). */
 cameraTimes:()=>[number,number];
 /** Live markers of each camera with their capture time (read only on a cache miss). */
 cameraMarkers:()=>[StereoCameraMarkers,StereoCameraMarkers];
 frames:ReturnType<typeof createStereoFrames>;
 rejections:Map<Name,string>;
 count:(label:string)=>void;
};

export function createStereoPoseSources<Name extends string>(deps:StereoPoseSourceDeps<Name>){
 const poseCache=new StereoPoseMemory<Name,StereoRigPose,StereoCalibration>();
 const staticStrays=[new StaticStrayFilter(),new StaticStrayFilter()] as const;
 const monoCache=new Map<Name,{key:string;calibration:StereoCalibration;views:MonoView[]}>();
 const sizeKey=()=>deps.sizes().map(size=>`${size.width}:${size.height}`).join(':');

 function noteRejection(name:Name,reason:string){
  if(deps.rejections.get(name)!==reason)deps.count('Stereo not used: '+reason.replace(/·.*$/,'').replace(/-?\d+(\.\d+)?/g,'#').trim());
  deps.rejections.set(name,reason);
 }

 function rigRotation(name:Name,now:number):StereoRigPose|null{
  const calibration=deps.calibration();
  if(!deps.rigFitAllowed()||!calibration)return null;
  if(deps.calibrationMismatch(calibration))return null;
  const synchronized=deps.frames.pair(now);
  if(!synchronized){
   noteRejection(name,'no time-matched camera pair: '+(deps.frames.lastFailure??'unknown'));
   return null;
  }
  const trackerType=deps.trackerType();
  const key=`${synchronized.at}:${trackerType}:${sizeKey()}`;
  const cached=poseCache.cached(name,key,calibration);
  if(cached!==undefined)return cached;
  const diagnostics:StereoRigDiagnostics={};
  const [firstSize,secondSize]=deps.sizes();
  // Markers that stay put while the rest of their instrument moves (a printed ID in the room) stay out of the fit (0.521).
  const groups=Object.values(deps.markerGroups()) as readonly (readonly number[])[];
  let first=staticStrays[0].filter(synchronized.first,synchronized.at,groups),second=staticStrays[1].filter(synchronized.second,synchronized.at,groups);
  // Faces turned away in the recent pose are flow "ghosts", not visible markers (0.524).
  if(FACING_FILTER){
   const firstId=deps.markerGroups()[name][0],recent=poseCache.seed(name,synchronized.at),age=poseCache.seedAge(name,synchronized.at);
   first=dropBackFacingMarkers(calibration,first,0,firstId,trackerType,recent,age);second=dropBackFacingMarkers(calibration,second,1,firstId,trackerType,recent,age);
  }
  const pose=solveStereoRigPose(calibration,first,second,firstSize,secondSize,deps.markerGroups()[name][0],trackerType,poseCache.seed(name,synchronized.at),diagnostics,poseCache.seedAge(name,synchronized.at));
  for(const id of diagnostics.strayMarkers??[])deps.count(`${STRAY_MARKER_COUNTER}${id}`);
  if(trackingEventCaptureActive())logTrackingEvent(pose?{t:performance.now(),kind:'stereo',instrument:name,pairAt:synchronized.at,ok:true,errorPx:Math.round(pose.errorPx*100)/100,ids:[pose.firstIds,pose.secondIds],stray:diagnostics.strayMarkers}:{t:performance.now(),kind:'stereo',instrument:name,pairAt:synchronized.at,ok:false,reason:diagnostics.reason??'rejected',stray:diagnostics.strayMarkers});
  if(pose)deps.rejections.delete(name);
  else noteRejection(name,diagnostics.reason??'rejected');
  // Keep the last accepted pose through rejected frames so the next fit stays continuous.
  poseCache.remember(name,key,calibration,pose,synchronized.at);
  return pose;
 }

 function monoViews(name:Name,now:number):MonoView[]{
  const calibration=deps.calibration();
  if(!calibration)return [];
  const [firstAt,secondAt]=deps.cameraTimes();
  const key=`${firstAt}:${secondAt}:${deps.trackerType()}:${sizeKey()}`;
  const cached=monoCache.get(name);
  if(cached?.key===key&&cached.calibration===calibration)return cached.views.filter(view=>now-view.at<MONO_VIEW_MAX_AGE_MS);
  const views=stereoMonoViews(calibration,deps.markerGroups()[name],deps.trackerType(),deps.cameraMarkers(),now);
  monoCache.set(name,{key,calibration,views});
  return views;
 }

 return {rigRotation,monoViews};
}
