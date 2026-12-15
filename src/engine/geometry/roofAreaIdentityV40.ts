// Stable roof-area ownership from exterior wall IDs, not template names.
// The area belongs to a wall-derived exterior mass on one building level.
import type {FloorPlan, Point2D, Wall} from '../../types/architecture';
import type {BuildingTopologyV30A} from './buildingTopologyV30A';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {conditionRoofInputV39} from './roofCoordinateConditionerV39';
import {roofInputPlanV36} from './roofEnvelopeV36';

export type RoofAreaV40={id:string; levelId:string; levelName:string; ringId:string;
  elevation:number; areaM2:number; centroid:Point2D; ownerWallId:string|null;
  wallIds:string[]; boundary:Point2D[]};
function overlap(w:Wall,a:Point2D,b:Point2D){
  const u={x:b.x-a.x,y:b.y-a.y},v={x:w.end.x-w.start.x,y:w.end.y-w.start.y},len=Math.hypot(u.x,u.y),wlen=Math.hypot(v.x,v.y);
  if(len<.04||wlen<.04)return 0;
  const dot=(u.x*v.x+u.y*v.y)/(len*wlen);
  if(Math.abs(dot)<.9998)return 0;
  const cross=(p:Point2D)=>Math.abs((p.x-a.x)*u.y-(p.y-a.y)*u.x)/len;
  if(cross(w.start)>.035||cross(w.end)>.035)return 0;
  const project=(p:Point2D)=>((p.x-a.x)*u.x+(p.y-a.y)*u.y)/len;
  const lo=Math.max(0,Math.min(project(w.start),project(w.end)));
  const hi=Math.min(len,Math.max(project(w.start),project(w.end)));
  return Math.max(0,hi-lo);
}
export function roofAreasFromTopologyV40(plan:FloorPlan,topology:BuildingTopologyV30A):RoofAreaV40[]{
  return topology.levels.flatMap(level=>level.boundaries.filter(r=>r.kind==='outer').map(r=>{
    const source=plan.levels?.find(l=>l.id===level.id);
    const walls=source?(plan.activeLevelId===source.id?plan.walls:source.walls):plan.walls;
    const matching=(walls||[]).filter(w=>r.points.some((a,i)=>overlap(w,a,r.points[(i+1)%r.points.length])>.08));
    const wallIds=[...new Set(matching.map(w=>w.id))].sort();
    // Keep an existing zone override anchored to the same surviving wall even
    // if the customer extends this footprint using newly created wall IDs.
    const preferred=wallIds.find(id=>Object.prototype.hasOwnProperty.call(
      plan.roof?.areaOverrides??{},`${encodeURIComponent(level.id)}::${encodeURIComponent(id)}`));
    const ownerWallId=preferred??wallIds[0]??null;
    // Keep area identity when the same exterior wall moves and the ring hash
    // changes. If this anchor is deleted, do not silently bind its settings
    // to a different building wing.
    const id=`${encodeURIComponent(level.id)}::${encodeURIComponent(ownerWallId??r.id)}`;
    let x=0,y=0,s=0;
    r.points.forEach((p,i)=>{const q=r.points[(i+1)%r.points.length],c=p.x*q.y-q.x*p.y;
      x+=(p.x+q.x)*c;y+=(p.y+q.y)*c;s+=c;});
    const centroid=Math.abs(s)>1e-7?{x:x/(3*s),y:y/(3*s)}:
      {x:r.points.reduce((v,p)=>v+p.x,0)/r.points.length,y:r.points.reduce((v,p)=>v+p.y,0)/r.points.length};
    return {id,levelId:level.id,levelName:level.name,ringId:r.id,elevation:level.elevation,
      areaM2:Math.abs(r.signedArea),centroid,ownerWallId,wallIds,boundary:r.points};
  }));
}
/** Same conditioning/topology as V39; source plan is never mutated. */
export function listRoofAreasV40(plan:FloorPlan):RoofAreaV40[]{
  const conditioned=conditionRoofInputV39(plan);
  const filtered=roofInputPlanV36(conditioned.plan);
  const topology=compileBuildingTopologyV30A(filtered.plan);
  return topology.safeToCompileRoof?roofAreasFromTopologyV40(filtered.plan,topology):[];
}
