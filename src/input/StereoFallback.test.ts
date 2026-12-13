import {expect,it} from 'vitest';
import {Quaternion,Vector3} from 'three';
import {HANDOFF_CATCH_UP_S,STEREO_MAX_AGE_MS,StereoFallback,stereoHandoffKeepsMotion,type MonoView} from './StereoFallback';
const pose=(z:number,at:number,x=0)=>({position:new Vector3(x,0,z),quaternion:new Quaternion(),at});
const view=(camera:0|1,z:number,at:number,x=0):MonoView=>({...pose(z,at,x),camera,axis:new Vector3(0,0,1)});
it('continues lateral movement while holding depth, then introduces approximate depth',()=>{
 const f=new StereoFallback(false);f.update(pose(800,0),[view(0,700,0)],0);
 const a=f.update(undefined,[view(0,750,120,30)],120)!;
 expect(a.position.toArray()).toEqual([0,0,800]);expect(a.source).toBe('camera1');
 let b=a;for(let t=220;t<1600;t+=100)b=f.update(undefined,[view(0,750,t,50)],t)!;
 expect(b.position.x).toBe(20);expect(b.position.z).toBeGreaterThan(848);
});
it('hands off between cameras without transferring their pose bias',()=>{
 const f=new StereoFallback();f.update(pose(800,0),[view(0,700,0),view(1,1100,0)],0);
 const a=f.update(undefined,[view(1,1100,120,20)],120)!;
 expect(a.source).toBe('camera2');expect(a.position.toArray()).toEqual([0,0,800]);
 const b=f.update(undefined,[view(0,720,240,70)],240)!;
 expect(b.position.distanceTo(a.position)).toBeLessThan(1e-8);
 const c=f.update(undefined,[view(0,720,280,90)],280)!;expect(c.position.x).toBe(20);
});
it('blends stereo recovery and never publishes when both cameras are lost',()=>{
 const f=new StereoFallback();f.update(pose(800,0),[view(0,700,0)],0);
 const a=f.update(undefined,[view(0,700,120,40)],120)!;
 const b=f.update(pose(900,140,100),[view(0,700,140,40)],140)!;
 expect(b.position.distanceTo(a.position)).toBeLessThan(20);
 let c=b;for(let t=160;t<1600;t+=20)c=f.update(pose(900,t,100),[view(0,700,t,40)],t)!;
 expect(c.position.distanceTo(new Vector3(100,0,900))).toBeLessThan(.1);
 expect(f.update(undefined,[],2000)).toBeNull();
});
it('holds depth along the remaining camera axis and maintains rotation continuity',()=>{
 const f=new StereoFallback(false),v=view(1,1000,0);v.axis.set(1,0,0);v.quaternion.setFromAxisAngle(new Vector3(0,1,0),1);
 f.update(pose(800,0),[v],0);
 const changed={...v,position:new Vector3(30,20,1000),at:120,quaternion:v.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),.2))};
 const a=f.update(undefined,[changed],120)!;expect(a.position.toArray()).toEqual([0,0,800]);expect(a.quaternion.angleTo(new Quaternion())).toBe(0);
 const continued={...changed,position:new Vector3(30,35,1000),at:160,quaternion:v.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),.35))};
 const b=f.update(undefined,[continued],160)!;expect(b.position.toArray()).toEqual([0,15,800]);expect(b.quaternion.angleTo(new Quaternion())).toBeCloseTo(.15);
});

it('takes each new stereo sample once and holds it until the next',()=>{
 const f=new StereoFallback(),stereo=pose(800,0);
 f.update(stereo,[view(0,700,0)],0);
 expect(f.update(stereo,[view(0,700,60,30)],60)!.position.x).toBe(0);
 // Delayed but within STEREO_MAX_AGE_MS (80 and 95 ms old).
 const delayed=f.update(pose(820,80,40),[view(0,720,160,40)],160)!;
 expect(delayed.source).toBe('stereo');expect(delayed.position.x).toBe(40);
 expect(f.update(pose(820,80,40),[view(0,720,175,60)],175)!.position.x).toBe(40);
});

it('holds rotation through single-marker noise and flips, but follows a clear turn',()=>{
 const f=new StereoFallback();f.update(pose(800,0),[view(0,700,0)],0);
 const turned=(deg:number,at:number)=>{const v=view(0,700,at);v.quaternion.setFromAxisAngle(new Vector3(0,1,0),deg*Math.PI/180);return v;};
 expect(f.update(undefined,[turned(2,100)],100)!.quaternion.angleTo(new Quaternion())).toBe(0);
 expect(f.update(undefined,[turned(60,140)],140)!.quaternion.angleTo(new Quaternion())).toBe(0);
 expect(f.update(undefined,[turned(12,180)],180)!.quaternion.angleTo(new Quaternion())*180/Math.PI).toBeCloseTo(12,4);
});

