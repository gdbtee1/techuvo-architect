import {floorRemainderV8016B13} from './floorRemainderV8016B13';
import {sanitizeRoomLoopV8016B11} from './roomLoopV8016B11';
import {slabOwnershipV8016B7,isWallDerivedSlabV8016B7} from './slabOwnershipV8016B7';
import {singleEdgeRetreatV8016B6,outsideRoomUnionV8016B6} from './slabPerimeterV8016B6';
/** V67B single-level floor region resolver. All floor render and collider producers
 * consume its ACCEPTED polygons; never derive an independent polygon in a viewport.
 * This does not change saved plan JSON and does not auto-migrate intentional patios.
 */
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
import {triangulateFloorRegionV54} from './stairConstructionV54';
import type {PlanarRoom} from './planarRooms';
import {isFloorVoidV73B} from './levelCutoutParityV53';

export type FloorRegionV67B = {
  id:string;
  roomId?:string;
  source:'saved'|'detected';
  boundary:Point2D[];
  elevation:number;
  space:ArchitecturalSpace;
  area:number;
};
export type FloorResolutionV67B={regions:FloorRegionV67B[];issues:string[]};
const FINITE=(v:number)=>Number.isFinite(v);
const SUPPORTED=new Set(['interior','garage','patio','terrace','balcony']);
export function polygonAreaV67B(poly:readonly Point2D[]):number {
  if(poly.length<3)return 0;
  return Math.abs(poly.reduce((sum,a,i)=>{const b=poly[(i+1)%poly.length];return sum+a.x*b.y-b.x*a.y;},0))/2;
}
function valid(poly:readonly Point2D[]):boolean {
  if(poly.length<3||!poly.every(p=>FINITE(p.x)&&FINITE(p.y))||polygonAreaV67B(poly)<=0.02)return false;
  const orient=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for(let i=0;i<poly.length;i++)for(let j=i+1;j<poly.length;j++){
    if(j===i+1||(i===0&&j===poly.length-1))continue;
    const a=poly[i],b=poly[(i+1)%poly.length],c=poly[j],d=poly[(j+1)%poly.length];
    if(orient(a,b,c)*orient(a,b,d)<-1e-12&&orient(c,d,a)*orient(c,d,b)<-1e-12)return false;
  }
  return true;
}
function bbox(poly:readonly Point2D[]){return {
  x0:Math.min(...poly.map(p=>p.x)),x1:Math.max(...poly.map(p=>p.x)),
  y0:Math.min(...poly.map(p=>p.y)),y1:Math.max(...poly.map(p=>p.y))
};}
/** Triangle intersection area, with floating-point tolerance. Legacy name retained for callers. */
export function approximateOverlapAreaV67B(a:readonly Point2D[],b:readonly Point2D[]):number {
  if(!valid(a)||!valid(b))return 0;
  const A=bbox(a),B=bbox(b);
  if(Math.min(A.x1,B.x1)<=Math.max(A.x0,B.x0)||Math.min(A.y1,B.y1)<=Math.max(A.y0,B.y0))return 0;
  const ta=triangulateFloorRegionV54(a),tb=triangulateFloorRegionV54(b);
  if(!ta||!tb)return 0;
  const cross=(p:Point2D,q:Point2D,r:Point2D)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  let total=0;
  for(const x of ta)for(const y of tb){
    let poly:Point2D[]=[...x]; const sign=Math.sign(cross(y[0],y[1],y[2]));
    for(let i=0;i<3&&poly.length;i++){
      const p=y[i],q=y[(i+1)%3],input=poly;poly=[];
      for(let j=0;j<input.length;j++){
        const u=input[(j+input.length-1)%input.length],v=input[j];
        const du=sign*cross(p,q,u),dv=sign*cross(p,q,v);
        if((du>=0)!==(dv>=0)){const t=du/(du-dv);poly.push({x:u.x+t*(v.x-u.x),y:u.y+t*(v.y-u.y)});}
        if(dv>=0)poly.push(v);
      }
    }
    total+=polygonAreaV67B(poly);
  }
  return Math.min(total,polygonAreaV67B(a),polygonAreaV67B(b));
}
function polygonKey(poly:readonly Point2D[]):string {
  // Exact duplicates, invariant to vertex rotation/direction; not a polygon boolean.
  return [...poly].map(p=>`${Math.round(p.x*1000)}:${Math.round(p.y*1000)}`).sort().join('|');
}
/** The actual room boundary wins for an unambiguous one-to-one match.
 * Existing spaces retain metadata and material; partial matches retain saved
 * polygon, flag the uncertainty, and do not create a duplicate fallback slab.
 */
