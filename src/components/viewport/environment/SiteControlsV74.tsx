import LightingStudioV8016B45
  from "./LightingStudioV8016B45";
import type {RenderExportPresetV774} from '../../../engine/render/renderQualityV774';
import { resolvedSiteVisualsV75, type SiteDisplayModeV75, type SiteVisualSettingsV75 } from '../../../engine/site/siteVisualsV75';
import { useEffect, useMemo, useState } from 'react';
import {createPortal} from 'react-dom';
import { useArchitectStore } from '../../../store/useArchitectStore';
import { defaultSiteV74, siteDimensionsV74, sitePlanWallsV74, type SiteConfigV74, type SitePresetV74 } from '../../../engine/site/siteModelV74';

const PRESETS: {value:SitePresetV74;label:string}[]=[
  {value:'pasture',label:'Open pasture / acreage'},
  {value:'woodland',label:'Wooded estate / timberland'},
  {value:'farm',label:'Working farm / crop land'},
  {value:'suburban',label:'Suburban / custom builder'},
  {value:'studio',label:'Architectural studio'},
];
const inputStyle={width:'100%',color:'#24444b',background:'white',border:'1px solid #bdcdd0',padding:'7px 8px',boxSizing:'border-box' as const,borderRadius:0};
const labelStyle={display:'grid',gap:4,fontSize:11,fontWeight:650 as const,color:'#45616a'};
export default function SiteControlsV74({onCapture,capturing,captureStatus,displayModeV75,onDisplayModeV75,exportPresetV774,onExportPresetV774,focusDockedV8052=false}:{
  onCapture:()=>void;capturing:boolean;captureStatus:string;focusDockedV8052?:boolean;
  displayModeV75:SiteDisplayModeV75;onDisplayModeV75:(mode:SiteDisplayModeV75)=>void;
  exportPresetV774:RenderExportPresetV774;onExportPresetV774:(preset:RenderExportPresetV774)=>void;
}) {
  const plan=useArchitectStore(s=>s.plan);
  const update=useArchitectStore(s=>s.updateSiteV74);
  const site=useMemo(()=>plan.siteV74??defaultSiteV74(sitePlanWallsV74(plan)),[plan.siteV74,plan.walls,plan.levels,plan.roof]);
  const dims=siteDimensionsV74(site.acreage,site.aspectRatio);
  const visuals=resolvedSiteVisualsV75(site.visualsV75);
  function applyVisuals(changes:Partial<SiteVisualSettingsV75>){apply({visualsV75:{...visuals,...changes}});}
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(focusDockedV8052)setOpen(true);},[focusDockedV8052]);
  useEffect(()=>{
    const reveal=()=>{setOpen(true);window.dispatchEvent(new Event('techuvo:v805:site-open'));};
    const close=()=>setOpen(false);
    window.addEventListener('techuvo:v80:open-site',reveal);
    window.addEventListener('techuvo:v805:platform-open',close);
    return ()=>{window.removeEventListener('techuvo:v80:open-site',reveal);window.removeEventListener('techuvo:v805:platform-open',close);};
  },[]);
  const [draftAcreage,setDraftAcreage]=useState(String(site.acreage));
  const [notice,setNotice]=useState('');
  useEffect(()=>{setDraftAcreage(String(site.acreage));},[site.acreage]);
  function apply(changes:Partial<SiteConfigV74>) {
    if(!update(changes))setNotice('No change made. Check the building footprint, lot size and 0.35 m minimum clearance.');
    else setNotice('Site saved in this project. Undo and redo are supported.');
  }
  function commitAcreage(){
    const value=Number(draftAcreage);
    if(!Number.isFinite(value)||value<0.1||value>1000){setNotice('Enter an acreage from 0.1 to 1000.');return;}
    apply({acreage:value});
  }
  const controls = <div className="techuvo-v805-scene-panel techuvo-v805-site-float" data-open-v805={open?'true':'false'} style={{position:'absolute',top:56,left:12,zIndex:56,pointerEvents:'auto',color:'#25454e',
    background:'rgba(251,253,253,.98)',border:'1px solid #b2cbd0',boxShadow:'0 9px 28px #16303a25',
    width:open?304:210,maxWidth:'calc(100% - 24px)',maxHeight:'calc(100% - 72px)',overflowY:'auto',fontFamily:'system-ui,sans-serif',fontSize:12}}>
    <button type="button" onClick={()=>{if(!open)window.dispatchEvent(new Event('techuvo:v805:site-open'));setOpen(!open);}} aria-expanded={open}
      style={{cursor:'pointer',width:'100%',padding:'11px 13px',border:0,color:'#1f444d',background:'transparent',
        fontWeight:750,textAlign:'left',display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>
      <span>Site · {site.acreage.toLocaleString()} ac</span><span>{open?'−':'+'}</span>
    </button>
    {open && <div style={{padding:'0 13px 13px',display:'grid',gap:12}}>
      <label style={labelStyle}>View mode
        <select aria-label="3D view mode" value={displayModeV75} onChange={e=>onDisplayModeV75(e.target.value as SiteDisplayModeV75)} style={inputStyle}>
          <option value="drafting">Drafting — grid and guides</option>
          <option value="presentation">Presentation — clean scenery</option>
          <option value="render">Render — no grid or lot guides</option>
        </select>
      </label>
      <LightingStudioV8016B45
        visuals={visuals}
        onChange={applyVisuals}
      />

      <label style={labelStyle}>Site environment
        <select aria-label="Site environment preset" value={site.preset}
          onChange={e=>apply({preset:e.target.value as SitePresetV74})} style={inputStyle}>
          {PRESETS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </label>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9,alignItems:'end'}}>
        <label style={labelStyle}>Lot acreage
          <input aria-label="Acreage" type="number" inputMode="decimal" min="0.1" max="1000" step="0.25"
            value={draftAcreage} onChange={e=>setDraftAcreage(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter')commitAcreage();}} style={inputStyle}/>
        </label>
        <button type="button" onClick={commitAcreage}
          style={{padding:8,border:'1px solid #50a5b1',background:'#e1f8fa',color:'#204a52',cursor:'pointer',fontWeight:700}}>
          Apply acreage
        </button>
      </div>
      <div style={{display:'flex',gap:5}}>
        {[1,5,10,25].map(acres=><button type="button" key={acres} onClick={()=>apply({acreage:acres})}
          style={{flex:1,border:'1px solid #bbd0d3',padding:7,cursor:'pointer',background:site.acreage===acres?'#cbeef0':'white',color:'#31565f'}}>{acres} ac</button>)}
      </div>
      <label style={labelStyle}>Parcel proportions
        <select value={site.aspectRatio} onChange={e=>apply({aspectRatio:Number(e.target.value)})} style={inputStyle}>
          <option value={0.5}>Long lot (1:2)</option>
          <option value={1}>Square lot (1:1)</option>
          <option value={2}>Wide lot (2:1)</option>
        </select>
      </label>
      <div style={{fontSize:11,color:'#4e6871'}}>Approx. {(dims.width*3.28084).toFixed(0)} × {(dims.depth*3.28084).toFixed(0)} ft · {(dims.areaSqMeters).toLocaleString(undefined,{maximumFractionDigits:0})} m²</div>
      <label style={{display:'flex',gap:8,alignItems:'center',cursor:'pointer'}}>
        <input type="checkbox" checked={site.boundaryVisible} onChange={e=>apply({boundaryVisible:e.target.checked})}/> Visible property lines
      </label>
      <label style={labelStyle}>Vegetation/detail quality
        <select style={inputStyle} value={site.sceneryQuality}
          onChange={e=>apply({sceneryQuality:e.target.value as SiteConfigV74['sceneryQuality']})}>
          <option value="low">Low — faster</option><option value="medium">Balanced</option><option value="high">High</option>
        </select>
      </label>
      <div style={{borderTop:'1px solid #dce7e9',paddingTop:11,display:'grid',gap:11}}>
        <strong style={{fontSize:12,color:'#2a5059'}}>V75 · Materials &amp; vegetation</strong>
        <label style={labelStyle}>Tree collection
          <select value={visuals.treeCollection} aria-label="Tree collection" onChange={e=>applyVisuals({treeCollection:e.target.value as SiteVisualSettingsV75['treeCollection']})} style={inputStyle}>
            <option value="mixed">Mixed — pine, oak, birch</option>
            <option value="evergreen">Evergreen — pine</option>
            <option value="deciduous">Deciduous — oak and birch</option>
          </select>
        </label>
        <label style={labelStyle}>Tree density · {visuals.treeDensity}%
          <input aria-label="Tree density" type="range" min={0} max={100} step={5} value={visuals.treeDensity} onChange={e=>applyVisuals({treeDensity:Number(e.target.value)})} />
        </label>
        <label style={labelStyle}>Tree model source
          <select value={visuals.treeAssetSource} onChange={e=>applyVisuals({treeAssetSource:e.target.value as SiteVisualSettingsV75['treeAssetSource']})} style={inputStyle}>
            <option value="procedural">Built-in optimized trees</option>
            <option value="glb">Custom GLB assets (fallback if missing)</option>
          </select>
        </label>
        <label style={labelStyle}>Ground material
          <select value={visuals.groundFinish} onChange={e=>applyVisuals({groundFinish:e.target.value as SiteVisualSettingsV75['groundFinish']})} style={inputStyle}>
            <option value="auto">Match environment</option><option value="grass">Grass</option>
            <option value="soil">Soil</option><option value="forest-floor">Forest floor</option>
          </select>
        </label>
        <label style={{display:'flex',gap:8,alignItems:'center',cursor:'pointer'}}>
          <input type="checkbox" checked={visuals.scannedPbr} onChange={e=>applyVisuals({scannedPbr:e.target.checked})}/> Use scanned PBR maps when available
        </label>
        <label style={{display:'flex',gap:8,alignItems:'center',cursor:'pointer'}}>
          <input type="checkbox" checked={visuals.boundaryInPresentation} onChange={e=>applyVisuals({boundaryInPresentation:e.target.checked})}/> Show lot lines in presentation
        </label>
        <div style={{fontSize:10,color:'#71868d',lineHeight:1.5}}>Models are loaded from public/assets/site/trees. Missing files retain optimized trees. No third-party models are bundled.</div>
      </div>
      <div style={{borderTop:'1px solid #dce7e9',paddingTop:11,display:'grid',gap:10}}>
        <strong style={{fontSize:12,color:'#2a5059'}}>V75.2 · Site grounding &amp; scale</strong>
        <label style={labelStyle}>Visual ground transition at building
          <select aria-label="Site pad blend" value={visuals.padTransitionV752}
            onChange={e=>applyVisuals({padTransitionV752:e.target.value as SiteVisualSettingsV75['padTransitionV752']})} style={inputStyle}>
            <option value="auto">Match environment</option>
            <option value="grass">Soft grass edge</option>
            <option value="gravel">Gravel apron</option>
            <option value="soil">Compacted earth</option>
            <option value="concrete">Concrete-toned transition</option>
            <option value="none">No site transition</option>
          </select>
        </label>
        <label style={labelStyle}>Transition width · {(visuals.padTransitionWidthV752??2.4).toFixed(1)} m
          <input aria-label="Site pad transition width" type="range" min={0.5} max={8} step={0.5}
            value={visuals.padTransitionWidthV752}
            onChange={e=>applyVisuals({padTransitionWidthV752:Number(e.target.value)})}/>
        </label>
        <label style={{display:'flex',gap:8,alignItems:'center',cursor:'pointer'}}>
          <input type="checkbox" checked={visuals.perimeterScaleTreesV752}
            onChange={e=>applyVisuals({perimeterScaleTreesV752:e.target.checked})}/>
          Add acreage-scale perimeter trees
        </label>
        <label style={{display:'flex',gap:8,alignItems:'center',cursor:'pointer'}}>
          <input type="checkbox" checked={visuals.cornerMarkersV752}
            onChange={e=>applyVisuals({cornerMarkersV752:e.target.checked})}/>
          Show subtle parcel corner markers (5+ acres)
        </label>
        <div style={{fontSize:10,color:'#71868d',lineHeight:1.5}}>
          These are site-only visual layers. Structural slabs, template porches, door openings
          and Rapier colliders are unchanged; unexplained foundation geometry requires a separate ownership audit.
        </div>
      </div>
      <div style={{borderTop:'1px solid #dce7e9',paddingTop:11,display:'grid',gap:10}}>
        <strong style={{fontSize:12,color:'#2a5059'}}>V77.2 · Sky &amp; daylight</strong>
        <label style={labelStyle}>Sky environment
          <select aria-label="Sky environment" value={visuals.skyPresetV772}
            onChange={e=>applyVisuals({skyPresetV772:e.target.value as SiteVisualSettingsV75['skyPresetV772']})} style={inputStyle}>
            <option value="clear">Clear blue sky</option>
            <option value="partly-cloudy">Partly cloudy daylight</option>
            <option value="golden-hour">Golden hour</option>
            <option value="overcast">Overcast daylight</option>
          </select>
        </label>
        <label style={labelStyle}>Sky image source
          <select aria-label="Sky image source" value={visuals.skyAssetSourceV772}
            onChange={e=>applyVisuals({skyAssetSourceV772:e.target.value as SiteVisualSettingsV75['skyAssetSourceV772']})} style={inputStyle}>
            <option value="bundled">Bundled procedural sky (offline)</option>
            <option value="hdri">Local HDRI · Poly Haven (CC0)</option>
          </select>
        </label>
        <label style={labelStyle}>Horizon haze · {visuals.skyHazeV772}%
          <input aria-label="Horizon haze" type="range" min={0} max={100} step={5}
            value={visuals.skyHazeV772} onChange={e=>applyVisuals({skyHazeV772:Number(e.target.value)})}/>
        </label>
        <div style={{fontSize:10,color:'#71868d',lineHeight:1.5}}>
          The visible sky and building reflections share one map. Optional local 1K HDRIs are read
          from public/assets/site/skies-v772. Missing HDRIs fall back to the bundled sky.
          Studio uses its existing neutral background.
        </div>
      </div>
      <label style={labelStyle}>Front parcel edge
        <select style={inputStyle} value={site.frontEdge} onChange={e=>apply({frontEdge:e.target.value as SiteConfigV74['frontEdge']})}>
          <option value="south">South (+Z)</option><option value="north">North (−Z)</option>
          <option value="east">East (+X)</option><option value="west">West (−X)</option>
        </select>
      </label>
      <div style={{borderTop:'1px solid #dce7e9',paddingTop:11,display:'grid',gap:9}}>
        <strong style={{fontSize:12,color:'#2a5059'}}>V77.4 · Capture quality</strong>
        <label style={labelStyle}>PNG export resolution
          <select aria-label="PNG export resolution" style={inputStyle} value={exportPresetV774}
            disabled={capturing} onChange={e=>onExportPresetV774(e.target.value as RenderExportPresetV774)}>
            <option value="standard">1920 × 1080 · Balanced</option>
            <option value="detailed">2560 × 1440 · Detailed</option>
            <option value="ultra">3840 × 2160 · Ultra (4K)</option>
          </select>
        </label>
        <div style={{fontSize:10,color:'#71868d',lineHeight:1.5}}>
          Offscreen antialiasing and high-quality downsampling. Captures are local PNG previews;
          package credits and online gallery are unchanged. In Presentation and Render modes, exported PNGs include the same SSAO settings as the viewport; Drafting captures remain AO-free.
        </div>
      </div>
      <button type="button" disabled={capturing} onClick={onCapture} style={{padding:'10px 12px',cursor:capturing?'wait':'pointer',
        border:'1px solid #45a5b0',color:'#1a4851',background:'#dff8fa',fontWeight:750}}>
        {capturing?'Capturing…':'Capture PNG (local preview)'}
      </button>
      {captureStatus && <div role="status" style={{fontSize:11,color:'#356972'}}>{captureStatus}</div>}
      {notice && <div role="status" style={{fontSize:11,color:'#386169'}}>{notice}</div>}
      <div style={{fontSize:10,color:'#71868d',lineHeight:1.5}}>Building move/rotation and paid render credits are not enabled until scene physics and backend settlement are connected.</div>
    </div>}
  </div>;
  const [portalTargetV44F,setPortalTargetV44F] =
    useState<HTMLElement | null>(null);

  useEffect(()=>{
    const target = focusDockedV8052
      ? document.getElementById('techuvo-v8052-site-slot')
      : null;

    setPortalTargetV44F(previous =>
      previous === target ? previous : target
    );
  });

  return focusDockedV8052 && portalTargetV44F
    ? createPortal(controls,portalTargetV44F)
    : null;
}


// TECHUVO_SCENE_MENU_V60
export function SceneQuickControlsV60({
  mode,onClose,onMode
}:{
  mode:"scene"|"lighting";
  onClose:()=>void;
  onMode:(value:"scene"|"lighting")=>void;
}){

  const plan=useArchitectStore(s=>s.plan);
  const update=useArchitectStore(s=>s.updateSiteV74);
  const [notice,setNotice]=useState("");

  const site=useMemo(
    ()=>plan.siteV74??
      defaultSiteV74(sitePlanWallsV74(plan)),
    [plan]
  );

  const visuals=resolvedSiteVisualsV75(site.visualsV75);

  function apply(changes:Partial<SiteConfigV74>){
    const success=update(changes);

    setNotice(success
      ?""
      :"Unable to apply scene change.");

    return success;
  }

  return <section
    className="techuvo-scene-menu-v60"
    aria-label="Scene and lighting settings"
    onPointerDown={event=>event.stopPropagation()}
  >

    <header>
      <strong>
        {mode==="scene"?"Scene":"Lighting"}
      </strong>

      <button
        type="button"
        aria-label="Close scene settings"
        onClick={onClose}
      >×</button>
    </header>

    <div className="techuvo-scene-tabs-v60">
      <button type="button"
        aria-pressed={mode==="scene"}
        onClick={()=>onMode("scene")}>Scene</button>

      <button type="button"
        aria-pressed={mode==="lighting"}
        onClick={()=>onMode("lighting")}>Lighting</button>
    </div>

    {mode==="scene" && <>

      {PRESETS.map(preset=>
        <button
          type="button"
          key={preset.value}
          aria-pressed={site.preset===preset.value}
          onClick={()=>{
            if(apply({preset:preset.value})){
              onClose();
            }
          }}
        >
          {preset.label}
        </button>
      )}

      <label style={labelStyle}>
        Sky environment

        <select
          style={inputStyle}
          value={visuals.skyPresetV772}
          onChange={event=>apply({
            visualsV75:{
              ...visuals,
              skyPresetV772:event.target.value as
                SiteVisualSettingsV75["skyPresetV772"]
            }
          })}
        >
          <option value="clear">Clear sky</option>
          <option value="partly-cloudy">Partly cloudy</option>
          <option value="golden-hour">Golden hour</option>
          <option value="overcast">Overcast</option>
        </select>

      </label>

    </>}

    {mode==="lighting" &&
      <LightingStudioV8016B45
        visuals={visuals}
        onChange={changes=>apply({
          visualsV75:{...visuals,...changes}
        })}
      />
    }

    {notice && <small role="status">{notice}</small>}

    <button type="button"
      onClick={onClose}>Done</button>

  </section>;
}
