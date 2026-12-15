// TECHUVO_STAIR_NUMERIC_PLACEMENT_V23
// Exact numeric location for manual stairs, sharing the same safety validator
// and undo transaction as the optional 3D drag handle.
import {useState,useEffect} from 'react';
import type {ArchitecturalStaircase} from '../../types/architecture';
import {useArchitectStore} from '../../store/useArchitectStore';
import {reviewStairPositionV23} from '../../engine/geometry/stairPlacementV23';
import {commitStairPlacementV23} from '../../store/commitStairPlacementV23';
export default function StairPositionControlsV23({stair}:{stair:ArchitecturalStaircase}){
 const plan=useArchitectStore(s=>s.plan);
 const [draftX,setX]=useState(String(stair.position.x));
 const [draftY,setY]=useState(String(stair.position.y));
 const [message,setMessage]=useState('');
 useEffect(()=>{setX(String(stair.position.x));setY(String(stair.position.y));setMessage('');},[stair.id,stair.position.x,stair.position.y]);
 const position={x:Number(draftX),y:Number(draftY)};
 const check=reviewStairPositionV23(plan,stair.id,position);
 return <div style={{display:'grid',gap:8,padding:10,background:'#f4f6f8',border:'1px solid #dce2e7',borderRadius:0}}>
   <strong>Stair placement</strong>
   <div style={{display:'flex',gap:8}}>
    <label style={{flex:1}}>X (m)<input style={{width:'100%'}} type="number" step="0.1" value={draftX} onChange={e=>setX(e.target.value)}/></label>
    <label style={{flex:1}}>Y (m)<input style={{width:'100%'}} type="number" step="0.1" value={draftY} onChange={e=>setY(e.target.value)}/></label>
   </div>
   {!check.ok&&<div role="alert" style={{fontSize:12,color:'#a8343b'}}>{check.reasons[0]}</div>}
   {check.warnings.map(w=><div key={w} style={{fontSize:12,color:'#a16f28'}}>{w}</div>)}
   {message&&<div role="status" style={{fontSize:12}}>{message}</div>}
   <button type="button" disabled={!check.ok} onClick={()=>{
     const result=commitStairPlacementV23(stair.id,position);
     setMessage(result.ok?'Stair location committed (undo available)':result.reasons.join('; '));
   }}>Apply safe position</button>
   <small>Drag the cyan handle in 3D for an editable straight stair. Generated fixed stair cores remain protected until their upper walls are redesigned.</small>
 </div>;
}
