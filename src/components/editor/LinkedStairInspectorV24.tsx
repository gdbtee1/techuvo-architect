// TECHUVO_LINKED_STAIR_INSPECTOR_V24
// Compact status panel: existing StaircaseDesignPanel already edits width,
// rotation, tread, materials, and railings. Avoid duplicating its controls.
import {useMemo} from 'react';
import type {ArchitecturalStaircase} from '../../types/architecture';
import {useArchitectStore} from '../../store/useArchitectStore';
import {calculateStairStepsV24,reviewStairEditV24,syncLinkedFloorOpeningsV24} from '../../engine/geometry/linkedStairVoidsV24';
export default function LinkedStairInspectorV24({stair}:{stair:ArchitecturalStaircase}){
  const plan=useArchitectStore(s=>s.plan);
  const source=plan.levels?.find(l=>l.id===stair.sourceLevelId);
  const upper=plan.levels?.find(l=>l.id===stair.destinationLevelId);
  const rise=source&&upper?upper.elevation-source.elevation:stair.totalRise;
  const count=useMemo(()=>calculateStairStepsV24(rise),[rise]);
  const review=useMemo(()=>reviewStairEditV24(plan,stair.id,{}),[plan,stair.id]);
  const opening=upper?.floorOpenings?.find(h=>h.staircaseId===stair.id);
  const synchronize=()=>useArchitectStore.setState(s=>{
    const current=s.plan.levels??[];
    const next=syncLinkedFloorOpeningsV24(current);
    if(current.length===next.length&&current.every((l,i)=>l===next[i]))return s;
    return {...s,past:[...s.past,s.plan].slice(-50),future:[],
      plan:{...s.plan,levels:next,updatedAt:new Date().toISOString()}};
  });
  return <section aria-label="Connected stair assembly" style={{padding:'11px 0',borderTop:'1px solid #d5dcdc',display:'grid',gap:8}}>
    <strong style={{fontSize:13}}>Linked stairwell</strong>
    <div style={{fontSize:12}}>Upper opening: <strong>{opening?'Linked':'Not synchronized'}</strong></div>
    <div style={{fontSize:12}}>Floor-to-floor rise: <strong>{rise.toFixed(2)} m</strong> · locked to levels</div>
    <div style={{fontSize:12}}>Automatic risers: <strong>{count?.count??'—'}</strong> ({count?.riser.toFixed(3)??'—'} m each)</div>
    {!opening&&<button type="button" onClick={synchronize} style={{background:'#00aab5',border:0,color:'#fff',padding:9,borderRadius:0}}>Synchronize upper opening</button>}
    {review.warnings.map(w=><div role="status" key={w} style={{fontSize:11,color:'#8b551c'}}>{w.replaceAll('_',' ')}</div>)}
    <small>Existing stair dimensions and railings remain above. Movements must pass upper landing and wall clearance checks before being committed.</small>
  </section>;
}
