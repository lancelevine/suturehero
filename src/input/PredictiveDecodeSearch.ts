import type {MarkerObservation} from './arucoTracking';
export interface DecodeRegion {left:number;top:number;width:number;height:number;kind:'predicted'|'expanded'|'full'|'discovery';reason:string}
/** Native-pixel searches: flow-guided prediction -> expanded search -> full frame.
 * Periodic global scans discover instruments outside the current search region. */
/** While instruments are tracked, scan the whole frame for new ones this often, ms.
 * Full 1080p scans take ~100 ms and delay the tracked instrument's own decodes. */
// Full discovery pass every 1 s (build 0.201's 1.6 s was reverted at Lance's
// request: new instruments must be found quickly).
export const DISCOVERY_INTERVAL_MS=1000;
/**
 * The periodic discovery scan is split into this many overlapping tiles (2×2),
 * one per DISCOVERY_INTERVAL_MS / DISCOVERY_TILES, so a whole-frame scan's
 * 60–160 ms cost (0.116 profile) is spread out instead of stalling one decode.
 * Recovery scans (nothing tracked, repeated misses) still use the full frame.
 */
export const DISCOVERY_TILES=4;
/** Tile overlap so a marker on a tile edge is wholly inside one tile (px, at least). */
export const DISCOVERY_OVERLAP_PX=120;
/**
 * Build 0.514: an instrument that a full-frame scan could not decode (flow still tracks it, e.g.
 * seen edge-on) stops counting as a region miss until a decode finds it again. Before, every
 * later decode became another full scan (Lance's 0.510 profile: camera 2, 47 of 50 full scans
 * for "repeated region misses"). From 0.518 IDs on no instrument are ignored too. `?decodeMiss=strict` keeps the old rules.
 */
