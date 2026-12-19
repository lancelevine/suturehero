import type {MarkerObservation} from './arucoTracking';
type Frame={at:number;markers:MarkerObservation[]};
/** Longest interval interpolated across, per frame pair and (0.517) per marker (ms). */
export const MAX_INTERPOLATION_GAP_MS=120;
/**
 * Build 0.517: interpolate each marker between the nearest frames that contain it. Before, a marker was kept only
 * when both frames around the pairing time had it, so one partial frame (a region decode that missed it, or a flow
 * frame that briefly lost it) removed it from stereo: Lance's 12:53 recording showed "camera 2 sees no marker" for
 * the needle driver in 12% of frames while camera 2's flow had it. `?stereoPairing=frame` keeps the old rule.
 */
export function perMarkerPairingRequested(search=typeof location==='undefined'?'':location.search):boolean{
 return new URLSearchParams(search).get('stereoPairing')!=='frame';
}
/** Pair source images, never worker completion times. Interpolate only inside
 * the observed interval, without predicting unseen motion or missing IDs. */
export class StereoFrames {
 constructor(private readonly perMarker=perMarkerPairingRequested()){}
 private frames:[Frame[],Frame[]]=[[],[]];
 /** Why the most recent pair() returned null (for diagnostics), else null. */
 lastFailure:string|null=null;
 clear(){this.frames=[[],[]];}
 push(camera:0|1,at:number,markers:MarkerObservation[]){
  const frames=this.frames[camera];if(frames.length&&at<=frames.at(-1)!.at)return;
  frames.push({at,markers:markers.map(m=>({id:m.id,corners:m.corners.map(p=>({...p}))}))});
  while(frames.length>10||frames.length>1&&at-frames[0].at>400)frames.shift();
 }
 pair(now:number){
  const a=this.frames[0],b=this.frames[1],lastA=a.at(-1),lastB=b.at(-1);
  this.lastFailure=null;
  if(!lastA||!lastB){this.lastFailure=`no frames yet from camera ${lastA?2:1}`;return null;}
  if(now-lastA.at>180||now-lastB.at>180){
   const stale=now-lastA.at>180?1:2;
   this.lastFailure=`camera ${stale} newest frame is ${Math.round(now-(stale===1?lastA:lastB).at)} ms old (limit 180)`;
   return null;
  }
  const at=Math.min(lastA.at,lastB.at);
  const sample=(frames:Frame[],camera:number)=>{
   const high=frames.findIndex(f=>f.at>=at);if(high<0)return null;
   if(frames[high].at===at)return frames[high].markers;
   if(high===0){this.lastFailure=`camera ${camera} has no frame before the pairing time`;return null;}
   const before=frames[high-1],after=frames[high];
   if(after.at-before.at>MAX_INTERPOLATION_GAP_MS){this.lastFailure=`camera ${camera} frame gap ${Math.round(after.at-before.at)} ms around the pairing time (limit ${MAX_INTERPOLATION_GAP_MS})`;return null;}
   const lerp=(m:MarkerObservation,next:MarkerObservation,t:number)=>({id:m.id,corners:m.corners.map((p,i)=>({x:p.x+(next.corners[i].x-p.x)*t,y:p.y+(next.corners[i].y-p.y)*t}))});
   if(!this.perMarker)return before.markers.flatMap(m=>{
    const next=after.markers.find(n=>n.id===m.id);if(!next||m.corners.length!==4||next.corners.length!==4)return [];
    return [lerp(m,next,(at-before.at)/(after.at-before.at))];
   });
   // Each marker between its own nearest observations on either side of the pairing time, never across a longer gap.
   const ids=[...new Set(frames.flatMap(f=>f.markers.map(m=>m.id)))];
   return ids.flatMap(id=>{
    let earlier:{at:number;marker:MarkerObservation}|undefined,later:{at:number;marker:MarkerObservation}|undefined;
    for(let i=high-1;i>=0&&!earlier;i--){const m=frames[i].markers.find(n=>n.id===id&&n.corners.length===4);if(m)earlier={at:frames[i].at,marker:m};}
    for(let i=high;i<frames.length&&!later;i++){const m=frames[i].markers.find(n=>n.id===id&&n.corners.length===4);if(m)later={at:frames[i].at,marker:m};}
    if(!earlier||!later||later.at-earlier.at>MAX_INTERPOLATION_GAP_MS)return [];
    return [lerp(earlier.marker,later.marker,(at-earlier.at)/(later.at-earlier.at))];
   });
  };
  const first=sample(a,1),second=first&&sample(b,2);
  return first&&second?{at,first,second}:null;
 }
}
