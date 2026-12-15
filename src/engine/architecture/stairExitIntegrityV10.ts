// TECHUVO_STAIR_EXIT_INTEGRITY_V10
// Template-generation gate and user-facing diagnostics for straight stairs.
// Does NOT pretend to certify curved/spiral/bifurcated path clearances.
import type { ArchitecturalStaircase, BuildingLevel, FloorPlan, Point2D, Wall } from "../../types/architecture";
import { getStaircaseOpeningRect } from "../geometry/stairOpeningGeometry";

export type StairIntegrityProblemV10 = {stairId: string; code: string; detail: string};
const EPS = 1e-7;
const cross = (a: Point2D, b: Point2D, c: Point2D) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const onSegment = (p: Point2D, a: Point2D, b: Point2D) =>
  Math.abs(cross(a, b, p)) < EPS && p.x >= Math.min(a.x,b.x)-EPS &&
  p.x <= Math.max(a.x,b.x)+EPS && p.y >= Math.min(a.y,b.y)-EPS && p.y <= Math.max(a.y,b.y)+EPS;
function intersects(a: Point2D,b:Point2D,c:Point2D,d:Point2D): boolean {
  if ([a,b].some(p => onSegment(p,c,d)) || [c,d].some(p => onSegment(p,a,b))) return true;
  return (cross(a,b,c)*cross(a,b,d)<0) && (cross(c,d,a)*cross(c,d,b)<0);
}
function pointIn(p:Point2D,poly:readonly Point2D[]):boolean {
  let result=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if(onSegment(p,a,b))return true;
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) result=!result;
  }
  return result;
}
function doorwayWallConflict(wall:Wall, corners:Point2D[]):boolean {
  if(corners.some(p=>onSegment(p,wall.start,wall.end)))return true;
  if(pointIn(wall.start,corners)||pointIn(wall.end,corners))return true;
  return corners.some((p,i)=>intersects(wall.start,wall.end,p,corners[(i+1)%corners.length]));
}
function stairExit(stair:ArchitecturalStaircase):Point2D[]{
  const radians=stair.rotation*Math.PI/180;
  const forward={x:Math.sin(radians),y:Math.cos(radians)};
  const right={x:Math.cos(radians),y:-Math.sin(radians)};
  const start={x:stair.position.x+forward.x*(stair.length/2+0.18),
    y:stair.position.y+forward.y*(stair.length/2+0.18)};
  const half=stair.width/2+0.06;
  const depth=Math.max(1.5,stair.landingDepth);
  return [-half,half].flatMap(offset=>[0,depth].map(d=>({
    x:start.x+right.x*offset+forward.x*d,
    y:start.y+right.y*offset+forward.y*d,
  }))).filter((_,i,arr)=>i<4 && arr.length===4);
}
function cornersOrdered(stair:ArchitecturalStaircase):Point2D[]{
  const c=stairExit(stair);
  // Along/width iteration is left start, left end, right start, right end.
  return [c[0],c[2],c[3],c[1]];
}
export function inspectStairExitV10(stair:ArchitecturalStaircase, source:BuildingLevel, upper:BuildingLevel): StairIntegrityProblemV10[] {
  const issues:StairIntegrityProblemV10[]=[];
  const issue=(code:string,detail:string)=>issues.push({stairId:stair.id,code,detail});
  if(stair.type!=="straight") {
    issue("PATH_CHECK_REQUIRED",`Type '${stair.type}' needs path-based clearance verification`);
    return issues;
  }
  const rise=upper.elevation-source.elevation;
  if(!Number.isFinite(rise) || Math.abs(rise-stair.totalRise)>0.025) issue("STAIR_RISE_MISMATCH","Staircase top does not match upper deck elevation");
  if(stair.stepCount<2 || rise/stair.stepCount>0.185+1e-6) issue("STAIR_RISER_LIMIT","Riser exceeds preliminary 185 mm screening threshold");
  if(stair.stepCount>=2 && stair.length/(stair.stepCount-1)<0.28-1e-6) issue("STAIR_TREAD_LIMIT","Tread run below preliminary 280 mm screening threshold");
  const opening=getStaircaseOpeningRect(stair);
  if(!opening)issue("MISSING_SLAB_OPENING","No derived stair slab opening");
  const landing=cornersOrdered(stair);
  const center={x:landing.reduce((a,p)=>a+p.x,0)/4,y:landing.reduce((a,p)=>a+p.y,0)/4};
  const occupiable=(upper.spaces??[]).some(s=>s.visible&&(s.kind==="interior"||s.kind==="garage")&&s.boundary.length>=3&&pointIn(center,s.boundary));
  if(!occupiable)issue("MISSING_UPPER_LANDING","Top exit does not connect to an upper-floor room/gallery");
  // TECHUVO_UNIFIED_STAIR_CORE_V11: check the entire landing, not its center.
  if(!landing.every(p => (upper.spaces??[]).some(s => s.visible &&
    (s.kind === "interior" || s.kind === "garage") && s.boundary.length >= 3 &&
    pointIn(p,s.boundary))))
    issue("UPPER_LANDING_NOT_FULLY_SUPPORTED","Full 1.5m upper landing must lie on upper-floor walking surfaces");
  const hits=upper.walls.filter(w=>doorwayWallConflict(w,landing));
  if(hits.length)issue("UPPER_WALL_BLOCKS_EXIT",`${hits.length} upper-level wall(s) intersect top landing`);
  // Opening is a floor cutout, not a landing deck. Never call a staircase safe
  // based solely on dimensions; visual and Rapier physics still require testing.
  if(opening && pointIn(center,[
    {x:opening.minX,y:opening.minZ},{x:opening.maxX,y:opening.minZ},
    {x:opening.maxX,y:opening.maxZ},{x:opening.minX,y:opening.maxZ},
  ]))issue("UPPER_LANDING_WITHIN_VOID","Top landing center lies in slab cutout; require supported bridge or narrower opening");
  // Tread-by-tread headroom screening with the exact SAME opening rectangle
  // used by the floor/collider renderer. Does not certify beams or roof slopes.
  if(stair.stepCount>=2 && opening){
    const depth=stair.length/stair.stepCount;
    const stepRise=rise/stair.stepCount;
    const slabUnderside=upper.elevation-0.24;
    const runStart=-stair.length/2;
    for(let i=0;i<stair.stepCount;i++){
      const t=runStart+(i+0.5)*depth;
      const footprint={x:stair.position.x+Math.sin(stair.rotation*Math.PI/180)*t,
        y:stair.position.y+Math.cos(stair.rotation*Math.PI/180)*t};
      const underUpper=(upper.spaces??[]).some(s=>s.visible&&
        (s.kind==="interior"||s.kind==="garage")&&pointIn(footprint,s.boundary));
      const inHole=footprint.x>opening.minX&&footprint.x<opening.maxX&&
        footprint.y>opening.minZ&&footprint.y<opening.maxZ;
      const clearance=slabUnderside-(source.elevation+(i+1)*stepRise);
      if(underUpper&&!inHole&&clearance<2.05){
        issue("STAIR_HEADROOM_CONFLICT",`Tread ${i+1} has ${clearance.toFixed(2)} m headroom under slab`);
        break;
      }
    }
  }
  return issues;
}
export function inspectPlanStairExitsV10(plan:FloorPlan):StairIntegrityProblemV10[]{
  const levels=plan.levels??[];
  return levels.flatMap(source=>(source.staircases??[]).filter(s=>s.visible).flatMap(stair=>{
    const upper=levels.find(l=>l.id===stair.destinationLevelId);
    return upper?inspectStairExitV10(stair,source,upper):[{stairId:stair.id,code:"DESTINATION_MISSING",detail:"No destination level"}];
  }));
}
export function assertPlanStairExitsV10(plan:FloorPlan):void {
  const problems=inspectPlanStairExitsV10(plan);
  if(problems.length)throw new Error("STAIR_GENERATION_REJECTED:"+problems.map(i=>i.code).join(","));
}