it('holds the stereo pose exactly while single-camera views only jitter',()=>{
 const f=new StereoFallback();f.update(pose(800,0),[view(0,700,0)],0);
 let out;for(let t=100;t<1500;t+=50)out=f.update(undefined,[view(0,700+(t%100?25:-25),t,t%100?3:-3)],t)!;
 expect(out!.position.toArray()).toEqual([0,0,800]);
});

it('holds the stereo pose between stereo samples',()=>{
 const f=new StereoFallback(),stereo=pose(800,0);
 f.update(stereo,[view(0,700,0)],0);
 expect(f.update(stereo,[view(0,700,40,3)],40)!.position.x).toBe(0);
 expect(f.update(stereo,[view(0,700,80,30)],80)!.position.x).toBe(0);
});

it('enters monocular fallback without applying accumulated motion as a one-frame jump',()=>{
 const f=new StereoFallback(false);f.update(pose(800,0),[view(0,700,0)],0);
 const handoff=f.update(undefined,[view(0,760,120,90)],120)!;
 expect(handoff.source).toBe('camera1');
 expect(handoff.position.toArray()).toEqual([0,0,800]);
 const moving=f.update(undefined,[view(0,760,160,110)],160)!;
 expect(moving.position.x).toBe(20);
});

// Build 0.462 (Lance, 2026-12-13): brief drops from stereo to one camera must not leave the
// instrument behind. The tests above (classic handoff, `?stereoFallback=classic`) keep the old rule.
it('starts a stereo-to-camera handoff at the pose on screen, then catches up with the real motion',()=>{
 const f=new StereoFallback(true);f.update(pose(800,0),[view(0,700,0)],0);
 const handoff=f.update(undefined,[view(0,760,120,90)],120)!;
 expect(handoff.position.toArray()).toEqual([0,0,800]);
 const early=f.update(undefined,[view(0,760,140,90)],140)!;
 expect(early.position.x).toBeGreaterThan(0);
 expect(early.position.x).toBeLessThan(90);
 let late=early;
 for(let t=160;t<=140+HANDOFF_CATCH_UP_S*1000*6;t+=20)late=f.update(undefined,[view(0,760,t,90)],t)!;
 expect(late.position.x).toBeGreaterThan(89.5);
});
it('still hands off between cameras without transferring their pose bias',()=>{
 const f=new StereoFallback(true);f.update(pose(800,0),[view(0,700,0),view(1,1100,0)],0);
 const a=f.update(undefined,[view(1,1100,120,0)],120)!;
 const b=f.update(undefined,[view(0,720,240,70)],240)!;
 expect(b.position.distanceTo(a.position)).toBeLessThan(1e-8);
 for(let t=260;t<1000;t+=20)expect(f.update(undefined,[view(0,720,t,70)],t)!.position.distanceTo(a.position)).toBeLessThan(1e-8);
});
it('reads the classic switch from the URL',()=>{
 expect(stereoHandoffKeepsMotion('')).toBe(true);
 expect(stereoHandoffKeepsMotion('?stereoFallback=classic')).toBe(false);
});
it('keeps the pose on screen when the other camera takes over after moving away from stereo',()=>{
 const f=new StereoFallback();f.update(pose(800,0),[view(0,700,0),view(1,1100,0)],0);
 let a=f.update(undefined,[view(0,700,40,60)],40)!;
 for(let t=80;t<=600;t+=40)a=f.update(undefined,[view(0,700,t,60)],t)!;
 expect(a.position.x).toBeGreaterThan(55);
 const b=f.update(undefined,[view(1,1100,640,5)],640)!;
 expect(b.source).toBe('camera2');expect(b.position.distanceTo(a.position)).toBeLessThan(1e-6);
});
it('hands over to a single camera once the stereo pose is 100 ms old (classic: 180 ms)',()=>{
 const current=new StereoFallback(true),classic=new StereoFallback(false),stereo=pose(800,0);
 for(const f of [current,classic])f.update(stereo,[view(0,700,0)],0);
 const at=STEREO_MAX_AGE_MS+10;
 expect(current.update(stereo,[view(0,700,at,40)],at)!.source).toBe('camera1');
 expect(classic.update(stereo,[view(0,700,at,40)],at)!.source).toBe('stereo');
});
it('does not flicker back to the held pose once single-camera motion has started',()=>{
 const f=new StereoFallback(true);f.update(pose(800,0),[view(0,700,0)],0);
 f.update(undefined,[view(0,700,120)],120);
 let moved=f.update(undefined,[view(0,700,160,20)],160)!;
 for(let t=200;t<=600;t+=40)moved=f.update(undefined,[view(0,700,t,20)],t)!;
 expect(moved.position.x).toBeGreaterThan(15);
 const back=f.update(undefined,[view(0,700,640,4)],640)!;
 expect(back.position.x).toBeCloseTo(4,0);
});
