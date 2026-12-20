import type {StrandObstacle} from './ThreadStrand';
import * as THREE from 'three';
import type { Instrument } from '../instruments/Instrument';
import { closestSegments } from './StrandContact';
import { THREAD_RADIUS } from './threadMaterial';
import {MaterialOpening} from './MaterialOpening';
import {driverHandleCapsules,driverHandleContactRequested} from './driverHandleCapsules';
/** Writes the box (min x,y,z, max x,y,z) around two points at `out[at]` (plain comparisons: Math.min/max with several arguments were a hot spot). */
function writeSpan(out:Float64Array,at:number,p:THREE.Vector3,q:THREE.Vector3){
  out[at]=p.x<q.x?p.x:q.x;out[at+1]=p.y<q.y?p.y:q.y;out[at+2]=p.z<q.z?p.z:q.z;
  out[at+3]=p.x>q.x?p.x:q.x;out[at+4]=p.y>q.y?p.y:q.y;out[at+5]=p.z>q.z?p.z:q.z;
}
/** Writes at `out[at]` the box covering two point boxes of `points` (a segment's swept box is exactly its two points' swept boxes). */
function joinSpans(out:Float64Array,at:number,points:Float64Array,first:number,second:number){
  for(let k=0;k<3;k++){
    const a=points[first+k],b=points[second+k];out[at+k]=a<b?a:b;
    const c=points[first+3+k],d=points[second+3+k];out[at+3+k]=c>d?c:d;
  }
}
/** Whether the box at `spans[at]` overlaps `box` (as Box3.intersectsBox). */
function spanHits(spans:Float64Array,at:number,box:THREE.Box3){
  return !(spans[at+3]<box.min.x||spans[at]>box.max.x||spans[at+4]<box.min.y||spans[at+1]>box.max.y||spans[at+5]<box.min.z||spans[at+2]>box.max.z);
}
/**
 * Knot strands collide with the forceps' whole arms (0.514 opt-in; default since 0.532, once closed-loop tying
 * scripts and the arm exemptions let every tying test pass). `?knotForcepsShaft=0` restores tip-only contact.
 */
