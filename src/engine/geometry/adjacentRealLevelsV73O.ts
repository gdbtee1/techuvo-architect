/** Choose nearest higher real model level, independent of template ordering. */
export function nearestUpperLevelV73O<T extends {id:string;elevation:number;index?:number}>(
  levels:readonly T[], activeLevelId:string|null|undefined):T|null{
  const current=levels.find(l=>l.id===activeLevelId);
  if(!current||!Number.isFinite(current.elevation))return null;
  return levels.filter(l=>l.id!==current.id&&Number.isFinite(l.elevation)&&l.elevation>current.elevation+0.001)
    .sort((a,b)=>a.elevation-b.elevation||(a.index??0)-(b.index??0))[0]??null;
}
