/** V73Q — review an AUTHORED manual slab outline before saving it.
 * This does not create another slab owner: the existing saved space polygon
 * feeds V73P's shared rendering/collider resolver after the user clicks Apply.
 */
import type {FloorPlan,Point2D} from '../../types/architecture';
import {validateManualSlabV63} from './manualSlabV63';
import {compileLevelCutoutsV53} from './levelCutoutParityV53';
export type BoundaryReviewV73Q={valid:boolean;area:number;issues:string[]};
const EPS=1e-7;
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const signedArea=(p:readonly Point2D[])=>p.reduce((a,b,i)=>{const c=p[(i+1)%p.length];return a+b.x*c.y-c.x*b.y;},0)/2;
const onEdge=(p:Point2D,a:Point2D,b:Point2D)=>
  Math.abs(cross(a,b,p))<EPS&&p.x>=Math.min(a.x,b.x)-EPS&&p.x<=Math.max(a.x,b.x)+EPS&&
  p.y>=Math.min(a.y,b.y)-EPS&&p.y<=Math.max(a.y,b.y)+EPS;
function inside(p:Point2D,poly:readonly Point2D[]):boolean {
  if(poly.some((v,i)=>onEdge(p,v,poly[(i+1)%poly.length])))return false;
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit;
}
function crossesStrict(a:Point2D,b:Point2D,c:Point2D,d:Point2D):boolean {
  return cross(a,b,c)*cross(a,b,d)<-EPS&&cross(c,d,a)*cross(c,d,b)<-EPS;
}
function witness(poly:readonly Point2D[]):Point2D|null {
  const direction=Math.sign(signedArea(poly));
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length<EPS)continue;
    const point={x:(a.x+b.x)/2-dy/length*direction*0.0001,
      y:(a.y+b.y)/2+dx/length*direction*0.0001};
    if(inside(point,poly))return point;
  }
  return null;
}
function overlapInterior(a:readonly Point2D[],b:readonly Point2D[]):boolean {
  const bb=(p:readonly Point2D[])=>({left:Math.min(...p.map(v=>v.x)),right:Math.max(...p.map(v=>v.x)),
    top:Math.min(...p.map(v=>v.y)),bottom:Math.max(...p.map(v=>v.y))});
  const x=bb(a),y=bb(b);
  if(Math.min(x.right,y.right)-Math.max(x.left,y.left)<=EPS||
    Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)<=EPS)return false;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    if(crossesStrict(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
  }
  const aw=witness(a),bw=witness(b);
  return Boolean((aw&&inside(aw,b))||(bw&&inside(bw,a)));
}
/** Boundary can include an existing cutout, but an edit cannot strand any
 * cutout which was fully inside the previous manually authored slab. */
function entirelyInside(poly:readonly Point2D[],shape:readonly Point2D[]):boolean {
  if(poly.length<3||shape.length<3)return false;
  return poly.every(p=>inside(p,shape)||shape.some((v,i)=>onEdge(p,v,shape[(i+1)%shape.length])))&&
    !poly.some((a,i)=>shape.some((b,j)=>crossesStrict(a,poly[(i+1)%poly.length],b,shape[(j+1)%shape.length])));
}
export function moveSlabVertexV73Q(points:readonly Point2D[],index:number,point:Point2D):Point2D[]{
  if(!Number.isInteger(index)||index<0||index>=points.length)return points.map(p=>({...p}));
  return points.map((p,i)=>i===index?{...point}:{...p});
}
export function insertSlabVertexV73Q(points:readonly Point2D[],after:number):Point2D[]{
  if(points.length>=128||after<0||after>=points.length)return points.map(p=>({...p}));
  const a=points[after],b=points[(after+1)%points.length];
  const out=points.map(p=>({...p}));out.splice(after+1,0,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});return out;
}
export function removeSlabVertexV73Q(points:readonly Point2D[],index:number):Point2D[]{
  if(points.length<=3||index<0||index>=points.length)return points.map(p=>({...p}));
  return points.filter((_,i)=>i!==index).map(p=>({...p}));
}
export function reviewSlabBoundaryV73Q(plan:FloorPlan,id:string,points:readonly Point2D[]):BoundaryReviewV73Q {
  const issues:string[]=[];
  const space=(plan.spaces??[]).find(s=>s.id===id&&s.id.startsWith('manual-slab-')&&s.source==='manual');
  if(!space)return {valid:false,area:0,issues:['MANUAL_SLAB_NOT_FOUND_OR_NOT_EDITABLE']};
  const checked=validateManualSlabV63(points);
  if(!checked.valid)return {valid:false,area:0,issues:[checked.reason]};
  if(points.some(p=>Math.abs(p.x)>10000||Math.abs(p.y)>10000))issues.push('COORDINATE_OUT_OF_RANGE');
  for(const other of plan.spaces??[]){
    if(other.id===id||other.visible===false||other.kind==='void'||other.boundary.length<3)continue;
    if(Math.abs((other.elevation??0)-(space.elevation??0))>0.01)continue;
    // Other named rooms are often the semantic finish for a detected wall region.
    // Restrict the strong non-overlap rule to independently authored manual slabs.
    if(other.id.startsWith('manual-slab-')&&overlapInterior(points,other.boundary)){
      issues.push(`OVERLAPS_MANUAL_SLAB:${other.id}`);
    }
  }
  const levelId=plan.activeLevelId;
  if(levelId&&plan.levels?.some(l=>l.id===levelId)){
    const cuts=compileLevelCutoutsV53(plan,levelId);
    const cutPolygons:Point2D[][]=[...cuts.linked.map(c=>c.polygon.map(p=>({...p}))),
      ...cuts.legacy.map(c=>[{x:c.minX,y:c.minZ},{x:c.maxX,y:c.minZ},
        {x:c.maxX,y:c.maxZ},{x:c.minX,y:c.maxZ}])];
    if(cutPolygons.some(c=>entirelyInside(c,space.boundary)&&!entirelyInside(c,points)))
      issues.push('WOULD_STRAND_EXISTING_STAIR_OR_SLAB_OPENING');
  }
  return {valid:!issues.length,area:checked.area,issues};
}
