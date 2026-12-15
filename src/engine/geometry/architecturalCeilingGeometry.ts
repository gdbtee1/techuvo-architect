// TECHUVO_SHARED_CEILINGS_AND_SLABS_V9
// Clip ceilings against true polygons above them, including angled wings.
// This prevents a duplicate ceiling from lying inside an upper-floor slab.
import * as THREE from "three";
import { subtractFloorSurfaceOpenings } from "./floorSurfaceCutouts";
import type { FloorRect } from "./stairOpeningGeometry";
export type CeilingPoint={x:number;y:number};
const EPS=1e-8;
const cross=(a:CeilingPoint,b:CeilingPoint,p:CeilingPoint)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);

function triangles(points:readonly CeilingPoint[]):CeilingPoint[][]{
  if(points.length<3)return [];
  const shape=new THREE.Shape();
  points.forEach((p,i)=>i?shape.lineTo(p.x,p.y):shape.moveTo(p.x,p.y));
  shape.closePath();
  const geo=new THREE.ShapeGeometry(shape);
  const attr=geo.getAttribute("position"),idx=geo.getIndex();
  const total=idx?idx.count:attr.count;
  const output:CeilingPoint[][]=[];
  for(let i=0;i+2<total;i+=3){
    const vs=[i,i+1,i+2].map(j=>{
      const k=idx?idx.getX(j):j;
      return {x:attr.getX(k),y:attr.getY(k)};
    });
    if(Math.abs(cross(vs[0],vs[1],vs[2]))>EPS)output.push(vs);
  }
  geo.dispose();return output;
}

function clip(poly:CeilingPoint[],a:CeilingPoint,b:CeilingPoint,orientation:number,inside:boolean):CeilingPoint[]{
  if(!poly.length)return [];
  const signed=(p:CeilingPoint)=>orientation*cross(a,b,p);
  const output:CeilingPoint[]=[];
  for(let i=0;i<poly.length;i++){
    const p=poly[(i+poly.length-1)%poly.length],q=poly[i];
    const dp=signed(p),dq=signed(q);
    const ip=inside?dp>=-EPS:dp < -EPS;
    const iq=inside?dq>=-EPS:dq < -EPS;
    if(ip!==iq){
      const denominator=dp-dq;
      const t=Math.abs(denominator)<EPS?0.5:Math.max(0,Math.min(1,dp/denominator));
      output.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
    }
    if(iq)output.push(q);
  }
  return output;
}
function subtractTriangle(subject:CeilingPoint[],hole:CeilingPoint[]):CeilingPoint[][]{
  const orientation=Math.sign(cross(hole[0],hole[1],hole[2]));
  if(!orientation)return [subject];
  const pieces:CeilingPoint[][]=[];
  let remainder=subject;
  for(let j=0;j<3;j++){
    const a=hole[j],b=hole[(j+1)%3];
    const outside=clip(remainder,a,b,orientation,false);
    if(outside.length>=3)pieces.push(outside);
    remainder=clip(remainder,a,b,orientation,true);
    if(remainder.length<3)break;
  }
  return pieces;
}
export function createArchitecturalCeilingSurface(
  room:readonly CeilingPoint[],
  upperRoomBoundaries:readonly (readonly CeilingPoint[])[],
  stairOpenings:readonly FloorRect[]
):THREE.BufferGeometry{
  let pieces=triangles(room);
  for(const upper of upperRoomBoundaries){
    for(const hole of triangles(upper)){
      pieces=pieces.flatMap(piece=>subtractTriangle(piece,hole));
      if(!pieces.length)break;
    }
    if(!pieces.length)break;
  }
  const positions:number[]=[],uvs:number[]=[];
  for(const poly of pieces){
    for(let j=1;j+1<poly.length;j++){
      const a=poly[0],b=poly[j],c=poly[j+1];
      if(Math.abs(cross(a,b,c))<EPS)continue;
      for(const p of [a,b,c]){positions.push(p.x,0,p.y);uvs.push(p.x,p.y);}
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  const cut=subtractFloorSurfaceOpenings(geo,stairOpenings);
  geo.dispose();return cut;
}
