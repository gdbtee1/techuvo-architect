/** V73N: select the closest REAL lower level by elevation, independent of templates.
 * The consumer renders existing PBR materials; this helper does not generate geometry.
 */
export type LevelReferenceV73N = {id:string;elevation:number;index?:number;name?:string};
export function nearestLowerLevelV73N<T extends LevelReferenceV73N>(
  levels:readonly T[],activeLevelId:string|null|undefined):T|null{
  const active=levels.find(level=>level.id===activeLevelId);
  if(!active||!Number.isFinite(active.elevation))return null;
  return levels.filter(level=>level.id!==active.id&&Number.isFinite(level.elevation)&&
    level.elevation<active.elevation-0.001)
    .sort((a,b)=>b.elevation-a.elevation||(b.index??0)-(a.index??0))[0]??null;
}
