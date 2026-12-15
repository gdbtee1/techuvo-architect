/**
 * Techuvo V66: canonical parametric void intentions -> destination slab cuts.
 * No THREE / Rapier imports; both visible slabs, finishes and physics consume
 * these decisions via compileLevelCutoutsV53. No saved-state mutation.
 *
 * SAFETY: MEP reservations do NOT create openings unless requestedSlabVoid.
 * Invalid, self-intersecting or nonconvex polygons fail closed with diagnostics.
 * Each explicit void is cut only in slabs ABOVE its shaft start, up through
 * its ending level. A one-level manual opening targets that level alone.
 */
import type { FloorPlan, Point2D } from "../../types/architecture";
import type { FloorOpeningV24 } from "./linkedStairVoidsV24";

export type VoidCompileV66 = Readonly<{ cuts: FloorOpeningV24[]; issues: string[] }>;
const EPS=1e-7;
const signedArea=(p:readonly Point2D[])=>p.reduce((s,a,i)=>{
  const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;
},0)/2;
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const dist=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
function intersects(a:Point2D,b:Point2D,c:Point2D,d:Point2D){
  const o1=cross(a,b,c),o2=cross(a,b,d),o3=cross(c,d,a),o4=cross(c,d,b);
  return (o1*o2 < -EPS && o3*o4 < -EPS);
}
/** Strict validity means the existing convex triangle cutter never throws at render time. */
export function validateSlabVoidPolygonV66(points:readonly Point2D[]):string|null{
  if(points.length<3||points.length>128)return "CORNER_COUNT";
  if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return "NONFINITE_COORDINATES";
  if(points.some((p,i)=>dist(p,points[(i+1)%points.length])<0.01))return "SHORT_OR_DUPLICATE_EDGE";
  const area=signedArea(points);
  if(Math.abs(area)<0.02)return "INSUFFICIENT_AREA";
  let direction=0;
  for(let i=0;i<points.length;i++){
    const turn=cross(points[i],points[(i+1)%points.length],points[(i+2)%points.length]);
    if(Math.abs(turn)<EPS)continue;
    if(direction && Math.sign(turn)!==direction)return "NONCONVEX_POLYGON";
    direction=Math.sign(turn);
  }
  if(!direction)return "COLLAPSED_POLYGON";
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    if(j===i+1||(i===0&&j===points.length-1))continue;
    if(intersects(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))return "SELF_INTERSECTION";
  }
  return null;
}
function toCut(id:string,sourceLevelId:string,targetLevelId:string,points:readonly Point2D[]):FloorOpeningV24{
  const polygon=points.map(p=>({x:p.x,y:p.y}));
  return {
    id, staircaseId:"", sourceLevelId,destinationLevelId:targetLevelId,
    kind:"stairwell",source:"manual",polygon,
    bounds:{minX:Math.min(...polygon.map(p=>p.x)),maxX:Math.max(...polygon.map(p=>p.x)),
            minZ:Math.min(...polygon.map(p=>p.y)),maxZ:Math.max(...polygon.map(p=>p.y))},
    rotation:0,clearance:0,
  };
}
function bboxOverlap(a:FloorOpeningV24,b:FloorOpeningV24){
  const x=Math.min(a.bounds.maxX,b.bounds.maxX)-Math.max(a.bounds.minX,b.bounds.minX);
  const y=Math.min(a.bounds.maxZ,b.bounds.maxZ)-Math.max(a.bounds.minZ,b.bounds.minZ);
  return x>EPS&&y>EPS;
}
export function compileBimSlabVoidsV66(plan:FloorPlan,targetLevelId:string):VoidCompileV66{
  const issues:string[]=[],cuts:FloorOpeningV24[]=[];
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  const targetIndex=levels.findIndex(l=>l.id===targetLevelId);
  if(targetIndex<0)return {cuts,issues:["UNKNOWN_TARGET_LEVEL"]};
  const opts=plan.bimV65;
  if(!opts)return {cuts,issues};
  const used=new Set<string>();
  const emit=(id:string,from:string,pts:readonly Point2D[])=>{
    if(!id||used.has(id)){issues.push(`${id||"(empty)"}:DUPLICATE_VOID_ID`);return;}
    const failure=validateSlabVoidPolygonV66(pts);
    if(failure){issues.push(`${id}:${failure}`);return;}
    const candidate=toCut(id,from,targetLevelId,pts);
    if(cuts.some(h=>bboxOverlap(h,candidate))){issues.push(`${id}:OVERLAPPING_VOID`);return;}
    used.add(id);cuts.push(candidate);
  };
  for(const hole of opts.manualSlabVoidsV66??[]){
    if(hole.targetLevelId!==targetLevelId)continue;
    emit(`manual-v66:${hole.id}`,targetLevelId,hole.footprint);
  }
  for(const shaft of opts.shafts??[]){
    if(!shaft.requestedSlabVoid)continue;
    const start=levels.findIndex(l=>l.id===shaft.fromLevelId);
    const end=levels.findIndex(l=>l.id===shaft.toLevelId);
    if(start<0||end<0||end<=start){issues.push(`shaft:${shaft.id}:INVALID_LEVEL_RANGE`);continue;}
    if(targetIndex<=start||targetIndex>end)continue;
    emit(`shaft-v66:${shaft.id}:${targetLevelId}`,shaft.fromLevelId,shaft.footprint);
  }
  return {cuts,issues};
}
