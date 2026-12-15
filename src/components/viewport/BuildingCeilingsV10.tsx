// TECHUVO_ENVELOPE_V32 — explicit finished ceilings for every enclosed room.
// Previously this scene omitted any downstairs region overlapped by an upstairs
// room and assumed an upstairs slab underside would replace it. That assumption
// left sky gaps when slabs were absent/suppressed. Do not rely on it.
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {useArchitectStore} from '../../store/useArchitectStore';
import {surfaceAppearanceV44} from '../../engine/geometry/buildingSurfaceFinishesV44';
import type {FloorPlan} from '../../types/architecture';
import {detectPlanarRooms} from '../../engine/geometry/planarRooms';
import {getStaircaseOpeningRect} from '../../engine/geometry/stairOpeningGeometry';
import {createStairFloorFinishV26} from '../../engine/geometry/stairFloorFinishV26';
import {compileCeilingEnvelopeV32,type CeilingLayerV32} from '../../engine/geometry/ceilingEnvelopeV32';
import {compileStairCeilingCutoutsV55} from '../../engine/geometry/stairCeilingCutoutsV55';

function FinishedCeiling({room,layer,editable,finish,ceilingStairs}:{room:CeilingLayerV32['rooms'][number];layer:CeilingLayerV32;editable:boolean;finish?:string;ceilingStairs:ReturnType<typeof compileStairCeilingCutoutsV55>}){
  const selectBuildingSurface=useArchitectStore(s=>s.selectBuildingSurfaceV44);
  const selected=useArchitectStore(s=>s.selectedBuildingSurfaceV44);
  const appearance=surfaceAppearanceV44("ceiling",finish);
  const geometry=useMemo(()=>createStairFloorFinishV26(room.boundary,layer.legacyOpenings,[...layer.linkedOpenings,...ceilingStairs]),
    [room.boundary,layer.legacyOpenings,layer.linkedOpenings,ceilingStairs]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  if((geometry.getAttribute('position')?.count??0)<3)return null;
  return <mesh name={`ceiling-v32:${layer.levelId}:${room.id}`} geometry={geometry}
      position={[0,layer.elevation,0]} receiveShadow
      onClick={editable ? event=>{event.stopPropagation();selectBuildingSurface({kind:"ceiling",levelId:layer.levelId});} : undefined}>
    {editable && selected?.kind==="ceiling" && selected.levelId===layer.levelId && <mesh geometry={geometry} position={[0,-0.012,0]} renderOrder={11}>
      <meshBasicMaterial color="#00d2e0" transparent opacity={0.17} depthWrite={false} side={THREE.DoubleSide}/>
    </mesh>}
    <meshStandardMaterial color={appearance.color} roughness={appearance.roughness} metalness={0} side={THREE.DoubleSide}/>
  </mesh>;
}
export default function BuildingCeilingsV10({plan,onlyLevelIds,editable=false}:{plan:FloorPlan;onlyLevelIds?:readonly string[];editable?:boolean}){
  const layers=useMemo(()=>{
    const liveRooms:Record<string,ReturnType<typeof detectPlanarRooms>>={};
    for(const level of plan.levels??[]){
      const walls=level.id===plan.activeLevelId?plan.walls:level.walls;
      liveRooms[level.id]=detectPlanarRooms(walls??[]);
    }
    return compileCeilingEnvelopeV32(plan,liveRooms,getStaircaseOpeningRect);
  },[plan]);
  useEffect(()=>{
    if(import.meta.env.DEV && layers.some(l=>l.rooms.length===0))
      console.warn('Techuvo V32: one or more levels have no finished ceiling regions',
        layers.filter(l=>l.rooms.length===0).map(l=>l.levelId));
  },[layers]);
  const stairCutouts=useMemo(()=>new Map(layers.map(layer=>{
   const source=plan.levels?.find(level=>level.id===layer.levelId);
   return [layer.levelId,source?compileStairCeilingCutoutsV55(plan,source,layer.elevation):[]] as const;
  })),[layers,plan]);
  return <group name="techuvo-v32-explicit-ceiling-envelope">
    {layers.filter(layer=>!onlyLevelIds||onlyLevelIds.includes(layer.levelId)).flatMap(layer=>layer.rooms.map(room=><FinishedCeiling
       key={`${layer.levelId}:${room.id}`} layer={layer} room={room} editable={editable} ceilingStairs={stairCutouts.get(layer.levelId)??[]}
       finish={plan.levels?.find(l=>l.id===layer.levelId)?.ceilingFinishV44}/>))}
  </group>;
}
