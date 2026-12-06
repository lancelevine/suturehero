import {curvatureFor,setActiveCurvature,setFittedCurvature,setFittedField,skinDrop} from './siteCurvature';
import { markIndicator } from '../scene/indicators';
/** Segments across the case-builder base slabs, so the site curvature can bend them. */
const SLAB_SEGMENTS=32;
import {BASE_LOOK,MUSCLE_BOTTOM,siteBase} from '../environments/siteBase';
import {jaggedShift} from './woundShape';
import {tentDepth} from './tenting';
import {fieldShift,fieldLift,type TissueSite} from './StitchField';
import {TRACT_HALF_WIDTH} from './sutureTract';
import { buildBodyPart, bodyPartFor, PAD } from '../scene/BodyPartModel';
import { meshBodyRequested, mountMeshBody } from '../scene/MeshBodyPart';
import { closedAbsX, incisionClosure } from './incisionEnds';
import { woundHalfLength } from '../gameplay/woundLength';
import { BASE_LAYER, CASE_BUILDER, TISSUE_LAYERS } from './anatomy';
import type { EdgeEversion } from './EdgeEversion';
import { tissueSurface } from '../visuals/tissueSurfaces';
import { skinSurface } from '../visuals/skinSurface';
import { PRACTICE_SETUP } from '../setup/PracticeSetup';
import * as THREE from 'three';
import type { WoundApproximation } from './WoundApproximation';
import { edgeTintColors } from './woundEdgeTint';
import { PAD_FULL_WIDTH, PAD_HALF_BOX_WIDTH, PAD_HALF_CENTRE_X, PAD_LENGTH } from './padGeometry';
/** Three fully split anatomical layers follow the independent approximation model. */
/** Wet sheen on the cut tissue layers (clear-coat strength and roughness). */
const WET_CLEARCOAT=0.55,WET_CLEARCOAT_ROUGHNESS=0.3;
/** Reddish sheen on the skin, standing in for light scattering through it. */
const SKIN_SHEEN=0.35;
/** Faint moisture on the skin surface (2026-11-30 visual pass toward the mockup). */
const SKIN_CLEARCOAT=0.18,SKIN_CLEARCOAT_ROUGHNESS=0.45;
export class TissuePatch {
  readonly root=new THREE.Group();
  private surfaces: {mesh: THREE.Mesh<THREE.BoxGeometry>;original: Float32Array}[]=[];
  private markers: {mesh: THREE.Mesh;original: THREE.Vector3}[]=[];
  private lastClosure=NaN;
  private lastSites:readonly TissueSite[]|undefined;
  private lastSiteZ=NaN;
  private lastEversion=-1;
  private lastResponse=-1;
  /** Case builder: the incision's half-length along z (gameplay/woundLength.ts). */
  private readonly woundHalf=woundHalfLength();
  constructor() {
  const group=this.root;
  // Lifelike tissue (roadmap): cut dermis and fat look moist (clear coat); skin gets a faint red sheen
  // as a cheap stand-in for light scattering through it.
  const skinMaps=skinSurface(PRACTICE_SETUP.skin.look);
  const dermis=tissueSurface('dermis'),fat=tissueSurface('fat');
  // Keep the established surface height and needle entry coordinates. Every
  // layer is split completely; no solid base or wound strip bridges the gap.
  const layers=[
    {name:'epidermis',...TISSUE_LAYERS.epidermis,material:new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:0.86,map:skinMaps.color,bumpMap:skinMaps.height,bumpScale:0.035,roughnessMap:skinMaps.roughness,sheen:SKIN_SHEEN,sheenColor:new THREE.Color(0xd8705e),sheenRoughness:0.6,clearcoat:SKIN_CLEARCOAT,clearcoatRoughness:SKIN_CLEARCOAT_ROUGHNESS,vertexColors:true})},
    {name:'dermis',...TISSUE_LAYERS.dermis,material:new THREE.MeshPhysicalMaterial({map:dermis.color,bumpMap:dermis.height,bumpScale:0.009,roughness:0.85,clearcoat:WET_CLEARCOAT,clearcoatRoughness:WET_CLEARCOAT_ROUGHNESS})},
    {name:'subcutaneous-fat',...TISSUE_LAYERS.fat,material:new THREE.MeshPhysicalMaterial({map:fat.color,bumpMap:fat.height,bumpScale:0.018,roughness:0.8,clearcoat:WET_CLEARCOAT,clearcoatRoughness:WET_CLEARCOAT_ROUGHNESS})},
  ];
  for(const side of [-1,1])for(const layer of layers) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(PAD_HALF_BOX_WIDTH,layer.top-layer.bottom,PAD_LENGTH,24,2,32),layer.material);
    mesh.name=`${layer.name}-${side<0?'left':'right'}`;
    mesh.position.set(side*PAD_HALF_CENTRE_X,(layer.top+layer.bottom)/2,0);group.add(mesh);
    // Redder skin along the fresh wound edges (tissue/woundEdgeTint.ts); other layers ignore vertex colours.
    if(layer.name==='epidermis'){const position=mesh.geometry.getAttribute('position');const colors=edgeTintColors(Array.from({length:position.count},(_,i)=>position.getX(i)),mesh.position.x);if(CASE_BUILDER)whitenPastEnds(colors,position,this.woundHalf);mesh.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));}
    this.surfaces.push({mesh,original:Float32Array.from(mesh.geometry.getAttribute('position').array)});
  }
  // Case builder (environments/siteBase.ts): one continuous base layer (muscle, tendon or bone) under
  // both halves; the wound does not cut it, so it is not deformed with the skin.
  if(CASE_BUILDER){
    // Lance (2026-12-05): muscle above bone at every site for now.
    for(const [name,bottom,top,look] of [['muscle-layer',MUSCLE_BOTTOM,BASE_LAYER.top,BASE_LOOK[siteBase(PRACTICE_SETUP.skin.site?.id)]],['bone-layer',BASE_LAYER.bottom,MUSCLE_BOTTOM,BASE_LOOK.bone]] as const){
      const slab=new THREE.Mesh(new THREE.BoxGeometry(PAD_FULL_WIDTH,top-bottom,PAD_LENGTH,SLAB_SEGMENTS,1,1),new THREE.MeshStandardMaterial({color:look.color,roughness:look.roughness}));
      slab.name=name;slab.position.set(0,(top+bottom)/2,0);group.add(slab);
      this.baseSlabs.push({mesh:slab,original:Float32Array.from(slab.geometry.getAttribute('position').array)});
    }
    // The body part the pad sits in (scene/BodyPartModel.ts): display only, below the physics pad.
    this.skinMaterial=layers[0].material;
    const siteId=PRACTICE_SETUP.skin.site?.id??'forearm';
    this.meshBody=meshBodyRequested();
    if(this.meshBody)mountMeshBody(this.root,siteId,TISSUE_LAYERS.epidermis.top,this.skinMaterial,(k,kAlong,field)=>{setFittedCurvature(k,kAlong);setFittedField(field);this.curvature=NaN;this.setCurvature(curvatureFor(siteId));},()=>{this.meshBody=false;this.rebuildBodyPart();});
    this.rebuildBodyPart();
  }
  for(const x of [-TRACT_HALF_WIDTH,TRACT_HALF_WIDTH]) {
    const target=new THREE.Mesh(new THREE.RingGeometry(0.075,0.095,32),new THREE.MeshBasicMaterial({color:0xf7e3b3,side:THREE.DoubleSide}));
    markIndicator(target);target.rotation.x=-Math.PI/2; target.position.set(x,0.417,0); group.add(target);
    this.markers.push({mesh:target,original:target.position.clone()});
  }
  group.traverse(object=>{if(object instanceof THREE.Mesh) { object.receiveShadow=true; object.castShadow=true; }});
  }
  setTargets(entry:THREE.Vector3,exit:THREE.Vector3){
    for(let i=0;i<2;i++){const x=(i===0?exit:entry).x;if(this.markers[i].original.x!==x){this.markers[i].original.x=x;this.lastClosure=NaN;}}
  }
  update(model: WoundApproximation,eversion?:EdgeEversion,sites:readonly TissueSite[]=EMPTY_SITES,siteZ=0,field?:readonly TissueSite[]) {
    this.root.position.z=-siteZ;
    const tentKey=this.tentTip?`${this.tentTip.x.toFixed(3)},${this.tentTip.y.toFixed(3)},${this.tentTip.z.toFixed(3)}`:'';
    if(this.lastSites===sites && this.lastSiteZ===siteZ && (model.response?.revision??0)===this.lastResponse && model.closure===this.lastClosure && (eversion?.revision??0)===this.lastEversion && tentKey===this.lastTent)return;
    this.lastTent=tentKey;
    this.lastSites=sites;this.lastSiteZ=siteZ;
    this.lastResponse=model.response?.revision??0;
    this.lastEversion=eversion?.revision??0;
    this.lastClosure=model.closure;
    const response=model.response;
    const shared=field??[...sites,{siteZ,closure:model.closure,initialGap:model.initialGap,tractBottom:model.tractBottom,eversion:response?.eversion??0,pucker:response?.pucker??0,compression:response?.compression??0,mismatch:model.edgeMismatch}].sort((a,b)=>a.siteZ-b.siteZ);
    const point=new THREE.Vector3();
    for(const {mesh,original} of this.surfaces) {
      const position=mesh.geometry.getAttribute('position');
      for(let i=0;i<position.count;i++) {
        point.set(original[i*3]+mesh.position.x,original[i*3+1]+mesh.position.y,original[i*3+2]+mesh.position.z);
        const x=point.x,y=point.y,z=point.z;
        point.x=Math.sign(x)*Math.max(.006,Math.abs(x)-fieldShift(x,z,shared,y));
        if(this.jagged)point.x+=jaggedShift(x,z);
        point.y=y-skinDrop(x,z,this.curvature)+fieldLift(x,y,z,shared)-(y>TISSUE_LAYERS.dermis.bottom?tentDepth(x,z,this.tentTip,TISSUE_LAYERS.epidermis.top)*THREE.MathUtils.smoothstep(y,TISSUE_LAYERS.dermis.bottom,TISSUE_LAYERS.epidermis.top):0);
        point.z-=siteZ;eversion?.deformPoint(point,point);point.z=z;
        // Case builder: the cut stops at the wound's ends (tissue/incisionEnds.ts); beyond them the halves meet undeformed.
        const shut=CASE_BUILDER?incisionClosure(z,this.woundHalf):0;
        if(shut>0){point.x+=(Math.sign(x)*closedAbsX(Math.abs(x),PAD.halfWidth)-point.x)*shut;point.y+=(y-skinDrop(x,z,this.curvature)-point.y)*shut;}
        point.sub(mesh.position);position.setXYZ(i,point.x,point.y,point.z);
      }
      position.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
    }
    for(const {mesh,original} of this.markers){
      const z=original.z+siteZ;
      mesh.position.set(original.x-Math.sign(original.x)*fieldShift(original.x,z,shared),original.y+fieldLift(original.x,original.y,z,shared)-skinDrop(original.x,z,this.curvature),original.z);
      eversion?.deformPoint(mesh.position,mesh.position);mesh.position.z+=siteZ;
    }
  }
  /** Jagged laceration (tissue/woundShape.ts): visual irregular cut edges. */
  jagged=false;
  /** Tissue tenting (tissue/tenting.ts): the needle tip pressing on the skin, in pad coordinates, or null. */
  private tentTip:{x:number;y:number;z:number}|null=null;private lastTent='';
  setTent(tip:{x:number;y:number;z:number}|null){this.tentTip=tip;}
  /** Body-site curvature (tissue/siteCurvature.ts): the pad bends as y -= k·x² across the wound. */
  private curvature=0;
  /** `?bodyModel=mesh`: the body mesh replaces the primitive body part (its fitted curvature: tissue/siteCurvature.ts). */
  private meshBody=false;
  setCurvature(k:number){if(k===this.curvature)return;this.curvature=k;setActiveCurvature(k);this.lastSites=undefined;this.lastClosure=NaN;this.bendBaseSlabs();this.rebuildBodyPart();}
  /** Case builder: the body part the pad sits in (scene/BodyPartModel.ts), rebuilt to match the pad's curvature. */
  private skinMaterial?:THREE.Material;
  private bodyPart?:THREE.Object3D;
  private rebuildBodyPart(){
    if(!CASE_BUILDER||!this.skinMaterial||this.meshBody)return;
    if(this.bodyPart){this.root.remove(this.bodyPart);this.bodyPart.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(o.material!==this.skinMaterial)(o.material as THREE.Material).dispose();}});}
    this.bodyPart=buildBodyPart(bodyPartFor(PRACTICE_SETUP.skin.site?.id),TISSUE_LAYERS.epidermis.top,this.curvature,this.skinMaterial);
    this.bodyPart.traverse(o=>{if(o instanceof THREE.Mesh){o.receiveShadow=true;o.castShadow=true;}});
    this.root.add(this.bodyPart);
  }
  /** Case builder muscle and bone slabs (not cut by the wound): only the site curvature bends them. */
  private readonly baseSlabs:{mesh:THREE.Mesh;original:Float32Array}[]=[];
  private bendBaseSlabs(){
    for(const {mesh,original} of this.baseSlabs){
      const position=mesh.geometry.getAttribute('position');
      for(let i=0;i<position.count;i++)position.setY(i,original[i*3+1]-skinDrop(original[i*3]+mesh.position.x,original[i*3+2]+mesh.position.z,this.curvature));
      position.needsUpdate=true;mesh.geometry.computeVertexNormals();
    }
  }
  /** Edges of different thickness (gameplay/edgeThickness.ts): lower the left half of the pad. */
  private thinDrop=0;
  setThinSideDrop(drop:number){
    if(drop===this.thinDrop)return;
    for(const {mesh} of this.surfaces)if(mesh.name.endsWith('-left'))mesh.position.y+=this.thinDrop-drop;
    this.thinDrop=drop;this.lastSites=undefined;
  }
}
export function createTissuePatch() {return new TissuePatch().root;}

/** Past the incision's ends the skin is intact, so it loses the fresh-edge tint there. */
function whitenPastEnds(colors:Float32Array,position:THREE.BufferAttribute|THREE.InterleavedBufferAttribute,halfLength:number){
  for(let i=0;i<position.count;i++){const shut=incisionClosure(position.getZ(i),halfLength);for(let c=0;c<3;c++)colors[i*3+c]+=(1-colors[i*3+c])*shut;}
}

const EMPTY_SITES:readonly TissueSite[]=Object.freeze([]);
