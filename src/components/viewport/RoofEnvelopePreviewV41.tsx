import {Suspense} from "react";
// TECHUVO_ROOF_LOADING_ISOLATION_V46B
// TECHUVO_COLLAPSIBLE_ROOF_V44C
// TECHUVO_ROOF_SURFACE_AUDIT_V44
import RoofSurfaceAuditV8016B44, {roofSurfaceAuditV44} from "./RoofSurfaceAuditV8016B44";
// TECHUVO V41 — one connected building envelope with independently controlled
// wall-owned roof areas. The visual preview never silently saves Auto Fit changes.
import {useMemo,useEffect} from 'react';
import {Html} from '@react-three/drei';
import * as THREE from 'three';
import type {FloorPlan,RoofAreaControlV40} from '../../types/architecture';
import {useArchitectStore} from '../../store/useArchitectStore';
import {buildEnvelopeV41} from '../../engine/geometry/roofEnvelopeV41';
import {compileBuildingTopologyV30A} from '../../engine/geometry/buildingTopologyV30A';
import {assessRoofAssemblyV8010} from '../../engine/geometry/roofAssemblyContractV8010';
import {ROOF_PBR_FINISHES} from '../../data/roofPbrFinishes';
import RoofFallbackFinishV18 from './roofFallbackFinishV18';
import ArchitecturalSurfaceMaterial from './ArchitecturalSurfaceMaterial';
import {useTexture} from '@react-three/drei';

