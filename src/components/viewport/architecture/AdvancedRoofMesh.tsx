import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { ROOF_PBR_FINISHES } from '../../../data/roofPbrFinishes';
import type { FloorPlan, RoofConfig } from '../../../types/architecture';
import { assembleRoof } from '../../../engine/roof/roofAssembly';
import type { Triangle, Result } from '../../../engine/roof/roofSectionSolver';

type LShape = {minX:number;maxX:number;minZ:number;maxZ:number;missingX:'min'|'max';missingZ:'min'|'max';xCut:number;zCut:number};
const colors:Record<RoofConfig['finish'],string>={
 'shingle-charcoal':'#42484b','shingle-weathered':'#77736d','metal-black':'#252d32',
 'metal-bronze':'#695849','clay-terracotta':'#b45b40','slate-gray':'#626b70',
};
function meshGeometry(triangles:Triangle[]) {
 const positions:number[]=[],uvs:number[]=[];
 for(const t of triangles){for(const p of t.vertices){positions.push(p.x,p.z,p.y);uvs.push(p.x,p.y);}}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
 g.computeVertexNormals();
 return g;
}
function ColorRoof({geometry,finish}:{geometry:THREE.BufferGeometry;finish:RoofConfig['finish']}){
 return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={colors[finish]} roughness={finish.startsWith('metal-')?.45:.85} metalness={finish.startsWith('metal-')?.65:0} side={THREE.DoubleSide}/></mesh>;
}
function PbrRoof({geometry,assetId,scale,tint,metal}:{geometry:THREE.BufferGeometry;assetId:string;scale:number;tint:string;metal:boolean}){
 const base=import.meta.env.BASE_URL;
 const tex=useTexture(['color','normal','roughness'].map(k=>`${base}material-library/assets/${assetId}/${k}.jpg`));
 const maps=useMemo(()=>tex.map((t,i)=>{const m=t.clone();m.wrapS=m.wrapT=THREE.RepeatWrapping;m.repeat.set(1/scale,1/scale);m.anisotropy=8;if(i===0)m.colorSpace=THREE.SRGBColorSpace;m.needsUpdate=true;return m;}),[tex,scale]);
 useEffect(()=>()=>maps.forEach(t=>t.dispose()),[maps]);
 return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial map={maps[0]} normalMap={maps[1]} roughnessMap={maps[2]} color={tint} metalness={metal?.55:0} roughness={metal?.55:.9} side={THREE.DoubleSide}/></mesh>;
}
// The ridge cap follows the exact crest returned by the solver, not a separate visual guess.
// It is restricted to single-section gables: multi-wing crests must first be clipped at junctions.
function RidgeCap({ridge,finish}:{ridge:Result['ridgeSegments'][number];finish:RoofConfig['finish']}){
 const a=new THREE.Vector3(ridge.start.x,ridge.start.z+0.02,ridge.start.y);
 const b=new THREE.Vector3(ridge.end.x,ridge.end.z+0.02,ridge.end.y);
 const geometry=useMemo(()=>{
  const path=new THREE.LineCurve3(a,b);
  return new THREE.TubeGeometry(path,Math.max(1,Math.ceil(a.distanceTo(b)/0.35)),0.055,6,false);
 },[ridge.start.x,ridge.start.y,ridge.start.z,ridge.end.x,ridge.end.y,ridge.end.z]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={colors[finish]} roughness={0.9}/></mesh>;
}
/** Narrow seam follows the topology solver's *visible* roof-plane intersection.
 * This is a surface trim / diagnostic, not a watertight flashing solid.
 */
function ValleySeam({junction,finish}:{junction:NonNullable<Result['junctionSegments']>[number];finish:RoofConfig['finish']}){
 const geometry=useMemo(()=>{
  const a=new THREE.Vector3(junction.start.x,junction.start.z+0.018,junction.start.y);
  const b=new THREE.Vector3(junction.end.x,junction.end.z+0.018,junction.end.y);
  if(a.distanceToSquared(b)<1e-8)return null;
  return new THREE.TubeGeometry(new THREE.LineCurve3(a,b),Math.max(1,Math.ceil(a.distanceTo(b)/0.25)),0.018,5,false);
 },[junction.start.x,junction.start.y,junction.start.z,junction.end.x,junction.end.y,junction.end.z]);
 useEffect(()=>()=>{geometry?.dispose();},[geometry]);
 if(!geometry)return null;
 return <mesh geometry={geometry} receiveShadow><meshStandardMaterial color={colors[finish]} roughness={0.93} polygonOffset polygonOffsetFactor={-1}/></mesh>;
}
export default function AdvancedRoofMesh({plan,shape}:{plan:FloorPlan;shape:LShape|null}){
 const cfg=plan.roof;
 const style=cfg?.style??'gable';
 const assembly=useMemo(()=>assembleRoof(plan,shape),[plan,shape]);
 const solution=assembly.result;
 const triangles=solution.triangles;
 const geometry=useMemo(()=>meshGeometry(triangles),[triangles]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 const pbr=ROOF_PBR_FINISHES.find(p=>p.id===cfg?.pbrMaterialId);
 if(!triangles.length)return null;
 return <group>
  {pbr?<PbrRoof geometry={geometry} assetId={pbr.assetId} scale={pbr.scale} tint={pbr.tint} metal={pbr.metal}/>:<ColorRoof geometry={geometry} finish={cfg?.finish??'shingle-charcoal'}/>}
  {style==='gable' && solution.ridgeSegments.length===1 && <RidgeCap ridge={solution.ridgeSegments[0]} finish={cfg?.finish??'shingle-charcoal'}/>}
  {solution.junctionSegments?.filter(j=>j.kind==='valley').map(j=><ValleySeam key={j.id} junction={j} finish={cfg?.finish??'shingle-charcoal'}/>)}
 </group>;
}
