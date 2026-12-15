/** TECHUVO V47 transactional stair-to-building link. No saved geometry is
 * changed unless the complete updated stair and its destination are accepted.
 */
import type { ArchitecturalStaircase, BuildingLevel, FloorPlan } from '../../types/architecture';
import type { FloorOpeningV24 } from './linkedStairVoidsV24';
import {compileStairAssemblyV47,type P47} from './stairAssemblyV47';
import {compileStairConstructionV54,stairLandingSupportV54,stairOpeningPolygonsV54} from './stairConstructionV54';

export type StairReviewV47={ok:boolean;issues:string[];warnings:string[];stair:ArchitecturalStaircase};
const EPS=1e-6;
const sq=(a:P47,b:P47)=>Math.hypot(a.x-b.x,a.y-b.y);
function inside(p:P47,poly:readonly P47[]):boolean{
 let yes=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  const vx=b.x-a.x,vy=b.y-a.y,den=vx*vx+vy*vy;
  const t=den>EPS?((p.x-a.x)*vx+(p.y-a.y)*vy)/den:-1;
  if(t>=-EPS&&t<=1+EPS&&Math.hypot(p.x-(a.x+t*vx),p.y-(a.y+t*vy))<0.012)return true;
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;
 }
 return yes;
}
const floors=(level:BuildingLevel)=> (level.spaces??[]).filter(s=>s.visible!==false&&s.boundary?.length>=3&&s.kind!=='void'&& !/shaft|atrium|stairwell void/i.test(s.name));
const visible=(p:P47,level:BuildingLevel)=>floors(level).some(s=>inside(p,s.boundary));
/** All four corners and edge midpoints are checked; stair CENTERS alone are
 * insufficient to know whether a 1.35m flight or landing fits inside a room. */
