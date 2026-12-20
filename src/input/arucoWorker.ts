/// <reference lib="webworker" />
// Classic worker: keep these codes in sync with arucoDictionary.ts.
// check-ring-markers.mjs exercises both decoders against an OpenCV fixture.
const MARKER_CODES = [
  0xb532, 0x0f9a, 0x332d, 0x9946, 0x549e, 0x79cd, 0x9e2e, 0xc4f2, 0xfeda, 0xcf56,
  0xf991, 0x11a7, 0x0eb7, 0x2a0f, 0x24b1, 0x263e, 0x4665, 0x6600, 0x6c5e, 0x76af,
  0x868b, 0xb02b, 0xccd5, 0xdd82, 0xfe47, 0x9471, 0xace4, 0xa554, 0x2123, 0x346f,
  0x4415, 0x57b2, 0x9ecf, 0xf0cb, 0x08ae, 0x0929, 0x1875, 0x04ff, 0x0df6, 0x1c5a,
  0x1718, 0x2a28, 0x328c, 0x38b2, 0x24e8, 0x2eeb, 0x2d3f, 0x4b64, 0x502e, 0x5013
];
function isSupportedMarkerId(id:number){return Number.isInteger(id)&&id>=0&&id<MARKER_CODES.length;}
type MarkerObservation={id:number;corners:Array<{x:number;y:number}>};
type GrayImage={width:number;height:number;data:number[]};
type LegacyDetector={grey:GrayImage;thres:GrayImage;binary:number[];contours:Point[][];
 findCandidates:(contours:Point[][],minSize:number,epsilon:number,minLength:number)=>Point[][];
 clockwiseCorners:(candidates:Point[][])=>Point[][];notTooNear:(candidates:Point[][],distance:number)=>Point[][];
 findMarkers:(image:GrayImage,candidates:Point[][],size:number)=>Array<MarkerObservation&{hammingDistance?:number}>;
 detect:(frame:ImageData)=>MarkerObservation[];candidates?:unknown[];polys?:unknown[]};
type ArucoGlobal={DICTIONARIES:Record<string,{nBits:number;tau:number;codeList:number[]}>;Detector:new(options:{dictionaryName:string;maxHammingDistance:number})=>LegacyDetector};
type CvGlobal={grayscale:(frame:ImageData,image:GrayImage)=>void;adaptiveThreshold:(gray:GrayImage,binary:GrayImage,radius:number,bias:number)=>void;findContours:(image:GrayImage,binary:number[])=>Point[][]};
// Full-scan blur implementation (also compared with the pinned library by check-full-scan.mjs).
/** Same two integer-normalized box passes as js-aruco2 2.0.0, with
 * contiguous rows instead of a linked pixel stack and strided columns.
 * Fuse the threshold comparison into the vertical pass; retain its exact
 * integer rounding, replicated borders, radius and bias. */
function createFastThreshold(mult:readonly number[],shift:readonly number[],fallback:(src:GrayImage,dst:GrayImage,radius:number,threshold:number)=>void){
 let horizontal=new Uint16Array(0),sums=new Int32Array(0);
 return (src:GrayImage,dst:GrayImage,radius:number,threshold:number)=>{
  const {width:w,height:h}=src,n=w*h,m=mult[radius],s=shift[radius];
  if(!Number.isInteger(radius)||radius<0||radius>=mult.length||w<=radius||h<=radius)return fallback(src,dst,radius,threshold);
  if(horizontal.length!==n)horizontal=new Uint16Array(n);
  if(sums.length!==w)sums=new Int32Array(w);
  const input=src.data,output=dst.data;
  for(let y=0;y<h;y++){
   const row=y*w;let sum=(radius+1)*input[row];
   for(let i=1;i<=radius;i++)sum+=input[row+i];
   for(let x=0;x<w;x++){
    horizontal[row+x]=(sum*m)>>>s;
    sum+=input[row+Math.min(w-1,x+radius+1)]-input[row+Math.max(0,x-radius)];
   }
  }
  for(let x=0;x<w;x++){
   let sum=(radius+1)*horizontal[x];
   for(let y=1;y<=radius;y++)sum+=horizontal[y*w+x];
   sums[x]=sum;
  }
  for(let y=0;y<h;y++){
   const row=y*w,leaving=Math.max(0,y-radius)*w,entering=Math.min(h-1,y+radius+1)*w;
   for(let x=0;x<w;x++){
    const blurred=(sums[x]*m)>>>s;
    output[row+x]=input[row+x]-blurred<=-threshold?255:0;
    sums[x]+=horizontal[entering+x]-horizontal[leaving+x];
   }
  }
  dst.width=w;dst.height=h;
 };
}
// End full-scan blur implementation.
const workerScope=self as DedicatedWorkerGlobalScope & {AR?:ArucoGlobal;CV?:CvGlobal};
// Legacy direct worker clients may omit URLs. The app supplies bundled assets.
const legacyLibraryBase='https://cdn.jsdelivr.net/npm/js-aruco2@2.0.0/src/';
let sourceTimestamp:number|undefined;
const sourceNow=()=>sourceTimestamp??performance.now();
let detector:LegacyDetector|null=null;
let grayscaleFrame:ImageData|null=null;
let timings:Record<string,number>={};
function timedMethod<T,K extends keyof T>(object:T,key:K,label:string){
 const original=object[key];if(typeof original!=='function')return;
 object[key]=function(this:unknown,...args:unknown[]){const start=performance.now();try{return (original as (...args:unknown[])=>unknown).apply(this,args);}finally{timings[label]=(timings[label]??0)+performance.now()-start;}} as unknown as T[K];
}

