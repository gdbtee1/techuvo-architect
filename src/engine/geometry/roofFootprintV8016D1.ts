import type { FloorPlan } from '../../types/architecture';
import { compileBuildingTopologyV30A } from './buildingTopologyV30A';
import { sanitizeRoomLoopV8016B11 } from './roomLoopV8016B11';
/** Read-only roof input contract. Centreline footprints, not final eave polygons. */
export function compileRoofFootprintV8016D1(plan: FloorPlan) {
  const topology = compileBuildingTopologyV30A(plan);
  const errors = topology.issues.filter(i => i.severity === 'error' || i.code === 'AMBIGUOUS_OCCUPANCY').map(i => `${i.levelId}:${i.code}`);
  const ids = new Set<string>();
  const levels = topology.levels.map(level => {
    if (ids.has(level.id) || !level.id) errors.push(`${level.id}:INVALID_LEVEL_ID`);
    ids.add(level.id);
    if (!Number.isFinite(level.elevation) || !Number.isFinite(level.height) || level.height <= 0) errors.push(`${level.id}:INVALID_LEVEL_DATUM`);
    if (!level.readyForRoof) errors.push(`${level.id}:UNVERIFIED_FOOTPRINT`);
    const rings = level.boundaries.map(ring => {
      const points = sanitizeRoomLoopV8016B11(ring.points);
      if (!points) errors.push(`${level.id}:${ring.id}:INVALID_RING`);
      return {...ring, points: points ?? []};
    });
    return {...level, boundaries: rings};
  });
  if (plan.activeLevelId && plan.levels?.length && !ids.has(plan.activeLevelId)) errors.push('UNKNOWN_ACTIVE_LEVEL');
  if (!topology.safeToCompileRoof || !levels.length) errors.push('UNVERIFIED_BUILDING_TOPOLOGY');
  return { accepted: errors.length === 0, errors: [...new Set(errors)], levels, issues: topology.issues, datum: 'wall-centreline' as const };
}
