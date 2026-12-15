/** TECHUVO V73F — read-only world-space construction ghost.
 * Render ONLY with an explicit preview flag. No saved plan edits, slab cutters,
 * Rapier bodies, physics colliders or authoritative scene ownership.
 * Polygon X/Y in the model corresponds to world X/Z here.
 */
import {useEffect,useMemo} from 'react';
import {polygonToGhostGeometryV73F} from './StairCoreGhostGeometryV73F';
import * as THREE from 'three';
import type {StairCoreConstructionV73E,StairSolidV73E,StairCutIntentV73E} from '../../engine/geometry/stairCoreConstructionV73E';
import type {Point2D} from '../../types/architecture';


function GhostSolid({solid}:{solid:StairSolidV73E}) {
  const geometry=useMemo(()=>polygonToGhostGeometryV73F(solid.polygon,solid.topElevation,solid.thickness),[solid]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh name={`v73f:ghost:${solid.id}`} geometry={geometry} renderOrder={600} raycast={()=>{}}>
    <meshBasicMaterial color={solid.kind==='turn-landing'?'#ae7be8':'#16b8c4'} transparent opacity={0.44}
      depthWrite={false} depthTest={false} side={THREE.DoubleSide}/>
  </mesh>;
}
function GhostOutline({points,height,id}:{points:Point2D[],height:number,id:string}) {
  const geometry=useMemo(()=>{
    const g=new THREE.BufferGeometry();
    g.setFromPoints(points.map(p=>new THREE.Vector3(p.x,height+0.014,p.y)));
    return g;
  },[points,height]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <lineLoop name={`v73f:proposed-cut:${id}`} geometry={geometry} renderOrder={620} raycast={()=>{}}>
    <lineBasicMaterial color="#f78c36" depthWrite={false} depthTest={false} transparent opacity={0.8}/>
  </lineLoop>;
}
export default function StairCoreGhostV73F({preview,connectionId,showCuts}:{
  preview:StairCoreConstructionV73E;connectionId:string|null;showCuts:boolean;
}) {
  // Never render malformed or rejected geometry. This is still not commit approval.
  if(!preview.geometryValid)return null;
  const solids=preview.solids.filter(s=>connectionId===null || s.connectionId===connectionId);
  const cuts=showCuts?preview.cuts.filter(c=>connectionId===null || c.connectionId===connectionId):[];
  return <group name="v73f:READ_ONLY_stair_core_ghost">
    {solids.map(s=><GhostSolid key={s.id} solid={s}/>)}
    {cuts.flatMap((cut:StairCutIntentV73E)=>cut.polygons.map((p,i)=>
      <GhostOutline key={`${cut.id}:${i}`} points={p} height={cut.planeElevation} id={`${cut.id}:${i}`}/>))}
  </group>;
}
