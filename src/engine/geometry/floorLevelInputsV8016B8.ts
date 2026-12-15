import type {FloorPlan} from '../../types/architecture';
import {detectPlanarRooms} from './planarRooms';
import {resolveFloorRegionsV67B} from './floorRegionsV67B';
/** Shared authoritative input for floor rendering, collisions and terrain. */
export function floorLevelInputsV8016B8(plan:FloorPlan,levelId:string){
 const level=plan.levels?.find(l=>l.id===levelId);
 const legacy=!plan.levels?.length&&levelId==='legacy';
 if(!level&&!legacy)return null;
 const live=legacy||levelId===plan.activeLevelId;
 const walls=live?plan.walls:(level?.walls??[]);
 const spaces=live?(plan.spaces??[]):(level?.spaces??[]);
 const openings=live?plan.openings:(level?.openings??[]);
 const elevation=level?.elevation??0;
 return {walls,spaces,openings,elevation,source:legacy?'legacy' as const:live?'live' as const:'snapshot' as const,
  resolved:resolveFloorRegionsV67B(detectPlanarRooms(walls),spaces,elevation)};
}
