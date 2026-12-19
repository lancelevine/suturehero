import {Vector3} from 'three';
/**
 * Keep initial acquisition jump-free. Set neutral places the instrument at `home` (the middle of the
 * work area, 0.481) when one is given, else aligns tracked XY and keeps the current depth.
 */
export class TrackedPositionBridge {
 private source?:Vector3;private scene?:Vector3;private alignXY=false;private home:Vector3|null=null;
 alignOnNeutral(home:Vector3|null=null){this.alignXY=true;this.home=home?home.clone():null;}
 target(source:Vector3,current:Vector3){
  if(!this.source||!this.scene||this.alignXY){
   this.source=source.clone();
   this.scene=this.home?this.home.clone():this.alignXY?new Vector3(source.x,source.y,current.z):current.clone();
   this.alignXY=false;this.home=null;
  }
  return this.scene.clone().add(source.clone().sub(this.source));
 }
}
