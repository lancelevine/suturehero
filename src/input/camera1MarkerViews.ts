// Views of camera 1's current markers: when each was last confirmed (flow or decode) and
// decoded, which are still live, and which are verified for face-overlap checks.
// Moved out of src/tracking.ts (2026-12-12) unchanged.
import type {MarkerObservation} from './arucoTracking';
import type {Camera1MarkerState} from './camera1Frames';
import type {TrackerType} from './prismPose';
import {selectVerifiedMarkers} from './verifiedMarkers';

/** A marker counts as live this long after it was last confirmed by flow or decode (ms). */
export const MARKER_LIVE_MS=140;
/** Decode age within which two faces of one ring count as overlapping (ms). */
const OVERLAP_DECODE_MS=220;

export type Camera1MarkerViewDeps={
 cam1:Camera1MarkerState;
 markerGroups:()=>Record<string,readonly number[]>;
 trackerType:()=>TrackerType;
};

export function createCamera1MarkerViews({cam1,markerGroups,trackerType}:Camera1MarkerViewDeps){
 const markerLastConfirmed=new Map<number,number>();
 const markerLastDecoded=new Map<number,number>();
 const markerAge=(id:number,now=performance.now())=>now-(markerLastConfirmed.get(id)??-Infinity);
 const liveMarkers=():MarkerObservation[]=>cam1.observations.filter(m=>markerAge(m.id)<=MARKER_LIVE_MS);
 /** Live markers of these IDs whose identity was decoded within `maxAgeMs` (flow-only outlines excluded). */
 const recentlyDecodedMarkers=(ids:readonly number[],maxAgeMs:number)=>liveMarkers().filter(m=>ids.includes(m.id)&&performance.now()-(markerLastDecoded.get(m.id)??-Infinity)<maxAgeMs);
 const verifiedMarkers=()=>selectVerifiedMarkers(liveMarkers(),markerGroups(),trackerType(),markerLastDecoded,performance.now(),OVERLAP_DECODE_MS);
 function pruneMarkers(){
  cam1.observations=cam1.observations.filter(m=>markerAge(m.id)<=MARKER_LIVE_MS);
 }
 return {markerLastConfirmed,markerLastDecoded,markerAge,liveMarkers,recentlyDecodedMarkers,pruneMarkers,verifiedMarkers};
}