function footprint(step:{center:P47;heading:number;width:number;depth:number},inset=0):P47[]{
 const halfW=Math.max(.04,step.width/2-inset),halfD=Math.max(.04,step.depth/2-inset);
 const sideways={x:Math.cos(step.heading),y:-Math.sin(step.heading)};
 const forward={x:Math.sin(step.heading),y:Math.cos(step.heading)};
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz])=>({
  x:step.center.x+sx*halfW*sideways.x+sz*halfD*forward.x,
  y:step.center.y+sx*halfW*sideways.y+sz*halfD*forward.y,
 }));
}
function perimeterSamples(polygon:readonly P47[]):P47[]{
 const points=[...polygon];
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length];
  points.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 }
 points.push({x:polygon.reduce((sum,p)=>sum+p.x,0)/polygon.length,
  y:polygon.reduce((sum,p)=>sum+p.y,0)/polygon.length});
 return points;
}
function segmentCrosses(a:P47,b:P47,c:P47,d:P47):boolean{
 const cross=(p:P47,q:P47,r:P47)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
 return cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8;
}
function wallCrossesFootprint(w:BuildingLevel['walls'][number],polygon:readonly P47[]):boolean{
 // An inset inner perimeter prevents false collision with an intended
 // partition at the outer edge of the stair's allowed clearance envelope.
 if(inside(w.start,polygon)||inside(w.end,polygon))return true;
 return polygon.some((p,i)=>segmentCrosses(w.start,w.end,p,polygon[(i+1)%polygon.length]));
}
export function reviewStairAssemblyV47(plan:FloorPlan,candidate:ArchitecturalStaircase):StairReviewV47{
 const issues:string[]=[],warnings:string[]=[];
 const levels=plan.levels??[];
 const source=levels.find(l=>l.id===candidate.sourceLevelId),upper=levels.find(l=>l.id===candidate.destinationLevelId);
 if(!source||!upper||upper.elevation<=source.elevation)return{ok:false,issues:['STAIR_LEVEL_CONNECTION_INVALID'],warnings,stair:candidate};
 const rise=upper.elevation-source.elevation;
 const stair:{[K in keyof ArchitecturalStaircase]:ArchitecturalStaircase[K]}={...candidate,totalRise:rise,stepCount:Math.max(2,Math.ceil(rise/.18))};
 const assembly=compileStairAssemblyV47(stair,rise);
 issues.push(...assembly.issues);
 if(!assembly.steps.length)return{ok:false,issues:[...new Set(issues)],warnings,stair};
 if(candidate.type==='custom'&&(!candidate.shape?.pathPoints||candidate.shape.pathPoints.length<2))issues.push('CUSTOM_STAIR_PATH_REQUIRED');
 if(candidate.landingDepth<.95)issues.push('UPPER_LANDING_DEPTH_TOO_SHORT');
 // Validate the FULL stair envelope. A tread center being indoors does not
 // mean its side wall or outer tread edge fits a narrow corridor.
 if(!floors(source).length)issues.push('SOURCE_FLOOR_AREAS_MISSING');
 else if(assembly.steps.some(step=>perimeterSamples(footprint(step,.025)).some(p=>!visible(p,source))))
  issues.push('STAIR_FULL_WIDTH_OUTSIDE_SOURCE_FLOOR');
 // An upper landing must be supported right to its outer corners, not merely
 // at its center. This protects the last tread / upper slab connection.
 if(!floors(upper).length)issues.push('UPPER_FLOOR_AREAS_MISSING');
 else {
  const landing=stairLandingSupportV54(assembly,upper,stairOpeningPolygonsV54(assembly,rise));
  issues.push(...landing.issues);
 }
 // Test each wall against an inset physical stair footprint, instead of only
 // measuring the distance to its center. Side-aligned walls remain legal.
 const blocked=assembly.steps.some(step=> (source.walls??[]).some(w=>
  wallCrossesFootprint(w,footprint(step,Math.max(.055,w.thickness/2+.01)))));
 if(blocked)issues.push('STAIR_FLIGHT_INTERSECTS_LOWER_WALL');
 const upperBlocked=assembly.landings.some(l=>(upper.walls??[]).some(w=>
  wallCrossesFootprint(w,footprint({center:l.center,heading:l.heading,width:l.width,depth:l.length},Math.max(.055,w.thickness/2+.01)))));
 if(upperBlocked)issues.push('UPPER_LANDING_INTERSECTS_PARTITION');
 const others=levels.flatMap(l=>l.staircases??[]).filter(s=>s.visible!==false&&s.id!==stair.id);
 for(const other of others){
  if(other.sourceLevelId!==stair.sourceLevelId)continue;
  const geometry=compileStairAssemblyV47(other,other.totalRise);
  if(geometry.steps.length&&assembly.steps.some(a=>geometry.steps.some(b=>sq(a.center,b.center)<(a.width+b.width)*.42))){
    issues.push('STAIR_FLIGHTS_OVERLAP');break;
  }
 }
 if(assembly.floorVoids.length>50)issues.push('STAIR_OPENING_COMPLEXITY_LIMIT');
 // Upper slab/ceiling share this polygon cut, but wall reconfiguration is never
 // automatic when it would delete a customer's walls/doors/windows.
 if(candidate.assemblyVersion!==47)warnings.push('LEGACY_STAIR_UPGRADE_REQUIRES_EXPLICIT_APPROVAL');
 if(candidate.type==='spiral')warnings.push('SPIRAL_STAIR_CODE_AND_HEADROOM_REVIEW_REQUIRED');
 if(candidate.type==='bifurcated')warnings.push('GRAND_STAIR_STRUCTURE_AND_RAILING_REVIEW_REQUIRED');
 return{ok:issues.length===0,issues:[...new Set(issues)],warnings,stair};
}
export function syncLinkedStairOpeningsV47<T extends BuildingLevel>(levels:readonly T[]):T[]{
 const byDestination=new Map<string,FloorOpeningV24[]>();
 for(const level of levels){
  for(const stair of level.staircases??[]){
   if(stair.visible===false||stair.assemblyVersion!==47||stair.sourceLevelId!==level.id)continue;
   const dest=levels.find(l=>l.id===stair.destinationLevelId);
   if(!dest||dest.elevation<=level.elevation)continue;
   const built=compileStairConstructionV54(stair,level,dest);
   if(built.issues.length)continue;
   const openings=built.openings;

   byDestination.set(dest.id,[...(byDestination.get(dest.id)??[]),...openings]);
  }
 }
 return levels.map(level=>{
  const kept=(level.floorOpenings??[]).filter(h=>h.source!=='linked-stair-v47');
  const next=[...kept,...(byDestination.get(level.id)??[])];
  return JSON.stringify(level.floorOpenings??[])===JSON.stringify(next)?level:{...level,floorOpenings:next};
 });
}