const canvas=new OffscreenCanvas(1,1),ctx=canvas.getContext('2d',{willReadFrequently:true})!;
const source=new OffscreenCanvas(1,1),sourceContext=source.getContext('2d',{willReadFrequently:true})!;
function candidatesOf(){return (Array.isArray(detector?.candidates)?detector.candidates:Array.isArray(detector?.polys)?detector.polys:[])??[];}
function cornersOf(candidate:unknown,ratio:number):Array<{x:number;y:number}>|null{
 const obj=candidate as {corners?:unknown;points?:unknown;vertices?:unknown}|null;
 const vertices=Array.isArray(candidate)?candidate:obj?.corners??obj?.points??obj?.vertices;
 if(!Array.isArray(vertices)||vertices.length!==4)return null;
 const pts=vertices.map((p:unknown)=>{if(Array.isArray(p))return {x:Number(p[0])*ratio,y:Number(p[1])*ratio};const q=p as {x?:number;y?:number};return {x:Number(q?.x)*ratio,y:Number(q?.y)*ratio};});
 return pts.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))?pts:null;
}
async function initialize(libraries?:{cv:string;aruco:string}){
 if(detector)return;
 importScripts(libraries?.cv??legacyLibraryBase+'cv.js',libraries?.aruco??legacyLibraryBase+'aruco.js');
 if(!workerScope.AR)throw Error('ArUco library did not initialize in worker');
 workerScope.AR.DICTIONARIES.SUTUREHERO_4X4_50={nBits:16,tau:2,codeList:MARKER_CODES};
 detector=new workerScope.AR.Detector({dictionaryName:'SUTUREHERO_4X4_50',maxHammingDistance:2});
 const cv=workerScope.CV as CvGlobal & {stackBoxBlurMult:number[];stackBoxBlurShift:number[]};
 cv.adaptiveThreshold=createFastThreshold(cv.stackBoxBlurMult,cv.stackBoxBlurShift,cv.adaptiveThreshold.bind(cv));
 const grayscale=cv.grayscale.bind(cv);
 cv.grayscale=(frame,image)=>{
  // Recovery thresholds often rescan the exact same immutable source image.
  // A local crop replaces d.grey, so only the most recent source can be reused.
  if(frame===grayscaleFrame&&image===detector!.grey)return;
  grayscale(frame,image);grayscaleFrame=image===detector!.grey?frame:null;
  if(markerContrastMode!=='off'){const data=image.data,normalised=markerContrastMode==='twoScale'?normaliseLocalContrastTwoScale(data,image.width,image.height):normaliseLocalContrast(data,image.width,image.height);for(let i=0;i<normalised.length;i++)data[i]=normalised[i];}
 };
 timedMethod(detector,'findCandidates','quadrilateral candidates');timedMethod(detector,'findMarkers','dictionary decoding');
 if(workerScope.CV){timedMethod(workerScope.CV,'grayscale','grayscale');timedMethod(workerScope.CV,'adaptiveThreshold','thresholding');timedMethod(workerScope.CV,'findContours','contour detection');}

}


type Point={x:number;y:number};

