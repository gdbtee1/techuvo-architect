// TECHUVO_CONVEX_FLOOR_VOID_V24
// Exact polygon subtraction for a triangulated floor surface.
// PURE 2D GEOMETRY, NOT YET WIRED TO THE PRODUCTION SLAB/COLLIDER.
// Each hole must be a convex, simple polygon; L/U openings become unions of
// several convex polygons. More complex overlapping openings need full union.
export type PointV24={x:number;y:number};
export type TriangleV24=[PointV24,PointV24,PointV24];
const EPS=1e-8;
const cross=(a:PointV24,b:PointV24,p:PointV24)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const area=(poly:readonly PointV24[])=>poly.reduce((s,p,i)=>{const q=poly[(i+1)%poly.length];return s+p.x*q.y-q.x*p.y},0)/2;
const sqDist=(a:PointV24,b:PointV24)=>(a.x-b.x)**2+(a.y-b.y)**2;
function clean(poly:PointV24[]):PointV24[]{
 const result:PointV24[]=[];
 for(const p of poly)if(result.length===0||sqDist(result[result.length-1],p)>EPS**2)result.push(p);
 if(result.length>1&&sqDist(result[0],result[result.length-1])<EPS**2)result.pop();
 return result;
}
function clipHalfPlane(poly:readonly PointV24[],a:PointV24,b:PointV24,sign:number,keepInside:boolean):PointV24[]{
 const d=(p:PointV24)=>cross(a,b,p)*sign;
 const out:PointV24[]=[];
 for(let i=0;i<poly.length;i++){
  const p=poly[(i+poly.length-1)%poly.length],q=poly[i],dp=d(p),dq=d(q);
  const ip=keepInside?dp>=-EPS:dp<=EPS,iq=keepInside?dq>=-EPS:dq<=EPS;
  if(ip!==iq){const denom=dp-dq;const t=Math.abs(denom)>EPS?Math.max(0,Math.min(1,dp/denom)):0.5;
   out.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});}
  if(iq)out.push({...q});
 }
 return clean(out);
}
function triangulateFan(poly:readonly PointV24[]):TriangleV24[]{
 const out:TriangleV24[]=[];
 for(let i=1;i+1<poly.length;i++){
  const t:[PointV24,PointV24,PointV24]=[poly[0],poly[i],poly[i+1]];
  if(Math.abs(area(t))>EPS)out.push(t);
 }
 return out;
}
function subtractOne(tri:TriangleV24,hole:readonly PointV24[]):TriangleV24[]{
 if(hole.length<3||Math.abs(area(hole))<EPS)return [tri];
 const sign=Math.sign(area(hole));
 let remainder:PointV24[]=[...tri],outside:TriangleV24[]=[];
 for(let i=0;i<hole.length;i++){
  if(remainder.length<3)break;
  const a=hole[i],b=hole[(i+1)%hole.length];
  const slice=clipHalfPlane(remainder,a,b,sign,false);
  if(slice.length>=3)outside=[...outside,...triangulateFan(slice)];
  remainder=clipHalfPlane(remainder,a,b,sign,true);
 }
 return outside;
}
export function subtractConvexFloorVoidsV24(
 floorTriangles:readonly TriangleV24[],
 holes:readonly (readonly PointV24[])[]
):TriangleV24[]{
 let current:TriangleV24[]=[...floorTriangles];
 for(const hole of holes){
  if(hole.length<3||!hole.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))throw new Error('INVALID_STAIR_FLOOR_OPENING');
  let orientation=0;
  for(let i=0;i<hole.length;i++){
   const turn=cross(hole[i],hole[(i+1)%hole.length],hole[(i+2)%hole.length]);
   if(Math.abs(turn)<EPS)continue;
   const sign=Math.sign(turn);
   if(orientation&&sign!==orientation)throw new Error('NONCONVEX_FLOOR_OPENING_REQUIRES_DECOMPOSITION');
   orientation=sign;
  }
  if(!orientation)throw new Error('COLLAPSED_FLOOR_OPENING');
  current=current.flatMap(tri=>subtractOne(tri,hole));
 }
 return current;
}
export function floorTrianglesAreaV24(triangles:readonly TriangleV24[]):number {
 return triangles.reduce((s,t)=>s+Math.abs(area(t)),0);
}
