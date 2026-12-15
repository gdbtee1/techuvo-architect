/** V73Q4 overhead slab cutting workspace. Reuses V73Q3 draft + V73K validation.
 * Rendered over Explore's 3D viewport; physical camera and colliders are untouched.
 */
import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import type {Point2D,ArchitecturalSpace} from '../../types/architecture';
import {useArchitectStore} from '../../store/useArchitectStore';
import {useSlabCutDrawV73Q3} from '../../store/useSlabCutDrawV73Q3';
import {detectPlanarRooms} from '../../engine/geometry/planarRooms';
import {resolveFloorRegionsV67B} from '../../engine/geometry/floorRegionsV67B';
import {cutTargetV73Q3} from '../../engine/geometry/slabCut3DV73Q3';
import {fitSlabCutPlanV73Q4,slabWorldToScreenV73Q4,slabScreenToWorldV73Q4,slabRectFromDragV73Q4} from '../../engine/geometry/slabCutPlanV73Q4';

const W=880,H=560;
const EMPTY_SPACES:ArchitecturalSpace[]=[];
type Drag={kind:'rectangle';start:Point2D;end:Point2D}|{kind:'vertex';index:number};
const button={border:'1px solid #a8c5cd',borderRadius:0,background:'#fff',color:'#184652',padding:'6px 10px',cursor:'pointer'} as const;
export default function SlabCutPlanViewV73Q4(){
 const draft=useSlabCutDrawV73Q3(s=>s.draft);
 const add=useSlabCutDrawV73Q3(s=>s.add);
 const move=useSlabCutDrawV73Q3(s=>s.move);
 const setRectangle=useSlabCutDrawV73Q3(s=>s.setRectangle);
 const selectExisting=useSlabCutDrawV73Q3(s=>s.selectExisting);
 const plan=useArchitectStore(s=>s.plan);
 const [pan,setPan]=useState<Point2D>({x:0,y:0});
 const [zoom,setZoom]=useState(1);
 const [rectanglePreview,setRectanglePreview]=useState<Point2D[]|null>(null);
 const svg=useRef<SVGSVGElement>(null);
 const drag=useRef<Drag|null>(null);
 const level=plan.levels?.find(l=>l.id===draft?.targetLevelId);
 const walls=level?.id===plan.activeLevelId?plan.walls:(level?.walls??plan.walls);
 const spaces=level?.id===plan.activeLevelId?(plan.spaces??EMPTY_SPACES):(level?.spaces??EMPTY_SPACES);
 const saved=useMemo(()=> (plan.bimV65?.manualSlabVoidsV66??[]).filter(v=>v.targetLevelId===draft?.targetLevelId),
  [plan.bimV65?.manualSlabVoidsV66,draft?.targetLevelId]);
 const region=useMemo(()=>resolveFloorRegionsV67B(detectPlanarRooms(walls),spaces,level?.elevation??0),[walls,spaces,level?.elevation]);
 const fit=useMemo(()=>fitSlabCutPlanV73Q4([
  ...walls.flatMap(w=>[w.start,w.end]),...region.regions.flatMap(r=>r.boundary),
  ...saved.flatMap(v=>v.footprint)],W,H),[walls,region,saved]);
 const camera={center:{x:fit.center.x+pan.x,y:fit.center.y+pan.y},pixelsPerMeter:fit.pixelsPerMeter*zoom};
 const toScreen=(point:Point2D)=>slabWorldToScreenV73Q4(point,camera,W,H);
 const fromScreen=(point:Point2D)=>slabScreenToWorldV73Q4(point,camera,W,H);
 const path=(points:readonly Point2D[])=>points.map(p=>`${toScreen(p).x},${toScreen(p).y}`).join(' ');
 const target=draft&&cutTargetV73Q3(plan,draft.sourceLevelId,draft.source);
 const valid=!!draft&&!!target&&target.targetLevelId===draft.targetLevelId;
 const gridStep=camera.pixelsPerMeter<14?5:camera.pixelsPerMeter<30?2:1;
 const horizontal=Array.from({length:Math.min(120,Math.ceil(H/camera.pixelsPerMeter/gridStep)+3)},(_,i)=>
  (Math.floor((camera.center.y-H/(2*camera.pixelsPerMeter))/gridStep)+i)*gridStep);
 const vertical=Array.from({length:Math.min(120,Math.ceil(W/camera.pixelsPerMeter/gridStep)+3)},(_,i)=>
  (Math.floor((camera.center.x-W/(2*camera.pixelsPerMeter))/gridStep)+i)*gridStep);
 useEffect(()=>{
  const onKey=(e:KeyboardEvent)=>{
   if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.code)||
      e.altKey||e.ctrlKey||e.metaKey)return;
   const element=e.target as HTMLElement|null;
   if(element?.closest('input, textarea, select, [contenteditable="true"]'))return;
   e.preventDefault();
   const step=(e.shiftKey?1.2:.35)/zoom;
   setPan(p=>({x:p.x+(e.code==='KeyD'||e.code==='ArrowRight'?step:0)-(e.code==='KeyA'||e.code==='ArrowLeft'?step:0),
    y:p.y+(e.code==='KeyS'||e.code==='ArrowDown'?step:0)-(e.code==='KeyW'||e.code==='ArrowUp'?step:0)}));
  };
  window.addEventListener('keydown',onKey);
  return ()=>window.removeEventListener('keydown',onKey);
 },[zoom]);
 if(!draft||draft.view!=='plan'||!valid)return null;
 function pointFromEvent(e:ReactPointerEvent<SVGSVGElement>):Point2D|null{
  const node=svg.current,ctm=node?.getScreenCTM();
  if(!node||!ctm)return null;
  const pos=node.createSVGPoint();pos.x=e.clientX;pos.y=e.clientY;
  const p=pos.matrixTransform(ctm.inverse());
  return fromScreen({x:p.x,y:p.y});
 }
 function pointerDown(e:ReactPointerEvent<SVGSVGElement>){
  if(e.button!==0||!draft||!valid||draft.review)return;
  const world=pointFromEvent(e);if(!world)return;
  e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
  if(draft.tool==='rectangle'){
   drag.current={kind:'rectangle',start:world,end:world};setRectanglePreview(null);
  }else add(world);
 }
 function pointerMove(e:ReactPointerEvent<SVGSVGElement>){
  const d=drag.current;if(!d)return;
  const world=pointFromEvent(e);if(!world)return;
  if(d.kind==='rectangle'){
   d.end=world;setRectanglePreview(slabRectFromDragV73Q4(d.start,world));
  }else move(d.index,world);
 }
 function pointerUp(e:ReactPointerEvent<SVGSVGElement>){
  const d=drag.current;if(!d)return;
  e.stopPropagation();drag.current=null;
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(d.kind==='rectangle'){
   const world=pointFromEvent(e)??d.end;
   const rectangle=slabRectFromDragV73Q4(d.start,world);
   if(rectangle)setRectangle(rectangle);
   setRectanglePreview(null);
  }
 }
 function startVertex(i:number,e:ReactPointerEvent<SVGCircleElement>){
  if(e.button!==0||!draft)return;
  e.stopPropagation();
  drag.current={kind:'vertex',index:i};
  svg.current?.setPointerCapture(e.pointerId);
 }
 return <div aria-label="Slab Cut View" style={{position:'absolute',top:78,left:16,right:326,bottom:16,zIndex:54,
  display:'flex',flexDirection:'column',border:'1px solid #a7c3ca',background:'#f6faf9',color:'#244b54',
  boxShadow:'0 12px 36px rgba(23,47,56,.25)',pointerEvents:'auto',minWidth:240}}>
  <div style={{display:'flex',justifyContent:'space-between',gap:8,padding:'9px 12px',background:'#edf7f8',alignItems:'center',flexWrap:'wrap'}}>
   <div><strong>Slab Carve · Precision plan</strong><div style={{fontSize:11,color:'#647c83'}}>
    {level?.name??'Selected floor'} · {draft.source==='ceiling'?'Cut from ceiling below':'Cut from slab above'} · Overhead plan · switch to drone for real wall/floor finishes</div></div>
   <div style={{display:'flex',gap:5}}>
    <button type="button" style={button} onClick={()=>{setPan({x:0,y:0});setZoom(1);}}>Fit</button>
    <button type="button" style={button} aria-label="Zoom out" onClick={()=>setZoom(z=>Math.max(.45,z/1.25))}>−</button>
    <button type="button" style={button} aria-label="Zoom in" onClick={()=>setZoom(z=>Math.min(5,z*1.25))}>+</button>
    <button type="button" style={{...button,background:'#d3f0f1'}} onClick={()=>useSlabCutDrawV73Q3.getState().setView('3d')}>3D drone · real materials</button>
   </div>
  </div>
  <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Top-down plan for drawing a structural slab cut"
   style={{width:'100%',flex:'1 1 0',minHeight:160,cursor:draft.review?'default':'crosshair',touchAction:'none',background:'#f9fbfb'}}
   onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
   onWheel={e=>{e.preventDefault();setZoom(z=>Math.min(5,Math.max(.45,z*(e.deltaY>0?.91:1.1))));}}>
   <rect width={W} height={H} fill="#f9fbfb"/>
   {vertical.map((x,i)=><line key={`v-${i}`} x1={toScreen({x,y:0}).x} y1={0} x2={toScreen({x,y:0}).x} y2={H} stroke="#dce9eb" strokeWidth="1"/>)}
   {horizontal.map((z,i)=><line key={`h-${i}`} x1={0} y1={toScreen({x:0,y:z}).y} x2={W} y2={toScreen({x:0,y:z}).y} stroke="#dce9eb" strokeWidth="1"/>)}
   {region.regions.map(r=><polygon key={r.id} points={path(r.boundary)} fill="#e3e4dc" stroke="#b4b9b6" strokeWidth={1} pointerEvents="none"/>)}
   {walls.map(w=><line key={w.id} x1={toScreen(w.start).x} y1={toScreen(w.start).y}
      x2={toScreen(w.end).x} y2={toScreen(w.end).y} stroke="#617b81" strokeWidth={Math.max(2,Math.min(7,w.thickness*camera.pixelsPerMeter))} pointerEvents="none"/>)}
   {saved.map(v=><polygon key={v.id} points={path(v.footprint)} fill={draft.selectedExistingId===v.id?'#f7c69d':'#ffe9dc'}
     fillOpacity={.8} stroke="#cc7548" strokeWidth={draft.selectedExistingId===v.id?4:2}
     strokeDasharray={draft.selectedExistingId===v.id?'none':'7 5'}
     onPointerDown={e=>{e.stopPropagation();selectExisting(v.id);}}/>) }
   {rectanglePreview&&<polygon points={path(rectanglePreview)} stroke="#078aaa" strokeWidth={3} fill="#00d2e0" fillOpacity={.2} pointerEvents="none"/>}
   {draft.points.length>0&&<>
    <polyline points={path(draft.points)+(draft.review?' '+path([draft.points[0]]):'')}
      fill={draft.review?'#00d2e0':'none'} fillOpacity={.18} stroke={draft.review?'#e18436':'#009eb7'}
      strokeWidth={3} strokeDasharray={draft.review?'7 4':'none'} pointerEvents="none"/>
    {draft.points.map((p,i)=><circle key={i} cx={toScreen(p).x} cy={toScreen(p).y} r={7}
      fill="#fff" stroke="#008fb0" strokeWidth={3} style={{cursor:'grab'}} onPointerDown={e=>startVertex(i,e)}/>)}
   </>}
   <rect x={16} y={H-35} width={105} height={23} fill="#fff" stroke="#b9cace" pointerEvents="none"/>
   <line x1={25} y1={H-23} x2={25+camera.pixelsPerMeter} y2={H-23} stroke="#146b7a" strokeWidth={3} pointerEvents="none"/>
   <text x={30+camera.pixelsPerMeter} y={H-18} fontSize="11" fill="#28606a" pointerEvents="none">1 m</text>
  </svg>
  <div style={{padding:'8px 12px',fontSize:11,background:'#edf7f8',display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>
   <span>{draft.tool==='rectangle'?'Click and drag to draw a rectangular opening':'Click points to trace a polygon · drag white corners to adjust'} · WASD pan · Scroll zoom</span>
   <span>{draft.points.length} vertices · <strong>Nothing cut until Apply</strong></span>
  </div>
 </div>;
}
