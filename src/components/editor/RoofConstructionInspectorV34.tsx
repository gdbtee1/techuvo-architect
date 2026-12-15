// TECHUVO_CONSTRUCTION_INSPECTOR_V34: live, template-agnostic support calculations.
import {useMemo} from 'react';
import {useArchitectStore} from '../../store/useArchitectStore';
import {analyzeRoofConstructionV34} from '../../engine/geometry/roofConstructionV34';

export default function RoofConstructionInspectorV34(){
 const plan=useArchitectStore(s=>s.plan);
 const updateRoof=useArchitectStore(s=>s.updateRoof);
 const report=useMemo(()=>analyzeRoofConstructionV34(plan),[plan]);
 const shed=plan.roof?.style==='shed';
 const riseLimit=Math.min(...report.masses.filter(m=>m.supportSpan>0).map(m=>m.suggestedPitchDegrees));
 const highWall=report.masses.some(m=>m.reason==='HIGH_WALL_REQUIRED');
 return <section aria-label="Roof construction checks" style={{background:'#f4f6f8',border:'1px solid #bfcbd2',padding:12,marginBottom:14,borderRadius:0,fontSize:12,color:'#1c3741'}}>
  <strong style={{fontSize:13}}>Construction &amp; support checks</strong>
  <p style={{lineHeight:1.5,margin:'6px 0 9px'}}>Calculated from live walls on all levels. These are design constraints—not structural engineering approval.</p>
  <p style={{margin:'4px 0'}}>Roof masses: {report.masses.length} · Blocked: {report.masses.filter(m=>m.status==='blocked').length}</p>
  {report.masses.map(m=><div key={m.id} style={{borderTop:'1px solid #cbd5dc',paddingTop:7,marginTop:7}}>
   <strong>{m.levelId} · {m.style.toUpperCase()} · {m.status==='blocked'?'Needs design review':'Geometry proposal'}</strong>
   {m.supportSpan>0&&<div>Support span: {m.supportSpan.toFixed(2)} m · Required rise: {m.requiredRise.toFixed(2)} m</div>}
   {m.supportSpan>0&&<div>{shed?'High-side support':'Ridge'} elevation: {m.highWallElevation.toFixed(2)} m</div>}
   {m.status==='blocked'&&<p role="status" style={{color:'#9a3b20',lineHeight:1.5,margin:'5px 0'}}>{m.description}</p>}
  </div>)}
  {shed&&highWall&&Number.isFinite(riseLimit)&&riseLimit>=2&&<button type="button"
   onClick={()=>updateRoof({pitch:Math.max(2,Math.floor(riseLimit*10)/10)})}
   style={{border:'1px solid #346f68',borderRadius:0,padding:'9px 10px',background:'#e1f2ee',color:'#1f514d',marginTop:10,cursor:'pointer',fontWeight:600,width:'100%'}}>
   Reduce global Shed pitch to ≤ {Math.floor(riseLimit*10)/10}°
  </button>}
  {shed&&highWall&&Number.isFinite(riseLimit)&&riseLimit<2&&<p role="status" style={{color:"#9a3b20"}}>Even the minimum 2° control pitch cannot meet the automatic-rise limit. Split this roof into supported sections.</p>}
  <p style={{lineHeight:1.5,margin:'9px 0 0',opacity:.75}}>Gable: paired eave walls, a common ridge and gable-wall infill. Shed: low wall, deliberate uphill direction and correctly sized high wall. Complex joined roofs require a separate valley/wall-junction solve.</p>
 </section>;
}
