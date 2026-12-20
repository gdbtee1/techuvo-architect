// V80.20: one pricing engine for actual and hypothetical project estimates.
import type {FloorPlan,FloorMaterialId,WallMaterialId,WallFaceSideV73O,WallPaintScopeV73O} from "../../types/architecture";
import {applyWallFaceFinishV73O} from "../geometry/roomWallFinishesV73O";
import {constructionTakeoffV17,calculateTotalV17,calculateLineV17,defaultPriceV17,validNumberV17,type EstimateLineV17,type PriceInputV17} from "./constructionEstimateV8017";
import type {SavedEstimateV18} from "./estimatePersistenceV8018";
import {normalizeTierV19,tierLinesV19} from "./tierPricingV8019";

export function budgetSummaryV20(input:string,total:number){
  const target=validNumberV17(input);
  if(target===null||target<=0||!Number.isFinite(total)||total<0)return null;
  return {target,remaining:target-total,percent:100*total/target,over:total>target};
}

export function categoryTotalsV20(lines:EstimateLineV17[],prices:Record<string,PriceInputV17>){
  const categories=new Map<string,{category:string;subtotal:number;unpriced:number;count:number}>();
  for(const line of lines){
    const row=categories.get(line.category)??{category:line.category,subtotal:0,unpriced:0,count:0};
    const cost=calculateLineV17(line,prices[line.key]??defaultPriceV17(line));
    row.count++;
    if(cost)row.subtotal+=cost.total;
    else row.unpriced++;
    categories.set(line.category,row);
  }
  return [...categories.values()].sort((a,b)=>b.subtotal-a.subtotal||a.category.localeCompare(b.category));
}

export function estimateSnapshotV20(plan:FloorPlan,settings:SavedEstimateV18){
  const takeoff=constructionTakeoffV17(plan);
  const tier=normalizeTierV19(settings.tier);
  const lines=tierLinesV19([...takeoff.lines,...settings.manualLines],tier,settings.wasteOverride);
  const totals=calculateTotalV17(lines,settings.prices,Number(settings.tax),Number(settings.markup),Number(settings.contingency));
  return {lines,totals,warnings:takeoff.warnings,tier};
}

export type FinishScenarioV20={kind:"wall"|"floor";id:string;material:string;side:WallFaceSideV73O;scope:WallPaintScopeV73O};

export function scenarioPlanV20(plan:FloorPlan,change:FinishScenarioV20):FloorPlan|null{
  if(change.kind==="wall"){
    const painted=applyWallFaceFinishV73O(plan.walls,change.id,change.side,change.material as WallMaterialId,change.scope);
    if(!painted.preview.targetIds.length)return null;
    // Mirrors the live store wall paint; no undo history, renderer, or physics mutation.
    return {...plan,walls:painted.walls};
  }
  if(!plan.spaces?.some(space=>space.id===change.id))return null;
  const spaces=plan.spaces.map(space=>space.id===change.id?
    {...space,floor:{...space.floor,materialId:change.material as FloorMaterialId,color:undefined}}:space);
  const activeId=plan.activeLevelId??plan.levels?.[0]?.id;
  return {...plan,spaces,levels:plan.levels?.map(level=>level.id===activeId?{...level,spaces}:level)};
}

export function compareFinishV20(plan:FloorPlan,settings:SavedEstimateV18,change:FinishScenarioV20){
  const candidate=scenarioPlanV20(plan,change);
  if(!candidate)return null;
  const before=estimateSnapshotV20(plan,settings);
  const after=estimateSnapshotV20(candidate,settings);
  const old=new Map(before.lines.map(line=>[line.key,line]));
  const next=new Map(after.lines.map(line=>[line.key,line]));
  const unresolved=[...new Set([...old.keys(),...next.keys()])].some(key=>{
    const a=old.get(key),b=next.get(key);
    if(Math.abs((a?.quantity??0)-(b?.quantity??0))<0.000001)return false;
    return Boolean((a&&!calculateLineV17(a,settings.prices[key]??defaultPriceV17(a)))||
                   (b&&!calculateLineV17(b,settings.prices[key]??defaultPriceV17(b))));
  });
  // A small difference can be caused by floating-point geometry measurements.
  const raw=after.totals.total-before.totals.total;
  return {before:before.totals.total,after:after.totals.total,
    delta:Math.abs(raw)<0.005?0:raw,unresolved,
    unpriced:after.totals.unpriced,tier:after.tier,
    budget:budgetSummaryV20(settings.budget??"",after.totals.total)};
}
