/** V73L extends the V73K independent manual slab editor to convex polygons.
 * Previews never mutate project state. Only validated Apply reaches the store.
 */
import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {useArchitectStore} from '../../store/useArchitectStore';
import {useSlabOpeningDraftV73K} from '../../store/useSlabOpeningDraftV73K';
import {slabRectV73K,reviewSlabOpeningV73K} from '../../engine/geometry/manualSlabEditV73K';
import {addSlabVertexV73L,replaceSlabVertexV73L,removeSlabVertexV73L} from '../../engine/geometry/polygonSlabEditV73L';
import type {Point2D} from '../../types/architecture';
const input:CSSProperties={width:'100%',boxSizing:'border-box',border:'1px solid #b8cdd3',borderRadius:0,padding:7,background:'#fff',color:'#193039'};
type Rectangle={x:number;y:number;width:number;depth:number};
function rectangleFromPoints(points:readonly Point2D[]):Rectangle{
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 return {x:(minX+maxX)/2,y:(minY+maxY)/2,width:maxX-minX,depth:maxY-minY};
}
function isAxisAlignedRectangle(points:readonly Point2D[]):boolean{
 return points.length===4&&new Set(points.map(p=>p.x)).size===2&&new Set(points.map(p=>p.y)).size===2;
}
export default function SlabOpeningControlsV73K({levelId}:{levelId:string}){
 const plan=useArchitectStore(s=>s.plan);
 const commit=useArchitectStore(s=>s.upsertManualSlabOpeningV73K);
 const remove=useArchitectStore(s=>s.deleteManualSlabOpeningV73K);
 const setProposal=useSlabOpeningDraftV73K(s=>s.setProposal);
 const level=plan.levels?.find(l=>l.id===levelId);
 const saved=(plan.bimV65?.manualSlabVoidsV66??[]).filter(v=>v.targetLevelId===levelId);
 const [id,setId]=useState('');
 const [rect,setRect]=useState<Rectangle>({x:0,y:0,width:1,depth:1});
 const [polygon,setPolygon]=useState<Point2D[]>(slabRectV73K({x:0,y:0,width:1,depth:1}));
 const [mode,setMode]=useState<'rectangle'|'polygon'>('rectangle');
 const [isPreview,setIsPreview]=useState(false);
 const [notice,setNotice]=useState('');
 const selected=saved.find(s=>s.id===id);
 const footprint=useMemo(()=>mode==='rectangle'?slabRectV73K(rect):polygon,[rect,polygon,mode]);
 const errors=useMemo(()=>reviewSlabOpeningV73K(plan,levelId,footprint,id||undefined),[plan,levelId,footprint,id]);
 useEffect(()=>{
  if(isPreview&&level)setProposal({planId:plan.id,levelId,footprint,mode});
 },[isPreview,plan.id,levelId,footprint,mode,level,setProposal]);
 // Receive *preview-only* vertex drags from the 3D ghost. Draft changes
 // pass back through normal V73L polygon and V73K validation on Apply.
 useEffect(()=>{
  function onDrag(event:Event){
   if(!isPreview||mode!=='polygon')return;
   const detail=(event as CustomEvent<{
    planId:string;levelId:string;index:number;point:Point2D
   }>).detail;
   if(detail?.planId!==plan.id||detail.levelId!==levelId||
     !Number.isInteger(detail.index)||!Number.isFinite(detail.point?.x)||
     !Number.isFinite(detail.point?.y))return;
   setPolygon(prev=>replaceSlabVertexV73L(prev,detail.index,detail.point));
  }
  window.addEventListener('techuvo:v73m-slab-vertex',onDrag);
  return ()=>window.removeEventListener('techuvo:v73m-slab-vertex',onDrag);
 },[isPreview,mode,plan.id,levelId]);
 useEffect(()=>()=>{const current=useSlabOpeningDraftV73K.getState().proposal;
  if(current?.planId===plan.id&&current.levelId===levelId)useSlabOpeningDraftV73K.getState().setProposal(null);
 },[plan.id,levelId]);
 const numeric=(label:string,key:keyof Rectangle,min=-1000,max=1000)=>
  <label style={{display:'grid',gap:3,color:'#637980',fontSize:11}} key={key}>{label}
   <input type="number" aria-label={`Slab ${label}`} step="0.1" min={min} max={max}
    value={rect[key]} style={input} onChange={e=>{const v=Number(e.target.value);
     if(e.target.value.trim()!==''&&Number.isFinite(v)&&v>=min&&v<=max)setRect(p=>({...p,[key]:v}));}}/>
  </label>;
 function edit(idValue:string){
  setId(idValue);setNotice('');setIsPreview(false);setProposal(null);
  const hole=saved.find(s=>s.id===idValue);
  if(hole){
   const pts=hole.footprint.map(p=>({...p}));
   setPolygon(pts);
   setRect(rectangleFromPoints(pts));
   setMode(isAxisAlignedRectangle(pts)?'rectangle':'polygon');
  }else{
   const next:Rectangle={x:0,y:0,width:1,depth:1};
   setRect(next);setPolygon(slabRectV73K(next));setMode('rectangle');
  }
 }
 const setVertex=(index:number,key:'x'|'y',text:string)=>{
  if(text.trim()==='')return;
  const value=Number(text);if(!Number.isFinite(value)||Math.abs(value)>10000)return;
  setPolygon(prev=>replaceSlabVertexV73L(prev,index,{...prev[index],[key]:value}));
 };
 return <div style={{display:'grid',gap:8,borderTop:'1px solid #c1d4d9',paddingTop:10}}>
  <strong>Slab opening editor · V73L</strong>
  <span style={{fontSize:11,color:'#5e7982'}}>Level: {level?.name??'Unknown'}. Manual cuts are independent of stairs; only Apply changes the structural model.</span>
  <select aria-label="Edit slab opening" style={input} value={id} onChange={e=>edit(e.target.value)}>
   <option value="">+ New opening</option>
   {saved.map(s=><option key={s.id} value={s.id}>{s.id.slice(0,12)} · {s.purpose}</option>)}
  </select>
  <div style={{display:'flex',gap:5}}>
   <button type="button" aria-pressed={mode==='rectangle'} style={{...input,background:mode==='rectangle'?'#daf7f9':'#fff'}}
    onClick={()=>{if(mode==='polygon'&&!isAxisAlignedRectangle(polygon)){
     setNotice('A custom polygon cannot be converted into a rectangle automatically. Start a new opening or edit its corners.');return;}
     setMode('rectangle');setIsPreview(false);setProposal(null);}}>Rectangle</button>
   <button type="button" aria-pressed={mode==='polygon'} style={{...input,background:mode==='polygon'?'#daf7f9':'#fff'}}
    onClick={()=>{if(mode==='rectangle')setPolygon(slabRectV73K(rect));setMode('polygon');setIsPreview(false);setProposal(null);setNotice('Polygon mode supports 3–16 corners. Only convex, valid openings may be applied.');}}>Polygon</button>
  </div>
  {mode==='rectangle'?<div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
   {numeric('Center X (m)','x')}{numeric('Center Z (m)','y')}
   {numeric('Opening width (m)','width',.15,100)}{numeric('Opening depth (m)','depth',.15,100)}
  </div>:<div style={{display:'grid',gap:6}}>
   <span style={{fontSize:11,color:'#607781'}}>Edit X/Z numerically or drag cyan polygon vertices directly in 3D. Hold right mouse to look and use WASD to move while the preview stays active. Orange = unsaved outline; crossing or concave cuts are rejected.</span>
   {polygon.map((point,i)=><div key={i} style={{display:'grid',gridTemplateColumns:'22px minmax(0,1fr) minmax(0,1fr) 26px 26px',gap:4,alignItems:'center'}}>
    <span style={{fontSize:11}}>{i+1}</span>
    {(['x','y'] as const).map(key=><input key={key} aria-label={`Corner ${i+1} ${key==='x'?'X':'Z'}`}
     style={{...input,padding:5,minWidth:0}} type="number" step="0.1" value={point[key]}
     onChange={e=>setVertex(i,key,e.target.value)}/>)}
    <button type="button" title={`Insert corner after ${i+1}`} aria-label={`Add corner after ${i+1}`} style={{...input,padding:4}}
     disabled={polygon.length>=16} onClick={()=>setPolygon(prev=>addSlabVertexV73L(prev,i))}>+</button>
    <button type="button" title={`Remove corner ${i+1}`} aria-label={`Remove corner ${i+1}`} style={{...input,padding:4}}
     disabled={polygon.length<=3} onClick={()=>setPolygon(prev=>removeSlabVertexV73L(prev,i))}>−</button>
   </div>)}
  </div>}
  <button type="button" style={input} disabled={!level} onClick={()=>{setIsPreview(true);setNotice('Orange outline is preview-only. No slab has been cut.');}}>Preview slab opening</button>
  {isPreview&&<>
   {errors.length>0&&<div role="alert" style={{fontSize:11,color:'#a33b32'}}>Construction blocked: {errors.join(' · ')}</div>}
   <button type="button" disabled={!!errors.length} style={{...input,cursor:errors.length?'not-allowed':'pointer',background:errors.length?'#e8eef0':'#c7eef2'}}
    onClick={()=>{const result=commit({id:id||undefined,targetLevelId:levelId,footprint,purpose:selected?.purpose??'opening'});
     if(result){setId(result);setIsPreview(false);setProposal(null);setNotice('Validated opening applied · Undo available');}
     else setNotice('Opening rejected by shared floor/cutout validation.');}}>Apply opening to slab</button>
   <button type="button" style={input} onClick={()=>{setIsPreview(false);setProposal(null);}}>Cancel preview</button>
  </>}
  {selected&&<button type="button" style={{...input,color:'#a33b32'}} onClick={()=>{
   if(window.confirm('Remove this manual slab opening? Stair-linked openings remain untouched.')){
    remove(selected.id);setId('');setIsPreview(false);setProposal(null);setNotice('Manual opening removed · Undo available');
   }
  }}>Remove manual opening</button>}
  {notice&&<span role="status" style={{fontSize:11,color:'#54747e'}}>{notice}</span>}
  <span style={{fontSize:10,color:'#6a7880'}}>Convex polygons only. Concave cutouts, split-region cuts and direct slab boundary sculpture are not enabled until the shared geometry cutter can safely construct them.</span>
 </div>;
}
