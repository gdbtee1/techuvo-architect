import {budgetSummaryV20} from "../../engine/estimating/budgetScenariosV8020";
import {useEffect,useState} from "react";
import {useArchitectStore} from "../../store/useArchitectStore";
import {constructionTakeoffV17,calculateTotalV17} from "../../engine/estimating/constructionEstimateV8017";
import {readEstimateV18} from "../../engine/estimating/estimatePersistenceV8018";
import {normalizeTierV19,tierLinesV19} from "../../engine/estimating/tierPricingV8019";
import "./LiveEstimateV8019.css";
const usd=(n:number)=>n.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
export default function LiveEstimateV8019({hidden=false}:{hidden?:boolean}){
  const plan=useArchitectStore(s=>s.plan);
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState<{id:string;total:number;unpriced:number;delta:number;tier:string;warnings:number;budget:ReturnType<typeof budgetSummaryV20>}|null>(null);
  useEffect(()=>{
    const refresh=()=>setRevision(r=>r+1);
    window.addEventListener("techuvo:estimate-saved-v8019",refresh);
    window.addEventListener("storage",refresh);
    return ()=>{window.removeEventListener("techuvo:estimate-saved-v8019",refresh);window.removeEventListener("storage",refresh);};
  },[]);
  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      try{
        const takeoff=constructionTakeoffV17(plan);
        const saved=readEstimateV18(plan.id);
        const tier=normalizeTierV19(saved.tier);
        const lines=tierLinesV19([...takeoff.lines,...saved.manualLines],tier,saved.wasteOverride);
        const totals=calculateTotalV17(lines,saved.prices,Number(saved.tax),Number(saved.markup),Number(saved.contingency));
        setResult(previous=>({id:plan.id,total:totals.total,unpriced:totals.unpriced,
          delta:previous?.id===plan.id?totals.total-previous.total:0,tier,warnings:takeoff.warnings.length,budget:budgetSummaryV20(saved.budget??"",totals.total)}));
      }catch{setResult(null);}
    },400);
    return ()=>window.clearTimeout(timer);
  },[plan,revision]);
  if(hidden)return null;
  return <button type="button" className="ta-live-estimate-v19" onClick={()=>window.dispatchEvent(new Event("techuvo:open-estimate-v8019"))}
    aria-label="Open construction price estimator">
    <small>Priced scope · {result?.id===plan.id?result.tier:"Estimate"}</small>
    <strong>{result?.id===plan.id?usd(result.total):"Estimate…"}</strong>
    {result?.id===plan.id&&<small>{result.unpriced} unpriced{Math.abs(result.delta)>=1?" · "+(result.delta>0?"+":"−")+usd(Math.abs(result.delta)):""} ›</small>}
    {result?.id===plan.id&&result.budget&&<small>{result.budget.over?"Over ":"Left "}{usd(Math.abs(result.budget.remaining))}</small>}
  </button>;
}
