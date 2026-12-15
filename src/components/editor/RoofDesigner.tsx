import {listRoofWingsV41} from '../../engine/geometry/roofWingControlsV41';
import RoofRecommendationV10 from "./RoofRecommendationV10";
import RoofDiagnosticsV807 from "./RoofDiagnosticsV807"; // V80.7 read-only current-plan roof comparison
import RoofConstructionInspectorV34 from "./RoofConstructionInspectorV34"; // TECHUVO_CONSTRUCTION_FIRST_V34 // TECHUVO_ENVELOPE_V10_INTEGRATION
import { useMemo, useState } from "react";
import { listRoofAreasV40 } from "../../engine/geometry/roofAreaIdentityV40";
import { ROOF_PBR_FINISHES } from "../../data/roofPbrFinishes";
import { useArchitectStore } from "../../store/useArchitectStore";
import type { Point2D, RoofConfig } from "../../types/architecture";

function detectOuterLoop(walls: { start: Point2D; end: Point2D }[]): Point2D[] | null {
  const key = (p: Point2D) => `${Math.round(p.x*1000)}:${Math.round(p.y*1000)}`;
  const graph = new Map<string, Set<string>>();
  const pts = new Map<string, Point2D>();
  for (const wall of walls) {
    const a=key(wall.start), b=key(wall.end);
    if(a===b) continue;
    pts.set(a,wall.start); pts.set(b,wall.end);
    if(!graph.has(a)) graph.set(a,new Set());
    if(!graph.has(b)) graph.set(b,new Set());
    graph.get(a)!.add(b); graph.get(b)!.add(a);
  }
  // Follow closed cycles only. Non-manifold junctions require manual outline.
  const loops: Point2D[][]=[];
  const seen=new Set<string>();
  for(const start of graph.keys()) {
    if(seen.has(start) || graph.get(start)?.size!==2) continue;
    const loop:string[]=[]; let prev="", cursor=start;
    for(let i=0;i<graph.size+1;i++) {
      if(graph.get(cursor)?.size!==2) break;
      if(cursor===start && loop.length>2) {
        const polygon=loop.map(k=>pts.get(k)!);
        loops.push(polygon); loop.forEach(k=>seen.add(k));break;
      }
      if(loop.includes(cursor)) break;
      loop.push(cursor);
      const next=[...graph.get(cursor)!].find(k=>k!==prev);
      if(!next) break;
      prev=cursor;cursor=next;
    }
  }
  const area=(poly:Point2D[])=>Math.abs(poly.reduce((sum,p,i)=>sum+p.x*poly[(i+1)%poly.length].y-poly[(i+1)%poly.length].x*p.y,0))/2;
  return loops.sort((a,b)=>area(b)-area(a))[0] ?? null;
}

