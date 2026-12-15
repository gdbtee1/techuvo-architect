/** Ephemeral slab cut outline. Never physical until explicit Apply and validation. */
import {create} from 'zustand';
import type {Point2D} from '../types/architecture';
type SlabCutPreview={planId:string;levelId:string;footprint:Point2D[];mode?:'rectangle'|'polygon'};
type State={proposal:SlabCutPreview|null;setProposal:(p:SlabCutPreview|null)=>void};
export const useSlabOpeningDraftV73K=create<State>(set=>({proposal:null,setProposal:(proposal)=>set({proposal})}));
