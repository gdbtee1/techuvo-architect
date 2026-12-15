/**
 * Techuvo Architect V79.4 — candidate construction-integrity gate.
 *
 * Diffs before/after structural checks instead of rejecting edits just because
 * a legacy template already contains defects. No plan mutation, no implicit
 * geometry repair, and no claim of building-code or structural verification.
 * Internal geometry units are meters; validation tolerances are numerical only.
 */
import type {FloorPlan,Point2D,ArchitecturalStaircase} from '../../types/architecture';
import {auditBuildingIntegrityV792} from './buildingIntegrityV792';
import {validateManualSlabV63} from '../geometry/manualSlabV63';
import {validateSlabVoidPolygonV66,compileBimSlabVoidsV66} from '../geometry/slabVoidV66';
import {reviewStairAssemblyV47} from '../geometry/stairLinkedAssemblyV47';
import {reviewDependencyChangeV795} from './constructionDependenciesV795';

export type ConstructionEditKindV794 = 'stair'|'floor'|'slab-opening'|'roof';
export type ConstructionFindingV794={code:string; owner:string; detail:string};
export type ConstructionEditFeedbackV794={kind:ConstructionEditKindV794;code:string;message:string;at:string};
export type ConstructionReviewV794={accepted:boolean;code:string;message:string;newFindings:ConstructionFindingV794[];
  /** The edit is not a substitute for professional structural, code or permit review. */
  constructionApproved:false};
const finite=(x:number)=>Number.isFinite(x);
const metric=(x:number)=>`${Math.round(x*1000)} mm`;
const polyArea=(p:readonly Point2D[])=>Math.abs(p.reduce((s,a,i)=>{
  const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;
},0))/2;
const polyOk=(p:readonly Point2D[])=>p.length>=3&&p.length<=128&&p.every(v=>finite(v.x)&&finite(v.y))&&polyArea(p)>0.01;

