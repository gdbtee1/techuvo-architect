/** TECHUVO V73G — conservative, read-only pre-commit stair-core placement review.
 * This test intentionally refuses structural approval: a 2D overlap check is
 * NOT a replacement for valid Boolean slab cuts, swept headroom and Rapier
 * collider parity. No plan mutation or template-specific exceptions.
 */
import type {FloorPlan,Point2D} from '../../types/architecture';
import type {StairCoreConstructionV73E} from './stairCoreConstructionV73E';

export type PlacementIssueV73G={
  severity:'error'|'warning';code:string;levelId?:string;elementId?:string;detail:string;
};
export type PlacementResultV73G={
  geometryAccepted:boolean;
  structuralCommitAllowed:false;
  issues:PlacementIssueV73G[];
  checkedConnections:number;
  checkedStructuralWalls:number;
};
const EPS=1e-8;
export function snapStairCorePointV73G(p:Point2D,grid:number):Point2D{
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))throw new Error('INVALID_STAIR_CORE_POINT');
  if(!Number.isFinite(grid)||grid<=0)throw new Error('INVALID_STAIR_CORE_GRID');
  return {x:Math.round(p.x/grid)*grid,y:Math.round(p.y/grid)*grid};
}
function center(poly:readonly Point2D[]):Point2D{
  return {x:poly.reduce((t,p)=>t+p.x,0)/poly.length,y:poly.reduce((t,p)=>t+p.y,0)/poly.length};
}
function inside(p:Point2D,poly:readonly Point2D[]):boolean{
  if(poly.length<3)return false;
  let result=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)result=!result;
  }
  return result;
}
/** SAT overlap for convex 2D stair solids and wall-thickness rectangles. */
export function convexFootprintsOverlapV73G(a:readonly Point2D[],b:readonly Point2D[]):boolean{
  if(a.length<3||b.length<3)return false;
  for(const poly of [a,b]){
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],nx=q.y-p.y,ny=p.x-q.x;
      if(Math.hypot(nx,ny)<EPS)continue;
      const aa=a.map(v=>v.x*nx+v.y*ny),bb=b.map(v=>v.x*nx+v.y*ny);
      if(Math.max(...aa)<=Math.min(...bb)+EPS||Math.max(...bb)<=Math.min(...aa)+EPS)return false;
    }
  }
  return true;
}
function wallQuad(start:Point2D,end:Point2D,thickness:number):Point2D[]|null{
  const dx=end.x-start.x,dy=end.y-start.y,d=Math.hypot(dx,dy);
  if(!(d>EPS))return null;
  const s=Math.max(thickness,0.08)/(2*d),nx=-dy*s,ny=dx*s;
  return [
    {x:start.x+nx,y:start.y+ny},{x:end.x+nx,y:end.y+ny},
    {x:end.x-nx,y:end.y-ny},{x:start.x-nx,y:start.y-ny},
  ];
}
export function reviewStairCorePlacementV73G(
  plan:FloorPlan,preview:StairCoreConstructionV73E,
):PlacementResultV73G{
  const issues:PlacementIssueV73G[]=preview.issues.map(i=>({...i}));
  const levels=new Map((plan.levels??[]).map(l=>[l.id,l]));
  const links=new Map<string,{source:string;destination:string}>();
  const sources=preview.cuts.filter(c=>c.surface==='source-ceiling');
  for(const cut of sources){
    const dest=preview.cuts.find(c=>c.connectionId===cut.connectionId&&c.surface==='destination-slab');
    if(dest)links.set(cut.connectionId,{source:cut.levelId,destination:dest.levelId});
  }
  let checkedStructuralWalls=0;
  for(const [connectionId,ids] of links){
    const source=levels.get(ids.source),dest=levels.get(ids.destination);
    if(!source||!dest){issues.push({severity:'error',code:'CORE_LEVEL_ABSENT',detail:'Connection refers to a missing story',levelId:ids.source});continue;}
    const solids=preview.solids.filter(s=>s.connectionId===connectionId);
    const collidingWalls=new Set<string>();
    for(const wall of source.walls??[]){
      checkedStructuralWalls++;
      const poly=wallQuad(wall.start,wall.end,wall.thickness);
      if(!poly)continue;
      const bottom=source.elevation,top=bottom+wall.height;
      if(solids.some(s=>s.topElevation>bottom-EPS&&s.topElevation-s.thickness<top+EPS&&convexFootprintsOverlapV73G(poly,s.polygon)))
        collidingWalls.add(wall.id);
    }
    if(collidingWalls.size)issues.push({severity:'error',code:'STEPS_INTERSECT_EXISTING_WALLS',
      levelId:source.id,detail:`Stair treads/turning landing overlap ${collidingWalls.size} wall solid(s) on this story`});
    for(const existing of source.staircases??[]){
      if(existing.visible===false)continue;
      const {x,y}=existing.position,theta=-existing.rotation*Math.PI/180;
      const c=Math.cos(theta),s=Math.sin(theta),hw=existing.width/2,hl=existing.length/2;
      const outline=([[-hw,-hl],[hw,-hl],[hw,hl],[-hw,hl]] as [number,number][]).map(([dx,dz])=>({
        x:x+dx*c-dz*s,y:y+dx*s+dz*c,
      }));
      if(solids.some(solid=>convexFootprintsOverlapV73G(solid.polygon,outline)))
        issues.push({severity:'error',code:'CORE_OVERLAPS_EXISTING_STAIRCASE',
          levelId:source.id,elementId:existing.id,
          detail:'Proposed stair core overlaps an existing saved staircase. Move it or start from the next story.'});
    }
    const arrival=preview.cuts.find(c=>c.connectionId===connectionId&&c.surface==='destination-slab')?.preserveLandingPolygon;
    if(!arrival||arrival.length<3){issues.push({severity:'error',code:'ARRIVAL_LANDING_MISSING',
      levelId:dest.id,detail:'A protected destination landing is required'});continue;}
    const saved=(dest.spaces??[]).filter(s=>s.visible!==false&&s.kind!=='void'&&s.boundary?.length>=3);
    if(!saved.length){issues.push({severity:'warning',code:'ARRIVAL_FLOOR_NOT_PROVEN',
      levelId:dest.id,detail:'No saved floor region proves landing support; detected or manual slabs need runtime verification'});
    }else if(!saved.some(s=>inside(center(arrival),s.boundary))){
      issues.push({severity:'error',code:'ARRIVAL_OUTSIDE_SAVED_FLOORS',levelId:dest.id,
        detail:'The arrival landing center is outside every visible saved floor region'});
    }
    for(const hole of dest.floorOpenings??[]){
      if(hole.polygon?.length>=3&&convexFootprintsOverlapV73G(arrival,hole.polygon))
        issues.push({severity:'error',code:'ARRIVAL_INTERSECTS_SAVED_VOID',levelId:dest.id,elementId:hole.id,
          detail:'A saved slab opening removes part of the proposed arrival landing'});
    }
  }
  issues.push({severity:'warning',code:'STRUCTURE_AND_COLLIDERS_NOT_COMMITTED',
    detail:'Plan geometry, headroom, guardrails, slab openings and Rapier collider parity still require approval'});
  return {geometryAccepted:preview.geometryValid&&!issues.some(i=>i.severity==='error'),
    structuralCommitAllowed:false,issues,checkedConnections:links.size,checkedStructuralWalls};
}
