/** V73Q7 conservative wall-carve contract. Data is wall-local in meters.
 * No edge touching, exterior top-profile cuts, curved walls or structural claims.
 * Validated cuts pass to the SAME extruded visual/collision wall mesh.
 */
import type {Opening,Point2D,Wall,WallSculptCutV73Q7} from '../../types/architecture';

export type WallSculptReviewV73Q7 = {valid:boolean;reason:string};
const finite = (v:number) => Number.isFinite(v);
const snap = (value:number) => Number((Math.round(value*20)/20).toFixed(2));
export function snapWallPointV73Q7(point:Point2D):Point2D{
  return {x:snap(point.x),y:snap(point.y)};
}
export function wallLengthV73Q7(wall:Wall):number {
  return Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
}
export function makeWallRectangleV73Q7(a:Point2D,b:Point2D):Point2D[]{
  const left=snap(Math.min(a.x,b.x)),right=snap(Math.max(a.x,b.x));
  const low=snap(Math.min(a.y,b.y)),high=snap(Math.max(a.y,b.y));
  return [{x:left,y:low},{x:right,y:low},{x:right,y:high},{x:left,y:high}];
}
export function makeWallArchV73Q7(a:Point2D,b:Point2D):Point2D[]{
  const rect=makeWallRectangleV73Q7(a,b);
  const left=rect[0].x,right=rect[1].x,base=rect[0].y,top=rect[2].y;
  const width=right-left,height=top-base;
  const rise=Math.min(width/2,height*0.40);
  const spring=top-rise;
  const points:Point2D[]=[{x:left,y:base},{x:right,y:base},{x:right,y:spring}];
  for(let i=1;i<=16;i++){
    const angle=i*Math.PI/16;
    points.push({x:Number(((left+right)/2+width/2*Math.cos(angle)).toFixed(5)),
      y:Number((spring+rise*Math.sin(angle)).toFixed(5))});
  }
  return points;
}
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
function bounds(points:Point2D[]){
  return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),
    bottom:Math.min(...points.map(p=>p.y)),top:Math.max(...points.map(p=>p.y))};
}
function intersects(a:ReturnType<typeof bounds>,b:ReturnType<typeof bounds>,gap=0.025):boolean {
  return a.left<b.right+gap && a.right>b.left-gap && a.bottom<b.top+gap && a.top>b.bottom-gap;
}
/** Normalize cutouts to clockwise winding for Three.js Shape.holes. */
export function clockwiseWallHoleV73Q7(points:Point2D[]):Point2D[]{
  const signed=points.reduce((sum,p,i)=>sum+p.x*points[(i+1)%points.length].y-points[(i+1)%points.length].x*p.y,0);
  return signed>0?[...points].reverse():[...points];
}
function segmentIntersects(a:Point2D,b:Point2D,c:Point2D,d:Point2D):boolean{
  const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
  return ((ab1>1e-8&&ab2< -1e-8)||(ab1< -1e-8&&ab2>1e-8))&&
    ((cd1>1e-8&&cd2< -1e-8)||(cd1< -1e-8&&cd2>1e-8));
}
function isSimple(points:Point2D[]):boolean{
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    if(j===i+1||(i===0&&j===points.length-1))continue;
    if(segmentIntersects(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))return false;
  }
  return true;
}
function isConvex(points:Point2D[]):boolean{
  let sign=0;
  for(let i=0;i<points.length;i++){
    const c=cross(points[i],points[(i+1)%points.length],points[(i+2)%points.length]);
    if(Math.abs(c)<1e-7)continue;
    const next=Math.sign(c);
    if(sign!==0&&next!==sign)return false;
    sign=next;
  }
  return sign!==0;
}
export function reviewWallSculptV73Q7(
  wall:Wall,openings:Opening[],existing:WallSculptCutV73Q7[],
  candidate:Pick<WallSculptCutV73Q7,'points'>,ignoreId?:string
):WallSculptReviewV73Q7{
  if(wall.curveControl)return {valid:false,reason:'Custom cuts on curved walls are not supported yet.'};
  const length=wallLengthV73Q7(wall);
  if(length<0.45||wall.height<0.45||wall.thickness<0.05)return {valid:false,reason:'Invalid wall dimensions.'};
  const pts=candidate.points;
  if(!Array.isArray(pts)||pts.length<3||pts.length>32||pts.some(p=>!p||!finite(p.x)||!finite(p.y)))
    return {valid:false,reason:'Cut must have 3–32 finite corners.'};
  if(pts.some((p,i)=>Math.hypot(p.x-pts[(i+1)%pts.length].x,p.y-pts[(i+1)%pts.length].y)<0.001))
    return {valid:false,reason:'Duplicate or collapsed corners.'};
  const rect=bounds(pts);
  if(rect.right-rect.left<0.25||rect.top-rect.bottom<0.25)
    return {valid:false,reason:'Cut must be at least 25 cm wide and tall.'};
  if(rect.left<0.08||rect.right>length-0.08||rect.bottom<0.08||rect.top>wall.height-0.08)
    return {valid:false,reason:'Leave at least 8 cm of wall at its outer edges.'};
  if(!isSimple(pts))return {valid:false,reason:'Self-crossing cut outline.'};
  if(!isConvex(pts))return {valid:false,reason:'This phase supports convex cuts only.'};
  const area=Math.abs(pts.reduce((a,p,i)=>a+p.x*pts[(i+1)%pts.length].y-pts[(i+1)%pts.length].x*p.y,0))/2;
  if(area<0.06)return {valid:false,reason:'Cut area is too small.'};
  if(existing.filter(c=>c.id!==ignoreId).length>=12)return {valid:false,reason:'Maximum 12 independent wall cuts.'};
  for(const cut of existing){
    if(cut.id!==ignoreId&&cut.points.length>=3&&intersects(rect,bounds(cut.points)))
      return {valid:false,reason:'Cut overlaps another custom opening.'};
  }
  for(const opening of openings.filter(o=>o.wallId===wall.id)){
    if(intersects(rect,{left:opening.offset-opening.width/2,right:opening.offset+opening.width/2,
      bottom:opening.sillHeight,top:opening.sillHeight+opening.height}))
      return {valid:false,reason:'Cut overlaps an existing door/window.'};
  }
  return {valid:true,reason:'Valid isolated opening · structural support not certified.'};
}
