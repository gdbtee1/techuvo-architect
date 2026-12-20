import {useEffect,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import {getPlatformSizeV76,type NewPlatformDraftV76,type ExteriorMaterialV76,type ExteriorKindV76,type ExteriorSideV76} from '../../engine/exterior/outdoorPlatformsV76';
import {useArchitectStore} from '../../store/useArchitectStore';
const input={boxSizing:'border-box' as const,width:'100%',padding:'7px 8px',border:'1px solid #c4d2d4',background:'#fff',color:'#24454d',borderRadius:0};
const label={display:'grid',gap:4,fontWeight:600 as const,fontSize:11,color:'#47636b'};
const btn={background:'#e2f7f7',border:'1px solid #86bac0',color:'#264c53',padding:'8px',fontWeight:700 as const,cursor:'pointer',borderRadius:0};
type EditState={name:string;x:number;z:number;width:number;depth:number;elevation:number;material:string;covered:boolean;columns:boolean};
export default function ExteriorPlatformControlsV76({focusDockedV8052=false}:{focusDockedV8052?:boolean}){
  const plan=useArchitectStore(s=>s.plan);
  const selectedId=useArchitectStore(s=>s.selectedOutdoorPlatformIdV76);
  const select=useArchitectStore(s=>s.selectOutdoorPlatformV76);
  const add=useArchitectStore(s=>s.addOutdoorPlatformV76);
  const update=useArchitectStore(s=>s.updateOutdoorPlatformV76);
  const remove=useArchitectStore(s=>s.removeOutdoorPlatformV76);
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(focusDockedV8052)setOpen(true);},[focusDockedV8052]);
  useEffect(()=>{
    const reveal=()=>{setOpen(true);window.dispatchEvent(new Event('techuvo:v805:platform-open'));};
    const close=()=>setOpen(false);
    window.addEventListener('techuvo:v80:open-porch',reveal);
    window.addEventListener('techuvo:v805:site-open',close);
    return ()=>{window.removeEventListener('techuvo:v80:open-porch',reveal);window.removeEventListener('techuvo:v805:site-open',close);};
  },[]);
  useEffect(()=>{
    const report=(event:Event)=>{
      const message=(event as CustomEvent<{message:string}>).detail?.message;
      if(message){setOpen(true);setNotice(message);}
    };
    window.addEventListener('techuvo:v803:platform-status',report);
    return ()=>window.removeEventListener('techuvo:v803:platform-status',report);
  },[]);
  const [notice,setNotice]=useState('');
  const [draft,setDraft]=useState<NewPlatformDraftV76>({kind:'porch',side:'south',width:4,depth:2.5,offset:0,elevation:0,
    material:'concrete',covered:false,columns:false});
  const platforms=useMemo(()=>plan.outdoorSlabs??[],[plan.outdoorSlabs]);
  const selected=platforms.find(p=>p.id===selectedId);
  const [edit,setEdit]=useState<EditState|null>(null);
  useEffect(()=>{
    if(!selected){setEdit(null);return;}
    setEdit({name:selected.name,...getPlatformSizeV76(selected),elevation:selected.elevation,
      material:selected.material,covered:selected.covered,columns:selected.columns});
  },[selected]);
  const changeDraft=(change:Partial<NewPlatformDraftV76>)=>setDraft(prev=>({...prev,...change}));
  function addNew(){
    const id=add(draft);
    if(!id){setNotice('Could not place platform. Check dimensions and that the building has walls.');return;}
    select(id);setNotice('Exterior platform created. Select it in 3D or edit dimensions below. Undo available.');
  }
  function saveEdit(){
    if(!selected||!edit)return;
    const ok=update(selected.id,edit);
    setNotice(ok?'Platform updated in project. Undo available.':'Edit rejected: invalid dimensions or coordinates.');
  }
  function deleteSelected(){
    if(!selected)return;
    if(!window.confirm(`Remove exterior platform “${selected.name}”? This may be a template-authored exterior feature. Undo remains available.`))return;
    const ok=remove(selected.id);
    setNotice(ok?'Platform removed; use Undo to restore.':'Could not remove platform.');
  }
  const controls = <div className="techuvo-v805-scene-panel techuvo-v805-platform-float" data-open-v805={open?'true':'false'} style={{position:'absolute',top:56,left:234,zIndex:57,pointerEvents:'auto',
    fontFamily:'system-ui,sans-serif',fontSize:12,color:'#234a52',background:'rgba(250,252,252,.98)',
    border:'1px solid #b3cbd0',boxShadow:'0 8px 25px #12303a24',width:open?310:175,
    maxWidth:'min(310px,calc(100% - 244px))',maxHeight:'calc(100% - 72px)',overflowY:'auto'}}>
    <button type="button" onClick={()=>{if(!open)window.dispatchEvent(new Event('techuvo:v805:platform-open'));setOpen(!open);}} aria-expanded={open}
      style={{...btn,width:'100%',textAlign:'left',border:0,background:'transparent',padding:'11px 13px',display:'flex',justifyContent:'space-between'}}>
      <span>Exterior surfaces · {platforms.length}</span><span>{open?'−':'+'}</span>
    </button>
    {open&&<div style={{padding:'0 12px 12px',display:'grid',gap:10}}>
      <strong>New exterior platform</strong>
      <label style={label}>Type
        <select aria-label="Exterior type" style={input} value={draft.kind} onChange={e=>changeDraft({kind:e.target.value as ExteriorKindV76,
          material:e.target.value==='deck'?'wood':e.target.value==='patio'?'stone-pavers':e.target.value==='driveway'?'asphalt':'concrete',
          ...(e.target.value==='driveway'?{width:3.5,depth:8,elevation:-0.08}:e.target.value==='walkway'?{width:1.3,depth:5,elevation:-0.08}:{}),covered:false,columns:false})}>
          <option value="porch">Porch</option><option value="patio">Patio</option><option value="deck">Elevated deck</option><option value="driveway">Driveway</option><option value="walkway">Walkway</option>
        </select>
      </label>
      <label style={label}>Place along building envelope
        <select aria-label="Building side" style={input} value={draft.side} onChange={e=>changeDraft({side:e.target.value as ExteriorSideV76})}>
          <option value="south">South / +Z</option><option value="north">North / −Z</option>
          <option value="east">East / +X</option><option value="west">West / −X</option>
        </select>
      </label>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
        {([['width','Along wall (m)'],['depth','Projection (m)'],['offset','Gap (m)'],['elevation','Top height (m)']] as const).map(([k,text])=><label key={k} style={label}>{text}
          <input aria-label={text} style={input} type="number" min={k==='offset'?0:k==='elevation'?-2:0.5} max={k==='offset'?20:k==='elevation'?60:80} step="0.1"
            value={draft[k]} onChange={e=>changeDraft({[k]:Number(e.target.value)})}/>
        </label>)}
      </div>
      <label style={label}>Material
        <select style={input} value={draft.material} onChange={e=>changeDraft({material:e.target.value as ExteriorMaterialV76})}>
          <option value="concrete">Concrete</option><option value="stone-pavers">Stone pavers</option>
          {draft.kind!=="driveway"&&draft.kind!=="walkway"&&<option value="wood">Timber</option>}<option value="gravel">Gravel</option><option value="asphalt">Asphalt</option><option value="brick-pavers">Brick pavers</option>
        </select>
      </label>
      {draft.kind==='porch'&&<>
        <label style={{display:'flex',gap:7,alignItems:'center'}}><input type="checkbox" checked={draft.covered} onChange={e=>changeDraft({covered:e.target.checked,columns:e.target.checked&&draft.columns})}/> Simple canopy roof</label>
        {draft.covered&&<label style={{display:'flex',gap:7,alignItems:'center'}}><input type="checkbox" checked={draft.columns} onChange={e=>changeDraft({columns:e.target.checked})}/> Corner support posts</label>}
      </>}
      <button type="button" style={btn} onClick={addNew}>Add {draft.kind}</button>
      <div style={{borderTop:'1px solid #dae4e6',paddingTop:10,display:'grid',gap:8}}>
        <strong>Saved exterior platforms</strong>
        {platforms.length===0&&<div style={{fontSize:11,color:'#6d8185'}}>No platforms in this project.</div>}
        {platforms.map(platform=><button type="button" key={platform.id}
          onClick={()=>{select(platform.id);setNotice('');}}
          style={{...btn,textAlign:'left',background:selectedId===platform.id?'#d3f2f3':'white',fontWeight:selectedId===platform.id?750:500}}>
          {platform.name} · {platform.authoredV76?'Created':'Template'}
        </button>)}
      </div>
      {selected&&edit&&<div style={{borderTop:'1px solid #dae4e6',paddingTop:10,display:'grid',gap:8}}>
        <strong>Edit selected · {selected.authoredV76?'User':'Template'} platform</strong>
        <div style={{fontSize:11,color:'#267784',background:'#e5f8f8',padding:'8px 9px',lineHeight:1.5}}>
          {selected.authoredV76?'3D DIRECT EDIT · Select the platform in the model. Drag the cyan center handle to move, or drag corner handles to resize. Release to save; Esc cancels. Snap: 0.1 m.':'Template platform · Direct drag handles are restricted to user-created platforms. Use numeric editing below for this legacy element.'}
        </div>
        <label style={label}>Name<input aria-label="Platform name" style={input} value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
          {([['x','Center X'],['z','Center Z'],['width','Width (m)'],['depth','Depth (m)'],['elevation','Elevation (m)']] as const).map(([k,text])=><label key={k} style={label}>{text}
            <input aria-label={text} type="number" style={input} step="0.1" value={edit[k]}
              onChange={e=>setEdit({...edit,[k]:Number(e.target.value)})}/>
          </label>)}
        </div>
        <label style={label}>Finish
          <select value={edit.material} style={input} onChange={e=>setEdit({...edit,material:e.target.value})}>
            {!['wood','stone-pavers','concrete','gravel','asphalt','brick-pavers'].includes(edit.material)&&<option value={edit.material}>Original · {edit.material}</option>}
            {selected.kind!=="driveway"&&selected.kind!=="walkway"&&<option value="wood">Timber</option>}<option value="stone-pavers">Stone pavers</option>
            <option value="concrete">Concrete</option><option value="gravel">Gravel</option><option value="asphalt">Asphalt</option><option value="brick-pavers">Brick pavers</option>
          </select>
        </label>
        <label style={{display:'flex',gap:7,alignItems:'center'}}><input type="checkbox" disabled={selected.kind==="driveway"||selected.kind==="walkway"} checked={edit.covered} onChange={e=>setEdit({...edit,covered:e.target.checked,columns:e.target.checked&&edit.columns})}/> Covered</label>
        {edit.covered&&<label style={{display:'flex',gap:7,alignItems:'center'}}><input type="checkbox" checked={edit.columns} onChange={e=>setEdit({...edit,columns:e.target.checked})}/> Posts</label>}
        <button type="button" onClick={saveEdit} style={btn}>Save selected changes</button>
        <button type="button" onClick={deleteSelected} style={{...btn,background:'#fff3f1',borderColor:'#d6ada5',color:'#854237'}}>Remove selected (confirm)</button>
        <div style={{fontSize:10,lineHeight:1.45,color:'#667f85'}}>Template platforms are preserved until you explicitly edit or remove them. Ctrl/Cmd+Z through the existing Undo action restores changes.</div>
      </div>}
      {notice&&<div role="status" style={{fontSize:11,color:'#436c72'}}>{notice}</div>}
      <div style={{fontSize:10,lineHeight:1.5,color:'#677c82'}}>V80.3: direct 3D move and corner resize for user-created rectangular platforms. Roof connections, stairs, railings and structural engineering are not verified.</div>
    </div>}
  </div>;
  const [portalTargetV44F,setPortalTargetV44F] =
    useState<HTMLElement | null>(null);

  useEffect(()=>{
    const target = focusDockedV8052
      ? document.getElementById('techuvo-v8052-porch-slot')
      : null;

    setPortalTargetV44F(previous =>
      previous === target ? previous : target
    );
  });

  return focusDockedV8052 && portalTargetV44F
    ? createPortal(controls,portalTargetV44F)
    : null;
}