const styleOptions: RoofConfig["style"][] = ["gable","hip","shed","flat"];
const finishOptions: { value: RoofConfig["finish"]; label: string }[] = [
  {value:"shingle-charcoal",label:"Charcoal shingles"},
  {value:"shingle-weathered",label:"Weathered gray shingles"},
  {value:"metal-black",label:"Black standing-seam metal"},
  {value:"metal-bronze",label:"Bronze standing-seam metal"},
  {value:"clay-terracotta",label:"Terracotta clay"},
  {value:"slate-gray",label:"Gray slate"},
];
export default function RoofDesigner() {
  const [sculptWing,setSculptWing]=useState("main");
  const plan=useArchitectStore(s=>s.plan);
  const roof=plan.roof;
  const previewV41=typeof window!=="undefined" && new URLSearchParams(window.location.search).get('roofPreview')==='v41';
  const previewV40=typeof window!=="undefined" && ['v40','v41'].includes(new URLSearchParams(window.location.search).get('roofPreview')??'');
  const roofAreas=useMemo(()=>previewV40?listRoofAreasV40(plan):[],[plan,previewV40]);
  const roofWings=useMemo(()=>previewV41?listRoofWingsV41(plan):[],[plan,previewV41]);
  const orphanedWings=Object.keys(roof?.wingOverridesV41??{}).filter(k=>!roofWings.some(w=>w.id===k));
  const unboundOverrides=Object.keys(roof?.areaOverrides??{}).filter(k=>!roofAreas.some(a=>a.id===k));
  const legacyRoofEdits=!!(roof?.footprint?.length||roof?.targetRidgeRise!==undefined||
    Object.values(roof?.sculptSections??{}).some(s=>Object.keys(s).length));
  const update=useArchitectStore(s=>s.updateRoof);
  const walls=useArchitectStore(s=>s.plan.walls);
  const drawing=useArchitectStore(s=>s.roofDrawMode);
  const editing=useArchitectStore(s=>s.roofVertexEditMode);
  const selectedEdge=useArchitectStore(s=>s.selectedRoofEdgeIndex);
  const selectEdge=useArchitectStore(s=>s.selectRoofEdge);
  const insertVertex=useArchitectStore(s=>s.insertRoofVertex);
  const deleteVertex=useArchitectStore(s=>s.deleteRoofVertex);
  const setEditing=useArchitectStore(s=>s.setRoofVertexEditMode);
  const setDrawing=useArchitectStore(s=>s.setRoofDrawMode);
  const current: RoofConfig={style:"gable",pitch:29,overhang:0.42,ridgeDirection:"auto",finish:"shingle-charcoal",...roof};
  const sculptCurrent = current.sculptSections?.[sculptWing] ?? {};
  const setArea=(id:string,partial:Partial<NonNullable<RoofConfig['areaOverrides']>[string]>)=>{
    const overrides={...(current.areaOverrides??{})};
    overrides[id]={...(overrides[id]??{}),...partial};
    update({areaOverrides:overrides});
  };
  const resetArea=(id:string)=>{
    const overrides={...(current.areaOverrides??{})};delete overrides[id];update({areaOverrides:overrides});
  };
  const setSculpt=(changes:Partial<{ridgeOffset:number|undefined;targetRise:number|undefined;pitch:number|undefined}>)=>{
    const next={...(current.sculptSections??{})};
    next[sculptWing]={...(next[sculptWing]??{}),...changes};
    update({sculptSections:next});
  };
  const labelStyle={display:"block",fontSize:12,fontWeight:600,marginBottom:6} as const;
  const inputStyle={width:"100%",padding:"10px",border:"1px solid #cbd5ce",borderRadius:7,background:"white",color:"#23372f"} as const;
  return <div style={{padding:18,overflowY:"auto",maxHeight:"75vh",color:"#263b31",background:"#f8f8f4"}}>
    {!previewV40&&<div style={{border:'1px solid #b4c9bb',background:'#ebf4ec',borderRadius:8,padding:12,marginBottom:12}}>
      <label style={{display:'flex',alignItems:'center',gap:9,fontWeight:700,fontSize:12}}><input type="checkbox" checked={!!current.experimentalSectionSolver} onChange={e=>update({experimentalSectionSolver:e.target.checked})}/> Experimental joined roof engine</label>
      <p style={{fontSize:11,lineHeight:1.5,margin:'8px 0 0'}}>Preview the multi-section solver in Exterior view. Uncheck to restore the existing roof immediately. Supports rectangular and detected L-shaped roofs; complex polygons, ridge editing and watertight joins are not yet supported.</p>
    </div>}
    <h3 style={{margin:"0 0 7px",fontSize:20}}>Roof Designer</h3>
    <RoofDiagnosticsV807 plan={plan} />
    <RoofRecommendationV10 />
    <RoofConstructionInspectorV34 />
    <p style={{fontSize:12,lineHeight:1.5,margin:"0 0 20px"}}>Edit the roof over the building envelope. Switch to Exterior view to see geometry updates.</p>
    {!previewV40&&<div style={{border:"1px solid #d3dbd5",background:"#fff",borderRadius:9,padding:12,marginBottom:18}}>
      <strong style={{display:"block",marginBottom:8}}>Roof footprint</strong>
      <p style={{fontSize:12,lineHeight:1.5}}>Detect a closed exterior-wall loop or click roof corners in the 2D plan. For now, custom polygon geometry applies to Flat roofs; pitched styles still use the rectangular envelope.</p>
      <button type="button" style={{...inputStyle,marginBottom:7}} onClick={()=>{const poly=detectOuterLoop(walls);if(poly){update({footprint:poly});setDrawing(false);}else alert("No simple closed exterior loop detected. Use Draw outline manually.");}}>Detect exterior boundary</button>
      <button type="button" style={{...inputStyle,background:editing?"#dcebe2":"white",marginBottom:7}} disabled={drawing || (current.footprint?.length ?? 0)<3}
        onClick={()=>setEditing(!editing)}>{editing?"Finish editing roof corners":"Edit roof corners"}</button>
      {editing && <div style={{fontSize:12,lineHeight:1.5,marginBottom:12}} role="status">
        <p>Drag turquoise corners to reshape the outline. Click a cyan edge to inspect it, or click its center handle to insert a point. Undo restores geometry.</p>
        {(current.footprint?.length ?? 0)>=3 && <div style={{padding:10,background:"#f2f7f4",border:"1px solid #d3dbd5",borderRadius:8}}>
          <label style={labelStyle} htmlFor="roof-edge-selector">Selected roof edge</label>
          <select id="roof-edge-selector" style={inputStyle} value={selectedEdge??""} onChange={e=>selectEdge(e.target.value===""?null:Number(e.target.value))}>
            <option value="">Choose an edge</option>
            {current.footprint!.map((_,i)=><option key={i} value={i}>Edge {i+1}</option>)}
          </select>
          {selectedEdge!==null && selectedEdge<current.footprint!.length && (()=>{
            const pts=current.footprint!,a=pts[selectedEdge],b=pts[(selectedEdge+1)%pts.length];
            const length=Math.hypot(a.x-b.x,a.y-b.y);
            return <div style={{marginTop:9}}>
              <strong>Length: {length.toFixed(2)} m</strong>
              <p style={{margin:"5px 0 10px"}}>Endpoints: ({a.x.toFixed(2)}, {a.y.toFixed(2)}) to ({b.x.toFixed(2)}, {b.y.toFixed(2)})</p>
              <div style={{display:"flex",gap:5}}>
                <button type="button" style={{...inputStyle,flex:1,fontSize:11}} onClick={()=>insertVertex(selectedEdge)}>Add midpoint</button>
                <button type="button" style={{...inputStyle,flex:1,fontSize:11}} disabled={pts.length<=3} onClick={()=>deleteVertex((selectedEdge+1)%pts.length)}>Remove end point</button>
              </div>
              <p style={{fontSize:11}}>Edge-specific pitch and valley connections require the next roof geometry solver.</p>
            </div>;
          })()}
        </div>}
      </div>}
      <button type="button" style={{...inputStyle,background:drawing?"#dcebe2":"white",marginBottom:7}} onClick={()=>{
        if(!drawing) { setEditing(false); update({footprint:[]}); setDrawing(true); }
        else if((current.footprint?.length ?? 0) >= 3) setDrawing(false);
        else alert("Add at least three roof corners before finishing, or choose Cancel drawing.");
      }}>{drawing?"Finish point drawing":"Draw outline point by point"}</button>
      {drawing && <button type="button" style={{...inputStyle,marginBottom:7}} onClick={()=>{update({footprint:undefined});setDrawing(false);}}>Cancel drawing</button>}
      <button type="button" style={inputStyle} onClick={()=>{update({footprint:undefined});setDrawing(false);}}>Reset to building envelope</button>
      <p style={{fontSize:12,marginTop:9}}>{current.footprint?.length ?? 0} roof outline points. {drawing?"Click 3+ corners on the 2D plan, then Finish.":""}</p>
    </div>}
    {!previewV40&&<section style={{border:'1px solid #bdcfc5',background:'#eef5f0',padding:12,borderRadius:9,marginBottom:16}}>
      <strong style={{display:'block',marginBottom:8}}>Precision roof sculpting · experimental</strong>
      <p style={{fontSize:12,lineHeight:1.5,margin:'0 0 10px'}}>Choose a roof wing and edit its ridge rise, roof slope, or ridge location independently. The setting is saved in this project and can be undone.</p>
      <label style={labelStyle} htmlFor="sculpt-wing">Roof section</label>
      <select id="sculpt-wing" value={sculptWing} onChange={e=>setSculptWing(e.target.value)} style={{...inputStyle,marginBottom:10}}>
        <option value="main">Main roof (rectangular building)</option>
        <option value="wing-vertical">L-shape: vertical wing</option>
        <option value="wing-horizontal">L-shape: horizontal wing</option>
      </select>
      <label style={labelStyle} htmlFor="sculpt-rise">Wing peak rise above eaves (m)</label>
      <input id="sculpt-rise" type="number" step="0.1" min="0.25" max="10" placeholder="Use global roof pitch/rise" value={sculptCurrent.targetRise ?? ''} style={{...inputStyle,marginBottom:10}} onChange={e=>{const v=e.target.value===''?undefined:Number(e.target.value);if(v===undefined||(Number.isFinite(v)&&v>=0.25&&v<=10))setSculpt({targetRise:v});}} />
      <label style={labelStyle} htmlFor="sculpt-ridge-offset">Ridge lateral position: {Math.round((sculptCurrent.ridgeOffset??0)*100)}% of span</label>
      <input id="sculpt-ridge-offset" type="range" min="-0.4" max="0.4" step="0.025" disabled={current.style==='flat'||current.style==='hip'||current.style==='shed'} value={sculptCurrent.ridgeOffset??0} onChange={e=>setSculpt({ridgeOffset:Number(e.target.value)})} style={{width:'100%',marginBottom:10}} />
      <label style={labelStyle} htmlFor="sculpt-pitch">Wing pitch override (°)</label>
      <input id="sculpt-pitch" type="number" step="1" min="1" max="70" placeholder="Use global pitch" value={sculptCurrent.pitch??''} style={{...inputStyle,marginBottom:8}} onChange={e=>{const v=e.target.value===''?undefined:Number(e.target.value);if(v===undefined||(Number.isFinite(v)&&v>=1&&v<=70))setSculpt({pitch:v});}} />
      <button type="button" style={inputStyle} onClick={()=>{const next={...(current.sculptSections??{})};delete next[sculptWing];update({sculptSections:next});}}>Reset selected roof wing</button>
      <p style={{fontSize:11,lineHeight:1.5,marginTop:8}}>Ridge offset applies to gable roofs. When a target rise is set, it overrides pitch. Overlap intersections are still experimental; this control is not a watertight valley editor.</p>
    </section>}
    {previewV40&&<section style={{border:'1px solid #b4c9bb',padding:12,marginBottom:16,background:'#f4f8f6'}}>
      <strong style={{fontSize:14}}>Connected roof areas</strong>
      <p style={{fontSize:12,lineHeight:1.5}}>Each roof belongs to an actual exterior building mass on a level. Change its pitch and ridge direction independently. Automatic changes are preview-only until you accept the fitted pitches in the 3D view. Edit 2D walls to change the mass footprint.</p>
      {legacyRoofEdits&&<div style={{border:'1px solid #cb885f',padding:10,marginBottom:10}}>
        <strong>Older roof outline/sculpt settings are not connected to this solver.</strong>
        <p style={{fontSize:11}}>V40 cannot safely apply them as though they were roof areas. You can return to the old view or deliberately reset these controls.</p>
        <button type="button" style={{...inputStyle,borderRadius:0}} onClick={()=>update({footprint:undefined,targetRidgeRise:undefined,sculptSections:{}})}>Reset legacy roof geometry controls</button>
      </div>}
      {unboundOverrides.length>0&&<div style={{border:'1px solid #cb885f',padding:10,marginBottom:10}}>
        <strong>{unboundOverrides.length} old roof area setting(s) are no longer attached to exterior walls.</strong>
        <p style={{fontSize:11}}>This may happen after deleting or combining building wings. Review before clearing: the old settings will remain in undo history.</p>
        <button type="button" style={{...inputStyle,borderRadius:0}} onClick={()=>{
          const overrides={...(current.areaOverrides??{})};for(const key of unboundOverrides)delete overrides[key];
          update({areaOverrides:overrides});
        }}>Clear unattached roof-area settings</button>
      </div>}
      {!roofAreas.length&&<p style={{color:'#a34628'}}>No closed exterior mass is available. Complete the wall envelope first.</p>}
      {roofAreas.map((area,i)=>{
        const override=current.areaOverrides?.[area.id];
        return <div key={area.id} style={{borderTop:'1px solid #afc6b9',marginTop:12,paddingTop:12}}>
          <strong style={{fontSize:12}}>{area.levelName} · Roof area {i+1}</strong>
          <div style={{fontSize:11,color:'#536b60',marginBottom:9}}>{area.areaM2.toFixed(1)} m² · Wall-anchored editable mass</div>
          <label style={labelStyle}>Requested pitch (degrees)</label>
          <input aria-label={`Pitch for ${area.levelName} roof area ${i+1}`} type="number" min={0.5} max={60} step={0.5}
            value={override?.pitch??current.pitch} onChange={e=>{
              const v=Number(e.target.value);if(Number.isFinite(v)&&v>=.5&&v<=60)setArea(area.id,{pitch:v});
            }} style={{...inputStyle,borderRadius:0,marginBottom:8}}/>
          <label style={labelStyle}>Ridge / downhill orientation</label>
          <select aria-label={`Direction for ${area.levelName} roof area ${i+1}`}
            value={override?.ridgeDirection??current.ridgeDirection}
            onChange={e=>setArea(area.id,{ridgeDirection:e.target.value as RoofConfig['ridgeDirection']})}
            style={{...inputStyle,borderRadius:0,marginBottom:8}}>
            <option value="auto">Automatic</option><option value="x">Building X direction</option><option value="z">Building Z direction</option>
          </select>
          <label style={labelStyle}>Constraint mode</label>
          <select value={override?.fitMode??current.fitMode??'auto'}
            aria-label={`Constraint mode for ${area.levelName} roof area ${i+1}`}
            onChange={e=>setArea(area.id,{fitMode:e.target.value as 'auto'|'exact'})}
            style={{...inputStyle,borderRadius:0,marginBottom:8}}>
            <option value="auto">Auto Fit · propose adjustment</option>
            <option value="exact">Exact · never adjust</option>
          </select>
          <button type="button" style={{...inputStyle,borderRadius:0}} onClick={()=>resetArea(area.id)}>Reset this roof area</button>
        </div>;
      })}
    </section>}
    {previewV41&&<section style={{border:'1px solid #bdcfc5',background:'#f5f9f5',padding:12,marginBottom:16}}>
      <strong style={{fontSize:14}}>Internal roof wings</strong>
      <p style={{fontSize:11,lineHeight:1.5}}>Each detected exterior wing has independent pitch and ridge or downhill direction. A roof change does not alter saved values until you approve the proposed fit.</p>
      {orphanedWings.length>0&&<div style={{padding:10,border:'1px solid #b87456',marginBottom:10}}>
        {orphanedWings.length} previous wing control(s) no longer match the walls after editing.
        <button type="button" onClick={()=>{const next={...(current.wingOverridesV41??{})};
          for(const key of orphanedWings)delete next[key];update({wingOverridesV41:next});}}
          style={{...inputStyle,marginTop:8,borderRadius:0}}>Reset detached wing controls</button>
      </div>}
      {!roofWings.length&&<p style={{fontSize:11}}>No roofable wing layout detected. Finish the exterior walls or correct the roof outline.</p>}
      {roofWings.map((wing,i)=>{
        const own=current.wingOverridesV41?.[wing.id]??{};
        const set=(changes:Partial<typeof own>)=>update({wingOverridesV41:{
          ...(current.wingOverridesV41??{}),[wing.id]:{...own,...changes}}});
        return <div key={wing.id} style={{borderTop:'1px solid #d3dbd5',paddingTop:9,marginTop:9}}>
          <strong style={{fontSize:12}}>{wing.levelName} · Wing {i+1} · {wing.areaM2.toFixed(0)} m²</strong>
          <label style={{...labelStyle,marginTop:9}}>Wing pitch (degrees)</label>
          <input type="number" min=".5" max="60" step=".5" aria-label={`Pitch for wing ${i+1}`}
            value={own.pitchDegrees??current.pitch} style={{...inputStyle,borderRadius:0,marginBottom:6}}
            onChange={e=>{const n=Number(e.target.value);if(Number.isFinite(n)&&n>=.5&&n<=60)set({pitchDegrees:n});}}/>
          <label style={labelStyle}>Ridge / slope direction</label>
          <select aria-label={`Direction for wing ${i+1}`} style={{...inputStyle,borderRadius:0,marginBottom:6}}
            value={own.ridgeDirection??'auto'} onChange={e=>set({ridgeDirection:e.target.value as 'auto'|'x'|'y'})}>
            <option value="auto">Automatic for this wing</option><option value="x">Along building X</option><option value="y">Along building Z</option>
          </select>
          <label style={labelStyle}>Pitch constraint</label>
          <select aria-label={`Constraint for wing ${i+1}`} style={{...inputStyle,borderRadius:0,marginBottom:6}}
            value={own.fitMode??'auto'} onChange={e=>set({fitMode:e.target.value as 'auto'|'exact'})}>
            <option value="auto">Auto · propose a safe fit</option><option value="exact">Exact · reject unsupported rise</option>
          </select>
          <button type="button" style={{...inputStyle,borderRadius:0}} onClick={()=>{
            const next={...(current.wingOverridesV41??{})};delete next[wing.id];update({wingOverridesV41:next});
          }}>Reset wing</button>
        </div>;
      })}
    </section>}
    <div style={{border:'1px solid #b4c9bb',padding:12,marginBottom:16,background:'#eef5f0'}}>
      <strong style={{display:'block',fontSize:13,marginBottom:8}}>Automatic building-envelope fit</strong>
      <label style={{...labelStyle,display:'flex',gap:8,alignItems:'center'}}>
        <input type="checkbox" checked={current.fitMode!=="exact"} onChange={e=>update({fitMode:e.target.checked?'auto':'exact'})}/>
        Fit roof planes to supported wall and upper-story connections
      </label>
      <p style={{fontSize:11,lineHeight:1.5,margin:0}}>Automatic mode preserves your requested roof pitch whenever possible. If that creates exposed geometry or upper-floor collisions, it calculates and shows an adjusted pitch in the V39 preview. Exact mode refuses geometry that cannot be constructed at the selected angle.</p>
    </div>
    <label style={labelStyle}>Roof type</label>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7,marginBottom:18}}>
      {styleOptions.map(style=><button key={style} type="button" onClick={()=>update({style})}
        style={{padding:11,borderRadius:8,border:style===current.style?"2px solid #315948":"1px solid #d1d8d1",background:style===current.style?"#dcebe2":"white",color:"#23372f",textTransform:"capitalize",fontWeight:600}}>{style}</button>)}
    </div>
    {!previewV40&&<div style={{border:'1px solid #d1d8d1',borderRadius:8,padding:12,marginBottom:16,background:'white'}}>
      <label style={{...labelStyle,display:'flex',alignItems:'center',gap:7}}>
        <input type="checkbox" checked={current.targetRidgeRise!==undefined} disabled={current.style==='flat'} onChange={e=>update({targetRidgeRise:e.target.checked?2:undefined})}/>
        Set peak rise above eaves (experimental engine)
      </label>
      {current.targetRidgeRise!==undefined && current.style!=='flat' && <>
        <label htmlFor="techuvo-roof-rise" style={labelStyle}>Peak rise: {current.targetRidgeRise.toFixed(2)} m</label>
        <input id="techuvo-roof-rise" type="range" min="0.25" max="8" step="0.25" value={current.targetRidgeRise} onChange={e=>update({targetRidgeRise:Number(e.target.value)})} style={{width:'100%'}} />
        <input aria-label="Exact peak rise in metres" type="number" min="0.25" max="10" step="0.25" value={current.targetRidgeRise} onChange={e=>{const v=Number(e.target.value);if(Number.isFinite(v)&&v>=0.25&&v<=10)update({targetRidgeRise:v});}} style={{...inputStyle,width:110,marginTop:8}} />
        <p style={{fontSize:11,lineHeight:1.5}}>Height is measured from this roof section's eaves. Each wing automatically calculates its own pitch. Flat roofs ignore this setting. Reaching the 70° solver limit caps the actual rise.</p>
      </>}
    </div>}
    <label style={labelStyle} htmlFor="techuvo-roof-pitch">Roof pitch: {current.pitch}°</label>
    <input id="techuvo-roof-pitch" type="range" min="2" max="55" step="1" disabled={current.style==="flat" || current.targetRidgeRise!==undefined}
      value={current.pitch} onChange={e=>update({pitch:Number(e.target.value)})} style={{width:"100%",marginBottom:20}} />
    <label style={labelStyle} htmlFor="techuvo-roof-overhang">Overhang: {Math.round(current.overhang*100)} cm</label>
    <input id="techuvo-roof-overhang" type="range" min="0" max="1.2" step="0.05"
      value={current.overhang} onChange={e=>update({overhang:Number(e.target.value)})} style={{width:"100%",marginBottom:20}} />
    <label style={labelStyle} htmlFor="techuvo-roof-ridge">Ridge direction</label>
    <select id="techuvo-roof-ridge" value={current.ridgeDirection} onChange={e=>update({ridgeDirection:e.target.value as RoofConfig["ridgeDirection"]})} style={{...inputStyle,marginBottom:20}}>
      <option value="auto">Automatic</option><option value="x">Along X axis</option><option value="z">Along Z axis</option>
    </select>
    <div style={{borderTop:'1px solid #d3dbd5',paddingTop:14,marginTop:12}}>
      <h4 style={{fontSize:15,margin:'0 0 8px'}}>Roof materials · Scanned PBR</h4>
      <p style={{fontSize:12,lineHeight:1.5}}>Choose a real roofing surface. The selection is independent of roof shape.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,marginBottom:12}}>
        {ROOF_PBR_FINISHES.map(item=><button type="button" key={item.id}
          onClick={()=>update({pbrMaterialId:item.id})}
          style={{minWidth:0,background:'#fff',textAlign:'left',padding:6,borderRadius:8,
            border:current.pbrMaterialId===item.id?'2px solid #315948':'1px solid #d1d8d1',color:'#23372f'}}>
          <img loading="lazy" alt="" src={`${import.meta.env.BASE_URL}material-library/assets/${item.assetId}/color.jpg`}
            style={{display:'block',width:'100%',height:70,objectFit:'cover',borderRadius:5}} />
          <span style={{display:'block',fontSize:11,fontWeight:600,marginTop:5}}>{item.name}</span>
        </button>)}
      </div>
      <button type="button" style={{...inputStyle,marginBottom:14}} onClick={()=>update({pbrMaterialId:undefined})}>
        Use original color finish
      </button>
    </div>
    <label style={labelStyle} htmlFor="techuvo-roof-finish">Roof finish</label>
    <select id="techuvo-roof-finish" value={current.finish} onChange={e=>update({finish:e.target.value as RoofConfig["finish"],pbrMaterialId:undefined})} style={inputStyle}>
      {finishOptions.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
    {!previewV40&&<p style={{fontSize:11,lineHeight:1.6,color:"#6b756e",marginTop:20}}>v1 roof planes use the bounding rectangle. Complex L/U footprints, dormers, valleys, waterproofing and structural design require further development.</p>}
  </div>;
}
