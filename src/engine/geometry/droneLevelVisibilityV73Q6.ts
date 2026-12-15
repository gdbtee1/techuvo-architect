/** V73Q6 — read-only adjacent-level context for the real-material slab drone.
 * Only returns visibility/camera instructions. No persisted geometry or collider changes.
 */
export type DroneContextModeV73Q6 = 'target'|'above'|'below'|'both'|'all';
export type DroneLevelV73Q6={id:string;name:string;elevation:number;height?:number};
export type DroneContextV73Q6={
 targetId:string;targetName:string;targetElevation:number;
 aboveId:string|null;aboveName:string|null;aboveElevation:number|null;
 belowId:string|null;belowName:string|null;belowElevation:number|null;
 minY:number|null;maxY:number|null;
 hideSlabLevelId:string|null;hideCeilingLevelId:string|null;focusY:number;
};
const finite=(v:number)=>Number.isFinite(v);
function roomHeight(value:number|undefined){return value&&finite(value)&&value>0.5?Math.min(value,15):2.7;}
/** Protect against ambiguous duplicate elevations and invalid levels. */
export function resolveDroneContextV73Q6(levels:readonly DroneLevelV73Q6[],targetLevelId:string,mode:DroneContextModeV73Q6):DroneContextV73Q6|null {
 const ordered=levels.filter(level=>level.id&&finite(level.elevation)).slice()
   .sort((a,b)=>a.elevation-b.elevation||a.id.localeCompare(b.id));
 const index=ordered.findIndex(level=>level.id===targetLevelId);
 if(index<0)return null;
 const target=ordered[index];
 const find=(direction:-1|1)=>{
  for(let i=index+direction;i>=0&&i<ordered.length;i+=direction){
   if(Math.abs(ordered[i].elevation-target.elevation)>0.10)return ordered[i];
  }
  return null;
 };
 const upper=find(1),lower=find(-1);
 const includeAbove=(mode==='above'||mode==='both')&&!!upper;
 const includeBelow=(mode==='below'||mode==='both')&&!!lower;
 const ceilingOf=(level:DroneLevelV73Q6)=>level.elevation+Math.min(roomHeight(level.height)*.80,2.6);
 let minY:number|null=target.elevation-.35;
 let maxY:number|null=ceilingOf(target);
 if(includeAbove&&upper)maxY=ceilingOf(upper);
 if(includeBelow&&lower){minY=lower.elevation-.35;
  if(!includeAbove)maxY=target.elevation+.35; // show the actual lower room, not the full upper story
 }
 if(mode==='all'){minY=null;maxY=null;}
 const focusY=includeAbove&&includeBelow&&upper&&lower ? (upper.elevation+lower.elevation)/2
  : includeAbove&&upper ? (target.elevation+upper.elevation)/2
  : includeBelow&&lower ? (target.elevation+lower.elevation)/2
  : target.elevation;
 return {targetId:target.id,targetName:target.name,targetElevation:target.elevation,
  aboveId:upper?.id??null,aboveName:upper?.name??null,aboveElevation:upper?.elevation??null,
  belowId:lower?.id??null,belowName:lower?.name??null,belowElevation:lower?.elevation??null,
  minY,maxY,focusY,
  // Peeling is VISUAL ONLY. The collider remains the original authoritative slab.
  hideSlabLevelId:includeBelow?target.id:null,
  hideCeilingLevelId:includeBelow?lower!.id:null};
}
