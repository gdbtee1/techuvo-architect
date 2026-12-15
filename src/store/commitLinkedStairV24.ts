// TECHUVO_LINKED_STAIR_COMMIT_V24
// Explicit one-transaction edit API for future AI / guided mode and 3D tools.
import {useArchitectStore} from './useArchitectStore';
import {reviewStairEditV24,calculateStairStepsV24,syncLinkedFloorOpeningsV24,type StairEditV24} from '../engine/geometry/linkedStairVoidsV24';
import {reviewStairPositionV23} from '../engine/geometry/stairPlacementV23';
export function commitLinkedStairEditV24(id:string,changes:StairEditV24){
  const state=useArchitectStore.getState(),plan=state.plan;
  const review=reviewStairEditV24(plan,id,changes);
  if(!review.ok)return review;
  const source=plan.levels?.find(l=>l.staircases?.some(s=>s.id===id));
  const stair=source?.staircases?.find(s=>s.id===id);
  const upper=plan.levels?.find(l=>l.id===stair?.destinationLevelId);
  if(!source||!upper||!stair)return {ok:false,errors:['STAIR_OR_LEVEL_MISSING'],warnings:[]};
  const count=calculateStairStepsV24(upper.elevation-source.elevation)!;
  const geometryChanged=['position','rotation','width','length','landingDepth','type'].some(k=>k in changes);
  const candidate={...stair,...changes,totalRise:upper.elevation-source.elevation,stepCount:geometryChanged?count.count:stair.stepCount};
  const draft={...plan,levels:(plan.levels??[]).map(l=>l.id===source.id?{
    ...l,staircases:l.staircases?.map(s=>s.id===id?candidate:s)
  }:l)};
  if(geometryChanged){
    const spatial=reviewStairPositionV23(draft,id,candidate.position,true);
    if(!spatial.ok)return {ok:false,errors:spatial.reasons,warnings:[...review.warnings,...spatial.warnings]};
  }
  useArchitectStore.setState(current=>{
    if(current.plan!==plan)return current; // reject stale concurrent changes
    return {...current,past:[...current.past,current.plan].slice(-50),future:[],
      plan:{...draft,levels:syncLinkedFloorOpeningsV24(draft.levels??[]),updatedAt:new Date().toISOString()}};
  });
  return review;
}
