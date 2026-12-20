import type {StrandObstacle} from '../suture/ThreadStrand';
import { CONTACT_MARGIN_Z, PAD_CONTACT_HALF_WIDTH, PAD_HALF_LENGTH } from './padGeometry';
/** Approximate pad contact, including its outer sides. The incision route is
 * handled by pinned material guides; this contact retains the existing top. */
/** `topBound`: optional cheap value never below `topAt` (skips the surface lookup for points above it). */
export function skinThreadContact(topAt:(p:import('three').Vector3)=>number=()=>.423,padOffsetZ=()=>0,topBound?:(p:import('three').Vector3)=>number):StrandObstacle{
 return (points,previous,pinned)=>{
  for(let i=0;i<points.length;i++){
   if(pinned.has(i))continue;
   const p=points[i],old=previous[i],dx=PAD_CONTACT_HALF_WIDTH-Math.abs(p.x),dz=PAD_HALF_LENGTH+CONTACT_MARGIN_Z-Math.abs(p.z+padOffsetZ());
   // The surface height is costly (stitch field); only points over the pad need it.
   if(dx<0||dz<0||p.y<.04)continue;
   if(topBound&&p.y>topBound(p))continue;
   const dy=topAt(p)-p.y;
   if(dy<0)continue;
   if(dy<=dx&&dy<=dz){
    p.y+=dy;old.y=p.y;old.x+=(p.x-old.x)*.18;old.z+=(p.z-old.z)*.18;
   }else if(dx<dz){const correction=Math.sign(p.x)*dx;p.x+=correction;old.x=p.x;}
   else {const correction=Math.sign(p.z+padOffsetZ())*dz;p.z+=correction;old.z=p.z;}
  }
 };
}
