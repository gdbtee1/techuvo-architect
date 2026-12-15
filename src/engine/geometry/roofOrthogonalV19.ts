// TECHUVO_ORTHOGONAL_JOINED_ROOF_V19
// Concept-stage continuous grid roof topology for rectilinear L/U/H/stepped footprints.
// The roof contains a single closed top, underside and fascia mesh per level.
// Nonorthogonal plans safely keep the legacy V18 roof. Not a structural roof solver.
import * as THREE from "three";
import type { FloorPlan } from "../../types/architecture";
import { buildRoofEnvelopeV18 } from "./roofEnvelopeV18";
import type { RoofLevelRangeV8012 } from "./roofLevelOwnershipV8012";
import {prepareRoofLocalFrameV8014,restoreRoofLocalFrameV8014, type RoofLocalFrameV8014} from "./roofLocalFrameV8014";
import {buildPolygonRoofV8015} from "./roofPolygonGateV8015";

type Pt={x:number;y:number};
type Poly=readonly Pt[];
type Edge={axis:"h"|"v";at:number;from:number;to:number};
type RectSpace={name:string;kind:string;visible:boolean;boundary:Poly};
type Status={supported:boolean;reason?:string;roofCells:number;levels:number;upperExclusions:number;facadeEdges:number;gridVertices:number;localFrameDegreesV8014?:number;maxSnapMetersV8014?:number;polygonGeneratorV8015?:string;polygonRejectionV8015?:string};
const EPS=1e-5,GRID=0.8,MAX_CELLS=22000,MAX_SPACES=250;
const q=(x:number)=>Math.round(x*100000)/100000;
const close=(a:number,b:number)=>Math.abs(a-b)<EPS;
const roomEnvelope=(s:RectSpace)=>s.boundary?.length>=3 && (
  (s.visible && (s.kind==="interior"||s.kind==="garage")) ||
  (s.kind==="void" && /stairwell/i.test(s.name))
);
function inside(p:Pt,poly:Poly){
  let ok=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    // A ray crossing, with half-open end convention to avoid double counts.
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)ok=!ok;
  }
  return ok;
}
function segmentsCross(a:Pt,b:Pt,c:Pt,d:Pt){
  // For orthogonal edges, reject interior crossings or edge overlaps.
  const aV=close(a.x,b.x),cV=close(c.x,d.x);
  if(aV!==cV){
    const v=aV?{a,b}:{a:c,b:d},h=aV?{a:c,b:d}:{a,b};
    const xv=v.a.x,yh=h.a.y;
    return xv>Math.min(h.a.x,h.b.x)+EPS&&xv<Math.max(h.a.x,h.b.x)-EPS&&
      yh>Math.min(v.a.y,v.b.y)+EPS&&yh<Math.max(v.a.y,v.b.y)-EPS;
  }
  if(aV){
    return close(a.x,c.x)&&Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y)) <
      Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y))-EPS;
  }
  return close(a.y,c.y)&&Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x)) <
      Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x))-EPS;
}
function orthogonal(poly:Poly){
  if(poly.length<3||poly.length>256||!poly.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return false;
  let area=0;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    area+=a.x*b.y-b.x*a.y;
    if((!close(a.x,b.x)&&!close(a.y,b.y))||(close(a.x,b.x)&&close(a.y,b.y)))return false;
  }
  if(Math.abs(area)<=EPS)return false;
  for(let i=0;i<poly.length;i++)for(let j=i+1;j<poly.length;j++){
    if(j===i+1||(i===0&&j===poly.length-1))continue;
    if(segmentsCross(poly[i],poly[(i+1)%poly.length],poly[j],poly[(j+1)%poly.length]))return false;
  }
  return true;
}
function dToSegmentCheb(p:Pt,a:Pt,b:Pt){
  if(close(a.x,b.x))return Math.max(Math.abs(p.x-a.x),Math.max(0,Math.min(a.y,b.y)-p.y,p.y-Math.max(a.y,b.y)));
  return Math.max(Math.abs(p.y-a.y),Math.max(Math.min(a.x,b.x)-p.x,p.x-Math.max(a.x,b.x),0));
}
function distanceCheb(p:Pt,polygons:Poly[]){
  let best=Infinity;
  for(const poly of polygons){
    if(inside(p,poly))return 0;
    for(let i=0;i<poly.length;i++)best=Math.min(best,dToSegmentCheb(p,poly[i],poly[(i+1)%poly.length]));
  }
  return best;
}
function uniq(xs:number[]){
  xs.sort((a,b)=>a-b);
  const out:number[]=[];
  for(const v of xs){const n=q(v);if(!out.length||Math.abs(n-out[out.length-1])>0.0002)out.push(n);}
  return out;
}
function gridBreaks(polys:Poly[],upper:Poly[],overhang:number,axis:"x"|"y"){
  const coords=[...polys,...upper].flatMap(poly=>poly.map(p=>p[axis]));
  const min=Math.min(...coords.filter(Number.isFinite))-overhang;
  const max=Math.max(...coords.filter(Number.isFinite))+overhang;
  const cuts=[...coords];
  for(const poly of polys)for(const p of poly)cuts.push(p[axis]-overhang,p[axis]+overhang);
  for(const poly of upper)for(const p of poly)cuts.push(p[axis]);
  for(let v=min;v<max;v+=GRID)cuts.push(v);
  cuts.push(min,max);
  return uniq(cuts);
}
function mergeEdges(edges:Edge[]){
  const grouped=new Map<string,Edge[]>();
  for(const edge of edges){const key=`${edge.axis}:${q(edge.at)}`;const list=grouped.get(key)||[];list.push(edge);grouped.set(key,list);}
  const result:Edge[]=[];
  for(const group of grouped.values()){
    group.sort((a,b)=>a.from-b.from);
    let current={...group[0]};
    for(const e of group.slice(1)){
      if(e.from<=current.to+EPS)current.to=Math.max(current.to,e.to);
      else{result.push(current);current={...e};}
    }
    result.push(current);
  }
  return result;
}
function distanceToEave(p:Pt,edges:Edge[],axis?:"h"|"v"){
  let distance=Infinity;
  for(const e of edges){
    if(axis&&e.axis!==axis)continue;
    const along=e.axis==="h"?p.x:p.y;
    const across=e.axis==="h"?p.y:p.x;
    // Outside the actual eave span, the nearest corner is the limiting point.
    const run=Math.max(0,e.from-along,along-e.to);
    distance=Math.min(distance,Math.max(Math.abs(across-e.at),run));
  }
  return Number.isFinite(distance)?distance:0;
}
function isBlocked(polys:Poly[],x:number,y:number){return polys.some(poly=>inside({x,y},poly));}
function roofForLevel(plan:FloorPlan,index:number,levels:NonNullable<FloorPlan["levels"]>,pos:number[],uv:number[],info:Status,writeGeometry=true){
  const level=levels[index];
  const lower=(level.spaces??[]).filter(roomEnvelope).map(s=>s.boundary);
  if(!lower.length)return;
  const upper=levels.slice(index+1).flatMap(l=>(l.spaces??[]).filter(roomEnvelope).map(s=>s.boundary));
  if([...lower,...upper].some(p=>!orthogonal(p))){info.supported=false;info.reason="non-orthogonal room footprint";return;}
  if(lower.length>MAX_SPACES){info.supported=false;info.reason="room count exceeds safety limit";return;}
  const overhang=Math.max(0,Math.min(2.0,plan.roof?.overhang??0.6));
  const xs=gridBreaks(lower,upper,overhang,"x"),ys=gridBreaks(lower,upper,overhang,"y");
  const nx=xs.length-1,ny=ys.length-1;
  if(nx*ny>MAX_CELLS){info.supported=false;info.reason=`roof grid too large (${nx*ny} cells)`;return;}
  const roof=new Uint8Array(nx*ny),mask=new Uint8Array(nx*ny);
  const ci=(i:number,j:number)=>i*ny+j;
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    const p={x:(xs[i]+xs[i+1])/2,y:(ys[j]+ys[j+1])/2};
    const blocked=isBlocked(upper,p.x,p.y);
    const occupied=distanceCheb(p,lower)<=overhang+EPS;
    mask[ci(i,j)]=blocked?1:0;
    roof[ci(i,j)]=(occupied&&!blocked)?1:0;
    if(occupied&&blocked)info.upperExclusions++;
  }
  const has=(i:number,j:number)=>i>=0&&j>=0&&i<nx&&j<ny&&roof[ci(i,j)]===1;
  const isUpper=(i:number,j:number)=>i>=0&&j>=0&&i<nx&&j<ny&&mask[ci(i,j)]===1;
  const fascia:Edge[]=[],eaves:Edge[]=[];
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)if(has(i,j)){
    const boundaries:[number,number,Edge][]=[
      [i-1,j,{axis:"v",at:xs[i],from:ys[j],to:ys[j+1]}],
      [i+1,j,{axis:"v",at:xs[i+1],from:ys[j],to:ys[j+1]}],
      [i,j-1,{axis:"h",at:ys[j],from:xs[i],to:xs[i+1]}],
      [i,j+1,{axis:"h",at:ys[j+1],from:xs[i],to:xs[i+1]}]
    ];
    for(const [ii,jj,edge] of boundaries)if(!has(ii,jj)){
      fascia.push(edge);
      if(!isUpper(ii,jj))eaves.push(edge);
    }
  }
  const eaveEdges=mergeEdges(eaves);
  if(!eaveEdges.length){info.supported=false;info.reason="no exterior eave boundary";return;}
  const style=plan.roof?.style??"gable";
  const pitch=Math.max(0,Math.min(45,plan.roof?.pitch??25));
  const tan=Math.tan(pitch*Math.PI/180);
  const highestWall=Math.max(level.height,...(level.walls??[]).map(w=>w.height).filter(Number.isFinite));
  // Match the original V10/V18 eave datum. 0.12m made a V19 flat roof
  // exceed its upper-level flat-roof height regression bound (6.71m).
  // Pitched profiles still rise above this datum through H().
  const base=level.elevation+highestWall+0.10;
  const shapeWidth=xs[xs.length-1]-xs[0],shapeDepth=ys[ys.length-1]-ys[0];
  const alongZ=plan.roof?.ridgeDirection==="z"||(plan.roof?.ridgeDirection!=="x"&&shapeDepth>=shapeWidth);
  const slopeEdges=alongZ?"v":"h";
  const thickness=0.18;
  const heights=new Map<string,number>();
  const H=(x:number,y:number)=>{
    const k=`${q(x)}:${q(y)}`;const cached=heights.get(k);
    if(cached!==undefined)return cached;
    let rise=0;
    if(style==="hip")rise=distanceToEave({x,y},eaveEdges)*tan;
    else if(style==="gable")rise=distanceToEave({x,y},eaveEdges,slopeEdges)*tan;
    else if(style==="shed")rise=Math.max(0,alongZ?x-xs[0]:y-ys[0])*tan;
    const h=base+Math.max(0,rise);
    heights.set(k,h);return h;
  };
  const emit=(a:[number,number,number],b:[number,number,number],c:[number,number,number])=>{
    if(writeGeometry)for(const p of [a,b,c]){pos.push(p[0],p[1],p[2]);uv.push(p[0],p[2]);}
  };
  // Every adjacent roof cell uses EXACTLY the same x/z/height vertices.
  // That prevents T-junction cracks and makes topological manifold QA possible.
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)if(has(i,j)){
    const x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1];
    const a:[number,number,number]=[x0,H(x0,y0),y0];
    const b:[number,number,number]=[x1,H(x1,y0),y0];
    const c:[number,number,number]=[x0,H(x0,y1),y1];
    const d:[number,number,number]=[x1,H(x1,y1),y1];
    const down=(p:[number,number,number]):[number,number,number]=>[p[0],p[1]-thickness,p[2]];
    // Top upward, underside downward.
    emit(a,c,b);emit(d,b,c);
    emit(down(b),down(c),down(a));emit(down(c),down(b),down(d));
    // Side walls follow the actual union boundary, not individual room edges.
    if(!has(i-1,j)){emit(a,down(a),c);emit(c,down(a),down(c));info.facadeEdges++;}
    if(!has(i+1,j)){emit(b,d,down(b));emit(d,down(d),down(b));info.facadeEdges++;}
    if(!has(i,j-1)){emit(a,b,down(a));emit(b,down(b),down(a));info.facadeEdges++;}
    if(!has(i,j+1)){emit(c,down(c),d);emit(d,down(c),down(d));info.facadeEdges++;}
    info.roofCells++;
  }
  info.gridVertices+=heights.size;
  info.levels++;
}
type RoofConstructionV8014 = {status:Status;positions:number[];uvs:number[];ranges:RoofLevelRangeV8012[];frame:RoofLocalFrameV8014|null};
function buildV19Once(plan:FloorPlan,writeGeometry:boolean):RoofConstructionV8014 {
  const positions:number[]=[],uvs:number[]=[],ranges:RoofLevelRangeV8012[]=[];
  const status:Status={supported:true,roofCells:0,levels:0,upperExclusions:0,facadeEdges:0,gridVertices:0};
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  for(let i=0;i<levels.length&&status.supported;i++){
    const startVertex=positions.length/3;
    roofForLevel(plan,i,levels,positions,uvs,status,writeGeometry);
    const vertexCount=positions.length/3-startVertex;
    if(vertexCount>0)ranges.push({levelId:levels[i].id,startVertex,vertexCount});
  }
  if(!status.roofCells){status.supported=false;status.reason??="no roof cells";}
  return {status,positions,uvs,ranges,frame:null};
}
function compileV19V8014(plan:FloorPlan,writeGeometry:boolean):RoofConstructionV8014 {
  const original=buildV19Once(plan,writeGeometry);
  if(original.status.supported||original.status.reason!=="non-orthogonal room footprint")return original;
  const prepared=prepareRoofLocalFrameV8014(plan);
  if(!prepared)return original;
  const local=buildV19Once(prepared.plan,writeGeometry);
  if(!local.status.supported)return original; // never repair incompatible topology by guessing
  if(writeGeometry)restoreRoofLocalFrameV8014(local.positions,local.uvs,prepared.frame);
  local.frame=prepared.frame;
  local.status.localFrameDegreesV8014=+prepared.frame.degrees.toFixed(6);
  local.status.maxSnapMetersV8014=+prepared.frame.maxSnapMeters.toFixed(7);
  return local;
}
export function roofV19Status(plan:FloorPlan):Status{
  const result=compileV19V8014(plan,false);
  if(result.status.supported||result.status.reason!=="non-orthogonal room footprint")return result.status;
  const polygon=buildPolygonRoofV8015(plan);
  if(!polygon.geometry)return {...result.status,polygonRejectionV8015:polygon.report.reason};
  polygon.geometry.dispose();
  return {...result.status,supported:true,reason:undefined,
    polygonGeneratorV8015:"V31 wall-derived polygon gate",roofCells:polygon.report.candidateTriangles,
    levels:1,facadeEdges:0};
}
export function buildRoofEnvelopeV19(plan:FloorPlan):THREE.BufferGeometry|null{
  const result=compileV19V8014(plan,true);
  if(!result.status.supported||!result.positions.length){
    if(result.status.reason==="non-orthogonal room footprint"){
      const polygon=buildPolygonRoofV8015(plan);
      if(polygon.geometry)return polygon.geometry;
    }
    return buildRoofEnvelopeV18(plan);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(result.positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(result.uvs,2));
  for(const range of result.ranges)geometry.addGroup(range.startVertex,range.vertexCount,0);
  geometry.userData.techuvoRoofLevelRangesV8012=result.ranges;
  if(result.frame)geometry.userData.techuvoRoofLocalFrameV8014={
    degrees:result.status.localFrameDegreesV8014,
    maxSnapMeters:result.status.maxSnapMetersV8014,
  };
  geometry.computeVertexNormals();
  return geometry;
}
// Manifold QA counts undirected world-space edges. Each must have 2 triangles.
export function auditRoofMeshV19(geometry:THREE.BufferGeometry){
  const attr=geometry.getAttribute("position");
  const counts=new Map<string,number>(),direction=new Map<string,number>();let degenerate=0;
  const k=(i:number)=>[attr.getX(i),attr.getY(i),attr.getZ(i)].map(q).join(":");
  for(let i=0;i+2<attr.count;i+=3){
    const a=k(i),b=k(i+1),c=k(i+2);
    if(a===b||b===c||a===c){degenerate++;continue;}
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const forward=u<v;
      const e=forward?`${u}|${v}`:`${v}|${u}`;
      counts.set(e,(counts.get(e)??0)+1);
      direction.set(e,(direction.get(e)??0)+(forward?1:-1));
    }
  }
  let open=0,nonmanifold=0,windingErrors=0;
  for(const [edge,n] of counts){
    if(n===1)open++;else if(n!==2)nonmanifold++;
    if(n===2&&(direction.get(edge)??0)!==0)windingErrors++;
  }
  return {triangles:attr.count/3,openEdges:open,nonManifoldEdges:nonmanifold,windingErrors,degenerateTriangles:degenerate,valid:!!attr.count&&!open&&!nonmanifold&&!windingErrors&&!degenerate};
}
