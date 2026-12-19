// Camera 1's per-frame work: optical-flow and marker-decode requests and how their results
// update the current markers (stale decodes, recovery of lost IDs, drift correction).
// Moved out of src/tracking.ts (2026-12-12) unchanged; the state lives in Camera1MarkerState.
import {DECODE_RECOVERY_INTERVAL_MS,DECODE_RECOVERY_MAX_AGE_MS,FLOW_STALE_RECOVERY_MS,STEREO_PUSH_MAX_AGE_MS} from './frameTiming';
import type {MarkerObservation} from './arucoTracking';
import type {CameraCapture} from './CameraCapture';
import type {createStereoFrames} from './delayCorrectedStereoFrames';
import {confirmMarkers,driftCorrections,holdDecodedMarkers,missingMarkers,recordFlowMotion,replaceMarkers} from './driftCorrection';
import {offsetMarkers} from './flowScale';
import type {WorkerDetector} from './WorkerDetector';
import type {FrameRates} from '../diagnostics/FrameRates';
import {trackingPerformance as perf} from '../diagnostics/TrackingPerformance';
import type {mountDetectionPreviews} from '../ui/detectionPreviews';
import {setText} from '../ui/setText';
import {decodeDiagnosticsText} from '../ui/trackingReadouts';
import {logMarkerResult} from './trackingEventLog';

/** Camera 1's current markers and frame bookkeeping, shared with the rest of the tracking page. */
export type Camera1MarkerState={
 observations:MarkerObservation[];
 /** When `observations` last changed (ms, performance.now()). */
 observationsAt:number;
 latestFlowAt:number;
 latestDecodeAt:number;
 /** Capture time of the newest image whose markers were applied. */
 lastAppliedFrameAt:number;
 idleNoMarkers:boolean;
 staleDecodeDrops:number;
 framesAnalyzed:number;
};

export function camera1MarkerState():Camera1MarkerState{
 return {observations:[],observationsAt:0,latestFlowAt:0,latestDecodeAt:0,lastAppliedFrameAt:0,idleNoMarkers:true,staleDecodeDrops:0,framesAnalyzed:0};
}

type FlowMotion=Parameters<typeof recordFlowMotion>[0];

export type Camera1FrameDeps={
 cam1:Camera1MarkerState;
 /** Camera streaming, detector ready and video sized. */
 isReady:()=>boolean;
 /** Changes when the camera restarts; results from an older session are dropped. */
 currentSession:()=>number;
 capture1:CameraCapture;
 rates1:FrameRates;
 detector:WorkerDetector;
 fastTracker:WorkerDetector;
 stereoFrames:ReturnType<typeof createStereoFrames>;
 flowMotion:FlowMotion;
 markerLastConfirmed:Map<number,number>;
 markerLastDecoded:Map<number,number>;
 rawDecodedCorners:Map<number,{marker:MarkerObservation;capturedAt:number;receivedAt:number}>;
 liveMarkers:()=>MarkerObservation[];
 drawDetections:()=>void;
 diag:(name:string)=>HTMLElement;
 detectionPreviews:ReturnType<typeof mountDetectionPreviews>;
 cornerDebug:HTMLInputElement;
 arucoCorrection:HTMLInputElement;
 status:HTMLElement;
};

