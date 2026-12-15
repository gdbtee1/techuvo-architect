/** Read-only adapter connecting the immutable roof core to Techuvo's existing FloorPlan. */
import type { FloorPlan, Wall } from '../../types/architecture';
export type RoofContext = { walls: Wall[]; eaveHeight: number; levelId: string | null; levelElevation: number; warnings: string[] };
export function resolveRoofContext(plan: FloorPlan): RoofContext {
  const levels = (plan.levels ?? []).filter(level => level.walls.length > 0);
  const warnings: string[] = [];
  const usable = levels.filter(level => Number.isFinite(level.elevation) && Number.isFinite(level.height));
  if (usable.length !== levels.length) warnings.push('Some building levels have invalid elevations or heights');
  const highest = [...usable].sort((a,b) => (b.elevation + b.height) - (a.elevation + a.height))[0];
  if (highest) {
    const maxWallHeight = Math.max(0, ...highest.walls.map(w => Number.isFinite(w.height) ? w.height : 0));
    const eaveHeight = highest.elevation + Math.max(highest.height, maxWallHeight);
    if (eaveHeight <= highest.elevation) warnings.push('Roof-bearing level has no positive wall height');
    return { walls: highest.walls, eaveHeight, levelId: highest.id, levelElevation: highest.elevation, warnings };
  }
  const walls = plan.walls;
  return { walls, eaveHeight: Math.max(2.7, ...walls.map(w => Number.isFinite(w.height) ? w.height : 0)), levelId: null, levelElevation: 0, warnings };
}
