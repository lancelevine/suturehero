import {expect,it} from 'vitest';
import {PredictiveDecodeSearch} from './PredictiveDecodeSearch';
const marker=(id=0,x=900)=>({id,corners:[{x,y:450},{x:x+40,y:450},{x:x+40,y:490},{x,y:490}]});
const groups=[[0,1,2,3,4,5],[10,11,12,13,14,15]];
it('preserves native pixels, predicts motion and performs periodic full scans',()=>{
 const s=new PredictiveDecodeSearch();expect(s.plan([marker()],0,1920,1080,true,groups).kind).toBe('full');s.result([marker()]);
 const a=s.plan([marker(0,920)],70,1920,1080,true,groups);expect(a.kind).toBe('predicted');expect(a.width*a.height).toBeLessThan(1920*1080*.2);expect(a.left+a.width).toBeGreaterThan(1040);
 expect(s.plan([marker()],200,1920,1080,true,groups).kind).toBe('predicted');s.result([marker()]);
 // Periodic discovery (build 0.124): a quarter-frame tile every 250 ms instead of one whole frame per second.
 const tile=s.plan([marker()],260,1920,1080,true,groups);expect(tile.kind).toBe('discovery');expect(tile.width*tile.height).toBeLessThan(1920*1080*.45);
});
it('covers the whole frame with overlapping discovery tiles, and a tile is never a miss',()=>{
 const s=new PredictiveDecodeSearch();s.plan([marker()],0,1920,1080,true,groups);s.result([marker()]);
 const tiles=[1,2,3,4].map(i=>{const r=s.plan([marker()],i*260,1920,1080,true,groups);s.result([]);return r;});
 expect(tiles.every(t=>t.kind==='discovery')).toBe(true);
 for(const [x,y] of [[0,0],[1919,0],[0,1079],[1919,1079],[960,540],[955,535]])expect(tiles.some(t=>x>=t.left&&x<t.left+t.width&&y>=t.top&&y<t.top+t.height)).toBe(true);
 // A marker straddling the centre lies wholly inside at least one tile.
 const box={x0:930,y0:520,x1:990,y1:580};
 expect(tiles.some(t=>box.x0>=t.left&&box.x1<t.left+t.width&&box.y0>=t.top&&box.y1<t.top+t.height)).toBe(true);
 // Empty tile results did not count as misses: the next plan is still a normal prediction.
 expect(s.plan([marker()],1100,1920,1080,true,groups).kind).toBe('predicted');
});
it('expands after a miss, then falls back to full scans until recovery',()=>{
 const s=new PredictiveDecodeSearch();s.plan([marker()],0,1920,1080,true,groups);s.result([marker()]);const a=s.plan([marker()],65,1920,1080,true,groups);s.result([]);const b=s.plan([],130,1920,1080,true,groups);expect(b.kind).toBe('expanded');expect(b.width).toBeGreaterThan(a.width);s.result([]);expect(s.plan([],195,1920,1080,true,groups).kind).toBe('full');s.result([]);expect(s.plan([],260,1920,1080,true,groups).kind).toBe('full');
});
it('accepts face changes within an instrument but recovers a separately missing instrument',()=>{
 const s=new PredictiveDecodeSearch();s.plan([marker(),marker(10,400)],0,1920,1080,true,groups);s.result([marker(1),marker(11,400)]);expect(s.plan([marker(1),marker(11,400)],65,1920,1080,true,groups).kind).toBe('predicted');s.result([marker(1)]);expect(s.plan([marker(1)],130,1920,1080,true,groups).kind).toBe('expanded');
});
it('bounds searches, expires old hints, and retains an explicit full-frame option',()=>{
 const s=new PredictiveDecodeSearch();s.plan([marker()],0,1920,1080,true,groups);s.result([marker()]);expect(s.plan([marker()],65,1920,1080,false,groups).kind).toBe('full');expect(s.plan([],600,1920,1080,true,groups).kind).toBe('full');expect(s.plan([marker()],650,640,480,true,groups).kind).toBe('full');
});
it('tiles the OV9281 frame (1280×800) completely, each tile inside the frame',()=>{
 const s=new PredictiveDecodeSearch();s.plan([marker(0,600)],0,1280,800,true,groups);s.result([marker(0,600)]);
 const tiles=[1,2,3,4].map(i=>{const r=s.plan([marker(0,600)],i*260,1280,800,true,groups);s.result([]);return r;});
 expect(tiles.every(t=>t.kind==='discovery'&&t.left>=0&&t.top>=0&&t.left+t.width<=1280&&t.top+t.height<=800)).toBe(true);
 for(let x=0;x<1280;x+=40)for(let y=0;y<800;y+=40)expect(tiles.some(t=>x>=t.left&&x<t.left+t.width&&y>=t.top&&y<t.top+t.height)).toBe(true);
});
it('stops full-scanning for an instrument that flow tracks but a full scan cannot decode (0.514)',()=>{
 // Flow keeps hinting both instruments; the decoder only ever reads instrument 0 (e.g. instrument 1 is edge-on).
 const run=(s:PredictiveDecodeSearch)=>{const kinds:string[]=[];s.plan([marker(),marker(10,400)],0,1920,1080,true,groups);s.result([marker()]);
  for(let i=1;i<=8;i++){const now=i*60;const r=s.plan([marker(),marker(10,400)],now,1920,1080,true,groups);s.result(r.kind==='discovery'?[]:[marker()]);kinds.push(r.kind);}return kinds;};
 const strict=run(new PredictiveDecodeSearch(false)),forgiving=run(new PredictiveDecodeSearch(true));
 expect(strict.filter(k=>k==='full').length).toBeGreaterThanOrEqual(4);
 expect(forgiving.filter(k=>k==='full').length).toBeLessThanOrEqual(1);
 // Once instrument 1 decodes again, missing it counts as a miss again.
 const s=new PredictiveDecodeSearch(true);run(s);const both=[marker(),marker(10,400)];
 for(let now=600;;now+=20){const r=s.plan(both,now,1920,1080,true,groups);if(r.kind!=='discovery'){s.result(both);break;}s.result([]);}
 expect(s.plan(both,700,1920,1080,true,groups).kind).toBe('predicted');s.result([marker()]);expect(s.plan(both,720,1920,1080,true,groups).kind).toBe('expanded');
});
it('reads the decode-miss switch from the URL',async()=>{
 const {decodeMissForgivenRequested}=await import('./PredictiveDecodeSearch');
 expect(decodeMissForgivenRequested('')).toBe(true);expect(decodeMissForgivenRequested('?decodeMiss=strict')).toBe(false);
});
it('ignores a tracked ID that belongs to no instrument (0.518)',()=>{
 const stray=marker(37,1500);
 const run=(forgiving:boolean)=>{const s=new PredictiveDecodeSearch(forgiving);s.plan([marker(),stray],0,1920,1080,true,groups);s.result([marker()]);
  const kinds:string[]=[];for(let i=1;i<=6;i++){const r=s.plan([marker(),stray],i*60,1920,1080,true,groups);s.result(r.kind==='discovery'?[]:[marker()]);kinds.push(r.kind);}
  const box=s.plan([marker(),stray],420,1920,1080,true,groups);return {kinds,box};};
 expect(run(true).kinds.every(k=>k==='predicted'||k==='discovery')).toBe(true);
 const box=run(true).box;expect(box.left+box.width).toBeLessThan(1500);
 expect(run(false).kinds).toContain('full');
});
