/**
 * Techuvo Architect V79.2 - read-only model integrity audit (meters).
 * Checks geometric invariants that are provable from saved coordinates.
 * This is NOT a structural/code/permit validator or an automatic repair engine.
 * It never mutates the customer's saved plan.
 */
import type { BuildingLevel, FloorPlan, Opening, Point2D, Wall } from '../../types/architecture';
import { wallArcLength } from '../geometry/curvedWall';

export type IntegritySeverityV792 = 'error'|'warning'|'info';
export type IntegrityFindingV792 = {
  severity: IntegritySeverityV792;
  code: string;
  message: string;
  levelId?: string;
  objectId?: string;
};
export type LevelIntegrityV792 = {levelId: string;name:string;wallCount:number;openingCount:number;spaceCount:number;findings:IntegrityFindingV792[]};
export type IntegrityReportV792 = {
  schemaVersion:'79.2'; units:'meters'; toleranceMeters:number;
  levels: LevelIntegrityV792[];
  findings:IntegrityFindingV792[];
  errors:number;warnings:number;infos:number;
  subsetChecksPassed:boolean;
  geometricallyVerified:false;
  constructionApproved:false;
};
export const V792_TOLERANCE_M = 0.001; // 1 mm numerical topology tolerance, NOT a construction tolerance.
const finite=(v:number)=>Number.isFinite(v);
const fpoint=(p:Point2D)=>p!=null&&finite(p.x)&&finite(p.y);
const dist=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=(ps:Point2D[])=>Math.abs(ps.reduce((sum,p,i)=>sum+(p.x*ps[(i+1)%ps.length].y-ps[(i+1)%ps.length].x*p.y),0))/2;
const properIntersection=(a:Point2D,b:Point2D,c:Point2D,d:Point2D)=>{
  const s1=cross(a,b,c),s2=cross(a,b,d),s3=cross(c,d,a),s4=cross(c,d,b);
  return ((s1>1e-8&&s2< -1e-8)||(s1< -1e-8&&s2>1e-8))&&((s3>1e-8&&s4< -1e-8)||(s3< -1e-8&&s4>1e-8));
};
const overlapsCollinear=(a:Wall,b:Wall)=>{
  if(a.curveControl||b.curveControl)return false;
  const l=dist(a.start,a.end);
  if(l<=V792_TOLERANCE_M||!fpoint(a.start)||!fpoint(b.start)||!fpoint(a.end)||!fpoint(b.end))return false;
  if(Math.abs(cross(a.start,a.end,b.start))/l>V792_TOLERANCE_M||Math.abs(cross(a.start,a.end,b.end))/l>V792_TOLERANCE_M)return false;
  const ux=(a.end.x-a.start.x)/l,uy=(a.end.y-a.start.y)/l;
  const projections=[b.start,b.end].map(p=>(p.x-a.start.x)*ux+(p.y-a.start.y)*uy);
  return Math.min(l,Math.max(...projections))-Math.max(0,Math.min(...projections))>0.02;
};
const polygonSelfCrosses=(points:Point2D[])=>{
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    for(let j=i+2;j<points.length;j++){
      if(i===0&&j===points.length-1)continue;
      const c=points[j],d=points[(j+1)%points.length];
      if(properIntersection(a,b,c,d))return true;
    }
  }
  return false;
};
const fmtM=(m:number)=>`${m.toFixed(3)} m`;
function reportLevel(level:Pick<BuildingLevel,'id'|'name'|'walls'|'openings'|'spaces'>):LevelIntegrityV792{
  const findings:IntegrityFindingV792[]=[];
  const emit=(severity:IntegritySeverityV792,code:string,message:string,objectId?:string)=>findings.push({severity,code,message,levelId:level.id,objectId});
  const {walls,openings}=level;
  const wallMap=new Map<string,Wall>();
  const openingIds=new Set<string>();
  for(const wall of walls){
    if(wallMap.has(wall.id))emit('error','DUPLICATE_WALL_ID',`Wall identifier ${wall.id} is repeated.`,wall.id);
    else wallMap.set(wall.id,wall);
    if(!fpoint(wall.start)||!fpoint(wall.end)||(wall.curveControl&&!fpoint(wall.curveControl))){emit('error','NONFINITE_WALL',`Wall ${wall.id} has a nonfinite coordinate.`,wall.id);continue;}
    const length=wallArcLength(wall);
    if(!finite(length)||length<0.05)emit('error','DEGENERATE_WALL',`Wall ${wall.id} has invalid length (${length} m).`,wall.id);
    if(!finite(wall.thickness)||wall.thickness<=0||!finite(wall.height)||wall.height<=0)
      emit('error','INVALID_WALL_SIZE',`Wall ${wall.id} has nonpositive or nonfinite thickness/height.`,wall.id);
    else if(wall.thickness<0.06||wall.thickness>1.0)
      emit('warning','UNUSUAL_WALL_THICKNESS',`Wall ${wall.id} is ${fmtM(wall.thickness)} thick; review intended assembly.`,wall.id);
  }
  for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){
    const a=walls[i],b=walls[j];
    if(overlapsCollinear(a,b))emit('error','OVERLAPPING_WALLS',`Walls ${a.id} and ${b.id} occupy the same straight-line span.`,a.id);
    if(a.curveControl||b.curveControl)continue;
    if(![a.start,a.end,b.start,b.end].every(fpoint))continue;
    if(properIntersection(a.start,a.end,b.start,b.end))emit('warning','CROSSING_WALLS',`Walls ${a.id} and ${b.id} intersect in their interiors; confirm the intended junction.`,a.id);
    // A near-miss may look closed in 2D but leak in the room/slab solver.
    for(const p of [a.start,a.end])for(const q of [b.start,b.end]){
      const gap=dist(p,q);
      if(gap>V792_TOLERANCE_M&&gap<0.02){
        emit('warning','NEAR_MISS_JUNCTION',`Walls ${a.id} and ${b.id} have endpoints ${fmtM(gap)} apart.`,a.id);
        break;
      }
    }
  }
  const byWall=new Map<string,Opening[]>();
  for(const o of openings){
    if(openingIds.has(o.id))emit('error','DUPLICATE_OPENING_ID',`Opening identifier ${o.id} is repeated.`,o.id);
    openingIds.add(o.id);
    const wall=wallMap.get(o.wallId);
    if(!wall){emit('error','ORPHAN_OPENING',`Opening ${o.id} references missing host wall ${o.wallId}.`,o.id);continue;}
    if(![o.offset,o.width,o.height,o.sillHeight].every(finite)||o.width<=0||o.height<=0||o.sillHeight<0){
      emit('error','INVALID_OPENING_SIZE',`Opening ${o.id} has invalid dimensions or sill height.`,o.id);continue;
    }
    if(!fpoint(wall.start)||!fpoint(wall.end))continue;
    const length=wallArcLength(wall);
    if(o.offset-o.width/2< -V792_TOLERANCE_M||o.offset+o.width/2>length+V792_TOLERANCE_M)
      emit('error','OPENING_OUTSIDE_HOST',`Opening ${o.id} spans outside host wall (${fmtM(length)} arc length).`,o.id);
    if(finite(wall.height)&&o.sillHeight+o.height>wall.height+V792_TOLERANCE_M)
      emit('error','OPENING_ABOVE_WALL',`Opening ${o.id} exceeds wall height ${fmtM(wall.height)}.`,o.id);
    byWall.set(o.wallId,[...(byWall.get(o.wallId)??[]),o]);
  }
  for(const [wallId,wallOpenings] of byWall){
    const valid=wallOpenings.filter(o=>[o.offset,o.width,o.height,o.sillHeight].every(finite)&&o.width>0&&o.height>0);
    for(let i=0;i<valid.length;i++)for(let j=i+1;j<valid.length;j++){
      const a=valid[i],b=valid[j];
      if(Math.min(a.offset+a.width/2,b.offset+b.width/2)-Math.max(a.offset-a.width/2,b.offset-b.width/2)>V792_TOLERANCE_M&&
        Math.min(a.sillHeight+a.height,b.sillHeight+b.height)-Math.max(a.sillHeight,b.sillHeight)>V792_TOLERANCE_M)
        emit('error','OVERLAPPING_OPENINGS',`Openings ${a.id} and ${b.id} physically overlap in wall ${wallId}.`,a.id);
    }
  }
  for(const space of level.spaces??[]){
    if(space.visible===false||space.kind==='void')continue;
    if(space.boundary.length<3||!space.boundary.every(fpoint)){
      emit('warning','SPACE_BOUNDARY_INCOMPLETE',`Space ${space.name||space.id} has an incomplete/nonfinite polygon.`,space.id);continue;
    }
    if(area(space.boundary)<0.01)emit('error','ZERO_AREA_SPACE',`Space ${space.name||space.id} has near-zero area.`,space.id);
    if(polygonSelfCrosses(space.boundary))emit('error','SELF_CROSSING_SPACE',`Space ${space.name||space.id} has a self-intersecting polygon.`,space.id);
  }
  return {levelId:level.id,name:level.name,wallCount:walls.length,openingCount:openings.length,spaceCount:(level.spaces??[]).length,findings};
}
/** Read-only audit. Active level's top-level data is authoritative in the editor. */
export function auditBuildingIntegrityV792(plan:FloorPlan):IntegrityReportV792{
  const floorLevels=(plan.levels?.length?plan.levels.map(level=>({
    ...level,
    walls:level.id===plan.activeLevelId?plan.walls:level.walls,
    openings:level.id===plan.activeLevelId?plan.openings:level.openings,
    spaces:level.id===plan.activeLevelId?plan.spaces:level.spaces,
  })):[{id:'current',index:0,name:'Floor Plan',elevation:0,height:3,walls:plan.walls,openings:plan.openings,spaces:plan.spaces,staircases:[],floorOpenings:[]}]);
  const levels=floorLevels.map(reportLevel);
  const findings:IntegrityFindingV792[]=levels.flatMap(l=>l.findings);
  const emit=(severity:IntegritySeverityV792,code:string,message:string,levelId?:string,objectId?:string)=>findings.push({severity,code,message,levelId,objectId});
  const levelMap=new Map(floorLevels.map(l=>[l.id,l]));
  const levelIds=new Set<string>();
  const stairIds=new Set<string>();
  for(const level of floorLevels){
    if(levelIds.has(level.id))emit('error','DUPLICATE_LEVEL_ID',`Level ID ${level.id} is duplicated.`,level.id);
    levelIds.add(level.id);
    if(!finite(level.elevation)||!finite(level.height)||level.height<=0)emit('error','INVALID_LEVEL_ELEVATION',`Level ${level.name} has invalid elevation or height.`,level.id);
    for(const stair of level.staircases??[]){
      if(stairIds.has(stair.id))emit('error','DUPLICATE_STAIR_ID',`Staircase ${stair.id} is duplicated.`,level.id,stair.id);
      stairIds.add(stair.id);
      const src=levelMap.get(stair.sourceLevelId),dst=levelMap.get(stair.destinationLevelId);
      if(!src||!dst||src.id===dst.id||src.id!==level.id){
        emit('error','INVALID_STAIR_LEVEL_LINK',`Stair ${stair.name} has missing/inconsistent source or destination level.`,level.id,stair.id);continue;
      }
      const actualRise=dst.elevation-src.elevation;
      if(!finite(actualRise)||actualRise<=0){emit('error','INVALID_STAIR_FLOOR_RISE',`Stair ${stair.name} must ascend to a higher level.`,level.id,stair.id);continue;}
      if(![stair.totalRise,stair.width,stair.length,stair.landingDepth,stair.position.x,stair.position.y].every(finite)||
        stair.width<=0||stair.length<=0||stair.landingDepth<0||!Number.isInteger(stair.stepCount)||stair.stepCount<1){
        emit('error','INVALID_STAIR_DIMENSIONS',`Stair ${stair.name} has nonfinite/nonpositive geometry or step count.`,level.id,stair.id);continue;
      }
      if(Math.abs(stair.totalRise-actualRise)>0.02)
        emit('error','STAIR_RISE_MISMATCH',`Stair ${stair.name}: stored rise ${fmtM(stair.totalRise)} differs from level rise ${fmtM(actualRise)}.`,level.id,stair.id);
      const riser=actualRise/stair.stepCount;
      if(riser<0.10||riser>0.22)
        emit('warning','STAIR_RISER_REVIEW',`Stair ${stair.name} has calculated risers of ${fmtM(riser)}; local requirements not checked.`,level.id,stair.id);
      if(!dst.floorOpenings?.some(h=>h.staircaseId===stair.id))
        emit('warning','STAIR_SLAB_OPENING_UNVERIFIED',`Stair ${stair.name} has no explicit linked destination floor-opening record; render-derived voids may exist but require validation.`,level.id,stair.id);
      if(stair.type!=='straight')emit('warning','COMPLEX_STAIR_GEOMETRY_UNVERIFIED',`Stair ${stair.name} (${stair.type}) requires flight, landing and headroom verification.`,level.id,stair.id);
      emit('info','STAIR_HEADROOM_NOT_EVALUATED',`Headroom, egress, handrail and structural compliance are not established for ${stair.name}.`,level.id,stair.id);
    }
    for(const hole of level.floorOpenings??[]){
      if(!hole.polygon?.length||hole.polygon.length<3||!hole.polygon.every(fpoint)||area(hole.polygon)<=0.01||polygonSelfCrosses(hole.polygon))
        emit('error','INVALID_STAIRWELL_POLYGON',`Floor-opening ${hole.id} has an invalid cutout polygon.`,level.id,hole.id);
      if(hole.kind==='stairwell'&&hole.staircaseId&&!stairIds.has(hole.staircaseId)&&!floorLevels.some(l=>l.staircases?.some(s=>s.id===hole.staircaseId)))
        emit('warning','STALE_STAIRWELL_LINK',`Floor-opening ${hole.id} references a missing staircase.`,level.id,hole.id);
    }
  }
  const ascending=[...floorLevels].sort((a,b)=>a.index-b.index);
  for(let i=1;i<ascending.length;i++){
    const previous=ascending[i-1],current=ascending[i];
    if(!finite(previous.elevation)||!finite(current.elevation)||current.elevation<=previous.elevation)
      emit('error','LEVEL_ORDER_INVALID',`Level ${current.name} does not have a higher elevation than ${previous.name}.`,current.id);
  }
  const errors=findings.filter(x=>x.severity==='error').length;
  const warnings=findings.filter(x=>x.severity==='warning').length;
  const infos=findings.filter(x=>x.severity==='info').length;
  return {schemaVersion:'79.2',units:'meters',toleranceMeters:V792_TOLERANCE_M,levels,findings,errors,warnings,infos,
    subsetChecksPassed:errors===0,geometricallyVerified:false,constructionApproved:false};
}

/** Pure proposed-change gate. Not wired to live store mutations in V79.2. */
export function reviewCandidateWallEditV792(plan:FloorPlan,levelId:string,nextWalls:Wall[],nextOpenings:Opening[]){
  const existing=auditBuildingIntegrityV792(plan);
  const levelExists=plan.levels?.length?plan.levels.some(l=>l.id===levelId):levelId==='current';
  if(!levelExists)return {accepted:false,reason:'LEVEL_NOT_FOUND',report:existing};
  const candidate:FloorPlan={...plan,
    walls:levelId===plan.activeLevelId||!plan.levels?.length?nextWalls:plan.walls,
    openings:levelId===plan.activeLevelId||!plan.levels?.length?nextOpenings:plan.openings,
    levels:plan.levels?.map(l=>l.id===levelId?{...l,walls:nextWalls,openings:nextOpenings}:l)};
  const report=auditBuildingIntegrityV792(candidate);
  return {accepted:report.errors===0,reason:report.errors===0?'NO_CRITICAL_GEOMETRY_ERRORS':'CRITICAL_GEOMETRY_ERRORS',report};
}