export function decodeMissForgivenRequested(search=typeof location==='undefined'?'':location.search):boolean{
 return new URLSearchParams(search).get('decodeMiss')!=='strict';
}
export class PredictiveDecodeSearch {
 /** Groups a full scan missed while hinted; not expected until decoded again (see above). */
 private undecodable=new Set<number>();
 constructor(private readonly forgiveFullMisses=decodeMissForgivenRequested()){}
 private hints=new Map<number,{marker:MarkerObservation;at:number;vx:number;vy:number}>();
 private lastFull=-Infinity;private lastDiscovery=-Infinity;private tile=0;private lastKind:DecodeRegion['kind']='full';private misses=0;private expected=new Set<number>();
 private groups:readonly (readonly number[])[]=[];private dimensions='';
 reset(){this.hints.clear();this.lastFull=-Infinity;this.lastDiscovery=-Infinity;this.tile=0;this.misses=0;this.expected.clear();this.undecodable.clear();}
 private group(id:number){const index=this.groups.findIndex(ids=>ids.includes(id));return index>=0?index:100+id;}
 plan(markers:readonly MarkerObservation[],now:number,width:number,height:number,enabled:boolean,groups:readonly (readonly number[])[]):DecodeRegion{
  const signature=width+'x'+height+JSON.stringify(groups);if(signature!==this.dimensions){this.reset();this.dimensions=signature;}
  this.groups=groups;
  // 0.518: an ID on no instrument (a misread, e.g. 37 in Lance's 12:53 recording) is never expected: flow keeps it while
  // the decoder never reads it again, so it counted as a missing instrument on every decode.
  const known=(id:number)=>!this.forgiveFullMisses||!groups.length||groups.some(ids=>ids.includes(id));
  for(const id of [...this.hints.keys()])if(!known(id))this.hints.delete(id);
  for(const marker of markers){if(!known(marker.id))continue;const previous=this.hints.get(marker.id),center=(m:MarkerObservation)=>({x:m.corners.reduce((s,p)=>s+p.x,0)/4,y:m.corners.reduce((s,p)=>s+p.y,0)/4}),a=center(marker),b=previous?center(previous.marker):a,dt=previous?now-previous.at:0;
   this.hints.set(marker.id,{marker:structuredClone(marker),at:now,vx:dt>10?(a.x-b.x)/dt:previous?.vx??0,vy:dt>10?(a.y-b.y)/dt:previous?.vy??0});}
  for(const [id,hint] of this.hints)if(now-hint.at>500)this.hints.delete(id);
  this.expected=new Set([...this.hints.keys()].map(id=>this.group(id)));
  for(const group of this.undecodable)if(!this.expected.has(group))this.undecodable.delete(group);
  const full=(reason:string):DecodeRegion=>{this.lastFull=now;this.lastKind='full';return {left:0,top:0,width,height,kind:'full',reason};};
  if(!enabled)return full('baseline selected');
  if(!this.hints.size)return full('no recent hints');
  if(this.misses>=2)return full('repeated region misses');
  if(this.lastFull===-Infinity)return full('first scan');
  if(now-Math.max(this.lastFull,this.lastDiscovery)>=DISCOVERY_INTERVAL_MS/DISCOVERY_TILES){
   const index=this.tile;this.tile=(this.tile+1)%DISCOVERY_TILES;this.lastDiscovery=now;this.lastKind='discovery';
   const overlap=Math.max(DISCOVERY_OVERLAP_PX,Math.round(Math.min(width,height)*.1));
   const tileW=Math.min(width,Math.ceil(width/2)+overlap),tileH=Math.min(height,Math.ceil(height/2)+overlap);
   return {left:(index%2)*(width-tileW),top:Math.floor(index/2)*(height-tileH),width:tileW,height:tileH,kind:'discovery',reason:`periodic discovery (tile ${index+1}/${DISCOVERY_TILES})`};
  }
  let minX=width,minY=height,maxX=0,maxY=0;
  for(const hint of this.hints.values()){
   const corners=hint.marker.corners,side=corners.reduce((sum,p,i)=>sum+Math.hypot(p.x-corners[(i+1)%4].x,p.y-corners[(i+1)%4].y),0)/4;
   const lead=Math.min(150,65+now-hint.at),dx=Math.max(-width/3,Math.min(width/3,hint.vx*lead)),dy=Math.max(-height/3,Math.min(height/3,hint.vy*lead));
   const pad=Math.max(80,side*2)*(this.misses?2:1)+Math.min(120,(now-hint.at)*.3);
   for(const p of corners){minX=Math.min(minX,p.x+Math.min(0,dx)-pad);maxX=Math.max(maxX,p.x+Math.max(0,dx)+pad);minY=Math.min(minY,p.y+Math.min(0,dy)-pad);maxY=Math.max(maxY,p.y+Math.max(0,dy)+pad);}
  }
  const left=Math.max(0,Math.floor(minX)),top=Math.max(0,Math.floor(minY)),w=Math.min(width,Math.ceil(maxX))-left,h=Math.min(height,Math.ceil(maxY))-top;
  if(w<=0||h<=0||w*h>width*height*.75)return full('region too large or invalid');
  this.lastKind=this.misses?'expanded':'predicted';
  return {left,top,width:w,height:h,kind:this.misses?'expanded':'predicted',reason:this.misses?'region miss':'flow prediction'};
 }
 result(markers:readonly MarkerObservation[]){if(this.lastKind==='discovery')return;// A discovery tile need not contain the tracked instruments: never a miss.
 const found=new Set(markers.map(m=>this.group(m.id)));
 if(this.forgiveFullMisses){
  for(const group of found)this.undecodable.delete(group);
  if(this.lastKind==='full'&&markers.length)for(const group of this.expected)if(!found.has(group))this.undecodable.add(group);
 }
 const expected=[...this.expected].filter(group=>!this.undecodable.has(group));
 this.misses=markers.length&&expected.every(group=>found.has(group))?0:this.misses+1;}
}
