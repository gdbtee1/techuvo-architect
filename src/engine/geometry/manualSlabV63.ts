import type { Point2D } from "../../types/architecture";

export type SlabValidation = { valid: true; area: number } | { valid: false; reason: string };

export function slabArea(points: readonly Point2D[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a=points[i], b=points[(i+1)%points.length];
    twice+=a.x*b.y-b.x*a.y;
  }
  return Math.abs(twice)/2;
}
const cross=(a:Point2D,b:Point2D,c:Point2D)=>
  (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function properIntersection(a:Point2D,b:Point2D,c:Point2D,d:Point2D){
  const ab=cross(a,b,c)*cross(a,b,d), cd=cross(c,d,a)*cross(c,d,b);
  // Collinear / overlapping edges also invalid; handled explicitly below.
  if (ab < -1e-9 && cd < -1e-9) return true;
  const on=(p:Point2D,q:Point2D,r:Point2D)=>
    Math.abs(cross(p,q,r))<1e-8 && r.x>=Math.min(p.x,q.x)-1e-8 &&
    r.x<=Math.max(p.x,q.x)+1e-8 && r.y>=Math.min(p.y,q.y)-1e-8 &&
    r.y<=Math.max(p.y,q.y)+1e-8;
  return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
export function validateManualSlabV63(points: readonly Point2D[]):SlabValidation {
  if (points.length<3 || points.length>128) return {valid:false,reason:"Draw at least three and no more than 128 corners."};
  if (points.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.y))) return {valid:false,reason:"Floor coordinates must be finite."};
  for(let i=0;i<points.length;i++){
    if(Math.hypot(points[i].x-points[(i+1)%points.length].x,points[i].y-points[(i+1)%points.length].y)<0.10)
      return {valid:false,reason:"Each floor edge must be at least 0.10 m long."};
    for(let j=i+1;j<points.length;j++){
      if(j===i+1 || (i===0 && j===points.length-1))continue;
      if(properIntersection(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))
        return {valid:false,reason:"Floor boundary crosses or overlaps itself."};
    }
  }
  const area=slabArea(points);
  return area>=0.20?{valid:true,area}:{valid:false,reason:"Floor area must be at least 0.20 m²."};
}
