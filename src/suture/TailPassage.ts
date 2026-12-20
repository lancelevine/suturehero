import {THREAD_RADIUS} from './threadMaterial';
import * as THREE from 'three';

/** Observes a live material opening. This is passage feedback, not knot topology. */
/** One long-strand point near the driver shaft, in the driver's frame. */
interface ShaftPoint {index:number;radius:number;angle:number}
/** A point this many times farther from the shaft than the run's tight coils (25th percentile) is outside the coil. */
const COIL_EXCURSION_RATIO=3;
/** ...but never closer than this to the shaft (scene units), so a tight coil next to a looser one is not split. */
const COIL_EXCURSION_MIN_RADIUS=0.25;

/**
 * Split a run of shaft-side material where it swings well away from the shaft and comes
 * back. That is two separate stretches near the driver (the coil, and the arm towards the
 * forceps passing close to it), not one coil. Counting them together turned a single
 * fast-pulled throw into two wraps at 30 fps (2026-11-22). Arms that leave and do not
 * return are left alone; loose loops (all far out) never split.
 */
export function splitAtExcursions(run:readonly ShaftPoint[]):ShaftPoint[][]{
  if(run.length<4)return [run.slice()];
  const sorted=run.map(q=>q.radius).sort((a,b)=>a-b);
  const limit=Math.max(COIL_EXCURSION_MIN_RADIUS,sorted[Math.floor(sorted.length/4)]*COIL_EXCURSION_RATIO);
  const inside=run.map(q=>q.radius<=limit);
  const firstInside=inside.indexOf(true),lastInside=inside.lastIndexOf(true);
  if(firstInside<0)return [run.slice()];
  const pieces:ShaftPoint[][]=[];let piece:ShaftPoint[]=[];
  for(let k=0;k<run.length;k++){
    const interiorExcursion=!inside[k]&&k>firstInside&&k<lastInside;
    if(interiorExcursion){if(piece.length)pieces.push(piece);piece=[];continue;}
    piece.push(run[k]);
  }
  if(piece.length)pieces.push(piece);
  return pieces;
}

