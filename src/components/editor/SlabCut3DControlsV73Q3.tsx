/** V73Q3 authoring from an actual ceiling or structural slab selection.
 * It only previews an opening until the shared V73K validated transaction runs.
 */
import {useMemo,useState} from 'react';
import {useArchitectStore} from '../../store/useArchitectStore';
import {useSlabCutDrawV73Q3} from '../../store/useSlabCutDrawV73Q3';
import {cutTargetV73Q3,validCutSessionV73Q3,type SlabCutSurfaceV73Q3} from '../../engine/geometry/slabCut3DV73Q3';
import {reviewSlabOpeningV73K} from '../../engine/geometry/manualSlabEditV73K';
import {synchronizeActiveLevel} from '../../utils/buildingLevels';
const style={padding:'8px 10px',border:'1px solid #9fc2c9',borderRadius:0,
 background:'#fff',color:'#17434c',cursor:'pointer'} as const;
export default function SlabCut3DControlsV73Q3({levelId,source}:{levelId:string;source:SlabCutSurfaceV73Q3}){
 const plan=useArchitectStore(s=>s.plan);
 const checkedPlan=useMemo(()=>synchronizeActiveLevel(plan),[plan]);
 const upsert=useArchitectStore(s=>s.upsertManualSlabOpeningV73K);
 const remove=useArchitectStore(s=>s.deleteManualSlabOpeningV73K);
 const draft=useSlabCutDrawV73Q3(s=>s.draft);
 const begin=useSlabCutDrawV73Q3(s=>s.begin);
 const review=useSlabCutDrawV73Q3(s=>s.review);
 const continueDrawing=useSlabCutDrawV73Q3(s=>s.continueDrawing);
 const undoPoint=useSlabCutDrawV73Q3(s=>s.undoPoint);
 const cancel=useSlabCutDrawV73Q3(s=>s.cancel);
 const setView=useSlabCutDrawV73Q3(s=>s.setView);
 const setTool=useSlabCutDrawV73Q3(s=>s.setTool);
 const selectExisting=useSlabCutDrawV73Q3(s=>s.selectExisting);
 const [selectedSavedCut,setSelectedSavedCut]=useState('');
 const target=useMemo(()=>cutTargetV73Q3(plan,levelId,source),[plan,levelId,source]);
 const current=!!draft&&draft.planId===plan.id&&draft.sourceLevelId===levelId&&draft.source===source;
 const other=!!draft&&!current;
 const saved=(plan.bimV65?.manualSlabVoidsV66??[]).filter(v=>v.targetLevelId===target?.targetLevelId);
 const selectedSaved=current?draft?.selectedExistingId??'':selectedSavedCut;
 const existingCut=saved.find(v=>v.id===selectedSaved);
 const errors=useMemo(()=>current&&draft&&draft.points.length>=3?
   reviewSlabOpeningV73K(checkedPlan,draft.targetLevelId,draft.points):[],[checkedPlan,current,draft]);
 const valid=!!(current&&draft?.review&&draft.points.length>=3&&errors.length===0&&
  validCutSessionV73Q3(plan,levelId,draft.targetLevelId,source));
 const [message,setMessage]=useState('');
 function apply(){
  const d=useSlabCutDrawV73Q3.getState().draft;
  const state=useArchitectStore.getState();
  const selection=state.selectedBuildingSurfaceV44;
  if(!d||!d.review||d.planId!==state.plan.id||!selection||
     selection.kind!==d.source||selection.levelId!==d.sourceLevelId||
     !validCutSessionV73Q3(state.plan,d.sourceLevelId,d.targetLevelId,d.source)){
    setMessage('Selection or level changed. Cancel the draft and start again.');return;
  }
  const issues=reviewSlabOpeningV73K(synchronizeActiveLevel(state.plan),d.targetLevelId,d.points);
  if(issues.length){setMessage('Cut rejected: '+issues.join(' · '));return;}
  const id=upsert({targetLevelId:d.targetLevelId,footprint:d.points,purpose:'opening'});
  if(!id){setMessage('Shared construction validation rejected this cut.');return;}
  cancel();setMessage('Validated structural opening applied · Undo available. To reopen the floor later, select the saved opening below and restore it.');
 }
 return <section style={{display:'grid',gap:8,borderTop:'1px solid #b5d6dc',paddingTop:10}}>
  <strong>Slab Carve · Real-Context Drone + Plan</strong>
  {target?<div style={{fontSize:11,color:'#52747d'}}>
   {source==='ceiling'?`Ceiling below → Cut slab on ${plan.levels?.find(l=>l.id===target.targetLevelId)?.name??'upper level'}`:
    `Cut the selected slab · ${plan.levels?.find(l=>l.id===target.targetLevelId)?.name??'this level'}`}
  </div>:<span style={{fontSize:11,color:'#9f5144'}}>
    {source==='ceiling'?'No upper structural level exists above this ceiling.':'Selected slab level not found.'}
  </span>}
  {!current?<button type="button" style={{...style,background:'#c9f4f7'}}
    disabled={!target||other} onClick={()=>{
      if(!target)return;
      begin({planId:plan.id,sourceLevelId:target.sourceLevelId,
        targetLevelId:target.targetLevelId,source});setMessage('');
    }}>Open Drone Slab Carve · {source==='ceiling'?'ceiling':'slab'}</button>:<>
   <div style={{fontSize:11,color:'#466e7a'}}>The drone opens on the real-material building. Change to Precision plan for measured edits; the walkthrough character stays in place.</div>
   <div style={{display:'flex',gap:6}}>
    <button type="button" style={{...style,flex:1,background:draft.view==='plan'?'#c9f4f7':'#fff'}} onClick={()=>setView('plan')}>Precision plan</button>
    <button type="button" style={{...style,flex:1,background:draft.view==='3d'?'#c9f4f7':'#fff'}} onClick={()=>setView('3d')}>3D drone</button>
   </div>
   <div style={{display:'flex',gap:6}}>
    <button type="button" disabled={draft.review} style={{...style,flex:1,background:draft.tool==='rectangle'?'#d6f0f1':'#fff'}} onClick={()=>setTool('rectangle')}>Rectangle · drag</button>
    <button type="button" disabled={draft.review} style={{...style,flex:1,background:draft.tool==='polygon'?'#d6f0f1':'#fff'}} onClick={()=>setTool('polygon')}>Polygon · points</button>
   </div>
   <div style={{fontSize:11,color:'#466e7a'}}>{draft.view==='plan'? 'WASD pans the overhead camera, scroll zooms, and dragging controls the shape.': 'In Drone View, WASD pans, right-drag orbits, and wheel zooms. Drag rectangles on the slab or trace polygon points; switch to plan for exact alignment.'} Only Apply changes the floor.</div>
   <div style={{fontSize:11}}>{draft.points.length} / 16 corners · {draft.review?'Preview ready for validation':'Drawing outline'}</div>
   {draft.review? <>
    <div style={{fontSize:11,color:errors.length?'#a83f35':'#257663'}}>
      {errors.length?`Invalid cut: ${errors.join(' · ')}`:'Valid convex cut · Preview only'}</div>
    <button type="button" style={{...style,background:valid?'#c2f2ea':'#e3e9e9'}} disabled={!valid} onClick={apply}>Apply structural cut</button>
    <button type="button" style={style} onClick={continueDrawing}>Add more corners</button>
   </> : <button type="button" style={{...style,background:'#d9f6fa'}}
       disabled={draft.points.length<3} onClick={review}>Finish outline · Preview</button>}
   <div style={{display:'flex',gap:6}}>
     <button type="button" style={{...style,flex:1}} disabled={!draft.points.length} onClick={undoPoint}>{draft.tool==='rectangle'?'Clear rectangle':'Undo last corner'}</button>
     <button type="button" style={{...style,flex:1}} onClick={()=>{cancel();setMessage('');}}>Cancel cut</button>
   </div>
  </>}
  {other&&<div role="status" style={{fontSize:11,color:'#a95a41'}}>Another slab cut is in progress. Finish or cancel it before starting a different cut. <button type="button" style={style} onClick={cancel}>Cancel other draft</button></div>}
  {target&&<div style={{display:'grid',gap:7,borderTop:'1px solid #c5d7db',paddingTop:9}}>
   <strong>Existing structural openings</strong>
   <div style={{fontSize:11,color:'#5d777d'}}>Restore a previously cut floor area without undoing other work. Only manual openings are listed; staircase-owned openings remain protected.</div>
   {saved.length?<>
    <select aria-label="Select saved opening" style={style} value={selectedSaved} onChange={e=>{
      if(current)selectExisting(e.target.value||null);
      else setSelectedSavedCut(e.target.value);
    }}>
     <option value="">Choose an existing cut…</option>
     {saved.map((v,i)=><option key={v.id} value={v.id}>Opening {i+1} · {v.purpose} · {v.footprint.length} corners</option>)}
    </select>
    {existingCut&&<button type="button" disabled={Boolean(current&&draft?.points.length)} title={current&&draft?.points.length?'Finish or cancel the current draft first':undefined} style={{...style,color:'#a04630',borderColor:'#dcad9d'}} onClick={()=>{
     const state=useArchitectStore.getState();
     const candidate=state.plan.bimV65?.manualSlabVoidsV66?.find(v=>v.id===existingCut.id);
     if(!candidate||candidate.targetLevelId!==target.targetLevelId){setMessage('Saved opening changed; select it again.');return;}
     if(!window.confirm('Restore the floor area covered by this manual opening? This does not delete stair-linked openings, and Undo remains available.'))return;
     const removed=remove(candidate.id);
     if(removed){setSelectedSavedCut('');selectExisting(null);setMessage('Floor area restored · Undo available');}
     else setMessage('The saved opening was not found; no changes made.');
    }}>Restore floor area · remove this cut</button>}
   </>:<span style={{fontSize:11,color:'#73858b'}}>No manual cuts saved on this structural level.</span>}
  </div>}
  {message&&<div role="status" style={{fontSize:11,color:'#357465'}}>{message}</div>}
  <div style={{fontSize:10,color:'#5f7580'}}>The existing structural slab, ceiling finish and walking collision remain unchanged until Apply. Valid convex cuts only; this does not place a staircase.</div>
 </section>;
}
