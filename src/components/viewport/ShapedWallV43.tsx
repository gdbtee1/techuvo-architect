import {wallCoreFinishV34} from "../../engine/lighting/wallFinishContinuityV8016B34";
/** Identical wall cut mesh is used for visible surfaces and Rapier colliders.
 * A custom window cut is a real hole through wall thickness, not an overlay.
 * The legacy rectangularWallSections path is retained for unshaped openings.
 */
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {RigidBody,TrimeshCollider} from '@react-three/rapier';
import type {Wall,Opening} from '../../types/architecture';
import {buildShapedWallGeometryV43,buildShapedWallOutlineV73O,solidTrianglesV43} from '../../engine/geometry/shapedWallGeometryV73OR3';
import ArchitecturalSurfaceMaterial from './ArchitecturalSurfaceMaterial';


export function ShapedWallFaceV43({wall,openings,selected=false}:{wall:Wall;openings:Opening[];selected?:boolean}){
  const geometry=useMemo(()=>buildShapedWallGeometryV43(wall,openings),[wall,openings]);
  const shape=useMemo(()=>buildShapedWallOutlineV73O(wall,openings),[wall,openings]);
  const coating=useMemo(()=>shape?new THREE.ShapeGeometry(shape):null,[shape]);
  useEffect(()=>()=>{geometry?.dispose();coating?.dispose();},[geometry,coating]);
  if(!geometry)return null;
  const width=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
  return <group>
    <mesh geometry={geometry} castShadow receiveShadow>
      <ArchitecturalSurfaceMaterial finish={wallCoreFinishV34(wall)} width={width} height={wall.height} selected={selected}/>
    </mesh>
    {coating&&(['positive','negative'] as const).map(side=>{
      const finish=wall.faceFinishesV73O?.[side];
      return finish ? <mesh key={side} name={`v73o-shaped-wall:${wall.id}:${side}`} geometry={coating}
          position={[0,0,(side==='positive'?1:-1)*(wall.thickness/2+0.0025)]} receiveShadow>
          <ArchitecturalSurfaceMaterial finish={finish} width={width} height={wall.height} side={THREE.DoubleSide}/>
        </mesh> : null;
    })}
  </group>;
}
export function ShapedWallColliderV43({wall,openings}:{wall:Wall;openings:Opening[]}){
  const geometry=useMemo(()=>buildShapedWallGeometryV43(wall,openings),[wall,openings]);
  const data=useMemo(()=>geometry?solidTrianglesV43(geometry):null,[geometry]);
  useEffect(()=>()=>geometry?.dispose(),[geometry]);
  if(!data)return null;
  return <RigidBody type='fixed' colliders={false}><TrimeshCollider args={data}/></RigidBody>;
}
