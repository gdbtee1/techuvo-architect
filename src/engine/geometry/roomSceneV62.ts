// V62 — Derived room records for Scene Collection, with persistent names stored
// in existing ArchitecturalSpace objects. The actual room geometry is always
// rebuilt from walls; never use room-N as a durable identity.
import type { ArchitecturalSpace, BuildingLevel, FloorPlan, Point2D, Wall } from "../../types/architecture";
import { synchronizeActiveLevel } from "../../utils/buildingLevels";
import { detectPlanarRooms, type PlanarRoom } from "./planarRooms";

export type SceneRoomV62 = PlanarRoom & {name: string; spaceId: string | null};
const EPS = 0.005;

function inside(p: Point2D, polygon: readonly Point2D[]): boolean {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}
function bounds(poly: readonly Point2D[]) {
  return {minX:Math.min(...poly.map(p=>p.x)),maxX:Math.max(...poly.map(p=>p.x)),minY:Math.min(...poly.map(p=>p.y)),maxY:Math.max(...poly.map(p=>p.y))};
}
function overlap(a: readonly Point2D[], b: readonly Point2D[]): number {
  if(a.length<3 || b.length<3) return 0;
  const A=bounds(a),B=bounds(b);
  const minX=Math.max(A.minX,B.minX), maxX=Math.min(A.maxX,B.maxX);
  const minY=Math.max(A.minY,B.minY), maxY=Math.min(A.maxY,B.maxY);
  if(maxX-minX<=EPS || maxY-minY<=EPS) return 0;
  let count=0;
  const N=17;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    const p={x:minX+(x+0.5)*(maxX-minX)/N, y:minY+(y+0.5)*(maxY-minY)/N};
    if(inside(p,a) && inside(p,b)) count++;
  }
  return count/(N*N)*(maxX-minX)*(maxY-minY);
}

function roomSpaceMatch(room: PlanarRoom, spaces: readonly ArchitecturalSpace[]): ArchitecturalSpace | null {
  let winner: ArchitecturalSpace | null = null;
  let score = 0;
  for(const space of spaces) {
    if(space.kind !== "interior" || space.boundary.length < 3) continue;
    const candidate = overlap(room.points, space.boundary);
    if(candidate > Math.max(0.005, room.area * 0.05) && candidate > score) {
      winner = space;
      score = candidate;
    }
  }
  return winner;
}

export function sceneRoomsV62(level: Pick<BuildingLevel,"walls"|"spaces">): SceneRoomV62[] {
  return detectPlanarRooms(level.walls).filter(room=>room.area>0.04 && room.points.length>=3)
    .map((room,index)=>{
      const space=roomSpaceMatch(room,level.spaces??[]);
      return {...room,name:space?.name && space.name!=="Room floor" ? space.name : `Room ${index+1}`,spaceId:space?.id??null};
    });
}

// Used by the outliner rename action. Reuses the same saved spaces that V59's
// floor-plan labels already read, and synchronizes the active floor snapshot.
export function renameSceneRoomV62(plan:FloorPlan, levelId:string, room:PlanarRoom, input:string): FloorPlan {
  const name=input.trim().replace(/\s+/g," ");
  if(!name || name.length>64 || room.points.length<3 || room.area<=0.04) return plan;
  const current=synchronizeActiveLevel(plan);
  const level=current.levels?.find(l=>l.id===levelId);
  if(!level) return plan;
  const active=levelId===current.activeLevelId;
  const spaces=active?(current.spaces??[]):(level.spaces??[]);
  const prior=roomSpaceMatch(room,spaces);
  if(prior?.name===name) return plan;
  let nextSpaces:ArchitecturalSpace[];
  if(prior) {
    nextSpaces=spaces.map(space=>space.id===prior.id?{...space,name}:space);
  } else {
    const prefix=`room-floor-${room.id}`;
    let id=prefix;
    let i=2;
    while(spaces.some(space=>space.id===id)) id=`${prefix}-${i++}`;
    nextSpaces=[...spaces,{
      id,name,kind:"interior",source:"manual",
      boundary:room.points.map(p=>({...p})),
      floor:{materialId:"oak-natural",rotation:0,scale:1},
      elevation:level.elevation,visible:true,
    }];
  }
  const next={...current, updatedAt:new Date().toISOString()};
  if(active) return synchronizeActiveLevel({...next,spaces:nextSpaces});
  return {...next,levels:current.levels!.map(l=>l.id===levelId?{...l,spaces:nextSpaces}:l)};
}

export type OpenWallTipV62={wallId:string;endpoint:"start"|"end";point:Point2D};
export type NearGapV62={from:OpenWallTipV62;to:OpenWallTipV62;distance:number};
const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
function onSegment(p:Point2D, wall:Wall):boolean {
  const dx=wall.end.x-wall.start.x,dy=wall.end.y-wall.start.y;
  const len2=dx*dx+dy*dy;
  if(len2<1e-8) return false;
  const t=((p.x-wall.start.x)*dx+(p.y-wall.start.y)*dy)/len2;
  if(t < -0.001 || t > 1.001) return false;
  return distance(p,{x:wall.start.x+t*dx,y:wall.start.y+t*dy})<EPS;
}
export function openWallTipsV62(walls: readonly Wall[]):OpenWallTipV62[] {
  const result:OpenWallTipV62[]=[];
  for(const wall of walls) for(const endpoint of ["start","end"] as const){
    const point=wall[endpoint];
    if(!Number.isFinite(point.x)||!Number.isFinite(point.y)) continue;
    const joined=walls.some(other=>other.id!==wall.id && onSegment(point,other));
    if(!joined)result.push({wallId:wall.id,endpoint,point});
  }
  return result;
}
export function nearbyWallGapsV62(walls: readonly Wall[], maxGap=0.75):NearGapV62[] {
  const ends=openWallTipsV62(walls), possible:NearGapV62[]=[];
  for(let i=0;i<ends.length;i++) for(let j=i+1;j<ends.length;j++){
    if(ends[i].wallId===ends[j].wallId) continue;
    const d=distance(ends[i].point,ends[j].point);
    if(d>EPS && d<=maxGap) possible.push({from:ends[i],to:ends[j],distance:d});
  }
  // Offer nearest pairs without suggesting the same endpoint twice.
  possible.sort((a,b)=>a.distance-b.distance);
  const used=new Set<string>();
  return possible.filter(pair=>{
    const a=pair.from.wallId+":"+pair.from.endpoint,b=pair.to.wallId+":"+pair.to.endpoint;
    if(used.has(a)||used.has(b))return false;
    used.add(a);used.add(b);return true;
  });
}
