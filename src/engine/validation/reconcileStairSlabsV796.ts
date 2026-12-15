/** Techuvo V79.6 — bounded, deterministic stair-to-slab reconciliation.
 *
 * Operates on ONE authored stair. The only model fields it can update are that
 * stair's level-derived rise/count and its own generated stairwell openings.
 * User-authored manual/imported openings and other stairs' geometry are untouched.
 * Does not prove stair headroom, roof support, loads, egress or code compliance.
 */
import type {ArchitecturalStaircase, BuildingLevel, FloorPlan} from '../../types/architecture';
import type {FloorOpeningV24} from '../geometry/linkedStairVoidsV24';
import {outlineStairVoidV24} from '../geometry/linkedStairVoidsV24';
import {compileStairConstructionV54} from '../geometry/stairConstructionV54';

export type StairReconciliationResultV796 =
  | {ok:true;plan:FloorPlan;changed:boolean;updatedOpenings:number;code:'RECONCILED'|'UNCHANGED'}
  | {ok:false;plan:FloorPlan;changed:false;updatedOpenings:0;code:string;message:string};
const TOL=0.005;
const LINKED=(o:FloorOpeningV24)=>o.source==='linked-stair-v24'||o.source==='linked-stair-v47';
const stamp=(value:unknown)=>JSON.stringify(value);
function fail(plan:FloorPlan,code:string,message:string):StairReconciliationResultV796{
  return {ok:false,plan,changed:false,updatedOpenings:0,code,message};
}
function validIds(levels:readonly BuildingLevel[]):boolean{
  return new Set(levels.map(l=>l.id)).size===levels.length;
}
/**
 * Must run BEFORE candidate validation and the single history commit.
 * mode='delete' is used only after removing the saved staircase from levels.
 * Unrelated old defects are not repaired or erased as a side effect.
 */
export function reconcileStairSlabsV796(
  candidate:FloorPlan, stairId:string, mode:'upsert'|'delete'='upsert',
):StairReconciliationResultV796{
  if(!stairId)return fail(candidate,'STAIR_ID_REQUIRED','Cannot reconcile a staircase without its saved ID.');
  const levels=candidate.levels;
  if(!levels?.length||!validIds(levels))
    return fail(candidate,'LEVEL_REGISTRY_INVALID','Building levels are missing or have duplicate identifiers.');
  const owners=levels.flatMap(level=>(level.staircases??[]).filter(s=>s.id===stairId).map(stair=>({level,stair})));
  if(owners.length>1)return fail(candidate,'DUPLICATE_STAIR_OWNER',`Stair ${stairId} has multiple source-level owners.`);
  if(mode==='delete'&&owners.length)return fail(candidate,'STAIR_STILL_PRESENT','Delete the staircase from the candidate before reconciling its openings.');
  if(mode==='upsert'&&!owners.length)return fail(candidate,'STAIR_NOT_FOUND','The proposed staircase is missing from the candidate.');
  const own=owners[0];
  let rebuilt:FloorOpeningV24[]=[];
  let revised:ArchitecturalStaircase|undefined;
  if(mode==='upsert'&&own){
    const {level:source,stair}=own;
    if(stair.sourceLevelId!==source.id)return fail(candidate,'STAIR_OWNER_MISMATCH','The staircase source level does not match its saved owner.');
    const destination=levels.find(l=>l.id===stair.destinationLevelId);
    if(!destination)return fail(candidate,'STAIR_DESTINATION_MISSING','The staircase destination level does not exist.');
    const rise=destination.elevation-source.elevation;
    if(!Number.isFinite(rise)||rise<=TOL)return fail(candidate,'STAIR_RISE_INVALID','The staircase destination must be above its source level.');
    // Do not modify an invisible stair or fabricate a new floor opening for it.
    revised={...stair,totalRise:rise,stepCount:Math.max(2,Math.ceil(rise/0.18))};
    if(stair.visible!==false){
      if(stair.assemblyVersion===47){
        const build=compileStairConstructionV54(revised,source,destination);
        if(build.issues.length || !build.openings.length)
          return fail(candidate,'STAIR_ASSEMBLY_UNRESOLVED',`Stair ${stair.name} cannot generate a complete cutout: ${build.issues.join(', ')||'no opening polygon'}.`);
        rebuilt=build.openings;
      }else if(stair.type==='straight'){
        const opening=outlineStairVoidV24(revised);
        if(!opening)return fail(candidate,'STAIR_CUTOUT_UNRESOLVED',`Straight stair ${stair.name} cannot generate a valid cutout.`);
        rebuilt=[opening];
      }else {
        // Legacy custom/L/U/spiral stairs do not have a proven V24 polygon.
        // Never delete their existing authored void or invent a rectangular cutout.
        const hasLinked=levels.some(l=>(l.floorOpenings??[]).some(o=>o.staircaseId===stairId&&LINKED(o)));
        if(hasLinked)return fail(candidate,'UNSUPPORTED_LEGACY_STAIR','This legacy non-straight staircase needs its cutout reviewed before structural editing.');
      }
    }
  }
  const resultLevels=levels.map(level=>{
    const keep=(level.floorOpenings??[]).filter(o=>o.staircaseId!==stairId||!LINKED(o));
    const attached=mode==='upsert'&&own?.stair.destinationLevelId===level.id?rebuilt:[];
    const nextOpenings=[...keep,...attached];
    const nextStairs=mode==='upsert'&&own?.level.id===level.id && revised?
      (level.staircases??[]).map(s=>s.id===stairId?revised!:s):(level.staircases??[]);
    const sameOpenings=stamp(nextOpenings)===stamp(level.floorOpenings??[]);
    const sameStairs=stamp(nextStairs)===stamp(level.staircases??[]);
    return sameOpenings&&sameStairs?level:{...level,
      ...(sameOpenings?{}:{floorOpenings:nextOpenings}),
      ...(sameStairs?{}:{staircases:nextStairs})};
  });
  const changed=resultLevels.some((level,i)=>level!==levels[i]);
  return {ok:true,plan:changed?{...candidate,levels:resultLevels}:candidate,
    changed,updatedOpenings:rebuilt.length,code:changed?'RECONCILED':'UNCHANGED'};
}
