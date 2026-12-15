/** V73M slab-cut preview: line + draggable *draft-only* polygon corners.
 * No structural cuts, plan writes or Rapier body/colliders before Apply.
 */
import {useEffect,useMemo,useRef} from 'react';
import type {ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {useArchitectStore} from '../../store/useArchitectStore';
import {useSlabOpeningDraftV73K} from '../../store/useSlabOpeningDraftV73K';
import type {Point2D} from '../../types/architecture';

export default function SlabOpeningGhostV73K(){
 const p=useSlabOpeningDraftV73K(s=>s.proposal);
 const plan=useArchitectStore(s=>s.plan);
 const level=plan.levels?.find(l=>l.id===p?.levelId);
 const corners=useMemo(()=>p?.footprint??[],[p?.footprint]);
 const y=(level?.elevation??0)+.095;
 const dragging=useRef<number|null>(null);
 const geometry=useMemo(()=>new THREE.BufferGeometry().setFromPoints(
  corners.map(v=>new THREE.Vector3(v.x,y,v.y))),[corners,y]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 // One consistent horizontal drag plane. Camera can move independently with
 // WASD but right-button free-look never moves any construction handle.
 const plane=useMemo(()=>new THREE.Plane(new THREE.Vector3(0,1,0),-y),[y]);
 const capture=(e:ThreeEvent<PointerEvent>)=>e.target as EventTarget&{
  setPointerCapture?:(id:number)=>void;hasPointerCapture?:(id:number)=>boolean;
  releasePointerCapture?:(id:number)=>void;
 };
 function begin(index:number,e:ThreeEvent<PointerEvent>){
  if(e.button!==0||p?.mode!=='polygon')return;
  e.stopPropagation();dragging.current=index;
  capture(e).setPointerCapture?.(e.pointerId);
 }
 function move(e:ThreeEvent<PointerEvent>){
  const index=dragging.current;
  if(index===null||!p||p.mode!=='polygon')return;
  e.stopPropagation();
  const hit=e.ray.intersectPlane(plane,new THREE.Vector3());
  if(!hit||!Number.isFinite(hit.x)||!Number.isFinite(hit.z))return;
  const point:Point2D={x:Math.round(hit.x*20)/20,y:Math.round(hit.z*20)/20};
  window.dispatchEvent(new CustomEvent('techuvo:v73m-slab-vertex',{
   detail:{planId:p.planId,levelId:p.levelId,index,point},
  }));
 }
 function end(e:ThreeEvent<PointerEvent>){
  if(dragging.current===null)return;
  e.stopPropagation();dragging.current=null;
  const target=capture(e);
  if(target.hasPointerCapture?.(e.pointerId))target.releasePointerCapture?.(e.pointerId);
 }
 if(!p||p.planId!==plan.id||!level||corners.length<3)return null;
 return <group name="v73m:UNSAVED_MANUAL_SLAB_OPENING">
  <lineLoop geometry={geometry} name="v73k:UNSAVED_MANUAL_SLAB_OPENING" raycast={()=>{}} renderOrder={700}>
   <lineBasicMaterial color="#f79038" depthTest={false} depthWrite={false} transparent opacity={0.95}/>
  </lineLoop>
  {p.mode==='polygon' && corners.map((v,index)=><mesh
   key={index} name={`v73m:slab-vertex-${index}`}
   position={[v.x,y+.045,v.y]} renderOrder={720}
   onPointerDown={event=>begin(index,event)}
   onPointerMove={move} onPointerUp={end} onPointerCancel={end}
  >
   <sphereGeometry args={[.13,10,8]}/>
   <meshBasicMaterial color="#00d2e0" depthTest={false} depthWrite={false}/>
  </mesh>)}
 </group>;
}
