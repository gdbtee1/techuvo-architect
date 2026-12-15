// TECHUVO V80.15 — WALL-DERIVED POLYGON ROOF CONSTRUCTION GATE
// Reuses V31 joined/eave roof construction, never makes up a missing plane.
// This guarded production path is restricted to one-story, uniform-wall-height
// non-orthogonal wall masses until upper-story intersections have a shared gate.
// No template names, IDs, special coordinates, data mutation or store writes.
import * as THREE from 'three';
import type {FloorPlan} from '../../types/architecture';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildRoofPreviewV31} from './roofPreviewV31';
import {inspectRoofPreviewV32} from './roofPreviewSafetyV32';
import {buildRoofWallClosureV20} from './roofWallClosureV20';

const SHELL_THICKNESS_V30E = 0.22; // Pinned V30E source; V31 roof top datum is the wall top.
type PtV8015={x:number;y:number};
const insideV8015=(p:PtV8015,poly:readonly PtV8015[])=>{
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit;
};
const onRingV8015=(p:PtV8015,poly:readonly PtV8015[])=>poly.some((a,i)=>{
  const b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
  if(len2<1e-10)return false;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len2));
  return Math.hypot(p.x-(a.x+dx*t),p.y-(a.y+dy*t))<.025;
});
/** Require the exact V20 space-domain facade to match wall-derived exterior
 * boundaries before using V20 approval as a construction gate. */
function verifyClosureDomainV8015(plan:FloorPlan,rings:readonly {points:PtV8015[]}[]):boolean {
  const level=plan.levels?.[0];
  const spaces=(level?.spaces??[]).filter(s=>s.boundary?.length>=3 &&
    ((s.visible&&(s.kind==='interior'||s.kind==='garage'))||
     (s.kind==='void'&&/stairwell/i.test(s.name))));
  if(!spaces.length)return false;
  const polys=spaces.map(s=>s.boundary);
  const savedInside=(p:PtV8015)=>polys.some(poly=>insideV8015(p,poly));
  for(const ring of rings)for(let i=0;i<ring.points.length;i++){
    const a=ring.points[i],b=ring.points[(i+1)%ring.points.length];
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(!Number.isFinite(length)||length<.05)return false;
    const nx=-dy/length,ny=dx/length;
    for(const t of [.125,.375,.625,.875]){
      const mx=a.x+(b.x-a.x)*t,my=a.y+(b.y-a.y)*t;
      const left=savedInside({x:mx+nx*.04,y:my+ny*.04});
      const right=savedInside({x:mx-nx*.04,y:my-ny*.04});
      if(left===right)return false;
    }
  }
  for(const poly of polys)for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    for(const p of [a,{x:(a.x+b.x)/2,y:(a.y+b.y)/2}]){
      if(!rings.some(r=>insideV8015(p,r.points)||onRingV8015(p,r.points)))return false;
    }
  }
  return true;
}
const MAX_VERTICES = 240000;
type PolygonGateReportV8015 = {
  accepted:boolean;reason:string;candidateTriangles:number;
  missingWallSamples:number;roofBelowWallSamples:number;
  manifoldErrors:number;supportErrors:number;source:'canonical-walls';
};
export type PolygonGateResultV8015={geometry:THREE.BufferGeometry|null;report:PolygonGateReportV8015};
function blank(reason:string):PolygonGateResultV8015 {
  return{geometry:null,report:{accepted:false,reason,candidateTriangles:0,
    missingWallSamples:0,roofBelowWallSamples:0,manifoldErrors:0,supportErrors:0,source:'canonical-walls'}};
}
const round=(n:number)=>Math.round(n*1e5)/1e5;
function checkClosedMeshV8015(g:THREE.BufferGeometry):number {
  const a=g.getAttribute('position');
  if(!a||a.itemSize!==3||a.count===0||a.count>MAX_VERTICES||a.count%3)return 1;
  const edges=new Map<string,{n:number;direction:number}>();
  let errors=0;
  const pt=(i:number)=>{
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    return [x,y,z].every(Number.isFinite)?`${round(x)}:${round(y)}:${round(z)}`:null;
  };
  for(let i=0;i<a.count;i+=3){
    const v=[pt(i),pt(i+1),pt(i+2)];
    if(v.includes(null)||v[0]===v[1]||v[1]===v[2]||v[0]===v[2]){errors++;continue;}
    for(let j=0;j<3;j++){
      const u=v[j]!,w=v[(j+1)%3]!;
      const forward=u<w,key=forward?`${u}|${w}`:`${w}|${u}`;
      const record=edges.get(key)??{n:0,direction:0};
      record.n++;record.direction+=forward?1:-1;edges.set(key,record);
    }
  }
  for(const e of edges.values())if(e.n!==2||e.direction!==0)errors++;
  return errors;
}
/** Never promoted just because V31 returned an 'ok' shell. The candidate must
 * independently pass topological, physical support, and sampled facade gates.
 * This remains a concept-stage validation, NOT certified building enclosure. */
