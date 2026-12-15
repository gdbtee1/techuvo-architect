/** V73Q5: display-only drone camera positioning. Does not alter any BIM geometry. */
import type {FloorPlan,Point2D} from '../../types/architecture';

export type SlabDronePresetV73Q5='top'|'angle'|'below';
export type DroneVecV73Q5={x:number;y:number;z:number};
export type DroneAnglesV73Q5={azimuth:number;inclination:number};

export function slabDroneTargetV73Q5(plan:FloorPlan,levelId:string):{center:DroneVecV73Q5;radius:number;levelName:string}{
 const level=plan.levels?.find(l=>l.id===levelId);
 const active=plan.activeLevelId===levelId;
 const walls=active?plan.walls:(level?.walls??[]);
 const spaces=active?(plan.spaces??[]):(level?.spaces??[]);
 const points:Point2D[]=[...walls.flatMap(w=>[w.start,w.end]),...spaces.flatMap(s=>s.boundary)]
  .filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 const xs=points.map(p=>p.x),zs=points.map(p=>p.y);
 const x0=xs.length?Math.min(...xs):-5,x1=xs.length?Math.max(...xs):5;
 const z0=zs.length?Math.min(...zs):-5,z1=zs.length?Math.max(...zs):5;
 const span=Math.max(6,x1-x0,z1-z0);
 return {center:{x:(x0+x1)/2,y:level?.elevation??0,z:(z0+z1)/2},
  radius:Math.min(140,Math.max(5,span*.9)),levelName:level?.name??'Selected slab'};
}
export function slabDroneAnglesV73Q5(preset:SlabDronePresetV73Q5):DroneAnglesV73Q5{
 if(preset==='top')return {azimuth:0,inclination:Math.PI/2-0.002};
 if(preset==='below')return {azimuth:.65,inclination:-Math.PI/3};
 return {azimuth:Math.PI/4,inclination:Math.PI/5};
}
export function slabDronePositionV73Q5(center:DroneVecV73Q5,radius:number,angles:DroneAnglesV73Q5):DroneVecV73Q5{
 const horizontal=radius*Math.cos(angles.inclination);
 return {x:center.x+Math.sin(angles.azimuth)*horizontal,
  y:center.y+Math.sin(angles.inclination)*radius,
  z:center.z+Math.cos(angles.azimuth)*horizontal};
}
export function slabDroneZoomV73Q5(radius:number,delta:number):number{
 return Math.max(1.5,Math.min(175,radius*Math.exp(Math.max(-600,Math.min(600,delta))*.0012)));
}
