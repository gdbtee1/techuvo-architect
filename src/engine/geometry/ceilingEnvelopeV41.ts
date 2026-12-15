// TECHUVO V41 — canonical floor-level ceilings, not roofing-as-interior.
// Read-only: topology from live exterior walls, semantic voids and stair openings.
// This builds one top-finish polygon per occupied exterior mass; no gaps between
// adjacent room polygons and no reliance on stored room naming for coverage.
import type {FloorPlan,Point2D,BuildingLevel,Wall} from '../../types/architecture';
import {detectPlanarRooms} from './planarRooms';
import {wallPoint} from './curvedWall';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {compileLevelCutoutsV53,explicitVerticalVoidV53,type LevelCutoutsV53} from './levelCutoutParityV53';

export type CeilingZoneV41={id:string;levelId:string;levelName:string;elevation:number;
  outer:Point2D[];holes:Point2D[][];areaM2:number;cutAreaM2:number};
export type CeilingPlanV41={ok:boolean;zones:CeilingZoneV41[];issues:string[];levelCount:number;fallbackLevelIds:string[]};
const EPS=.005;
const area=(poly:readonly Point2D[])=>poly.reduce((s,p,i)=>{
  const q=poly[(i+1)%poly.length];return s+p.x*q.y-q.x*p.y;
},0)/2;
const inside=(p:Point2D,poly:readonly Point2D[])=>{
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;
  }return yes;
};
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function onEdge(p:Point2D,poly:readonly Point2D[]){
  return poly.some((a,i)=>{
    const b=poly[(i+1)%poly.length];const d={x:b.x-a.x,y:b.y-a.y};
    const len=Math.hypot(d.x,d.y);if(len<1e-8)return true;
    const t=((p.x-a.x)*d.x+(p.y-a.y)*d.y)/(len*len);
    return t>=-EPS&&t<=1+EPS&&Math.abs(cross(a,b,p))/len<EPS;
  });
}
function properIntersections(a:readonly Point2D[],b:readonly Point2D[]){
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];
    const x=cross(p,q,r),y=cross(p,q,s),u=cross(r,s,p),v=cross(r,s,q);
    if(x*y<-1e-9&&u*v<-1e-9)return true;
  }return false;
}
const valid=(p:readonly Point2D[])=>p.length>=3&&p.length<=200&&p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))&&Math.abs(area(p))>.04;
const rect=(r:{minX:number;maxX:number;minZ:number;maxZ:number}):Point2D[]=>[
  {x:r.minX,y:r.minZ},{x:r.maxX,y:r.minZ},{x:r.maxX,y:r.maxZ},{x:r.minX,y:r.maxZ}];
const unique=(polys:Point2D[][])=>{
  const ids=new Set<string>();return polys.filter(poly=>{
    const id=[...poly].map(p=>`${p.x.toFixed(3)},${p.y.toFixed(3)}`).sort().join('|');
    if(ids.has(id))return false;ids.add(id);return true;
  });
};
function voidPolygons(level:BuildingLevel,next?:BuildingLevel,source?:FloorPlan['spaces'],cutouts?:LevelCutoutsV53):Point2D[][]{
  const spaces=source??level.spaces??[];
  const holes:Point2D[][]=[];
  for(const s of spaces){
    // A saved void is geometric even if not selectable/visible in 3D.
    const open=explicitVerticalVoidV53(s);
    if(open&&valid(s.boundary))holes.push([...s.boundary]);
  }
  if(next && cutouts){
    for(const opening of cutouts.legacy)holes.push(rect(opening));
    for(const opening of cutouts.linked){
      if(opening.kind==='stairwell' && opening.source==='linked-stair-v24'
        && valid(opening.polygon))holes.push([...opening.polygon]);
    }
  }
  return unique(holes);
}
/** Ignore only unfinished sketch walls for ceiling input, exactly as the V36
 * roof source does. Never mutate the editable level's walls or saved spaces. */
