// Camera 1 start, stop and device list on the tracking page, with its session state.
// Moved out of src/tracking.ts (2026-12-12); same steps in the same order.
import {availableCameras,cameraMode,CAMERA_STORAGE_PRIMARY,fillCameraSelect,openCamera,rememberCamera,savedCamera} from './cameraDevices';
import type {CameraCapture} from './CameraCapture';
import type {Camera1MarkerState} from './camera1Frames';
import {orientationNote} from './iphoneCamera';
import type {WorkerDetector} from './WorkerDetector';
import {setText} from '../ui/setText';

export type PrimaryCameraState={
 stream:MediaStream|null;
 /** Both camera 1 workers are initialized for the current session. */
 ready:boolean;
 /** Increments on every stop; async work from an older session is dropped. */
 session:number;
};

export function primaryCameraState():PrimaryCameraState{
 return {stream:null,ready:false,session:0};
}

export type PrimaryCameraDeps={
 state:PrimaryCameraState;
 video:HTMLVideoElement;
 overlay:HTMLCanvasElement;
 overlayContext:CanvasRenderingContext2D;
 select:HTMLSelectElement;
 startButton:HTMLButtonElement;
 stopButton:HTMLButtonElement;
 status:HTMLElement;
 status2:HTMLElement;
 placeholder:HTMLElement;
 markerReadout:HTMLElement;
 cam1:Camera1MarkerState;
 detector:WorkerDetector;
 fastTracker:WorkerDetector;
 capture1:CameraCapture;
 diag:(name:string)=>HTMLElement;
 /** Clears tracker, stereo and live-pose state when the camera stops. */
 resetTracking:()=>void;
 clearLivePoses:()=>void;
 renderCameraSettings:()=>void;
 depthRangeLabel:()=>void;
 refreshSecondCameraList:()=>Promise<void>;
};

export function createPrimaryCamera(deps:PrimaryCameraDeps){
 const {state,video,overlay,overlayContext,select,startButton,stopButton,status,status2,placeholder,markerReadout,cam1,detector,fastTracker,capture1,diag}=deps;

 async function refreshCameras(){
  try{
   const current=select.value||savedCamera(CAMERA_STORAGE_PRIMARY);
   fillCameraSelect(select,await availableCameras(),current,'Default camera');
  }catch{ /* permission or unsupported */ }
 }

 async function stop(){
  deps.resetTracking();
  state.session++;
  detector.dispose();
  fastTracker.dispose();
  capture1.stopRequests();
  cam1.latestFlowAt=0;
  cam1.latestDecodeAt=0;
  cam1.lastAppliedFrameAt=0;
  cam1.staleDecodeDrops=0;
  state.ready=false;
  state.stream?.getTracks().forEach(track=>track.stop());
  state.stream=null;
  video.srcObject=null;
  cam1.observations=[];
  cam1.observationsAt=0;
  deps.clearLivePoses();
  overlayContext.clearRect(0,0,overlay.width,overlay.height);
  startButton.disabled=false;
  stopButton.disabled=true;
  placeholder.style.display='';
  status.textContent='Camera stopped.';
  deps.renderCameraSettings();
  setText(markerReadout,'Camera stopped');
  diag('note').textContent='Camera stopped';
 }

 function resolutionText(stream:MediaStream){
  const settings=stream.getVideoTracks()[0]?.getSettings();
  const frameRate=settings?.frameRate?' · '+Math.round(settings.frameRate)+' fps':'';
  const note=orientationNote(video.videoWidth,video.videoHeight);
  const iphone=cameraMode()==='iphone'?' · '+(stream.getVideoTracks()[0]?.label??'')+(note?' · '+note:''):'';
  return `${video.videoWidth} × ${video.videoHeight} camera · tracking ≤960px wide${frameRate}${iphone}`;
 }

 async function start(){
  try{
   await stop();
   state.ready=false;
   const openingSession=state.session;
   const stream=await openCamera(select.value||undefined);
   // A stop or another start ran while the camera was opening: release this stream, keep theirs.
   if(openingSession!==state.session||state.stream){
    stream.getTracks().forEach(track=>track.stop());
    return;
   }
   state.stream=stream;
   video.srcObject=stream;
   await video.play();
   deps.renderCameraSettings();
   deps.depthRangeLabel();
   placeholder.style.display='none';
   cam1.framesAnalyzed=0;
   diag('frames').textContent='0';
   diag('detection-fps').textContent='0';
   diag('resolution').textContent=resolutionText(stream);
   startButton.disabled=true;
   stopButton.disabled=false;
   status.textContent='Camera running. Loading marker detector…';
   const session=state.session;
   await Promise.all([detector.initialize(),fastTracker.initialize(true)]);
   if(session!==state.session)return;
   state.ready=true;
   status.textContent='Live ArUco detection running. Hold a marker in view.';
   await refreshCameras();
   await deps.refreshSecondCameraList();
   deps.renderCameraSettings();
   status2.textContent='Camera 2 is optional for now.';
  }catch(error){
   status.textContent=`Camera error: ${error instanceof Error?error.message:String(error)}`;
   throw error;
  }
 }

 // start() already shows the error in the status line.
 startButton.addEventListener('click',()=>{void start().catch(()=>{});});
 stopButton.addEventListener('click',stop);
 select.addEventListener('change',()=>{
  rememberCamera(CAMERA_STORAGE_PRIMARY,select.value);
  if(state.stream)void stop();
 });
 return {start,stop,refreshCameras};
}