const lastMotion=new Map<number,Point>();
let roiHints:MarkerObservation[]=[];
let frameOrigin={x:0,y:0};
const hintSeenAt=new Map<number,number>();
let lastFullScan=0;
const FULL_SCAN_INTERVAL_MS=1200;
let consecutiveRoiMisses=0;
let lastSuccessfulDecodeAt=0;
const ROI_PADDING=90;
const recoveryMisses=new Map<number,number>();
function decodeRegions(frame:ImageData,padding=ROI_PADDING):{markers:MarkerObservation[];candidates:Point[][];pass:string;durationMs:number}|null{
 if(!roiHints.length)return null;
 const start=performance.now();
 const regions:Array<{x:number;y:number;w:number;h:number}>=[];
 for(const marker of roiHints){
  const xs=marker.corners.map(p=>p.x),ys=marker.corners.map(p=>p.y);
  const misses=recoveryMisses.get(marker.id)??0;
  const velocity=lastMotion.get(marker.id)??{x:0,y:0};
  const extra=Math.min(220,misses*45);
  const predictedX=velocity.x*Math.min(3,misses),predictedY=velocity.y*Math.min(3,misses);
  const x=Math.max(0,Math.floor(Math.min(...xs, ...xs.map(v=>v+predictedX))-padding-extra)),y=Math.max(0,Math.floor(Math.min(...ys,...ys.map(v=>v+predictedY))-padding-extra));
  const right=Math.min(frame.width,Math.ceil(Math.max(...xs,...xs.map(v=>v+predictedX))+padding+extra)),bottom=Math.min(frame.height,Math.ceil(Math.max(...ys,...ys.map(v=>v+predictedY))+padding+extra));
  if(right-x>=24&&bottom-y>=24)regions.push({x,y,w:right-x,h:bottom-y});
 }
 if(!regions.length)return null;
 const markers:MarkerObservation[]=[],candidates:Point[][]=[];
 for(const region of regions){
  const cropped=new ImageData(region.w,region.h);
  for(let y=0;y<region.h;y++){
   const offset=((region.y+y)*frame.width+region.x)*4;
   cropped.data.set(frame.data.subarray(offset,offset+region.w*4),y*region.w*4);
  }
  let found=detector!.detect(cropped);
  // A still marker may be missed repeatedly by a single global threshold.
  // Retry locally with contrast enhancement without rescanning the whole camera.
  if(!found.length){
   let low=255,high=0;
   for(let i=0;i<cropped.data.length;i+=4){const v=Math.round(.299*cropped.data[i]+.587*cropped.data[i+1]+.114*cropped.data[i+2]);low=Math.min(low,v);high=Math.max(high,v);}
   if(high-low>=16){
    const enhanced=new ImageData(new Uint8ClampedArray(cropped.data),region.w,region.h);
    const factor=255/(high-low);
    for(let i=0;i<enhanced.data.length;i+=4){const v=Math.round(.299*enhanced.data[i]+.587*enhanced.data[i+1]+.114*enhanced.data[i+2]);const adjusted=Math.max(0,Math.min(255,Math.round((v-low)*factor)));enhanced.data[i]=adjusted;enhanced.data[i+1]=adjusted;enhanced.data[i+2]=adjusted;}
    found=detector!.detect(enhanced);
   }
  }
  for(const marker of found)if(isSupportedMarkerId(marker.id)&&!markers.some(m=>m.id===marker.id))markers.push({...marker,corners:marker.corners.map(p=>({x:p.x+region.x,y:p.y+region.y}))});
  for(const candidate of candidatesOf()){
   const corners=cornersOf(candidate,1);
   if(corners)candidates.push(corners.map(p=>({x:p.x+region.x,y:p.y+region.y})));
  }
 }
 return {markers,candidates,pass:'ROI ('+regions.length+' regions)',durationMs:performance.now()-start};
}

// Refine decoded corners against the actual black/white boundary. A small
// Harris response search with a sub-pixel peak fit corrects pixel quantization without changing IDs or
// allowing corners to jump to a different square.
// Classic worker (no imports): keep in sync with quadraticPeakOffset in subpixelPeak.ts (unit-tested there).
function quadraticPeakOffset(left:number,centre:number,right:number){
 if(![left,centre,right].every(Number.isFinite))return 0;
 const curvature=left-2*centre+right;
 if(curvature>=0)return 0;
 return Math.max(-.5,Math.min(.5,.5*(left-right)/curvature));
}

