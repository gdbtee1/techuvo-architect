// TECHUVO_V34_SUPPORT_GEOMETRY_PREVIEW: opt-in provisional infill only.
// Enable solely at ?roofPreview=v31&roofSupports=v34; never changes saved walls.
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import type {FloorPlan} from '../../types/architecture';
import {analyzeRoofConstructionV34} from '../../engine/geometry/roofConstructionV34';
export default function RoofSupportPreviewV34({plan,enabled}:{plan:FloorPlan;enabled:boolean}){
 const model=useMemo(()=>{
   const report=analyzeRoofConstructionV34(plan);
   if(!report.safe||!(plan.roof?.style==='gable'||plan.roof?.style==='shed'))return null;
   const positions=report.masses.flatMap(x=>x.positions);
   if(!positions.length)return null;
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
   geometry.computeVertexNormals();
   return geometry;
 },[plan]);
 useEffect(()=>()=>model?.dispose(),[model]);
 if(!enabled||!model||typeof window==='undefined'||new URLSearchParams(window.location.search).get('roofPreview')!=='v31'||
   new URLSearchParams(window.location.search).get('roofSupports')!=='v34')return null;
 return <mesh name="techuvo-v34-proposed-roof-support-infill" geometry={model} castShadow receiveShadow>
   <meshStandardMaterial color="#d8d8d2" side={THREE.DoubleSide} roughness={0.85}/>
 </mesh>;
}
