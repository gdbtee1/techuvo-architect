/** TECHUVO V73J — persistent, nonstructural stair-core design documents.
 * This module makes editing proposals durable without pretending the V73E
 * candidate polygons have been Boolean-unioned into a physical building.
 */
import type {FloorPlan} from '../../types/architecture';
import type {CoreSpecV73D} from './stairCorePlannerV73D';

export type SavedStairCoreDraftV73J = {
  version:'V73J';
  constructionStatus:'draft-only';
  id:string;
  updatedAt:string;
  spec:CoreSpecV73D;
};

const isFinitePositive=(value:number)=>Number.isFinite(value)&&value>0;
function validateSpec(spec:CoreSpecV73D,plan:FloorPlan):string|null{
  if(!spec||typeof spec.id!=='string'||spec.id.length<1||spec.id.length>120)return 'INVALID_DRAFT_ID';
  if(!Array.isArray(spec.levelIds)||spec.levelIds.length<2||spec.levelIds.length>128||
     spec.levelIds.some(id=>typeof id!=='string'||!id))return 'INVALID_LEVEL_IDS';
  if(new Set(spec.levelIds).size!==spec.levelIds.length)return 'DUPLICATE_CORE_LEVEL';
  const present=new Set((plan.levels??[]).map(level=>level.id));
  if(spec.levelIds.some(id=>!present.has(id)))return 'UNKNOWN_CORE_LEVEL';
  if(!spec.origin||![spec.origin.x,spec.origin.y,spec.rotationDegrees].every(Number.isFinite))
    return 'NONFINITE_CORE_PLACEMENT';
  if(![spec.flightWidth,spec.flightGap,spec.runLength,spec.turnLandingDepth,spec.frontLandingDepth]
      .every(isFinitePositive))return 'INVALID_CORE_DIMENSIONS';
  if(spec.targetRiserHeight!==undefined&&!isFinitePositive(spec.targetRiserHeight))return 'INVALID_RISER_HEIGHT';
  if(spec.minimumTreadDepth!==undefined&&!isFinitePositive(spec.minimumTreadDepth))return 'INVALID_TREAD_DEPTH';
  if(spec.reviewClearance!==undefined&&(!Number.isFinite(spec.reviewClearance)||spec.reviewClearance<0))
    return 'INVALID_REVIEW_CLEARANCE';
  return null;
}

/** Pure transaction: reject malformed payloads, do not mutate the original plan.
 * Deliberately does not add staircases, floorOpenings, BIM voids, or colliders. */
export function upsertStairCoreDraftV73J(
  plan:FloorPlan,spec:CoreSpecV73D,updatedAt:string,
):FloorPlan{
  const error=validateSpec(spec,plan);
  if(error)throw new Error(error);
  if(!Number.isFinite(Date.parse(updatedAt)))throw new Error('INVALID_DRAFT_TIMESTAMP');
  const prior=(plan.stairCoreDraftsV73J??[]).filter(item=>item&&typeof item.id==='string');
  if(prior.length>=64&&!prior.some(item=>item.id===spec.id))throw new Error('STAIR_CORE_DRAFT_LIMIT');
  const clonedSpec:CoreSpecV73D={...spec,
    origin:{...spec.origin},levelIds:[...spec.levelIds],
  };
  const record:SavedStairCoreDraftV73J={
    version:'V73J',constructionStatus:'draft-only',id:clonedSpec.id,
    updatedAt,spec:clonedSpec,
  };
  const entries=prior.filter(item=>item.id!==record.id);
  return {...plan,stairCoreDraftsV73J:[...entries,record],updatedAt};
}

export function removeStairCoreDraftV73J(plan:FloorPlan,id:string,updatedAt:string):FloorPlan{
  const before=(plan.stairCoreDraftsV73J??[]).filter(item=>item&&typeof item.id==='string');
  if(!before.some(item=>item.id===id))return plan;
  return {...plan,stairCoreDraftsV73J:before.filter(item=>item.id!==id),updatedAt};
}

/** Restored legacy JSON is untrusted. A saved draft may only be loaded when
 * it still references current levels and preserves the nonstructural contract. */
export function validSavedStairCoreDraftV73J(plan:FloorPlan,draft:SavedStairCoreDraftV73J):boolean{
  return !!draft&&draft.version==='V73J'&&draft.constructionStatus==='draft-only'&&
    draft.id===draft.spec?.id&&validateSpec(draft.spec,plan)===null;
}
