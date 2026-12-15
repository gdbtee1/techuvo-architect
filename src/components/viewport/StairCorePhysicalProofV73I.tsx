/** TECHUVO V73I — opt-in, nonpersisted 3D stair prism / Rapier parity proof.
 * Both renderer and Rapier consume the EXACT SAME vertex/index arrays.
 * This is NOT an approved structural stair: floor/ceiling cuts and walk-through
 * clearance remain blocked by V73H. Never use this to save a customer project.
 */
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {RigidBody,TrimeshCollider} from '@react-three/rapier';
import type {StairSolidV73E,StairCoreConstructionV73E} from '../../engine/geometry/stairCoreConstructionV73E';
import {buildStairPrismParityV73I} from '../../engine/geometry/stairSolidParityV73I';

function PhysicalProofSolidV73I({solid}:{solid:StairSolidV73E}){
  const proof=useMemo(()=>buildStairPrismParityV73I(solid),[solid]);
  const geometry=useMemo(()=>{
    const g=new THREE.BufferGeometry();
    // The native Three buffer and native Rapier collider receive the same
    // Float32Array / Uint32Array references, without independent triangulation.
    g.setAttribute('position',new THREE.BufferAttribute(proof.vertices,3));
    g.setIndex(new THREE.BufferAttribute(proof.indices,1));
    g.computeVertexNormals();
    g.computeBoundingBox();
    return g;
  },[proof]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <RigidBody type="fixed" colliders={false}>
    <mesh name={`v73i:nonpersistent-stair:${solid.id}`} geometry={geometry} raycast={()=>{}}>
      <meshStandardMaterial color={solid.kind==='turn-landing'?'#9aa8d5':'#75c5cd'}
        roughness={0.7} metalness={0.06} flatShading side={THREE.DoubleSide}/>
    </mesh>
    <TrimeshCollider args={[proof.vertices,proof.indices]}/>
  </RigidBody>;
}

export default function StairCorePhysicalProofV73I({preview,connectionId}:{
  preview:StairCoreConstructionV73E;connectionId:string|null;
}){
  if(!preview.geometryValid)return null;
  const solids=preview.solids.filter(s=>connectionId===null||s.connectionId===connectionId);
  return <group name="v73i:NONPERSISTENT_PHYSICS_PROOF">
    {solids.map(s=><PhysicalProofSolidV73I key={`${s.id}:${s.topElevation}:${s.thickness}:${s.polygon.map(p=>`${p.x},${p.y}`).join(';')}`} solid={s}/>)}
  </group>;
}