// Edge-line corner refinement (?cornerRefine=edges). Classic worker copy of src/input/edgeLineCorners.ts (tested
// there; keep in sync): fit each marker side from the grey gradient and intersect neighbouring lines.
let cornerRefineMode:'harris'|'edges'='edges';
// Encoded grey → linear light for edge fitting (cornerRefineSettings.ts linearGreyTable; keep in sync).
let edgeLinearTable:Float32Array|null=null;
function setEdgeGamma(gamma:number){if(!(gamma>1))return void(edgeLinearTable=null);const table=new Float32Array(256);for(let v=0;v<256;v++)table[v]=255*Math.pow(v/255,gamma);edgeLinearTable=table;}
setEdgeGamma(2.2);
// Local contrast normalisation (?markerContrast=local). Classic worker copy of src/input/localContrast.ts
// (tested there); keep the two in sync.
let markerContrastMode:'off'|'local'|'twoScale'='off';
// Undecoded hinted markers re-checked per decode (src/input/decodeRecovery.ts DECODE_RECOVERY_SLOTS; set at init).
let recoverySlots=8;
// Two-scale copy of localContrast.ts normaliseLocalContrastTwoScale (0.536, tested there; keep in sync).
function normaliseLocalContrastTwoScale(grey:ArrayLike<number>,width:number,height:number):Uint8ClampedArray{
 const radius=8,gain=48,minStd=4,block=8,wideR=4,flatRatio=.5,cols=Math.ceil(width/block),rowsB=Math.ceil(height/block),W1=cols+1;
 const sum=new Float64Array(W1*(rowsB+1)),sq=new Float64Array(W1*(rowsB+1)),cnt=new Float64Array(W1*(rowsB+1));
 for(let by=0;by<rowsB;by++)for(let bx=0;bx<cols;bx++){
  let s=0,q=0,n=0;const yEnd=Math.min(height,(by+1)*block),xEnd=Math.min(width,(bx+1)*block);
  for(let y=by*block;y<yEnd;y++)for(let x=bx*block;x<xEnd;x++){const v=grey[y*width+x];s+=v;q+=v*v;n++;}
  const at=(by+1)*W1+bx+1,up=by*W1+bx+1;sum[at]=s+sum[up]+sum[at-1]-sum[up-1];sq[at]=q+sq[up]+sq[at-1]-sq[up-1];cnt[at]=n+cnt[up]+cnt[at-1]-cnt[up-1];
 }
 const wMean=new Float32Array(cols*rowsB),wStd=new Float32Array(cols*rowsB),box=(t:Float64Array,x0:number,y0:number,x1:number,y1:number)=>t[y1*W1+x1]-t[y0*W1+x1]-t[y1*W1+x0]+t[y0*W1+x0];
 for(let by=0;by<rowsB;by++)for(let bx=0;bx<cols;bx++){
  const x0=Math.max(0,bx-wideR),y0=Math.max(0,by-wideR),x1=Math.min(cols,bx+wideR+1),y1=Math.min(rowsB,by+wideR+1),n=box(cnt,x0,y0,x1,y1),m=box(sum,x0,y0,x1,y1)/n,v=box(sq,x0,y0,x1,y1)/n-m*m;
  wMean[by*cols+bx]=m;wStd[by*cols+bx]=Math.sqrt(v>0?v:0);
 }
 const out=new Uint8ClampedArray(width*height),columnSum=new Int32Array(width),columnSquares=new Int32Array(width),leftBlock=new Int32Array(width),rightWeight=new Float32Array(width),rowMean=new Float32Array(cols+1),rowStd=new Float32Array(cols+1);
 for(let x=0;x<width;x++){const bX=Math.min(cols-1,Math.max(0,(x+.5)/block-.5));leftBlock[x]=Math.max(0,Math.min(cols-2,Math.floor(bX)));rightWeight[x]=bX-leftBlock[x];}
 let rowsTop=0,rowsBottom=0;
 for(let y=0;y<height;y++){
  const top=Math.max(0,y-radius),bottom=Math.min(height,y+radius+1);
  while(rowsBottom<bottom){const row=rowsBottom*width;for(let x=0;x<width;x++){const v=grey[row+x];columnSum[x]+=v;columnSquares[x]+=v*v;}rowsBottom++;}
  while(rowsTop<top){const row=rowsTop*width;for(let x=0;x<width;x++){const v=grey[row+x];columnSum[x]-=v;columnSquares[x]-=v*v;}rowsTop++;}
  const bY=Math.min(rowsB-1,Math.max(0,(y+.5)/block-.5)),by0=Math.floor(bY),by1=Math.min(rowsB-1,by0+1),fy=bY-by0;
  for(let bx=0;bx<cols;bx++){rowMean[bx]=wMean[by0*cols+bx]*(1-fy)+wMean[by1*cols+bx]*fy;rowStd[bx]=wStd[by0*cols+bx]*(1-fy)+wStd[by1*cols+bx]*fy;}
  rowMean[cols]=rowMean[cols-1];rowStd[cols]=rowStd[cols-1];
  const rows=bottom-top,row=y*width;let boxSum=0,boxSquares=0;
  for(let x=0;x<Math.min(width,radius+1);x++){boxSum+=columnSum[x];boxSquares+=columnSquares[x];}
  for(let x=0;x<width;x++){
   const left=x-radius>0?x-radius:0,right=x+radius+1<width?x+radius+1:width,count=rows*(right-left),mean=boxSum/count,variance=boxSquares/count-mean*mean,std=Math.sqrt(variance>0?variance:0),value=grey[row+x];
   const small=128+(value-mean)*gain/(std>minStd?std:minStd),bx=leftBlock[x],fx=rightWeight[x],wideStd=rowStd[bx]+(rowStd[bx+1]-rowStd[bx])*fx,flatLimit=flatRatio*wideStd;
   if(std>=flatLimit)out[row+x]=small;
   else{const wideMean=rowMean[bx]+(rowMean[bx+1]-rowMean[bx])*fx,wideValue=128+(value-wideMean)*gain/(wideStd>minStd?wideStd:minStd),w=std/flatLimit;out[row+x]=w*small+(1-w)*wideValue;}
   const entering=x+radius+1;if(entering<width){boxSum+=columnSum[entering];boxSquares+=columnSquares[entering];}
   const leaving=x-radius;if(leaving>=0){boxSum-=columnSum[leaving];boxSquares-=columnSquares[leaving];}
  }
 }
 return out;
}
function normaliseLocalContrast(grey:ArrayLike<number>,width:number,height:number,radius=8):Uint8ClampedArray{
 // Sliding-window sums (0.511), bit-identical to the summed-area version.
 const gain=48,minStd=4,out=new Uint8ClampedArray(width*height),columnSum=new Int32Array(width),columnSquares=new Int32Array(width);
 let rowsTop=0,rowsBottom=0;
 for(let y=0;y<height;y++){
  const top=Math.max(0,y-radius),bottom=Math.min(height,y+radius+1);
  while(rowsBottom<bottom){const row=rowsBottom*width;for(let x=0;x<width;x++){const v=grey[row+x];columnSum[x]+=v;columnSquares[x]+=v*v;}rowsBottom++;}
  while(rowsTop<top){const row=rowsTop*width;for(let x=0;x<width;x++){const v=grey[row+x];columnSum[x]-=v;columnSquares[x]-=v*v;}rowsTop++;}
  const rows=bottom-top,row=y*width,firstRight=Math.min(width,radius+1);let boxSum=0,boxSquares=0;
  for(let x=0;x<firstRight;x++){boxSum+=columnSum[x];boxSquares+=columnSquares[x];}
  for(let x=0;x<width;x++){
   const left=x-radius>0?x-radius:0,right=x+radius+1<width?x+radius+1:width,count=rows*(right-left);
   const mean=boxSum/count,variance=boxSquares/count-mean*mean,std=Math.sqrt(variance>0?variance:0);
   out[row+x]=128+(grey[row+x]-mean)*gain/(std>minStd?std:minStd);
   const entering=x+radius+1;if(entering<width){boxSum+=columnSum[entering];boxSquares+=columnSquares[entering];}
   const leaving=x-radius;if(leaving>=0){boxSum-=columnSum[leaving];boxSquares-=columnSquares[leaving];}
  }
 }
 return out;
}
type GreySampler=(x:number,y:number)=>number;
function edgeBilinear(grey:GreySampler,x:number,y:number){
 const x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;
 const a=grey(x0,y0),b=grey(x0+1,y0),c=grey(x0,y0+1),d=grey(x0+1,y0+1);
 return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy;
}
function edgeOffset(grey:GreySampler,point:{x:number;y:number},normal:{x:number;y:number}){
 const step=.25,search=3,steps:number[]=[],values:number[]=[];
 for(let t=-search-1;t<=search+1;t+=step){steps.push(t);values.push(edgeBilinear(grey,point.x+normal.x*t,point.y+normal.y*t));}
 if(values.some(v=>!Number.isFinite(v)))return null;
 const gradient=values.map((_,i)=>i===0||i===values.length-1?0:Math.abs(values[i+1]-values[i-1]));
 let best=-1,bestIndex=-1;
 for(let i=1;i<values.length-1;i++)if(gradient[i]>best){best=gradient[i];bestIndex=i;}
 if(best<20*step||bestIndex<=1||bestIndex>=values.length-2)return null;
 // Presence judged on camera grey above, position on linear light (edgeLineCorners.ts toLinear; keep in sync).
 if(edgeLinearTable){
  const table=edgeLinearTable,lin=values.map(v=>{const c=Math.min(255,Math.max(0,v)),lo=Math.floor(c),hi=Math.min(255,lo+1);return table[lo]+(table[hi]-table[lo])*(c-lo);});
  best=-1;for(let i=1;i<lin.length-1;i++){gradient[i]=Math.abs(lin[i+1]-lin[i-1]);if(gradient[i]>best){best=gradient[i];bestIndex=i;}}
  if(!(best>0)||bestIndex<=1||bestIndex>=values.length-2)return null;
 }
 let weight=0,sum=0;
 for(let i=1;i<values.length-1;i++){const g=gradient[i]-best/2;if(g<=0||Math.abs(steps[i]-steps[bestIndex])>1.5)continue;weight+=g;sum+=g*steps[i];}
 return weight>0?sum/weight:steps[bestIndex];
}
function fitEdgeLine(points:{x:number;y:number}[]){
 const cx=points.reduce((s,p)=>s+p.x,0)/points.length,cy=points.reduce((s,p)=>s+p.y,0)/points.length;
 let xx=0,xy=0,yy=0;for(const p of points){const dx=p.x-cx,dy=p.y-cy;xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;}
 const angle=.5*Math.atan2(2*xy,xx-yy);
 return {point:{x:cx,y:cy},direction:{x:Math.cos(angle),y:Math.sin(angle)}};
}
function refineCornersByEdges(grey:GreySampler,corners:{x:number;y:number}[]){
 if(corners.length!==4)return corners;
 const lines=corners.map((from,side)=>{
  const to=corners[(side+1)%4],length=Math.hypot(to.x-from.x,to.y-from.y);if(length<8)return null;
  const normal={x:-(to.y-from.y)/length,y:(to.x-from.x)/length},points:{x:number;y:number}[]=[];
  for(let i=0;i<12;i++){
   const t=.2+.6*(i+.5)/12,sample={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
   const offset=edgeOffset(grey,sample,normal);if(offset!==null)points.push({x:sample.x+normal.x*offset,y:sample.y+normal.y*offset});
  }
  return points.length>=5?fitEdgeLine(points):null;
 });
 return corners.map((corner,i)=>{
  const a=lines[(i+3)%4],b=lines[i];if(!a||!b)return corner;
  const cross=a.direction.x*b.direction.y-a.direction.y*b.direction.x;if(Math.abs(cross)<1e-6)return corner;
  const dx=b.point.x-a.point.x,dy=b.point.y-a.point.y,t=(dx*b.direction.y-dy*b.direction.x)/cross;
  const refined={x:a.point.x+a.direction.x*t,y:a.point.y+a.direction.y*t};
  return Math.hypot(refined.x-corner.x,refined.y-corner.y)>3?corner:refined;
 });
}
function refineCorners(frame:ImageData,markers:MarkerObservation[]):MarkerObservation[]{
 if(!markers.length)return markers;
 const w=frame.width,h=frame.height,data=frame.data;
 if(cornerRefineMode==='edges'){
  const grey:GreySampler=(x,y)=>{if(x<0||y<0||x>=w||y>=h)return NaN;const j=(y*w+x)*4;return .299*data[j]+.587*data[j+1]+.114*data[j+2];};
  return markers.map(marker=>({...marker,corners:refineCornersByEdges(grey,marker.corners)}));
 }
 let patch=new Uint8Array(0),patchX=0,patchY=0,patchW=0;
 const pixel=(x:number,y:number)=>patch[(y-patchY)*patchW+x-patchX];
 const score=(x:number,y:number)=>{
  if(x<3||y<3||x>=w-3||y>=h-3)return -Infinity;
  let xx=0,xy=0,yy=0;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const px=x+dx,py=y+dy;
   const gx=(pixel(px+1,py)-pixel(px-1,py))*.5;
   const gy=(pixel(px,py+1)-pixel(px,py-1))*.5;
   xx+=gx*gx;xy+=gx*gy;yy+=gy*gy;
  }
  return xx*yy-xy*xy-.04*(xx+yy)*(xx+yy);
 };
 return markers.map(marker=>({...marker,corners:marker.corners.map(c=>{
  const x=Math.round(c.x),y=Math.round(c.y);if(x<-2||y<-2||x>w+1||y>h+1)return c;
  patchX=Math.max(0,x-5);patchY=Math.max(0,y-5);patchW=Math.min(w-1,x+5)-patchX+1;
  const patchH=Math.min(h-1,y+5)-patchY+1;patch=new Uint8Array(patchW*patchH);
  for(let py=0;py<patchH;py++)for(let px=0;px<patchW;px++){const j=((patchY+py)*w+patchX+px)*4;patch[py*patchW+px]=Math.round(.299*data[j]+.587*data[j+1]+.114*data[j+2]);}
  let best=score(x,y),bx=x,by=y;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const value=score(x+dx,y+dy);
   if(value>best){best=value;bx=x+dx;by=y+dy;}
  }
  // Weak or ambiguous responses should preserve the decoder's original corner.
  if(best<100000)return c;
  // Sub-pixel peak of the corner response around the best whole pixel (parabola fit per axis).
  const subX=quadraticPeakOffset(score(bx-1,by),best,score(bx+1,by));
  const subY=quadraticPeakOffset(score(bx,by-1),best,score(bx,by+1));
  const offsetX=Math.max(-2,Math.min(2,bx+subX-c.x));
  const offsetY=Math.max(-2,Math.min(2,by+subY-c.y));
  return {x:c.x+offsetX,y:c.y+offsetY};
 })}));
}

