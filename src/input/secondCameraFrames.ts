// Camera 2's per-frame work: optical flow and marker decode requests, the stereo frame
// buffer and its overlay/status line. Moved out of src/tracking.ts (2026-12-12) unchanged.
import {DECODE_RECOVERY_INTERVAL_MS,FLOW_STALE_RECOVERY_MS,STEREO_PUSH_MAX_AGE_MS} from './frameTiming';
import type {CameraCapture} from './CameraCapture';
import type {CameraMarkerState} from './CameraMarkerState';
import type {createStereoFrames} from './delayCorrectedStereoFrames';
import {offsetMarkers} from './flowScale';
import type {SecondCameraState} from './secondCamera';
import type {WorkerDetector} from './WorkerDetector';
import {trackingPerformance as perf} from '../diagnostics/TrackingPerformance';
import {cameraStatusText,drawDecodedMarkers} from '../ui/markerOverlay';
import {logMarkerResult} from './trackingEventLog';

export type SecondCameraFrameDeps={
 cam2:SecondCameraState;
 video2:HTMLVideoElement;
 markers2:CameraMarkerState;
 capture1:CameraCapture;
 capture2:CameraCapture;
 detector2:WorkerDetector;
 fastTracker2:WorkerDetector;
 stereoFrames:ReturnType<typeof createStereoFrames>;
 overlayContext2:CanvasRenderingContext2D;
 status2:HTMLElement;
 drawTipDots:(context:CanvasRenderingContext2D,camera:1|2,width:number,height:number)=>void;
 updateStereoMatches:()=>void;
};

export function createSecondCameraFrames(deps:SecondCameraFrameDeps){
async function detectSecondFrame(now:number){
 const {cam2,video2,markers2,capture1,capture2,detector2,fastTracker2,stereoFrames,overlayContext2,status2,drawTipDots,updateStereoMatches}=deps;
 const liveSecondMarkers=()=>markers2.live(performance.now());
 if(!cam2.stream||!cam2.ready||!video2.videoWidth)return;
 const recovering=!liveSecondMarkers().length||now-markers2.latestFlowAt>FLOW_STALE_RECOVERY_MS;
 const frame=capture2.begin(now,recovering);if(!frame)return;
 const currentSession=cam2.session;
 const {doFlow:doFast,doDecode:doSlow,w,h,toNative,toFlow,capturedAt:secondaryCaptureAt,pairAt:secondaryPairAt}=frame;
 if(capture1.capturedAt)perf.sample('Camera capture skew',Math.abs(secondaryCaptureAt-capture1.capturedAt));
 try{
 const render=()=>{
  const fresh=liveSecondMarkers();
  drawDecodedMarkers(overlayContext2,fresh,id=>markers2.decodedAge(id,performance.now()),w,h);
  drawTipDots(overlayContext2,2,w,h);
  const rates=markers2.takeRates(performance.now());
  if(rates)status2.textContent=cameraStatusText('Camera 2',w,h,fresh.map(m=>m.id),rates.decodes,rates.flows,rates.seconds);
  updateStereoMatches();
 };
 if(doFast){
  const flowResult=capture2.requestFlow(frame,now);
  void flowResult.then(found=>{
   if(currentSession!==cam2.session)return;
   perf.sample('Camera 2 flow frame age',performance.now()-secondaryCaptureAt);const stamp=performance.now();
   markers2.applyFlow(found,stamp);logMarkerResult('flow',1,found);
   stereoFrames.push(1,secondaryPairAt,found);
   if(found.length)detector2.seed(toNative(found));
   else capture2.lastDecodeAt=Math.min(capture2.lastDecodeAt,stamp-DECODE_RECOVERY_INTERVAL_MS);
   render();
  }).catch(error=>{if(currentSession===cam2.session)status2.textContent='Camera 2 flow error: '+String(error);})
   .finally(()=>{if(currentSession===cam2.session)capture2.flowBusy=false;});
 }
 if(doSlow){
  const {request:decodeRequest2,region,flowSeedFrame}=capture2.requestDecode(frame,now,toNative(liveSecondMarkers()));
  const {left,top}=region;
  void decodeRequest2.then(nativeFound=>{
   if(currentSession!==cam2.session)return;
   perf.sample('Camera 2 decode frame age',performance.now()-secondaryCaptureAt);markers2.countDecode();
   const nativeMarkers=offsetMarkers(nativeFound,left,top);capture2.search.result(nativeMarkers);perf.sample('Camera 2 '+region.kind+' decode worker',detector2.diagnostics.durationMs);
   const found=toFlow(nativeMarkers),stamp=performance.now();logMarkerResult('decode',1,found,region.kind,detector2.diagnostics.durationMs);
   if(found.length&&stamp-secondaryCaptureAt<STEREO_PUSH_MAX_AGE_MS)stereoFrames.push(1,secondaryPairAt,found);
   if(found.length)fastTracker2.seed(found,flowSeedFrame);
   markers2.applyDecode(found,stamp);
   render();
  }).catch(error=>{if(currentSession===cam2.session)status2.textContent='Camera 2 decode error: '+String(error);})
   .finally(()=>{if(currentSession===cam2.session)capture2.decodeBusy=false;});
 }
 }finally{frame.close();}
}

 return detectSecondFrame;
}
