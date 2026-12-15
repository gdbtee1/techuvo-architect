import { detectPlanarRooms } from "../engine/geometry/planarRooms";
import {nextUnobstructedLevelDatumV67,copiedLevelHeightV67} from "../engine/geometry/verticalAssemblyV67";
import type { Wall, Point2D } from "../types/architecture";

export type LevelCreationModeV63 = "blank" | "exterior" | "all";

import type {
  BuildingLevel,
  FloorPlan,
} from "../types/architecture";

export function getLevelName(index: number): string {
  if (index === 0) return "Ground Floor";
  if (index === 1) return "Second Floor";
  if (index === 2) return "Third Floor";

  return `Level ${index + 1}`;
}

export function createBuildingLevel(
  index: number,
  elevation: number,
  height = 2.8,
): BuildingLevel {
  return {
    id: crypto.randomUUID(),
    name: getLevelName(index),
    index,
    elevation,
    height,
    walls: [],
    openings: [],
    sceneObjects: [],
  };
}

export function normalizeBuildingPlan(
  plan: FloorPlan,
): FloorPlan {
  if (plan.levels?.length) {
    const activeLevel = plan.levels.find(
      (level) => level.id === plan.activeLevelId
    ) ?? plan.levels[0];

    return {
      ...plan,
      levels: plan.levels,
      activeLevelId: activeLevel.id,
      walls: activeLevel.walls,
      openings: activeLevel.openings,
      sceneObjects: activeLevel.sceneObjects,
      spaces: activeLevel.spaces,
    };
  }

  const groundFloor: BuildingLevel = {
    ...createBuildingLevel(0, 0),
    walls: plan.walls,
    openings: plan.openings,
    sceneObjects: plan.sceneObjects ?? [],
    spaces: plan.spaces,
  };

  return {
    ...plan,
    levels: [groundFloor],
    activeLevelId: groundFloor.id,
    walls: groundFloor.walls,
    openings: groundFloor.openings,
    sceneObjects: groundFloor.sceneObjects,
    spaces: groundFloor.spaces,
  };
}

export function synchronizeActiveLevel(
  plan: FloorPlan,
): FloorPlan {
  // For a legacy single-floor project, initialize the level model.
  if (!plan.levels?.length) {
    return normalizeBuildingPlan(plan);
  }

  const activeId = plan.activeLevelId ?? plan.levels[0].id;

  // The top-level arrays are the live editor's authoritative geometry.
  // Never overwrite them from an older level snapshot.
  const levels = plan.levels.map((level) => {
    if (level.id !== activeId) return level;

    if (
      level.walls === plan.walls &&
      level.openings === plan.openings &&
      level.sceneObjects === plan.sceneObjects &&
      level.spaces === plan.spaces
    ) {
      return level;
    }

    return {
      ...level,
      walls: plan.walls,
      openings: plan.openings,
      sceneObjects: plan.sceneObjects,
      spaces: plan.spaces,
    };
  });

  return {
    ...plan,
    activeLevelId: activeId,
    levels,
  };
}

function inPolygon(p:Point2D,poly:readonly Point2D[]){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
/** Perimeter edges separate room-filled area from the outdoors. Internal
 * partitions have walkable region on both sides, so they are not copied. */
export function exteriorWallsV63(walls:readonly Wall[]):Wall[]{
  const regions=detectPlanarRooms([...walls]).filter(room=>room.area>=0.2);
  if (!regions.length) return [];
  const inside=(p:Point2D)=>regions.some(r=>inPolygon(p,r.points));
  return walls.filter(w=>{
    const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,len=Math.hypot(dx,dy);
    if(len<0.1)return false;
    const mid={x:(w.start.x+w.end.x)/2,y:(w.start.y+w.end.y)/2};
    const step=Math.min(0.18,len*0.15);
    const normal={x:-dy/len*step,y:dx/len*step};
    return inside({x:mid.x+normal.x,y:mid.y+normal.y})!==inside({x:mid.x-normal.x,y:mid.y-normal.y});
  });
}

export function addBuildingLevel(
  plan: FloorPlan,
  mode: LevelCreationModeV63 = "blank",
): FloorPlan {
  const current = synchronizeActiveLevel(plan);
  const levels = current.levels ?? [];

  const nextIndex = Math.max(
    -1,
    ...levels.map((level) => level.index)
  ) + 1;

  // V67: do not place the next story inside tall walls of the levels below.
  // Existing saved story elevations and deliberate tall walls are not changed.
  const highestElevation = nextUnobstructedLevelDatumV67(levels);

const previous=levels.reduce((best,level)=>level.elevation>best.elevation?level:best,levels[0]);
const sources=mode==="all" ? previous.walls : mode==="exterior" ? exteriorWallsV63(previous.walls) : [];
// Never silently create an empty duplicate when exterior geometry is invalid.
if (mode==="exterior" && !sources.length) return current;
const ids=new Map(sources.map(w=>[w.id,crypto.randomUUID()]));
const copyWalls=sources.map(w=>({...w,id:ids.get(w.id)!,
  start:{...w.start},end:{...w.end},
  curveControl:w.curveControl?{...w.curveControl}:undefined}));
const copyOpenings=previous.openings.filter(o=>ids.has(o.wallId)).map(o=>({
  ...o,id:crypto.randomUUID(),wallId:ids.get(o.wallId)!,
}));
const nextLevel = {
  ...createBuildingLevel(nextIndex, highestElevation,
    copiedLevelHeightV67(copyWalls)),
  walls:copyWalls,
  openings:copyOpenings,
  // A copied interior layout can preserve its material assignments.
  // Exterior-only creation gets fresh detected floor regions.
  spaces:mode==="all" ? (previous.spaces??[]).filter(s=>s.visible &&
    (s.kind==="interior" || s.kind==="garage")).map(space=>({
      ...space,id:crypto.randomUUID(),elevation:highestElevation,
      boundary:space.boundary.map(pt=>({...pt})),
      floor:{...space.floor},
    })) : [],
};

return {
    ...current,
    levels: [...levels, nextLevel],
    activeLevelId: nextLevel.id,
    walls: nextLevel.walls,
    openings: nextLevel.openings,
    sceneObjects: nextLevel.sceneObjects,
    spaces: nextLevel.spaces,
    updatedAt: new Date().toISOString(),
  };
}

export function switchBuildingLevel(
  plan: FloorPlan,
  levelId: string,
): FloorPlan {
  const current = synchronizeActiveLevel(plan);

  const target = current.levels?.find(
    (level) => level.id === levelId
  );

  if (!target) return current;

  return {
    ...current,
    activeLevelId: target.id,
    walls: target.walls,
    openings: target.openings,
    sceneObjects: target.sceneObjects,
    spaces: target.spaces,
  };
}
