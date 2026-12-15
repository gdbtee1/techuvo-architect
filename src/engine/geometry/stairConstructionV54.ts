/** Techuvo V54: one per-stair construction contract for every building type.
 * This is geometry, not a template special case. Source and destination levels
 * are explicit; visuals, saved openings and physics consume identical polygons.
 */
import type {ArchitecturalStaircase,BuildingLevel,Wall} from '../../types/architecture';
import {isFloorVoidV73B} from "./levelCutoutParityV53";
import type {FloorOpeningV24} from './linkedStairVoidsV24';
import {compileStairAssemblyV47,type P47,type SideV47,type StairAssemblyV47} from './stairAssemblyV47';
import {compileStairEnclosureV50,type StairEnclosurePanelV50} from './stairConformingEnclosureV50';
import {subtractConvexFloorVoidsV24,type TriangleV24} from './convexFloorVoidV24';
import {fullStoryStairWallsV55} from './stairWallsV55';

const EPS=1e-7;
const dist=(a:P47,b:P47)=>Math.hypot(a.x-b.x,a.y-b.y);
export const DEFAULT_STAIR_SIDES_V54={left:'full-wall',right:'full-wall'} as const;
export type StairConstructionV54={
  assembly:StairAssemblyV47;
  openings:FloorOpeningV24[];
  wallPanels:StairEnclosurePanelV50[];
  landingInfill:TriangleV24[];
  issues:string[];
  sourceLevelId:string;
  destinationLevelId:string;
};

/** Roof/floor slabs are not the same as finished headroom. No floor may
 * remain above a tread if its underside would be below the headroom target.
 * The stairwell is NOT automatically the entire stair bounding rectangle. */
export function stairCutStartV54(rise:number,headroom=2.05,slabThickness=0.24):number{
  if(![rise,headroom,slabThickness].every(Number.isFinite)||rise<=0||headroom<=0||slabThickness<=0)throw new Error('INVALID_STAIR_HEADROOM');
  return Math.max(0,rise-slabThickness-headroom);
}
export function stairTreadOpeningV55(step:StairAssemblyV47['steps'][number],clearance=0.115):P47[]{
  const w=step.width/2+clearance;
  // Overlap consecutive tread rectangles to avoid hairline islands of floor.
  const d=step.depth/2+Math.min(.08,clearance);
  const c=Math.cos(step.heading),s=Math.sin(step.heading);
  return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>({
    x:step.center.x+x*c+z*s,
    y:step.center.y-x*s+z*c,
  }));
}
/** All linked styles produce a finite union of convex floor-cut polygons.
 * The caller uses the SAME result for finish, slab, ceiling and collider. */
