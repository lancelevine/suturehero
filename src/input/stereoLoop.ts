// The stereo part of each tracking frame: pair the two cameras' frames, solve and accept
// each instrument, show the triangulation status, then update the stereo view indicator
// and tell the embedding practice page. Moved out of src/tracking.ts (2026-12-12) unchanged.
import type {createStereoFrames} from './delayCorrectedStereoFrames';
import {describeStereoDelay} from './delayCorrectedStereoFrames';
import type {InstrumentName} from './monoLiveTargets';
import {recordedInput} from '../trackingLab/runtime';
import type {StereoCalibration} from './stereoGeometry';
import type {mountStereoCalibrationPanel} from './stereoCalibrationPanel';
import {stereoBlockedReason,stereoIndicator,stereoInstrumentReport} from './stereoIndicator';
import {stereoPairingStep} from './stereoPairingStep';
import type {StereoPositions} from './stereoPositions';
import type {StereoRigPose} from './stereoRigPose';
import {stereoPracticePosition} from './stereoTrackingPose';
import {publishTrackingMessage,TRACKING_MESSAGE,type TrackingStatusMessage} from './trackingMessages';
import type {CameraMovedMonitor} from '../ui/trackingHealth';
import {setText} from '../ui/setText';
import {changeThrottle} from '../util/changeThrottle';

/** The embedded status message is resent when it changes, else every this many ms. */
const TRACKING_STATUS_REPEAT_MS=500;

export type StereoLoopDeps={
 stereoSetup:ReturnType<typeof mountStereoCalibrationPanel>;
 stereoActive:()=>boolean;
 trackingMode:HTMLSelectElement;
 simulation:HTMLInputElement;
 /** Non-null when the calibration does not match the running cameras. */
 calibrationMismatch:(calibration:StereoCalibration)=>string|null;
 stereoFrames:ReturnType<typeof createStereoFrames>;
 stereoPrismRotation:(name:InstrumentName,now:number)=>StereoRigPose|null;
 markerGroups:()=>Record<InstrumentName,readonly number[]>;
 stereoRejections:Map<InstrumentName,string>;
 cameraMovedMonitor:CameraMovedMonitor;
 stereoPositions:StereoPositions<InstrumentName>;
 stereoFallbackStatus:Map<InstrumentName,string>;
 stereoViewDot:HTMLElement;
 stereoViewLabel:HTMLElement;
 /** Camera 1 is streaming and simulation is off. */
 monoStreaming:()=>boolean;
 embeddedTracking:boolean;
 sameWindowEmbed:()=>boolean;
};

export function createStereoLoop(deps:StereoLoopDeps){
 const {stereoSetup,stereoActive,trackingMode,simulation,calibrationMismatch,stereoFrames,stereoPrismRotation,markerGroups,stereoRejections,cameraMovedMonitor,stereoPositions,stereoFallbackStatus,stereoViewDot,stereoViewLabel,monoStreaming,embeddedTracking,sameWindowEmbed}=deps;
 /** Why the latest stereo frame pairing failed (null when paired), for the status strip. */
 let pairingFailure:string|null=null;
 const trackingStatusDue=changeThrottle(TRACKING_STATUS_REPEAT_MS);
 function updateStereoViewIndicator(now:number){
  const configured=stereoActive();
  const fallback=[...stereoFallbackStatus].filter(([,source])=>source==='camera1'||source==='camera2');
  const fresh=[...stereoFallbackStatus].filter(([,source])=>source==='stereo').map(([name])=>name);
  const mismatch=configured?calibrationMismatch(stereoSetup.calibration!):null;
  const indicator=stereoIndicator({configured,fallback,fresh,mismatch,monoStreaming:monoStreaming()});
  if(stereoViewDot.dataset.color!==indicator.color){stereoViewDot.dataset.color=indicator.color;stereoViewDot.style.background=indicator.color;}
  setText(stereoViewLabel,indicator.label);
  const state=indicator.state;
  const detail:TrackingStatusMessage={type:TRACKING_MESSAGE.status,state,label:stereoViewLabel.textContent,sources:Object.fromEntries(stereoFallbackStatus)};
  const key=JSON.stringify(detail);
  if(embeddedTracking&&!recordedInput()&&trackingStatusDue(key,now))publishTrackingMessage(detail,sameWindowEmbed());
 }
 function step(now:number){
  if(stereoSetup.enabled.checked){
   const blocked=stereoBlockedReason({calibrated:!!stereoSetup.calibration,stereoMode:trackingMode.value==='stereo',simulated:simulation.checked,
    mismatch:()=>calibrationMismatch(stereoSetup.calibration!)});
   if(blocked)setText(stereoSetup.triangulationStatus,blocked);
   else{
     // Pair, solve and accept each instrument (src/input/stereoPairingStep.ts).
     const paired=stereoPairingStep(now,['needleDriver','forceps','scissors'] as const,{
      pair:at=>stereoFrames.pair(at),lastFailure:()=>stereoFrames.lastFailure,
      rigid:(name,at)=>stereoPrismRotation(name,at),
      report:(name,rigid,synchronized)=>stereoInstrumentReport(name,rigid,synchronized,markerGroups()[name],stereoRejections.get(name)),
      feedFitError:(at,px)=>cameraMovedMonitor.feed(at,px),
      lastSample:name=>stereoPositions.get(name)?.lastSample,
      accept:(name,rigid,at)=>stereoPositions.accept(name,stereoPracticePosition(rigid.translation),rigid.quaternion,at,rigid.translation),
     });
     pairingFailure=paired.pairingFailure;
     setText(stereoSetup.triangulationStatus,paired.status+' · '+describeStereoDelay(stereoFrames));
   }
  }
  updateStereoViewIndicator(now);
 }
 return {step,pairingFailure:()=>pairingFailure};
}
