// TECHUVO V38 — opt-in roof / supporting wall / visible valley construction.
// A V38 accepted result is a geometric candidate, NOT permit-ready construction.
// The production V19 roof, materials, store, stairs, ceiling and physics remain untouched.
import { useEffect, useMemo } from 'react';
import {Html} from '@react-three/drei';
import * as THREE from 'three';
import type {FloorPlan} from '../../types/architecture';
import {buildEnvelopeV38} from '../../engine/geometry/roofEnvelopeV38';
import {ROOF_PBR_FINISHES} from '../../data/roofPbrFinishes';
import RoofFallbackFinishV18 from './roofFallbackFinishV18';
import {useTexture} from '@react-three/drei';

function PbrV38({assetId,scale,tint,metal}:{assetId:string;scale:number;tint:string;metal:boolean}){
  const base=import.meta.env.BASE_URL;
  const textures=useTexture((['color','normal','roughness'] as const).map(k=>`${base}material-library/assets/${assetId}/${k}.jpg`));
  const cloned=useMemo(()=>textures.map((t,i)=>{
    const v=t.clone();v.wrapS=v.wrapT=THREE.RepeatWrapping;
    v.repeat.set(1/Math.max(.01,scale),1/Math.max(.01,scale));
    if(i===0)v.colorSpace=THREE.SRGBColorSpace;
    v.needsUpdate=true;return v;
  }),[textures,scale]);
  useEffect(()=>()=>cloned.forEach(v=>v.dispose()),[cloned]);
  return <meshStandardMaterial map={cloned[0]} normalMap={cloned[1]} roughnessMap={cloned[2]}
    color={tint} metalness={metal ? 0.55 : 0} roughness={metal ? 0.55 : 0.9} side={THREE.DoubleSide}/>;
}
function FinishV38({plan}:{plan:FloorPlan}){
  const pbr=ROOF_PBR_FINISHES.find(p=>p.id===plan.roof?.pbrMaterialId);
  return pbr?<PbrV38 assetId={pbr.assetId} scale={pbr.scale} tint={pbr.tint} metal={!!pbr.metal}/>
    :<RoofFallbackFinishV18 finish={plan.roof?.finish??'shingle-charcoal'}/>;
}
export default function RoofEnvelopePreviewV38({plan}:{plan:FloorPlan}){
  const assembly=useMemo(()=>buildEnvelopeV38(plan),[plan]);
  useEffect(()=>()=>{
    assembly.roof?.dispose();assembly.wallInfill?.dispose();assembly.upperFlashing?.dispose();assembly.junctionMetal?.dispose();
  },[assembly]);
  useEffect(()=>{
    if(import.meta.env.DEV)console.info('Techuvo V38 roof construction QA',assembly.report,assembly.junctions);
  },[assembly]);
  return <group name="techuvo-v38-roof-wall-plane-assembly">
    {assembly.roof&&<mesh name="techuvo-v38-joined-roof" geometry={assembly.roof} castShadow receiveShadow>
      <FinishV38 plan={plan}/>
    </mesh>}
    {assembly.wallInfill&&<mesh name="techuvo-v38-roof-fitted-supporting-walls" geometry={assembly.wallInfill} castShadow receiveShadow>
      <meshStandardMaterial color="#d0cfc9" roughness={.92} metalness={0} side={THREE.DoubleSide}/>
    </mesh>}
    {assembly.upperFlashing&&<mesh name="techuvo-v38-upper-story-roof-termination" geometry={assembly.upperFlashing} castShadow receiveShadow>
      <meshStandardMaterial color="#afb4b9" roughness={.66} metalness={.24} side={THREE.DoubleSide}/>
    </mesh>}
    {assembly.junctionMetal&&<mesh name="techuvo-v38-fitted-ridge-and-valley-metal" geometry={assembly.junctionMetal} castShadow receiveShadow>
      <meshStandardMaterial color="#697985" roughness={.48} metalness={.64} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1}/>
    </mesh>}
    {!assembly.report.accepted&&<Html fullscreen style={{pointerEvents:'none'}}>
      <div style={{position:'absolute',top:16,left:16,maxWidth:510,padding:'12px 14px',
        color:'#fff',background:'rgba(40,24,20,.93)',border:'1px solid #fb923c',
        fontFamily:'system-ui',fontSize:12,lineHeight:1.45,boxShadow:'0 4px 18px rgba(0,0,0,.25)'}}>
        <strong>V38 — Roof construction needs an architectural decision</strong>
        <div style={{marginTop:6}}>This is a fail-closed engineering preview. Unsupported roofs are not replaced with an older roof or filled with fake geometry.</div>
        {assembly.report.issues.filter(i=>i.severity==='error').slice(0,4).map((issue,i)=><div key={i} style={{marginTop:6}}>
          <strong>{issue.code}:</strong> {issue.message}
        </div>)}
        {assembly.report.unresolvedJunctions.slice(0,3).map((j,i)=><div key={'junction-'+i} style={{marginTop:4}}>
          {j.kind} at ({j.x}m, {j.z}m): {j.reason}
        </div>)}
      </div>
    </Html>}
  </group>;
}
