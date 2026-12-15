// TECHUVO_STAIR_SLAB_PHYSICS_PARITY_V25
// Staged polygon-cutout geometry for V24 linked straight stair openings.
// Both rendered multi-level slabs and Rapier trimeshes must use this SAME geometry.
// A mismatched legacy cutout is preserved rather than silently overcutting a landing.
import * as THREE from 'three';
import {createArchitecturalSlabSolid} from './architecturalSlabSolid';
import {subtractConvexFloorVoidsV24, type TriangleV24, type PointV24} from './convexFloorVoidV24';
import type {FloorOpeningV24} from './linkedStairVoidsV24';
import type {FloorRect} from './stairOpeningGeometry';

export type SlabCutoutDecisionV25={ legacy:FloorRect[]; linked:FloorOpeningV24[]; blocked:string[] };
type P={x:number;y:number};
const EPS=1e-6;
const area=(p:readonly P[])=>Math.abs(p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+a.x*b.y-b.x*a.y;},0)/2);
const overlapRect=(a:FloorRect,b:FloorRect)=>Math.max(0,Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX))*Math.max(0,Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ));
function fractionOverlap(a:FloorRect,b:FloorRect){
 const aa=(a.maxX-a.minX)*(a.maxZ-a.minZ);
 const bb=(b.maxX-b.minX)*(b.maxZ-b.minZ);
 return Math.min(aa,bb)>EPS?overlapRect(a,b)/Math.min(aa,bb):0;
}
function hasValidBounds(r:FloorRect){return [r.minX,r.maxX,r.minZ,r.maxZ].every(Number.isFinite)&&r.maxX>r.minX&&r.maxZ>r.minZ;}
export function reconcileSlabCutoutsV25(rects:readonly FloorRect[],holes:readonly FloorOpeningV24[]):SlabCutoutDecisionV25{
 const legacy=rects.filter(hasValidBounds);
 const eligible=holes.filter(h=>h.kind==='stairwell'&&
   (h.source==='linked-stair-v24'||h.source==='linked-stair-v47'||h.source==='manual'||h.source==='imported')&&h.polygon.length>=3);
 const claimed=new Set<number>(); const linked:FloorOpeningV24[]=[];const blocked:string[]=[];
 for(const hole of eligible){
   if(!hole.polygon.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))||area(hole.polygon)<EPS){blocked.push(`${hole.id}:INVALID_POLYGON`);continue;}
   if(!hasValidBounds(hole.bounds)){blocked.push(`${hole.id}:INVALID_BOUNDS`);continue;}
   // Explicit openings (including V66 manual/shaft intent) must never be
   // mistaken for legacy linked stair records. Reject overlapping legacy
   // rectangles rather than double-cut a hole in both mechanisms.
   if(hole.source==='manual'||hole.source==='imported'){
     if(legacy.some(r=>fractionOverlap(r,hole.bounds)>0.01)){
       blocked.push(`${hole.id}:OVERLAPS_LEGACY_CUTOUT`);continue;
     }
     if(linked.some(h=>fractionOverlap(h.bounds,hole.bounds)>0.01)){
       blocked.push(`${hole.id}:OVERLAPS_OTHER_CUTOUT`);continue;
     }
     linked.push(hole);continue;
   }
   if(hole.source==='linked-stair-v47') {
     if(legacy.some(r=>fractionOverlap(r,hole.bounds)>0.1)){blocked.push(`${hole.id}:OVERLAPS_LEGACY_CUTOUT`);continue;}
     linked.push(hole);continue;
   }
   const matches=legacy.map((r,i)=>({i,ratio:fractionOverlap(r,hole.bounds)})).filter(x=>x.ratio>0.08).sort((a,b)=>b.ratio-a.ratio);
   if(matches.length>1){blocked.push(`${hole.id}:AMBIGUOUS_LEGACY_CUTOUT`);continue;}
   if(matches.length===1){
     const match=matches[0];
     if(match.ratio<0.7||claimed.has(match.i)) {blocked.push(`${hole.id}:LEGACY_CUTOUT_MISMATCH`);continue;}
     claimed.add(match.i);
   } else if (legacy.length > 0) {
     // V26 conflict guard: without matching a staircase cutout, an extra
     // linked polygon may be stale. Preserve the known floor/physics hole.
     // Distinct valid stairs each have their own legacy rect and can match.
     blocked.push(`${hole.id}:UNPAIRED_LINKED_CUTOUT`);
     continue;
   }
   linked.push(hole);
 }
 return {legacy:legacy.filter((_,i)=>!claimed.has(i)),linked,blocked};
}
const cross=(a:PointV24,b:PointV24,c:PointV24)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const key=(a:P,b:P)=>{
 const f=(p:P)=>`${Math.round(p.x/EPS)}:${Math.round(p.y/EPS)}`;
 const x=f(a),y=f(b);return x<y?`${x}|${y}`:`${y}|${x}`;
};
function reconstructClosedSlabV25(top:readonly TriangleV24[],thickness:number):THREE.BufferGeometry{
 const surface=top.flatMap(t=>t);
 const rawEdges:{a:P;b:P}[]=[];
 const pushRaw=(a:P,b:P)=>{if(Math.hypot(b.x-a.x,b.y-a.y)>EPS)rawEdges.push({a,b});};
 for(const t of top)for(let j=0;j<3;j++)pushRaw(t[j],t[(j+1)%3]);
 // Split shared collinear edges at all intermediate vertices to prevent
 // false inner perimeter walls caused by triangle T-junctions after clipping.
 const vertexMap=new Map<string,P>();
 for(const v of surface)vertexMap.set(`${Math.round(v.x/EPS)}:${Math.round(v.y/EPS)}`,v);
 const allPoints=[...vertexMap.values()];
 const edges=new Map<string,{a:P;b:P;count:number}>();
 for(const {a,b} of rawEdges){
   const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
   const points=[{p:a,t:0},{p:b,t:1}];
   for(const p of allPoints){
    if(Math.abs(cross(a,b,p))>EPS*Math.sqrt(den))continue;
    const t=((p.x-a.x)*dx+(p.y-a.y)*dy)/den;
    if(t>EPS&&t<1-EPS)points.push({p,t});
   }
   points.sort((u,v)=>u.t-v.t);
   for(let i=0;i+1<points.length;i++){
    const p=points[i].p,q=points[i+1].p;
    if(Math.hypot(p.x-q.x,p.y-q.y)<EPS)continue;
    const k=key(p,q),cur=edges.get(k);
    if(cur)cur.count++;else edges.set(k,{a:p,b:q,count:1});
   }
 }
 const pos:number[]=[],uv:number[]=[];
 const add=(p:P,y:number)=>{pos.push(p.x,y,p.y);uv.push(p.x,p.y);};
 const tri=(a:P,ay:number,b:P,by:number,c:P,cy:number)=>{add(a,ay);add(b,by);add(c,cy);};
 for(const t of top){
  let [a,b,c]=t;
  if(Math.abs(cross(a,b,c))<EPS)continue;
  if(cross(a,b,c)>0)[b,c]=[c,b]; // world-up normal in XZ
  tri(a,0,b,0,c,0);
  tri(a,-thickness,c,-thickness,b,-thickness);
 }
 for(const {a,b,count} of edges.values()){
   if(count!==1)continue;
   tri(a,0,a,-thickness,b,-thickness);
   tri(a,0,b,-thickness,b,0);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
export function createLinkedStairSlabV25(boundary:readonly P[],rects:readonly FloorRect[],holes:readonly FloorOpeningV24[],thickness=0.24):THREE.BufferGeometry{
 if(!Number.isFinite(thickness)||thickness<=0)throw new Error('INVALID_SLAB_THICKNESS');
 const resolved=reconcileSlabCutoutsV25(rects,holes);
 if(resolved.linked.length===0)return createArchitecturalSlabSolid(boundary,resolved.legacy,thickness);
 const base=createArchitecturalSlabSolid(boundary,resolved.legacy,thickness);
 const attr=base.getAttribute('position');
 const triangles:TriangleV24[]=[];
 for(let i=0;i+2<attr.count;i+=3){
  if(Math.abs(attr.getY(i))>EPS||Math.abs(attr.getY(i+1))>EPS||Math.abs(attr.getY(i+2))>EPS)continue;
  const t:TriangleV24=[{x:attr.getX(i),y:attr.getZ(i)},{x:attr.getX(i+1),y:attr.getZ(i+1)},{x:attr.getX(i+2),y:attr.getZ(i+2)}];
  if(Math.abs(cross(t[0],t[1],t[2]))>EPS)triangles.push(t);
 }
 base.dispose();
 const next=subtractConvexFloorVoidsV24(triangles,resolved.linked.map(h=>h.polygon));
 return reconstructClosedSlabV25(next,thickness);
}
