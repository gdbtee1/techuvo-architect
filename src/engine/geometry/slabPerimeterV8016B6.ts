import type {Point2D} from '../../types/architecture';
import {triangulateFloorRegionV54} from './stairConstructionV54';
import {subtractConvexFloorVoidsV24,floorTrianglesAreaV24} from './convexFloorVoidV24';
const EPS=1e-6;
const area=(p:readonly Point2D[])=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-a.y*b.x;},0))/2;
/** Only accept a small, single straight-edge retreat. No inferred internal gaps,
 * broad missing rooms, or arbitrary polygon shrinkage. This is a derived repair,
 * not an authored geometry migration. */
export function singleEdgeRetreatV8016B6(old:readonly Point2D[],rooms:readonly (readonly Point2D[])[],maxRetreat=.25):boolean {
 const total=rooms.reduce((s,r)=>s+area(r),0),lost=area(old)-total;
 if(lost<=EPS||!rooms.length||!Number.isFinite(maxRetreat)||maxRetreat<=0)return false;
 for(const room of rooms)for(let i=0;i<room.length;i++){
  const a=room[i],b=room[(i+1)%room.length],len=Math.hypot(b.x-a.x,b.y-a.y);if(len<EPS)continue;
  for(const sign of [-1,1]){
   const d=(p:Point2D)=>sign*((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x))/len;
   if(rooms.some(r=>r.some(p=>d(p)<-EPS)))continue;
   const retreat=Math.max(...old.map(p=>-d(p)));if(retreat<=EPS||retreat>maxRetreat+EPS)continue;
   // Triangulate the old ring before clipping, so concave rings are supported.
   const tris=triangulateFloorRegionV54(old);if(!tris)return false;
   let kept=0;
   for(const t of tris){const q:Point2D[]=[];for(let j=0;j<3;j++){
    const u=t[j],v=t[(j+1)%3],du=d(u),dv=d(v);
    if(du>=0)q.push(u);if((du>=0)!==(dv>=0)){const k=du/(du-dv);q.push({x:u.x+k*(v.x-u.x),y:u.y+k*(v.y-u.y)});}
   }kept+=area(q);}
   if(Math.abs(kept-total)<=Math.max(EPS,area(old)*1e-8))return true;
  }
 }
 return false;
}
/** Area outside detected room union. Null is unverified, not zero. */
export function outsideRoomUnionV8016B6(poly:readonly Point2D[],rooms:readonly (readonly Point2D[])[]):number|null {
 let remaining=triangulateFloorRegionV54(poly);if(!remaining)return null;
 for(const room of rooms){const masks=triangulateFloorRegionV54(room);if(!masks)return null;
  for(const mask of masks){const next=subtractConvexFloorVoidsV24(remaining,[mask]);if(next.length>12000)return null;remaining=next;if(!remaining.length)return 0;}
 }
 return floorTrianglesAreaV24(remaining);
}
