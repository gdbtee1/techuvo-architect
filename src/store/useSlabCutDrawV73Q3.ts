/** An ephemeral, non-persisted 3D tracing session. No physics or plan changes. */
import {create} from 'zustand';
import type {Point2D} from '../types/architecture';
import {appendCutPointV73Q3,moveCutPointV73Q3,type SlabCutSurfaceV73Q3} from '../engine/geometry/slabCut3DV73Q3';
export type SlabCutDraftV73Q3={planId:string;sourceLevelId:string;targetLevelId:string;
 source:SlabCutSurfaceV73Q3;points:Point2D[];review:boolean;
 view:'plan'|'3d'; tool:'rectangle'|'polygon'; selectedExistingId:string|null};
type State={draft:SlabCutDraftV73Q3|null;
 begin:(draft:Omit<SlabCutDraftV73Q3,'points'|'review'|'view'|'tool'|'selectedExistingId'>)=>void;
 add:(point:Point2D)=>void;move:(index:number,point:Point2D)=>void;
 undoPoint:()=>void;review:()=>void;continueDrawing:()=>void;cancel:()=>void;
 setView:(view:'plan'|'3d')=>void; setTool:(tool:'rectangle'|'polygon')=>void;
 setRectangle:(points:Point2D[])=>void; selectExisting:(id:string|null)=>void;};
export const useSlabCutDrawV73Q3=create<State>(set=>({
 draft:null,
 begin:draft=>set({draft:{...draft,points:[],review:false,view:'3d',tool:'rectangle',selectedExistingId:null}}),
 add:point=>set(s=>({draft:s.draft&&!s.draft.review?
  {...s.draft,points:appendCutPointV73Q3(s.draft.points,point)}:s.draft})),
 move:(index,point)=>set(s=>({draft:s.draft?{
  ...s.draft,points:moveCutPointV73Q3(s.draft.points,index,point),review:false}:null})),
 undoPoint:()=>set(s=>({draft:s.draft?{
  ...s.draft,points:s.draft.tool==='rectangle'?[]:s.draft.points.slice(0,-1),review:false}:null})),
 review:()=>set(s=>({draft:s.draft&&s.draft.points.length>=3?{...s.draft,review:true}:s.draft})),
 continueDrawing:()=>set(s=>({draft:s.draft?{...s.draft,review:false}:null})),
 setView:view=>set(s=>({draft:s.draft?{...s.draft,view}:null})),
 setTool:tool=>set(s=>({draft:s.draft?{...s.draft,tool,points:[],review:false,selectedExistingId:null}:null})),
 setRectangle:points=>set(s=>({draft:s.draft?{...s.draft,points:points.map(p=>({...p})),review:false}:null})),
 selectExisting:selectedExistingId=>set(s=>({draft:s.draft?{...s.draft,selectedExistingId}:null})),
 cancel:()=>set({draft:null}),
}));