export function buildPolygonRoofV8015(plan:FloorPlan):PolygonGateResultV8015 {
  const sourceLevels=plan.levels??[];
  if(sourceLevels.length!==1)return blank('MULTI_STORY_POLYGON_JUNCTION_GATE_PENDING');
  let topology:ReturnType<typeof compileBuildingTopologyV30A>;
  try {topology=compileBuildingTopologyV30A(plan);}
  catch {return blank('WALL_TOPOLOGY_COMPILER_FAILED');}
  if(!topology.safeToCompileRoof||topology.levels.length!==1)
    return blank('WALL_TOPOLOGY_NOT_CLOSED');
  const t=topology.levels[0];
  if(!t.readyForRoof||!t.boundaries.some(b=>b.kind==='outer'))return blank('NO_CLOSED_EXTERIOR_WALL_RING');
  if(t.boundaries.some(b=>b.kind==='hole'))return blank('COURTYARD_WALL_CLOSURE_PENDING');
  if(!verifyClosureDomainV8015(plan,t.boundaries.filter(b=>b.kind==='outer')))
    return blank('SAVED_SPACES_DO_NOT_MATCH_CANONICAL_WALL_FACADE');
  const source=sourceLevels[0];
  const walls=(source.id===plan.activeLevelId?plan.walls:source.walls)??[];
  if(!walls.length||walls.some(w=>!Number.isFinite(w.height)||Math.abs(w.height-source.height)>.005))
    return blank('VARIABLE_WALL_HEIGHT_REQUIRES_JOINED_SUPPORT_SOLVER');
  let candidate:ReturnType<typeof buildRoofPreviewV31>;
  try {candidate=buildRoofPreviewV31(plan);}
  catch {return blank('POLYGON_SURFACE_COMPILER_FAILED');}
  const g=candidate.geometry;
  if(!candidate.report.ok||!g)return blank('POLYGON_SURFACE_REJECTED: '+candidate.report.reasons.slice(0,2).join('; '));
  const report=blank('VALIDATION_INCOMPLETE').report;
  report.candidateTriangles=g.getAttribute('position')?.count/3||0;
  try {
    const errors=checkClosedMeshV8015(g);report.manifoldErrors=errors;
    if(errors){report.reason='POLYGON_SHELL_MESH_REJECTED';return {geometry:null,report};}
    const support=inspectRoofPreviewV32(plan,g);
    report.supportErrors=support.unsupported;
    if(!support.ok){report.reason='ROOF_SUPPORT_UNVERIFIED: '+support.issues.slice(0,2).join('; ');return {geometry:null,report};}
    // V31/V30E's lowest top facet is at the wall-head datum; translate the
    // entire shell up by its *actual* fixed thickness so the underside is at
    // wall-head elevation. V20 can now measure support rather than reject a
    // correctly constructed wall for a 0.22m datum mismatch.
    const position=g.getAttribute('position');
    for(let i=0;i<position.count;i++)position.setY(i,position.getY(i)+SHELL_THICKNESS_V30E);
    position.needsUpdate=true;
    g.computeBoundingBox();g.computeBoundingSphere();
    // Use the same roof-only space input as the normal V19/V20 renderer.
    // If saved polygons and canonical exterior walls disagree, the sampled
    // facade coverage gate fails rather than silently constructing infill.
    const closure=buildRoofWallClosureV20(plan,g);
    report.missingWallSamples=closure.report.missingRoofSamples;
    report.roofBelowWallSamples=closure.report.roofBelowWallSamples;
    const closureOK=closure.report.facadeSegments>0 &&
      !closure.report.unsupportedGeometry && !closure.report.missingRoofSamples &&
      !closure.report.roofBelowWallSamples;
    closure.geometry.dispose();
    if(!closureOK){report.reason='WALL_TO_ROOF_COVERAGE_REJECTED';return{geometry:null,report};}
    if(checkClosedMeshV8015(g)){report.reason='TRANSLATED_SHELL_MESH_INVALID';return{geometry:null,report};}
    report.accepted=true;report.reason='WALL_DERIVED_POLYGON_SHELL_ACCEPTED';
    // Do not trigger the legacy V31 preview-only skip of V20 gable/shed infill.
    delete g.userData.techuvoRoofPreviewV31;
    g.userData.techuvoRoofPolygonV8015={
      source:'canonical-walls',conceptOnly:true,wallDatumAlignmentMeters:SHELL_THICKNESS_V30E,
      candidateTriangles:report.candidateTriangles
    };
    return {geometry:g,report};
  }catch(e){
    report.reason='POLYGON_CANDIDATE_EXCEPTION: '+(e instanceof Error?e.message:String(e));
    return {geometry:null,report};
  }finally{
    if(!report.accepted)g.dispose();
  }
}
