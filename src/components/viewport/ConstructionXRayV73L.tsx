/** V73L: rendering-only construction X-ray.
 * Existing structural slabs/physics/materials remain untouched. Ghosts are
 * never selectable, never collidable, and never written to plan JSON.
 * Floor edges and cutout edges are shown explicitly; ghost slabs are NOT
 * opaque filled panels, so this cannot falsely cover a stairwell/void.
 */
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import type {FloorPlan,BuildingLevel,Wall,Opening,Point2D} from '../../types/architecture';
import {selectXRayLevelsV73L,type XRayScopeV73L} from '../../engine/geometry/xrayConstructionV73L';
import {detectPlanarRooms} from '../../engine/geometry/planarRooms';
import {resolveFloorRegionsV67B} from '../../engine/geometry/floorRegionsV67B';
import {compileLevelCutoutsV53} from '../../engine/geometry/levelCutoutParityV53';
import {rectangularWallSections} from '../../engine/geometry/rectangularWallSections';
import {wallArcSegments,wallSolidSections} from '../../engine/geometry/curvedWall';

const noPick=()=>{};
function XRayOutlineV73L({points,elevation,color,opacity}:{points:readonly Point2D[];elevation:number;color:string;opacity:number}){
 const geometry=useMemo(()=>new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(p.x,elevation,p.y))),[points,elevation]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 if(points.length<3)return null;
 return <lineLoop name="v73l:xray:level-outline" geometry={geometry} raycast={noPick} renderOrder={760}>
  <lineBasicMaterial color={color} transparent opacity={Math.min(1,opacity*2.6)} depthTest={false} depthWrite={false}/>
 </lineLoop>;
}
function XRayWallV73L({wall,openings,elevation,opacity}:{wall:Wall;openings:Opening[];elevation:number;opacity:number}){
 const straightLength=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
 const solids=useMemo(()=>{
  if(wall.curveControl){
   const segments=wallArcSegments(wall),ranges=wallSolidSections(wall,openings);
   return segments.flatMap(seg=>ranges.flatMap(section=>{
    const from=Math.max(seg.from,section.from),to=Math.min(seg.to,section.to);
    if(to-from<=0.001||seg.length<=0)return [];
    const u=(from-seg.from)/seg.length,v=(to-seg.from)/seg.length;
    const x1=seg.start.x+(seg.end.x-seg.start.x)*u,z1=seg.start.y+(seg.end.y-seg.start.y)*u;
    const x2=seg.start.x+(seg.end.x-seg.start.x)*v,z2=seg.start.y+(seg.end.y-seg.start.y)*v;
    return [{x:(x1+x2)/2,z:(z1+z2)/2,y:elevation+(section.bottom+section.top)/2,
     rotation:-Math.atan2(z2-z1,x2-x1),width:Math.hypot(x2-x1,z2-z1),
     height:section.top-section.bottom,thickness:Math.max(0.05,wall.thickness)}];
   }));
  }
  const rotation=-Math.atan2(wall.end.y-wall.start.y,wall.end.x-wall.start.x);
  const cx=(wall.start.x+wall.end.x)/2,cz=(wall.start.y+wall.end.y)/2;
  return rectangularWallSections(wall,openings).map(section=>({
   x:cx+Math.cos(rotation)*section.x,z:cz-Math.sin(rotation)*section.x,
   y:elevation+section.y,rotation,width:section.width,height:section.height,
   thickness:Math.max(0.05,section.thickness)}));
 },[wall,openings,elevation]);
 if(straightLength<0.01&&!wall.curveControl)return null;
 return <group name={`v73l:xray-wall:${wall.id}`}>
  {solids.map((block,i)=><mesh key={i} position={[block.x,block.y,block.z]}
   rotation={[0,block.rotation,0]} raycast={noPick} renderOrder={740}>
   <boxGeometry args={[block.width,block.height,block.thickness]}/>
   <meshBasicMaterial color="#00c9d7" side={THREE.DoubleSide} transparent opacity={opacity}
    depthTest={false} depthWrite={false}/>
  </mesh>)}
 </group>;
}
function XRayLevelV73L({plan,level,opacity}:{plan:FloorPlan;level:BuildingLevel;opacity:number}){
 const rooms=useMemo(()=>detectPlanarRooms(level.walls??[]),[level.walls]);
 const regions=useMemo(()=>resolveFloorRegionsV67B(rooms,level.spaces??[],level.elevation),[rooms,level.spaces,level.elevation]);
 const cutouts=useMemo(()=>compileLevelCutoutsV53(plan,level.id),[plan,level.id]);
 const rectHoles=cutouts.legacy.map(rect=>[ {x:rect.minX,y:rect.minZ},{x:rect.maxX,y:rect.minZ},
  {x:rect.maxX,y:rect.maxZ},{x:rect.minX,y:rect.maxZ}]);
 const cutHoles=[...rectHoles,...cutouts.linked.map(hole=>hole.polygon)];
 return <group name={`v73l:xray-level:${level.id}`}>
  {(level.walls??[]).map(wall=><XRayWallV73L key={wall.id} wall={wall} openings={level.openings??[]}
   elevation={level.elevation} opacity={opacity}/>) }
  {regions.regions.map(region=><XRayOutlineV73L key={region.id} points={region.boundary}
   elevation={level.elevation+0.025} color="#5ee5f1" opacity={opacity}/>) }
  {cutHoles.map((points,i)=><XRayOutlineV73L key={`hole-${i}`} points={points}
   elevation={level.elevation+0.045} color="#ff9b3b" opacity={Math.max(0.3,opacity)}/>) }
 </group>;
}
export default function ConstructionXRayV73L({plan,scope,opacity}:{plan:FloorPlan;scope:XRayScopeV73L;opacity:number}){
 const levels=selectXRayLevelsV73L(plan,scope);
 return <group name="v73l:read-only-construction-xray" userData={{readOnly:true,physics:false}}>
  {levels.map(level=><XRayLevelV73L key={level.id} plan={plan} level={level}
   opacity={Math.max(0.05,Math.min(0.75,opacity))}/>) }
 </group>;
}
