import {floorConflictNotWorseV8016B12} from './floorOwnershipGateV8016B12';
/**
 * Techuvo Architect V79.5 — canonical model dependency audit.
 * Read-only; all coordinates and distances use meters. Neither this audit nor
 * passing it certifies structural integrity, headroom, egress, or code approval.
 * It reports only coordinate-provable defects as errors; engineering unknowns
 * are "review" findings and NEVER block an edit on their own.
 */
import type { BuildingLevel, FloorPlan, Opening, Point2D, Wall } from '../../types/architecture';
import { outlineStairVoidV24 } from '../geometry/linkedStairVoidsV24';
import { reviewStairAssemblyV47 } from '../geometry/stairLinkedAssemblyV47';
import { auditStairHeadroomV797 } from './stairHeadroomV797';
import {auditAssembliesV799} from './assemblyReconciliationV799';

export type DependencyFindingV795 = {
  severity:'error'|'review'; code:string; owner:string; levelId?:string; message:string; overlapM2?:number;
};
export type DependencyReportV795 = {
  version:'79.5';units:'meters';numericalToleranceMeters:0.005;
  findings:DependencyFindingV795[];errors:number;reviewItems:number;
  checkedLevels:number;checkedStairs:number;
  headroomCertified:false;structuralApproved:false;constructionApproved:false;
};
const EPS=0.005;
const finite=(v:number)=>Number.isFinite(v);
const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
const wallMatch=(a:Wall,b:Wall)=>a.id===b.id&&distance(a.start,b.start)<=EPS&&
  distance(a.end,b.end)<=EPS&&Math.abs(a.thickness-b.thickness)<=EPS&&
  Math.abs(a.height-b.height)<=EPS&&
  ((!a.curveControl&&!b.curveControl)||(!!a.curveControl&&!!b.curveControl&&distance(a.curveControl,b.curveControl)<=EPS));
const openingMatch=(a:Opening,b:Opening)=>a.id===b.id&&a.wallId===b.wallId&&a.type===b.type&&
  Math.abs(a.offset-b.offset)<=EPS&&Math.abs(a.width-b.width)<=EPS&&
  Math.abs(a.height-b.height)<=EPS&&Math.abs(a.sillHeight-b.sillHeight)<=EPS;
const groupsMatch=<T extends {id:string}>(a:readonly T[],b:readonly T[],matches:(x:T,y:T)=>boolean)=>{
  if(a.length!==b.length)return false;
  const ids=new Set<string>();
  for(const v of a){if(ids.has(v.id))return false;ids.add(v.id);const target=b.find(w=>w.id===v.id);if(!target||!matches(v,target))return false;}
  return true;
};
const polyPointSame=(a:Point2D[],b:Point2D[]):boolean=>{
  if(a.length!==b.length)return false;
  // Polygon rotations and winding do not change the aperture footprint.
  for(let origin=0;origin<b.length;origin++)for(const dir of [1,-1]){
    if(a.every((p,i)=>distance(p,b[(origin+dir*i+b.length*2)%b.length])<=EPS))return true;
  }
  return false;
};
const polyArea=(points:readonly Point2D[])=>Math.abs(points.reduce((sum,p,i)=>{
  const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;
},0)/2);
const inside=(point:Point2D,points:readonly Point2D[]):boolean=>{
  let result=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    const dx=b.x-a.x,dy=b.y-a.y,length2=dx*dx+dy*dy;
    const t=length2>1e-12?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/length2)):0;
    if(Math.hypot(point.x-(a.x+t*dx),point.y-(a.y+t*dy))<=EPS)return true;
    if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)result=!result;
  }
  return result;
};
const levelSummary=(level:BuildingLevel)=>`${level.name} (${level.id})`;

