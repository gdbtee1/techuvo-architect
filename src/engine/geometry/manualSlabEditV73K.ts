/** Non-destructive manual slab opening review.
 * Source floors/finishes/Rapier share cutouts via compileLevelCutoutsV53.
 * Intentionally conservative: no uncertain overlap or unsupported footprint.
 */
import type {FloorPlan,Point2D} from '../../types/architecture';
import {validateSlabVoidPolygonV66} from './slabVoidV66';
import {resolveFloorRegionsV67B} from './floorRegionsV67B';
import {detectPlanarRooms} from './planarRooms';
import {compileLevelCutoutsV53} from './levelCutoutParityV53';

export type SlabRectangleV73K={x:number;y:number;width:number;depth:number};
export function slabRectV73K(rect:SlabRectangleV73K):Point2D[]{
 const {x,y,width,depth}=rect;
 return [{x:x-width/2,y:y-depth/2},{x:x+width/2,y:y-depth/2},
  {x:x+width/2,y:y+depth/2},{x:x-width/2,y:y+depth/2}];
}
function inside(p:Point2D,poly:readonly Point2D[]):boolean{
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
 }
 return hit;
}
function box(poly:readonly Point2D[]){return{
  minX:Math.min(...poly.map(p=>p.x)),maxX:Math.max(...poly.map(p=>p.x)),
  minY:Math.min(...poly.map(p=>p.y)),maxY:Math.max(...poly.map(p=>p.y))
};}
function boxesOverlap(a:ReturnType<typeof box>,b:ReturnType<typeof box>){
 return Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>1e-5&&
  Math.min(a.maxY,b.maxY)-Math.max(a.minY,b.minY)>1e-5;
}
export function reviewSlabOpeningV73K(plan:FloorPlan,levelId:string,footprint:readonly Point2D[],editId?:string):string[]{
 const problems:string[]=[];
 const level=plan.levels?.find(l=>l.id===levelId);
 if(!level)return ['TARGET_LEVEL_NOT_FOUND'];
 const polygonError=validateSlabVoidPolygonV66(footprint);
 if(polygonError)return [`INVALID_OPENING:${polygonError}`];
 const region=resolveFloorRegionsV67B(detectPlanarRooms(level.walls??[]),level.spaces??[],level.elevation);
 const actual=region.regions.map(r=>r.boundary);
 // Require the *whole* proposed opening to lie inside ONE accepted floor
 // polygon. A shared boundary crossing needs a real polygon-boolean union.
 // Do not accept a sparse grid approximation as a construction certificate.
 const orientation=(a:Point2D,b:Point2D,c:Point2D)=>
  (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const crosses=(a:Point2D,b:Point2D,c:Point2D,d:Point2D)=>
  orientation(a,b,c)*orientation(a,b,d)<-1e-8&&orientation(c,d,a)*orientation(c,d,b)<-1e-8;
 const contained=actual.some(poly=>footprint.every(p=>inside(p,poly))&&
  !footprint.some((a,i)=>{
   const b=footprint[(i+1)%footprint.length];
   return poly.some((c,j)=>crosses(a,b,c,poly[(j+1)%poly.length]));
  }));
 if(!contained)problems.push('UNSUPPORTED_OR_SPLIT_FLOOR_AREA');
 if((level.spaces??[]).some(s=>s.visible!==false&&s.kind==='void'&&
    boxesOverlap(box(footprint),box(s.boundary))))problems.push('OVERLAPS_VERTICAL_VOID');
 const cuts=compileLevelCutoutsV53(plan,levelId);
 const candidate=box(footprint);
 const previous=`manual-v66:${editId??''}`;
 if(cuts.legacy.some(rect=>boxesOverlap(candidate,{minX:rect.minX,maxX:rect.maxX,minY:rect.minZ,maxY:rect.maxZ}))||
    cuts.linked.some(h=>h.id!==previous&&boxesOverlap(candidate,box(h.polygon))))
  problems.push('OVERLAPS_EXISTING_OPENING');
 if(cuts.ignored.length)problems.push('UNRESOLVED_LEVEL_CUTOUT_ISSUES');
 return problems;
}
