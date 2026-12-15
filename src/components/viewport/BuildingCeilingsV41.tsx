// TECHUVO_V41 — continuous per-level finish surface, independent of roof material.
// The wall-derived plan covers every occupied mass even when semantic room rings
// are stale. Holes are real stair/atrium cutouts; invalid inputs use V32 fallback.
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {useArchitectStore} from '../../store/useArchitectStore';
import {surfaceAppearanceV44} from '../../engine/geometry/buildingSurfaceFinishesV44';
import type {FloorPlan,Point2D} from '../../types/architecture';
import {compileCeilingEnvelopeV41,type CeilingZoneV41} from '../../engine/geometry/ceilingEnvelopeV41';
import BuildingCeilingsV10 from './BuildingCeilingsV10';
import {compileStairCeilingCutoutsV55} from '../../engine/geometry/stairCeilingCutoutsV55';
import {subtractConvexFloorVoidsV24,type TriangleV24} from '../../engine/geometry/convexFloorVoidV24';
function ringPath(path:THREE.Path,vertices:readonly Point2D[]){
  vertices.forEach((p,i)=>i?path.lineTo(p.x,p.y):path.moveTo(p.x,p.y));path.closePath();
}
function Piece({zone,editable,finish,ceilingStairs}:{zone:CeilingZoneV41;editable:boolean;finish?:string;ceilingStairs:ReturnType<typeof compileStairCeilingCutoutsV55>}){
  const selectBuildingSurface=useArchitectStore(s=>s.selectBuildingSurfaceV44);
  const selected=useArchitectStore(s=>s.selectedBuildingSurfaceV44);
  const appearance=surfaceAppearanceV44("ceiling",finish);
  const geometry=useMemo(()=>{
    const outline=new THREE.Shape();ringPath(outline,zone.outer);
    for(const vertices of zone.holes){const hole=new THREE.Path();ringPath(hole,vertices);outline.holes.push(hole);}
    const mesh=new THREE.ShapeGeometry(outline);
    mesh.rotateX(Math.PI/2);
    // Triangulation must honor the same holes as the planner.
    const positions=mesh.getAttribute('position');let measured=0;
    const idx=mesh.getIndex(),n=idx?idx.count:positions.count;
    for(let i=0;i+2<n;i+=3){
      const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
      measured+=Math.abs((positions.getX(b)-positions.getX(a))*(positions.getZ(c)-positions.getZ(a))-
        (positions.getZ(b)-positions.getZ(a))*(positions.getX(c)-positions.getX(a)))/2;
    }
    if(Math.abs(measured-zone.areaM2)>Math.max(.02,zone.areaM2*.002)){
      console.warn('Ceiling V41: invalid triangulated coverage',zone.id,measured,zone.areaM2);
      mesh.dispose();return null;
    }
    if(!ceilingStairs.length)return mesh;
    // V41's ShapeGeometry cannot describe overlapping per-tread holes as
    // separate Shape.holes. Subtract their union sequentially from the
    // triangulated, already-validated ceiling; the same boolean kernel is
    // used by the live structural slabs and Rapier collision source.
    try{
      const top:TriangleV24[]=[];
      for(let i=0;i+2<n;i+=3){
        const indices=[idx?idx.getX(i):i,idx?idx.getX(i+1):i+1,idx?idx.getX(i+2):i+2];
        top.push(indices.map(k=>({x:positions.getX(k),y:positions.getZ(k)})) as TriangleV24);
      }
      const cut=subtractConvexFloorVoidsV24(top,ceilingStairs.map(h=>h.polygon));
      const coords:number[]=[],uv:number[]=[];
      for(const tri of cut)for(const point of tri){coords.push(point.x,0,point.y);uv.push(point.x,point.y);}
      const result=new THREE.BufferGeometry();
      result.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
      result.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      result.computeVertexNormals();mesh.dispose();return result;
    }catch(error){
      console.warn('V55 ceiling union rejected; retained original ceiling surface',zone.id,error);
      return mesh;
    }
  },[zone,ceilingStairs]);
  useEffect(()=>()=>geometry?.dispose(),[geometry]);
  if(!geometry)return null;
  return <mesh name={`finished-ceiling-v41:${zone.levelId}`} geometry={geometry}
    position={[0,zone.elevation,0]} receiveShadow
    onClick={editable ? event=>{event.stopPropagation();selectBuildingSurface({kind:"ceiling",levelId:zone.levelId});} : undefined}>
    {editable && selected?.kind==="ceiling" && selected.levelId===zone.levelId && <mesh geometry={geometry} position={[0,-0.012,0]} renderOrder={11}>
      <meshBasicMaterial color="#00d2e0" transparent opacity={.17} depthWrite={false} side={THREE.DoubleSide}/>
    </mesh>}
    <meshStandardMaterial color={appearance.color} side={THREE.DoubleSide} roughness={appearance.roughness} metalness={0}/>
  </mesh>;
}
export default function BuildingCeilingsV41({plan,editable=false}:{plan:FloorPlan;editable?:boolean}){
  const coverage=useMemo(()=>compileCeilingEnvelopeV41(plan),[plan]);
  useEffect(()=>{
    if(import.meta.env.DEV)console.info('Techuvo V41 multi-story ceiling coverage',
      {ok:coverage.ok,levels:coverage.levelCount,zones:coverage.zones.length,
      issues:coverage.issues,coveredM2:coverage.zones.reduce((s,z)=>s+z.areaM2,0)});
  },[coverage]);
  const stairCutouts=useMemo(()=>new Map(coverage.zones.map(zone=>{
   const source=plan.levels?.find(level=>level.id===zone.levelId);
   return [zone.id,source?compileStairCeilingCutoutsV55(plan,source,zone.elevation):[]] as const;
  })),[coverage,plan]);
  if(!coverage.ok)return <BuildingCeilingsV10 plan={plan} editable={editable}/>;
  return <>
    <group name="techuvo-v41-continuous-level-ceilings">
      {coverage.zones.map(zone=><Piece key={zone.id} zone={zone} editable={editable} ceilingStairs={stairCutouts.get(zone.id)??[]} finish={plan.levels?.find(l=>l.id===zone.levelId)?.ceilingFinishV44}/>)}
    </group>
    {coverage.fallbackLevelIds.length>0&&<BuildingCeilingsV10 plan={plan} editable={editable} onlyLevelIds={coverage.fallbackLevelIds}/>}
  </>;
}
