/** Techuvo V80.7: explicit, read-only comparison in Roof Designer.
 * No preview selection, saved roof settings, URL, or building geometry is changed.
 */
import { useRef, useState, type CSSProperties } from 'react';
import type { FloorPlan } from '../../types/architecture';
import type { RoofComparisonV807 } from '../../engine/geometry/roofDiagnosticsV807';

const btn: CSSProperties = {
  border:'1px solid #a9b7b4',padding:'9px 11px',color:'#1d3a39',background:'#fff',
  borderRadius:0,fontSize:12,fontWeight:700,cursor:'pointer',textAlign:'left',
};
export default function RoofDiagnosticsV807({plan}:{plan:FloorPlan}) {
  const [report,setReport] = useState<RoofComparisonV807 | null>(null);
  const [error,setError] = useState<string | null>(null);
  const [running,setRunning] = useState(false);
  const reportedPlan = useRef<FloorPlan | null>(null);
  const stale = !!report && reportedPlan.current !== plan;
  const run = async () => {
    if (running) return;
    setRunning(true); setError(null);
    try {
      // This is deliberately on demand; V41 can be expensive for large plans.
      const module = await import('../../engine/geometry/roofDiagnosticsV807');
      const requested = typeof window === 'undefined' ? null :
        new URLSearchParams(window.location.search).get('roofPreview');
      const next = module.compareRoofSystemsV807(plan,requested);
      reportedPlan.current = plan;
      setReport(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setReport(null);
    } finally { setRunning(false); }
  };
  const exportJson = () => {
    if(!report)return;
    const file = new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'techuvo-roof-comparison-v807.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),500);
  };
  return <section aria-label="Roof engine diagnostics" style={{border:'1px solid #94a9a7',background:'#eef5f4',padding:12,marginBottom:14,color:'#233e3d'}}>
    <div style={{fontSize:12,fontWeight:800,letterSpacing:'.04em'}}>ROOF ENGINE DIAGNOSTICS · V80.10</div>
    <p style={{fontSize:11,lineHeight:1.5,margin:'6px 0 10px'}}>Compare the existing V19/V18 roof and V20 wall closure with the V41/V40 candidate for this project. Read-only: no roof or pitch changes are saved.</p>
    <button type="button" onClick={()=>void run()} disabled={running} style={{...btn,width:'100%',background:'#dceeee',cursor:running?'wait':'pointer'}}>
      {running ? 'Checking current building…' : report ? 'Run comparison again' : 'Run roof engine comparison'}
    </button>
    {error && <p role="alert" style={{fontSize:12,color:'#9b3227',overflowWrap:'anywhere'}}>Audit could not complete: {error}. Project unchanged.</p>}
    {report && <div role="region" aria-label="Roof diagnostic results" style={{fontSize:12,lineHeight:1.5,marginTop:10}}>
      {stale && <p role="status" style={{background:'#ffedcf',padding:7,fontWeight:700}}>Building changed after this report. Run the comparison again before relying on the results.</p>}
      <div style={{padding:'7px 0',borderTop:'1px solid #bdceca'}}>
        <strong>Ordinary renderer:</strong> {report.legacy.selectedGenerator}
        <div>Mesh: {report.legacy.mesh ? `${report.legacy.mesh.triangles} triangles; ${report.legacy.mesh.openEdges} open edges` : 'Not available'}</div>
        <div>V20 missing facade samples: <strong>{report.legacy.closureV20?.missingRoofSamples ?? 'Unknown'}</strong></div>
        <div>Roof below wall samples: {report.legacy.closureV20?.roofBelowWallSamples ?? 'Unknown'}</div>
        {report.legacy.closureV20 && <div>
          <div><strong>Unresolved facade spans:</strong> {report.legacy.closureV20.sampledUnresolvedSpanCount} ·
            ~{report.legacy.closureV20.unresolvedSpanLengthMeters.toFixed(2)} m of sampled facade</div>
          <div style={{fontSize:11,marginTop:4}}>Coordinates use saved model meters (x, z). The span length is a conservative sampled diagnostic, not proof of an open-air gap.</div>
          <div style={{maxHeight:115,overflow:'auto',fontSize:11,marginTop:5}}>
            {report.legacy.closureV20.sampledUnresolvedSpans.slice(0,8).map((g,i)=><div key={i}>
              {g.reason} · {g.levelId.slice(0,8)} · ({g.a.x}, {g.a.y}) → ({g.b.x}, {g.b.y}) · {g.lengthMeters.toFixed(2)} m
            </div>)}
          </div>
          {report.legacy.closureV20.unresolvedSpanReportTruncated && <strong>Diagnostic coordinate list truncated; use totals for full extent.</strong>}
        </div>}
      </div>
      <div style={{padding:'7px 0',borderTop:'1px solid #bdceca'}}>
        <strong>Advanced candidate:</strong> {report.advancedV41.selectedGenerator}
        <div>Geometry gate: {report.advancedV41.accepted?'Accepted for preview':'Rejected'} (not production-approved)</div>
        <div>Unresolved junctions: <strong>{report.advancedV41.unresolvedJunctions.length}</strong></div>
        <div>Roof coverage gaps: {report.advancedV41.uncoveredSamples}</div>
        {report.advancedV41.fallbackReasons.length>0 && <div>Fallback: {report.advancedV41.fallbackReasons.slice(0,4).join(', ')}</div>}
      </div>
      <div style={{padding:'8px 0',borderTop:'1px solid #bdceca'}}>
        <strong>Universal roof contract · V80.10</strong>
        <div>Candidate: <strong>{report.universalContractV8010.state}</strong> — NOT production-approved</div>
        <div>Wall support: {report.universalContractV8010.supportSpanCount} exterior edge spans · {report.universalContractV8010.supportLengthMeters.toFixed(2)} m</div>
        <div>Topology signature: {report.universalContractV8010.topologySignature}</div>
        {report.universalContractV8010.issues.filter(x=>x.severity!=='info').slice(0,5).map((x,i)=><div key={i} style={{color:x.severity==='error'?'#9b3227':'#745900',fontSize:11}}>{x.code}: {x.message}</div>)}
        <div style={{fontSize:11}}>This contract validates candidate/roof-support inputs; actual roof-to-wall air sealing and engineering remain unverified.</div>
      </div>
      <div style={{padding:'7px 0',borderTop:'1px solid #bdceca'}}>
        <strong>Roof input sources:</strong> {report.inputV64B.levels.map(x=>`${x.levelId.slice(0,8)}: ${x.reason}`).join(' · ') || 'No levels'}
      </div>
      <div style={{borderTop:'1px solid #bdceca',paddingTop:8}}>
        <strong>Findings ({report.findings.length})</strong>
        <div style={{maxHeight:170,overflowY:'auto'}}>
          {report.findings.map(item=><div key={item.code} style={{padding:'5px 0',borderBottom:'1px solid #d0dbd8'}}>
            <strong style={{color:item.severity==='error'?'#9b3227':'#4d5857'}}>{item.code}</strong>
            <div>{item.explanation}</div>
          </div>)}
        </div>
      </div>
      <button type="button" style={{...btn,width:'100%',marginTop:10}} onClick={exportJson} disabled={stale}>Download roof diagnostic JSON</button>
      <p style={{fontSize:10,color:'#5c6866',marginBottom:0}}>Not a guarantee of sealed roof geometry or construction compliance. V41 is only a comparison; fitted pitches are not applied.</p>
    </div>}
  </section>;
}
