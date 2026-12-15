// TECHUVO_LINKED_STAIR_VOIDS_V24
import type {ArchitecturalStaircase} from "../../types/architecture";
// Canonical, undo-friendly destination-floor opening records for editable stairs.
// Spatial X,Y here maps to renderer X,Z. Geometry is in metres.
// A persistent polygon is saved for future exact polygon-boolean slabs; the
// current live V9/V11 slab/collider still uses its existing stair cutout.
export type V24Point = {x:number;y:number};
export type V24Bounds = {minX:number;maxX:number;minZ:number;maxZ:number};
export type V24Stair = {
  id:string; sourceLevelId:string; destinationLevelId:string;
  position:V24Point; rotation:number; width:number; length:number;
  totalRise:number; stepCount:number; landingDepth:number;
  type:string; visible?:boolean; assemblyVersion?:47;
};
export type FloorOpeningV24 = {
  id:string; staircaseId:string; sourceLevelId:string; destinationLevelId:string;
  kind:'stairwell'; source:'linked-stair-v24'|'linked-stair-v47'|'manual'|'imported'; polygon:V24Point[];
  bounds:V24Bounds; rotation:number; clearance:number;
};
export type V24Level = {
  id:string; elevation:number; staircases?:V24Stair[];
  floorOpenings?:FloorOpeningV24[];
};
export type V24Plan = {levels?:V24Level[]};
const round6=(x:number)=>Math.round(x*1e6)/1e6;
export function isCardinalV24(angle:number):boolean {
  if(!Number.isFinite(angle))return false;
  const nearest=Math.round(angle/90)*90;
  return Math.abs(angle-nearest)<1e-5;
}
export function outlineStairVoidV24(stair:V24Stair,clearance=0.12):FloorOpeningV24|null {
  if(stair.visible===false||stair.assemblyVersion===47)return null;
  if(!stair.id||!stair.sourceLevelId||!stair.destinationLevelId||stair.destinationLevelId===stair.sourceLevelId)return null;
  if(![stair.position.x,stair.position.y,stair.rotation,stair.width,stair.length,clearance].every(Number.isFinite))return null;
  if(stair.width<0.8||stair.length<1.5||clearance<0||clearance>0.5)return null;
  // Do not imply accurate footprints for L/U/spiral in the current legacy renderer.
  // Those need their actual flights, rotation, and landings fed into the boolean solver.
  if(stair.type!=='straight')return null;
  const w=stair.width/2+clearance;
  const l=stair.length/2+clearance;
  const r=-stair.rotation*Math.PI/180;
  const c=Math.cos(r),s=Math.sin(r);
  const polygon:[number,number][]=[[-w,-l],[w,-l],[w,l],[-w,l]];
  const points=polygon.map(([x,y])=>({
    x:round6(stair.position.x+x*c-y*s),
    y:round6(stair.position.y+x*s+y*c),
  }));
  const bounds:V24Bounds={
    minX:Math.min(...points.map(p=>p.x)), maxX:Math.max(...points.map(p=>p.x)),
    minZ:Math.min(...points.map(p=>p.y)), maxZ:Math.max(...points.map(p=>p.y)),
  };
  return {id:`stair-void:${stair.id}`,staircaseId:stair.id,
    sourceLevelId:stair.sourceLevelId,destinationLevelId:stair.destinationLevelId,
    kind:'stairwell',source:'linked-stair-v24',polygon:points,bounds,
    rotation:stair.rotation,clearance};
}
export function calculateStairStepsV24(rise:number,targetRiser=0.18):{count:number;riser:number}|null{
  if(!Number.isFinite(rise)||!Number.isFinite(targetRiser)||rise<=0||targetRiser<=0)return null;
  const count=Math.max(2,Math.ceil(rise/targetRiser));
  return {count,riser:rise/count};
}
// Rebuild the generated subset from staircases on the source level; retain
// manually authored openings. This is idempotent, and deletion clears stale voids.
export function syncLinkedFloorOpeningsV24<T extends V24Level>(levels:readonly T[]):T[]{
  const byDestination=new Map<string,FloorOpeningV24[]>();
  for(const level of levels){
    for(const stair of level.staircases??[]){
      if(stair.sourceLevelId!==level.id)continue;
      const upper=levels.find(l=>l.id===stair.destinationLevelId);
      if(!upper||upper.elevation<=level.elevation)continue;
      const hole=outlineStairVoidV24(stair);
      if(!hole)continue;
      const old=byDestination.get(upper.id)??[];
      if(old.some(h=>h.staircaseId===stair.id))continue;
      old.push(hole);byDestination.set(upper.id,old);
    }
  }
  return levels.map(level=>{
    const existing=(level.floorOpenings??[]).filter(h=>h.source!=='linked-stair-v24');
    const linked=byDestination.get(level.id)??[];
    const next=[...existing,...linked];
    if(JSON.stringify(level.floorOpenings??[])===JSON.stringify(next))return level;
    return {...level,floorOpenings:next};
  });
}
export type StairEditV24={position?:V24Point;rotation?:number;width?:number;length?:number;
  totalRise?:number;stepCount?:number;landingDepth?:number;type?:ArchitecturalStaircase['type'];
  railingLeft?:boolean;railingRight?:boolean};
