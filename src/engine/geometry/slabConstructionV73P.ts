/** V73P: one immutable level-slab decision for visual finish, structural mesh
 * and Rapier collider owners. The compiler never creates a second floor.
 *
 * Active arrays win during interactive editing; inactive levels use saved
 * level snapshots. Cutouts are reconciled by the existing V25 geometry path.
 */
import {floorWallMasksV8016B5} from './floorFinishBoundsV8016B5';
import type {Point2D,FloorPlan} from '../../types/architecture';
import type {PlanarRoom} from './planarRooms';
import {floorLevelInputsV8016B8} from './floorLevelInputsV8016B8';
import {type FloorRegionV67B} from './floorRegionsV67B';
import {compileLevelCutoutsV53, type LevelCutoutsV53} from './levelCutoutParityV53';
import {reconcileSlabCutoutsV25} from './stairSlabParityV25';
import {slabTopYV67,slabBottomYV67,finishedFloorYV67} from './verticalAssemblyV67';

export type LevelSlabAssemblyV73P=Readonly<{
  levelId:string;
  elevation:number;
  source:'live'|'snapshot'|'legacy'|'missing';
  regions:FloorRegionV67B[];
  finishMasks:Point2D[][];
  cutouts:LevelCutoutsV53;
  issues:string[];
  rejectedCutouts:string[];
  slabTopY:number;
  slabBottomY:number;
  finishedFloorY:number;
}>;

/** The only entry point for reading authored slab intent, regardless of owner.
 * A rejected cutout does NOT remove floor geometry: renderers still pass the
 * original cutouts to V25, which fails closed on overlaps or invalid polygons.
 */
export function compileLevelSlabAssemblyV73P(
  plan:FloorPlan,levelId:string,detectedRooms?:readonly PlanarRoom[],
):LevelSlabAssemblyV73P {
  const level=plan.levels?.find(l=>l.id===levelId);
  const legacy=!(plan.levels?.length) && levelId==='legacy';
  const elevation=level?.elevation??0;
  const empty:LevelCutoutsV53={legacy:[],linked:[],ignored:[]};
  if(!level&&!legacy)return {
    levelId,elevation,source:'missing',regions:[],finishMasks:[],cutouts:empty,
    issues:[`LEVEL_NOT_FOUND:${levelId}`],rejectedCutouts:[],
    slabTopY:slabTopYV67(elevation),slabBottomY:slabBottomYV67(elevation),
    finishedFloorY:finishedFloorYV67(elevation),
  };
  const input=floorLevelInputsV8016B8(plan,levelId)!;
  // Always resolve from canonical walls; retain optional parameter for API compatibility.
  void detectedRooms;
  const resolved=input.resolved;
  const cutouts=legacy?empty:compileLevelCutoutsV53(plan,levelId);
  const reconciled=reconcileSlabCutoutsV25(cutouts.legacy,cutouts.linked);
  return {
    levelId,elevation,source:input.source,
    regions:resolved.regions,finishMasks:floorWallMasksV8016B5(input.walls,input.openings??[]),cutouts,
    issues:[...resolved.issues,...cutouts.ignored,...reconciled.blocked],
    rejectedCutouts:reconciled.blocked,
    slabTopY:slabTopYV67(elevation),slabBottomY:slabBottomYV67(elevation),
    finishedFloorY:finishedFloorYV67(elevation),
  };
}
