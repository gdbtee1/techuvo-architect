// TECHUVO_SHARED_CEILINGS_AND_SLABS_V9
// One ceiling system for ALL storeys, not just the active editable level.
// The underside of the true upper slab acts as the ceiling beneath it;
// we draw only portions not covered by an upper floor and the top level.
import {useMemo,useEffect} from "react";
import * as THREE from "three";
import type {FloorPlan,ArchitecturalSpace} from "../../types/architecture";
import {getStaircaseOpeningRect,type FloorRect} from "../../engine/geometry/stairOpeningGeometry";
import {createArchitecturalCeilingSurface,type CeilingPoint} from "../../engine/geometry/architecturalCeilingGeometry";

function CeilingPiece({space,upstairs,openings,height}:{
  space:ArchitecturalSpace;
  upstairs:readonly (readonly CeilingPoint[])[];
  openings:readonly FloorRect[];
  height:number;
}){
  const geometry=useMemo(()=>createArchitecturalCeilingSurface(space.boundary,upstairs,openings),[space.boundary,upstairs,openings]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  if(geometry.getAttribute("position").count===0)return null;
  return <mesh geometry={geometry} position={[0,height,0]} receiveShadow>
    <meshStandardMaterial color="#eeeae2" roughness={0.95} metalness={0} side={THREE.DoubleSide}/>
  </mesh>;
}

export default function BuildingCeilings3D({plan}:{plan:FloorPlan}){
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  if(!levels.length)return null;
  return <group>
    {levels.flatMap((level,index)=>{
      const upper=levels[index+1];
      const upperRooms=(upper?.spaces??[])
        .filter(s=>s.visible&&(s.kind==="interior"||s.kind==="garage")&&s.boundary.length>=3)
        .map(s=>s.boundary);
      const stairOpenings=(level.staircases??[])
        .filter(s=>s.visible&&upper&&s.destinationLevelId===upper.id)
        .flatMap(s=>{const o=getStaircaseOpeningRect(s);return o?[o]:[];});
      // When there is a slab above, the underside of that slab defines the
      // shared ceiling plane; no coplanar finish mesh is drawn underneath it.
      const y=upper ? Math.min(level.elevation+level.height-0.035,upper.elevation-0.255)
                    : level.elevation+level.height-0.035;
      return (level.spaces??[])
        .filter(s=>s.visible&&(s.kind==="interior"||s.kind==="garage")&&s.boundary.length>=3&&!/stair core|grand stairwell|shaft|void|atrium/i.test(s.name))
        .map(s=><CeilingPiece key={`${level.id}-${s.id}`} space={s} upstairs={upperRooms} openings={stairOpenings} height={y}/>);
    })}
  </group>;
}
