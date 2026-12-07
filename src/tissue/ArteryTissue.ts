import {arteriotomyEdge,arteriotomyWall,cutArteriotomy,endToSideRequested,recipientOf,RECIPIENT_LENGTH} from './endToSide';
import {pinchVessel} from './clampPinch';
import {endScale,joinTaper,vesselMismatchRequested} from '../gameplay/vesselMismatch';
import { LAYER_SHARE, type VesselLayer } from '../gameplay/vesselLayers';
import {stayShape} from './stayTension';
import * as THREE from 'three';
import {microProfile,type MicroTarget} from '../environments/MicroTargets';
import type {WoundApproximation} from './WoundApproximation';
/** Orientation ink line: thickness and width (scene units, ~0.1 mm and ~0.5 mm) and gentian-violet colour. */
const INK_LINE={thickness:.004,width:.018,color:0x5a2d8c} as const;
import type {EdgeEversion} from './EdgeEversion';
/** Vein height when not held open (share of round). */
const VEIN_COLLAPSED=.62;
/** Wet clear coat and reddish sheen on the vessel wall (2026-11-30 visual pass). */
const VESSEL_CLEARCOAT=.7,VESSEL_CLEARCOAT_ROUGHNESS=.18,VESSEL_SHEEN=.4;
/** Vessel wall and lumen roughness (wet tissue reads as slightly glossy). */
const VESSEL_WALL_ROUGHNESS=.48;
const VESSEL_LUMEN_ROUGHNESS=.6;
/** Cut-face colours of the vessel wall layers: yellowish adventitia, muscular media, pale glistening intima. */
const LAYER_COLORS={adventitia:0xe6c48e,media:0xc9676a,intima:0xf5e4e0} as const;
/** Bands from the lumen outwards (0 = inner surface, 1 = outer), from the layer shares of the wall. */
export function wallBands<M>(materials:Record<VesselLayer,M>){
  const intima=LAYER_SHARE.intima,media=intima+LAYER_SHARE.media;
  return [
    {name:'intima',inner:0,outer:intima,material:materials.intima},
    {name:'media',inner:intima,outer:media,material:materials.media},
    {name:'adventitia',inner:media,outer:1,material:materials.adventitia},
  ];
}
/** Two hollow arterial ends. Outer wall, lumen and cut faces remain separate. */
/** End-to-side: the donor's closure shift × this (it closes the whole gap; the recipient does not move). */
export const END_TO_SIDE_DONOR_TRAVEL=2;
export class ArteryTissue {
 readonly root=new THREE.Group();
 private surfaces:{mesh:THREE.Mesh;original:Float32Array;side:-1|1|0}[]=[];
 private lastClosure=NaN;private lastEversion=-1;
 target:MicroTarget='artery';
 private builtGap=NaN;
 constructor(){this.build();}
 setTarget(target:MicroTarget){
  // Rebuild for a new target, or when the Acland clamp changed the gap (src/environments/MicroTargets.ts).
  if(target===this.target&&microProfile(target).gap===this.builtGap)return;
  const materials=new Set<THREE.Material>();this.root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(Array.isArray(o.material))o.material.forEach(m=>materials.add(m));else materials.add(o.material);}});materials.forEach(m=>m.dispose());
  this.root.clear();this.surfaces=[];this.target=target;this.lastClosure=NaN;this.lastEversion=-1;this.build();
 }
 private build(){
  const ARTERY=microProfile(this.target);this.builtGap=ARTERY.gap;
  // Moist adventitia: a softer highlight than dry skin (roughness .72 looked matte and flat).
  // Wet vessel surface under the microscope (2026-11-30 visual pass toward the mockup): clear coat and a red sheen.
  const outer=new THREE.MeshPhysicalMaterial({color:ARTERY.color,roughness:VESSEL_WALL_ROUGHNESS,clearcoat:VESSEL_CLEARCOAT,clearcoatRoughness:VESSEL_CLEARCOAT_ROUGHNESS,sheen:VESSEL_SHEEN,sheenColor:new THREE.Color(0xc03a3a),sheenRoughness:.5});
  const inner=new THREE.MeshStandardMaterial({color:ARTERY.innerColor,roughness:VESSEL_LUMEN_ROUGHNESS,side:THREE.BackSide});
  const cut=new THREE.MeshStandardMaterial({color:ARTERY.cutColor,roughness:.8,side:THREE.DoubleSide});
  const cutLayers={
    adventitia:new THREE.MeshStandardMaterial({color:LAYER_COLORS.adventitia,roughness:.85,side:THREE.DoubleSide}),
    media:new THREE.MeshStandardMaterial({color:LAYER_COLORS.media,roughness:.7,side:THREE.DoubleSide}),
    intima:new THREE.MeshStandardMaterial({color:LAYER_COLORS.intima,roughness:.3,side:THREE.DoubleSide}),
  };
  // End-to-side (tissue/endToSide.ts, ?endToSide=1): the right end is replaced by a recipient vessel with an arteriotomy.
  const endToSide=this.target!=='nerve'&&endToSideRequested();
  if(endToSide){
   const recipient=recipientOf(ARTERY);
   // The recipient lumen is drawn from both sides: seen through the opening at a slant, its outside must not vanish.
   const recipientLumen=inner.clone();recipientLumen.side=THREE.DoubleSide;
   for(const [radius,material,name] of [[recipient.outerRadius,outer,'recipient-wall'],[recipient.innerRadius,recipientLumen,'recipient-lumen']] as const){
    const geometry=new THREE.CylinderGeometry(radius,radius,RECIPIENT_LENGTH,160,160,true);
    geometry.rotateX(Math.PI/2);geometry.translate(recipient.x,recipient.centerY,0);
    geometry.setIndex(cutArteriotomy(geometry.getAttribute('position').array,geometry.getIndex()!.array,ARTERY));
    geometry.computeVertexNormals();
    this.add(new THREE.Mesh(geometry,material),name);
   }
   // Cut wall around the opening: a rim along its edge, as thick as the recipient wall, hides the stepped triangle edge.
   const edge=arteriotomyEdge(ARTERY).map(p=>new THREE.Vector3(p.x,p.y,p.z));
   const wall=recipient.outerRadius-recipient.innerRadius;
   const rim=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge,true),128,wall*.6,8,true);
   this.add(new THREE.Mesh(rim,cutLayers.media),'recipient-arteriotomy-rim');
   // The cut wall face between the outer wall and the lumen all round the opening.
   const cutWall=arteriotomyWall(ARTERY),wallGeometry=new THREE.BufferGeometry();
   wallGeometry.setAttribute('position',new THREE.Float32BufferAttribute(cutWall.positions,3));wallGeometry.setIndex(cutWall.index);wallGeometry.computeVertexNormals();
   this.add(new THREE.Mesh(wallGeometry,cutLayers.media),'recipient-arteriotomy-wall');
  }
  for(const side of [-1,1]){
   if(endToSide&&side===1)continue;
   const x=side*(ARTERY.gap/2+ARTERY.length/2);
   // Vessel size mismatch (gameplay/vesselMismatch.ts, ?vesselMismatch=1): the right end is smaller, same axis.
   const endSize=endScale(side as -1|1,this.target!=='nerve'&&vesselMismatchRequested());
   const END={...ARTERY,outerRadius:ARTERY.outerRadius*endSize,innerRadius:ARTERY.innerRadius*endSize};
   for(const [radius,material,name] of [[END.outerRadius,outer,'outer-wall'],[END.innerRadius,inner,'lumen']] as const){
    const geometry=new THREE.CylinderGeometry(radius,radius,ARTERY.length,48,20,true);
    geometry.rotateZ(Math.PI/2);geometry.translate(x,ARTERY.centerY,0);
    // Squeezed flat under the Acland clamp jaws (tissue/clampPinch.ts); the nerve has no clamp.
    if(this.target!=='nerve'){pinchVessel(geometry.getAttribute('position').array as Float32Array,ARTERY.centerY,ARTERY.gap);geometry.computeVertexNormals();}
    this.add(new THREE.Mesh(geometry,material),`${name}-${side}`);
   }
   if(this.target!=='nerve'){
    // Orientation stripe along the top of each end (roadmap: vessel twist check), like a surgical marker's ink line:
    // thin, gentian-violet and lit like the vessel (Lance 2026-12-07); hidden unless the Ink line setting is on.
    const stripe=new THREE.BoxGeometry(ARTERY.length*.92,INK_LINE.thickness,INK_LINE.width);stripe.translate(x,ARTERY.centerY+END.outerRadius+INK_LINE.thickness/2,0);
    const ink=new THREE.Mesh(stripe,new THREE.MeshStandardMaterial({color:INK_LINE.color,roughness:.7}));ink.visible=this.inkLine;
    this.add(ink,`stripe-${side}`);
   }
   if(this.target==='diseased-artery'){
    // Plaque nodules on the lumen wall (roadmap: diseased artery mode).
    const plaque=new THREE.MeshStandardMaterial({color:0xf0d27a,roughness:.6});
    for(let n=0;n<14;n++){
     const a=n/14*Math.PI*2+side*.3,along=x+((n*37)%11/11-.5)*ARTERY.length*.8,r=END.innerRadius-.02;
     const nodule=new THREE.SphereGeometry(.05+((n*13)%5)*.008,12,8);nodule.scale(1.6,1,1);nodule.translate(along,ARTERY.centerY+Math.cos(a)*r,Math.sin(a)*r);
     this.add(new THREE.Mesh(nodule,plaque),`plaque-${side}-${n}`);
    }
   }
   if(this.target==='nerve'){
    const fascicleMaterial=new THREE.MeshStandardMaterial({color:0xe2c987,roughness:.82});
    const endMaterial=new THREE.MeshStandardMaterial({color:0xffedc2,roughness:.9,side:THREE.DoubleSide});
    for(let n=0;n<7;n++){
     const a=(n-1)/6*Math.PI*2,r=n===0?0:.145,fy=ARTERY.centerY+Math.cos(a)*r,fz=Math.sin(a)*r;
     const bundle=new THREE.CylinderGeometry(.055,.055,ARTERY.length,16,12,true);bundle.rotateZ(Math.PI/2);bundle.translate(x,fy,fz);
     this.add(new THREE.Mesh(bundle,fascicleMaterial),`fascicle-${side}-${n}`);
     for(const end of [ARTERY.gap/2,ARTERY.gap/2+ARTERY.length]){
      const face=new THREE.CircleGeometry(.053,16);face.rotateY(Math.PI/2);face.translate(side*end,fy,fz);this.add(new THREE.Mesh(face,endMaterial),`fascicle-end-${side}-${n}-${end}`);
     }
    }
   }
   for(const end of [ARTERY.gap/2,ARTERY.gap/2+ARTERY.length]){
    // Vessel ends show the wall's layers (gameplay/vesselLayers.ts, same shares as the bite check); nerves keep one face.
    const bands=this.target==='nerve'?[{inner:0,outer:1,material:cut,name:''}]:wallBands(cutLayers);
    for(const band of bands){
     const wall=END.outerRadius-END.innerRadius;
     const geometry=new THREE.RingGeometry(END.innerRadius+wall*band.inner,END.innerRadius+wall*band.outer,48,2);
     geometry.rotateY(Math.PI/2);geometry.translate(side*end,ARTERY.centerY,0);
     this.add(new THREE.Mesh(geometry,band.material),`cut-face-${side}-${end}${band.name?'-'+band.name:''}`);
    }
   }
  }
  this.root.name=this.target+'-workspace';
 }
 /** Vessel dilation (src/gameplay/vesselDilation.ts): widen both lumens, kept just inside the outer wall. */
 /** Lumen stretch of both ends, or of one end (`side` -1 = left, 1 = right; per-end dilation 2026-12-01). */
 setDilation(factor:number,side?:-1|1){
  const profile=microProfile(this.target),scale=Math.min(factor,profile.outerRadius/profile.innerRadius*.97);
  for(const child of this.root.children)if(/^lumen-/.test(child.name)&&(side===undefined||child.name===`lumen-${side}`)){child.scale.set(1,scale,scale);child.position.set(0,profile.centerY*(1-scale),0);}
 }
 /** Show the orientation ink line on each vessel end (off by default; ui/vesselEndTools.ts). */
 inkLine=false;
 setInkLine(visible:boolean){
  this.inkLine=visible;
  for(const child of this.root.children)if(/^stripe-/.test(child.name))child.visible=visible;
 }
 /** Nerve repair: turn the right end's fascicle bundles about the nerve axis (degrees). */
 setFascicleTwist(degrees:number){
  const radians=THREE.MathUtils.degToRad(degrees);
  for(const child of this.root.children)if(/^fascicle(-end)?-1-|^stripe-1$/.test(child.name)){child.rotation.x=radians;child.position.set(0,0,0);}
 }
 private add(mesh:THREE.Mesh,name:string){mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;this.root.add(mesh);const side=/-(-1|1)(?:-|$)/.exec(name)?.[1];this.surfaces.push({mesh,original:Float32Array.from(mesh.geometry.getAttribute('position').array),side:side==='-1'?-1:side==='1'?1:0});}
 /** How taut the stay sutures are held, 0 (slack) to 1 (taut). */
 stayTension=1;
 update(wound:WoundApproximation,eversion:EdgeEversion){
  // Vein: the thin wall collapses unless the forceps hold it open (roadmap: vein mode).
  // Stay tension (roadmap "Stay tension that shapes the lumen"): slack stays let the walls sag together, taut stays open it.
  const collapse=(this.target==='vein'&&!eversion.held?VEIN_COLLAPSED:1)*stayShape(this.stayTension).height;
  const width=stayShape(this.stayTension).width;
  if(this.root.scale.y!==collapse||this.root.scale.z!==width){const centerY=microProfile(this.target).centerY;this.root.scale.y=collapse;this.root.scale.z=width;this.root.position.y=-centerY*collapse;/* inside VesselFrame, whose pivot is the axis */}
  if(wound.closure===this.lastClosure&&eversion.revision===this.lastEversion)return;
  this.lastClosure=wound.closure;this.lastEversion=eversion.revision;
  const point=new THREE.Vector3();
  // Vessel size mismatch (gameplay/vesselMismatch.ts): both ends taper to a shared size at the join as it closes.
  const profile=microProfile(this.target),mismatch=this.target!=='nerve'&&vesselMismatchRequested();
  const donorToRecipient=this.target!=='nerve'&&endToSideRequested();
  for(const {mesh,original,side} of this.surfaces){
   const donorOnly=donorToRecipient&&side===-1;
   // End-to-side: the recipient is the larger, anchored vessel; closure brings the donor to it, so it stays put.
   if(mesh.name.startsWith('recipient-'))continue;
   const position=mesh.geometry.getAttribute('position');
   const own=side?endScale(side,mismatch):1,other=side?endScale(side===1?-1:1,mismatch):1;
   for(let i=0;i<position.count;i++){
    point.fromArray(original,i*3);
    const taper=joinTaper(point.x,profile.gap,wound.closure,own,other);
    const before=point.x;wound.deformPoint(point,point);eversion.deformPoint(point,point);
    // End-to-side: closure moves each end to the middle of the gap, but the recipient stays put, so the donor
    // travels the whole gap to reach the opening (twice the end-to-end shift).
    if(donorOnly)point.x=before+(point.x-before)*END_TO_SIDE_DONOR_TRAVEL;
    if(taper!==1){point.y=profile.centerY+(point.y-profile.centerY)*taper;point.z*=taper;}
    position.setXYZ(i,point.x,point.y,point.z);
   }
   position.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
  }
 }
}
