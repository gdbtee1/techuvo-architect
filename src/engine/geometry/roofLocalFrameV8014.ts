// TECHUVO V80.14 — exact building-local frame for globally rotated orthogonal masses.
// Deliberately fails closed for genuine diagonal/mixed-angle structures.
// This compiler creates roof-only geometry input; saved room boundaries and walls
// are never modified, and no roof surface is synthesized for unsupported inputs.
import type { FloorPlan, Point2D } from '../../types/architecture';

export type RoofLocalFrameV8014 = {
  readonly origin: Point2D;
  readonly cos: number;
  readonly sin: number;
  readonly degrees: number;
  readonly maxSnapMeters: number;
};
export type PreparedRoofLocalFrameV8014 = {plan: FloorPlan; frame: RoofLocalFrameV8014};
const PI2 = Math.PI/2;
const SNAP_LIMIT = 0.00075; // 0.75 mm, below the topology editor's 1 mm join tolerance
const EDGE_LIMIT = 0.001;   // 1 mm maximum off-axis drift on an entire wall
const XY_LIMIT = 10000;
const quant = (n:number) => Math.round(n*100000)/100000;
const area = (ps:readonly Point2D[]) => ps.reduce((sum,p,i) => {
  const q=ps[(i+1)%ps.length]; return sum+(p.x*q.y-q.x*p.y);
},0)/2;
const roofable = (s:{kind:string;visible:boolean;name:string;boundary:readonly Point2D[]}) =>
  !!s && Array.isArray(s.boundary) && s.boundary.length>=3&&((s.visible&&(s.kind==='interior'||s.kind==='garage'))||
    (s.kind==='void'&&/stairwell/i.test(s.name)));

