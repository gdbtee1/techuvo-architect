// Project-wide pricing. Supplied planning allowances, not supplier quotes.
import {materialRateV66,type SurfaceV66} from "./materialPricingV8016B66";
import type {EstimateLineV17} from "./constructionEstimateV8017";

export type FinishTierV19 = "standard" | "premium" | "luxury";
export const FINISH_TIERS_V19 = ["standard","premium","luxury"] as const;
export function normalizeTierV19(value:unknown):FinishTierV19 {
  return value==="premium"||value==="luxury"?value:"standard";
}
type Rates=readonly [number,number,number];
type Origin="benchmark"|"family"|"surface"|"allowance";
const floor:Record<string,Rates>={
  "marble-white":[17.5,25,35],
  "oak-natural":[8,11.5,16],
  "oak-dark":[8,11.5,16],
  "walnut-dark":[10.5,15,21],
  "concrete-polished":[4.25,6.5,10],
  "ceramic-tile":[8,13.5,23],
};
const wall:Record<string,Rates>={
  "plaster-warm":[4,9.5,18],
  "plaster-white":[4,9.5,18],
  "limestone":[19,28,41.5],
};
const exterior:Record<string,Rates>={
  "exterior:driveway-concrete":[10.5,13,15],
  "exterior:driveway-asphalt":[7,9,12],
  "exterior:driveway-gravel":[4,7,10],
  "exterior:driveway-brick-pavers":[12,20,30],
  "exterior:driveway-stone-pavers":[12,20,30],
  "exterior:walkway-concrete":[8,12,16],
  "exterior:walkway-asphalt":[6,9,12],
  "exterior:walkway-gravel":[4,7,10],
  "exterior:walkway-brick-pavers":[15,27.5,40],
  "exterior:walkway-stone-pavers":[15,27.5,40],
  "exterior:brick-pavers":[10,13.5,17],
  "exterior:asphalt":[6,9,12],
  "exterior:gravel":[4,7,10],
};
const index=(tier:FinishTierV19)=>FINISH_TIERS_V19.indexOf(normalizeTierV19(tier));
export function benchmarkV19(id:string,surface:SurfaceV66,tier:FinishTierV19,name=""){
  const old=materialRateV66(id,surface);
  const text=(id+" "+name).toLowerCase().replace(/[_:-]/g," ");
  let rates:Rates|undefined;
  let origin:Origin="benchmark";
  if(surface==="floor"){
    rates=floor[id];
    if(!rates){
      origin="family";
      if(/walnut/.test(text))rates=floor["walnut-dark"];
      else if(/oak|hardwood|parquet|wood floor|wood plank/.test(text))rates=floor["oak-natural"];
      else if(/marble|travertine|limestone|natural stone/.test(text))rates=floor["marble-white"];
      else if(/polish.*concrete|concrete.*polish/.test(text))rates=floor["concrete-polished"];
      else if(/tile|ceramic|porcelain/.test(text))rates=floor["ceramic-tile"];
      else {origin="surface";rates=[8,13,22];}
    }
  }else if(surface==="wall"){
    rates=wall[id];
    if(!rates){
      origin="family";
      if(/limestone|natural stone|marble|travertine/.test(text))rates=wall.limestone;
      else if(/plaster|stucco|skim coat/.test(text))rates=wall["plaster-warm"];
      else if(old){origin="allowance";rates=[old.rate,old.rate*1.25,old.rate*1.7];}
      else {origin="surface";rates=[4,9,16];}
    }
  }else{
    rates=exterior[id];
    if(rates)origin="allowance";
    else if(old){origin="allowance";rates=[old.rate,old.rate*1.25,old.rate*1.7];}
  }
  if(!rates)return null;
  return {rate:Math.round(rates[index(tier)]*100)/100,origin};
}
export function tierLinesV19(lines:EstimateLineV17[],tier:FinishTierV19,wasteOverride=""):EstimateLineV17[]{
  return lines.map(line=>{
    const surface=line.category as SurfaceV66;
    if(line.unit!=="ft²"||!["floor","wall","roof","exterior","ceiling"].includes(surface))return line;
    const id=line.materialIdV19??line.key.slice(line.category.length+1);
    if(id==="pool-water")return line;
    const result=benchmarkV19(id,surface,tier,line.name);
    const text=(id+" "+line.name).toLowerCase();
    const defaultWaste=/marble|limestone|stone|travertine|diagonal|pattern/.test(text)?"15":"10";
    return {...line,rate:result?.rate??line.rate,
      rateOriginV19:result?.origin,
      defaultWasteV19:wasteOverride.trim()?wasteOverride:defaultWaste,
      // The supplied rates are independent from the old linked benchmark sources.
      source:result?undefined:line.source,
      note:result? (result.origin==="surface"?"Generic surface planning allowance":
        result.origin==="family"?"Material-family planning benchmark":
        result.origin==="allowance"?"Illustrative installed allowance; verify locally":
        "Supplied installed finish-tier planning benchmark") :line.note};
  });
}
export function orderQuantityV19(quantity:number,waste:string){
  const n=Number(waste);
  return quantity*(1+(Number.isFinite(n)?Math.max(0,Math.min(1000,n)):0)/100);
}
export const ESTIMATE_DISCLAIMER_V19="Rough planning estimate using installed $/ft² benchmarks. Excludes demo/disposal, subfloor prep, trim/baseboards, stairs, freight, tax, and supplier-specific quotes unless manually entered. Combined installed pricing uses net area; waste is reflected in order quantity and separately entered material costs.";
