// TECHUVO_ROOF_RECOMMENDATION_V10
// Explicit preview + approval. Does not call a third-party AI automatically.
import { useState } from "react";
import { useArchitectStore } from "../../store/useArchitectStore";
import { suggestRoofFromTextV10, type RoofProposalV10 } from "../../engine/architecture/roofRecommendationsV10";
export default function RoofRecommendationV10() {
  const [request,setRequest]=useState("");
  const [draft,setDraft]=useState<RoofProposalV10|null>(null);
  const [error,setError]=useState("");
  const updateRoof=useArchitectStore(s=>s.updateRoof);
  const submit=()=>{
    try {setDraft(suggestRoofFromTextV10(request));setError("");}
    catch(e) {setDraft(null);setError(e instanceof Error?e.message:"Cannot interpret request");}
  };
  return <section style={{border:"1px solid #555",background:"#323232",color:"#e4e4e4",padding:12,marginBottom:14}}>
    <strong style={{fontSize:13}}>Roof recommendation</strong>
    <p style={{fontSize:11,lineHeight:1.4,color:"#aaa"}}>Describe a gable, hip, shed or flat roof, pitch, and finish. Preview before applying. The local assistant only matches supported IDs; an AI backend can reuse the same validated proposal schema.</p>
    <textarea aria-label="Describe a roof change" value={request} onChange={e=>{setRequest(e.target.value);setDraft(null);}}
      placeholder="Recommend a 30 degree gable roof with black standing-seam metal"
      rows={3} style={{boxSizing:"border-box",width:"100%",resize:"vertical",background:"#232323",border:"1px solid #555",color:"white",padding:9}} />
    <button type="button" onClick={submit} style={{marginTop:7,padding:"8px 12px",background:"#474747",color:"white",border:"1px solid #666"}}>Find recommendation</button>
    {error && <p role="alert" style={{color:"#ffc7a5",fontSize:12}}>{error}</p>}
    {draft && <div style={{marginTop:12,borderTop:"1px solid #555",paddingTop:10}}>
      <p style={{fontSize:12}}>{draft.summary}</p>
      <dl style={{fontSize:11,display:"grid",gridTemplateColumns:"100px 1fr",gap:4}}>
        {Object.entries(draft.changes).map(([key,value])=><span key={key} style={{display:"contents"}}><dt style={{color:"#bbb"}}>{key}</dt><dd style={{margin:0}}>{String(value)}</dd></span>)}
      </dl>
      <p style={{fontSize:11,color:"#bbb"}}>{draft.warnings.join(" ")}</p>
      <button type="button" onClick={()=>{updateRoof(draft.changes);setDraft(null);}}
        style={{padding:"10px 12px",color:"#181818",background:"#f5792a",border:0,fontWeight:700}}>
        Apply recommendation
      </button>
    </div>}
  </section>;
}