// Global canonicalization prevents tiny numeric seams at matching room edges.
// The room coordinates may only move within the strictly bounded snap distance.
function coordinateCanonicalizer(values:number[]) {
  const sorted=[...new Set(values.map(quant))].sort((a,b)=>a-b);
  const map=new Map<number,number>();
  let group:number[]=[];
  const commit=()=>{
    if(!group.length)return;
    const canonical=quant(group.reduce((a,b)=>a+b,0)/group.length);
    for(const v of group)map.set(v,canonical);
  };
  for(const v of sorted){
    if(group.length&&v-group[0]>.0002){commit();group=[];}
    group.push(v);
  }
  commit();
  return (v:number)=>map.get(quant(v))??quant(v);
}
function orthogonalize(points:readonly Point2D[]):Point2D[]|null {
  const n=points.length;
  if(n<3||n>256||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
  const parentX=Array.from({length:n},(_,i)=>i),parentY=[...parentX];
  const root=(parent:number[],i:number):number=>{
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  };
  const unite=(parent:number[],a:number,b:number)=>{parent[root(parent,a)]=root(parent,b);};
  for(let i=0;i<n;i++){
    const j=(i+1)%n,dx=points[j].x-points[i].x,dy=points[j].y-points[i].y;
    if(Math.hypot(dx,dy)<.002)return null;
    if(Math.min(Math.abs(dx),Math.abs(dy))>EDGE_LIMIT)return null;
    if(Math.abs(dx)<Math.abs(dy))unite(parentX,i,j);
    else unite(parentY,i,j);
  }
  const xSum=new Map<number,{sum:number;count:number}>(),ySum=new Map<number,{sum:number;count:number}>();
  for(let i=0;i<n;i++){
    const ix=root(parentX,i),iy=root(parentY,i);
    const xs=xSum.get(ix)??{sum:0,count:0},ys=ySum.get(iy)??{sum:0,count:0};
    xs.sum+=points[i].x;xs.count++;ys.sum+=points[i].y;ys.count++;
    xSum.set(ix,xs);ySum.set(iy,ys);
  }
  return points.map((p,i)=>({
    x:quant((xSum.get(root(parentX,i))?.sum??p.x)/(xSum.get(root(parentX,i))?.count??1)),
    y:quant((ySum.get(root(parentY,i))?.sum??p.y)/(ySum.get(root(parentY,i))?.count??1)),
  }));
}
/**
 * Only a COMMON rotation of fully orthogonal geometry is supported here.
 * Mixed-angle roof wings and true diagonals must use a validated joined-roof
 * solver; this function must not approximate them with square grid cells.
 */
export function prepareRoofLocalFrameV8014(plan:FloorPlan):PreparedRoofLocalFrameV8014|null {
  const levels=plan.levels??[];
  const allSpaces=levels.flatMap(l=>l.spaces??[]);
  const polys=allSpaces.filter(roofable).map(s=>s.boundary);
  if(!polys.length||polys.length>250||polys.some(poly=>poly.length>256||
    poly.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>XY_LIMIT||Math.abs(p.y)>XY_LIMIT)))return null;
  const edges=polys.flatMap(poly=>poly.map((p,i)=>{
    const q=poly[(i+1)%poly.length];
    const dx=q.x-p.x,dy=q.y-p.y;
    return {length:Math.hypot(dx,dy),theta:Math.atan2(dy,dx)};
  })).filter(e=>e.length>.02).sort((a,b)=>b.length-a.length);
  if(!edges.length)return null;
  // The longest physical edge establishes a deterministic orientation.
  const dominant=edges[0].theta;
  const theta=dominant-Math.round(dominant/PI2)*PI2;
  // If native V19 already accepted the plan, this function is never called.
  // A near-zero frame can still safely normalize sub-millimeter import drift.
  const c=Math.cos(theta),s=Math.sin(theta),origin={...polys[0][0]};
  const toLocal=(p:Point2D):Point2D=>{
    const x=p.x-origin.x,y=p.y-origin.y;
    return{x:x*c+y*s,y:-x*s+y*c};
  };
  const toWorld=(p:Point2D):Point2D=>({
    x:origin.x+p.x*c-p.y*s,y:origin.y+p.x*s+p.y*c,
  });
  const localPolys=polys.map(poly=>orthogonalize(poly.map(toLocal)));
  if(localPolys.some(poly=>poly===null))return null;
  const xs=(localPolys as Point2D[][]).flatMap(poly=>poly.map(p=>p.x));
  const ys=(localPolys as Point2D[][]).flatMap(poly=>poly.map(p=>p.y));
  const snapX=coordinateCanonicalizer(xs),snapY=coordinateCanonicalizer(ys);
  let maxSnapMeters=0,polyIndex=0;
  const normalized=(localPolys as Point2D[][]).map((poly,i)=>poly.map((p,j)=>{
    const point={x:snapX(p.x),y:snapY(p.y)};
    const world=toWorld(point),raw=polys[i][j];
    maxSnapMeters=Math.max(maxSnapMeters,Math.hypot(world.x-raw.x,world.y-raw.y));
    return point;
  }));
  if(maxSnapMeters>SNAP_LIMIT)return null;
  for(let i=0;i<polys.length;i++){
    const oldArea=Math.abs(area(polys[i])),newArea=Math.abs(area(normalized[i]));
    if(oldArea<.001||newArea<.001||Math.abs(newArea-oldArea)>Math.max(.005,oldArea*.0005))return null;
  }
  const copyLevels=levels.map(l=>({...l,spaces:(l.spaces??[]).map(space=>{
    if(!roofable(space))return space;
    const boundary=normalized[polyIndex++];
    return {...space,boundary};
  })}));
  if(polyIndex!==normalized.length)return null;
  return {plan:{...plan,levels:copyLevels},frame:{origin,cos:c,sin:s,degrees:theta*180/Math.PI,
    maxSnapMeters}};
}
/** Transform generated mesh positions and UVs back to customer world coordinates. */
export function restoreRoofLocalFrameV8014(positions:number[],uvs:number[],frame:RoofLocalFrameV8014):void {
  for(let i=0,k=0;i+2<positions.length;i+=3,k+=2){
    const x=positions[i],z=positions[i+2];
    const worldX=frame.origin.x+x*frame.cos-z*frame.sin;
    const worldZ=frame.origin.y+x*frame.sin+z*frame.cos;
    positions[i]=worldX;positions[i+2]=worldZ;
    uvs[k]=worldX;uvs[k+1]=worldZ;
  }
}
