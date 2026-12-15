/**
 * Techuvo V79.7: conservative stair-vs-structural-slab clearance measurement.
 *
 * All coordinates are metres; Y is vertical. The V47 tread path and V73P
 * visual/physics slab assembly are the geometry authorities. This module
 * cannot certify human headroom: beams, actual finish buildup, ceilings,
 * railings, roof underside and local code are not fully represented.
 *
 * Finding severity 'error' is reserved for a sampled, geometrically proven
 * collision with the upper level's modeled slab. Boundary ambiguity,
 * incomplete solver output, or unmodeled overheads become 'review' only.
 */
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan,Point2D} from '../../types/architecture';
import {compileStairAssemblyV47,type StepV47} from '../geometry/stairAssemblyV47';
import {compileLevelSlabAssemblyV73P,type LevelSlabAssemblyV73P} from '../geometry/slabConstructionV73P';

export const STAIR_CLEARANCE_DESIGN_TARGET_V797 = 2.05; // project design target, NOT code certification
export const STAIR_CLEARANCE_NUMERICAL_TOLERANCE_V797 = 0.01;
export type HeadroomFindingV797 = {
  severity:'error'|'review';code:string;owner:string;levelId:string;
  message:string;stairId:string;
  /** A sampled vertical distance to the underside of a modeled structural slab. */
  clearanceMeters?:number;
};
export type HeadroomReportV797={version:'79.7';units:'meters';designTargetMeters:2.05;
  checkedStairs:number;sampledPoints:number;errors:number;reviewItems:number;
  findings:HeadroomFindingV797[];headroomCertified:false;codeApproved:false};
const FINITE=(v:number)=>Number.isFinite(v);
const EDGE_TOL=0.02; // don't convert a point near a cutout boundary into a false obstruction
const round3=(v:number)=>Math.round(v*1000)/1000;
function distanceToEdge(p:Point2D,a:Point2D,b:Point2D):number{
  const dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy;
  const t=dd>1e-14?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/dd)):0;
  return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
/** Three-valued classification refuses to guess for samples close to an edge. */
export function classifyPolygonPointV797(p:Point2D,polygon:readonly Point2D[]):'inside'|'outside'|'boundary'{
  if(polygon.length<3 || ![p.x,p.y,...polygon.flatMap(v=>[v.x,v.y])].every(FINITE))return 'boundary';
  for(let i=0;i<polygon.length;i++)if(distanceToEdge(p,polygon[i],polygon[(i+1)%polygon.length])<=EDGE_TOL)return 'boundary';
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit?'inside':'outside';
}
function samplePoints(step:StepV47):Point2D[]{
  const a=Math.cos(step.heading),b=Math.sin(step.heading);
  const results:Point2D[]=[];
  // Sample inboard points on both tread edges, the walking line, and nosing.
  // Treat this as a bounded sample test, not proof of every point in the stair volume.
  for(const across of [-.28,0,.28])for(const along of [-.25,0,.25]){
    const x=across*step.width,z=along*step.depth;
    results.push({x:step.center.x+x*a+z*b,y:step.center.y-x*b+z*a});
  }
  return results;
}
/** Recognize the V73P accepted solid floor polygons and their cutouts.
 * A sample on any cut edge is unknown, not a proven collision. */