export function resolveFloorRegionsV67B(
  detected:readonly PlanarRoom[], saved:readonly ArchitecturalSpace[], elevation:number,
):FloorResolutionV67B {
  if(!FINITE(elevation))throw new Error('INVALID_LEVEL_DATUM_V67B');
  const regions:FloorRegionV67B[]=[],issues:string[]=[];
  const accepted=new Set<string>();const matched=new Set<string>();
  // A wall graph can contain out-and-back dangling edges. Never accept a
  // room whose boundary cannot be triangulated, even if its signed area is valid.
  const validRooms:PlanarRoom[]=[];
  for(const r of detected){
    const points=sanitizeRoomLoopV8016B11(r.points);
    if(!points||!valid(points)||!triangulateFloorRegionV54(points)){
      issues.push(`${r.id}:DETECTED_ROOM_TRIANGULATION_UNVERIFIED`);continue;
    }
    validRooms.push({...r,points,area:polygonAreaV67B(points)});
  }
  const isWallRoom=(s:ArchitecturalSpace)=>s.visible&&!isFloorVoidV73B(s)&&
    isWallDerivedSlabV8016B7(s)&&valid(s.boundary);
  const significant=(s:ArchitecturalSpace,r:PlanarRoom)=>approximateOverlapAreaV67B(s.boundary,r.points)>Math.max(.02,.03*Math.min(polygonAreaV67B(s.boundary),polygonAreaV67B(r.points)));
  const wallSpaces=saved.filter(isWallRoom);
  // Only reconstruct an unambiguous one-to-one room. Split/merge and authored
  // slab conflicts remain explicitly unresolved, never silently reassigned.
  const candidatesBySpace=new Map(wallSpaces.map(s=>[s.id,validRooms.filter(r=>significant(s,r))]));
  const ownersByRoom=new Map(validRooms.map(r=>[r.id,wallSpaces.filter(s=>significant(s,r))]));
  // Resolve only fully covered split/merge components. Partial overlaps may
  // represent a stale or incomplete wall graph: preserve them for review.
  const consumed=new Set<string>();
  const close=(a:number,b:number)=>Math.abs(a-b)<=Math.max(1e-6,1e-8*Math.max(a,b));
  const overlap=approximateOverlapAreaV67B;
  const disjoint=(ps:readonly Point2D[][])=>ps.every((p,i)=>ps.slice(i+1).every(q=>overlap(p,q)<1e-6));
  const protectedSpaces=saved.filter(s=>s.visible&&!isWallRoom(s)&&valid(s.boundary));
  const finishKey=(s:ArchitecturalSpace)=>JSON.stringify([s.kind,s.floor.materialId,s.floor.rotation,s.floor.scale,s.openToAbove??false]);
  const emit=(space:ArchitecturalSpace,room:PlanarRoom,id:string)=>{
    const boundary=[...room.points];
    regions.push({id,roomId:room.id,source:'saved',space:{...space,id,boundary},boundary,elevation,area:polygonAreaV67B(boundary)});
    matched.add(room.id);accepted.add(polygonKey(boundary));
  };
  for(const seed of wallSpaces){
    if(consumed.has(seed.id))continue;
    const rooms=candidatesBySpace.get(seed.id)??[];
    const exactCoverage=close(rooms.reduce((sum,r)=>sum+overlap(seed.boundary,r.points),0),polygonAreaV67B(seed.boundary));
    const narrowRetreat=rooms.length>1&&!exactCoverage&&singleEdgeRetreatV8016B6(seed.boundary,rooms.map(r=>r.points));
    if(rooms.length>1&&rooms.every(r=>ownersByRoom.get(r.id)?.length===1)&&
       disjoint(rooms.map(r=>r.points))&&
       (exactCoverage||narrowRetreat)&&
       rooms.every(r=>close(overlap(seed.boundary,r.points),polygonAreaV67B(r.points)))&&
       !rooms.some(r=>protectedSpaces.some(s=>overlap(s.boundary,r.points)>1e-6))){
      const ordered=[...rooms].sort((a,b)=>b.area-a.area||a.id.localeCompare(b.id));
      const ids=ordered.map((r,i)=>i===0?seed.id:`${seed.id}:split:${r.id}`);
      if(new Set(ids).size!==ids.length||ids.slice(1).some(id=>saved.some(s=>s.id===id)||regions.some(r=>r.id===id)))continue;
      ordered.forEach((r,i)=>emit(seed,r,ids[i]));consumed.add(seed.id);
      if(narrowRetreat)issues.push(`${seed.id}:SLAB_EDGE_RETREAT_RECONSTRUCTED`);continue;
    }
    if(rooms.length!==1)continue;
    const r=rooms[0],owners=ownersByRoom.get(r.id)??[];
    if(owners.length<2||owners.some(s=>consumed.has(s.id)||candidatesBySpace.get(s.id)?.length!==1)||
       !disjoint(owners.map(s=>s.boundary))||
       !owners.every(s=>finishKey(s)===finishKey(seed)&&close(overlap(s.boundary,r.points),polygonAreaV67B(s.boundary)))||
       !close(owners.reduce((sum,s)=>sum+overlap(s.boundary,r.points),0),polygonAreaV67B(r.points))||
       protectedSpaces.some(s=>overlap(s.boundary,r.points)>1e-6))continue;
    const primary=[...owners].sort((a,b)=>polygonAreaV67B(b.boundary)-polygonAreaV67B(a.boundary)||a.id.localeCompare(b.id))[0];
    emit(primary,r,primary.id);owners.forEach(s=>consumed.add(s.id));
  }
  for(const space of saved){
    if(consumed.has(space.id))continue;
    if(!space.visible||isFloorVoidV73B(space)||!SUPPORTED.has(space.kind))continue;
    if(!valid(space.boundary)){issues.push(`${space.id}:INVALID_FLOOR_BOUNDARY`);continue;}
    const key=polygonKey(space.boundary);
    if(accepted.has(key)){
      issues.push(`${space.id}:DUPLICATE_SAVED_FLOOR`);continue;
    }
    accepted.add(key);
    let boundary=space.boundary;
    // Explicit drawn slabs remain authored boundaries. A near-match to a wall
    // room must not silently snap back and discard a customer's vertex edit.
    if(isWallDerivedSlabV8016B7(space)){
      const candidates=validRooms.map(room=>{
        const over=approximateOverlapAreaV67B(space.boundary,room.points);
        return {room,over,ratio:over/Math.max(0.000001,Math.min(polygonAreaV67B(space.boundary),polygonAreaV67B(room.points)))};
      }).filter(x=>!matched.has(x.room.id)).sort((a,b)=>b.over-a.over);
      const top=candidates[0];
      const unique=top&&candidatesBySpace.get(space.id)?.length===1&&ownersByRoom.get(top.room.id)?.length===1;
      const authoredConflict=top&&saved.some(s=>s!==space&&s.visible&&valid(s.boundary)&&
        !isWallRoom(s)&&approximateOverlapAreaV67B(s.boundary,top.room.points)>.02);
      if(unique&&!authoredConflict){
        boundary=top.room.points;matched.add(top.room.id);
      } else if(top && top.over>Math.max(.02,polygonAreaV67B(space.boundary)*.03)){
        issues.push(`${space.id}:PARTIAL_SAVED_ROOM_OVERLAP`);
      } else if(validRooms.length){
        issues.push(`${space.id}:UNRESOLVED_WALL_FLOOR_BOUNDARY`);
      }
    }
    regions.push({id:space.id,source:'saved',space,boundary:[...boundary],elevation,area:polygonAreaV67B(boundary)});
  }
  for(const room of validRooms){
    if(matched.has(room.id))continue;
    const voids=saved.filter(s=>isFloorVoidV73B(s));
    const owners=regions.map(r=>r.boundary);
    const masks=[...owners,...voids.map(s=>s.boundary)];
    if(masks.some(p=>!valid(p)||!sanitizeRoomLoopV8016B11(p)||!triangulateFloorRegionV54(p))){
      issues.push(`${room.id}:FLOOR_REMAINDER_UNVERIFIED`);continue;
    }
    const touching=masks.filter(p=>overlap(p,room.points)>1e-8);
    let boundary=room.points;
    if(touching.length){
      const remainder=floorRemainderV8016B13(room.points,touching);
      if(remainder.kind==='empty')continue;
      if(remainder.kind!=='polygon'){
        issues.push(`${room.id}:FLOOR_REMAINDER_UNVERIFIED`);continue;
      }
      boundary=remainder.boundary;
      const a=polygonAreaV67B(boundary);
      if(Math.abs(overlap(boundary,room.points)-a)>1e-7||masks.some(p=>overlap(p,boundary)>1e-7)){
        issues.push(`${room.id}:FLOOR_REMAINDER_UNVERIFIED`);continue;
      }
      issues.push(`${room.id}:FLOOR_REMAINDER_RECONSTRUCTED`);
    }
    const generated:ArchitecturalSpace={id:`detected-${room.id}`,name:room.id,
      kind:'interior',boundary,elevation,visible:true,
      floor:{materialId:'oak-natural',rotation:0,scale:1}};
    if(regions.some(r=>r.id===generated.id)){issues.push(`${room.id}:FLOOR_REMAINDER_UNVERIFIED`);continue;}
    regions.push({id:generated.id,roomId:room.id,source:'detected',space:generated,boundary:[...boundary],
      elevation,area:polygonAreaV67B(boundary)});
  }
  for(const region of regions){
    const intent=slabOwnershipV8016B7(region.space);
    if(intent==='open-platform'||intent==='manual-slab'||intent==='exterior-platform'){
      const outside=outsideRoomUnionV8016B6(region.boundary,validRooms.map(r=>r.points));
      if(outside===null)issues.push(`${region.id}:AUTHORED_PLATFORM_GEOMETRY_UNVERIFIED`);
      // Authored intent does not certify structural support or collision parity.
      if(intent==='open-platform')issues.push(`${region.id}:OPEN_PLATFORM_SUPPORT_UNVERIFIED`);
    }
    if(!issues.some(i=>i===`${region.id}:PARTIAL_SAVED_ROOM_OVERLAP`||i===`${region.id}:UNRESOLVED_WALL_FLOOR_BOUNDARY`))continue;
    const outside=outsideRoomUnionV8016B6(region.boundary,validRooms.map(r=>r.points));
    if(outside===null)issues.push(`${region.id}:SLAB_PERIMETER_UNVERIFIED`);
    else if(outside>1e-5)issues.push(`${region.id}:SLAB_OUTSIDE_DETECTED_ROOMS_M2=${outside.toFixed(6)}`);
  }
  // Report competing slab owners without deleting either authored region.
  for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
    const a=regions[i],b=regions[j],common=overlap(a.boundary,b.boundary);
    if(common>1e-5)issues.push(`${a.id}:SLAB_OWNER_OVERLAP:${b.id}:M2=${common.toFixed(6)}`);
  }
  return {regions,issues};
}
