// TECHUVO V40 — multiple wall-owned roof areas, independently constrained.
// This does not approximate an impossible 31° roof with a hidden single 8°
// global slope: solve each actual level/mass separately, keep viable pitches,
// and validate the entire recombined building with the V39 envelope gate.
import type {FloorPlan, RoofAreaControlV40} from '../../types/architecture';
import {buildEnvelopeV39, buildEnvelopeExactV39, type EnvelopeAssemblyV39} from './roofEnvelopeV39';
import {listRoofAreasV40, type RoofAreaV40} from './roofAreaIdentityV40';

export type RoofAreaResolutionV40={id:string;levelId:string;levelName:string;areaM2:number;
  requestedPitch:number;constructedPitch:number;direction:'auto'|'x'|'z';mode:'auto'|'exact';
  adjusted:boolean;anchorWallId:string|null};
export type RoofAssemblyV40=EnvelopeAssemblyV39&{resolution:{
  mode:'auto'|'exact';requestedPitch:number;constructedPitch:number|null;
  modified:boolean;requiresApproval:boolean;attempts:number;decision:string;
  areas:RoofAreaResolutionV40[];originalIssues:string[];
  orphanedAreaSettings:string[];
}};
const validDirection=(x:unknown):x is 'auto'|'x'|'z'=>x==='auto'||x==='x'||x==='z';
const safeNumber=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=.5&&v<=60;
export function buildEnvelopeV40(plan:FloorPlan):RoofAssemblyV40{
  const roof=plan.roof;
  const wanted=roof?.pitch??25;
  const globalMode=roof?.fitMode??'auto';
  const style=roof?.style??'hip';
  const zones=listRoofAreasV40(plan);
  const settings=roof?.areaOverrides??{};
  const orphanedAreaSettings=Object.keys(settings).filter(k=>!zones.some(z=>z.id===k));
  const areas=zones.map((area:RoofAreaV40)=>{
    const opts:RoofAreaControlV40=settings[area.id]??{};
    const pitch=opts.pitch??wanted;
    return {id:area.id,levelId:area.levelId,levelName:area.levelName,areaM2:area.areaM2,
      requestedPitch:pitch,constructedPitch:pitch,
      direction:opts.ridgeDirection??roof?.ridgeDirection??'auto',
      mode:opts.fitMode??globalMode,adjusted:false,anchorWallId:area.ownerWallId} as RoofAreaResolutionV40;
  });
  const pitches:Record<string,number>={};
  const directions:Record<string,'auto'|'x'|'y'>={};
  for(const a of areas){pitches[a.id]=a.requestedPitch;directions[a.id]=a.direction==='z'?'y':a.direction;}
  let attempts=0;
  const candidate=()=>{attempts++;return buildEnvelopeExactV39(plan,{pitches,directions});};
  const dispose=(r:EnvelopeAssemblyV39)=>{
    r.roof?.dispose();r.wallInfill?.dispose();r.upperFlashing?.dispose();r.junctionMetal?.dispose();
    for(const m of r.materialWallInfill)m.geometry.dispose();
  };
  let current=candidate();
  const originalIssues=[...current.report.rejectedReasonCodes];
  const finish=(assembly:EnvelopeAssemblyV39,decision:string):RoofAssemblyV40=>{
    const resolved=areas.map(a=>({...a,constructedPitch:style==='flat'?0:pitches[a.id],
      adjusted:style!=='flat'&&Math.abs(pitches[a.id]-a.requestedPitch)>.125}));
    return {...assembly,resolution:{mode:globalMode,requestedPitch:wanted,
      constructedPitch:resolved.length===1?resolved[0].constructedPitch:null,
      modified:resolved.some(a=>a.adjusted),requiresApproval:assembly.report.accepted&&resolved.some(a=>a.adjusted),
      attempts,decision,areas:resolved,originalIssues,orphanedAreaSettings}};
  };
  if(orphanedAreaSettings.length){
    current.report.accepted=false;
    current.report.issues.push({code:'ROOF_AREA_ANCHOR_LOST',severity:'error',message:`${orphanedAreaSettings.length} roof area settings no longer match live exterior walls; review or reset them before proceeding.`});
    current.report.rejectedReasonCodes.push('ROOF_AREA_ANCHOR_LOST');
    current.roof?.dispose();current.roof=null;
    current.wallInfill?.dispose();current.wallInfill=null;
    current.upperFlashing?.dispose();current.upperFlashing=null;
    current.junctionMetal?.dispose();current.junctionMetal=null;
    for(const m of current.materialWallInfill)m.geometry.dispose();current.materialWallInfill=[];
    return finish(current,'Orphaned roof area override must be reassigned');
  }
  if(areas.some(a=>!safeNumber(a.requestedPitch)||!validDirection(a.direction)||!['auto','exact'].includes(a.mode))){
    current.report.accepted=false;
    current.report.issues.push({code:'INVALID_ROOF_AREA_CONTROL',severity:'error',message:'Roof area pitch, direction or fit mode is invalid.'});
    current.report.rejectedReasonCodes.push('INVALID_ROOF_AREA_CONTROL');
    current.roof?.dispose();current.roof=null;
    current.wallInfill?.dispose();current.wallInfill=null;
    current.upperFlashing?.dispose();current.upperFlashing=null;
    current.junctionMetal?.dispose();current.junctionMetal=null;
    for(const m of current.materialWallInfill)m.geometry.dispose();current.materialWallInfill=[];
    return finish(current,'Invalid roof area control was rejected');
  }
  if(current.report.accepted||style==='flat'||!areas.length||areas.every(a=>a.mode==='exact'))
    return finish(current,current.report.accepted?'All requested area pitches passed the connected roof gate':'Exact roof area constraints cannot be fitted');
  const changeable=new Set(['UNBUILT_SUPPORT_WALLS','UNBUILT_UPPER_STORY_CONNECTIONS',
    'SHED_HIGH_WALL_REQUIRED','ROOF_PLANES_REJECTED']);
  if(originalIssues.some(code=>!changeable.has(code)))return finish(current,'Requires a geometric/topology correction, not automatic pitch fitting');
  // Lower roof sections are normally the ones that must yield to upper walls.
  // Start auto areas nearly flat, then restore the highest occupied level
  // first. This preserves intended pitch on unaffected roofs.
  for(const a of areas)if(a.mode==='auto')pitches[a.id]=.5;
  let baseline=candidate();
  if(!baseline.report.accepted){
    dispose(baseline);
    // Roof/upper-floor height is not a monotone function of pitch. A low Hip
    // can fail a slab junction where a MEDIUM pitch succeeds. Use the already
    // proved uniform V39 solution as a valid initial feasible point, never
    // assume that a nearly flat roof is always the safest geometry.
    if(areas.some(a=>a.mode==='exact')){
      for(const a of areas)pitches[a.id]=a.requestedPitch;
      return finish(current,'Exact area constraints conflict with the supporting geometry');
    }
    const common=buildEnvelopeV39(plan);
    attempts+=common.resolution.attempts;
    if(!common.report.accepted){
      dispose(common);
      for(const a of areas)pitches[a.id]=a.requestedPitch;
      return finish(current,'No valid independent baseline could be constructed');
    }
    dispose(current);current=common;
    for(const a of areas)pitches[a.id]=common.resolution.constructedPitch;
  }else{
    dispose(current);current=baseline;
  }
  const order=areas.filter(a=>a.mode==='auto').sort((a,b)=>{
    const zoneA=zones.find(z=>z.id===a.id)!,zoneB=zones.find(z=>z.id===b.id)!;
    return zoneB.elevation-zoneA.elevation || a.areaM2-b.areaM2 || a.id.localeCompare(b.id);
  });
  // Deterministic budget: at most 1 exact, 1 base and 10 attempts per zone.
  for(const a of order){
    const min=pitches[a.id],max=a.requestedPitch;
    if(max-min<.125)continue;
    pitches[a.id]=max;
    let trial=candidate();
    if(trial.report.accepted){dispose(current);current=trial;continue;}
    dispose(trial);pitches[a.id]=min;
    let lo=min,hi=max;
    for(let i=0;i<8&&hi-lo>.25;i++){
      const mid=Math.round((lo+hi)/2*1000)/1000;
      if(mid<=lo||mid>=hi)break;
      pitches[a.id]=mid;trial=candidate();
      if(trial.report.accepted){dispose(current);current=trial;lo=mid;}
      else{dispose(trial);hi=mid;}
    }
    pitches[a.id]=lo;
  }
  return finish(current,areas.some(a=>Math.abs(pitches[a.id]-a.requestedPitch)>.125)
    ?'Independent roof areas were fitted. Changes are provisional until the customer approves their pitches.'
    :'Original roof pitch preserved for all roof areas');
}