export function classifyModeledSlabAtPointV797(
  p:Point2D,slab:Pick<LevelSlabAssemblyV73P,'regions'|'cutouts'>,
):'solid'|'clear'|'uncertain'{
  let supported=false,uncertain=false;
  for(const region of slab.regions){
    const v=classifyPolygonPointV797(p,region.boundary);
    if(v==='inside')supported=true;
    if(v==='boundary')uncertain=true;
  }
  if(!supported)return uncertain?'uncertain':'clear';
  for(const hole of slab.cutouts.legacy){
    if(![hole.minX,hole.minZ,hole.maxX,hole.maxZ].every(FINITE))return 'uncertain';
    const poly=[{x:hole.minX,y:hole.minZ},{x:hole.maxX,y:hole.minZ},
      {x:hole.maxX,y:hole.maxZ},{x:hole.minX,y:hole.maxZ}];
    const cut=classifyPolygonPointV797(p,poly);
    if(cut==='inside')return 'clear';
    if(cut==='boundary')uncertain=true;
  }
  for(const hole of slab.cutouts.linked){
    const cut=classifyPolygonPointV797(p,hole.polygon);
    if(cut==='inside')return 'clear';
    if(cut==='boundary')uncertain=true;
  }
  return uncertain?'uncertain':'solid';
}
export function inspectStairClearanceV797(
  source:BuildingLevel,upper:BuildingLevel,stair:ArchitecturalStaircase,
  slab:LevelSlabAssemblyV73P,
):{findings:HeadroomFindingV797[];sampled:number}{
  const findings:HeadroomFindingV797[]=[],owner=`${source.id}/${stair.id}`;
  const add=(severity:HeadroomFindingV797['severity'],code:string,message:string,clearanceMeters?:number)=>
    findings.push({severity,code,owner,levelId:source.id,stairId:stair.id,message,
      ...(clearanceMeters===undefined?{}:{clearanceMeters:round3(clearanceMeters)})});
  if(stair.assemblyVersion!==47){
    add('review','STAIR_HEADROOM_LEGACY_UNSAMPLED',`Stair ${stair.name} uses a legacy path; no authoritative V47 tread trajectory exists for an overhead clearance calculation.`);
    return {findings,sampled:0};
  }
  const rise=upper.elevation-source.elevation;
  if(!FINITE(rise)||rise<=0){
    add('review','STAIR_HEADROOM_INVALID_LEVELS',`Stair ${stair.name} has invalid level elevations; clearance cannot be measured.`);
    return {findings,sampled:0};
  }
  const assembly=compileStairAssemblyV47({...stair,totalRise:rise},rise);
  if(assembly.issues.length||!assembly.steps.length){
    add('review','STAIR_HEADROOM_PATH_UNRESOLVED',`Stair ${stair.name} has an unresolved flight: ${assembly.issues.join(', ')||'no tread path'}.`);
    return {findings,sampled:0};
  }
  // V73P rejects unsafe boolean operations instead of substituting a fake floor.
  if(slab.source==='missing'||slab.issues.length||slab.rejectedCutouts.length){
    add('review','STAIR_HEADROOM_SLAB_UNRESOLVED',`Upper floor ${upper.name} has unresolved slab/cutout geometry; headroom cannot be measured reliably.`);
    return {findings,sampled:0};
  }
  if(!slab.regions.length){
    add('review','STAIR_HEADROOM_NO_UPPER_SLAB',`Upper floor ${upper.name} has no accepted structural floor regions; verify landing support and overhead conditions.`);
    return {findings,sampled:0};
  }
  let sampled=0,uncertain=0,minimum=Infinity,worstFailureStep=-1;
  for(const step of assembly.steps){
    for(const p of samplePoints(step)){
      const state=classifyModeledSlabAtPointV797(p,slab);
      if(state==='uncertain'){uncertain++;continue;}
      if(state!=='solid')continue;
      const clearance=slab.slabBottomY-(source.elevation+step.top);
      if(!FINITE(clearance)){uncertain++;continue;}
      sampled++;minimum=Math.min(minimum,clearance);
      if(clearance < STAIR_CLEARANCE_DESIGN_TARGET_V797-STAIR_CLEARANCE_NUMERICAL_TOLERANCE_V797 && clearance<=minimum)
        worstFailureStep=step.index+1;
    }
  }
  if(worstFailureStep>=0){
    add('error','STAIR_HEADROOM_SLAB_COLLISION',
      `Stair ${stair.name}, tread ${worstFailureStep}: modeled upper slab underside leaves ${round3(minimum)} m clearance, below the ${STAIR_CLEARANCE_DESIGN_TARGET_V797} m design target. Rework stairwell cutout or flight geometry.`,minimum);
  } else if(uncertain){
    add('review','STAIR_HEADROOM_BOUNDARY_REVIEW',`Stair ${stair.name}: ${uncertain} tread samples lie near a slab or opening boundary and require section inspection.`);
  }
  // This is intentionally never a certification: beams, finishes, stair noses,
  // lower suspended ceilings, roof surfaces and minimum local code requirements
  // are not fully represented as solids in the current canonical model.
  add('review','STAIR_HEADROOM_SECTION_NOT_CERTIFIED',
    `Stair ${stair.name}: sampled slab clearance does not establish continuous headroom or code compliance; review ceilings, beams, finishes, roof underside and a dimensioned stair section.`);
  return {findings,sampled};
}
export function auditStairHeadroomV797(plan:FloorPlan):HeadroomReportV797{
  const findings:HeadroomFindingV797[]=[];
  const levels=plan.levels??[],byId=new Map(levels.map(l=>[l.id,l]));
  const slabs=new Map<string,LevelSlabAssemblyV73P>();
  let checkedStairs=0,sampledPoints=0;
  for(const source of levels)for(const stair of source.staircases??[]){
    if(stair.visible===false)continue;
    checkedStairs++;
    const upper=byId.get(stair.destinationLevelId);
    if(!upper){
      findings.push({severity:'review',code:'STAIR_HEADROOM_DESTINATION_UNKNOWN',
        owner:`${source.id}/${stair.id}`,levelId:source.id,stairId:stair.id,
        message:`Stair ${stair.name} has no destination floor for headroom review.`});continue;
    }
    let slab=slabs.get(upper.id);
    if(!slab){
      try{slab=compileLevelSlabAssemblyV73P(plan,upper.id);slabs.set(upper.id,slab);}
      catch{findings.push({severity:'review',code:'STAIR_HEADROOM_COMPILER_FAILED',
        owner:`${source.id}/${stair.id}`,levelId:source.id,stairId:stair.id,
        message:`Upper slab for stair ${stair.name} could not be compiled safely.`});continue;}
    }
    const result=inspectStairClearanceV797(source,upper,stair,slab);
    findings.push(...result.findings);sampledPoints+=result.sampled;
  }
  return {version:'79.7',units:'meters',designTargetMeters:2.05,checkedStairs,
    sampledPoints,findings,errors:findings.filter(f=>f.severity==='error').length,
    reviewItems:findings.filter(f=>f.severity==='review').length,
    headroomCertified:false,codeApproved:false};
}