function enclosedWallSubset(walls:readonly Wall[]):Wall[]{
  if(walls.length>800)return [];
  const good=walls.filter(w=>w&&w.start&&w.end&&w.height>0&&w.thickness>0&&
    [w.start.x,w.start.y,w.end.x,w.end.y,w.height,w.thickness].every(Number.isFinite));
  const rooms=detectPlanarRooms(good);
  if(!rooms.length)return [];
  const edges=rooms.flatMap(r=>r.points.map((a,i)=>[a,r.points[(i+1)%r.points.length]] as const));
  return good.filter(w=>[.25,.5,.75].every(t=>{
    const p=wallPoint(w,t);
    return edges.some(([a,b])=>{
      const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
      if(den<1e-10)return false;
      const q=((p.x-a.x)*dx+(p.y-a.y)*dy)/den;
      return q>=-.006&&q<=1.006&&Math.hypot(p.x-a.x-q*dx,p.y-a.y-q*dy)<.006;
    });
  }));
}
function ceilingInputPlan(plan:FloorPlan):FloorPlan{
  const active=plan.activeLevelId??plan.levels?.[0]?.id;
  const levels=plan.levels?.map(l=>({...l,walls:enclosedWallSubset(l.id===active?plan.walls:l.walls)}));
  const walls=levels?.find(l=>l.id===active)?.walls??enclosedWallSubset(plan.walls);
  return {...plan,walls,levels};
}
/** Returns a fail-closed continuous ceiling plan; callers fall back to the V32
 * room renderer rather than emitting corrupted polygon booleans on invalid data. */
export function compileCeilingEnvelopeV41(plan:FloorPlan):CeilingPlanV41{
  const issues:string[]=[],zones:CeilingZoneV41[]=[],fallbackLevelIds:string[]=[];
  const topology=compileBuildingTopologyV30A(ceilingInputPlan(plan));
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  if(!levels.length)return{ok:false,zones,issues:['NO_BUILDING_LEVELS'],levelCount:0,fallbackLevelIds};
  if(!topology.safeToCompileRoof)return{ok:false,zones,issues:['UNSAFE_LIVE_WALL_TOPOLOGY',
    ...topology.issues.filter(x=>x.severity==='error').map(x=>x.description)],levelCount:levels.length,fallbackLevelIds};
  for(const [index,level] of levels.entries()){
    const next=levels[index+1],topologyLevel=topology.levels.find(l=>l.id===level.id);
    const original=level.id===plan.activeLevelId?plan.spaces:level.spaces;
    const cutouts=next?compileLevelCutoutsV53(plan,next.id):undefined;
    const voids=voidPolygons(level,next,original,cutouts);
    const outers=topologyLevel?.boundaries.filter(r=>r.kind==='outer')??[];
    const courtyardHoles=topologyLevel?.boundaries.filter(r=>r.kind==='hole').map(r=>r.points)??[];
    if(!outers.length){issues.push(`EMPTY_LEVEL:${level.id}`);fallbackLevelIds.push(level.id);continue;}
    const y=Math.min(level.elevation+level.height-.085,
      next?next.elevation-.29:Infinity);
    if(!Number.isFinite(y)||y<level.elevation+1.8){issues.push(`UNSUPPORTED_CEILING_ELEVATION:${level.id}`);fallbackLevelIds.push(level.id);continue;}
    const zoneStart=zones.length;let unsafeLevel=false;
    for(const outer of outers){
      const holes:Point2D[][]=[];
      for(const candidate of [...courtyardHoles,...voids]){
        if(!candidate.some(p=>inside(p,outer.points)))continue;
        if(candidate.some(p=>!inside(p,outer.points)||onEdge(p,outer.points))||properIntersections(outer.points,candidate)){
          issues.push(`VOID_CROSSES_EXTERIOR:${level.id}`);unsafeLevel=true;continue;
        }
        if(holes.some(h=>properIntersections(h,candidate)||candidate.some(p=>inside(p,h))||h.some(p=>inside(p,candidate)))){
          issues.push(`OVERLAPPING_CEILING_VOIDS:${level.id}`);unsafeLevel=true;continue;
        }
        holes.push(candidate);
      }
      zones.push({id:`${level.id}:${outer.id}`,levelId:level.id,levelName:level.name,
        elevation:y,outer:outer.points,holes,
        areaM2:Math.abs(area(outer.points))-holes.reduce((s,h)=>s+Math.abs(area(h)),0),
        cutAreaM2:holes.reduce((s,h)=>s+Math.abs(area(h)),0)});
    }
    if(unsafeLevel){zones.splice(zoneStart);fallbackLevelIds.push(level.id);}
  }
  return{ok:zones.length>0,zones,issues,levelCount:levels.length,fallbackLevelIds};
}
