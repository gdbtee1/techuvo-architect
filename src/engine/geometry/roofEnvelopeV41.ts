// TECHUVO V41 — wing surfaces and whole-building support gates in one transaction.
// Every candidate goes through the existing V39 wall/junction/upper-floor test.
// A rejected wing assembly is shown as an explicit fallback (V40), NOT a
// purported V41 success. No project JSON is mutated during preview.
import type {FloorPlan} from '../../types/architecture';
import {buildEnvelopeV40,type RoofAssemblyV40} from './roofEnvelopeV40';
import {buildEnvelopeExactV39,type EnvelopeAssemblyV39} from './roofEnvelopeV39';
export type RoofAssemblyV41=RoofAssemblyV40&{wingV41:{
  status:'constructed'|'v40-fallback'; reasonCodes:string[];attempts:number;
  requestedWings:number;adjustedWings:number;
  pitches:{id:string;levelId:string;requestedPitch:number;constructedPitch:number}[];
}};
const dispose=(a:EnvelopeAssemblyV39)=>{
  a.roof?.dispose();a.wallInfill?.dispose();a.upperFlashing?.dispose();a.junctionMetal?.dispose();
  for(const v of a.materialWallInfill)v.geometry.dispose();
};
export function buildEnvelopeV41(plan:FloorPlan):RoofAssemblyV41{
  const baseline=buildEnvelopeV40(plan);
  const areas=baseline.resolution.areas;
  const directions:Record<string,'auto'|'x'|'y'>={};
  for(const a of areas)directions[a.id]=a.direction==='z'?'y':a.direction;
  const tryWings=(useFittedAreas:boolean)=>buildEnvelopeExactV39(plan,{
    wingModeV41:true,autoFitWingsV41:true,wingOverridesV41:plan.roof?.wingOverridesV41,
    directions,pitches:Object.fromEntries(areas.map(a=>[a.id,
      useFittedAreas?a.constructedPitch:a.requestedPitch])),
  });
  const first=tryWings(false);
  let attempts=1,candidate=first;
  const errors=[...first.report.rejectedReasonCodes];
  if(!first.report.accepted&&baseline.report.accepted){
    dispose(first);candidate=tryWings(true);attempts++;
  }
  if(!candidate.report.accepted){
    const issueCodes=[...new Set([...errors,...candidate.report.rejectedReasonCodes])];
    dispose(candidate);
    return {...baseline,wingV41:{status:'v40-fallback',reasonCodes:issueCodes,
      attempts,requestedWings:0,adjustedWings:0,pitches:[]}};
  }
  // Prefer the new wing shell, but retain every V40 user-facing area control.
  // A proposed pitch isn't persisted until an explicit store update in the UI.
  dispose(baseline);
  const pitches=candidate.report.wingPitchesV41??[];
  const modified=pitches.some(w=>Math.abs(w.requestedPitch-w.constructedPitch)>.125);
  const adjustedAreas=areas.map(a=>({...a,
    constructedPitch:attempts===1?a.requestedPitch:a.constructedPitch,
    adjusted:attempts!==1&&a.adjusted}));
  const areaModified=adjustedAreas.some(a=>a.adjusted);
  return {...candidate,resolution:{...baseline.resolution,
    areas:adjustedAreas,modified:modified||areaModified,
    requiresApproval:modified||areaModified,
    attempts:attempts+baseline.resolution.attempts,
    decision:modified?'Individual wing pitches were fitted; review and approve the proposed slopes.':
      'Joined, multi-wing shell accepted by the whole-building geometry gate.'},
    wingV41:{status:'constructed',reasonCodes:[],attempts,
      requestedWings:pitches.length,adjustedWings:pitches.filter(w=>Math.abs(w.requestedPitch-w.constructedPitch)>.125).length,
      pitches}};
}
