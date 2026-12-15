import type {FloorRegionV67B} from '../geometry/floorRegionsV67B';
import {approximateOverlapAreaV67B} from '../geometry/floorRegionsV67B';
import {sanitizeRoomLoopV8016B11} from '../geometry/roomLoopV8016B11';
import {triangulateFloorRegionV54} from '../geometry/stairConstructionV54';
export const FLOOR_OVERLAP_EPS_V8016B12=1e-6; // square metres
export type FloorOwnershipFindingV8016B12={code:string;owner:string;message:string;overlapM2?:number};
/** Pre-cutout ownership rule: distinct slab owners must not claim the same area.
 * Never delete existing walkable surfaces. Cutouts are a separate assembly check. */
export function auditFloorOwnershipV8016B12(levelId:string,regions:readonly FloorRegionV67B[]):FloorOwnershipFindingV8016B12[]{
 const found:FloorOwnershipFindingV8016B12[]=[];
 const valid=regions.map(r=>{
  const p=sanitizeRoomLoopV8016B11(r.boundary);
  const ok=!!p&&!!triangulateFloorRegionV54(p)&&!!triangulateFloorRegionV54(r.boundary);
  if(!ok)found.push({code:'FLOOR_OWNERSHIP_UNVERIFIED',owner:JSON.stringify([levelId,r.id]),message:`Floor ${r.id} cannot be verified by the polygon solver.`});
  return ok;
 });
 for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
  if(!valid[i]||!valid[j])continue;
  const a=regions[i],b=regions[j];
  const overlapM2=approximateOverlapAreaV67B(a.boundary,b.boundary);
  if(overlapM2>FLOOR_OVERLAP_EPS_V8016B12){
   const ids=[a.id,b.id].sort();
   found.push({code:'FLOOR_OWNER_CONFLICT',owner:JSON.stringify([levelId,...ids]),overlapM2,message:`Floor owners ${ids.join(' and ')} claim ${overlapM2.toFixed(6)} m² of the same slab footprint before cutouts. Resolve ownership before printing.`});
  }
 }
 return found;
}
/** Existing conflicts remain errors for printing; improving an existing pair is permitted. */
export function floorConflictNotWorseV8016B12(before:readonly FloorOwnershipFindingV8016B12[],after:FloorOwnershipFindingV8016B12):boolean{
 if(after.code!=='FLOOR_OWNER_CONFLICT'||after.overlapM2===undefined)return false;
 return before.some(f=>f.code===after.code&&f.owner===after.owner&&f.overlapM2!==undefined&&after.overlapM2! <=f.overlapM2+FLOOR_OVERLAP_EPS_V8016B12);
}