export function stairOpeningPolygonsV54(assembly:StairAssemblyV47,rise:number,headroom=2.05,slabThickness=.24):P47[][]{
  const start=stairCutStartV54(rise,headroom,slabThickness);
  const riser=rise/Math.max(1,assembly.risers);
  return assembly.steps
    // A complete tread must have headroom, including its leading edge.
    .filter(step=>step.top+riser+EPS>=start)
    .map(step=>stairTreadOpeningV55(step));
}
function bounds(poly:readonly P47[]){return{
  minX:Math.min(...poly.map(p=>p.x)),maxX:Math.max(...poly.map(p=>p.x)),
  minZ:Math.min(...poly.map(p=>p.y)),maxZ:Math.max(...poly.map(p=>p.y)),
};}
function projection(p:P47,a:P47,b:P47){
 const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
 return len2>EPS?((p.x-a.x)*dx+(p.y-a.y)*dy)/len2:0;
}
function distanceToSegment(p:P47,a:P47,b:P47){const t=Math.max(0,Math.min(1,projection(p,a,b)));return dist(p,{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
function coincidesWithWall(edge:SideV47,walls:readonly Wall[]):boolean{
 const len=dist(edge.a,edge.b);if(len<EPS)return false;
 return walls.some(w=>{
  const wlen=dist(w.start,w.end);if(wlen<EPS)return false;
  const dot=((edge.b.x-edge.a.x)*(w.end.x-w.start.x)+(edge.b.y-edge.a.y)*(w.end.y-w.start.y))/(len*wlen);
  if(Math.abs(dot)<.975)return false;
  const overlap=Math.min(1,Math.max(projection(w.start,edge.a,edge.b),projection(w.end,edge.a,edge.b)))-
   Math.max(0,Math.min(projection(w.start,edge.a,edge.b),projection(w.end,edge.a,edge.b)));
  const gap=Math.min(distanceToSegment(edge.a,w.start,w.end),distanceToSegment(edge.b,w.start,w.end),
                     distanceToSegment(w.start,edge.a,edge.b),distanceToSegment(w.end,edge.a,edge.b));
  return overlap>.75&&gap<Math.max(.14,w.thickness/2+.07);
 });
}
function intersects(a:P47,b:P47,c:P47,d:P47):number|null{
 const x=b.x-a.x,y=b.y-a.y,u=d.x-c.x,v=d.y-c.y;
 const den=x*v-y*u;
 if(Math.abs(den)<EPS)return null;
 const z=c.x-a.x,q=c.y-a.y;
 const t=(z*v-q*u)/den,s=(z*y-q*x)/den;
 return t>=0&&t<=1&&s>=0&&s<=1?t:null;
}
function arrivalReturn(edge:SideV47,walls:readonly Wall[],rise:number,upperHeight:number):StairEnclosurePanelV50|null{
 const segmentLength=dist(edge.a,edge.b);if(segmentLength<EPS||coincidesWithWall(edge,walls))return null;
 // Own the real landing, never the adjacent corridor. If a partition starts
 // within the landing, meet it rather than passing through its door/room.
 let stop=1;
 for(const wall of walls){
  const t=intersects(edge.a,edge.b,wall.start,wall.end);
  if(t!==null)stop=Math.min(stop,t);
 }
 if(stop<=.035)return null;
 const end={x:edge.a.x+(edge.b.x-edge.a.x)*stop,y:edge.a.y+(edge.b.y-edge.a.y)*stop};
 const shortened={...edge,b:end,topB:rise};
 const top=rise+upperHeight-.04;
 return {edge:shortened,style:'full-wall',bottomA:rise,bottomB:rise,
    topA:top,topB:top,zone:'arrival-throat'};
}

const signedArea=(poly:readonly P47[])=>poly.reduce((v,p,i)=>{const q=poly[(i+1)%poly.length];return v+p.x*q.y-q.x*p.y;},0)/2;
const turn=(a:P47,b:P47,c:P47)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function triangleContains(p:P47,a:P47,b:P47,c:P47):boolean{
 const v0=turn(a,b,p),v1=turn(b,c,p),v2=turn(c,a,p);
 return (v0>=-EPS&&v1>=-EPS&&v2>=-EPS)||(v0<=EPS&&v1<=EPS&&v2<=EPS);
}
/** Dependency-free ear clipping for the actual customer-authored floor polygons.
 * Returns null instead of manufacturing support for malformed topology. */
export function triangulateFloorRegionV54(points:readonly P47[]):TriangleV24[]|null{
 const cleaned:P47[]=[];
 for(const p of points){if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
  if(!cleaned.length||dist(p,cleaned[cleaned.length-1])>1e-6)cleaned.push({...p});
 }
 if(cleaned.length>2&&dist(cleaned[0],cleaned[cleaned.length-1])<1e-6)cleaned.pop();
 // CAD walls commonly create collinear junction vertices. They are valid
 // boundaries, not a reason to fail ear clipping or erase a landing.
 for(let scan=0;scan<cleaned.length*2&&cleaned.length>3;scan++){
  let removed=false;
  for(let i=0;i<cleaned.length;i++){
   const before=cleaned[(i+cleaned.length-1)%cleaned.length],p=cleaned[i],after=cleaned[(i+1)%cleaned.length];
   if(Math.abs(turn(before,p,after))>1e-8)continue;
   const dot=(p.x-before.x)*(after.x-p.x)+(p.y-before.y)*(after.y-p.y);
   if(dot< -1e-8)continue;
   cleaned.splice(i,1);removed=true;break;
  }
  if(!removed)break;
 }
 if(cleaned.length<3)return null;
 const orientation=Math.sign(signedArea(cleaned));if(!orientation)return null;
 const indices=cleaned.map((_,i)=>i),triangles:TriangleV24[]=[];
 for(let attempts=0;indices.length>3&&attempts<cleaned.length*cleaned.length;attempts++){
  let found=false;
  for(let i=0;i<indices.length;i++){
   const i0=indices[(i+indices.length-1)%indices.length],i1=indices[i],i2=indices[(i+1)%indices.length];
   const a=cleaned[i0],b=cleaned[i1],c=cleaned[i2];
   if(turn(a,b,c)*orientation<=1e-8)continue;
   if(indices.some(k=>k!==i0&&k!==i1&&k!==i2&&triangleContains(cleaned[k],a,b,c)))continue;
   triangles.push([a,b,c]);indices.splice(i,1);found=true;break;
  }
  if(!found)return null;
 }
 if(indices.length!==3)return null;
 triangles.push([cleaned[indices[0]],cleaned[indices[1]],cleaned[indices[2]]]);
 return triangles;
}
function pointInside(point:P47,poly:readonly P47[]):boolean{
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if(distanceToSegment(point,a,b)<1e-5)return true;
  if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }return inside;
}
export type StairLandingSupportV54={infill:TriangleV24[];issues:string[]};
/** The stair stops at a real upstairs floor. Only the MISSING part of the
 * landing is filled; existing floor triangles are never doubled. */
export function stairLandingSupportV54(
 assembly:Pick<StairAssemblyV47,'landings'>,destination:BuildingLevel,
 stairOpenings:readonly P47[][]=[]
):StairLandingSupportV54{
 const issues:string[]=[],infill:TriangleV24[]=[];
 const voidRegions=(destination.spaces??[]).filter(s=>s.visible!==false&&
  isFloorVoidV73B(s)&&s.boundary?.length>=3);
 const spaces=(destination.spaces??[]).filter(s=>s.visible!==false&&s.kind!=='void'&&
  !voidRegions.includes(s)&&s.boundary?.length>=3);
 const floorTriangles:TriangleV24[]=[];
 for(const space of spaces){const region=triangulateFloorRegionV54(space.boundary);
  if(!region){issues.push('INVALID_UPPER_FLOOR_REGION');continue;}floorTriangles.push(...region);
 }
 for(const landing of assembly.landings){
  const outline=landing.outline;
  if(outline.length!==4||!outline.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))){issues.push('INVALID_STAIR_LANDING');continue;}
  // The far edge must actually connect to an upper-level floor. Building an
  // isolated floating landing would hide an architectural error, not fix it.
  const farA=outline[1],farB=outline[2];
  if(![.15,.5,.85].every(t=>spaces.some(s=>pointInside({x:farA.x+(farB.x-farA.x)*t,y:farA.y+(farB.y-farA.y)*t},s.boundary)))){
   issues.push('UPPER_LANDING_HAS_NO_CONNECTED_FLOOR');continue;
  }
  let triangles:TriangleV24[]=[[outline[0],outline[1],outline[2]],[outline[0],outline[2],outline[3]]];
  try{
   // Use convex *triangles* from every room, supporting concave and split
   // floor plans, courtyards, arbitrary property wings and multiple levels.
   triangles=subtractConvexFloorVoidsV24(triangles,floorTriangles);
   // An explicit stair or manual floor void cannot be filled back in.
   const forbidden=[...stairOpenings,...(destination.floorOpenings??[])
     .filter(h=>h.source==='manual'||h.source==='imported').map(h=>h.polygon),
     ...voidRegions.flatMap(s=>triangulateFloorRegionV54(s.boundary)??[]),
     // Two branches of the same grand staircase may share a landing. They
     // must never emit overlapping duplicated infill triangles.
     ...infill];
   triangles=subtractConvexFloorVoidsV24(triangles,forbidden);
   infill.push(...triangles);
  }catch{issues.push('LANDING_INFILL_BOOLEAN_FAILED');}
 }
 return{infill,issues:[...new Set(issues)]};
}

