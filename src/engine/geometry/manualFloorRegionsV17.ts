// TECHUVO_LIVE_FLOOR_TOPOLOGY_V17
// Wall geometry is authoritative. Manual floor shapes are derived from current closed faces.
// Preserve AI/imported template spaces; never guess or overwrite their semantics.
import type { ArchitecturalSpace, FloorPlan, Point2D } from "../../types/architecture";
import { detectPlanarRooms } from "./planarRooms";

type Region = { id: string; points: Point2D[]; area: number };
const EPS = 1e-8;
const managed = (s: ArchitecturalSpace) => s.source === "manual" && s.id.startsWith("room-floor-");

function polygonArea(poly: readonly Point2D[]): number {
  return Math.abs(poly.reduce((sum, p, i) => {
    const q = poly[(i + 1) % poly.length];
    return sum + p.x * q.y - q.x * p.y;
  }, 0)) / 2;
}
function pointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    if ((a.y > pt.y) !== (b.y > pt.y) &&
        pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function bounds(poly: readonly Point2D[]) {
  return {minX:Math.min(...poly.map(p=>p.x)), maxX:Math.max(...poly.map(p=>p.x)),
    minY:Math.min(...poly.map(p=>p.y)), maxY:Math.max(...poly.map(p=>p.y))};
}
// Deterministic sample approximation solely for carrying visual/material metadata.
// It never determines the actual geometric floor boundary.
function overlapScore(a: readonly Point2D[], b: readonly Point2D[]): number {
  if (a.length < 3 || b.length < 3) return 0;
  const A=bounds(a), B=bounds(b);
  const minX=Math.max(A.minX,B.minX), maxX=Math.min(A.maxX,B.maxX);
  const minY=Math.max(A.minY,B.minY), maxY=Math.min(A.maxY,B.maxY);
  if (maxX-minX<EPS || maxY-minY<EPS) return 0;
  let hit=0;
  const N=25;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    const p={x:minX+(x+0.5)*(maxX-minX)/N, y:minY+(y+0.5)*(maxY-minY)/N};
    if(pointInPolygon(p,a)&&pointInPolygon(p,b)) hit++;
  }
  return (hit/(N*N))*(maxX-minX)*(maxY-minY);
}
function idForRegion(r: Region, index: number): string {
  const signature=r.points.map(p=>`${Math.round(p.x*1000)},${Math.round(p.y*1000)}`).join(";");
  let hash=2166136261;
  for (let i=0;i<signature.length;i++) {hash^=signature.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return `room-floor-auto-${index}-${(hash>>>0).toString(36)}`;
}

export function reconcileManualFloorRegions(plan: FloorPlan): FloorPlan {
  const spaces=plan.spaces??[];
  const originals=spaces.filter(managed);
  if (!originals.length) return plan;
  const rooms: Region[]=detectPlanarRooms(plan.walls).filter(r=>r.area>0.04 && r.points.length>=3);
  const preserved=spaces.filter(s=>!managed(s));
  const used=new Set<string>();
  const rebuilt: ArchitecturalSpace[]=[];
  rooms.forEach((room,index)=>{
    // Retain finishes, naming and IDs from the largest overlapping source region.
    const ranked=originals.map(old=>({old,score:overlapScore(old.boundary,room.points)}))
      .filter(x=>x.score>0.001).sort((a,b)=>b.score-a.score);
    const winner=ranked[0]?.old;
    if(!winner) return; // unpainted region stays unpainted; user can select to apply flooring
    const id=!used.has(winner.id)?winner.id:idForRegion(room,index);
    used.add(id);
    rebuilt.push({...winner,id,boundary:room.points.map(p=>({...p}))});
  });
  const next=[...preserved,...rebuilt];
  const before=spaces.filter(managed).reduce((s,p)=>s+polygonArea(p.boundary),0);
  const after=rebuilt.reduce((s,p)=>s+polygonArea(p.boundary),0);
  // Unchanged topology/materials: retain the same plan to avoid unnecessary history churn.
  if (originals.length===rebuilt.length && Math.abs(before-after)<EPS &&
      originals.every((old)=>rebuilt.some(next=>next.id===old.id &&
        next.boundary.length===old.boundary.length && next.boundary.every((p,i)=>
        Math.abs(p.x-old.boundary[i].x)<EPS && Math.abs(p.y-old.boundary[i].y)<EPS)))) return plan;
  return {...plan,spaces:next};
}
