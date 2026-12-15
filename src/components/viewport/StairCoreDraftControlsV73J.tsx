/** V73J — save/load real authored stair CORE DRAFTS in the property JSON.
 * Does not create built stairs or write any floor/ceiling opening geometry. */
import {useState} from 'react';
import {useArchitectStore} from '../../store/useArchitectStore';
import type {CoreSpecV73D} from '../../engine/geometry/stairCorePlannerV73D';
import {validSavedStairCoreDraftV73J} from '../../engine/geometry/stairCoreDraftV73J';

export default function StairCoreDraftControlsV73J({current,onLoad}:{
  current:CoreSpecV73D|null;onLoad:(spec:CoreSpecV73D)=>void;
}){
  const plan=useArchitectStore(s=>s.plan);
  const save=useArchitectStore(s=>s.saveStairCoreDraftV73J);
  const remove=useArchitectStore(s=>s.deleteStairCoreDraftV73J);
  const [selectedId,setSelectedId]=useState('');
  const [notice,setNotice]=useState('');
  const drafts=(plan.stairCoreDraftsV73J??[]).filter(d=>validSavedStairCoreDraftV73J(plan,d));
  const chosen=drafts.find(d=>d.id===selectedId);
  const select=(id:string)=>{
    setSelectedId(id);
    const draft=drafts.find(d=>d.id===id);
    if(draft){onLoad(draft.spec);setNotice('Draft loaded in the 3D editor. It is not a built staircase.');}
    else setNotice('New unsaved design. Save when ready.');
  };
  const saveCurrent=()=>{
    if(!current){setNotice('No stair-core design available to save.');return;}
    const id=chosen?.id??`core-${crypto.randomUUID()}`;
    if(save({...current,id})){
      setSelectedId(id);
      setNotice('Saved to this property. Undo/redo and Export JSON include the draft. No slabs were cut.');
    }else setNotice('Draft validation failed. Check its levels and dimensions.');
  };
  const deleteCurrent=()=>{
    if(!chosen)return;
    if(!window.confirm('Delete this saved stair-core draft? Undo can restore it.'))return;
    if(remove(chosen.id)){
      setSelectedId('');setNotice('Draft removed. The existing building was not modified.');
    }
  };
  return <section aria-label="V73J saved staircase drafts" style={{borderTop:'1px solid #c8d9da',marginTop:10,paddingTop:8}}>
    <strong>V73J — SAVED STAIR DESIGNS</strong>
    <div style={{fontSize:11,color:'#425e68',marginTop:4}}>
      Save and reopen layouts in this property. Structural construction is still locked.
    </div>
    <label htmlFor="v73j-core-selector" style={{display:'block',fontSize:12,marginTop:7}}>Saved design</label>
    <select id="v73j-core-selector" value={chosen?.id??''}
      onChange={e=>select(e.target.value)} style={{width:'100%',padding:6,borderRadius:0,marginTop:3}}>
      <option value="">New unsaved design</option>
      {drafts.map((item,i)=><option key={item.id} value={item.id}>
        {`Stair core ${i+1} · ${item.spec.levelIds.length} levels`}
      </option>)}
    </select>
    <div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:7}}>
      <button type="button" disabled={!current} onClick={saveCurrent}
        style={{borderRadius:0,padding:'6px 9px',background:'#e5faff',border:'1px solid #44adbf'}}>
        {chosen?'Update saved draft':'Save new draft'}
      </button>
      <button type="button" disabled={!chosen} onClick={()=>select('')}
        style={{borderRadius:0,padding:'6px 9px'}}>New copy</button>
      <button type="button" disabled={!chosen} onClick={deleteCurrent}
        style={{borderRadius:0,padding:'6px 9px'}}>Delete draft</button>
    </div>
    {notice&&<div role="status" style={{fontSize:11,marginTop:6,color:'#31576a'}}>{notice}</div>}
    <div style={{fontSize:11,marginTop:6,color:'#8b5a25'}}>Draft only · No floor cuts · No new permanent colliders</div>
  </section>;
}