/** Exemption key for one forceps' arm capsules only (beyond the tip section), used by free tying (0.532). */
export function forcepsArmExemptionKey(toolId:string){return `${toolId}:arm`;}
export function knotForcepsShaftRequested(search=typeof location==='undefined'?'':location.search){return new URLSearchParams(search).get('knotForcepsShaft')!=='0';}
/** Capsules per forceps prong beyond the tip section with `forcepsShaft` (each follows the prong's bow). */
export const FORCEPS_SHAFT_SEGMENTS=4;
/** Read once: the realistic driver's handle capsules (driverHandleCapsules.ts, 0.522) unless `?driverHandleContact=off`. */
const DRIVER_HANDLE_CONTACT=driverHandleContactRequested();
/** `handle`: thread-only part (the realistic driver's box lock, shanks and rings); the driver's own skin/obstacle limits skip it. */
interface Capsule {key:string;toolId:string;driver:boolean;handle?:boolean;forcepsArm?:boolean;a:THREE.Vector3;b:THREE.Vector3;oldA:THREE.Vector3;oldB:THREE.Vector3;radius:number;bounds:THREE.Box3}
/** Substep-interpolated, conservatively sampled swept segment/capsule contact. Instrument bodies remain kinematic. */
export class InstrumentThreadContact {
  private capsules:Capsule[]=[];
  /** The instrument capsules from the last `configure` (read-only; used by the thread-catching check, 2026-12-01). */
  get shapes():ReadonlyArray<Readonly<Pick<Capsule,'toolId'|'a'|'b'|'radius'>>>{return this.capsules;}
  /** Metal still occupying a passed loop delays retention until it slips free. */
  supportsOpening(toolId:string,points:readonly THREE.Vector3[],normal:THREE.Vector3){
    const opening=new MaterialOpening(points,normal);
    return this.capsules.some(c=>c.toolId===toolId&&opening.intersectsCapsule(c.a,c.b,c.radius));
  }
  /**
   * `forcepsShaft` (needle thread since 0.508; knot strands since 0.532, `?knotForcepsShaft=0` turns it off): the forceps prongs collide along their whole
   * length, not only the tip section, so thread can be wrapped around the forceps' arms.
   */
  configure(tools:readonly Instrument[],preserveSweep=false,forcepsShaft=false,handleContact=DRIVER_HANDLE_CONTACT) {
    // Each part's sweep starts where the same part was last time: matched by tool, kind (handle or not) and order,
    // so switching the handle capsules on or off (free tying, 0.522) never pairs a jaw with a shank.
    const last=new Map(this.capsules.map(c=>[c.key,c]));this.capsules=[];
    for(const tool of tools) {
      tool.root.updateWorldMatrix(true,false);
      let parts=0,handles=0;
      const add=(a:THREE.Vector3,b:THREE.Vector3,radius:number,handle=false,forcepsArm=false)=>{
        a.applyMatrix4(tool.root.matrixWorld);b.applyMatrix4(tool.root.matrixWorld);
        const key=`${tool.id}:${handle?'h'+handles++:'p'+parts++}`;
        const prior=last.get(key);
        const oldA=prior?(preserveSweep?prior.oldA:prior.a).clone():a.clone(),oldB=prior?(preserveSweep?prior.oldB:prior.b).clone():b.clone();
        this.capsules.push({key,toolId:tool.id,driver:tool.kind==='needle-driver',a,b,oldA,oldB,radius:radius+THREAD_RADIUS,bounds:new THREE.Box3().setFromPoints([a,b,oldA,oldB]).expandByScalar(radius+THREAD_RADIUS),...(handle?{handle}:{}),...(forcepsArm?{forcepsArm}:{})});
      };
      if(tool.kind==='needle-driver'){
        add(new THREE.Vector3(0,0,.3),new THREE.Vector3(0,0,tool.driverStyle==='castro'?1.35:2.9),tool.driverStyle==='castro'?.055:.077);
        if(tool.driverStyle==='castro')for(const side of [-1,1])add(new THREE.Vector3(side*.07,0,1.35),new THREE.Vector3(side*.15,0,2.75),.05);
        else if(tool.realistic&&handleContact)for(const part of driverHandleCapsules())add(part.a.clone(),part.b.clone(),part.radius,true);
      }
      for(const side of [-1,1]) {
        if(tool.kind==='forceps') {
          const at=(t:number)=>new THREE.Vector3(side*(tool.openness*0.18*(1-t)+0.085*Math.sin(Math.PI*t)+(0.045+0.05*Math.sin(Math.PI*t))/2),0,t*3.1);
          add(at(0),at(0.15),0.045);
          if(forcepsShaft)for(let k=0;k<FORCEPS_SHAFT_SEGMENTS;k++){const from=.15+.85*k/FORCEPS_SHAFT_SEGMENTS,to=.15+.85*(k+1)/FORCEPS_SHAFT_SEGMENTS;add(at(from),at(to),0.045,false,true);}
          continue;
        }
        const pivot=new THREE.Vector3(side*(tool.driverStyle==='castro'?.025:.035),0,0.35);
        const tip=new THREE.Vector3(0,0,-0.42).applyAxisAngle(new THREE.Vector3(0,1,0),side*tool.openness*0.35).add(pivot);
        add(pivot,tip,tool.jawRadius);
      }
    }
  }
  /** Permit shallow skin overlap while preserving an exterior thread gap.
   * Forceps jaws remain available for tissue grasps. */
  constrainDriverToSurface(tool:Instrument,surfaceAt:(p:THREE.Vector3)=>number,overlap=.04) {
    if(tool.kind!=='needle-driver')return false;
    let lift=-Infinity;
    for(const capsule of this.capsules)if(capsule.toolId===tool.id&&!capsule.handle){
      const steps=Math.max(1,Math.ceil(capsule.a.distanceTo(capsule.b)/0.06));
      for(let i=0;i<=steps;i++){
        const center=capsule.a.clone().lerp(capsule.b,i/steps);
        let surface=surfaceAt(center);
        // Include the capsule footprint when it straddles a pad/tray edge.
        for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]])surface=Math.max(surface,surfaceAt(center.clone().add(new THREE.Vector3(x*capsule.radius,0,z*capsule.radius))));
        lift=Math.max(lift,surface+capsule.radius+0.002-center.y-(surface>=0.4?overlap:0));
      }
    }
    if(lift>0){tool.root.position.y+=lift;tool.root.updateWorldMatrix(true,false);}
    return lift>=-0.001;
  }
  /** Project a driver against profile-specific walls instead of a top-only height. */
  constrainDriverToObstacle(tool:Instrument,obstacle:(radius:number)=>StrandObstacle){
    if(tool.kind!=='needle-driver')return false;
    const origin=tool.root.position.clone(),point=new THREE.Vector3(),old=new THREE.Vector3(),before=new THREE.Vector3(),deepest=new THREE.Vector3();
    const points=[point],previous=[old],pins=new Set<number>();let changed=false;
    for(let iteration=0;iteration<3;iteration++){
      deepest.set(0,0,0);
      for(const capsule of this.capsules)if(capsule.toolId===tool.id&&!capsule.handle){
        const project=obstacle(capsule.radius-THREAD_RADIUS+.002),steps=Math.ceil(capsule.a.distanceTo(capsule.b)/Math.max(.03,capsule.radius));
        for(let i=0;i<=steps;i++){
          const t=i/steps;point.copy(capsule.a).lerp(capsule.b,t).add(tool.root.position).sub(origin);before.copy(point);
          old.copy(capsule.oldA).lerp(capsule.oldB,t);project(points,previous,pins);point.sub(before);
          if(point.lengthSq()>deepest.lengthSq())deepest.copy(point);
        }
      }
      if(deepest.lengthSq()<1e-12)break;
      tool.root.position.add(deepest);changed=true;
    }
    if(changed)tool.root.updateWorldMatrix(true,false);return changed;
  }
  /** A small local indentation gives exterior wraps room below a driver
   * that is allowed to overlap skin. The tray/floor keep their full support. */
  supportAt(point:THREE.Vector3,surfaceAt:(p:THREE.Vector3)=>number){
    const surface=surfaceAt(point);
    if(surface<0.4)return surface;
    for(const capsule of this.capsules){
      if(!capsule.driver||capsule.handle)continue;
      // Outside the part's footprint (its bounds already include its radius): the test below fails.
      const box=capsule.bounds;
      if(point.x<box.min.x-0.02||point.x>box.max.x+0.02||point.z<box.min.z-0.02||point.z>box.max.z+0.02)continue;
      const a=capsule.a,b=capsule.b,dx=b.x-a.x,dz=b.z-a.z;
      const t=THREE.MathUtils.clamp(((point.x-a.x)*dx+(point.z-a.z)*dz)/Math.max(1e-10,dx*dx+dz*dz),0,1);
      const x=a.x+t*dx,z=a.z+t*dz,y=a.y+t*(b.y-a.y);
      if(Math.hypot(point.x-x,point.z-z)<=capsule.radius+0.02 && y-capsule.radius<surface)
        return Math.min(surface,Math.max(surface-0.04,y-capsule.radius-0.002));
    }
    return surface;
  }
  /** A held point cannot be kinematically pulled through the other instrument. */
  constrainGrip(toolId:string,start:THREE.Vector3,target:THREE.Vector3) {
    const point=target.clone();
    this.resolve([point],[start.clone()],new Set(),{from:0,to:1,start:[start]},new Map([[toolId,new Set([0])]]));
    return point;
  }
  resolve=(points:THREE.Vector3[],previous:THREE.Vector3[],pinned:ReadonlySet<number>,time:{from:number;to:number;start?:readonly THREE.Vector3[]}={from:0,to:1},gripExemptions?:ReadonlyMap<string,ReadonlySet<number>>)=>{
    const start=time.start??previous;
    // Each point's and segment's swept box (now and at the step start), kept current as
    // corrections move points: the same overlap tests as before, computed once per call
    // instead of once per instrument part.
    const count=points.length;
    const pointSpans=new Float64Array(count*6),segmentSpans=new Float64Array(Math.max(0,count-1)*6);
    const fillPoint=(i:number)=>writeSpan(pointSpans,i*6,start[i],points[i]);
    const fillSegment=(i:number)=>joinSpans(segmentSpans,i*6,pointSpans,i*6,i*6+6);
    for(let i=0;i<count;i++)fillPoint(i);
    for(let i=0;i<count-1;i++)fillSegment(i);
    const refreshSpans=(index:number)=>{
      fillPoint(index);
      if(index>0)fillSegment(index-1);
      if(index<count-1)fillSegment(index);
    };
    const correct=(index:number,normal:THREE.Vector3,depth:number)=>{
      if(pinned.has(index) || depth<=0)return;
      const velocity=points[index].clone().sub(previous[index]);
      const correction=normal.clone().multiplyScalar(Math.min(0.5,depth));
      points[index].add(correction);previous[index].add(correction);
      refreshSpans(index);
      // Remove inward velocity instead of letting it hammer the collider on
      // every subsequent substep. Preserve tangential motion along the shaft.
      const inward=velocity.dot(normal);if(inward<0)previous[index].addScaledVector(normal,inward);
    };
    // The whole thread's span (now and at the step start): an instrument part that misses it
    // misses every point and segment test below, so it is skipped without them (same result).
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
    for(const list of [points,start])for(const p of list){
      if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.y<minY)minY=p.y;if(p.y>maxY)maxY=p.y;if(p.z<minZ)minZ=p.z;if(p.z>maxZ)maxZ=p.z;
    }
    for(const capsule of this.capsules) {
      const box=capsule.bounds;
      if(maxX<box.min.x||minX>box.max.x||maxY<box.min.y||minY>box.max.y||maxZ<box.min.z||minZ>box.max.z)continue;
      const a=capsule.oldA.clone().lerp(capsule.a,time.to),b=capsule.oldB.clone().lerp(capsule.b,time.to);
      const oldA=capsule.oldA.clone().lerp(capsule.a,time.from),oldB=capsule.oldB.clone().lerp(capsule.b,time.from);
      const armKey=forcepsArmExemptionKey(capsule.toolId);
      const exempt=gripExemptions?.get(capsule.forcepsArm&&gripExemptions.has(armKey)?armKey:capsule.toolId),axis=b.clone().sub(a);
      // Per-part constants and scratch vectors for the point loop (same arithmetic as before, fewer allocations).
      const axisLengthSq=Math.max(1e-10,axis.lengthSq()),oldAxis=oldB.clone().sub(oldA),oldAxisLengthSq=Math.max(1e-10,oldAxis.lengthSq());
      const scratch=new THREE.Vector3(),c=new THREE.Vector3(),oldNormal=new THREE.Vector3();
      for(let i=0;i<points.length;i++) {
        if(!spanHits(pointSpans,i*6,capsule.bounds))continue;
        if(pinned.has(i) || exempt?.has(i))continue;
        c.copy(a).addScaledVector(axis,THREE.MathUtils.clamp(scratch.copy(points[i]).sub(a).dot(axis)/axisLengthSq,0,1));
        let normal=points[i].clone().sub(c),distance=normal.length();
        const fraction=THREE.MathUtils.clamp(scratch.copy(start[i]).sub(oldA).dot(oldAxis)/oldAxisLengthSq,0,1);
        oldNormal.copy(start[i]).sub(scratch.copy(oldA).addScaledVector(oldAxis,fraction));
        if(oldNormal.length()>=capsule.radius && oldNormal.dot(normal)<capsule.radius*capsule.radius) {
          const motion=start[i].distanceTo(points[i])+oldA.distanceTo(a);
          const samples=Math.min(32,Math.max(1,Math.ceil(motion/(capsule.radius*0.35))));
          for(let n=1;n<=samples;n++) {
            const t=n/samples,point=start[i].clone().lerp(points[i],t),ca=oldA.clone().lerp(a,t),cb=oldB.clone().lerp(b,t),delta=cb.sub(ca);
            const k=THREE.MathUtils.clamp(point.clone().sub(ca).dot(delta)/Math.max(1e-10,delta.lengthSq()),0,1);
            if(point.distanceTo(ca.addScaledVector(delta,k))<capsule.radius) {
              normal=oldNormal.normalize();c.copy(a).lerp(b,fraction);distance=points[i].clone().sub(c).dot(normal);break;
            }
          }
        }
        if(distance>=capsule.radius)continue;
        if(normal.lengthSq()<1e-12)normal.set(1,0,0);else normal.normalize();
        correct(i,normal,capsule.radius+0.002-distance);
      }
      // Segment interiors matter for sparse/temporarily stretched edges. Fine
      // particles have enough radial clearance to keep their chords outside.
      for(let i=0;i<points.length-1;i++) {
        // Cheapest test first (same result): the swept box, then exemptions and the segment length.
        if(!spanHits(segmentSpans,i*6,capsule.bounds))continue;
        if(exempt?.has(i) || exempt?.has(i+1) || points[i].distanceToSquared(points[i+1])<(capsule.radius*0.5)**2)continue;
        let hit=closestSegments(points[i],points[i+1],a,b),normal=hit.p.clone().sub(hit.q),distance=normal.length();
        const old=closestSegments(start[i],start[i+1],oldA,oldB),oldNormal=old.p.clone().sub(old.q);
        if(oldNormal.length()>=capsule.radius && oldNormal.dot(normal)<capsule.radius*capsule.radius) {
          const motion=Math.max(start[i].distanceTo(points[i]),start[i+1].distanceTo(points[i+1]))+oldA.distanceTo(a);
          const samples=Math.min(32,Math.max(1,Math.ceil(motion/(capsule.radius*0.35))));
          for(let n=1;n<=samples;n++) {
            const t=n/samples,sweep=closestSegments(start[i].clone().lerp(points[i],t),start[i+1].clone().lerp(points[i+1],t),oldA.clone().lerp(a,t),oldB.clone().lerp(b,t));
            if(sweep.p.distanceTo(sweep.q)<capsule.radius) {
              normal=oldNormal.normalize();hit={...sweep,p:points[i].clone().lerp(points[i+1],sweep.s),q:a.clone().lerp(b,sweep.t)};
              distance=hit.p.clone().sub(hit.q).dot(normal);break;
            }
          }
        }
        if(distance>=capsule.radius)continue;
        if(normal.lengthSq()<1e-12)normal.crossVectors(axis,points[i+1].clone().sub(points[i]));
        if(normal.lengthSq()<1e-12)normal.set(1,0,0);else normal.normalize();
        for(let n=0;n<2;n++)correct(i+n,normal,capsule.radius-points[i+n].clone().sub(hit.q).dot(normal));
      }
    }
  };
}
/** Contact-local winding, not an inferred knot topology or security score. */
export function shaftWinding(points:readonly THREE.Vector3[],driverWorld:THREE.Matrix4) {
  const inverse=driverWorld.clone().invert();let angle=0;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1].clone().applyMatrix4(inverse),b=points[i].clone().applyMatrix4(inverse);
    const near=(p:THREE.Vector3)=>p.z>=-.07 && p.z<=2.9 && Math.hypot(p.x,p.y)>=.025 && Math.hypot(p.x,p.y)<=.4;
    if(!near(a)||!near(b))continue;
    const delta=Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x);
    angle+=Math.atan2(Math.sin(delta),Math.cos(delta));
  }
  return angle/(Math.PI*2);
}
