/** TECHUVO V73J — exact local-rectangle union as DISJOINT convex cut tiles.
 * Solves the V73E overlapping candidate problem for parallel orthogonal
 * flights. NOT connected to actual slabs or Rapier; no commit authorization.
 * If even one shape is not aligned to the authored core, fail closed.
 */
import type {Point2D} from '../../types/architecture';
import type {CoreSpecV73D} from './stairCorePlannerV73D';
import type {StairCoreConstructionV73E} from './stairCoreConstructionV73E';

type Rect={x0:number;x1:number;y0:number;y1:number};
export type CutTileV73J={cutId:string;levelId:string;surface:'source-ceiling'|'destination-slab';polygon:Point2D[]};
export type CutTileReviewV73J={version:'V73J';status:'review-only';readyForStructuralCommit:false;
  tiles:CutTileV73J[];issues:string[];tilesByCut:{cutId:string;count:number;unionAreaM2:number}[]};
const EPS=1e-6;
const area=(r:Rect)=>(r.x1-r.x0)*(r.y1-r.y0);
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*
  Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
function uniqueSorted(values:number[]):number[]{
  const sorted=[...values].sort((a,b)=>a-b);
  const out:number[]=[];
  for(const v of sorted)if(!out.length||v-out[out.length-1]>EPS)out.push(v);
  return out;
}
function frame(spec:CoreSpecV73D){
  if(!Number.isFinite(spec.rotationDegrees)||!Number.isFinite(spec.origin.x)||!Number.isFinite(spec.origin.y))
    throw new Error('INVALID_CORE_FRAME');
  const angle=spec.rotationDegrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  return {
    toLocal:(p:Point2D)=>{
      const x=p.x-spec.origin.x,y=p.y-spec.origin.y;
      return {x:x*c+y*s,y:-x*s+y*c};
    },
    toWorld:(p:Point2D)=>({x:spec.origin.x+p.x*c-p.y*s,y:spec.origin.y+p.x*s+p.y*c}),
  };
}
function authoredRect(points:readonly Point2D[],toLocal:(p:Point2D)=>Point2D):Rect{
  if(points.length!==4||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    throw new Error('CUT_POLYGON_NOT_FOUR_CORNERS');
  const pts=points.map(toLocal);
  const x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x));
  const y0=Math.min(...pts.map(p=>p.y)),y1=Math.max(...pts.map(p=>p.y));
  const r={x0,x1,y0,y1};
  if(!Number.isFinite(area(r))||area(r)<0.0001)throw new Error('CUT_POLYGON_TOO_SMALL');
  const vertices=new Set(pts.map(p=>{
    if(Math.abs(p.x-x0)>EPS&&Math.abs(p.x-x1)>EPS)throw new Error('CUT_POLYGON_NOT_CORE_ALIGNED');
    if(Math.abs(p.y-y0)>EPS&&Math.abs(p.y-y1)>EPS)throw new Error('CUT_POLYGON_NOT_CORE_ALIGNED');
    return `${Math.abs(p.x-x0)<EPS?0:1}:${Math.abs(p.y-y0)<EPS?0:1}`;
  }));
  if(vertices.size!==4)throw new Error('CUT_POLYGON_DEGENERATE');
  return r;
}
const same=(a:number,b:number)=>Math.abs(a-b)<EPS;

function disjointUnionRectangles(inputs:readonly Rect[],protectedR:Rect|null):Rect[]{
  if(!inputs.length)return [];
  const xs=uniqueSorted(inputs.flatMap(r=>[r.x0,r.x1]));
  const ys=uniqueSorted(inputs.flatMap(r=>[r.y0,r.y1]));
  if(xs.length>512||ys.length>512||xs.length*ys.length>20000)
    throw new Error('EXCESSIVE_CUT_TOPOLOGY');
  const stripes:Rect[][]=[];
  for(let j=0;j+1<ys.length;j++){
    const y0=ys[j],y1=ys[j+1],row:Rect[]=[];
    if(y1-y0<=EPS)continue;
    let running:Rect|null=null;
    for(let i=0;i+1<xs.length;i++){
      const x0=xs[i],x1=xs[i+1];if(x1-x0<=EPS)continue;
      const cell={x0,x1,y0,y1};
      const center={x:(x0+x1)/2,y:(y0+y1)/2};
      const belongs=inputs.some(r=>center.x>r.x0-EPS&&center.x<r.x1+EPS&&
        center.y>r.y0-EPS&&center.y<r.y1+EPS);
      if(belongs&&protectedR&&overlap(cell,protectedR)>EPS*EPS)
        throw new Error('CUT_INTRUDES_PROTECTED_LANDING');
      if(belongs){
        if(running&&same(running.x1,x0))running.x1=x1;
        else {if(running)row.push(running);running={...cell};}
      } else if(running){row.push(running);running=null;}
    }
    if(running)row.push(running);
    stripes.push(row);
  }
  // Merge tiles vertically when the X extents match exactly.
  const merged:Rect[]=[];
  for(const row of stripes){
    for(const r of row){
      const existing=merged.find(t=>same(t.x0,r.x0)&&same(t.x1,r.x1)&&same(t.y1,r.y0));
      if(existing)existing.y1=r.y1;
      else merged.push({...r});
    }
  }
  // Pairwise disjointness is a mandatory invariant.
  for(let i=0;i<merged.length;i++)for(let j=i+1;j<merged.length;j++)
    if(overlap(merged[i],merged[j])>1e-8)throw new Error('CUT_TILES_OVERLAP');
  return merged;
}

export function compileStairCutTilesV73J(spec:CoreSpecV73D,preview:StairCoreConstructionV73E):CutTileReviewV73J{
  const issues:string[]=[],tiles:CutTileV73J[]=[],tilesByCut:CutTileReviewV73J['tilesByCut']=[];
  const response=():CutTileReviewV73J=>({version:'V73J',status:'review-only',readyForStructuralCommit:false,
    tiles,issues,tilesByCut});
  if(!preview.geometryValid){issues.push('PREVIEW_GEOMETRY_REJECTED');return response();}
  if(preview.coreId!==spec.id){issues.push('STAIR_CORE_ID_MISMATCH');return response();}
  let transform:ReturnType<typeof frame>;
  try{transform=frame(spec);}catch(e){issues.push(String(e));return response();}
  for(const cut of preview.cuts){
    try{
      const source=cut.polygons.map(p=>authoredRect(p,transform.toLocal));
      const protectedR=cut.preserveLandingPolygon?
        authoredRect(cut.preserveLandingPolygon,transform.toLocal):null;
      const disjoint=disjointUnionRectangles(source,protectedR);
      const areaM2=disjoint.reduce((sum,r)=>sum+area(r),0);
      for(const r of disjoint){
        const polygon=[{x:r.x0,y:r.y0},{x:r.x1,y:r.y0},{x:r.x1,y:r.y1},{x:r.x0,y:r.y1}].map(transform.toWorld);
        tiles.push({cutId:cut.id,levelId:cut.levelId,surface:cut.surface,polygon});
      }
      tilesByCut.push({cutId:cut.id,count:disjoint.length,unionAreaM2:Math.round(areaM2*1e6)/1e6});
    }catch(error){
      // One unsafe cut means NO partial tile result may reach a future commit.
      issues.push(`${cut.id}:${error instanceof Error?error.message:String(error)}`);
      tiles.length=0;tilesByCut.length=0;
      return response();
    }
  }
  return response();
}
