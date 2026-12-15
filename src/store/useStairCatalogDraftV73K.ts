/** Ephemeral proposal only. Never serialized into FloorPlan or passed to slab physics. */
import {create} from 'zustand';
import type {ArchitecturalStaircase} from '../types/architecture';

export type CatalogProposalV73K={planId:string;stair:ArchitecturalStaircase};
type CatalogDraftStateV73K={
 proposal:CatalogProposalV73K|null;
 setProposal:(proposal:CatalogProposalV73K|null)=>void;
 moveProposal:(position:{x:number;y:number})=>void;
};
export const useStairCatalogDraftV73K=create<CatalogDraftStateV73K>(set=>({
 proposal:null,
 setProposal:(proposal)=>set({proposal}),
 moveProposal:(position)=>set(state=>state.proposal?{proposal:{...state.proposal,stair:{
  ...state.proposal.stair,position:{...position}
 }}}:state),
}));
