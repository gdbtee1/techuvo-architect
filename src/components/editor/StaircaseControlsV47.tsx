/** Shared staircase catalog / inspector for Modeling and Explore edit. */
import {useEffect,useState,type CSSProperties} from 'react';
import type {ArchitecturalStaircase,StaircaseType,StaircaseMaterial,WallMaterialId} from '../../types/architecture';
import {useArchitectStore} from '../../store/useArchitectStore';
import {reviewStairAssemblyV47} from '../../engine/geometry/stairLinkedAssemblyV47';
import {DEFAULT_STAIR_SIDES_V54} from '../../engine/geometry/stairConstructionV54';
import {useStairCatalogDraftV73K} from '../../store/useStairCatalogDraftV73K';
import {makeCatalogProposalV73K} from '../../engine/geometry/stairCatalogPreviewV73K';

const inputStyle:CSSProperties={width:'100%',padding:'8px',border:'1px solid #c6d3d9',borderRadius:0,background:'#fff',color:'#24414c',boxSizing:'border-box'};
const treatment=['full-wall','half-wall','railing','glass','open'] as const;
const wallFinishes:[WallMaterialId,string][]=[
 ['plaster-white','Painted white plaster'],['plaster-warm','Warm plaster'],
 ['oak-panel','Oak wall panels'],['walnut-panel','Walnut wall panels'],
 ['brick-red','Exposed brick'],['limestone','Limestone'],['concrete','Concrete'],
 ['siding-charcoal','Charcoal cladding'],
];
export const stairPresetsV47:[StaircaseType,string][]=[
 ['straight','Enclosed straight'],['l-shaped','Quarter-turn L'],['u-shaped','Half-turn U'],
 ['curved','Curved sweeping'],['spiral','Spiral compact'],['bifurcated','Grand twin sweep'],['custom','Custom path'],
];
function NumberField({label,value,min=-1000,max=1000,step=.1,apply}:{label:string;value:number;min?:number;max?:number;step?:number;apply:(n:number)=>void}){
 const [draft,setDraft]=useState(String(value));
 useEffect(()=>setDraft(String(Number(value.toFixed(3)))),[value]);
 const commit=()=>{const v=Number(draft);if(Number.isFinite(v)&&v>=min&&v<=max)apply(v);else setDraft(String(value));};
 return <label style={{display:'grid',gap:4,fontSize:11,color:'#58717c'}}>{label}<input aria-label={label} type="number" min={min} max={max} step={step} style={inputStyle} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/></label>;
}
export function StaircaseControlsV47({stair}:{stair:ArchitecturalStaircase}){
 const plan=useArchitectStore(s=>s.plan),update=useArchitectStore(s=>s.updateStaircase),remove=useArchitectStore(s=>s.deleteStaircase);
 const configured=stair.assemblyVersion===47;
 const [notice,setNotice]=useState<string>('');
 const proposed=reviewStairAssemblyV47(plan,{...stair,assemblyVersion:47});
 const apply=(changes:Partial<ArchitecturalStaircase>)=>{
  const next={...stair,...changes,assemblyVersion:47 as const};
  const review=reviewStairAssemblyV47(plan,next);
  const structural=['type','shape','position','rotation','width','length','landingDepth','totalRise','sourceLevelId','destinationLevelId'].some(k=>k in changes) || stair.assemblyVersion!==47;
  if(!review.ok&&structural){setNotice(review.issues.join(' · '));return;}
  update(stair.id,configured?changes:{...changes,assemblyVersion:47,enclosureV47:{...DEFAULT_STAIR_SIDES_V54,...stair.enclosureV47,...changes.enclosureV47}});
  setNotice('');
 };
 const specialShape=(type:StaircaseType)=>type==='curved'?{curveRadius:3.2,sweepAngle:Math.PI/2}:type==='spiral'?{curveRadius:1.4,sweepAngle:Math.PI*2}:type==='bifurcated'?{branchSeparation:3.6,branchWidth:stair.width}:type==='custom'?{pathPoints:[{x:0,y:-3},{x:0,y:3}]}:undefined;
 return <div style={{display:'grid',gap:9,padding:10,border:'1px solid #cfdde1',background:'#f3fafb',fontSize:12,color:'#27434b'}}>
  <strong>Linked staircase construction</strong>
  {!configured && <>
   <p style={{margin:0,fontSize:11}}>Legacy staircase detected. Upgrade only after the stair path and its new upper opening pass validation. Original configuration stays available if declined.</p>
   <button type="button" disabled={!proposed.ok} style={inputStyle} onClick={()=>apply({assemblyVersion:47,enclosureV47:{...DEFAULT_STAIR_SIDES_V54,...stair.enclosureV47}})}>Upgrade to editable linked staircase</button>
   {!proposed.ok&&<span style={{fontSize:11,color:'#a23636'}}>Upgrade blocked: {proposed.issues.join(', ')}</span>}
  </>}
  <>
   <label>Stair type<select aria-label="Staircase preset" style={inputStyle} value={stair.type} onChange={e=>{
    const type=e.target.value as StaircaseType;
    apply({type,shape:specialShape(type),length:type==='bifurcated'?7.2:type==='straight'?5.3:type==='u-shaped'?4.7:6.2});
   }}>{stairPresetsV47.map(([t,name])=><option key={t} value={t}>{name}</option>)}</select></label>
   <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
    <NumberField label="Position X (m)" value={stair.position.x} apply={x=>apply({position:{...stair.position,x}})}/>
    <NumberField label="Position Z (m)" value={stair.position.y} apply={y=>apply({position:{...stair.position,y}})}/>
    <NumberField label="Rotation (°)" value={stair.rotation} min={-360} max={360} step={5} apply={rotation=>apply({rotation})}/>
    <NumberField label="Width (m)" value={stair.width} min={.85} max={5.5} apply={width=>apply({width})}/>
    <NumberField label="Run length (m)" value={stair.length} min={1.8} max={55} apply={length=>apply({length})}/>
    <NumberField label="Landing depth (m)" value={stair.landingDepth} min={.95} max={6} apply={landingDepth=>apply({landingDepth})}/>
   </div>
   {(stair.type==='curved'||stair.type==='spiral')&&<div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
    <NumberField label="Curve radius (m)" value={stair.shape?.curveRadius??3.2} min={stair.width/2+.28} max={35} apply={curveRadius=>apply({shape:{...stair.shape,curveRadius}})}/>
    <NumberField label="Sweep (degrees)" value={(stair.shape?.sweepAngle??Math.PI/2)*180/Math.PI} min={30} max={540} step={5} apply={degrees=>apply({shape:{...stair.shape,sweepAngle:degrees*Math.PI/180}})}/>
   </div>}
   {stair.type==='bifurcated'&&<NumberField label="Twin branch separation (m)" value={stair.shape?.branchSeparation??3.6} min={2} max={12} apply={branchSeparation=>apply({shape:{...stair.shape,branchSeparation}})}/>}
   {stair.type==='custom'&&<label style={{display:'grid',gap:4}}>Custom path vertices (x,z in metres; one per line)
    <textarea key={stair.id} style={{...inputStyle,minHeight:80}} defaultValue={(stair.shape?.pathPoints??[]).map(p=>`${p.x}, ${p.y}`).join('\n')}
      onBlur={e=>{
       const pts=e.target.value.trim().split('\n').map(line=>line.split(',').map(Number)).map(([x,y])=>({x,y}));
       if(pts.length>=2&&pts.length<=25&&pts.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))apply({shape:{...stair.shape,pathPoints:pts}});
       else setNotice('Enter 2–25 finite X,Z points, one per line');
      }}/></label>}
   {(['left','right'] as const).map(side=><label key={side} style={{display:'grid',gap:4}}>Stair {side} side
    <select aria-label={`Stair ${side} enclosure`} style={inputStyle} value={stair.enclosureV47?.[side]??DEFAULT_STAIR_SIDES_V54[side]} onChange={e=>apply({enclosureV47:{left:stair.enclosureV47?.left??'full-wall',right:stair.enclosureV47?.right??'full-wall',[side]:e.target.value}})}>
     {treatment.map(t=><option key={t} value={t}>{t.replace('-',' ')}</option>)}
    </select></label>)}
   <div style={{borderTop:'1px solid #cbdde1',paddingTop:8,display:'grid',gap:8}}>
    <strong>Stair enclosure wall finishes</strong>
    <span style={{fontSize:11}}>These finishes affect stair side walls only, not the treads or the surrounding room walls.</span>
    {(['left','right'] as const).map(side=><label key={side} style={{display:'grid',gap:4}}>{side==='left'?'Left':'Right'} stair wall material
      <select aria-label={`${side} stair wall material`} style={inputStyle} value={(side==='left'?stair.enclosureV47?.leftFinish:stair.enclosureV47?.rightFinish)??'plaster-white'}
       onChange={e=>apply({enclosureV47:{left:stair.enclosureV47?.left??'full-wall',right:stair.enclosureV47?.right??'full-wall',
        ...stair.enclosureV47,leftFinish:side==='left'?e.target.value as WallMaterialId:stair.enclosureV47?.leftFinish,
        rightFinish:side==='right'?e.target.value as WallMaterialId:stair.enclosureV47?.rightFinish}})}>
       {wallFinishes.map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
    </label>)}
   </div>
   <label>Railing style<select style={inputStyle} aria-label="Railing style" value={stair.design?.railing?.style??'steel'} onChange={e=>apply({design:{...stair.design,railing:{style:e.target.value as NonNullable<NonNullable<ArchitecturalStaircase['design']>['railing']>['style'],height:.95,postSpacing:.8,handrailProfile:'round',handrailMaterial:'steel',infillMaterial:'steel',leftEnabled:true,rightEnabled:true,landingEnabled:true}}})}>
    {['steel','timber','glass','wrought-iron','cable','decorative','none'].map(x=><option key={x} value={x}>{x}</option>)}
   </select></label>
   <label>Stair finish<select style={inputStyle} value={stair.material} onChange={e=>apply({material:e.target.value as StaircaseMaterial})}>
    {['oak','walnut','marble','concrete','steel'].map(m=><option key={m} value={m}>{m}</option>)}
   </select></label>
   {!proposed.ok&&<div role="alert" style={{padding:9,background:'#fff2e8',border:'1px solid #e8b49b',fontSize:11}}>
     <strong>Staircase does not fit this space</strong>
     <p style={{margin:'5px 0'}}>Check the full stair width, side walls, landing, and upper-level floor support—not only the center of each step.</p>
     <p style={{margin:'5px 0'}}>Try a narrower straight, L, or U-shaped design; relocate the stairs; or enlarge the room and linked upper stairwell. The editor will not remove existing walls automatically.</p>
     <code>{proposed.issues.join(' · ')}</code>
    </div>}
   <span style={{fontSize:11,color:'#57747c'}}>All changes are validated against the actual source and upper floor. Stairwell holes, finished floors, ceilings and Rapier collision use the same cut.</span>
  </>
  {!!notice&&<span role="alert" style={{fontSize:11,color:'#a23636'}}>{notice}</span>}
  <button type="button" style={{...inputStyle,borderColor:'#e0a4a4',color:'#963333'}} onClick={()=>{if(window.confirm('Delete this staircase and restore its linked floor opening?'))remove(stair.id);}}>Delete staircase</button>
 </div>;
}
/** V73K: preview-first workflow. No saved staircase or slab cut until explicit approval. */
export function StaircaseCatalogV47(){
 const plan=useArchitectStore(s=>s.plan),selectedRoomId=useArchitectStore(s=>s.selectedSpaceId),add=useArchitectStore(s=>s.addStaircase);
 const preview=useStairCatalogDraftV73K(s=>s.proposal);
 const setPreview=useStairCatalogDraftV73K(s=>s.setProposal);
 const lower=(plan.levels??[]).find(l=>l.id===plan.activeLevelId);
 const upper=(plan.levels??[]).filter(l=>lower&&l.elevation>lower.elevation).sort((a,b)=>a.elevation-b.elevation)[0];
 const room=(lower?.spaces??[]).find(s=>s.id===selectedRoomId);
 const positions=lower?.walls?.flatMap(w=>[w.start,w.end])??[];
 const fallback=positions.length?{x:(Math.min(...positions.map(p=>p.x))+Math.max(...positions.map(p=>p.x)))/2,
  y:(Math.min(...positions.map(p=>p.y))+Math.max(...positions.map(p=>p.y)))/2}:null;
 const center=room?.boundary.length?room.boundary.reduce((a,p)=>({x:a.x+p.x/room.boundary.length,y:a.y+p.y/room.boundary.length}),{x:0,y:0}):fallback;
 const [type,setType]=useState<StaircaseType>('straight');
 const [xy,setXy]=useState({x:0,y:0});
 const [rotation,setRotation]=useState(0),[width,setWidth]=useState(1.2),[length,setLength]=useState(5.3),[landingDepth,setLandingDepth]=useState(1.2);
 const [showPreview,setShowPreview]=useState(false);
 const [message,setMessage]=useState('');
 useEffect(()=>{if(center&&!showPreview)setXy(center);},[selectedRoomId,center?.x,center?.y,showPreview]);
 // Adopt a proposal staged by the 2D staircase tool; keep the catalog as
 // the one explicit construction gate in every workspace.
 useEffect(()=>{
  const staged=preview?.planId===plan.id&&preview.stair.sourceLevelId===lower?.id?preview.stair:null;
  if(!staged||showPreview)return;
  setType(staged.type);setXy({...staged.position});setRotation(staged.rotation);
  setWidth(staged.width);setLength(staged.length);setLandingDepth(staged.landingDepth);
  setShowPreview(true);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[preview?.planId,preview?.stair.sourceLevelId,lower?.id,showPreview]);
 // Position updates can also arrive from the cyan 3D handle.
 useEffect(()=>{
  if(showPreview&&preview?.planId===plan.id&&preview.stair.sourceLevelId===lower?.id){
   const pos=preview.stair.position;
   if(pos.x!==xy.x||pos.y!==xy.y)setXy({x:pos.x,y:pos.y});
  }
 // This observes only external (drag) state, not the local controlled input.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[preview?.stair.position.x,preview?.stair.position.y]);
 useEffect(()=>{
  if(!showPreview||!lower||!upper){return;}
  setPreview({planId:plan.id,stair:makeCatalogProposalV73K(lower,upper,{type,position:xy,rotation,width,length,landingDepth})});
 },[showPreview,plan.id,lower?.id,lower?.elevation,upper?.id,upper?.elevation,type,xy.x,xy.y,rotation,width,length,landingDepth,setPreview]);
 const current=showPreview&&preview?.planId===plan.id&&preview.stair.sourceLevelId===lower?.id?preview.stair:null;
 const review=current?reviewStairAssemblyV47(plan,current):null;
 if(!upper)return <div style={{fontSize:11}}>This is the highest level. Select a lower floor to propose a staircase.</div>;
 return <details style={{border:'1px solid #cbdde1',padding:9}}><summary style={{fontWeight:700,cursor:'pointer'}}>+ Staircase catalog · preview first</summary>
  <div style={{display:'grid',gap:8,paddingTop:8}}>
   <label>Staircase preset<select aria-label="New stair type" style={inputStyle} value={type} onChange={e=>{
    const next=e.target.value as StaircaseType;setType(next);
    setLength(next==='straight'?5.3:next==='bifurcated'?7.2:next==='u-shaped'?4.7:next==='spiral'?4.6:6.2);
   }}>{stairPresetsV47.map(([t,label])=><option key={t} value={t}>{label}</option>)}</select></label>
   <span style={{fontSize:11}}>The cyan geometry is a proposed staircase; orange outlines show cuts that have NOT been applied. Drag the cyan handle in 3D to position it.</span>
   <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7}}>
    <NumberField label="X (m)" value={xy.x} apply={x=>setXy(p=>({...p,x}))}/>
    <NumberField label="Z (m)" value={xy.y} apply={y=>setXy(p=>({...p,y}))}/>
    <NumberField label="Rotation (degrees)" value={rotation} min={-360} max={360} step={5} apply={setRotation}/>
    <NumberField label="Width (m)" value={width} min={.85} max={5.5} apply={setWidth}/>
    <NumberField label="Run length (m)" value={length} min={1.8} max={55} apply={setLength}/>
    <NumberField label="Landing (m)" value={landingDepth} min={.95} max={6} apply={setLandingDepth}/>
   </div>
   {!showPreview?<button type="button" style={{...inputStyle,background:'#cceff1',cursor:'pointer'}} onClick={()=>{
    setShowPreview(true);setMessage('Preview shown · Existing slabs, stairs and colliders unchanged.');
   }}>Preview design in 3D</button>:<>
    {review&&!review.ok&&<p role="alert" style={{color:'#963a32',fontSize:11}}>{review.issues.join(' · ')}</p>}
    <button type="button" disabled={!review?.ok} style={{...inputStyle,background:review?.ok?'#cceff1':'#ecf0f0',cursor:review?.ok?'pointer':'not-allowed'}} onClick={()=>{
      if(!current||!review?.ok)return;
      const id=add(current.type,current.position,upper.id,{rotation:current.rotation,width:current.width,length:current.length,landingDepth:current.landingDepth});
      if(id){setShowPreview(false);setPreview(null);setMessage('Staircase constructed; upper slab opening and colliders are now linked. Undo available.');}
      else setMessage('Construction rejected; preview retained. No new staircase was saved.');
    }}>Construct staircase · apply linked opening</button>
    <button type="button" style={inputStyle} onClick={()=>{setShowPreview(false);setPreview(null);setMessage('Preview canceled · No changes to the building.');}}>Cancel proposal</button>
   </>}
   {!!message&&<span role="status" style={{fontSize:11}}>{message}</span>}
  </div>
 </details>;
}
