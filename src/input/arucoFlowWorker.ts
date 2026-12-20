/// <reference lib="webworker" />
import {framePyramid,halfScalePyramid,trackMarker,type GrayFrame} from './markerFlow';
import type {MarkerObservation} from './arucoTracking';
import {KeptFrames} from './flowFrames';
import {anchoredCorners,MAX_CORNER_MOVE_PX,patternAnchor,patternLockLost,refineToPattern} from './markerPatternRefine';
type Track={marker:MarkerObservation;reference:GrayFrame[];decodedAt:number;trackedAt:number;motion:{x:number;y:number};pending?:{marker:MarkerObservation;reference:GrayFrame[]};patternAt?:number;anchor?:{x:number;y:number}[]};
const tracks=new Map<number,Track>();
// Frames kept for seeding after a decode (src/input/flowFrames.ts), so the main thread never sends the same image twice.
// A decode-only frame is kept as its unread bitmap and only read/processed if a seed actually uses it
// (0.112 built a pyramid for every such frame, ~20 ms of flow-worker time, mostly never used).
type Kept=GrayFrame[]|ImageBitmap;
const kept=new KeptFrames<Kept>(undefined,frame=>{if(frame instanceof ImageBitmap)frame.close();});
let readCanvas:OffscreenCanvas|null=null,readContext:OffscreenCanvasRenderingContext2D|null=null;
/** Pixels of a transferred ImageBitmap, read here instead of on the main thread. */
function readBitmap(bitmap:ImageBitmap):ImageData{
 if(!readCanvas||readCanvas.width!==bitmap.width||readCanvas.height!==bitmap.height){readCanvas=new OffscreenCanvas(bitmap.width,bitmap.height);readContext=readCanvas.getContext('2d',{willReadFrequently:true});}
 readContext!.drawImage(bitmap,0,0);bitmap.close();
 return readContext!.getImageData(0,0,readCanvas.width,readCanvas.height);
}
let accepted=0,rejected=0,patternFits=0,patternDrops=0;
/** Align each tracked quad to its printed pattern (markerPatternRefine.ts, 0.525); the page sends `flowPattern` in init. */
let patternRefine=true;
/** The decoded corners in pattern coordinates (markerPatternRefine.ts patternAnchor), or undefined when the seed image does not fit. */
function anchorFor(reference:GrayFrame[],marker:MarkerObservation){
 if(!patternRefine)return undefined;
 const fit=refineToPattern(reference[0],marker);
 return fit?patternAnchor(fit,marker.corners)??undefined:undefined;
}
self.onmessage=(event:MessageEvent<{type:string;at?:number;id?:number;frame?:ImageData;bitmap?:ImageBitmap;keep?:number;key?:number;markers?:MarkerObservation[];ids?:number[];flowPattern?:boolean}>)=>{
 const {type,id,markers=[],ids=[],keep,key}=event.data;
 const received=performance.now();
 // A transferred bitmap is read here; its time is reported as "worker readback".
 const storedBitmap=type==='store'?event.data.bitmap:undefined;
 // Bitmaps arrive already scaled to half the flow resolution (src/input/flowFrames.ts); ImageData frames are full flow size.
 const fromBitmap=!!event.data.bitmap&&!storedBitmap;
 const frame=fromBitmap?readBitmap(event.data.bitmap!):event.data.frame;
 const pyramidOf=(f:ImageData)=>fromBitmap?halfScalePyramid(f):framePyramid(f);
 const readbackMs=event.data.bitmap&&!storedBitmap?performance.now()-received:0;
 try{
  if(type==='init'){patternRefine=event.data.flowPattern!==false;self.postMessage({type:'ready'});return;}
  const now=event.data.at??performance.now();
  if(type==='confirm'){for(const id of ids){const track=tracks.get(id);if(track)track.decodedAt=now;}return;}
  if(type==='store'){
   if(keep!==undefined&&storedBitmap)kept.keep(keep,storedBitmap);
   else if(keep!==undefined&&frame)kept.keep(keep,pyramidOf(frame));
   return;
  }
  if(type==='seed'){
   const stored=key!==undefined?kept.take(key):undefined;
   const reference=stored instanceof ImageBitmap?halfScalePyramid(readBitmap(stored)):stored??(frame?pyramidOf(frame):undefined);
   if(!reference)return;
   for(const marker of markers){
    const track=tracks.get(marker.id);
    if(track&&now-track.trackedAt<=450){track.pending={marker,reference};track.decodedAt=now;track.patternAt=undefined;}
    else tracks.set(marker.id,{marker,reference,decodedAt:now,trackedAt:now,motion:{x:0,y:0},anchor:anchorFor(reference,marker)});
   }
   return;
  }
  if(type!=='detect'||!frame)return;
  const start=received,current=pyramidOf(frame),found:MarkerObservation[]=[];
  if(keep!==undefined)kept.keep(keep,current);
  for(const [markerId,track] of tracks){
   if(now-track.trackedAt>450||now-track.decodedAt>5000){tracks.delete(markerId);continue;}
   // Each quadrilateral owns its source image. A failed frame never advances
   // that reference, and an asynchronous decoded seed includes its own image.
   // Project fresh decoded geometry into the current image before accepting
   // it. A difficult delayed seed must not discard an already-good live track.
   const correction=track.pending?trackMarker(track.pending.reference,current,track.pending.marker):null;
   if(correction&&track.pending)track.anchor=anchorFor(track.pending.reference,track.pending.marker);
   track.pending=undefined;
   const flowed=correction??trackMarker(track.reference,current,track.marker,track.motion);
   if(!flowed){rejected++;continue;}
   // Re-anchor on the printed pattern so flow error does not build up between decodes (0.525, anchored 0.526).
   const fitted=patternRefine?refineToPattern(current[0],flowed):null;
   if(fitted){patternFits++;track.patternAt=now;}
   // A track that matched its pattern and then stopped matching has most likely slid off its marker (0.526).
   else if(patternRefine&&patternLockLost(track.patternAt,now)){tracks.delete(markerId);patternDrops++;rejected++;continue;}
   // Keep the decoder's corner placement: map the anchored corners through the fit (no anchor: plain flow).
   const anchored=fitted&&track.anchor?anchoredCorners(fitted,track.anchor):null;
   const moved=anchored&&anchored.every((p,i)=>Math.hypot(p.x-flowed.corners[i].x,p.y-flowed.corners[i].y)<=MAX_CORNER_MOVE_PX)?{id:flowed.id,corners:anchored}:flowed;
   const motion={x:0,y:0};
   moved.corners.forEach((p,i)=>{motion.x+=(p.x-track.marker.corners[i].x)/4;motion.y+=(p.y-track.marker.corners[i].y)/4;});
   track.marker=moved;track.reference=current;track.trackedAt=now;track.motion=motion;accepted++;found.push(moved);
  }
  self.postMessage({type:'result',id,found,candidates:[],diagnostics:{candidateCount:0,rawMarkerCount:0,recognizedCount:found.length,rejectedCount:0,durationMs:performance.now()-start,timings:readbackMs?{'worker readback':readbackMs}:undefined,note:(found.length?'Tracking':tracks.size?'Recovering marker':'Marker lost')+' · accepted '+accepted+' / rejected '+rejected+(patternRefine?' · pattern fits '+patternFits+' · ghosts dropped '+patternDrops:''),pass:'Optical flow',contrast:'Frame-aligned, forward/backward checked'}});
 }catch(error){self.postMessage({type:'error',id,message:String(error)});}
};
