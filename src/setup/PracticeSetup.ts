import {resolveSiteSkin,type SkinLook} from '../environments/bodySites';
import {SKIN_TYPES} from '../environments/SkinTypes';
export interface NeedleProfile {id:string;label:string;radius:number;arc:number;tip:'cutting'|'taper';description:string}
/** Representative practice-scale profiles; commercial codes vary by product. */
export const NEEDLES:NeedleProfile[]=[
 {id:'ps2',label:'PS-2 · 3/8 cutting',radius:.3,arc:Math.PI*.75,tip:'cutting',description:'Small skin needle'},
 {id:'ct1',label:'CT-1 · 1/2 taper',radius:.43,arc:Math.PI,tip:'taper',description:'Larger taper needle'},
 {id:'sh',label:'SH · 1/2 taper',radius:.33,arc:Math.PI,tip:'taper',description:'Small half-circle taper'},
 {id:'fs2',label:'FS-2 · 3/8 cutting',radius:.29,arc:Math.PI*.75,tip:'cutting',description:'Skin cutting needle'},
 {id:'p3',label:'P-3 · 3/8 cutting',radius:.24,arc:Math.PI*.75,tip:'cutting',description:'Fine skin needle'},
 {id:'bv1',label:'BV-1 · 3/8 taper',radius:.22,arc:Math.PI*.75,tip:'taper',description:'Fine vascular needle'},
 // Sandbox default in the browser (2026-11-15): PS-2 radius with a shorter arc (0.6π ≈ 108°, ≈ 15 mm), so a free pass
 // needs less rotation. Not a catalogue needle, and too short for the guided bite (needs ≈ 133°): the guided exercise uses the PS-2.
 {id:'trainer',label:'Short trainer needle · 108° (Sandbox)',radius:.3,arc:Math.PI*.6,tip:'cutting',description:'Shorter practice needle: easier to complete a free pass'},
];
/**
 * `weight` scales gravity on the thread (2026-12-20, build 0.544; 1 = the weight every thread had
 * before). Nylon and Prolene monofilament are very light for their stiffness, so a free end holds its
 * curl instead of hanging straight. Illustrative values, not measured.
 */
export interface SutureProfile {id:string;label:string;color:number;drag:number;bend:number;friction:number;weight:number}
export const SUTURES:SutureProfile[]=[
 {id:'prolene',label:'Prolene · blue',color:0x315b9c,drag:.986,bend:1,friction:1,weight:1},
 {id:'nylon',label:'Nylon · black',color:0x24242c,drag:.982,bend:1.18,friction:1.12,weight:.3},
 {id:'monocryl',label:'Monocryl · violet',color:0x8050ad,drag:.979,bend:.85,friction:1.18,weight:.7},
 // Braided (roadmap "Suture material choice"): more drag through tissue and grip on itself, soft with little memory. Illustrative values.
 {id:'silk',label:'Silk · braided black',color:0x1b2230,drag:.972,bend:.7,friction:1.45,weight:1},
];
/** Needles that can complete the guided exercise's bite (all but the Sandbox trainer). */
export const GUIDED_NEEDLES=NEEDLES.filter(p=>p.id!=='trainer');
/** A skin type or a body site (src/environments/bodySites.ts): sites add a wound gap and a skin look. */
export interface SkinProfile {readonly id:string;readonly label:string;readonly dermalBottom:number;readonly tear:{readonly degrees:number;readonly units:number;readonly seconds:number};readonly gap?:number;readonly undermined?:boolean;readonly look?:SkinLook;readonly site?:{readonly id:string;readonly thickness:number;readonly toughness:number;readonly tension:number}}
/** Undermining frees the edges: the wound gap (and the pull to close it) drops to this share. */
export const UNDERMINED_GAP_FACTOR=.7;
/** Standard skin wound gap (scene units), used when a skin type does not set one. */
const STANDARD_SKIN_GAP=.1;
/** Browser default suture since 0.544 (Lance): black nylon, light with high memory. Tests keep SUTURES[0] (Prolene). */
export const BROWSER_DEFAULT_SUTURE='nylon';
export function resolveSetup(search='',options:{trainerDefault?:boolean}={}){
 const params=new URLSearchParams(search);
 const microsurgery=params.get('environment')==='microsurgery';
 const fallback=options.trainerDefault&&!microsurgery?NEEDLES.find(p=>p.id==='trainer')!:NEEDLES[0];
 const baseSkin=(resolveSiteSkin(params) as SkinProfile|null)??(SKIN_TYPES.find(p=>p.id===params.get('skin'))??SKIN_TYPES[1]) as SkinProfile;
 // Undermining before closure (roadmap): freed edges come together under less tension.
 const skin=params.get('undermined')==='1'?{...baseSkin,gap:(baseSkin.gap??STANDARD_SKIN_GAP)*UNDERMINED_GAP_FACTOR,undermined:true}:baseSkin;
 return {environment:microsurgery?'microsurgery':'skin',skin,needle:NEEDLES.find(p=>p.id===params.get('needle'))??fallback,suture:SUTURES.find(p=>p.id===params.get('suture'))??(options.trainerDefault?SUTURES.find(p=>p.id===BROWSER_DEFAULT_SUTURE)!:SUTURES[0]),knotEngine:params.get('knot')??'classic'};
}
// A setup change reloads the practice so every module receives one consistent profile.
// In the browser the skin Sandbox defaults to the short trainer needle; tests and microsurgery keep the PS-2.
// A knot-engine worker gets the page's query string as its name (src/knot/worker/knotWorkerPort.ts).
const workerName=typeof window==='undefined'&&typeof self!=='undefined'?(self as {name?:string}).name:undefined;
const pageSearch=typeof window!=='undefined'?window.location.search:workerName?.startsWith('?')?workerName:'';
export const PRACTICE_SETUP=resolveSetup(pageSearch,{trainerDefault:typeof window!=='undefined'||pageSearch!==''});
