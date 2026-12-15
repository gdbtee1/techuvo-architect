/** V73H read-only adapter. Source is the same accepted region resolver and
 * level cutout compiler consumed by the existing 3D/physics floor owners. */
import type {FloorPlan} from '../../types/architecture';
import {detectPlanarRooms} from './planarRooms';
import {resolveFloorRegionsV67B} from './floorRegionsV67B';
import {compileLevelCutoutsV53} from './levelCutoutParityV53';
import type {LevelEvidenceV73H} from './stairCoreCommitGateV73H';
export function collectStairCoreLevelEvidenceV73H(plan:FloorPlan):LevelEvidenceV73H[]{
  return (plan.levels??[]).map(level=>{
    const active=level.id===plan.activeLevelId;
    const walls=active?plan.walls:level.walls;
    const spaces=active?(plan.spaces??[]):(level.spaces??[]);
    const regions=resolveFloorRegionsV67B(detectPlanarRooms(walls),spaces,level.elevation);
    const cuts=compileLevelCutoutsV53(plan,level.id);
    return {levelId:level.id,
      floorRegions:regions.regions.map(r=>({id:r.id,polygon:r.boundary.map(p=>({...p}))})),
      linkedCuts:cuts.linked.map(h=>({id:h.id,polygon:h.polygon.map(p=>({...p}))})),
      legacyCuts:cuts.legacy.map(r=>({...r})),
      floorResolutionIssues:regions.issues,
      ignoredCuts:cuts.ignored};
  });
}
