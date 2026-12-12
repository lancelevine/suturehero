// How the tracking page schedules and transfers camera frames: frame-driven capture
// (requestVideoFrameCallback / camera track), flow interval, and optical-flow frames as
// transferred bitmaps. Builds the CaptureEnvironment both CameraCapture pipelines share.
// Moved out of src/tracking.ts (2026-12-12) unchanged.
import {bitmapRequests} from './bitmapRequests';
import {cameraMode} from './cameraDevices';
import type {CaptureEnvironment} from './CameraCapture';
import {captureSettings,FLOW_MIN_INTERVAL_MS,frameDrivenEnabled} from './captureScheduling';
import {flowBitmapsSupported,flowFrameSettings} from './flowFrames';
import {trackProcessor} from './trackFrames';
import {recordedInput} from '../trackingLab/runtime';

export type CaptureEnvironmentDeps={
 /** Camera 1's video element (its frame callback support decides frame-driven capture). */
 video:HTMLVideoElement;
 roiDecode:()=>boolean;
 decodeSearchGroups:()=>number[][];
};

export function createCaptureEnvironment(deps:CaptureEnvironmentDeps){
 /** Whether camera frames are processed as they arrive (requestVideoFrameCallback) rather than at display refresh. */
 const frameDriven=()=>!recordedInput()&&typeof deps.video.requestVideoFrameCallback==='function'&&frameDrivenEnabled(captureSettings.frameDriven,cameraMode(),true);
 /** Whether camera frames come from the camera track rather than the <video> element (frame-driven and supported). */
 const trackFramesActive=()=>frameDriven()&&trackProcessor()!==null;
 const flowMinIntervalMs=()=>frameDriven()?FLOW_MIN_INTERVAL_MS.frameDriven:FLOW_MIN_INTERVAL_MS.display;
 // Optical-flow frames as transferred bitmaps (src/input/flowFrames.ts): the flow worker reads the
 // pixels, so the main thread skips its canvas draw and getImageData. Off during Lab replay and after
 // any bitmap error, when the previous ImageData path is used.
 let bitmapFlowAvailable=flowBitmapsSupported();
 const {postFlowBitmap,decodeViaBitmap}=bitmapRequests(()=>{bitmapFlowAvailable=false;});
 const useBitmapFlow=()=>bitmapFlowAvailable&&flowFrameSettings.useBitmaps&&!recordedInput();
 const environment:CaptureEnvironment={
  useBitmapFlow,
  trackFramesActive,
  flowMinIntervalMs,
  roiDecode:deps.roiDecode,
  decodeSearchGroups:deps.decodeSearchGroups,
  postFlowBitmap,
  decodeViaBitmap,
 };
 return {environment,frameDriven,trackFramesActive,flowMinIntervalMs};
}
