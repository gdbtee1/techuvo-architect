// TECHUVO_STAIR_PLACEMENT_COMMIT_V23
// A single undoable Zustand transaction. No partial invalid move is committed.
import { useArchitectStore } from "./useArchitectStore";
import {syncLinkedFloorOpeningsV24} from "../engine/geometry/linkedStairVoidsV24";
import { relocateStairAssemblyV23, reviewStairPositionV23, type P23 } from "../engine/geometry/stairPlacementV23";
export function commitStairPlacementV23(stairId:string,position:P23){
 const snapshot=useArchitectStore.getState().plan;
 const review=reviewStairPositionV23(snapshot,stairId,position);
 if(!review.ok) return review;
 useArchitectStore.setState(state=>{
   const next=relocateStairAssemblyV23(state.plan,stairId,position);
   if(!next||next===state.plan)return state;
   return {...state,
     past:[...state.past,state.plan].slice(-50),future:[],
     plan:{...next,levels:syncLinkedFloorOpeningsV24(next.levels??[]),updatedAt:new Date().toISOString()}
   };
 });
 return review;
}
