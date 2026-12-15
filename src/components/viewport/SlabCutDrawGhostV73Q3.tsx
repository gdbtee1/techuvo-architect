/** V73Q3: 3D draw/drag handles for an UNCOMMITTED slab hole.
 * From below, project onto the underside ceiling plane; from above, the slab.
 * The canonical V73K commit remains the only path to structural change.
 */
import {useEffect,useMemo,useRef} from 'react';
import * as THREE from 'three';
import type {ThreeEvent} from '@react-three/fiber';
import {useArchitectStore} from '../../store/useArchitectStore';
import {useSlabCutDrawV73Q3} from '../../store/useSlabCutDrawV73Q3';
import {cutTargetV73Q3} from '../../engine/geometry/slabCut3DV73Q3';
import {slabRectFromDragV73Q4} from '../../engine/geometry/slabCutPlanV73Q4';

const capture=(e:ThreeEvent<PointerEvent>)=>e.target as EventTarget&{
 setPointerCapture?:(id:number)=>void;hasPointerCapture?:(id:number)=>boolean;
 releasePointerCapture?:(id:number)=>void};
export default function SlabCutDrawGhostV73Q3({interactive=true}:{interactive?:boolean}){
 const draft=useSlabCutDrawV73Q3(s=>s.draft);
 const add=useSlabCutDrawV73Q3(s=>s.add);
 const move=useSlabCutDrawV73Q3(s=>s.move);
 const setRectangle=useSlabCutDrawV73Q3(s=>s.setRectangle);
 const plan=useArchitectStore(s=>s.plan);
 const target=draft&&draft.planId===plan.id?
  cutTargetV73Q3(plan,draft.sourceLevelId,draft.source):null;
 const usable=!!target&&target.targetLevelId===draft?.targetLevelId;
 const y=target?.elevation??0;
 const pts=draft?.points??[];
 const level=plan.levels?.find(l=>l.id===draft?.targetLevelId);
 const bounds=useMemo(()=>{
  const walls=level?.id===plan.activeLevelId?plan.walls:(level?.walls??[]);
  const spaces=level?.id===plan.activeLevelId?plan.spaces:(level?.spaces??[]);
  const vertices=[...walls.flatMap(w=>[w.start,w.end]),
    ...(spaces??[]).flatMap(space=>space.boundary)];
  const xs=vertices.map(p=>p.x),zs=vertices.map(p=>p.y);
  const x0=xs.length?Math.min(...xs): -10,x1=xs.length?Math.max(...xs):10;
  const z0=zs.length?Math.min(...zs): -10,z1=zs.length?Math.max(...zs):10;
  return {x:(x0+x1)/2,z:(z0+z1)/2,w:Math.max(10,x1-x0+2),d:Math.max(10,z1-z0+2)};
 },[level?.id,level?.walls,level?.spaces,plan.activeLevelId,plan.walls,plan.spaces]);
 const vertices=useMemo(()=>draft?.points.map(p=>new THREE.Vector3(p.x,y,p.y))??[],[draft?.points,y]);
 const line=useMemo(()=>new THREE.BufferGeometry().setFromPoints(vertices),[vertices]);
 useEffect(()=>()=>line.dispose(),[line]);
 // JSX <line> resolves to the SVG line element in React typings. Construct
 // the THREE.Line explicitly and mount it through R3F's <primitive> instead.
 // This preserves an OPEN trace while drawing and keeps lineLoop for review.
 const openLine=useMemo(()=>new THREE.Line(line,new THREE.LineBasicMaterial({
  color:'#00d2e0',transparent:true,opacity:1,depthTest:false,depthWrite:false
 })),[line]);
 useEffect(()=>()=>openLine.material.dispose(),[openLine]);
 const plane=useMemo(()=>new THREE.Plane(new THREE.Vector3(0,1,0),-y),[y]);
 const dragging=useRef<number|null>(null);
 const rectangleStart=useRef<{x:number;y:number}|null>(null);
 const hit=(e:ThreeEvent<PointerEvent>)=>e.ray.intersectPlane(plane,new THREE.Vector3());
 function onPlaneDown(e:ThreeEvent<PointerEvent>){
  if(!interactive||e.button!==0||!draft||draft.review)return;
  e.stopPropagation();const p=hit(e);if(!p)return;
  if(draft.tool==='polygon')add({x:p.x,y:p.z});
  else {rectangleStart.current={x:p.x,y:p.z};setRectangle([]);capture(e).setPointerCapture?.(e.pointerId);}
 }
 function onPlaneMove(e:ThreeEvent<PointerEvent>){
  const start=rectangleStart.current;if(!start)return;
  e.stopPropagation();const p=hit(e);if(!p)return;
  setRectangle(slabRectFromDragV73Q4(start,{x:p.x,y:p.z})??[]);
 }
 function onPlaneUp(e:ThreeEvent<PointerEvent>){
  if(!rectangleStart.current)return;
  e.stopPropagation();const start=rectangleStart.current;rectangleStart.current=null;
  const p=hit(e);setRectangle(p?(slabRectFromDragV73Q4(start,{x:p.x,y:p.z})??[]):[]);
  const t=capture(e);if(t.hasPointerCapture?.(e.pointerId))t.releasePointerCapture?.(e.pointerId);
 }
 function onHandleDown(i:number,e:ThreeEvent<PointerEvent>){
  if(!interactive||e.button!==0||!draft)return;
  e.stopPropagation();dragging.current=i;capture(e).setPointerCapture?.(e.pointerId);
 }
 function onHandleMove(e:ThreeEvent<PointerEvent>){
  if(dragging.current===null)return;
  e.stopPropagation();const p=hit(e);if(p)move(dragging.current,{x:p.x,y:p.z});
 }
 function onHandleEnd(e:ThreeEvent<PointerEvent>){
  if(dragging.current===null)return;
  e.stopPropagation();dragging.current=null;
  const target=capture(e);if(target.hasPointerCapture?.(e.pointerId))target.releasePointerCapture?.(e.pointerId);
 }
 if(!draft||!usable)return null;
 // The invisible picking mesh is double-sided, so the same tool is usable
 // underneath a ceiling as well as above a slab. No Rapier collider is added.
 return <group name="v73q3:UNCOMMITTED_SLAB_CUT">
  <mesh position={[bounds.x,y,bounds.z]} rotation={[-Math.PI/2,0,0]}
    onPointerDown={interactive?onPlaneDown:undefined}
    onPointerMove={onPlaneMove} onPointerUp={onPlaneUp} onPointerCancel={onPlaneUp}
    raycast={interactive?undefined:()=>{}}>
   <planeGeometry args={[bounds.w,bounds.d]}/>
   <meshBasicMaterial color="#00d2e0" transparent opacity={0.025} depthWrite={false}
     depthTest={false} side={THREE.DoubleSide}/>
  </mesh>
  {pts.length>=2&&(draft.review?<lineLoop geometry={line} renderOrder={790} raycast={()=>{}}>
    <lineBasicMaterial color="#fa8b28" transparent opacity={1} depthTest={false} depthWrite={false}/>
   </lineLoop>:<primitive object={openLine} renderOrder={790} raycast={()=>{}} />)}
  {pts.map((p,i)=><mesh key={i} name={`v73q3:cut-corner-${i}`}
    position={[p.x,y+(draft.source==='ceiling'?-.10:.10),p.y]}
    renderOrder={805} raycast={interactive?undefined:()=>{}} onPointerDown={e=>onHandleDown(i,e)}
    onPointerMove={onHandleMove} onPointerUp={onHandleEnd} onPointerCancel={onHandleEnd}>
    <sphereGeometry args={[.14,12,9]}/>
    <meshBasicMaterial color="#00d2e0" depthTest={false} depthWrite={false}/>
   </mesh>)}
 </group>;
}
