/** Read-only diagnostics panel: does not modify walls, levels or saved projects. */
import {useMemo,useState} from 'react';
import {useArchitectStore} from '../../store/useArchitectStore';
import {auditConstructionConflictsV69} from '../../engine/geometry/constructionConflictsV69';
export default function ConstructionConflictPanelV69(){
  const plan=useArchitectStore(s=>s.plan);
  const report=useMemo(()=>auditConstructionConflictsV69(plan),[plan]);
  const [expanded,setExpanded]=useState(false);
  const [copied,setCopied]=useState(false);
  const hard=report.issues.filter(x=>x.severity==='error').length;
  const format=(id:string)=>plan.levels?.find(l=>l.id===id)?.name??id;
  return <section aria-label="Multi-level construction diagnostics"
    style={{border:'1px solid #cad2d7',padding:12,background:'#fff',color:'#263542',fontSize:12}}>
    <button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}
      style={{border:0,padding:0,background:'transparent',color:'inherit',fontWeight:700,cursor:'pointer',textAlign:'left'}}>
      {expanded?'▾':'▸'} Multi-level construction — {report.issues.length} findings
    </button>
    <div style={{marginTop:6,color:hard?'#9a3412':'#52616b'}}>
      {report.levelCount} levels · {report.wallCount} walls · {hard} high-risk overlaps
      {report.truncated?' · scan limit reached':''}
    </div>
    {expanded&&<div style={{display:'grid',gap:8,marginTop:10}}>
      <button type="button" style={{padding:7,textAlign:'left',background:'#eff4f6',border:'1px solid #cdd8df',cursor:'pointer'}}
        onClick={()=>{const payload=JSON.stringify({project:plan.name,id:plan.id,report},null,2);
          void navigator.clipboard?.writeText(payload).then(()=>setCopied(true)).catch(()=>setCopied(false));}}>
        {copied?'Report copied':'Copy full diagnostic report'}
      </button>
      {report.issues.length===0?<div>No level-based wall intersections detected. This does not rule out overlapping renderer meshes.</div>:
        report.issues.slice(0,35).map((issue,i)=><div key={`${issue.type}:${issue.wallIds.join(':')}:${i}`}
          style={{padding:9,border:'1px solid #e4d1b5',background:'#fffcf8'}}>
          <div style={{fontWeight:700}}>{issue.severity.toUpperCase()} · {issue.type.replaceAll('_',' ')}</div>
          <div style={{marginTop:4,lineHeight:1.5}}>{issue.detail}</div>
          <div style={{fontSize:10,color:'#5d6b75',marginTop:3}}>
            Levels: {issue.levelIds.map(format).join(' / ')}
            {issue.wallIds.length>0&&` · Wall IDs: ${issue.wallIds.join(', ')}`}
          </div>
        </div>)}
      {report.issues.length>35&&<div>{report.issues.length-35} more findings are in the copied report.</div>}
      <small style={{lineHeight:1.5,color:'#64748b'}}>
        Model-space audit only. Some taller walls are intentional. This does not inspect actual GPU mesh draws, roof textures or physical collider contacts.
      </small>
    </div>}
  </section>;
}
