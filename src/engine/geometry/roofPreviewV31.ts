// TECHUVO_UNIFIED_ROOF_PREVIEW_V31
// Opt-in geometry only. One wall-derived topology source; no template-name conditions.
// Successful closed-shell candidates are still not building-code compliance or
// proof that 3D Explore ceilings and roof-to-wall flashings are sealed.
import * as THREE from 'three';
import type {FloorPlan} from '../../types/architecture';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildOverhungRoofEnclosureV30F} from './roofEaveAssemblyV30F';
import {reviewShedRiseV33} from './roofStyleConformerV33';
import type {P30C} from './roofZoneGraphV30C';
export type RoofPreviewReportV31={ok:boolean;reasons:string[];masses:number;upperCuts:number;
  bridgedNotches:number;triangles:number;manifoldFailures:number;hasGeometry:boolean};
export type RoofPreviewBuildV31={geometry:THREE.BufferGeometry|null;report:RoofPreviewReportV31};
export function buildRoofPreviewV31(plan:FloorPlan):RoofPreviewBuildV31 {
  const report:RoofPreviewReportV31={ok:false,reasons:[],masses:0,upperCuts:0,bridgedNotches:0,
    triangles:0,manifoldFailures:0,hasGeometry:false};
  const topo=compileBuildingTopologyV30A(plan);
  if(!topo.safeToCompileRoof){report.reasons.push(...topo.issues.filter(i=>i.severity==='error').map(i=>i.description));
    if(!report.reasons.length)report.reasons.push('No enclosed wall-derived building mass');
    return {geometry:null,report};}
  const allPositions:number[]=[],allNormals:number[]=[],allUV:number[]=[];
  const style=(['flat','shed','gable','hip'] as string[]).includes(plan.roof?.style??'')?
    plan.roof!.style:'hip';
  if(!['flat','shed','gable','hip'].includes(style)){report.reasons.push('Invalid roof style');return{geometry:null,report};}
  for(const level of topo.levels){
    for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
      report.masses++;
      if(!level.readyForRoof){report.reasons.push(`${level.name}: invalid wall-derived boundary`);continue;}
      const holes=level.boundaries.filter(b=>b.kind==='hole').map(h=>h.points);
      const uppers:P30C[][]=topo.levels.filter(l=>l.elevation>level.elevation+0.01)
        .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
      const base=level.elevation+level.height;
      // Architectural support gate: a mathematically valid single-plane shed
      // can demand multiple metres of extra high-wall elevation. Do not render
      // that silhouette until the customer explicitly designs high walls/zones.
      if(style==='shed'){
        const rise=reviewShedRiseV33(ring.points,plan.roof?.pitch??25,{
          direction:plan.roof?.ridgeDirection==='x'?'x':plan.roof?.ridgeDirection==='z'?'y':'auto',
          maxAutomaticRise:4,
        });
        if(!rise.ok){report.reasons.push(`${level.name}: SHED_HIGH_WALL_REQUIRED — ${Number.isFinite(rise.rise)?rise.rise.toFixed(2):'invalid'} m rise. Reduce pitch to ${Number.isFinite(rise.suggestedMaxPitch)?rise.suggestedMaxPitch.toFixed(1):'?'}° or define separate roof zones and supporting high walls.`);continue;}
      }
      const candidate=buildOverhungRoofEnclosureV30F({outer:ring.points,holes,
        style:style as 'flat'|'shed'|'gable'|'hip',pitchDegrees:plan.roof?.pitch??25,
        overhangMeters:plan.roof?.overhang??0.5,baseElevation:base,
        ridgeDirection:plan.roof?.ridgeDirection==='x'?'x':plan.roof?.ridgeDirection==='z'?'y':'auto'},
        {upperStoryFootprints:uppers,clipUpperStoriesV30G:true,clipCourtyardVoidsV31:true});
      if(!candidate.ok||!candidate.shell?.ok){report.reasons.push(`${level.name}: ${candidate.code??candidate.shell?.code??'INVALID_ROOF'} — ${candidate.issues.join('; ')}`);continue;}
      const shell=candidate.shell;
      if(shell.unmatchedEdges!==0)report.manifoldFailures+=shell.unmatchedEdges;
      report.upperCuts+=candidate.upperStoryIntrusions;
      if(candidate.eave.bridgedMicroNotches)report.bridgedNotches++;
      report.triangles+=shell.shellTriangles;
      allPositions.push(...shell.positions);allNormals.push(...shell.normals);allUV.push(...shell.uvs);
    }
  }
  if(report.reasons.length||report.manifoldFailures||!report.masses||!allPositions.length||
     allPositions.length>3_000_000||allPositions.length%9!==0||
     allNormals.length!==allPositions.length||allUV.length!==allPositions.length/3*2||
     [...allPositions,...allNormals,...allUV].some(v=>!Number.isFinite(v))){
    if(!report.reasons.length)report.reasons.push('Mesh did not pass global geometry and finite-number checks');
    return {geometry:null,report};
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(allPositions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(allNormals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(allUV,2));
  report.ok=true;report.hasGeometry=true;
  geometry.userData={...geometry.userData,techuvoRoofPreviewV31:true,report};
  return{geometry,report};
}