/** Collect only geometrically provable defects. Not a full roof/MEP/headroom solver. */
export function constructionFindingsV794(plan:FloorPlan):ConstructionFindingV794[]{
  const found:ConstructionFindingV794[]=[];
  const add=(code:string,owner:string,detail:string)=>found.push({code,owner,detail});
  for(const f of auditBuildingIntegrityV792(plan).findings){
    if(f.severity==='error')add(f.code,`${f.levelId??'plan'}/${f.objectId??'general'}`,f.message);
  }
  const levels=plan.levels??[];
  const levelMap=new Map(levels.map(l=>[l.id,l]));
  const allStairs=levels.flatMap(l=>l.staircases??[]);
  const stairMap=new Map<string,ArchitecturalStaircase>(allStairs.map(s=>[s.id,s]));
  for(const level of levels){
    for(const space of level.id===plan.activeLevelId?plan.spaces??[]:level.spaces??[]){
      if(!space.id.startsWith('manual-slab-'))continue;
      const review=validateManualSlabV63(space.boundary);
      if(!review.valid)add('MANUAL_SLAB_INVALID',`${level.id}/${space.id}`,review.reason);
      if(!finite(space.elevation)||Math.abs(space.elevation-level.elevation)>0.025)
        add('MANUAL_SLAB_LEVEL_MISMATCH',`${level.id}/${space.id}`,`Manual slab elevation differs from its level by ${metric(Math.abs(space.elevation-level.elevation))}.`);
    }
    for(const hole of level.floorOpenings??[]){
      if(hole.source!=='linked-stair-v24'&&hole.source!=='linked-stair-v47')continue;
      if(!hole.staircaseId||!stairMap.has(hole.staircaseId))
        add('ORPHAN_LINKED_STAIR_OPENING',`${level.id}/${hole.id}`,`Linked cutout ${hole.id} has no staircase.`);
      else if(hole.destinationLevelId!==level.id || stairMap.get(hole.staircaseId)?.destinationLevelId!==level.id)
        add('LINKED_OPENING_WRONG_LEVEL',`${level.id}/${hole.id}`,`Stair ${hole.staircaseId} cutout is assigned to the wrong destination floor.`);
      if(!polyOk(hole.polygon))add('LINKED_OPENING_INVALID_POLYGON',`${level.id}/${hole.id}`,`Cutout polygon for ${hole.id} is invalid.`);
    }
    // V66 compiler checks convex manual cuts and detects explicit cut overlap.
    for(const issue of compileBimSlabVoidsV66(plan,level.id).issues){
      add('MANUAL_SLAB_VOID_CONFLICT',`${level.id}/${issue}`,issue);
    }
  }
  for(const stair of allStairs){
    if(stair.visible===false)continue;
    const upper=levelMap.get(stair.destinationLevelId);
    if(!upper)continue; // Already reported by V79.2.
    const openings=(upper.floorOpenings??[]).filter(o=>o.staircaseId===stair.id&&
      (o.source==='linked-stair-v24'||o.source==='linked-stair-v47'));
    // Only V47 and legacy straight flights have an automatically constructed hole.
    const mustHave=stair.assemblyVersion===47||stair.type==='straight';
    if(mustHave&&!openings.length)
      add('STAIR_OPENING_NOT_SYNCHRONIZED',`${stair.sourceLevelId}/${stair.id}`,`Stair ${stair.name} has no generated opening on destination floor.`);
    if(stair.assemblyVersion===47){
      const review=reviewStairAssemblyV47(plan,stair);
      for(const issue of review.issues)
        add('STAIR_ASSEMBLY_'+issue,`${stair.sourceLevelId}/${stair.id}`,`Stair ${stair.name}: ${issue}`);
    }
  }
  for(const hole of plan.bimV65?.manualSlabVoidsV66??[]){
    if(!levelMap.has(hole.targetLevelId))add('MANUAL_VOID_UNKNOWN_LEVEL',`void/${hole.id}`,`Void ${hole.id} targets a missing floor.`);
    const issue=validateSlabVoidPolygonV66(hole.footprint);
    if(issue)add('MANUAL_VOID_INVALID_'+issue,`void/${hole.id}`,`Manual slab opening ${hole.id}: ${issue}`);
  }
  if(plan.roof){
    const {pitch,overhang,footprint,style}=plan.roof;
    if(!finite(pitch)||pitch<0||pitch>85||(style!=='flat'&&pitch<0.5))
      add('ROOF_PITCH_INVALID','roof',`Roof pitch must be within the supported conceptual range for ${style}.`);
    if(!finite(overhang)||overhang<0||overhang>5)
      add('ROOF_OVERHANG_INVALID','roof','Roof overhang must be a finite 0–5 m distance.');
    if(footprint?.length){
      const check=validateManualSlabV63(footprint);
      if(!check.valid)add('ROOF_FOOTPRINT_INVALID','roof',check.reason);
    }
  }
  return found;
}
const findingKey=(f:ConstructionFindingV794)=>`${f.code}|${f.owner}|${f.detail}`;
/** Reject newly introduced defects; existing legacy problems remain visible in V79.2. */
export function reviewConstructionTransactionV794(before:FloorPlan,after:FloorPlan,kind:ConstructionEditKindV794):ConstructionReviewV794{
  const prior=constructionFindingsV794(before);
  const counts=new Map<string,number>();
  for(const f of prior){const key=findingKey(f);counts.set(key,(counts.get(key)??0)+1);}
  const newFindings:ConstructionFindingV794[]=[];
  for(const finding of constructionFindingsV794(after)){
    const key=findingKey(finding),remaining=counts.get(key)??0;
    if(remaining>0)counts.set(key,remaining-1); else newFindings.push(finding);
  }
  const dependency=reviewDependencyChangeV795(before,after);
  const first=newFindings[0];
  const blocked=first||!dependency.accepted;
  const combined=[...newFindings,...dependency.introduced.map(f=>({code:f.code,owner:f.owner,detail:f.message}))];
  return {accepted:!blocked,code:first?.code??dependency.code,
    message:first?`${first.detail} The ${kind} change was not saved.`:
      !dependency.accepted?`${dependency.message} The ${kind} change was not saved.`:
        `No new detected construction-integrity defects in this ${kind} edit. Other engineering checks still required.`,
    newFindings:combined,constructionApproved:false};
}
