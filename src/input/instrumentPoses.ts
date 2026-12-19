import {sceneRotation,stereoRotationFrameRequested} from './stereoRotationFrame';
const STEREO_ROTATION_FRAME=typeof location==='undefined'?'scene':stereoRotationFrameRequested(location.search);
// Places each tracked instrument for one rendered frame: stereo fusion or the single-camera
// target, rest filter, instrument calibration, stereo tip frame, and the pose message to the
// embedding practice page. Moved out of the tracking loop in src/tracking.ts (2026-12-12) unchanged.
import {recordRenderedPose} from './renderedPoseLog';
import type * as THREE from 'three';
import {motionRecorder} from '../gameplay/motionMetrics';
import {trackingPerformance as perf} from '../diagnostics/TrackingPerformance';
import {instrumentCalibration} from './InstrumentCalibration';
import type {InstrumentName,LiveTarget} from './monoLiveTargets';
import type {TrackerType} from './prismPose';
import type {RenderedPoseState} from './RenderedPoseState';
import type {mountStereoCalibrationPanel} from './stereoCalibrationPanel';
import type {MonoView,StereoFallback} from './StereoFallback';
import type {StereoPositions} from './stereoPositions';
import {latestStereoTips,stereoTipCalibration} from './stereoTipCalibration';
import {stereoTipPose} from './stereoTipPose';
import {fixedShaftRoll,fixedShaftRollEnabled} from './shaftRollFrame';
import {practiceUnitsPerMm,workspacePracticePosition} from './stereoWorkspace';
import {tableHeight} from './tableHeight';
import {publishTrackingMessage,TRACKING_MESSAGE} from './trackingMessages';

/** Keep showing a single-camera target this long after its markers were last seen (ms). */
export const TRACKING_HOLD_MS=650;
/** Minimum gap between pose messages to a cross-window embedder (ms); same-page embeds get every frame. */
const POSE_MESSAGE_INTERVAL_MS=32;

export type InstrumentPoseDeps={
 meshes:{driver:THREE.Object3D;forceps:THREE.Object3D;scissors:THREE.Object3D};
 liveTargets:Map<InstrumentName,LiveTarget>;
 stereoActive:()=>boolean;
 stereoPositions:StereoPositions<InstrumentName>;
 renderedPoses:RenderedPoseState<InstrumentName>;
 stereoMonoViews:(name:InstrumentName,now:number)=>MonoView[];
 stereoFallbackStatus:Map<InstrumentName,string>;
 stereoSetup:ReturnType<typeof mountStereoCalibrationPanel>;
 trackerType:()=>TrackerType;
 embeddedTracking:boolean;
 /** True when embedded in the practice page itself (same window), not via postMessage. */
 sameWindowEmbed:()=>boolean;
};

/** Grace period after the needle driver leaves stereo before the forceps drives workspace setup. */
export const WORKSPACE_DRIVER_GRACE_MS=500;
/** Which instrument feeds stereo workspace setup: the needle driver, else the forceps. */
export function workspaceInstrument(name:string,now:number,lastDriverStereoAt:number){return name==='needleDriver'||(name==='forceps'&&now-lastDriverStereoAt>WORKSPACE_DRIVER_GRACE_MS);}

