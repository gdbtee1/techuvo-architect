import type {Point2D} from '../../types/architecture';
import {triangulateFloorRegionV54} from './stairConstructionV54';
import {subtractConvexFloorVoidsV24,floorTrianglesAreaV24} from './convexFloorVoidV24';
import {sanitizeRoomLoopV8016B11} from './roomLoopV8016B11';
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=(p:readonly Point2D[])=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;},0))/2;
export type FloorRemainderV8016B13={kind:'empty'|'unverified'}|{kind:'polygon';boundary:Point2D[]};
/** Conservative single-loop residual. Never approximate a hole or disconnected region by a hull. */
export function floorRemainderV8016B13(room:readonly Point2D[],masks:readonly (readonly Point2D[])[]):FloorRemainderV8016B13 {
 const invalid={kind:'unverified'} as const;
 const loop=sanitizeRoomLoopV8016B11(room);if(!loop)return invalid;
 let tris=triangulateFloorRegionV54(loop);if(!tris)return invalid;
 try{
  for(const mask of masks){
   const clean=sanitizeRoomLoopV8016B11(mask);if(!clean)return invalid;
   const cutters=triangulateFloorRegionV54(clean);if(!cutters)return invalid;
   for(const cutter of cutters){tris=subtractConvexFloorVoidsV24(tris,[cutter]);if(tris.length>4096)return invalid;}
  }
 }catch{return invalid;}
 const net=floorTrianglesAreaV24(tris);
 if(net<=1e-8)return {kind:'empty'};
 if(net<=.02)return invalid;
 const points=tris.flat().sort((a,b)=>a.x-b.x||a.y-b.y);
 const chain=(ps:Point2D[])=>{const h:Point2D[]=[];for(const p of ps){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p);}return h.slice(0,-1);};
 const hull=[...chain(points),...chain([...points].reverse())];
 const boundary=sanitizeRoomLoopV8016B11(hull);
 if(!boundary||Math.abs(area(boundary)-net)>1e-7||!triangulateFloorRegionV54(boundary))return invalid;
 return {kind:'polygon',boundary};
}