const adaptiveProfiles=[[2,3],[5,5],[9,7]] as const;
let adaptiveProfile=0,lastAdaptiveScan=-Infinity,lastAdaptiveExplore=-Infinity;
function decodedCandidates(width:number,epsilons:readonly number[]){
 const d=detector!;const found:MarkerObservation[]=[];
 for(const epsilon of epsilons){
  const quads=d.notTooNear(d.clockwiseCorners(d.findCandidates(d.contours,Math.max(16,width*.005),epsilon,6)),3);
  // Bound candidate work on busy backgrounds; retries require an exact code.
  const score=(quad:Point[])=>quad.reduce((n,p,i)=>n+Math.hypot(p.x-quad[(i+1)%4].x,p.y-quad[(i+1)%4].y),0);
  quads.sort((a,b)=>score(b)-score(a));
  // A 4x4 code plus border has six cells: warp to an exact 6x10 grid.
  found.push(...d.findMarkers(d.grey,quads.slice(0,64),60).filter(m=>m.hammingDistance===0));
 }
 return found;
}
function adaptiveDecode(frame:ImageData,profile:number){
 const d=detector!,cv=workerScope.CV!,[radius,bias]=adaptiveProfiles[profile];
 cv.grayscale(frame,d.grey);cv.adaptiveThreshold(d.grey,d.thres,radius,bias);
 d.contours=cv.findContours(d.thres,d.binary);
 return decodedCandidates(frame.width,[.025,.05]);
}
function recoverNative(frame:ImageData,original:MarkerObservation[]){
 const found=[...decodedCandidates(frame.width,[.025,.075])];
 const ids=new Set([...original,...found].map(m=>m.id));
 // Recover recently seen faces locally at native resolution. Recognizing one
 // easy face must not suppress recovery of the other instruments/faces.
 for(const marker of roiHints.filter(m=>!ids.has(m.id)&&sourceNow()-(hintSeenAt.get(m.id)??-Infinity)<1500).slice(0,recoverySlots)){
  const xs=marker.corners.map(p=>p.x),ys=marker.corners.map(p=>p.y);
  const side=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  if(side>240)continue;
  const pad=Math.max(12,side*.6),left=Math.max(0,Math.floor(Math.min(...xs)-pad)),top=Math.max(0,Math.floor(Math.min(...ys)-pad));
  const width=Math.min(frame.width-left,Math.ceil(side+pad*2)),height=Math.min(frame.height-top,Math.ceil(side+pad*2));
  if(width<12||height<12)continue;
  const crop=new ImageData(width,height);
  for(let y=0;y<height;y++)crop.data.set(frame.data.subarray(((top+y)*frame.width+left)*4,((top+y)*frame.width+left+width)*4),y*width*4);
  for(let profile=0;profile<adaptiveProfiles.length;profile++){
   const recovered=adaptiveDecode(crop,profile).filter(m=>m.id===marker.id);
   if(recovered.length){found.push(...recovered.map(m=>({...m,corners:m.corners.map(p=>({x:p.x+left,y:p.y+top}))})));ids.add(marker.id);break;}
  }
 }
 // Always retain the baseline full scan. Periodic alternate full scans also
 // discover new weak faces, even while another marker is recognized.
 if(original.length===0||sourceNow()-lastAdaptiveScan>=500){
  lastAdaptiveScan=sourceNow();
  const explore=lastAdaptiveScan-lastAdaptiveExplore>=1000;
  if(explore){lastAdaptiveExplore=lastAdaptiveScan;adaptiveProfile=(adaptiveProfile+1)%adaptiveProfiles.length;}
  let adaptiveFound=false;
  const passes=frame.width*frame.height<=640*480?3:1;
  for(let attempt=0;attempt<passes;attempt++){
   const profile=(adaptiveProfile+attempt)%adaptiveProfiles.length;
   const recovered=adaptiveDecode(frame,profile);found.push(...recovered);
   if(recovered.length){adaptiveProfile=profile;adaptiveFound=true;break;}
  }
  if(!adaptiveFound)adaptiveProfile=(adaptiveProfile+1)%adaptiveProfiles.length;
 }
 return found;
}


