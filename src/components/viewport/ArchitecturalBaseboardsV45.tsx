import { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import type { FloorPlan,Wall,Opening } from '../../types/architecture';
import { baseboardRunsV45 } from '../../engine/lighting/roomLightingV45';
import {baseboardCenterYV67,BASEBOARD_HEIGHT_V67,BASEBOARD_DEPTH_V67} from '../../engine/geometry/verticalAssemblyV67';

import {detectPlanarRooms} from '../../engine/geometry/planarRooms';
import {interiorTrimRunsV8016B} from '../../engine/geometry/interiorTrimV8016B';

type Instance={position:[number,number,number];rotation:number;size:[number,number,number]};
/** Decorative baseboards are render-only; no collider, no edits to the canonical wall. */
export default function ArchitecturalBaseboardsV45({plan}:{plan:FloorPlan}) {
 const mesh=useRef<THREE.InstancedMesh>(null);
 const runs=useMemo(()=>{
   const levels=plan.levels?.length ? plan.levels : [{id:'ground',elevation:0,walls:plan.walls,openings:plan.openings}];
   const pieces:Instance[]=[];
   for (const snapshot of levels){
     const level=snapshot.id===plan.activeLevelId?{...snapshot,walls:plan.walls,openings:plan.openings}:snapshot;
     const rooms=detectPlanarRooms(level.walls);
     for(const wall of level.walls as Wall[]) {
       // Curved walls require segmented trims; skip them rather than draw through the arc.
       if(wall.curveControl)continue;
       const dx=wall.end.x-wall.start.x,dz=wall.end.y-wall.start.y;
       const length=Math.hypot(dx,dz);if(length<.2)continue;
       const angle=-Math.atan2(dz,dx);
       const doors=(level.openings as Opening[]).filter(o=>o.wallId===wall.id&&o.type==='door');
       for(const side of [-1,1]) {
       for(const [start,end] of interiorTrimRunsV8016B(wall,side,rooms,baseboardRunsV45(length,doors))) {
         const mid=(start+end)/2;
         const centerX=wall.start.x+dx*(mid/length),centerZ=wall.start.y+dz*(mid/length);
         const nx=-dz/length,nz=dx/length;
           const offset=side*(wall.thickness/2+.012);
           pieces.push({position:[centerX+nx*offset,baseboardCenterYV67(level.elevation),centerZ+nz*offset],
             rotation:angle,size:[end-start,BASEBOARD_HEIGHT_V67,BASEBOARD_DEPTH_V67]});
       }
       }
     }
   }
   return pieces.slice(0,1200);
 },[plan]);
 useEffect(()=>{
   if(!mesh.current)return;
   const helper=new THREE.Object3D();
   runs.forEach((r,i)=>{
     helper.position.set(...r.position);helper.rotation.set(0,r.rotation,0);
     helper.scale.set(...r.size);helper.updateMatrix();mesh.current!.setMatrixAt(i,helper.matrix);
   });
   mesh.current.count=runs.length;mesh.current.instanceMatrix.needsUpdate=true;
 },[runs]);
 if(!runs.length)return null;
 return <instancedMesh ref={mesh} args={[undefined,undefined,runs.length]}
   receiveShadow castShadow={false} frustumCulled={false}>
   <boxGeometry args={[1,1,1]}/>
   <meshStandardMaterial color="#e6e2dc" roughness={.88} metalness={0}/>
 </instancedMesh>;
}