export function compileStairConstructionV54(
 stair:ArchitecturalStaircase,source:BuildingLevel,destination:BuildingLevel,
 options:{headroom?:number;slabThickness?:number}={}
):StairConstructionV54{
 const issues:string[]=[];
 const rise=destination.elevation-source.elevation;
 const stairAtHeight={...stair,totalRise:rise};
 const assembly=compileStairAssemblyV47(stairAtHeight,rise);
 // Invalid level connections are rejected as data, never thrown from a wall
 // compiler. A reversed/zero-height/missing destination must not emit floor
 // voids, enclosure geometry, or a phantom landing.
 if(!Number.isFinite(rise)||rise<=0||source.id===destination.id){
  return {assembly,openings:[],wallPanels:[],landingInfill:[],
   issues:[...new Set(['INVALID_LEVEL_CONNECTION',...assembly.issues])],
   sourceLevelId:source.id,destinationLevelId:destination.id};
 }
 issues.push(...assembly.issues);
 const openings:FloorOpeningV24[]=[];
 if(!issues.length){
  try{
   const polys=stairOpeningPolygonsV54(assembly,rise,options.headroom,options.slabThickness);
   if(polys.length>50)issues.push('STAIR_OPENING_COMPLEXITY_LIMIT');
   else for(let i=0;i<polys.length;i++){
    const polygon=polys[i];openings.push({
     id:`stair-void-v47:${stair.id}:${i}`,staircaseId:stair.id,
     sourceLevelId:source.id,destinationLevelId:destination.id,
     kind:'stairwell',source:'linked-stair-v47',polygon,bounds:bounds(polygon),
     rotation:stair.rotation,clearance:.115,
    });
   }
  }catch{issues.push('INVALID_STAIR_HEADROOM');}
 }
 const sides={left:stair.enclosureV47?.left??DEFAULT_STAIR_SIDES_V54.left,
  right:stair.enclosureV47?.right??DEFAULT_STAIR_SIDES_V54.right};
 const original=compileStairEnclosureV50(assembly,sides,{
  rise,lowerStoreyHeight:source.height,upperStoreyHeight:destination.height,
 });
 issues.push(...original.issues);
 const landingReview=stairLandingSupportV54(assembly,destination,openings.map(o=>o.polygon));
 issues.push(...landingReview.issues);
 let wallPanels:StairEnclosurePanelV50[]=[];
 if(!issues.length){
  try{
   wallPanels=fullStoryStairWallsV55(
    original.panels.filter(p=>p.zone==='flight'&&!coincidesWithWall(p.edge,source.walls)),rise
   );
  }catch{
   issues.push('INVALID_STAIR_FULL_WALL_PROFILE');
  }
 }
 for(const edge of assembly.sideEdges){
  if(issues.length||edge.zone!=='landing'||sides[edge.side]!=='full-wall')continue;
  const panel=arrivalReturn(edge,destination.walls,rise,destination.height);
  if(panel)wallPanels.push(panel);
 }
 // Never publish partial structural geometry when an assembly is invalid.
 return {assembly,openings:issues.length?[]:openings,wallPanels:issues.length?[]:wallPanels,
  issues:[...new Set(issues)],landingInfill:issues.length?[]:landingReview.infill,
  sourceLevelId:source.id,destinationLevelId:destination.id};
}
