import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Instrument } from '../instruments/Instrument';
import { SutureModel } from './SutureModel';
import { GRASP_REACH_MM, JAW_POINT_MM, NeedleGrasp } from './NeedleGrasp';
function setup() {
  const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
  const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
  left.root.quaternion.identity();
  needle.root.updateWorldMatrix(true,false);
  left.root.position.copy(needle.points[0].clone().applyMatrix4(needle.root.matrixWorld)).sub(new THREE.Vector3(0,0,0.05));
  const grasp=new NeedleGrasp(needle); return {needle,left,right,grasp};
}
describe('needle grasp constraint',()=>{
  it('requires closing within reach and follows the holder without a pickup jump',()=>{
    const {needle,left,right,grasp}=setup(); const before=needle.root.position.clone();
    grasp.update([left,right]); expect(grasp.candidate).toBe(left); expect(grasp.holder).toBeNull();
    left.openness=0.1; grasp.update([left,right]); expect(grasp.holder).toBe(left);
    expect(needle.root.position.distanceTo(before)).toBeLessThan(1e-8);
    left.root.position.x+=1; grasp.update([left,right]); expect(needle.root.position.x).toBeCloseTo(before.x+1);
    needle.root.updateWorldMatrix(true,false);
    const relative=left.root.matrixWorld.clone().invert().multiply(needle.root.matrixWorld);
    left.root.rotateY(0.7); grasp.update([left,right]); needle.root.updateWorldMatrix(true,false);
    const next=left.root.matrixWorld.clone().invert().multiply(needle.root.matrixWorld);
    next.elements.forEach((value,i)=>expect(value).toBeCloseTo(relative.elements[i]));
  });
  it('releases in place, permits handoff, and resets ownership',()=>{
    const {needle,left,right,grasp}=setup(); grasp.update([left,right]); left.openness=0.1; grasp.update([left,right]);
    left.openness=0.7; grasp.update([left,right]); expect(grasp.holder).toBeNull();
    const released=needle.root.position.clone(); left.root.position.x-=2; grasp.update([left,right]);
    expect(needle.root.position.distanceTo(released)).toBeLessThan(1e-8);
    right.root.quaternion.identity(); needle.root.updateWorldMatrix(true,false);right.root.position.copy(needle.points[0].clone().applyMatrix4(needle.root.matrixWorld)).sub(new THREE.Vector3(0,0,0.05));
    grasp.update([left,right]); right.openness=0.1; grasp.update([left,right]); expect(grasp.holder).toBe(right);
    grasp.reset(); expect(grasp.holder).toBeNull(); expect(needle.root.position.x).toBe(-0.3);
  });
  it('rejects distant closures and prevents two simultaneous holders',()=>{
    const {left,right,grasp}=setup(); right.root.position.set(3,3,3);
    grasp.update([left,right]); right.openness=0; grasp.update([left,right]); expect(grasp.holder).toBeNull();
    right.root.position.copy(left.root.position); right.root.quaternion.copy(left.root.quaternion); right.openness=0.65;
    grasp.update([left,right]); left.openness=right.openness=0; grasp.update([left,right]); expect(grasp.holder).toBe(left);
  });
});
it('stages a forceps grip at the exposed tip and transfers only when the driver opens',()=>{
  const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
  const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
  const tip=needle.getTipPose().position;
  for(const tool of [left,right]) { tool.root.quaternion.identity(); tool.root.position.copy(tip).add(new THREE.Vector3(0,0,-0.05)); }
  const grasp=new NeedleGrasp(needle); grasp.update([right,left]); right.openness=0.1; grasp.update([right,left]);
  expect(grasp.holder).toBe(right);
  grasp.update([left,right],true); left.openness=0.1; grasp.update([left,right],true);
  expect(grasp.receiver).toBe(left); expect(grasp.holder).toBe(right);
  const before=needle.root.position.clone(); right.openness=0.7; grasp.update([left,right],true);
  expect(grasp.holder).toBe(left); expect(grasp.receiver).toBeNull(); expect(needle.root.position.distanceTo(before)).toBeLessThan(1e-8);
});
it('accepts an approximate forceps approach with closed jaws and cancels a grip moved out of reach',()=>{
  const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
  const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
  const tip=needle.getTipPose().position;
  right.root.quaternion.identity(); right.root.position.copy(tip).add(new THREE.Vector3(0,0,-0.05));
  const grasp=new NeedleGrasp(needle); grasp.update([right,left]); right.openness=0.1; grasp.update([right,left]);
  left.root.position.copy(tip).add(new THREE.Vector3(0.18,0.08,0)).sub(new THREE.Vector3(0,0,0.05).applyQuaternion(left.root.quaternion));
  left.openness=0.1; grasp.update([left,right],true); expect(grasp.receiver).toBe(left);
  left.root.position.x+=1; grasp.update([left,right],true); expect(grasp.receiver).toBeNull();
  right.openness=0.7; grasp.update([left,right],true); expect(grasp.holder).toBeNull();
});
it('selects distinct body attachment points and keeps the selected point through handoff',()=>{
  const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
  const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
  right.root.quaternion.identity(); right.root.position.copy(needle.getPointAt(0.3)).add(needle.root.position).sub(new THREE.Vector3(0,0,0.05));
  const grasp=new NeedleGrasp(needle); right.openness=0.1; grasp.attach(right);
  const align=(fraction:number)=>{
    needle.root.updateWorldMatrix(true,false); left.root.quaternion.identity();
    left.root.position.copy(needle.getPointAt(fraction)).applyMatrix4(needle.root.matrixWorld).sub(new THREE.Vector3(0,0,0.05));
  };
  align(0.55); grasp.update([left,right],true); const first=grasp.candidatePoint!.clone();
  align(0.85); grasp.update([left,right],true); const second=grasp.candidatePoint!.clone();
  expect(first.distanceTo(second)).toBeGreaterThan(0.15);
  left.openness=0.1; grasp.update([left,right],true); expect(grasp.receiverPoint!.distanceTo(second)).toBeLessThan(1e-8);
  const before=needle.root.position.clone(); right.openness=0.7; grasp.update([left,right],true);
  expect(grasp.holder).toBe(left); expect(grasp.heldPoint!.distanceTo(second)).toBeLessThan(1e-8);
  expect(needle.root.position.distanceTo(before)).toBeLessThan(1e-8);
  needle.root.updateWorldMatrix(true,false); left.root.updateWorldMatrix(true,false);
  const actual=grasp.heldPoint!.clone().applyMatrix4(needle.root.matrixWorld);
  expect(actual.distanceTo(left.root.localToWorld(new THREE.Vector3(0,0,0.05)))).toBeLessThan(1e-8);
});
it('keeps repeated absolute guided poses stable even below the free-motion floor',()=>{
 const {needle,right,grasp}=setup();right.openness=.1;grasp.attach(right);
 const pose=new THREE.Matrix4().compose(new THREE.Vector3(.2,.05,-.1),new THREE.Quaternion().setFromEuler(new THREE.Euler(.4,.7,1)),new THREE.Vector3(1,1,1));
 grasp.placeHeldNeedle(pose);grasp.update([right]);const root=right.root.matrixWorld.clone();
 for(let i=0;i<1000;i++){
  right.update({translation:[1,1,1],rotation:[1,1,1],jaw:0},.05,true);
  grasp.placeHeldNeedle(pose);grasp.update([right]);
 }
 needle.root.updateWorldMatrix(true,false);right.root.updateWorldMatrix(true,false);
 for(let i=0;i<16;i++){expect(needle.root.matrixWorld.elements[i]).toBeCloseTo(pose.elements[i],10);expect(right.root.matrixWorld.elements[i]).toBeCloseTo(root.elements[i],10);}
 expect(right.root.scale.distanceTo(new THREE.Vector3(1,1,1))).toBeLessThan(1e-10);
});
describe('metric reach with measured stereo tips',()=>{
  const UNITS_PER_MM=0.02;
  /** Places the left tool so its jaw point (3 mm up the +Z shaft from the tip) is `offsetMm` from the needle's first point along x. */
  function place(offsetMm:number){
    const {needle,left,right,grasp}=setup();grasp.setMetricReach(UNITS_PER_MM);
    needle.root.updateWorldMatrix(true,false);
    const target=needle.points[0].clone().applyMatrix4(needle.root.matrixWorld);
    left.root.position.copy(target).add(new THREE.Vector3(offsetMm*UNITS_PER_MM,0,-JAW_POINT_MM*UNITS_PER_MM));
    return {left,right,grasp};
  }
  it('picks up within GRASP_REACH_MM of the jaw point and not beyond',()=>{
    const near=place(GRASP_REACH_MM-1);near.grasp.update([near.left,near.right]);
    expect(near.grasp.candidate).toBe(near.left);
    near.left.openness=0.1;near.grasp.update([near.left,near.right]);expect(near.grasp.holder).toBe(near.left);
    const far=place(GRASP_REACH_MM+1);far.grasp.update([far.left,far.right]);
    expect(far.grasp.candidate).toBeNull();
    far.left.openness=0.1;far.grasp.update([far.left,far.right]);expect(far.grasp.holder).toBeNull();
  });
  it('restores the scene-unit reach when metric reach is cleared',()=>{
    const {left,right,grasp}=setup();grasp.setMetricReach(UNITS_PER_MM);grasp.setMetricReach(null);
    grasp.update([left,right]);expect(grasp.candidate).toBe(left);
  });
});
describe('pickup grace',()=>{
  it('picks up when the jaws close just after jitter carried the needle out of reach',()=>{
    let now=0; const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
    const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
    needle.root.updateWorldMatrix(true,false);
    const grasp=new NeedleGrasp(needle,()=>now,true); grasp.setMetricReach(1/27);
    const point=needle.points[3].clone().applyMatrix4(needle.root.matrixWorld);
    const place=(offsetMm:number)=>{left.root.position.copy(point).sub(new THREE.Vector3(0,0,JAW_POINT_MM/27)).add(new THREE.Vector3(0,offsetMm/27,0));left.root.updateWorldMatrix(true,false);};
    place(2); grasp.update([left,right]); expect(grasp.candidate).toBe(left);
    now=100; place(GRASP_REACH_MM+1); left.openness=0.1; grasp.update([left,right]);
    expect(grasp.holder).toBe(left);
  });
  it('does not pick up after the grace time, nor with grace switched off',()=>{
    for(const [enabled,closeAt] of [[true,400],[false,100]] as const){
      let now=0; const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
      const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
      needle.root.updateWorldMatrix(true,false);
      const grasp=new NeedleGrasp(needle,()=>now,enabled); grasp.setMetricReach(1/27);
      const point=needle.points[3].clone().applyMatrix4(needle.root.matrixWorld);
      const place=(offsetMm:number)=>{left.root.position.copy(point).sub(new THREE.Vector3(0,0,JAW_POINT_MM/27)).add(new THREE.Vector3(0,offsetMm/27,0));left.root.updateWorldMatrix(true,false);};
      place(2); grasp.update([left,right]);
      now=closeAt; place(GRASP_REACH_MM+1); left.openness=0.1; grasp.update([left,right]);
      expect(grasp.holder).toBeNull();
    }
  });
});
it('gives the forceps handoff the same short grace as pickup',()=>{
  for(const enabled of [true,false]){
    let now=0; const needle=new SutureModel(); const left=new Instrument('left',0); const right=new Instrument('right',0);
    const scene=new THREE.Scene(); scene.add(needle.root,left.root,right.root);
    const tip=needle.getTipPose().position;
    right.root.quaternion.identity(); right.root.position.copy(tip).add(new THREE.Vector3(0,0,-0.05));
    const grasp=new NeedleGrasp(needle,()=>now,enabled); grasp.update([right,left]); right.openness=0.1; grasp.update([right,left]);
    const place=(offset:number)=>{left.root.position.copy(tip).add(new THREE.Vector3(offset,0,0)).sub(new THREE.Vector3(0,0,0.05).applyQuaternion(left.root.quaternion));};
    left.openness=0.7; place(0.1); grasp.update([left,right],true); expect(grasp.candidate).toBe(left);
    now=100; place(0.3); left.openness=0.1; grasp.update([left,right],true);
    expect(grasp.receiver).toBe(enabled?left:null);
    if(enabled){ place(0.32); grasp.update([left,right],true); expect(grasp.receiver).toBe(left); right.openness=0.7; grasp.update([left,right],true); expect(grasp.holder).toBe(left); }
  }
});