export function createInstrumentPoses(deps:InstrumentPoseDeps){
 let lastPoseMessage=0,lastDriverStereoAt=-Infinity;
 // Fixed shaft roll (0.490): taken again after Set neutral or a calibration change.
 const fixedRoll=fixedShaftRollEnabled()?fixedShaftRoll:undefined;
 instrumentCalibration.subscribe(name=>fixedShaftRoll.reset(name));
 return function placeInstruments(now:number){
  const {meshes:{driver,forceps,scissors},liveTargets,stereoActive,stereoPositions,renderedPoses,stereoMonoViews,stereoFallbackStatus,stereoSetup,embeddedTracking}=deps;
  const trackerType=deps.trackerType();
 for(const [name,mesh] of [['needleDriver',driver],['forceps',forceps],['scissors',scissors]] as const){
  const target=liveTargets.get(name);
  const metric=stereoActive(),stereo=metric?stereoPositions.get(name):undefined;
  let fallback:ReturnType<StereoFallback['update']>=null;
  if(metric){
   fallback=perf.measure('Stereo fusion (render loop)',()=>renderedPoses.fuse(name,now,stereo,stereoMonoViews(name,now)));
   stereoFallbackStatus.set(name,fallback?.source??'lost');
  }
  if(metric?!!fallback:target&&now-target.lastSeen<TRACKING_HOLD_MS){
   // Workspace setup follows the needle driver, or the forceps while the driver is not in stereo (0.478).
   if(fallback?.source==='stereo'){if(name==='needleDriver')lastDriverStereoAt=now;if(workspaceInstrument(name,now,lastDriverStereoAt))stereoSetup.feedWorkspace(fallback.position,now);}
   // Stereo: hold a still instrument steady against small-marker pose wobble.
   const stereoPose=fallback?renderedPoses.steady(name,fallback.position,fallback.quaternion):undefined;
   // Stereo orientation in the scene frame, like the position (src/input/stereoRotationFrame.ts).
   const stereoQuaternion=stereoPose&&STEREO_ROTATION_FRAME==='scene'?sceneRotation(stereoPose.quaternion,stereoSetup.workspace):stereoPose?.quaternion;
   const raw=renderedPoses.filter(name,stereoPose?workspacePracticePosition(stereoPose.position,stereoSetup.workspace):target!.position,stereoQuaternion??target!.quaternion,now);
   const calibrated=instrumentCalibration.transform(name,raw.position,raw.quaternion,fallback?.at??target!.lastSeen,metric);
   // Stereo tip calibration (src/input/stereoTipCalibration.ts): feed rocking poses; with a calibrated
   // tip, place the instrument at its real tip in the shared workspace (src/input/sharedTipFrame.ts).
   if(fallback?.source==='stereo')stereoTipCalibration.feed(name,{position:fallback.position,quaternion:fallback.quaternion},now);
   // Shared practice frame at the calibrated tip (src/input/stereoTipPose.ts).
   const shared=stereoPose?stereoTipPose(name,stereoPose,trackerType,stereoTipCalibration,stereoSetup.workspace,tableHeight.points(),calibrated.quaternion,fixedRoll):null;
   // Without a stereo workspace the tip is in camera-centred units (often 300 mm+ from the pad), which the
   // practice page clamps to its pad bounds, freezing depth; send it as relative motion instead (0.477).
   const sharedFrame=!!shared&&!!stereoSetup.workspace;
   if(shared){
    // Without a workspace, keep the panel's mapping (axes, inverts) so the 3D view matches its preview (0.479).
    if(sharedFrame){const smooth=renderedPoses.filterShared(name,shared.position,shared.quaternion,now);calibrated.position.copy(smooth.position);calibrated.quaternion.copy(smooth.quaternion);}
    latestStereoTips.set(name,{mm:shared.tipMm.clone(),at:now});
    motionRecorder.add(name,shared.tipMm,now);
   }else latestStereoTips.delete(name);
   mesh.position.copy(calibrated.position);mesh.quaternion.copy(calibrated.quaternion);
   recordRenderedPose({instrument:name,position:mesh.position.toArray(),quaternion:mesh.quaternion.toArray(),source:fallback?.source??'mono',at:now});
   // The standalone lab remains the camera/diagnostic owner. When embedded,
   // publish the exact rendered pose to the simulator on the same origin.
   if(embeddedTracking&&(deps.sameWindowEmbed()||now-lastPoseMessage>=POSE_MESSAGE_INTERVAL_MS)){
    publishTrackingMessage({type:TRACKING_MESSAGE.pose,instrument:name,
     position:mesh.position.toArray(),quaternion:mesh.quaternion.toArray(),seenAt:Date.now(),shared:sharedFrame,...(sharedFrame?{unitsPerMm:practiceUnitsPerMm(stereoSetup.workspace)}:{})},deps.sameWindowEmbed());
   }
  }
 }
 if(embeddedTracking)lastPoseMessage=now;
 };
}
