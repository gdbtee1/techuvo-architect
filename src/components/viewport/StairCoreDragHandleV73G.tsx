/** TECHUVO V73G — opt-in 3D edit handle for the NON-COMMITTED stair-core proposal.
 * Captures pointer motion on a horizontal construction plane and changes ONLY
 * the caller's transient preview origin. Never writes to the plan/store.
 */
import {useRef} from 'react';
import * as THREE from 'three';
import type {ThreeEvent} from '@react-three/fiber';
import {snapStairCorePointV73G} from '../../engine/geometry/stairCorePlacementV73G';

type PlanPoint={x:number;y:number};
type DragState={id:number;dx:number;dz:number}|null;
export default function StairCoreDragHandleV73G({origin,elevation,onOriginChange,onDraggingChange}:{
  origin:PlanPoint;
  elevation:number;
  onOriginChange:(position:PlanPoint)=>void;
  onDraggingChange:(active:boolean)=>void;
}){
  const dragging=useRef<DragState>(null);
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-(elevation+0.16));
  const pointFromEvent=(e:ThreeEvent<PointerEvent>)=>{
    const hit=new THREE.Vector3();
    return e.ray.intersectPlane(plane,hit)?{x:hit.x,y:hit.z}:null;
  };
  function begin(e:ThreeEvent<PointerEvent>){
    e.stopPropagation();
    if(e.button!==0)return;
    const hit=pointFromEvent(e);
    if(!hit)return;
    dragging.current={id:e.pointerId,dx:origin.x-hit.x,dz:origin.y-hit.y};
    // R3F exposes an EventTarget that may be null or may not implement
    // DOM pointer capture. Narrow it before calling the capture API.
    const target = e.target;
    if (target && 'setPointerCapture' in target &&
        typeof target.setPointerCapture === 'function') {
      target.setPointerCapture(e.pointerId);
    }
    onDraggingChange(true);
  }
  function move(e:ThreeEvent<PointerEvent>){
    const active=dragging.current;
    if(!active||active.id!==e.pointerId)return;
    e.stopPropagation();
    const hit=pointFromEvent(e);
    if(hit)onOriginChange(snapStairCorePointV73G({x:hit.x+active.dx,y:hit.y+active.dz},0.25));
  }
  function end(e:ThreeEvent<PointerEvent>){
    const active=dragging.current;
    if(!active||active.id!==e.pointerId)return;
    e.stopPropagation();
    dragging.current=null;
    const target = e.target;
    if (target && 'hasPointerCapture' in target &&
        typeof target.hasPointerCapture === 'function' &&
        target.hasPointerCapture(e.pointerId) &&
        'releasePointerCapture' in target &&
        typeof target.releasePointerCapture === 'function') {
      target.releasePointerCapture(e.pointerId);
    }
    onDraggingChange(false);
  }
  return <group name="v73g:UNSAVED_drag_handle" position={[origin.x,elevation+0.16,origin.y]}>
    <mesh onPointerDown={begin} onPointerMove={move} onPointerUp={end}
      name="v73g:drag_position_xz" renderOrder={900}>
      <sphereGeometry args={[0.28,20,12]}/>
      <meshBasicMaterial color="#10b8cb" depthTest={false} transparent opacity={0.9}/>
    </mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.14,0]} renderOrder={899} raycast={()=>{}}>
      <ringGeometry args={[0.29,0.38,32]}/>
      <meshBasicMaterial color="#0a7f90" side={THREE.DoubleSide} depthTest={false} transparent opacity={0.8}/>
    </mesh>
  </group>;
}