function PbrV41({assetId,scale,tint,metal}:{assetId:string;scale:number;tint:string;metal:boolean}){
  const paths=(['color','normal','roughness'] as const).map(x=>`${import.meta.env.BASE_URL}material-library/assets/${assetId}/${x}.jpg`);
  const textures=useTexture(paths);
  const copies=useMemo(()=>textures.map((texture,i)=>{const t=texture.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(1/Math.max(.01,scale),1/Math.max(.01,scale));if(i===0)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;
  }),[textures,scale]);
  useEffect(()=>()=>copies.forEach(t=>t.dispose()),[copies]);
  return <meshStandardMaterial map={copies[0]} normalMap={copies[1]} roughnessMap={copies[2]}
    color={tint} roughness={metal ? .55 : .9} metalness={metal ? .55 : 0} side={THREE.DoubleSide}/>;
}
function FinishV41({plan}:{plan:FloorPlan}){
  const pbr=ROOF_PBR_FINISHES.find(p=>p.id===plan.roof?.pbrMaterialId);
  return pbr?<Suspense fallback={<meshStandardMaterial color="#70695f" roughness={0.85} metalness={0} side={THREE.DoubleSide}/>}>
<PbrV41 assetId={pbr.assetId} scale={pbr.scale} tint={pbr.tint} metal={!!pbr.metal}/>
</Suspense>
    :<Suspense fallback={<meshStandardMaterial color="#70695f" roughness={0.85} metalness={0} side={THREE.DoubleSide}/>}>
<RoofFallbackFinishV18 finish={plan.roof?.finish??'shingle-charcoal'}/>
</Suspense>;
}
export default function RoofEnvelopePreviewV41({plan}:{plan:FloorPlan}){
  const updateRoof=useArchitectStore(s=>s.updateRoof);
  const assembly=useMemo(()=>buildEnvelopeV41(plan),[plan]);
  const universal=useMemo(()=>assessRoofAssemblyV8010(compileBuildingTopologyV30A(plan),assembly),[plan,assembly]);
  useEffect(()=>()=>{assembly.roof?.dispose();assembly.wallInfill?.dispose();assembly.upperFlashing?.dispose();
    assembly.junctionMetal?.dispose();for(const m of assembly.materialWallInfill)m.geometry.dispose();},[assembly]);
  useEffect(()=>{if(import.meta.env.DEV)console.info('Techuvo V41 internal-wing and wall-bound envelope',assembly.report,assembly.resolution);},[assembly]);
  const approve=()=>{
    if(!assembly.report.accepted||!assembly.resolution.requiresApproval)return;
    const overrides:Record<string,RoofAreaControlV40>={...plan.roof?.areaOverrides};
    for(const a of assembly.resolution.areas)overrides[a.id]={...overrides[a.id],
      pitch:Math.round(a.constructedPitch*1000)/1000,ridgeDirection:a.direction,fitMode:'exact'};
    // This store action uses the application's normal undo/serialization path.
    const wingOverrides={...plan.roof?.wingOverridesV41};
    for(const w of assembly.wingV41.pitches)if(Math.abs(w.requestedPitch-w.constructedPitch)>.125)
      wingOverrides[w.id]={...(wingOverrides[w.id]??{}),pitchDegrees:+w.constructedPitch.toFixed(3),fitMode:'exact'};
    updateRoof({areaOverrides:overrides,wingOverridesV41:wingOverrides});
  };
  return <group name="techuvo-v41-independent-roof-areas">
    {assembly.roof&&(roofSurfaceAuditV44()?<RoofSurfaceAuditV8016B44 geometry={assembly.roof}/>:<mesh geometry={assembly.roof} name="techuvo-v41-connected-roof" castShadow receiveShadow><FinishV41 plan={plan}/></mesh>)}
    {assembly.materialWallInfill.map((v,i)=><mesh key={`${i}-${v.finish}`} geometry={v.geometry} castShadow receiveShadow name="techuvo-v41-fitted-wall">
      {roofSurfaceAuditV44()?<meshBasicMaterial color="#e6a443" side={THREE.DoubleSide} toneMapped={false}/>:<ArchitecturalSurfaceMaterial finish={v.finish} width={5} height={4} side={THREE.DoubleSide} worldUV/>}
    </mesh>)}
    {assembly.upperFlashing&&<mesh geometry={assembly.upperFlashing} castShadow receiveShadow name="techuvo-v41-upper-wall-junction">
      <meshStandardMaterial color="#afb4b9" metalness={.24} roughness={.66} side={THREE.DoubleSide}/>
    </mesh>}
    {assembly.junctionMetal&&<mesh geometry={assembly.junctionMetal} castShadow receiveShadow name="techuvo-v41-ridge-valley-metal">
      <meshStandardMaterial color="#697985" metalness={.64} roughness={.48} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1}/>
    </mesh>}
    {(assembly.resolution.requiresApproval||!assembly.report.accepted||assembly.wingV41.status==='v40-fallback'||universal.state!=='candidate-pass')&&<Html fullscreen style={{pointerEvents:'none'}}>
      
      <details
        style={{
          position:'absolute',
          right:16,
          bottom:16,
          width:'max-content',
          maxWidth:'min(350px, calc(100% - 32px))',
          maxHeight:'45%',
          overflowY:'auto',
          padding:'9px 12px',
          color:'#e7e9eb',
          background:'rgba(35,38,42,.97)',
          border:'1px solid #626870',
          borderRadius:5,
          fontFamily:'system-ui',
          fontSize:12,
          lineHeight:1.5,
          pointerEvents:'auto'
        }}
      >
        <summary style={{
          cursor:'pointer',
          fontWeight:700,
          color:'#f0c478'
        }}>
          Roof validation · Review
        </summary>
        <div style={{paddingTop:10}}>
    
        <strong>Roof Designer · Universal assembly candidate (V80.10)</strong>
        <div style={{marginTop:5}}>Contract: <b>{universal.state}</b> · {universal.supportSpanCount} wall support spans ({universal.supportLengthMeters.toFixed(1)} m). Not construction-approved.</div>
        {universal.issues.filter(x=>x.severity==='error').slice(0,3).map((issue,i)=><div key={i} style={{color:'#fed7aa'}}>{issue.code}</div>)}
        <div style={{marginTop:4}}>{assembly.wingV41.status==='constructed'?`Internal wing assembly passed the whole-envelope gate (${assembly.wingV41.requestedWings} zones).`:`The internal wing assembly did not pass: showing the prior validated V40 roof instead. ${assembly.wingV41.reasonCodes.slice(0,3).join(', ')}`}</div>
        {assembly.wingV41.status==='constructed'&&assembly.wingV41.pitches.map(w=><div key={w.id} style={{marginTop:6,fontSize:11}}>Wing {w.id.split(':').pop()}: {w.requestedPitch.toFixed(1)}° → {w.constructedPitch.toFixed(1)}°</div>)}
        {assembly.resolution.areas.map(area=><div key={area.id} style={{marginTop:7,borderTop:'1px solid #475569',paddingTop:6}}>
          {area.levelName} · {area.areaM2.toFixed(0)} m²: {area.requestedPitch.toFixed(1)}° requested → {area.constructedPitch.toFixed(2)}° constructed
          {area.adjusted?' (adjusted)':''}
        </div>)}
        {assembly.resolution.requiresApproval&&<button type="button" onClick={approve} style={{marginTop:10,padding:'8px 12px',
          background:'#dbf4ea',color:'#173b2d',border:'1px solid #86c9a6',borderRadius:0,fontWeight:700,cursor:'pointer'}}>
          Accept fitted pitches for this project
        </button>}
        {!assembly.report.accepted&&assembly.report.issues.filter(i=>i.severity==='error').slice(0,4).map((e,i)=><div key={i} style={{color:'#fed7aa',marginTop:6}}>
          {e.code}: {e.message}
        </div>)}
      </div></details></Html>}
  </group>;
}