function detect(frame:ImageData){
 grayscaleFrame=null;
 timings={};
 const start=performance.now();
 const now=sourceNow();
 const recovering=consecutiveRoiMisses>0||[...recoveryMisses.values()].some(n=>n>0);
 // Prioritize reliable reacquisition over ROI speed: stale ROI hints can
 // repeatedly miss a perfectly still, clearly visible marker.
 const useFull=true;
 const local=useFull?null:decodeRegions(frame);
 // If the marker rotated outside its normal crop, expand locally before
 // paying for a full-frame scan. A stationary instrument stays in one area.
 const expanded=local&&local.markers.length===0?decodeRegions(frame,ROI_PADDING*2):null;
 const effectiveLocal=expanded&&expanded.markers.length?expanded:local;
 const raw=effectiveLocal?effectiveLocal.markers:detector!.detect(frame);
 if(effectiveLocal){consecutiveRoiMisses=raw.length?0:consecutiveRoiMisses+1;}else{consecutiveRoiMisses=0;}
 if(!effectiveLocal)lastFullScan=now;
 const nativeRecovery=effectiveLocal?[]:recoverNative(frame,raw);
 const all=[...raw,...nativeRecovery],candidates:Point[][]=effectiveLocal?[...effectiveLocal.candidates]:[...candidatesOf()].map(c=>cornersOf(c,1)).filter((c):c is Point[]=>!!c);
 let pass=effectiveLocal?effectiveLocal.pass+(expanded&&expanded.markers.length?' · expanded':''):'Full frame',contrast='Unmodified';
 if(nativeRecovery.length)pass+=' + native candidate/adaptive recovery';
 // Expensive fallback passes only run during periodic full-frame reacquisition.
 if(all.length===0&&!effectiveLocal){
  const w=Math.max(1,Math.round(frame.width/2)),h=Math.max(1,Math.round(frame.height/2)),ratio=frame.width/w;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  if(source.width!==frame.width||source.height!==frame.height){source.width=frame.width;source.height=frame.height;}
  sourceContext.putImageData(frame,0,0);
  ctx.drawImage(source,0,0,w,h);
  const reduced=ctx.getImageData(0,0,w,h);
  const histogram=new Uint32Array(256);
  for(let i=0;i<reduced.data.length;i+=4){const v=Math.round(.299*reduced.data[i]+.587*reduced.data[i+1]+.114*reduced.data[i+2]);histogram[v]++;}
  let acc=0,low=0,high=255;
  for(let i=0;i<256;i++){acc+=histogram[i];if(acc>=w*h*.02){low=i;break;}}
  acc=0;for(let i=255;i>=0;i--){acc+=histogram[i];if(acc>=w*h*.02){high=i;break;}}
  if(high-low>=12){const factor=255/(high-low);for(let i=0;i<reduced.data.length;i+=4){const v=Math.round(.299*reduced.data[i]+.587*reduced.data[i+1]+.114*reduced.data[i+2]);const y=Math.max(0,Math.min(255,Math.round((v-low)*factor)));reduced.data[i]=y;reduced.data[i+1]=y;reduced.data[i+2]=y;}contrast='Stretched '+low+'–'+high;}
  const fallback=detector!.detect(reduced);
  all.push(...fallback.map(m=>({...m,corners:m.corners.map(p=>({x:p.x*ratio,y:p.y*ratio}))})));
  candidates.push(...candidatesOf().map(c=>cornersOf(c,ratio)).filter((c):c is Array<{x:number;y:number}>=>!!c));
  pass='Original + half-resolution contrast';
  if(fallback.length===0){
   const gray=new Uint8Array(w*h),integral=new Float64Array((w+1)*(h+1));
   for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){const i=(y*w+x)*4,v=Math.round(.299*reduced.data[i]+.587*reduced.data[i+1]+.114*reduced.data[i+2]);gray[y*w+x]=v;row+=v;integral[(y+1)*(w+1)+x+1]=integral[y*(w+1)+x+1]+row;}}
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const x0=Math.max(0,x-12),x1=Math.min(w,x+13),y0=Math.max(0,y-12),y1=Math.min(h,y+13),sum=integral[y1*(w+1)+x1]-integral[y0*(w+1)+x1]-integral[y1*(w+1)+x0]+integral[y0*(w+1)+x0],v=gray[y*w+x]>sum/((x1-x0)*(y1-y0))-7?255:0,i=(y*w+x)*4;reduced.data[i]=v;reduced.data[i+1]=v;reduced.data[i+2]=v;}
   const adaptive=detector!.detect(reduced);
   all.push(...adaptive.map(m=>({...m,corners:m.corners.map(p=>({x:p.x*ratio,y:p.y*ratio}))})));
   candidates.push(...candidatesOf().map(c=>cornersOf(c,ratio)).filter((c):c is Array<{x:number;y:number}>=>!!c));
   pass='Original + contrast + adaptive';contrast+=' · local mean threshold';
  }
 }
 const unique=new Map<number,MarkerObservation>();
 for(const marker of all)if(isSupportedMarkerId(marker.id)&&marker.corners.length===4&&!unique.has(marker.id))unique.set(marker.id,marker);
 const refinementStarted=performance.now();const decoded=refineCorners(frame,[...unique.values()]);timings['corner refinement']=performance.now()-refinementStarted;
 if(decoded.length){for(const marker of decoded)recoveryMisses.delete(marker.id);lastSuccessfulDecodeAt=sourceNow();const merged=new Map(roiHints.map(m=>[m.id,m]));for(const m of decoded){merged.set(m.id,m);hintSeenAt.set(m.id,sourceNow());}roiHints=[...merged.values()];}
 // Expire stale search hints: a marker that has been absent should not
 // permanently trap the decoder in the wrong part of the image.
 if(!decoded.length&&sourceNow()-lastSuccessfulDecodeAt>4000){roiHints=[];consecutiveRoiMisses=0;}
 const found=[...decoded];
 return {found,candidates,diagnostics:{timings,candidateCount:candidates.length,rawMarkerCount:new Set(all.map(m=>m.id)).size,recognizedCount:found.length,rejectedCount:all.filter(m=>!isSupportedMarkerId(m.id)).length,durationMs:performance.now()-start,note:(decoded.length?'Markers decoded':'No tracked marker'),pass,contrast}};
}
// Decode regions can arrive as transferred, cropped ImageBitmaps (build 0.121): read their pixels here, off the main thread.
let readbackMs=0;
let cropCanvas:OffscreenCanvas|null=null,cropContext:OffscreenCanvasRenderingContext2D|null=null;
function readCropBitmap(bitmap:ImageBitmap):ImageData{
 if(!cropCanvas||cropCanvas.width!==bitmap.width||cropCanvas.height!==bitmap.height){cropCanvas=new OffscreenCanvas(bitmap.width,bitmap.height);cropContext=cropCanvas.getContext('2d',{willReadFrequently:true});}
 cropContext!.drawImage(bitmap,0,0);bitmap.close();
 return cropContext!.getImageData(0,0,cropCanvas.width,cropCanvas.height);
}
self.onmessage=async(e:MessageEvent<{type:string;at?:number;frame?:ImageData;bitmap?:ImageBitmap;id?:number;flowOnly?:boolean;libraries?:{cv:string;aruco:string};cornerRefine?:string;edgeGamma?:number;markerContrast?:string;recoverySlots?:number;markers?:MarkerObservation[];origin?:{x:number;y:number}}>)=>{
 try{
  sourceTimestamp=e.data.at;
  if(e.data.type==='init'){cornerRefineMode=e.data.cornerRefine==='harris'?'harris':'edges';setEdgeGamma(Number(e.data.edgeGamma??2.2));markerContrastMode=e.data.markerContrast==='local'?'local':e.data.markerContrast==='twoScale'?'twoScale':'off';if(Number.isInteger(e.data.recoverySlots)&&e.data.recoverySlots!>0)recoverySlots=e.data.recoverySlots!;await initialize(e.data.libraries);self.postMessage({type:'ready'});}
  else if(e.data.type==='seed'){
   const markers=(e.data.markers??[]).map(m=>({...m,corners:m.corners.map(p=>({x:p.x-frameOrigin.x,y:p.y-frameOrigin.y}))}));
   const merged=new Map(roiHints.map(m=>[m.id,m]));
   for(const marker of markers){merged.set(marker.id,marker);hintSeenAt.set(marker.id,sourceNow());recoveryMisses.delete(marker.id);}
   roiHints=[...merged.values()];
  }
  else if(e.data.type==='detect'&&e.data.bitmap&&!e.data.frame){const started=performance.now();e.data.frame=readCropBitmap(e.data.bitmap);readbackMs=performance.now()-started;}
  if(e.data.type==='detect'&&e.data.frame){const origin=e.data.origin??{x:0,y:0},dx=frameOrigin.x-origin.x,dy=frameOrigin.y-origin.y;if(dx||dy)roiHints=roiHints.map(m=>({...m,corners:m.corners.map(p=>({x:p.x+dx,y:p.y+dy}))}));frameOrigin=origin;const result=detect(e.data.frame);if(readbackMs&&result.diagnostics)result.diagnostics.timings={...(result.diagnostics.timings??{}),'worker readback':readbackMs};readbackMs=0;self.postMessage({type:'result',id:e.data.id,...result});}
 }catch(error){self.postMessage({type:'error',id:e.data.id,message:String(error)});}
};
