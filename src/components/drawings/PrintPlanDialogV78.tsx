import { useMemo, useState } from 'react';
import type { FloorPlan } from '../../types/architecture';
import { detectPlanarRooms } from '../../engine/geometry/planarRooms';
import { type SheetSizeV78, type SheetScaleV78 } from '../../engine/drawings/drawingSheetV78';
import { buildDrawingPackageV79 } from '../../engine/drawings/drawingPackageV79';
import { auditBuildingIntegrityV792 } from '../../engine/validation/buildingIntegrityV792';
import {auditConstructionDependenciesV795} from '../../engine/validation/constructionDependenciesV795';
import {buildStairSectionsV798} from '../../engine/validation/stairSectionsV798';
import {auditDrawingConsistencyV7910} from '../../engine/validation/drawingConsistencyV7910';
import './PrintPlanDialogV78.css';

type Props={plan:FloorPlan;onClose:()=>void};
const svgDownload = (svg:string, filename:string) => {
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),2000);
};
const jsonDownload = (value:string, filename:string) => {
  const url=URL.createObjectURL(new Blob([value],{type:'application/json;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),2000);
};
const safeFile=(s:string)=>s.toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'floor-plan';
export default function PrintPlanDialogV78({plan,onClose}:Props){
  const levels=plan.levels?.length?plan.levels.map(l=>({id:l.id,name:l.name})): [{id:'current',name:'Floor Plan'}];
  const [levelId,setLevelId]=useState(plan.activeLevelId??levels[0].id);
  const [size,setSize]=useState<SheetSizeV78>('arch-d');
  const [scale,setScale]=useState<SheetScaleV78>('auto');
  const [message,setMessage]=useState<string>('');
  const [includeSchedule,setIncludeSchedule]=useState(true);
  const [includeStairSections,setIncludeStairSections]=useState(false);
  const [previewPage,setPreviewPage]=useState<'plan'|'schedule'|'stair'>('plan');
  const [selectedStairSection,setSelectedStairSection]=useState(0);
  const drawing=useMemo(()=>{
    const level=plan.levels?.find(l=>l.id===levelId);
    const source = level && plan.activeLevelId!==levelId ? level : plan;
    const walls=source.walls;
    const openings=source.openings;
    const spaces=source.spaces;
    return buildDrawingPackageV79({
      projectName:plan.name, levelName:level?.name??'Floor Plan',
      sheetNumber:`A-${101+Math.max(0,levels.findIndex(l=>l.id===levelId))}`,
      walls,openings,spaces,rooms:detectPlanarRooms(walls),sheetSize:size,scale,
      issuedOn:new Date().toISOString().slice(0,10),
    });
  },[plan,levelId,size,scale]);
  const integrity=useMemo(()=>auditBuildingIntegrityV792(plan),[plan]);
  const dependencyReview=useMemo(()=>auditConstructionDependenciesV795(plan),[plan]);
  const drawingParity=useMemo(()=>auditDrawingConsistencyV7910(plan,{sheetSize:size,scale,selectedLevelId:levelId,selectedDrawing:drawing}),[plan,size,scale,levelId,drawing]);
  const selectedParity=drawingParity.floors.find(f=>f.levelId===levelId);
  const critical=integrity.findings.filter(f=>f.severity==='error');
  const cautions=integrity.findings.filter(f=>f.severity==='warning');
  const hasCritical=critical.length>0||dependencyReview.errors>0||(selectedParity?.errors??0)>0;
  const sheet=drawing.plan;
  const stairSections=useMemo(()=>buildStairSectionsV798(plan,sheet.paperWidthMm,sheet.paperHeightMm),[plan,sheet.paperWidthMm,sheet.paperHeightMm]);
  const pageSvgs=[sheet.svg,...(includeSchedule?drawing.schedules.map(s=>s.svg):[]),...(includeStairSections?stairSections.sheets.map(s=>s.svg):[])];
  const previewSvg=previewPage==='schedule'&&drawing.schedules.length?drawing.schedules[0].svg:previewPage==='stair'&&stairSections.sheets.length?stairSections.sheets[Math.min(selectedStairSection,stairSections.sheets.length-1)].svg:sheet.svg;
  const filename=`${safeFile(plan.name)}-${safeFile(levels.find(l=>l.id===levelId)?.name??'plan')}`;
  const print=()=>{
    if(hasCritical){setMessage('Critical geometry issues detected. Review the model integrity report before exporting dimensioned drawings.');return;}
    if(!sheet.printable){setMessage('Fix the sheet scale or empty plan before printing.');return;}
    const printWindow=window.open('','_blank');
    if(!printWindow){setMessage('Your browser blocked the print preview window. Allow pop-ups for localhost and try again.');return;}
    const pageW=sheet.paperWidthMm,pageH=sheet.paperHeightMm;
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Techuvo Floor Plan — Print</title><style>
      @page { size: ${pageW}mm ${pageH}mm; margin: 0; }
      html,body{margin:0;padding:0;background:white;}
      .techuvo-printed-page{width:${pageW}mm;height:${pageH}mm;page-break-after:always;break-after:page;}
      .techuvo-printed-page:last-child{page-break-after:auto;break-after:auto;}
      svg{display:block;width:${pageW}mm;height:${pageH}mm;}
      @media screen { body{background:#e5e5e5;padding:12px} .techuvo-printed-page{margin:0 auto 15px;box-shadow:0 4px 20px #888} }
      @media print{html,body{margin:0;padding:0;} .techuvo-printed-page{overflow:hidden;} }
      </style></head><body>${pageSvgs.map(s=>`<div class="techuvo-printed-page">${s}</div>`).join('')}<script>window.addEventListener('load',()=>{setTimeout(()=>window.print(),250)});<\/script></body></html>`);
    printWindow.document.close();
    setMessage(`${pageSvgs.length} sheet(s) sent to print. Choose Actual size / 100% and disable Fit to page. Save as PDF for a print shop.`);
  };
  const downloadReport=()=>jsonDownload(JSON.stringify({projectId:plan.id,projectName:plan.name,generatedOn:new Date().toISOString(),...integrity,constructionDependenciesV795:dependencyReview,drawingConsistencyV7910:drawingParity,stairSectionsV798:{version:stairSections.version,units:stairSections.units,checkedStairs:stairSections.checkedStairs,headroomCertified:false,structuralApproved:false,codeApproved:false,findings:stairSections.findings,sheets:stairSections.sheets.map(s=>({stairId:s.stairId,branch:s.branch,minimumMeasuredMeters:s.minimumMeasuredMeters}))}},null,2),`${filename}-integrity-report.json`);
  return <div className="techuvo-drawings-backdrop-v78" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className="techuvo-drawings-dialog-v78" role="dialog" aria-modal="true" aria-label="Print floor plans">
      <header className="techuvo-drawings-head-v78"><div><strong>Floor Plans & Printing</strong><small>Preliminary architectural concept · Vector linework</small></div><button type="button" onClick={onClose} aria-label="Close print dialog">×</button></header>
      <div className="techuvo-drawings-body-v78">
        <aside className="techuvo-drawings-settings-v78">
          <label>Building level<select value={levelId} onChange={e=>setLevelId(e.target.value)}>{levels.map(l=><option value={l.id} key={l.id}>{l.name}</option>)}</select></label>
          <label>Paper size<select value={size} onChange={e=>setSize(e.target.value as SheetSizeV78)}><option value="arch-d">ARCH D · 36 × 24 in</option><option value="tabloid">Tabloid · 17 × 11 in</option></select></label>
          <label>Architectural scale<select value={scale} onChange={e=>setScale(e.target.value as SheetScaleV78)}><option value="auto">Auto · choose a valid printed scale</option><option value="1:48">1/4&quot; = 1&apos;-0&quot; (1:48)</option><option value="1:96">1/8&quot; = 1&apos;-0&quot; (1:96)</option><option value="1:50">1:50</option><option value="1:100">1:100</option><option value="1:200">1:200</option></select></label>
          <div className="techuvo-drawings-summary-v78"><strong>Sheet A-{101+Math.max(0,levels.findIndex(l=>l.id===levelId))}</strong><span>Printed scale: {sheet.scaleLabel}</span><span>{sheet.roomsDrawn} detected rooms</span><span>{sheet.openingsDrawn} hosted openings</span><span>{drawing.schedules.length} opening schedule page(s)</span></div>
          <section className="techuvo-integrity-v792" aria-label="Building integrity review">
            <strong>Building integrity · V79.2</strong>
            <div className="techuvo-integrity-summary-v792"><b>{integrity.errors} critical</b><span>{integrity.warnings} review items</span><span>{integrity.infos} notices</span></div>
            <p>{hasCritical?'Dimensioned exports are blocked until critical geometry problems are fixed.':integrity.warnings?'No critical errors found by this audit; geometry and construction details still require review.':'No issues found in the implemented checks; this is not construction or code approval.'}</p>
            {(critical.length?critical:cautions).slice(0,6).map((f,i)=><p key={`${f.code}-${f.objectId??i}`} className="techuvo-integrity-issue-v792"><b>{f.code}</b> · {f.message}</p>)}
            {critical.length+cautions.length>6&&<p>Additional findings are included in the downloadable report.</p>}
            <button type="button" onClick={downloadReport}>Download geometry integrity report (JSON)</button>
          </section>
          <section className="techuvo-integrity-v792" aria-label="Cross-system construction dependency review">
            <strong>Building dependencies · V79.9</strong>
            <div className="techuvo-integrity-summary-v792"><b>{dependencyReview.errors} critical</b><span>{dependencyReview.reviewItems} review items</span><span>{dependencyReview.checkedStairs} stairs checked</span></div>
            <p>{dependencyReview.errors?'Newly detected cross-system geometry defects must be corrected before dimensioned printing.':'Measured dependency checks passed; stair headroom, structural support and code compliance are not certified.'}</p>
            {dependencyReview.findings.filter(f=>f.severity==='error').slice(0,4).map((f,i)=><p key={`${f.code}-${f.owner}-${i}`} className="techuvo-integrity-issue-v792"><b>{f.code}</b> · {f.message}</p>)}
            <button type="button" onClick={downloadReport}>Download combined integrity report (JSON)</button>
          </section>
          <section className="techuvo-integrity-v792" aria-label="Drawing and model parity review">
            <strong>Drawing / model parity · V79.10</strong>
            <div className="techuvo-integrity-summary-v792"><b>{selectedParity?.errors??0} selected-floor mismatches</b><span>{drawingParity.levelsChecked} floors checked</span><span>{drawingParity.reviewItems} review items</span></div>
            <p>{selectedParity?.errors?'This floor cannot be dimensioned/printed until source-to-vector mismatches are corrected.':'Saved measurements, sheet dimensions, opening schedules and tags passed implemented parity checks. This is not 3D geometry or construction certification.'}</p>
            {selectedParity?.findings.filter(f=>f.severity==='error').slice(0,5).map((f,i)=><p key={`${f.code}-${i}`} className="techuvo-integrity-issue-v792"><b>{f.code}</b> · {f.message}</p>)}
            {drawingParity.floors.some(f=>f.levelId!==levelId&&f.errors>0)&&<p>Other floors have drawing mismatches. See downloadable combined report before assembling a multi-floor package.</p>}
            <button type="button" onClick={downloadReport}>Download complete multi-level parity report (JSON)</button>
          </section>
          <label className="techuvo-print-checkbox-v79"><input type="checkbox" checked={includeSchedule} onChange={e=>setIncludeSchedule(e.target.checked)}/> Include door/window schedules when printing</label>
          <section className="techuvo-integrity-v792" aria-label="Preliminary stair sections">
            <strong>Stair sections · V79.8</strong>
            <div className="techuvo-integrity-summary-v792"><span>{stairSections.checkedStairs} stairs checked</span><span>{stairSections.sheets.length} section sheets</span><b>{stairSections.findings.filter(f=>f.severity==='error').length} possible obstructions</b></div>
            <p>Generated from actual V47 treads and modeled upper-floor slabs. These unfolded sections are NOT TO SCALE and are NOT construction or code approval.</p>
            <label className="techuvo-print-checkbox-v79"><input type="checkbox" checked={includeStairSections} onChange={e=>setIncludeStairSections(e.target.checked)} disabled={!stairSections.sheets.length}/> Include preliminary stair sections when printing</label>
            {stairSections.sheets.length>0&&<label>Stair section sheet<select value={Math.min(selectedStairSection,stairSections.sheets.length-1)} onChange={e=>{setSelectedStairSection(Number(e.target.value));setPreviewPage('stair');}}>{stairSections.sheets.map((s,i)=><option value={i} key={`${s.stairId}-${s.branch}`}>{s.stairName} · branch {s.branch+1}</option>)}</select></label>}
            {stairSections.findings.filter(f=>f.severity==='error').slice(0,3).map((f,i)=><p key={`${f.code}-${i}`} className="techuvo-integrity-issue-v792"><b>{f.code}</b> · {f.message}</p>)}
            {stairSections.sheets.length>0&&<button type="button" onClick={()=>svgDownload(stairSections.sheets[Math.min(selectedStairSection,stairSections.sheets.length-1)].svg,`${filename}-stair-section-${selectedStairSection+1}.svg`)}>Download preliminary stair section SVG</button>}
          </section>
          <label>Preview sheet<select value={previewPage} onChange={e=>setPreviewPage(e.target.value as 'plan'|'schedule'|'stair')}><option value="plan">Floor Plan · A-101+</option><option value="schedule" disabled={!drawing.schedules.length}>Opening Schedule · A-601+</option><option value="stair" disabled={!stairSections.sheets.length}>Preliminary Stair Section · Schematic</option></select></label>
          {sheet.warnings.length>0 && <div className="techuvo-drawings-warning-v78"><strong>Drawing review needed</strong>{sheet.warnings.map((w,i)=><p key={i}>{w}</p>)}</div>}
          <button type="button" className="primary" disabled={!sheet.printable||hasCritical} onClick={print}>Print / Save as PDF</button>
          <button type="button" disabled={hasCritical||!sheet.printable} onClick={()=>svgDownload(sheet.svg,`${filename}.svg`)}>Download vector SVG</button>
          {message&&<p className="techuvo-drawings-notice-v78" role="status">{message}</p>}
          <p className="techuvo-drawings-footnote-v78">V79.10 checks dimensional drawing and schedule consistency across saved levels, without independently certifying rendered 3D mesh or local building code. V79.8 adds preliminary unfolded stair sections. These are not true orthographic sections and do not establish full headroom. V79.2 audits wall dimensions/overlaps, openings, saved room polygons, stair rises and explicit slab cutouts; V79.5 checks cross-level dependencies and flags headroom review; V79.9 checks the existing wall-driven slab and ceiling compilers and protects authored roof-area ownership. Edits are not structurally or code-certified. V79.1 draws preliminary dimension chains and opening schedules. Door handing and structural status are unverified. <b>Print at 100% / Actual size</b> and verify a known dimension on paper. Native PDF/DXF and full three-tier dimensioning remain future phases.</p>
        </aside>
        <div className="techuvo-drawings-preview-v78"><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}`} alt="Scale-aware vector floor-plan sheet preview"/><span>{previewPage==='schedule'?'Opening schedule preview':previewPage==='stair'?'Preliminary unfolded stair section (not to scale)':'Dimensioned floor plan preview'} · Not for construction</span></div>
      </div>
    </section>
  </div>;
}