export class TailPassage {
  state='Form a wrap around the driver';
  private indices:number[]=[];
  private previous?:{projected:THREE.Vector2;side:number};
  private crossed=false;
  private crossing?:{first:number;last:number;normal:THREE.Vector3;side:number;wraps:number;direction:number;via:'tip'|'strand'};
  private wraps=0;
  private direction=0;
  private notice='';
  private missHint='';
  get lastFailure(){return this.notice;}
  get passage(){return this.crossing;}
  get hasOpening(){return this.indices.length>0;}
  /** Wraps of the current opening seen so far (0 before one forms). */
  get observedWraps(){return this.wraps;}
  reset(){this.indices=[];this.previous=undefined;this.crossed=false;this.crossing=undefined;this.notice='';this.missHint='';this.state='Form a wrap around the driver';}
  update(points:readonly THREE.Vector3[],tip:THREE.Vector3,driver:THREE.Matrix4,holdingTail:boolean,minimumIndex=0,requiredWraps=1,shortPoints?:readonly THREE.Vector3[],maximumIndex=points.length-1){
    if(!this.crossed&&this.indices.some(i=>i<minimumIndex||i>maximumIndex))this.reset();
    if(this.crossed&&requiredWraps!==0){this.state='Short tip passed through the opening · Knot not assessed';return;}
    let shaftOpening=false;
    if(!this.crossed||requiredWraps===0){
      const inverse=driver.clone().invert();
      let best:number[]=[],bestAngle=0;
      const consider=(run:readonly ShaftPoint[])=>{
        let angle=0;
        for(let k=1;k<run.length;k++)angle+=Math.atan2(Math.sin(run[k].angle-run[k-1].angle),Math.cos(run[k].angle-run[k-1].angle));
        if(Math.abs(angle)>Math.abs(bestAngle)&&Math.abs(angle)>=Math.PI*2*(Math.max(1,requiredWraps)-.2)){best=run.map(q=>q.index);bestAngle=angle;}
      };
      const runs:ShaftPoint[][]=[];let run:ShaftPoint[]=[];
      for(let i=minimumIndex;i<=Math.min(maximumIndex,points.length-1);i++){
        const p=points[i].clone().applyMatrix4(inverse),r=Math.hypot(p.x,p.y),a=Math.atan2(p.y,p.x);
        // The working jaws extend forward of the shaft. Fine jaw wraps
        // and loose loops around that metal are still valid openings.
        if(r>0.4||r<0.025||p.z<-.07||p.z>2.9){if(run.length)runs.push(run);run=[];continue;}
        run.push({index:i,radius:r,angle:a});
      }
      if(run.length)runs.push(run);
      for(const piece of runs.flatMap(splitAtExcursions))consider(piece);
      const observedWraps=Math.max(1,Math.floor(Math.abs(bestAngle)/(Math.PI*2)+.2));
      shaftOpening=best.length>0;
      if(best.length&&(!this.crossed||observedWraps>this.wraps)){
        const angularStep=(a:number,b:number)=>{
          const p=points[a].clone().applyMatrix4(inverse),q=points[b].clone().applyMatrix4(inverse);
          const delta=Math.atan2(q.y,q.x)-Math.atan2(p.y,p.x);
          return Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
        };
        // Straight radial arms can now lie inside the jaw/loose-wrap search
        // volume. They do not wind around the driver or define its opening.
        while(best.length>3&&angularStep(best[0],best[1])<.015)best.shift();
        while(best.length>3&&angularStep(best.at(-2)!,best.at(-1)!)<.015)best.pop();
        // Trim the exterior arms: their radial spread does not describe the
        // opening supported by the shaft and can swamp its fitted geometry.
        const radial=(i:number)=>{const p=points[i].clone().applyMatrix4(inverse);return Math.hypot(p.x,p.y);};
        const radii=best.map(radial).sort((a,b)=>a-b),limit=radii[Math.floor(radii.length/2)]*1.25;
        while(best.length>3&&radial(best[0])>limit)best.shift();
        while(best.length>3&&radial(best.at(-1)!)>limit)best.pop();
        // A curved outgoing arm can remain in the shaft search volume and
        // contribute a little angle. Keep the tightest material window that
        // contains the observed turn(s), rather than capturing that entire arm.
        const prefix=[0],sign=Math.sign(bestAngle);
        for(let i=1;i<best.length;i++){
          const p=points[best[i-1]].clone().applyMatrix4(inverse),q=points[best[i]].clone().applyMatrix4(inverse),delta=Math.atan2(q.y,q.x)-Math.atan2(p.y,p.x);
          prefix.push(prefix.at(-1)!+sign*Math.atan2(Math.sin(delta),Math.cos(delta)));
        }
        const target=Math.min(prefix.at(-1)!,Math.PI*2*(observedWraps-.05));
        let start=0,end=best.length-1;
        for(let i=0;i<best.length;i++)for(let j=i+Math.max(7,observedWraps*6);j<best.length;j++){
          if(j-i<end-start&&prefix[j]-prefix[i]>=target-1e-8){start=i;end=j;}
        }
        best=best.slice(start,end+1);
        const overlap=Math.min(best.at(-1)!,this.indices.at(-1)??-1)-Math.max(best[0],this.indices[0]??Infinity)+1;
        if(observedWraps!==this.wraps||overlap<Math.min(best.length,this.indices.length)*.5){this.previous=undefined;this.missHint='';}
        this.notice='';this.indices=best;this.wraps=observedWraps;this.direction=Math.sign(bestAngle);
        if(this.crossing)this.crossing={...this.crossing,first:best[0],last:best.at(-1)!,wraps:this.wraps,direction:this.direction,normal:new THREE.Vector3(0,0,1).transformDirection(driver).multiplyScalar(this.direction)};
      }
    }
    if(this.crossed){this.state='Short tip passed through the opening · Knot not assessed';return;}
    if(!this.indices.length){this.previous=undefined;this.state=this.notice||'Form a wrap around the driver';return;}
    const loop=this.indices.map(i=>points[i]);
    const center=new THREE.Vector3();loop.forEach(p=>center.add(p));center.divideScalar(loop.length);
    const normal=new THREE.Vector3();for(let i=0;i<loop.length;i++)normal.add(loop[i].clone().sub(center).cross(loop[(i+1)%loop.length].clone().sub(center)));
    // A shaft-supported wrap is helical, not a planar ring. Its opening
    // is the winding projected perpendicular to the shaft, not a fitted plane
    // tilted by the outgoing arms.
    const axis=new THREE.Vector3(0,0,1).transformDirection(driver);
    // After leaving the metal, follow the actual material bight. Continuing
    // to project onto an unrelated driver axis can erase a valid tilted loop.
    if(!shaftOpening&&normal.lengthSq()>1e-12){
      axis.copy(normal).normalize().multiplyScalar(this.direction);
    }
    const area=Math.abs(normal.dot(axis))/2;
    // In a double wrap the distal turn reaches the held tip first. Remember
    // that passage while the remaining turn is still supported by the shaft.
    if(this.wraps>1){const leading=Math.min(...loop.map(p=>p.dot(axis)));center.addScaledVector(axis,leading-center.dot(axis));}
    if(area<Math.PI*(THREAD_RADIUS*2)**2){
      this.reset();this.notice='Wrap collapsed before tail passage · Rewrap the driver';this.state=this.notice;return;
    }
    normal.copy(axis).multiplyScalar(this.direction);
    // The observed material bight can flatten or become elliptical while
    // leaving the jaws. Its projected winding still defines the live opening;
    // a circular-diameter test discards valid wraps just before tail passage.
    const side=tip.clone().sub(center).dot(normal);
    const openingAxis=loop[0].clone().sub(center).projectOnPlane(normal).normalize(),other=normal.clone().cross(openingAxis);
    const relativeTip=tip.clone().sub(center),projected=new THREE.Vector2(relativeTip.dot(openingAxis),relativeTip.dot(other));
    const polygon=loop.map(p=>{const v=p.clone().sub(center);return new THREE.Vector2(v.dot(openingAxis),v.dot(other));});
    const insideOpening=(relative:THREE.Vector3)=>{
      const x=relative.dot(openingAxis),y=relative.dot(other);let winding=0,clearance=Infinity;
      for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
        const a=polygon[j],b=polygon[i];
        if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)winding+=b.y>a.y?1:-1;
        const delta=b.clone().sub(a),t=THREE.MathUtils.clamp(new THREE.Vector2(x,y).sub(a).dot(delta)/Math.max(delta.lengthSq(),1e-10),0,1);
        // The closure of an open material bight is a geometric construction,
        // not an additional strand that should block a held tail.
        if(i!==0)clearance=Math.min(clearance,new THREE.Vector2(x,y).distanceTo(a.clone().addScaledVector(delta,t)));
      }
      return winding!==0&&clearance>THREAD_RADIUS*2;
    };
    const cross=(via:'tip'|'strand')=>{this.missHint='';this.crossed=true;this.crossing={first:this.indices[0],last:this.indices.at(-1)!,normal:normal.clone(),side:Math.sign(side)||1,wraps:this.wraps,direction:this.direction,via};};
    const old=this.previous;
    if(holdingTail&&old&&old.side*side<0&&Math.abs(side)>=0.012){
      const fraction=old.side/(old.side-side);
      // Interpolate in the opening's moving frame. World-space interpolation
      // cuts across a rotating rim and can falsely capture an outside tail.
      const crossing=old.projected.clone().lerp(projected,fraction);
      const relative=openingAxis.clone().multiplyScalar(crossing.x).addScaledVector(other,crossing.y);
      if(insideOpening(relative))cross('tip');
      else this.missHint='Tail missed the opening · Bring the gold tip through the middle of the wrap';
    }
    // Grasp-before-wrap can put the short strand through the opening without
    // its endpoint ever crossing a newly observed plane. Test actual material.
    if(holdingTail&&!this.crossed&&shortPoints)for(let i=shortPoints.length-2;i>=0;i--){
      const a=shortPoints[i].clone().sub(center),b=shortPoints[i+1].clone().sub(center),sa=a.dot(normal),sb=b.dot(normal);
      if(sa*sb>0||Math.abs(sa-sb)<.001)continue;
      if(insideOpening(a.lerp(b,sa/(sa-sb)))){cross('strand');break;}
    }
    if(!holdingTail){this.previous=undefined;this.missHint='';}
    else if(Math.abs(side)>=0.012)this.previous={projected,side};
    this.state=this.crossed?'Short tip passed through the opening · Knot not assessed':holdingTail?this.missHint||'Short tail held · Move its gold tip through the live opening':'Wrap opening detected · Grasp the gold short tip';
  }
}
