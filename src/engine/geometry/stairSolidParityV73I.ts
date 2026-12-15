/** TECHUVO V73I — ONE polygon prism owns BOTH renderer and Rapier geometry.
 * Strictly geometric, no mutation, no floor cuts or save operations here.
 * Polygons have plan x/y = world x/z; elevations are world y.
 * Stair tread/landing candidates from V73E are convex. Concave/invalid pieces
 * are rejected rather than silently making malformed physics triangles.
 */
import type {Point2D} from '../../types/architecture';
import type {StairSolidV73E} from './stairCoreConstructionV73E';

export type StairPrismParityV73I = {
  id:string;
  /** Identical arrays MUST be passed to THREE.BufferGeometry and Rapier. */
  vertices:Float32Array;
  indices:Uint32Array;
  triangleCount:number;
  bounds:{minX:number;maxX:number;minY:number;maxY:number;minZ:number;maxZ:number};
};
const EPS=1e-7;
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const polygonSignedArea=(p:readonly Point2D[])=>p.reduce((s,a,i)=>{
  const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;
},0)/2;
const nearlyEqual=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y)<EPS;

/** Turn a convex authored stair polygon into a closed, outward-facing 3D prism.
 * Triangle soup intentionally preserves sharp top/side normals and makes
 * visual mesh / physics triangle identity trivial to test and maintain.
 */
export function buildStairPrismParityV73I(solid:Pick<StairSolidV73E,'id'|'polygon'|'topElevation'|'thickness'>):StairPrismParityV73I {
  const {id,polygon,topElevation,thickness}=solid;
  if(!id||!Number.isFinite(topElevation)||!Number.isFinite(thickness)||thickness<=EPS||thickness>2)
    throw new Error('INVALID_STAIR_PRISM_DIMENSIONS');
  if(polygon.length<3||polygon.length>64||polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    throw new Error('INVALID_STAIR_PRISM_POLYGON');
  const points=polygon.map(p=>({...p}));
  for(let i=0;i<points.length;i++)if(nearlyEqual(points[i],points[(i+1)%points.length]))
    throw new Error('DEGENERATE_STAIR_PRISM_EDGE');
  const signed=polygonSignedArea(points);
  if(Math.abs(signed)<EPS)throw new Error('ZERO_AREA_STAIR_PRISM');
  // The horizontal plane uses world X/Z. Clockwise in plan makes UP in world Y.
  if(signed>0)points.reverse();
  const n=points.length;
  for(let i=0;i<n;i++){
    const bend=cross(points[i],points[(i+1)%n],points[(i+2)%n]);
    if(bend>EPS)throw new Error('NONCONVEX_STAIR_PRISM');
  }
  const top=topElevation,bottom=topElevation-thickness;
  const vertices:number[]=[];const indices:number[]=[];
  const vertex=(p:Point2D,y:number)=>{vertices.push(p.x,y,p.y);};
  const triangle=(a:Point2D,ya:number,b:Point2D,yb:number,c:Point2D,yc:number)=>{
    const start=vertices.length/3;
    vertex(a,ya);vertex(b,yb);vertex(c,yc);
    indices.push(start,start+1,start+2);
  };
  for(let i=1;i<n-1;i++){
    triangle(points[0],top,points[i],top,points[i+1],top);
    triangle(points[0],bottom,points[i+1],bottom,points[i],bottom);
  }
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n];
    triangle(a,top,a,bottom,b,bottom);
    triangle(a,top,b,bottom,b,top);
  }
  const tris=indices.length/3;
  if(tris!==4*n-4)throw new Error('STAIR_PRISM_TRIANGLE_COUNT_INCONSISTENT');
  const buffer=new Float32Array(vertices);
  if(buffer.some(v=>!Number.isFinite(v)))throw new Error('STAIR_PRISM_NONFINITE_VERTEX');
  return {id,vertices:buffer,indices:new Uint32Array(indices),triangleCount:tris,
    bounds:{minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
      minY:bottom,maxY:top,minZ:Math.min(...points.map(p=>p.y)),maxZ:Math.max(...points.map(p=>p.y))}};
}
/** Fingerprint of the EXACT numeric triangles, not independently approximated bounds. */
export function parityFingerprintV73I(input:StairPrismParityV73I):string{
  let hash=2166136261;
  const data=new DataView(new ArrayBuffer(4));
  for(const v of input.vertices){data.setFloat32(0,v,true);for(let i=0;i<4;i++)hash=Math.imul(hash^data.getUint8(i),16777619);}
  for(const n of input.indices){data.setUint32(0,n,true);for(let i=0;i<4;i++)hash=Math.imul(hash^data.getUint8(i),16777619);}
  return (hash>>>0).toString(16).padStart(8,'0');
}
