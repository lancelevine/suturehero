import {mountSceneUiToggle} from '../ui/sceneUiToggle';
import { caseBuilderRequested } from '../environments/siteBase';
import {renderPixelRatio} from './renderBudget';
import {MICRO_TRAY_Y,MICRO_FLOOR_Y} from '../environments/MicroTargets';
import { clothTexture } from '../visuals/surfaceTextures';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {revealWhenSceneReady} from './sceneReadiness';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Standard graphics (2026-11-27): metal parts (instruments, needle) reflect a soft studio
 * environment so steel reads as steel. Only materials at or above this metalness get it; skin,
 * tray and lights are unchanged.
 */
const REFLECTIVE_METALNESS=0.5;
/** Strength of those reflections. */
const METAL_REFLECTION_INTENSITY=0.85;
/** Case builder: the body part (scene/BodyPartModel.ts) replaces the tray, so the floor drops below it. */
const CASE_BODY=caseBuilderRequested();
const NORMAL_FLOOR_Y=CASE_BODY?-7:-0.1;
/** Cast shadows are partly lit by the room (2026-11-27): fully black ones read as holes in the tray. */
const SHADOW_INTENSITY=0.7;
/** Dark navy theme (2026-11-27, src/ui/theme.css): backdrop and floor near black, tray dark slate blue. */
const SCENE_BACKDROP=0x060b16;
const FLOOR_COLOR=0x0a1426;
const TRAY_COLOR=0x23344d;
const FLOOR_GRID_SIZE=24,FLOOR_GRID_DIVISIONS=48,FLOOR_GRID_COLOR=0x3fd8ff,FLOOR_GRID_OPACITY=0.09;
export function createScene(container: HTMLElement) {
  const scene=new THREE.Scene(); scene.background=new THREE.Color(SCENE_BACKDROP); scene.fog=new THREE.Fog(SCENE_BACKDROP,18,40);
  // Default view (2026-11-30, visual pass toward the mockup): 70 % of the old (7, 8, 10) distance, so the wound
  // fills more of the view while the whole pad and the instruments stay in frame.
  const DEFAULT_CAMERA=new THREE.Vector3(4.9,5.6,7);
  const camera=new THREE.PerspectiveCamera(42,1,0.1,100); camera.position.copy(DEFAULT_CAMERA);
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'default'}); renderer.localClippingEnabled=true;
  let fastGraphics=false,contextAvailable=true;
  const sizeRenderer=()=>{
    const width=Math.max(1,Math.floor(container.clientWidth)),height=Math.max(1,Math.floor(container.clientHeight));
    renderer.setDrawingBufferSize(width,height,renderPixelRatio(width,height,devicePixelRatio,fastGraphics));
    camera.aspect=width/height;camera.updateProjectionMatrix();
  };
  sizeRenderer();
  const recovery=document.createElement('div');recovery.className='render-recovery';recovery.setAttribute('role','status');recovery.hidden=true;
  container.append(recovery);
  renderer.domElement.dataset.renderState='ready';
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3;
  container.appendChild(renderer.domElement);
  revealWhenSceneReady(renderer.domElement);
  mountSceneUiToggle(container);
  const controls=new OrbitControls(camera,renderer.domElement); controls.target.set(0,0.5,0); controls.enableDamping=true; controls.minDistance=2; controls.maxDistance=20; controls.maxPolarAngle=Math.PI*0.48; controls.update();
  scene.add(new THREE.HemisphereLight(0xd7efff,0x34434b,2.5));
  const light=new THREE.DirectionalLight(0xffeee4,4); light.position.set(2,8,4); light.castShadow=true; light.shadow.mapSize.set(1024,1024);
  light.shadow.camera.left=-6; light.shadow.camera.right=6; light.shadow.camera.top=6; light.shadow.camera.bottom=-6;
  light.shadow.camera.near=0.1; light.shadow.camera.far=22; light.shadow.normalBias=0.015; light.shadow.bias=-0.0001; light.shadow.intensity=SHADOW_INTENSITY; scene.add(light);
  let studio:THREE.Texture|null=null;
  const metalReflections=(enabled:boolean)=>{
    if(enabled&&!studio){const pmrem=new THREE.PMREMGenerator(renderer);studio=pmrem.fromScene(new RoomEnvironment(),0.04).texture;pmrem.dispose();}
    scene.traverse(object=>{
      const materials=(object as THREE.Mesh).material;
      for(const material of Array.isArray(materials)?materials:materials?[materials]:[]){
        if(!(material instanceof THREE.MeshStandardMaterial)||material.metalness<REFLECTIVE_METALNESS)continue;
        material.envMap=enabled?studio:null;material.envMapIntensity=material.userData.envMapIntensity??METAL_REFLECTION_INTENSITY;material.needsUpdate=true;
      }
    });
  };
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:FLOOR_COLOR,roughness:1})); floor.receiveShadow=true; floor.rotation.x=-Math.PI/2; floor.position.y=NORMAL_FLOOR_Y; scene.add(floor);
  // Faint cyan floor grid (2026-11-27, dark theme): reads as a "high-tech" work surface.
  const grid=new THREE.GridHelper(FLOOR_GRID_SIZE,FLOOR_GRID_DIVISIONS,FLOOR_GRID_COLOR,FLOOR_GRID_COLOR);
  for(const material of [grid.material].flat()){material.transparent=true;material.opacity=FLOOR_GRID_OPACITY;material.depthWrite=false;}
  grid.position.y=NORMAL_FLOOR_Y+0.005;scene.add(grid);
  const tray=new THREE.Mesh(new THREE.BoxGeometry(7,0.12,5),new THREE.MeshStandardMaterial({color:TRAY_COLOR,metalness:0.05,roughness:0.9,bumpMap:clothTexture(),bumpScale:0.012})); tray.receiveShadow=true; tray.position.y=-0.02; tray.visible=!CASE_BODY; scene.add(tray);
  let lastWidth=0,lastHeight=0;
  const resize=new ResizeObserver(()=>{
    const width=Math.floor(container.clientWidth),height=Math.floor(container.clientHeight);
    if(width<1 || height<1 || (width===lastWidth && height===lastHeight)) return;
    lastWidth=width; lastHeight=height;
    // CSS owns display size; the GPU buffer also obeys the pixel budget.
    if(contextAvailable)sizeRenderer();
  }); resize.observe(container);
  const setFastGraphics=(enabled:boolean)=>{
    fastGraphics=enabled;renderer.shadowMap.enabled=!enabled;light.castShadow=!enabled;
    metalReflections(!enabled);
    if(contextAvailable)sizeRenderer();
  };
  const lost=(event:Event)=>{
    event.preventDefault();contextAvailable=false;
    renderer.domElement.dataset.renderState='lost';
    recovery.hidden=false;recovery.textContent='Graphics interrupted. Practice is paused while the 3D view recovers.';
  };
  const restored=()=>{
    contextAvailable=true;setFastGraphics(true);
    renderer.domElement.dataset.renderState='ready';recovery.hidden=true;
    container.dispatchEvent(new Event('suturehero:graphics-recovered'));
  };
  renderer.domElement.addEventListener('webglcontextlost',lost);
  renderer.domElement.addEventListener('webglcontextrestored',restored);
  return {scene,camera,renderer,controls,get renderingAvailable(){return contextAvailable;},setFastGraphics,setMicrosurgery:(enabled:boolean)=>{tray.position.y=enabled?MICRO_TRAY_Y:-.02;floor.position.y=enabled?MICRO_FLOOR_Y:NORMAL_FLOOR_Y;grid.position.y=floor.position.y+.005;},microCloseUp:()=>{controls.target.set(0,.25,0);camera.position.set(-1.8,1.6,2.6);controls.update();},edgeCloseUp:(target:THREE.Vector3)=>{controls.target.copy(target);camera.position.copy(target).add(new THREE.Vector3(-2.2,1.25,1.2));controls.update();},closeUp:(target: THREE.Vector3)=>{controls.target.copy(target); camera.position.copy(target).add(new THREE.Vector3(-2.2,4,3)); controls.update();},resetCamera:()=>{camera.position.copy(DEFAULT_CAMERA); controls.target.set(0,0.5,0); controls.update();}};
}