export type ReviewV24={ok:boolean;errors:string[];warnings:string[];suggestedStepCount?:number};
export function reviewStairEditV24(plan:V24Plan,id:string,edit:StairEditV24):ReviewV24{
  const errors:string[]=[],warnings:string[]=[];
  let source:V24Level|undefined,stair:V24Stair|undefined;
  for(const level of plan.levels??[]){
    const match=level.staircases?.find(s=>s.id===id);
    if(match){source=level;stair=match;break;}
  }
  if(!stair||!source)return {ok:false,errors:['STAIR_NOT_FOUND'],warnings};
  const upper=plan.levels?.find(l=>l.id===stair!.destinationLevelId);
  if(!upper||upper.elevation<=source.elevation)errors.push('DESTINATION_LEVEL_MISSING');
  const rise=upper?upper.elevation-source.elevation:stair.totalRise;
  const count=calculateStairStepsV24(rise);
  if(!count)errors.push('INVALID_FLOOR_RISE');
  if(edit.totalRise!==undefined&&Math.abs(edit.totalRise-rise)>0.005)errors.push('TOTAL_RISE_LOCKED_TO_LEVEL_ELEVATIONS');
  if(edit.stepCount!==undefined&&count&&edit.stepCount!==count.count)errors.push('STEP_COUNT_IS_AUTOMATIC');
  const desired={...stair,...edit};
  if(![desired.position.x,desired.position.y,desired.rotation,desired.width,desired.length,desired.landingDepth].every(Number.isFinite))errors.push('NONFINITE_STAIR_DIMENSION');
  if(desired.width<0.8||desired.length<1.5||desired.landingDepth<0.9)errors.push('STAIR_DIMENSIONS_TOO_SMALL');
  // Custom stairs remain valid *stored* types, but changing their geometry stays blocked.
  // Arbitrary angle cutouts are saved as polygons but current slab cutter uses
  // an axis-aligned rectangular envelope. Don't allow over-cutting the house.
  const movesGeometry=['position','rotation','width','length','landingDepth','type'].some(k=>k in edit);
  if(movesGeometry && !isCardinalV24(desired.rotation))errors.push('ROTATED_BOOLEAN_NOT_YET_VALIDATED');
  if(movesGeometry && desired.type!=='straight')errors.push('NONSTRAIGHT_STAIR_PATH_NOT_YET_VALIDATED');
  // V15 curated cores have constructed upper partitions. V23 explicitly locks
  // their positions; don't bypass that protection via numeric property edits.
  if(movesGeometry&&upper?.floorOpenings?.some(h=>h.staircaseId===stair?.id&&h.source!=='linked-stair-v24'))
    errors.push('EXISTING_CUSTOM_FLOOR_OPENING_REQUIRES_REMODELING');
  if(count && (desired.length/(count.count-1))<0.28)
    warnings.push('TREAD_DEPTH_REVIEW_REQUIRED');
  if(rise>3.835&&desired.type==='straight')
    warnings.push('INTERMEDIATE_LANDING_OR_CODE_REVIEW_REQUIRED');
  if(upper && Math.abs(desired.totalRise-rise)>0.005)
    warnings.push('SAVED_STAIR_RISE_WILL_BE_NORMALIZED_TO_LEVELS');
  // Structural collision/landing acceptance remains in V23 and V10 and is
  // required in addition to this model-level validator.
  return {ok:errors.length===0,errors,warnings,suggestedStepCount:count?.count};
}
