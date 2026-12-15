/** Stable raycast selection proxies for stairs in Walk + Edit.
 * The rendered stair meshes are often nested under physics rigid bodies, and
 * competing floor/wall pickers can consume the click. Each proxy tracks the
 * canonical tread footprint and rises, rather than using a broad staircase
 * bounding box that would select through neighbouring rooms.
 * No visual or collision geometry is created here.
 */
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import type { ArchitecturalStaircase, FloorPlan } from '../../types/architecture';
import { useArchitectStore } from '../../store/useArchitectStore';
import { stairPickBoxesV48 } from '../../engine/geometry/stairPickGeometryV48';

function StairPickMeshV48({stair,elevation,selected,onSelect}:{
  stair:ArchitecturalStaircase;elevation:number;selected:boolean;onSelect:()=>void;
}) {
  const boxes=stairPickBoxesV48(stair,elevation);
  const pick=(event:ThreeEvent<PointerEvent>)=>{event.stopPropagation();onSelect();};
  // Proxies are withheld when already selected so the existing cyan movement
  // handle always wins raycasting, even if it overlaps an upper tread.
  if(selected)return null;
  if(!boxes.length){
    // Invalid legacy stair: leave the explicit inspector selector usable.
    return null;
  }
  return <group name={`stair-pickers:${stair.id}`}>
    {boxes.map(box=><mesh key={box.id} name={`select-stair:${stair.id}:${box.id}`}
      position={box.center} rotation={[0,box.rotationY,0]} onPointerDown={event=>event.stopPropagation()} onClick={pick}>
      <boxGeometry args={box.size}/>
      <meshBasicMaterial color="#00c9dd" transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide}/>
    </mesh>)}
  </group>;
}
export default function StairSelectionSurfacesV48({plan}:{plan:FloorPlan}){
  const selectedId=useArchitectStore(s=>s.selectedStairId);
  const select=useArchitectStore(s=>s.selectStaircase);
  const switchLevel=useArchitectStore(s=>s.switchLevel);
  // Source floors retain staircase ownership, even when an upper floor is active.
  const levels=plan.levels??[];
  return <group>{levels.flatMap(level=>(level.staircases??[])
    .filter(stair=>stair.visible!==false)
    .map(stair=><StairPickMeshV48 key={`${level.id}:${stair.id}`} stair={stair} elevation={level.elevation}
      selected={selectedId===stair.id} onSelect={()=>{
        if(plan.activeLevelId&&plan.activeLevelId!==level.id)switchLevel(level.id);
        select(stair.id);
      }}/>))}</group>;
}
