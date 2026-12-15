/** V73Q2 — only the PREVIEW is rendered here, never a physics collider.
 * R3F handles move horizontally in building coordinates (plan x/y -> world x/z).
 * The original floor mesh and Rapier colliders remain untouched until Apply.
 */
import {useEffect,useMemo,useRef} from 'react';
import type {ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import type {Point2D} from '../../types/architecture';
import type {SlabBoundaryDraft3DV73Q2} from '../../engine/geometry/slabBoundary3DSessionV73Q2';
import {snapSlabDragPointV73Q2} from '../../engine/geometry/slabBoundary3DSessionV73Q2';
import {finishedFloorYV67} from '../../engine/geometry/verticalAssemblyV67';

type DragState={pointerId:number;vertexIndex:number}|null;
export default function SlabBoundaryGhost3DV73Q2({draft,elevation,valid,interactive,onMove,onVertexSelect}:{
  draft:SlabBoundaryDraft3DV73Q2;
  elevation:number;
  valid:boolean;
  interactive:boolean;
  onMove:(index:number,point:Point2D)=>void;
  onVertexSelect:(index:number)=>void;
}) {
  const y=finishedFloorYV67(elevation)+0.11;
  const drag=useRef<DragState>(null);
  const plane=useMemo(()=>new THREE.Plane(new THREE.Vector3(0,1,0),-y),[y]);
  const boundary=draft.points;
  const outline=useMemo(()=>new THREE.BufferGeometry().setFromPoints(
    boundary.map(p=>new THREE.Vector3(p.x,y,p.y))),[boundary,y]);
  useEffect(()=>()=>outline.dispose(),[outline]);
  const fill=useMemo(()=>{
    if(!valid || boundary.length < 3) return null;
    const shape=new THREE.Shape();
    boundary.forEach((p,i)=>{if(i===0)shape.moveTo(p.x,-p.y);else shape.lineTo(p.x,-p.y);});
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  },[boundary,valid]);
  useEffect(()=>()=>{fill?.dispose();},[fill]);
  useEffect(()=>{if(!interactive)drag.current=null;},[interactive]);
  const pointerTarget=(event:ThreeEvent<PointerEvent>)=>event.target as EventTarget & {
    setPointerCapture?:(id:number)=>void;
    hasPointerCapture?:(id:number)=>boolean;
    releasePointerCapture?:(id:number)=>void;
  };
  function down(index:number,event:ThreeEvent<PointerEvent>){
    if(!interactive||event.button!==0)return;
    event.stopPropagation();
    drag.current={pointerId:event.pointerId,vertexIndex:index};
    onVertexSelect(index);
    pointerTarget(event).setPointerCapture?.(event.pointerId);
  }
  function move(event:ThreeEvent<PointerEvent>){
    const active=drag.current;
    if(!interactive||!active||active.pointerId!==event.pointerId)return;
    event.stopPropagation();
    const hit=event.ray.intersectPlane(plane,new THREE.Vector3());
    if(hit && Number.isFinite(hit.x) && Number.isFinite(hit.z))
      onMove(active.vertexIndex,snapSlabDragPointV73Q2({x:hit.x,y:hit.z}));
  }
  function up(event:ThreeEvent<PointerEvent>){
    const active=drag.current;
    if(!active||active.pointerId!==event.pointerId)return;
    event.stopPropagation();drag.current=null;
    const t=pointerTarget(event);
    if(t.hasPointerCapture?.(event.pointerId))t.releasePointerCapture?.(event.pointerId);
  }
  return <group name="v73q2:UNCOMMITTED_SLAB_BOUNDARY_PREVIEW">
    {fill&&<mesh geometry={fill} rotation={[-Math.PI/2,0,0]} position={[0,y-0.006,0]} raycast={()=>{}} renderOrder={600}>
      <meshBasicMaterial color="#00d2e0" opacity={0.12} transparent depthWrite={false} depthTest={false} side={THREE.DoubleSide}/>
    </mesh>}
    <lineLoop geometry={outline} raycast={()=>{}} renderOrder={700}>
      <lineBasicMaterial color={valid?'#00d2e0':'#ff5b4f'} transparent opacity={1} depthTest={false} depthWrite={false}/>
    </lineLoop>
    {boundary.map((point,index)=><mesh key={index}
      name={`v73q2:slab-vertex-${index}`} position={[point.x,y+0.08,point.y]} renderOrder={720}
      onPointerDown={event=>down(index,event)} onPointerMove={move}
      onPointerUp={up} onPointerCancel={up}>
      <sphereGeometry args={[index===draft.vertexIndex?0.17:0.13,12,10]}/>
      <meshBasicMaterial color={index===draft.vertexIndex?'#00d2e0':'#ffffff'}
        opacity={interactive?0.95:0.55} transparent depthTest={false} depthWrite={false}/>
    </mesh>)}
  </group>;
}
