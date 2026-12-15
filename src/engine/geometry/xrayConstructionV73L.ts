/** Read-only neighboring-level selection for construction X-ray. */
import type {BuildingLevel,FloorPlan} from '../../types/architecture';
export type XRayScopeV73L='below'|'above'|'all';
export function selectXRayLevelsV73L(plan:FloorPlan,scope:XRayScopeV73L):BuildingLevel[]{
 const levels=plan.levels??[];
 const active=levels.find(level=>level.id===plan.activeLevelId);
 if(!active)return [];
 // Order and identifiers come from the project rather than template indices.
 return levels.filter(level=>level.id!==active.id &&
  (scope==='all'||(scope==='below'?level.elevation<active.elevation:level.elevation>active.elevation)))
  .slice().sort((a,b)=>a.elevation-b.elevation||a.index-b.index);
}
