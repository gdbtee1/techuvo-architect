// TECHUVO_V35_ROOF_FACADE_CONNECTION: sampled from current rendered roof, not an idealized roof.
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import type {FloorPlan} from '../../types/architecture';
import {buildRoofFacadeConnectionV35} from '../../engine/geometry/roofFacadeConnectionV35';
export default function RoofFacadeConnectionV35({plan,roof}:{plan:FloorPlan;roof:THREE.BufferGeometry}){
  const {geometry,report}=useMemo(()=>{
    const pos=roof.getAttribute('position');const nor=roof.getAttribute('normal');
    // BufferAttribute and InterleavedBufferAttribute both expose getX/Y/Z.
    // Never assume the attribute has a direct .array field.
    const packed=(attr:typeof pos)=>{
      if(!attr)return new Float32Array(0);
      const data=new Float32Array(attr.count*3);
      for(let i=0;i<attr.count;i++){
        data[3*i]=attr.getX(i);data[3*i+1]=attr.getY(i);data[3*i+2]=attr.getZ(i);
      }
      return data;
    };
    const result=buildRoofFacadeConnectionV35(plan,{positions:packed(pos),normals:nor?packed(nor):undefined});
    const mesh=new THREE.BufferGeometry();
    if(result.positions.length){
      mesh.setAttribute('position',new THREE.Float32BufferAttribute(result.positions,3));
      mesh.computeVertexNormals();
    }
    return {geometry:mesh,report:result.report};
  },[plan,roof]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>{
    if(import.meta.env.DEV && (report.uncoveredSegments||report.obstructedByUpperStory||report.tooTallSegments))
      console.warn('Techuvo V35: roof-wall connection not complete',report);
  },[report]);
  if(!(geometry.getAttribute('position')?.count))return null;
  return <mesh name="techuvo-v35-fitted-gable-shed-infill" geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial color="#d0cfc9" roughness={.92} metalness={0} side={THREE.DoubleSide}/>
  </mesh>;
}