export function createCamera1Frames(deps:Camera1FrameDeps){
async function detectFrame(now:number){
 const {cam1,isReady,currentSession,capture1,rates1,detector,fastTracker,stereoFrames,flowMotion,markerLastConfirmed,markerLastDecoded,rawDecodedCorners,liveMarkers,drawDetections,diag,detectionPreviews,cornerDebug,arucoCorrection,status}=deps;
 if(!isReady())return;
 // Run decode faster when flow has no usable marker; only one decode can be in flight.
 const recovering=cam1.idleNoMarkers||now-cam1.latestFlowAt>FLOW_STALE_RECOVERY_MS;
 const frame=capture1.begin(now,recovering);if(!frame)return;
 const session=currentSession();
 const {doFlow:doFast,doDecode:doSlow,toNative,toFlow,capturedAt:frameCapturedAt,pairAt:framePairAt}=frame;
 try{
 if(doFast){
  const capturedAt=frameCapturedAt;
  const flowResult=capture1.requestFlow(frame,now);
  void flowResult.then(found=>{
   if(session!==currentSession())return;
   perf.sample('Camera 1 flow frame age',performance.now()-capturedAt);rates1.flow();logMarkerResult('flow',0,found);
   const stamp=performance.now();
   if(capturedAt<cam1.lastAppliedFrameAt)return;
   cam1.lastAppliedFrameAt=capturedAt;
   // A fresh optical-flow result supersedes the last decoder snapshot.
   // When flow fails, keep a recently decoded marker briefly, but never indefinitely.
   if(found.length){
    recordFlowMotion(flowMotion,found,stamp);
    confirmMarkers(markerLastConfirmed,found,stamp);
    cam1.observations=found;cam1.observationsAt=stamp;cam1.latestFlowAt=stamp;stereoFrames.push(0,framePairAt,found);cam1.idleNoMarkers=false;detector.seed(toNative(found));drawDetections();}
   else {
     // A missing optical-flow frame must not erase a freshly decoded stationary marker.
     const decodedHold=holdDecodedMarkers(cam1.observations,markerLastDecoded,markerLastConfirmed,stamp);
     cam1.observations=decodedHold;stereoFrames.push(0,framePairAt,[]);
     cam1.observationsAt=stamp;cam1.idleNoMarkers=decodedHold.length===0;
     capture1.lastDecodeAt=Math.min(capture1.lastDecodeAt,stamp-DECODE_RECOVERY_INTERVAL_MS);drawDetections();
    }
   const rates=rates1.take(stamp);
   if(rates)diag('detection-fps').textContent=(rates.flows/rates.seconds).toFixed(1)+' flow / '+(rates.decodes/rates.seconds).toFixed(1)+' decode';
  }).catch(e=>{if(session===currentSession())diag('note').textContent='Flow error: '+String(e);}).finally(()=>{capture1.flowBusy=false;});
 }
 if(doSlow){
  const {request:decodeRequest,region,flowSeedFrame}=capture1.requestDecode(frame,now,toNative(liveMarkers()),detectionPreviews);
  const {left,top,width:regionW,height:regionH}=region,cropped=region.kind!=='full';
  const capturedAt=frameCapturedAt;
  void decodeRequest.then(nativeFound=>{
   const nativeMarkers=offsetMarkers(nativeFound,left,top);
   const found=toFlow(nativeMarkers);
   if(session!==currentSession())return;capture1.search.result(nativeMarkers);perf.sample('Camera 1 '+region.kind+' decode worker',detector.diagnostics.durationMs);logMarkerResult('decode',0,found,region.kind,detector.diagnostics.durationMs);
   if(cornerDebug.checked)for(const marker of found)rawDecodedCorners.set(marker.id,{marker,capturedAt,receivedAt:performance.now()});
   perf.sample('Camera 1 decode frame age',performance.now()-capturedAt);rates1.decode();cam1.framesAnalyzed++;
   for(const [name,text] of Object.entries(decodeDiagnosticsText({frames:cam1.framesAnalyzed,matched:found.length,outlines:detector.candidateCorners.length,cropped,regionW,regionH,regionKind:region.kind,decoder:detector.diagnostics,flowNote:fastTracker.diagnostics.note})))setText(diag(name),text);
   if(found.length){
    const decodeStamp=performance.now();
    if(decodeStamp-capturedAt<STEREO_PUSH_MAX_AGE_MS)stereoFrames.push(0,framePairAt,found);
    // Decoding runs asynchronously: never inject old image coordinates into
    // a pose already advanced by optical flow. Stale results may confirm IDs
    // but must not move either translation or rotation backward in time.
    const stale=capturedAt<cam1.lastAppliedFrameAt;
    for(const marker of found)markerLastDecoded.set(marker.id,decodeStamp);
    fastTracker.confirm(found);
    cam1.latestDecodeAt=decodeStamp;
    // Preserve newer flow coordinates for existing IDs, but let an older
    // decoder frame restore IDs that flow has completely lost. Limit how old
    // a recovery frame can be so its seed is still useful for optical flow.
    const active=liveMarkers();
    const missing=missingMarkers(found,active);
    const recoveryFresh=decodeStamp-capturedAt<DECODE_RECOVERY_MAX_AGE_MS;
    // The flow worker projects decoded geometry from this exact source image
    // into its next image before correcting a live, moving quadrilateral.
    if(recoveryFresh)fastTracker.seed(found,flowSeedFrame);
    // Correct drift only when the marker has been nearly stationary across
    // flow frames and the decoder image is recent. Never rewind a moving track.
    const corrected=arucoCorrection.checked?driftCorrections(found,active,flowMotion,decodeStamp,capturedAt):[];
    const applyCorrections=()=>{
     if(!corrected.length)return;
     cam1.observations=replaceMarkers(cam1.observations,corrected);
     detector.seed(toNative(corrected));
     confirmMarkers(markerLastConfirmed,corrected,decodeStamp);
     cam1.observationsAt=decodeStamp;
     drawDetections();
    };
    if(stale){
     cam1.staleDecodeDrops++;perf.count('Camera 1 stale decode results');
     if(missing.length&&recoveryFresh){
      confirmMarkers(markerLastConfirmed,missing,decodeStamp);
      cam1.observations=[...active,...missing];
      cam1.observationsAt=decodeStamp;
      cam1.idleNoMarkers=false;
      drawDetections();
     }
     applyCorrections();
     diag('note').textContent='Stale decode '+(missing.length&&recoveryFresh?'recovered '+missing.length+' ID(s)':'ignored')+' ('+cam1.staleDecodeDrops+') · '+detector.diagnostics.note;
    }else{
     cam1.lastAppliedFrameAt=capturedAt;
     // Do not reset good flow positions with delayed decoder coordinates.
     if(missing.length&&!recoveryFresh)fastTracker.seed(missing,flowSeedFrame);
     confirmMarkers(markerLastConfirmed,missing,decodeStamp);
     cam1.observations=[...active,...missing];
     cam1.observationsAt=decodeStamp;
     cam1.idleNoMarkers=cam1.observations.length===0;
     applyCorrections();
     drawDetections();
    }
   }
  }).catch(e=>{if(session===currentSession()){status.textContent='Detection error: '+String(e);diag('note').textContent='Decoder error';}}).finally(()=>{capture1.decodeBusy=false;});
 }
 }finally{frame.close();}
}

 return detectFrame;
}