export function auditConstructionDependenciesV795(plan:FloorPlan):DependencyReportV795{
  const findings:DependencyFindingV795[]=[];
  const add=(severity:DependencyFindingV795['severity'],code:string,owner:string,message:string,levelId?:string)=>{
    findings.push({severity,code,owner,message,levelId});
  };
  const levels=plan.levels??[];
  const byId=new Map(levels.map(l=>[l.id,l]));
  // Active editor state and stored floor snapshots must agree before printing.
  // An out-of-sync active floor makes plan view, 3D and exported sheets disagree.
  const active=plan.activeLevelId?byId.get(plan.activeLevelId):undefined;
  if(active){
    if(!groupsMatch(plan.walls,active.walls,wallMatch))
      add('error','ACTIVE_WALL_SNAPSHOT_MISMATCH',active.id,'Active 2D walls and saved level wall geometry disagree.',active.id);
    if(!groupsMatch(plan.openings,active.openings,openingMatch))
      add('error','ACTIVE_OPENING_SNAPSHOT_MISMATCH',active.id,'Active openings and saved level opening geometry disagree.',active.id);
  }else if(plan.activeLevelId&&levels.length){
    add('error','ACTIVE_LEVEL_MISSING',plan.activeLevelId,'The active floor ID is missing from the building levels.');
  }
  // Structural level intervals are compared as authored metadata. Actual slab
  // thickness and intermediate beams are not known, so proximity is a review.
  const ordered=[...levels].sort((a,b)=>a.elevation-b.elevation);
  for(let i=0;i<ordered.length;i++){
    const level=ordered[i],next=ordered[i+1];
    if(!finite(level.height)||level.height<=0)
      add('error','LEVEL_HEIGHT_INVALID',level.id,`Floor ${levelSummary(level)} has a nonpositive or nonfinite story height.`,level.id);
    if(next&&finite(level.height)&&finite(level.elevation)&&finite(next.elevation)&&
      level.elevation+level.height>next.elevation+0.05)
      add('review','STORY_HEIGHT_EXCEEDS_LEVEL_SPACING',level.id,`Story height of ${level.name} exceeds the elevation to ${next.name}; verify slab thickness and intended overlaps.`,level.id);
  }
  let checkedStairs=0;
  for(const level of levels)for(const stair of level.staircases??[]){
    if(stair.visible===false)continue;
    checkedStairs++;
    const owner=`${level.id}/${stair.id}`;
    if(stair.sourceLevelId!==level.id)
      add('error','STAIR_SOURCE_LEVEL_MISMATCH',owner,`Stair ${stair.name} is stored under a different source level.`,level.id);
    const upper=byId.get(stair.destinationLevelId);
    if(!upper)continue; // V79.2 already reports missing destination.
    if(stair.type==='straight'&&stair.assemblyVersion!==47){
      const expected=outlineStairVoidV24(stair);
      const linked=(upper.floorOpenings??[]).filter(h=>h.staircaseId===stair.id&&h.source==='linked-stair-v24');
      if(expected&&linked.length===1&&!polyPointSame(expected.polygon,linked[0].polygon))
        add('error','STAIR_CUTOUT_STALE',owner,`Saved upper opening no longer matches the straight stair's location, rotation and footprint.`,level.id);
      if(linked.length>1)add('error','STAIR_CUTOUT_DUPLICATE',owner,'Multiple automatically linked cutouts refer to the same straight stair.',level.id);
    }
    if(stair.assemblyVersion===47){
      // Shared V47 assembler evaluates actual step/landing footprints against
      // floors and walls. Only definite collisions block new edits.
      const review=reviewStairAssemblyV47(plan,stair);
      for(const code of review.issues){
        if(code==='STAIR_FLIGHT_INTERSECTS_LOWER_WALL'||code==='UPPER_LANDING_INTERSECTS_PARTITION'||code==='STAIR_FLIGHTS_OVERLAP')
          add('error',`STAIR_DEPENDENCY_${code}`,owner,`Stair ${stair.name} has a proven collision: ${code}.`,level.id);
      }
    }
    // Even with a valid opening, finish elevations, soffit, beams and local
    // code requirements are not completely represented in the model.
    add('review','STAIR_HEADROOM_NOT_CERTIFIED',owner,`Stair ${stair.name}: minimum clear headroom and egress compliance require a section-level verification.`,level.id);
  }
  if(plan.roof?.footprint&&plan.roof.footprint.length>=3){
    const roof=plan.roof.footprint;
    if(roof.every(p=>finite(p.x)&&finite(p.y))&&polyArea(roof)>.01){
      const top=ordered[ordered.length-1];
      if(top){
        // Authored conceptual roof outlines are NOT always continuous
        // structural roof supports; flag clear separation only for review.
        const topWalls=top.walls.filter(w=>finite(w.start.x)&&finite(w.start.y)&&finite(w.end.x)&&finite(w.end.y));
        if(topWalls.length&&!topWalls.some(w=>inside(w.start,roof)||inside(w.end,roof)))
          add('review','ROOF_FOOTPRINT_NO_WALL_OVERLAP','roof','Explicit roof footprint has no sampled overlap with top-floor walls; review roof placement and actual supports.',top.id);
      }
    }
  }
  // V79.7: sample V47 tread locations against the SAME accepted V73P upper
  // slab surfaces and cutouts used by visual/physics geometry. A provable low
  // clearance is an edit error; unsupported/unmodeled overheads are reviews.
  for(const f of auditStairHeadroomV797(plan).findings)
    add(f.severity,f.code,f.owner,f.message,f.levelId);
  // V79.9: same wall-derived slab and ceiling inputs as the live 3D scene.
  // Only provable invalid accepted geometry or orphaned authored roof controls
  // become errors. Incomplete sketches/roof intersections remain reviews.
  for(const f of auditAssembliesV799(plan).findings)
    findings.push(f);
  // No floor-to-floor support or roof engineering is assumed from planar overlap.
  return {version:'79.5',units:'meters',numericalToleranceMeters:0.005,findings,
    errors:findings.filter(f=>f.severity==='error').length,
    reviewItems:findings.filter(f=>f.severity==='review').length,
    checkedLevels:levels.length,checkedStairs,
    headroomCertified:false,structuralApproved:false,constructionApproved:false};
}

const key=(f:DependencyFindingV795)=>`${f.code}\u0000${f.owner}\u0000${f.message}`;
export function reviewDependencyChangeV795(before:FloorPlan,after:FloorPlan){
  const previous=new Map<string,number>();
  const beforeFindings=auditConstructionDependenciesV795(before).findings;
  for(const f of beforeFindings){
    if(f.severity!=='error')continue;
    const id=key(f);previous.set(id,(previous.get(id)??0)+1);
  }
  const introduced:DependencyFindingV795[]=[];
  for(const f of auditConstructionDependenciesV795(after).findings){
    if(f.severity!=='error')continue;
    if(floorConflictNotWorseV8016B12(beforeFindings,f))continue;
    const id=key(f),remaining=previous.get(id)??0;
    if(remaining)previous.set(id,remaining-1);else introduced.push(f);
  }
  const first=introduced[0];
  return {accepted:!first,code:first?.code??'NO_NEW_DEPENDENCY_ERRORS',
    message:first?.message??'No new proven cross-system dependency errors; engineering review remains necessary.',introduced};
}
